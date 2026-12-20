/**
 * Stage 4: email template for saved-search alerts.
 * Called by notificationService so delivery, preferences, and transporter
 * usage stay in the Stage 1 notification system.
 */

const escapeHtml = (value) =>
  String(value ?? '').replace(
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

const currency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

const RENT_PERIOD_LABELS = {
  monthly: 'month',
  yearly: 'year',
};

export const formatSavedSearchPrice = (price, { mode, rentPeriod } = {}) => {
  const amount = Number(price);
  if (!Number.isFinite(amount)) return 'Price on request';
  const formatted = currency.format(amount);
  if (mode !== 'rent') return formatted;
  return `${formatted} / ${RENT_PERIOD_LABELS[rentPeriod] || 'month'}`;
};

const formatPercent = (value) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return null;
  const rounded = Math.round(number * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}%`;
};

const safeHttpUrl = (value) => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : null;
};

const subjectFor = (eventType, payload) => {
  const name = payload.savedSearchName || 'Saved search';
  if (eventType === 'saved_search_price_drop') {
    return `Price drop on a listing matching '${name}'`;
  }
  return `New listing matches your saved search '${name}'`;
};

const buildText = (eventType, payload, priceLine, oldPriceLine) => {
  const lines = [
    eventType === 'saved_search_price_drop'
      ? `Price drop on a listing matching '${payload.savedSearchName || 'Saved search'}'.`
      : `A new listing matches your saved search '${payload.savedSearchName || 'Saved search'}'.`,
    '',
    `Listing: ${payload.listingTitle || 'Listing'}`,
    priceLine,
  ];
  if (oldPriceLine) lines.push(oldPriceLine);
  lines.push('', `View listing: ${payload.listingDetailUrl || ''}`);
  if (payload.runSearchUrl) lines.push(`View all matches: ${payload.runSearchUrl}`);
  lines.push(
    '',
    'Manage notification preferences in your PlotVista account.',
  );
  return lines.join('\n');
};

/**
 * Returns { subject, text, html } for saved-search events, or null for other
 * event types.
 */
export const buildSavedSearchEmail = (eventType, payload = {}) => {
  if (
    eventType !== 'saved_search_new_match' &&
    eventType !== 'saved_search_price_drop'
  ) {
    return null;
  }

  const p = payload || {};
  const isDrop = eventType === 'saved_search_price_drop';
  const listingTitle = p.listingTitle || 'Listing';
  const searchName = p.savedSearchName || 'Saved search';
  const listingUrl = safeHttpUrl(p.listingDetailUrl) || '#';
  const searchUrl = safeHttpUrl(p.runSearchUrl);
  const thumbnailUrl = safeHttpUrl(p.thumbnailUrl);
  const priceText = formatSavedSearchPrice(p.price, {
    mode: p.listingMode,
    rentPeriod: p.rentPeriod,
  });
  const oldPriceText = isDrop
    ? formatSavedSearchPrice(p.oldPrice, {
        mode: p.listingMode,
        rentPeriod: p.rentPeriod,
      })
    : null;

  const priceLine = isDrop ? `New price: ${priceText}` : `Price: ${priceText}`;
  const oldPriceLine = isDrop ? `Previous price: ${oldPriceText}` : null;
  const subject = subjectFor(eventType, p);
  const text = buildText(eventType, p, priceLine, oldPriceLine);

  const safeTitle = escapeHtml(listingTitle);
  const safeSearch = escapeHtml(searchName);
  const safeListingUrl = escapeHtml(listingUrl);
  const safeSearchUrl = searchUrl ? escapeHtml(searchUrl) : null;
  const safeThumb = thumbnailUrl ? escapeHtml(thumbnailUrl) : null;
  const safePrice = escapeHtml(priceText);
  const safeOldPrice = oldPriceText ? escapeHtml(oldPriceText) : null;
  const dropAmount =
    isDrop && Number.isFinite(Number(p.priceDropAmount))
      ? escapeHtml(formatSavedSearchPrice(p.priceDropAmount, {}))
      : null;
  const dropPct = isDrop ? formatPercent(p.priceDropPct) : null;
  const dropSummary = [
    dropAmount ? `Save ${dropAmount}` : null,
    dropPct ? `(${dropPct})` : null,
  ]
    .filter(Boolean)
    .join(' ');
  const year = new Date().getFullYear();

  const thumbnailHtml = safeThumb
    ? `<tr>
                    <td style="padding:24px 40px 0 40px;">
                      <img src="${safeThumb}" alt="${safeTitle}" width="480" style="display:block;width:100%;max-width:480px;height:auto;border-radius:10px;border:1px solid #e5e5e5;" />
                    </td>
                  </tr>`
    : '';

  const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <title>${escapeHtml(subject)}</title>
        </head>
        <body style="margin:0;padding:0;background:#f5f5f4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#171717;">
          <div style="display:none;font-size:1px;color:#f5f5f4;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">
            ${escapeHtml(text.split('\n')[0])}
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
                      <p style="margin:0 0 10px 0;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#a3a3a3;">Saved search alert</p>
                      <h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:1.3;color:#171717;font-weight:600;">${escapeHtml(subject)}</h1>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:20px 40px 0 40px;">
                      <p style="margin:0;font-size:15px;line-height:1.65;color:#404040;">${isDrop ? `A listing in your saved search <strong>${safeSearch}</strong> has a lower price.` : `A new listing matches your saved search <strong>${safeSearch}</strong>.`}</p>
                    </td>
                  </tr>
                  ${thumbnailHtml}
                  <tr>
                    <td style="padding:24px 40px 0 40px;">
                      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fafaf9;border:1px solid #e5e5e5;border-radius:10px;">
                        <tr>
                          <td style="padding:16px 18px;">
                            <p style="margin:0 0 6px 0;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#a3a3a3;">Listing</p>
                            <p style="margin:0;font-size:16px;line-height:1.5;font-weight:600;color:#171717;">${safeTitle}</p>
                            <p style="margin:10px 0 0 0;font-size:15px;color:#171717;">${safePrice}${isDrop && safeOldPrice ? ` <span style="font-size:13px;color:#737373;text-decoration:line-through;">${safeOldPrice}</span>` : ''}</p>
                            ${dropSummary ? `<p style="margin:6px 0 0 0;font-size:13px;color:#047857;">${escapeHtml(dropSummary)}</p>` : ''}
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
                            <a href="${safeListingUrl}" style="display:inline-block;padding:14px 32px;color:#ffffff;text-decoration:none;font-size:14px;font-weight:500;letter-spacing:0.3px;">View listing</a>
                          </td>
                        </tr>
                      </table>
                      ${safeSearchUrl ? `<p style="margin:18px 0 0 0;font-size:13px;"><a href="${safeSearchUrl}" style="color:#171717;text-decoration:underline;">View all matches</a></p>` : ''}
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:20px 40px 0 40px;">
                      <p style="margin:0;font-size:12px;line-height:1.6;color:#737373;">Manage notification preferences in your PlotVista account. This is an automated message — please do not reply directly to this email.</p>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:20px 40px 32px 40px;">
                      <p style="margin:0;font-size:11px;color:#a3a3a3;">&copy; ${year} PlotVista. All rights reserved.</p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </body>
      </html>
    `;

  return { subject, text, html };
};
