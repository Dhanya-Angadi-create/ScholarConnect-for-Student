import nodemailer from 'nodemailer';

export interface SendEmailInput {
  to: string;
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
}

export interface SendEmailResult {
  delivered: boolean;
  provider: 'resend' | 'smtp' | 'none';
  reason?: 'not_configured' | 'invalid_recipient' | 'send_failed';
  error?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getSupportInboxEmail(): string {
  const configured =
    process.env.SUPPORT_EMAIL?.trim() ||
    process.env.SMTP_USER?.trim() ||
    'dhanyaangadi126@gmail.com';
  return sanitizeHeaderValue(configured);
}

export function getMailerStatus(): {
  configured: boolean;
  provider: 'resend' | 'smtp' | 'none';
  supportInbox: string;
} {
  const supportInbox = getSupportInboxEmail();
  if (process.env.RESEND_API_KEY?.trim()) {
    return { configured: true, provider: 'resend', supportInbox };
  }
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  const smtpHost =
    process.env.SMTP_HOST?.trim() ||
    (smtpUser && /@(gmail|googlemail)\.com$/i.test(smtpUser) ? 'smtp.gmail.com' : '');
  if (smtpUser && smtpPass && smtpHost) {
    return { configured: true, provider: 'smtp', supportInbox };
  }
  return { configured: false, provider: 'none', supportInbox };
}

export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const to = sanitizeHeaderValue(input.to);
  const subject = sanitizeHeaderValue(input.subject);
  const replyTo = input.replyTo ? sanitizeHeaderValue(input.replyTo) : undefined;

  if (!EMAIL_RE.test(to)) {
    return { delivered: false, provider: 'none', reason: 'invalid_recipient' };
  }

  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (resendKey) {
    try {
      const fromAddress = sanitizeHeaderValue(
        process.env.EMAIL_FROM?.trim() || 'ScholarConnect Support <onboarding@resend.dev>'
      );
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [to],
          subject,
          text: input.text,
          html: input.html,
          ...(replyTo && EMAIL_RE.test(replyTo) ? { reply_to: replyTo } : {}),
        }),
      });
      if (!res.ok) {
        const body = await res.text();
        console.error('Resend API email delivery failed:', res.status, body);
        return {
          delivered: false,
          provider: 'resend',
          reason: 'send_failed',
          error: `Email provider rejected request (${res.status}).`,
        };
      }
      return { delivered: true, provider: 'resend' };
    } catch (err) {
      console.error('Resend network error:', err);
      return {
        delivered: false,
        provider: 'resend',
        reason: 'send_failed',
        error: err instanceof Error ? err.message : 'Network error sending email.',
      };
    }
  }

  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  const smtpHost =
    process.env.SMTP_HOST?.trim() ||
    (smtpUser && /@(gmail|googlemail)\.com$/i.test(smtpUser) ? 'smtp.gmail.com' : '');

  if (smtpUser && smtpPass && smtpHost) {
    try {
      const port = Number(process.env.SMTP_PORT) || 465;
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port,
        secure: port === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });

      const fromAddress = sanitizeHeaderValue(
        process.env.EMAIL_FROM?.trim() || `ScholarConnect Support <${smtpUser}>`
      );

      await transporter.sendMail({
        from: fromAddress,
        to,
        subject,
        text: input.text,
        html: input.html,
        ...(replyTo && EMAIL_RE.test(replyTo) ? { replyTo } : {}),
      });

      return { delivered: true, provider: 'smtp' };
    } catch (err) {
      console.error('SMTP email delivery failed:', err);
      return {
        delivered: false,
        provider: 'smtp',
        reason: 'send_failed',
        error: err instanceof Error ? err.message : 'SMTP delivery failed.',
      };
    }
  }

  return { delivered: false, provider: 'none', reason: 'not_configured' };
}
