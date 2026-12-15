// Supabase Edge Function: send-project-email
// Sends a notification email via Gmail SMTP when an Admin adds a member to a project.
//
// Required Edge Function Secrets (set in Supabase Dashboard -> Edge Functions -> Secrets):
//   GMAIL_USER         = your Gmail address (e.g. vishakhaviradiya6@gmail.com)
//   GMAIL_APP_PASSWORD = 16-character Google App Password (no spaces)
//   SENDER_NAME        = optional sender name (defaults to "Organix")

import nodemailer from 'npm:nodemailer@6.9.16';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    const gmailUser = Deno.env.get('GMAIL_USER');
    const gmailAppPassword = Deno.env.get('GMAIL_APP_PASSWORD');
    const senderName = Deno.env.get('SENDER_NAME') || 'Organix (No-Reply)';

    if (!gmailUser || !gmailAppPassword) {
      return new Response(
        JSON.stringify({ error: 'Missing GMAIL_USER or GMAIL_APP_PASSWORD secret.' }),
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const { to, memberName, projectName, assignedBy, appUrl } = await req.json();

    if (!to || !projectName) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields: to, projectName.' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: {
        user: gmailUser,
        pass: gmailAppPassword.replace(/\s+/g, ''),
      },
    });

    const safeMember = memberName || 'there';
    const safeBy = assignedBy || 'Admin';
    const safeUrl = appUrl || '';

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #E7E5E0; border-radius: 16px; background: #FFFDF9;">
        <h2 style="margin: 0 0 12px; color: #1C1917;">Added to project: ${projectName}</h2>
        <p style="margin: 0 0 16px; color: #57534E; font-size: 14px; line-height: 1.6;">
          Hi <strong>${safeMember}</strong>,<br/>
          <strong>${safeBy}</strong> has added you to the project <strong>${projectName}</strong> on ${senderName}.
        </p>
        ${
          safeUrl
            ? `<a href="${safeUrl}" style="display: inline-block; padding: 10px 20px; border-radius: 10px; background: #C86D3B; color: #FFFFFF; text-decoration: none; font-size: 14px; font-weight: 600;">Open Project</a>`
            : ''
        }
        <p style="margin: 20px 0 0; color: #A8A29E; font-size: 12px;">
          This is an automated no-reply message from ${senderName}. Please do not reply to this email.
        </p>
      </div>
    `;

    await transporter.sendMail({
      from: `"${senderName}" <${gmailUser}>`,
      replyTo: 'no-reply@organix.invalid',
      to,
      subject: `You were added to "${projectName}" on ${senderName}`,
      html,
    });

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to send email';
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
