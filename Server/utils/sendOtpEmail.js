import transporter from '../config/mailer.js';

const COPY = {
  signup: {
    subject: 'Your PlotVista verification code',
    label: 'Welcome',
    heading: 'Verify your email address',
    preheader: 'Your PlotVista verification code expires in 10 minutes.',
    intro:
      'Thank you for joining PlotVista. Enter this code to verify your email address.',
    ignore:
      "If you didn't create a PlotVista account, you can safely ignore this email.",
  },
  password_reset: {
    subject: 'Your PlotVista password reset code',
    label: 'Security',
    heading: 'Reset your password',
    preheader: 'Your PlotVista password reset code expires in 10 minutes.',
    intro:
      'We received a request to reset the password for your PlotVista account. Enter this code to choose a new password.',
    ignore:
      "If you didn't request this, you can safely ignore this email — your password will not change.",
  },
};

/**
 * Send a 6-digit one-time code by email. There is no link and no button, so
 * the code can be entered on any device.
 */
export const sendOtpEmail = async (email, otp, purpose = 'signup') => {
  const copy = COPY[purpose] || COPY.signup;
  const code = String(otp);
  const spacedCode = code.split('').join(' ');
  const year = new Date().getFullYear();

  await transporter.sendMail({
    from: `"PlotVista" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: copy.subject,
    text: `Your ${
      purpose === 'password_reset' ? 'password reset' : 'verification'
    } code is: ${code}\n\nThis code expires in 10 minutes.\n\n${copy.ignore}\n\n© ${year} PlotVista. All rights reserved.`,
    html: `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <title>${copy.heading}</title>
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
                      <p style="margin:0 0 10px 0;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#a3a3a3;">${copy.label}</p>
                      <h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:28px;line-height:1.3;color:#171717;font-weight:600;">${copy.heading}</h1>
                    </td>
                  </tr>

                  <tr>
                    <td style="padding:20px 40px 0 40px;">
                      <p style="margin:0;font-size:15px;line-height:1.65;color:#404040;">${copy.intro}</p>
                    </td>
                  </tr>

                  <tr>
                    <td align="center" style="padding:28px 40px 0 40px;">
                      <table role="presentation" cellpadding="0" cellspacing="0" style="background:#fafaf9;border:1px solid #e5e5e5;border-radius:12px;">
                        <tr>
                          <td style="padding:18px 28px;">
                            <p style="margin:0;font-family:'SFMono-Regular',Consolas,Menlo,monospace;font-size:32px;line-height:1.2;letter-spacing:8px;color:#0284c7;font-weight:700;">${spacedCode}</p>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>

                  <tr>
                    <td style="padding:12px 40px 0 40px;">
                      <p style="margin:0;font-size:13px;line-height:1.65;color:#737373;">This code expires in 10 minutes.</p>
                    </td>
                  </tr>

                  <tr>
                    <td style="padding:32px 40px 0 40px;">
                      <div style="border-top:1px solid #e5e5e5;"></div>
                    </td>
                  </tr>

                  <tr>
                    <td style="padding:20px 40px 32px 40px;">
                      <p style="margin:0 0 10px 0;font-size:12px;line-height:1.6;color:#737373;">${copy.ignore}</p>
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
