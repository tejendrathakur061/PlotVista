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

const formatDate = (value) =>
  new Intl.DateTimeFormat('en-US', {
    dateStyle: 'long',
    timeZone: 'UTC',
  }).format(new Date(value));

export const sendRenewalReminderEmail = async ({
  email,
  name,
  title,
  listingId,
  expiresAt,
  renewLink,
}) => {
  const safeName = escapeHtml(name || 'there');
  const safeTitle = escapeHtml(title || 'your property');
  const safeLink = escapeHtml(renewLink);
  const safeExpiry = escapeHtml(formatDate(expiresAt));
  const year = new Date().getFullYear();
  const subject = 'Your listing is about to expire — renew it?';

  await transporter.sendMail({
    from: `"PlotVista" <${process.env.EMAIL_USER}>`,
    to: email,
    subject,
    html: `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <title>${subject}</title>
        </head>
        <body style="margin:0;padding:0;background:#f5f5f4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#171717;">
          <div style="display:none;font-size:1px;color:#f5f5f4;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">
            Your PlotVista listing expires on ${safeExpiry}. Renew it to keep it active.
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
                      <p style="margin:0 0 10px 0;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#a3a3a3;">Renewal reminder</p>
                      <h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:28px;line-height:1.3;color:#171717;font-weight:600;">Your listing is about to expire, ${safeName}.</h1>
                    </td>
                  </tr>

                  <tr>
                    <td style="padding:20px 40px 0 40px;">
                      <p style="margin:0;font-size:15px;line-height:1.65;color:#404040;">Your listing stays active until ${safeExpiry}. Renew it in one click to keep it visible to buyers for another cycle.</p>
                    </td>
                  </tr>

                  <tr>
                    <td style="padding:24px 40px 0 40px;">
                      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fafaf9;border:1px solid #e5e5e5;border-radius:10px;">
                        <tr>
                          <td style="padding:16px 18px;">
                            <p style="margin:0 0 6px 0;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#a3a3a3;">Your listing</p>
                            <p style="margin:0;font-size:15px;line-height:1.5;font-weight:600;color:#171717;">${safeTitle}</p>
                            <p style="margin:10px 0 0 0;font-size:12px;color:#737373;">Listing reference ${escapeHtml(listingId)}</p>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>

                  <tr>
                    <td style="padding:28px 40px 0 40px;">
                      <table role="presentation" cellpadding="0" cellspacing="0">
                        <tr>
                          <td align="center" style="background:#171717;border-radius:999px;">
                            <a href="${safeLink}" style="display:inline-block;padding:14px 36px;color:#ffffff;text-decoration:none;font-size:14px;font-weight:500;letter-spacing:0.3px;">Renew listing</a>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>

                  <tr>
                    <td style="padding:20px 40px 0 40px;">
                      <p style="margin:0 0 8px 0;font-size:12px;color:#a3a3a3;">If the button doesn't work, copy and paste this link into your browser:</p>
                      <p style="margin:0;font-size:12px;line-height:1.6;color:#171717;word-break:break-all;">${safeLink}</p>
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
