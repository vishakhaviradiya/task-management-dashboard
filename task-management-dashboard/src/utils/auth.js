const AUTH_SESSION_KEY = 'organix_auth_session';
export const DEMO_CREDENTIALS = {
  email: 'demo@organix.local',
  password: 'demo1234',
};

export function getAuthSession() {
  const storedSession = sessionStorage.getItem(AUTH_SESSION_KEY);
  if (!storedSession) return null;

  try {
    const session = JSON.parse(storedSession);
    if (
      session?.mode === 'demo' &&
      session.token === 'demo-session' &&
      session.user?.id === 'demo-user'
    ) {
      return session;
    }
  } catch {
    sessionStorage.removeItem(AUTH_SESSION_KEY);
    return null;
  }

  sessionStorage.removeItem(AUTH_SESSION_KEY);
  return null;
}

export async function signIn({ email, password }) {
  if (
    email.trim().toLowerCase() !== DEMO_CREDENTIALS.email ||
    password !== DEMO_CREDENTIALS.password
  ) {
    throw new Error('Use the demo email and password shown below the form.');
  }

  const session = {
    mode: 'demo',
    token: 'demo-session',
    user: {
      id: 'demo-user',
      name: 'Demo User',
      email: DEMO_CREDENTIALS.email,
    },
  };
  sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
  return session;
}

export function signOut() {
  sessionStorage.removeItem(AUTH_SESSION_KEY);
}
