import transporter from '../config/mailer.js';

const escapeHtml = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const buildCopy = (frontendUrl) => ({
  buyer: {
    subject: 'Welcome to PlotVista — your account is ready',
    preheader: 'Your PlotVista buyer account is verified and ready.',
    heading: 'Your home search starts here',
    intro:
      'Thank you for verifying your email address. Your buyer account is now active, and we are pleased to welcome you. PlotVista brings carefully selected homes and trusted advisors together in one calm place.',
    steps: [
      {
        title: 'Browse handpicked homes',
        text: 'Explore listings in the cities and neighbourhoods you care about.',
      },
      {
        title: 'Save what you love',
        text: 'Keep a shortlist of favourites and compare them side by side.',
      },
      {
        title: 'Talk to trusted advisors',
        text: 'Message verified agents and book viewings when you are ready.',
      },
    ],
    ctaLabel: 'Start exploring',
    ctaUrl: `${frontendUrl}/search`,
  },
  seller: {
    subject: 'Welcome to PlotVista — your seller account is ready',
    preheader: 'Your PlotVista seller account is verified and ready.',
    heading: 'Ready to list your property',
    intro:
      'Thank you for verifying your email address. Your seller account is now active, and we are pleased to welcome you. PlotVista gives you a guided listing tool and a clear view of every enquiry, so you can sell with confidence.',
    steps: [
      {
        title: 'Create your listing',
        text: 'Add photos, pricing and details with a simple step-by-step form.',
      },
      {
        title: 'Reach serious buyers',
        text: 'Your property appears in search results for buyers in your area.',
      },
      {
        title: 'Manage offers and viewings',
        text: 'Track messages, offers and appointments from your listings page.',
      },
    ],
    ctaLabel: 'List your property',
    ctaUrl: `${frontendUrl}/listings/new`,
  },
});

/**
 * Confirmation email sent after the account is verified. Copy changes with the
 * account role. Uses the same calm editorial layout as the OTP email.
 */
export const sendWelcomeEmail = async (email, { role = 'buyer', name = '' } = {}) => {
  const frontendUrl = (
    process.env.FRONTEND_URL || 'http://localhost:5173'
  ).replace(/\/$/, '');
  const copy = buildCopy(frontendUrl)[role] || buildCopy(frontendUrl).buyer;
  const firstName = String(name).trim().split(/\s+/)[0] || '';
  const greeting = firstName ? `Dear ${firstName},` : 'Hello,';
  const safeGreeting = escapeHtml(greeting);
  const safeName = escapeHtml(firstName);
  const year = new Date().getFullYear();

  await transporter.sendMail({
    from: `"PlotVista" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: copy.subject,
    text: [
      'Welcome to PlotVista',
      '',
      firstName ? `Dear ${firstName},` : 'Hello,',
      '',
      copy.intro,
      '',
      ...copy.steps.map((step) => `${step.title}: ${step.text}`),
      '',
      `${copy.ctaLabel}: ${copy.ctaUrl}`,
      '',
      'If you need help at any time, reply to this email and our team will be glad to assist.',
      '',
      'Warm regards,',
      'The PlotVista Team',
      '',
      `© ${year} PlotVista. All rights reserved.`,
    ].join('\n'),
    html: `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <title>${copy.subject}</title>
        </head>
        <body style="margin:0;padding:0;background:#f5f5f4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#171717;">
          <div style="display:none;font-size:1px;color:#f5f5f4;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">
            ${copy.preheader}
          </div>

          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f4;padding:40px 16px;">
            <tr>
              <td align="center">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e5e5e5;border-radius:16px;overflow:hidden;">

                  <tr>
                    <td style="padding:32px 40px 8px 40px;">
                      <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:18px;letter-spacing:6px;text-transform:uppercase;color:#171717;font-weight:600;">PlotVista</p>
                    </td>
                  </tr>

                  <tr>
                    <td style="padding:16px 40px 0 40px;">
                      <p style="margin:0 0 10px 0;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#a3a3a3;">Welcome</p>
                      <h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:28px;line-height:1.3;color:#171717;font-weight:600;">${copy.heading}</h1>
                    </td>
                  </tr>

                  <tr>
                    <td style="padding:20px 40px 0 40px;">
                      <p style="margin:0 0 12px 0;font-size:15px;line-height:1.65;color:#171717;">${safeGreeting}</p>
                      <p style="margin:0;font-size:15px;line-height:1.65;color:#404040;">${copy.intro}</p>
                    </td>
                  </tr>

                  ${copy.steps
                    .map(
                      (step) => `
                  <tr>
                    <td style="padding:20px 40px 0 40px;">
                      <p style="margin:0;font-size:14px;line-height:1.5;color:#171717;font-weight:600;">${step.title}</p>
                      <p style="margin:4px 0 0 0;font-size:14px;line-height:1.6;color:#525252;">${step.text}</p>
                    </td>
                  </tr>`,
                    )
                    .join('')}

                  <tr>
                    <td align="center" style="padding:28px 40px 0 40px;">
                      <a href="${copy.ctaUrl}" style="display:inline-block;background:#0284c7;color:#ffffff;font-size:14px;font-weight:600;letter-spacing:1px;text-decoration:none;padding:14px 32px;border-radius:10px;">${copy.ctaLabel}</a>
                    </td>
                  </tr>

                  <tr>
                    <td style="padding:12px 40px 0 40px;">
                      <p style="margin:0;font-size:12px;line-height:1.6;color:#737373;text-align:center;">Or open <a href="${copy.ctaUrl}" style="color:#0284c7;text-decoration:underline;">${copy.ctaUrl}</a> in your browser.</p>
                    </td>
                  </tr>

                  <tr>
                    <td style="padding:32px 40px 0 40px;">
                      <div style="border-top:1px solid #e5e5e5;"></div>
                    </td>
                  </tr>

                  <tr>
                    <td style="padding:20px 40px 32px 40px;">
                      <p style="margin:0 0 14px 0;font-size:13px;line-height:1.65;color:#525252;">If you need help at any time, reply to this email and our team will be glad to assist.</p>
                      <p style="margin:0 0 14px 0;font-size:13px;line-height:1.65;color:#525252;">Warm regards,<br />${safeName ? `${safeName}<br />` : ''}The PlotVista Team</p>
                      <p style="margin:0;font-size:11px;color:#a3a3a3;">&copy; ${year} PlotVista. All rights reserved.</p>
                    </td>
                  </tr>

                </table>
              </td>
            </tr>
          </table>
        </body>
      </html>
    `,
  });
};
