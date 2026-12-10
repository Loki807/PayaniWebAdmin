import { RouteSummary } from '@payani/shared/api/trip-api';

/**
 * The public page for a route. Routes are not typed as bus or van in the catalogue, so every route page lives under
 * /bus/ (the most searched word); /van/<slug> shows the same page for van searches.
 */
export function routeLink(route: Pick<RouteSummary, 'slug'>): string[] {
  return ['/bus', route.slug];
}
