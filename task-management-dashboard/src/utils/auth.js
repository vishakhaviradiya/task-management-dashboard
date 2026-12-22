import { supabase } from './supabaseClient';

const getFallbackName = (authUser) =>
  authUser?.user_metadata?.name || authUser?.email?.split('@')[0] || 'User';

/**
 * Fetch or create the user's profile row in public.profiles.
 * Falls back gracefully to auth metadata if the profiles table is not set up yet.
 */
async function syncUserProfile(authUser, { updateLoginTimestamp = false } = {}) {
  if (!authUser) return null;

  const fallbackProfile = {
    id: authUser.id,
    name: getFallbackName(authUser),
    email: authUser.email,
    role: 'Member',
    theme: 'light',
    view_mode: 'board',
    avatar_url: null,
  };

  try {
    let { data: existingProfile, error: fetchError } = await supabase
      .from('profiles')
      .select('id, name, email, role, theme, view_mode, avatar_url')
      .eq('id', authUser.id)
      .maybeSingle();

    if (fetchError) {
      // Fallback if avatar_url column has not been added to public.profiles yet
      const retry = await supabase
        .from('profiles')
        .select('id, name, email, role, theme, view_mode')
        .eq('id', authUser.id)
        .maybeSingle();
      existingProfile = retry.data ? { ...retry.data, avatar_url: null } : null;
      fetchError = retry.error;
    }

    if (fetchError) {
      console.warn('Supabase profiles lookup skipped:', fetchError.message);
      return fallbackProfile;
    }

    const now = new Date().toISOString();

    if (!existingProfile) {
      const { avatar_url: _omitAvatar, ...baseProfile } = fallbackProfile;
      const newProfile = {
        ...baseProfile,
        ...(updateLoginTimestamp ? { last_login_at: now } : {}),
      };
      const { data: inserted, error: insertError } = await supabase
        .from('profiles')
        .upsert([newProfile], { onConflict: 'id' })
        .select('id, name, email, role, theme, view_mode')
        .maybeSingle();

      if (insertError) {
        console.warn('Supabase profile upsert skipped:', insertError.message);
        return fallbackProfile;
      }
      return inserted || newProfile;
    }

    if (updateLoginTimestamp) {
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ last_login_at: now })
        .eq('id', authUser.id);

      if (updateError) {
        console.warn('Supabase last_login_at update skipped:', updateError.message);
      }
    }

    return {
      ...fallbackProfile,
      ...existingProfile,
    };
  } catch (err) {
    console.warn('Profile sync failed, using auth metadata:', err);
    return fallbackProfile;
  }
}

function buildSession(supabaseSession, profile) {
  if (!supabaseSession?.user) return null;
  return {
    mode: 'supabase',
    token: supabaseSession.access_token,
    user: {
      id: supabaseSession.user.id,
      name: profile?.name || getFallbackName(supabaseSession.user),
      email: profile?.email || supabaseSession.user.email,
      role: profile?.role || 'Member',
      theme: profile?.theme === 'dark' ? 'dark' : 'light',
      viewMode: profile?.view_mode === 'list' ? 'list' : 'board',
      avatarUrl: profile?.avatar_url || null,
    },
  };
}

// 1. Read active session directly from Supabase (no localStorage)
export async function getCurrentSession() {
  const { data, error } = await supabase.auth.getSession();
  if (error || !data?.session) {
    return null;
  }
  const profile = await syncUserProfile(data.session.user);
  return buildSession(data.session, profile);
}

// 2. Listen for Supabase auth state changes (sign in, sign out, token refresh)
export function subscribeToAuthChanges(callback) {
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange(async (_event, supabaseSession) => {
    if (!supabaseSession?.user) {
      callback(null, _event);
      return;
    }
    const profile = await syncUserProfile(supabaseSession.user);
    callback(buildSession(supabaseSession, profile), _event);
  });

  return () => subscription.unsubscribe();
}

// Helper: check whether an email exists via RPC (or public.profiles if readable)
export async function lookupRegisteredEmail(email) {
  try {
    const cleanEmail = email.trim();

    // 1. Prefer SECURITY DEFINER RPC `check_email_exists(user_email text)` if configured in Supabase
    const { data: rpcExists, error: rpcErr } = await supabase.rpc('check_email_exists', {
      user_email: cleanEmail,
    });
    if (!rpcErr && typeof rpcExists === 'boolean') {
      return rpcExists;
    }

    // 2. Fallback to public.profiles when anon SELECT is allowed
    const [{ data: match, error: matchErr }, { count: totalCount, error: countErr }] =
      await Promise.all([
        supabase
          .from('profiles')
          .select('id')
          .ilike('email', cleanEmail)
          .maybeSingle(),
        supabase
          .from('profiles')
          .select('id', { count: 'exact', head: true }),
      ]);

    if (matchErr || countErr) return null;
    if (match) return true;
    if ((totalCount ?? 0) > 0) return false;
    return null;
  } catch {
    return null;
  }
}

// 3. Sign In with Supabase and sync profile in database
export async function signIn({ email, password, captchaToken }) {
  const cleanEmail = email.trim();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: cleanEmail,
    password,
    options: { captchaToken },
  });

  if (error) {
    if (error.message?.toLowerCase().includes('invalid login credentials')) {
      const emailExists = await lookupRegisteredEmail(cleanEmail);
      if (emailExists === true) {
        throw new Error('Wrong password. Please enter the correct password.');
      }
      if (emailExists === false) {
        throw new Error('Wrong email. No account found with this email address.');
      }
      throw new Error('Wrong email or password. Please check your credentials and try again.');
    }
    throw new Error(error.message);
  }

  const profile = await syncUserProfile(data.user, { updateLoginTimestamp: true });
  return buildSession(data.session, profile);
}

// 4. Register (Sign Up) with Supabase and create profile in database
export async function signUp({ email, password, name, captchaToken }) {
  const cleanEmail = email.trim();
  const cleanName = name?.trim() || cleanEmail.split('@')[0];

  const emailExists = await lookupRegisteredEmail(cleanEmail);
  if (emailExists === true) {
    throw new Error('This account already exists. Please sign in.');
  }

  const { data, error } = await supabase.auth.signUp({
    email: cleanEmail,
    password,
    options: {
      captchaToken,
      data: {
        name: cleanName,
      },
    },
  });

  if (error) {
    const lowerMsg = (error.message || '').toLowerCase();
    if (lowerMsg.includes('already registered') || lowerMsg.includes('already exists')) {
      throw new Error('This account already exists. Please sign in.');
    }
    throw new Error(error.message);
  }

  // Supabase returns an empty identities array instead of an error when email confirmation is on
  // and the email is already registered.
  if (Array.isArray(data?.user?.identities) && data.user.identities.length === 0) {
    throw new Error('This account already exists. Please sign in.');
  }

  if (data.session) {
    const profile = await syncUserProfile(data.user, { updateLoginTimestamp: true });
    return {
      session: buildSession(data.session, profile),
      requiresEmailConfirmation: false,
    };
  }

  return {
    session: null,
    requiresEmailConfirmation: true,
  };
}

// 4b. Verify 6-digit Email OTP after Sign Up
export async function verifyEmailOtp({ email, token }) {
  const { data, error } = await supabase.auth.verifyOtp({
    email: email.trim(),
    token: token.trim(),
    type: 'signup',
  });

  if (error) {
    throw new Error(error.message);
  }

  if (data?.session && data?.user) {
    const profile = await syncUserProfile(data.user, { updateLoginTimestamp: true });
    return buildSession(data.session, profile);
  }

  return null;
}

// 4c. Resend Sign Up Email OTP
export async function resendSignUpOtp({ email, captchaToken }) {
  const cleanEmail = (email || '').trim().toLowerCase();
  if (!cleanEmail) {
    throw new Error('Email address is missing. Please go back and sign up again.');
  }

  const payload = {
    type: 'signup',
    email: cleanEmail,
  };
  if (captchaToken) {
    payload.options = { captchaToken };
  }

  const { error } = await supabase.auth.resend(payload);

  if (error) {
    throw new Error(error.message);
  }
}

// 5. Update user preference/profile columns (theme, view_mode, avatar_url) in Supabase public.profiles
export async function updateUserPreference(userId, updates) {
  if (!userId || !updates || Object.keys(updates).length === 0) return { error: null };
  const { error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', userId);

  if (error) {
    console.warn('Supabase preference update skipped:', error.message);
    return { error };
  }
  return { error: null };
}

// 6. Send password reset email link
export async function requestPasswordReset({ email, captchaToken }) {
  const cleanEmail = email.trim();
  const emailExists = await lookupRegisteredEmail(cleanEmail);
  if (emailExists === false) {
    throw new Error('Wrong email. No account found with this email address.');
  }

  const redirectTo = `${window.location.origin}/reset-password`;
  const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
    redirectTo,
    captchaToken,
  });

  if (error) {
    throw new Error(error.message);
  }
}

// 7. Set a new password for the currently recovering/authenticated user
export async function updateUserPassword(newPassword) {
  const { error } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (error) {
    throw new Error(error.message);
  }
}

// 8. Sign Out from Supabase
export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw new Error(error.message);
  }
}
