import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { IDENTITY_API_BASE_URL } from '@payani/shared/api/identity-api';
import { anyRoute, jsonBlob, makeAuthResponse, settle } from '../testing/fixtures';
import { AuthService } from './auth.service';
import { Roles } from './roles';

describe('AuthService', () => {
  let auth: AuthService;
  let backend: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter(anyRoute),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: IDENTITY_API_BASE_URL, useValue: 'http://gw' },
      ],
    });
    auth = TestBed.inject(AuthService);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('signs in an admin and keeps the session', async () => {
    let done = false;
    auth.verifyCode('challenge-1', '123456').subscribe(() => (done = true));
    const request = backend.expectOne('http://gw/api/identity/auth/otp/verify');
    expect(JSON.parse(request.request.body as string)).toEqual({
      challengeId: 'challenge-1',
      code: '123456',
      deviceName: 'Payani admin panel',
    });
    request.flush(jsonBlob(makeAuthResponse([Roles.Finance])));
    await settle();

    expect(done).toBe(true);
    expect(auth.isSignedIn()).toBe(true);
    expect(auth.hasAnyRole([Roles.Finance, Roles.SuperAdmin])).toBe(true);
    expect(auth.hasAnyRole([Roles.Operations])).toBe(false);
    expect(localStorage.getItem('payani.admin.session')).toContain('access-2');
  });

  it('turns away a customer and forgets their tokens', async () => {
    let error: unknown;
    auth
      .verifyCode('challenge-1', '123456')
      .subscribe({ error: (failure: unknown) => (error = failure) });
    backend
      .expectOne('http://gw/api/identity/auth/otp/verify')
      .flush(jsonBlob(makeAuthResponse(['Customer'])));
    await settle();

    expect((error as Error).message).toBe('not-admin');
    expect(auth.isSignedIn()).toBe(false);
    expect(localStorage.getItem('payani.admin.session')).toBeNull();
  });

  it('signs out on the server and here', async () => {
    auth.verifyCode('c', '123456').subscribe();
    backend
      .expectOne('http://gw/api/identity/auth/otp/verify')
      .flush(jsonBlob(makeAuthResponse([Roles.SuperAdmin])));
    await settle();

    auth.signOut();
    const logout = backend.expectOne('http://gw/api/identity/auth/logout');
    expect(JSON.parse(logout.request.body as string)).toEqual({
      refreshToken: 'refresh-2',
      allDevices: false,
    });
    logout.flush(jsonBlob(null));
    expect(auth.isSignedIn()).toBe(false);
  });
});
