import transporter from '../config/mailer.js';

const EMAIL_TIMEOUT_MS = 10_000;
const DEFAULT_SENDER_NAME = 'PlotVista';
const BREVO_ENDPOINT = 'https://api.brevo.com/v3/smtp/email';

const parseSender = (rawFrom) => {
  const raw = typeof rawFrom === 'string' ? rawFrom.trim() : '';
  const match = raw.match(/^"?([^"<]*?)"?\s*<([^>]+)>$/);
  if (match) {
    return {
      name: match[1].trim() || DEFAULT_SENDER_NAME,
      email: match[2].trim(),
    };
  }
  if (raw.includes('@')) {
    return { name: DEFAULT_SENDER_NAME, email: raw };
  }
  return {
    name: DEFAULT_SENDER_NAME,
    email:
      process.env.EMAIL_USER ||
      process.env.SMTP_USER ||
      'noreply@plotvista.com',
  };
};

const smtpFrom = () =>
  process.env.EMAIL_USER
    ? `"${DEFAULT_SENDER_NAME}" <${process.env.EMAIL_USER}>`
    : process.env.EMAIL_FROM ||
      `"${DEFAULT_SENDER_NAME}" <noreply@plotvista.com>`;

const sendViaBrevo = async ({ to, subject, html, text }) => {
  const sender = parseSender(process.env.EMAIL_FROM);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), EMAIL_TIMEOUT_MS);

  try {
    const response = await fetch(BREVO_ENDPOINT, {
      method: 'POST',
      headers: {
        'api-key': process.env.BREVO_API_KEY,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        sender,
        to: [{ email: to }],
        subject,
        htmlContent: html || text || '',
        ...(text ? { textContent: text } : {}),
      }),
      signal: controller.signal,
    });

    const bodyText = await response.text();
    let body = null;
    try {
      body = bodyText ? JSON.parse(bodyText) : null;
    } catch {
      body = null;
    }

    if (!response.ok) {
      throw new Error(
        body?.message || `Brevo email request failed with status ${response.status}.`,
      );
    }

    return { messageId: body?.messageId || null };
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error('Email request timed out.');
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
};

export const sendEmail = async ({ to, subject, html, text }) => {
  const message = {
    to,
    subject,
    ...(text ? { text } : {}),
    ...(html ? { html } : {}),
  };

  if (process.env.BREVO_API_KEY?.trim()) {
    return sendViaBrevo(message);
  }

  return transporter.sendMail({
    from: smtpFrom(),
    ...message,
  });
};

export default sendEmail;
