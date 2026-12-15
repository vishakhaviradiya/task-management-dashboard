// Supabase Auth Hook Edge Function: send-auth-email
// Sends ALL Supabase Auth emails (Sign Up OTP, Forgot Password, etc.) via Gmail SMTP
// with `Organix (No-Reply)` sender name and `replyTo: no-reply@organix.invalid`.
//
// Required Secrets (already added in Supabase Dashboard -> Edge Functions -> Secrets):
//   GMAIL_USER         = your Gmail address (e.g. vishakhaviradiya6@gmail.com)
//   GMAIL_APP_PASSWORD = 16-character Google App Password (no spaces)
//   SENDER_NAME        = optional sender name (defaults to "Organix (No-Reply)")
//
// Setup:
//   1. Deploy this function as `send-auth-email` (Verify JWT: OFF).
//   2. Go to Authentication -> Hooks -> Send Email -> enable HTTPS hook -> select `send-auth-email`.

import nodemailer from 'npm:nodemailer@6.9.16';

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: { message: 'Method not allowed' } }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const gmailUser = Deno.env.get('GMAIL_USER');
    const gmailAppPassword = Deno.env.get('GMAIL_APP_PASSWORD');
    const senderName = Deno.env.get('SENDER_NAME') || 'Organix (No-Reply)';
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';

    if (!gmailUser || !gmailAppPassword) {
      return new Response(
        JSON.stringify({ error: { message: 'Missing GMAIL_USER or GMAIL_APP_PASSWORD secret.' } }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const payload = await req.json();
    const userEmail = payload?.user?.email;
    const emailData = payload?.email_data || {};
    const actionType = emailData.email_action_type || 'signup';
    const token = emailData.token || '';
    const tokenHash = emailData.token_hash || '';
    const redirectTo = emailData.redirect_to || emailData.site_url || '';

    if (!userEmail) {
      return new Response(
        JSON.stringify({ error: { message: 'Missing user email in hook payload.' } }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const actionUrl =
      supabaseUrl && tokenHash
        ? `${supabaseUrl}/auth/v1/verify?token=${encodeURIComponent(tokenHash)}&type=${encodeURIComponent(actionType)}${
            redirectTo ? `&redirect_to=${encodeURIComponent(redirectTo)}` : ''
          }`
        : redirectTo;

    let subject = `Notification from ${senderName}`;
    let bodyHtml = '';

    if (actionType === 'signup') {
      subject = 'Verify your email — Organix';
      bodyHtml = `
        <h2 style="margin:0 0 12px;color:#1C1917;">Verify your email</h2>
        <p style="margin:0 0 16px;color:#57534E;font-size:14px;line-height:1.6;">
          Use this verification OTP code to confirm your Organix account:
        </p>
        <div style="margin:16px 0;padding:14px 20px;border-radius:12px;background:#FAF8F4;border:1px solid #E7E5E0;font-size:28px;font-weight:700;letter-spacing:6px;text-align:center;color:#C86D3B;">
          ${token}
        </div>
      `;
    } else if (actionType === 'recovery') {
      subject = 'Reset your password — Organix';
      bodyHtml = `
        <h2 style="margin:0 0 12px;color:#1C1917;">Reset your password</h2>
        <p style="margin:0 0 16px;color:#57534E;font-size:14px;line-height:1.6;">
          Click the button below to set a new password for your Organix account:
        </p>
        <a href="${actionUrl}" style="display:inline-block;padding:10px 20px;border-radius:10px;background:#C86D3B;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;">
          Reset Password
        </a>
      `;
    } else if (actionType === 'email_change') {
      subject = 'Confirm email change — Organix';
      bodyHtml = `
        <h2 style="margin:0 0 12px;color:#1C1917;">Confirm your email change</h2>
        <p style="margin:0 0 16px;color:#57534E;font-size:14px;line-height:1.6;">
          Click the button below to confirm your new email address:
        </p>
        <a href="${actionUrl}" style="display:inline-block;padding:10px 20px;border-radius:10px;background:#C86D3B;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;">
          Confirm Email
        </a>
      `;
    } else {
      subject = 'Sign in link — Organix';
      bodyHtml = `
        <h2 style="margin:0 0 12px;color:#1C1917;">Your Organix sign in code</h2>
        ${
          token
            ? `<div style="margin:16px 0;padding:14px 20px;border-radius:12px;background:#FAF8F4;border:1px solid #E7E5E0;font-size:28px;font-weight:700;letter-spacing:6px;text-align:center;color:#C86D3B;">${token}</div>`
            : ''
        }
        ${
          actionUrl
            ? `<a href="${actionUrl}" style="display:inline-block;padding:10px 20px;border-radius:10px;background:#C86D3B;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;">Continue to Organix</a>`
            : ''
        }
      `;
    }

    const html = `
      <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #E7E5E0;border-radius:16px;background:#FFFDF9;">
        ${bodyHtml}
        <p style="margin:24px 0 0;color:#A8A29E;font-size:12px;">
          This is an automated no-reply message from ${senderName}. Please do not reply to this email.
        </p>
      </div>
    `;

    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: {
        user: gmailUser,
        pass: gmailAppPassword.replace(/\s+/g, ''),
      },
    });

    await transporter.sendMail({
      from: `"${senderName}" <${gmailUser}>`,
      replyTo: 'no-reply@organix.invalid',
      to: userEmail,
      subject,
      html,
    });

    return new Response(JSON.stringify({}), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to send auth email';
    return new Response(JSON.stringify({ error: { message } }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
});
