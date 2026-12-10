/** Public pages listed in the sitemap, besides one page per route. */
export const staticPages = [
  '/',
  '/routes',
  '/hire',
  '/about',
  '/faq',
  '/contact',
  '/terms',
  '/privacy',
  '/refunds',
];

const escapeXml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function sitemapXml(siteUrl: string, routes: readonly { slug: string }[]): string {
  const base = siteUrl.replace(/\/$/, '');
  const paths = [
    ...staticPages,
    ...routes.map((route) => `/bus/${encodeURIComponent(route.slug)}`),
  ];
  const urls = paths.map((path) => `  <url><loc>${escapeXml(base + path)}</loc></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

/** Account, booking and ticket pages are private; search results change every day. */
export function robotsTxt(siteUrl: string): string {
  const base = siteUrl.replace(/\/$/, '');
  return [
    'User-agent: *',
    'Disallow: /checkout',
    'Disallow: /booking/',
    'Disallow: /bookings',
    'Disallow: /account',
    'Disallow: /sign-in',
    'Disallow: /t/',
    'Disallow: /search',
    `Sitemap: ${base}/sitemap.xml`,
    '',
  ].join('\n');
}
