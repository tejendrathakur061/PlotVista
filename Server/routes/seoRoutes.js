import express from 'express';
import Property from '../models/Property.js';
import User from '../models/User.js';

const router = express.Router();

const SITE_URL = (process.env.PUBLIC_SITE_URL ||
  process.env.FRONTEND_URL ||
  'http://localhost:5173').replace(/\/$/, '');
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour
const SITEMAP_LIMIT = 50000;

let cache = { xml: null, expires: 0 };

const escapeXml = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const isoDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
};

const buildSitemap = async () => {
  const [listings, agents] = await Promise.all([
    Property.find({ stage: 'active' })
      .select('_id updatedAt')
      .sort({ updatedAt: -1 })
      .lean(),
    User.find({ role: 'seller' }).select('_id updatedAt').lean(),
  ]);

  const urls = [];

  urls.push({
    loc: `${SITE_URL}/`,
    lastmod: null,
    changefreq: 'daily',
    priority: '1.0',
  });
  urls.push({
    loc: `${SITE_URL}/search`,
    lastmod: null,
    changefreq: 'daily',
    priority: '0.8',
  });

  listings.forEach((listing) => {
    urls.push({
      loc: `${SITE_URL}/listings/${listing._id}`,
      lastmod: isoDate(listing.updatedAt),
      changefreq: 'weekly',
      priority: '0.7',
    });
  });

  agents.forEach((agent) => {
    urls.push({
      loc: `${SITE_URL}/agents/${agent._id}`,
      lastmod: isoDate(agent.updatedAt),
      changefreq: 'weekly',
      priority: '0.5',
    });
  });

  if (urls.length <= SITEMAP_LIMIT) {
    const body = urls
      .map(
        (entry) => `  <url>
    <loc>${escapeXml(entry.loc)}</loc>${entry.lastmod ? `\n    <lastmod>${entry.lastmod}</lastmod>` : ''}
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>
  </url>`,
      )
      .join('\n');

    return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>`;
  }

  // Split into child sitemaps when over the limit.
  const chunks = [];
  const listingUrls = urls.filter((u) => u.loc.includes('/listings/'));
  for (let i = 0; i < listingUrls.length; i += SITEMAP_LIMIT) {
    chunks.push(listingUrls.slice(i, i + SITEMAP_LIMIT));
  }

  const indexEntries = chunks
    .map(
      (_, index) => `  <sitemap>
    <loc>${escapeXml(`${SITE_URL}/sitemap-${index + 1}.xml`)}</loc>
  </sitemap>`,
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${indexEntries}
</sitemapindex>`;
};

router.get('/sitemap.xml', async (req, res) => {
  try {
    const now = Date.now();
    if (cache.xml && cache.expires > now) {
      res.type('application/xml');
      return res.send(cache.xml);
    }
    const xml = await buildSitemap();
    cache = { xml, expires: now + CACHE_TTL_MS };
    res.type('application/xml');
    res.send(xml);
  } catch (error) {
    console.error('Sitemap generation failed:', error.message);
    res.status(500).send('Unable to generate sitemap.');
  }
});

router.get('/robots.txt', (req, res) => {
  const body = `User-agent: *
Allow: /
Disallow: /admin/
Disallow: /profile/
Disallow: /messages/
Disallow: /agent/
Disallow: /api/

Sitemap: ${SITE_URL}/sitemap.xml
`;
  res.type('text/plain');
  res.send(body);
});

export default router;