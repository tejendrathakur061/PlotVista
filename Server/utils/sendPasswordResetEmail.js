import transporter from '../config/mailer.js';

export const sendPasswordResetEmail = async (email, token) => {
  if (!process.env.FRONTEND_URL) {
    throw new Error('FRONTEND_URL must be configured');
  }

  const resetLink =
    `${process.env.FRONTEND_URL.replace(/\/$/, '')}/reset-password` +
    `?token=${encodeURIComponent(token)}`;

  const year = new Date().getFullYear();

  await transporter.sendMail({
    from: `"PlotVista" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: 'Reset your PlotVista password',
    html: `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <title>Reset your password</title>
        </head>
        <body style="margin:0;padding:0;background:#f5f5f4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#171717;">
          <div style="display:none;font-size:1px;color:#f5f5f4;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">
            A password reset was requested for your PlotVista account. This link expires in 30 minutes.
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
                      <p style="margin:0 0 10px 0;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#a3a3a3;">Security</p>
                      <h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:28px;line-height:1.3;color:#171717;font-weight:600;">Reset your password</h1>
                    </td>
                  </tr>

                  <tr>
                    <td style="padding:20px 40px 0 40px;">
                      <p style="margin:0 0 8px 0;font-size:15px;line-height:1.65;color:#404040;">We received a request to reset the password for your PlotVista account.</p>
                      <p style="margin:0;font-size:15px;line-height:1.65;color:#404040;">Click the button below to choose a new password. This link expires in 30 minutes for your security.</p>
                    </td>
                  </tr>

                  <tr>
                    <td style="padding:28px 40px 0 40px;">
                      <table role="presentation" cellpadding="0" cellspacing="0">
                        <tr>
                          <td align="center" style="background:#171717;border-radius:999px;">
                            <a href="${resetLink}" style="display:inline-block;padding:14px 36px;color:#ffffff;text-decoration:none;font-size:14px;font-weight:500;letter-spacing:0.3px;">Reset password</a>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>

                  <tr>
                    <td style="padding:20px 40px 0 40px;">
                      <p style="margin:0;font-size:13px;line-height:1.65;color:#737373;">If the button above doesn't work, copy and paste this link into your browser:</p>
                      <p style="margin:8px 0 0 0;font-size:12px;line-height:1.6;color:#171717;word-break:break-all;">${resetLink}</p>
                    </td>
                  </tr>

                  <tr>
                    <td style="padding:24px 40px 0 40px;">
                      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fafaf9;border:1px solid #e5e5e5;border-radius:10px;">
                        <tr>
                          <td style="padding:14px 16px;">
                            <p style="margin:0;font-size:12px;line-height:1.6;color:#525252;"><strong style="color:#171717;">Didn't request this?</strong> You can safely ignore this email — your password will not change. If you're concerned, review your signed-in devices from your profile page.</p>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>

                  <tr>
                    <td style="padding:32px 40px 0 40px;">
                      <div style="border-top:1px solid #e5e5e5;"></div>
                    </td>
                  </tr>

                  <tr>
                    <td style="padding:20px 40px 32px 40px;">
                      <p style="margin:0 0 10px 0;font-size:12px;line-height:1.6;color:#737373;">This is an automated message — please do not reply directly to this email.</p>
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
