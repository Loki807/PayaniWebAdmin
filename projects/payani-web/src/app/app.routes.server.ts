import { RenderMode, ServerRoute } from '@angular/ssr';

/**
 * Public pages (search, routes, information) are rendered on the server in the visitor's language, for search
 * engines and fast first paint. Pages that need the signed-in customer render in the browser, where the session is.
 */
export const serverRoutes: ServerRoute[] = [
  { path: '', renderMode: RenderMode.Server },
  { path: 'search', renderMode: RenderMode.Server },
  { path: 'routes', renderMode: RenderMode.Server },
  { path: 'bus/:slug', renderMode: RenderMode.Server },
  { path: 'van/:slug', renderMode: RenderMode.Server },
  { path: 'about', renderMode: RenderMode.Server },
  { path: 'faq', renderMode: RenderMode.Server },
  { path: 'contact', renderMode: RenderMode.Server },
  { path: 'terms', renderMode: RenderMode.Server },
  { path: 'privacy', renderMode: RenderMode.Server },
  { path: 'refunds', renderMode: RenderMode.Server },
  { path: 'trip/:tripId', renderMode: RenderMode.Client },
  { path: 'checkout', renderMode: RenderMode.Client },
  { path: 'booking/**', renderMode: RenderMode.Client },
  { path: 'bookings', renderMode: RenderMode.Client },
  { path: 'bookings/**', renderMode: RenderMode.Client },
  { path: 'hire', renderMode: RenderMode.Client },
  { path: 'hire/**', renderMode: RenderMode.Client },
  { path: 'sign-in', renderMode: RenderMode.Client },
  { path: 'account', renderMode: RenderMode.Client },
  { path: 't/**', renderMode: RenderMode.Client },
  { path: '**', renderMode: RenderMode.Server, status: 404 },
];
