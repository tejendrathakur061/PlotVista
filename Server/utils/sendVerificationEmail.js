import transporter from '../config/mailer.js';

export const sendVerificationEmail = async (email, token) => {
  if (!process.env.FRONTEND_URL) {
    throw new Error('FRONTEND_URL must be configured');
  }

  const verificationLink =
    `${process.env.FRONTEND_URL.replace(/\/$/, '')}/verify-email` +
    `?token=${encodeURIComponent(token)}`;

  const year = new Date().getFullYear();

  await transporter.sendMail({
    from: `"PlotVista" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: 'Confirm your email address — PlotVista',
    html: `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <title>Confirm your email address</title>
        </head>
        <body style="margin:0;padding:0;background:#f5f5f4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#171717;">
          <div style="display:none;font-size:1px;color:#f5f5f4;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">
            Confirm your email to activate your PlotVista account.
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
                      <h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:28px;line-height:1.3;color:#171717;font-weight:600;">Confirm your email address</h1>
                    </td>
                  </tr>

                  <tr>
                    <td style="padding:20px 40px 0 40px;">
                      <p style="margin:0 0 8px 0;font-size:15px;line-height:1.65;color:#404040;">Thank you for joining PlotVista — a curated space for discovering distinctive homes and connecting with trusted advisors.</p>
                      <p style="margin:0;font-size:15px;line-height:1.65;color:#404040;">To activate your account, please confirm your email address.</p>
                    </td>
                  </tr>

                  <tr>
                    <td style="padding:28px 40px 0 40px;">
                      <table role="presentation" cellpadding="0" cellspacing="0">
                        <tr>
                          <td align="center" style="background:#171717;border-radius:999px;">
                            <a href="${verificationLink}" style="display:inline-block;padding:14px 36px;color:#ffffff;text-decoration:none;font-size:14px;font-weight:500;letter-spacing:0.3px;">Verify email</a>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>

                  <tr>
                    <td style="padding:20px 40px 0 40px;">
                      <p style="margin:0;font-size:13px;line-height:1.65;color:#737373;">This link expires in 24 hours. If it expires, you can request a new verification email from the login page.</p>
                    </td>
                  </tr>

                  <tr>
                    <td style="padding:24px 40px 0 40px;">
                      <p style="margin:0 0 8px 0;font-size:12px;color:#a3a3a3;">If the button doesn't work, copy and paste this link into your browser:</p>
                      <p style="margin:0;font-size:12px;line-height:1.6;color:#171717;word-break:break-all;">${verificationLink}</p>
                    </td>
                  </tr>

                  <tr>
                    <td style="padding:32px 40px 0 40px;">
                      <div style="border-top:1px solid #e5e5e5;"></div>
                    </td>
                  </tr>

                  <tr>
                    <td style="padding:20px 40px 32px 40px;">
                      <p style="margin:0 0 10px 0;font-size:12px;line-height:1.6;color:#737373;">If you didn't create a PlotVista account, you can safely ignore this email.</p>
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
