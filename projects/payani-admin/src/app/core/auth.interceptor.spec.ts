import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { IDENTITY_API_BASE_URL } from '@payani/shared/api/identity-api';
import { anyRoute, jsonBlob, makeAuthResponse, settle, makeSession } from '../testing/fixtures';
import { authInterceptor } from './auth.interceptor';
import { saveSession } from './session';

describe('authInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;

  function setUp(accessInMs: number | null) {
    localStorage.clear();
    if (accessInMs !== null) {
      saveSession(makeSession(['Operations'], accessInMs));
    }

    TestBed.configureTestingModule({
      providers: [
        provideRouter(anyRoute),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: IDENTITY_API_BASE_URL, useValue: 'http://gw' },
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  }

  afterEach(() => backend.verify());

  it('adds the access token', () => {
    setUp(10 * 60_000);
    http.get('http://gw/api/trip/admin/stops').subscribe();
    expect(
      backend.expectOne('http://gw/api/trip/admin/stops').request.headers.get('Authorization'),
    ).toBe('Bearer access-1');
  });

  it('sends nothing extra when signed out', () => {
    setUp(null);
    http.get('http://gw/api/trip/stops').subscribe();
    expect(backend.expectOne('http://gw/api/trip/stops').request.headers.has('Authorization')).toBe(
      false,
    );
  });

  it('refreshes an expiring token before the call', async () => {
    setUp(10_000);
    http.get('http://gw/api/fleet/admin/summary').subscribe();
    const refresh = backend.expectOne('http://gw/api/identity/auth/refresh');
    expect(refresh.request.headers.has('Authorization')).toBe(false);
    refresh.flush(jsonBlob(makeAuthResponse(['Operations'])));
    await settle();
    expect(
      backend.expectOne('http://gw/api/fleet/admin/summary').request.headers.get('Authorization'),
    ).toBe('Bearer access-2');
  });

  it('refreshes once after a 401 and retries', async () => {
    setUp(10 * 60_000);
    let body: unknown;
    http.get('http://gw/api/trip/admin/summary').subscribe((result) => (body = result));
    backend
      .expectOne('http://gw/api/trip/admin/summary')
      .flush(null, { status: 401, statusText: 'Unauthorized' });
    backend
      .expectOne('http://gw/api/identity/auth/refresh')
      .flush(jsonBlob(makeAuthResponse(['Operations'])));
    await settle();
    const retry = backend.expectOne('http://gw/api/trip/admin/summary');
    expect(retry.request.headers.get('Authorization')).toBe('Bearer access-2');
    retry.flush({ ok: true });
    expect(body).toEqual({ ok: true });
  });

  it('shares one refresh between parallel calls', async () => {
    setUp(10_000);
    http.get('http://gw/a').subscribe();
    http.get('http://gw/b').subscribe();
    backend
      .expectOne('http://gw/api/identity/auth/refresh')
      .flush(jsonBlob(makeAuthResponse(['Operations'])));
    await settle();
    backend.expectOne('http://gw/a').flush({});
    backend.expectOne('http://gw/b').flush({});
  });

  it('signs out when the refresh fails', async () => {
    setUp(10_000);
    let failed = false;
    http.get('http://gw/api/trip/admin/summary').subscribe({ error: () => (failed = true) });
    backend
      .expectOne('http://gw/api/identity/auth/refresh')
      .flush(jsonBlob(null), { status: 401, statusText: 'Unauthorized' });
    await settle();
    expect(failed).toBe(true);
    expect(localStorage.getItem('payani.admin.session')).toBeNull();
  });
});
