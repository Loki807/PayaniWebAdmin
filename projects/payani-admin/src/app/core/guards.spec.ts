import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';
import { AuthService } from './auth.service';
import { authGuard, roleGuard } from './guards';
import { Roles } from './roles';

describe('guards', () => {
  let roles: string[];
  let signedIn: boolean;

  beforeEach(() => {
    roles = [];
    signedIn = true;
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            isSignedIn: () => signedIn,
            isAdmin: () => roles.length > 0,
            hasAnyRole: (wanted: readonly string[]) => wanted.some((role) => roles.includes(role)),
          },
        },
      ],
    });
  });

  const state = { url: '/operations/trips' } as RouterStateSnapshot;
  const route = (data: object) => ({ data }) as unknown as ActivatedRouteSnapshot;
  const run = (guard: typeof authGuard, snapshot: ActivatedRouteSnapshot) =>
    TestBed.runInInjectionContext(() => guard(snapshot, state));
  const url = (result: unknown) => TestBed.inject(Router).serializeUrl(result as UrlTree);

  it('sends a signed-out user to the sign-in page with a return address', () => {
    signedIn = false;
    expect(url(run(authGuard, route({})))).toBe('/login?returnUrl=%2Foperations%2Ftrips');
  });

  it('lets an admin in', () => {
    roles = [Roles.Support];
    expect(run(authGuard, route({}))).toBe(true);
  });

  it('checks the route roles', () => {
    roles = [Roles.Finance];
    expect(url(run(roleGuard, route({ roles: [Roles.SuperAdmin, Roles.Operations] })))).toBe('/');
    expect(run(roleGuard, route({ roles: [Roles.Finance] }))).toBe(true);
    expect(run(roleGuard, route({}))).toBe(true);
  });
});
