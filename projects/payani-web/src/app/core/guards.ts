import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/** Account pages: anyone signed out goes to the sign-in page and comes back afterwards. */
export const signedInGuard: CanActivateFn = (_route, state) => {
  if (inject(AuthService).isSignedIn()) {
    return true;
  }

  return inject(Router).createUrlTree(['/sign-in'], { queryParams: { next: state.url } });
};

/** Only follow `next` links inside this site. */
export function safeNext(next: string | null | undefined): string {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/bookings';
}
