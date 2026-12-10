/** Production settings. The gateway and the site address are public; there are no secrets in the web app. */
export const environment = {
  production: true,
  /** The API gateway, called by browsers and by the SSR server. */
  apiBaseUrl: 'https://api.payani.lk',
  /** This website's public address, for canonical links, sitemaps and share cards. */
  siteUrl: 'https://payani.lk',
  /** Shown on the contact and help pages. */
  supportEmail: 'support@payani.lk',
};
