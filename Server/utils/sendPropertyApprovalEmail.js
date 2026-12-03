import transporter from '../config/mailer.js';

const escapeHtml = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[character],
  );

export const sendPropertyApprovalEmail = async ({ email, name, title }) => {
  const safeName = escapeHtml(name || 'there');
  const safeTitle = escapeHtml(title || 'your property');
  const year = new Date().getFullYear();

  await transporter.sendMail({
    from: `"PlotVista" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: 'Congratulations — your PlotVista listing is now live',
    html: `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <title>Your listing is now live</title>
        </head>
        <body style="margin:0;padding:0;background:#f5f5f4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#171717;">
          <div style="display:none;font-size:1px;color:#f5f5f4;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">
            Congratulations! Your listing has been approved and is now active on PlotVista.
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
                      <p style="margin:0 0 10px 0;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#a3a3a3;">Listing approved</p>
                      <h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:28px;line-height:1.3;color:#171717;font-weight:600;">Congratulations, ${safeName}!</h1>
                    </td>
                  </tr>

                  <tr>
                    <td style="padding:20px 40px 0 40px;">
                      <p style="margin:0;font-size:15px;line-height:1.65;color:#404040;">Your property has been approved and is now active on PlotVista. Buyers can discover your listing, and you can manage it anytime from My Listings.</p>
                    </td>
                  </tr>

                  <tr>
                    <td style="padding:24px 40px 0 40px;">
                      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fafaf9;border:1px solid #e5e5e5;border-radius:10px;">
                        <tr>
                          <td style="padding:16px 18px;">
                            <p style="margin:0 0 6px 0;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#a3a3a3;">Your listing</p>
                            <p style="margin:0;font-size:15px;line-height:1.5;font-weight:600;color:#171717;">${safeTitle}</p>
                            <p style="margin:10px 0 0 0;font-size:12px;color:#047857;">Active on PlotVista</p>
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
