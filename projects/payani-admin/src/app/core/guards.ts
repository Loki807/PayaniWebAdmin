import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { AdminRole } from './roles';

/** Signed in with an admin role, otherwise to the sign-in page (and back here afterwards). */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  if (auth.isSignedIn() && auth.isAdmin()) {
    return true;
  }

  return inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

/** Route data `roles`: the user needs at least one of them, otherwise the dashboard. */
export const roleGuard: CanActivateFn = (route) => {
  const roles = (route.data['roles'] ?? []) as readonly AdminRole[];
  return roles.length === 0 || inject(AuthService).hasAnyRole(roles)
    ? true
    : inject(Router).createUrlTree(['/']);
};
