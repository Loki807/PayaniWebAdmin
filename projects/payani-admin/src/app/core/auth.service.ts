import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, finalize, map, of, shareReplay, tap, throwError } from 'rxjs';
import { IdentityApi } from '@payani/shared/api/identity-api';
import { AdminRole, AllAdminRoles } from './roles';
import { Session, loadSession, saveSession, toSession } from './session';

/**
 * Signed-in admin: phone OTP sign-in, the token pair, refresh (one request at a time) and sign-out.
 * Only users with an admin role may use the panel.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(IdentityApi);
  private readonly router = inject(Router);
  private readonly session = signal<Session | null>(loadSession());
  private refreshing$: Observable<string> | null = null;

  readonly user = computed(() => this.session()?.user ?? null);
  readonly roles = computed(() => (this.session()?.user.roles ?? []) as string[]);
  readonly isSignedIn = computed(() => this.session() !== null);
  readonly isAdmin = computed(() =>
    this.roles().some((role) => (AllAdminRoles as readonly string[]).includes(role)),
  );

  get accessToken(): string | null {
    return this.session()?.accessToken ?? null;
  }

  get currentSession(): Session | null {
    return this.session();
  }

  hasAnyRole(roles: readonly AdminRole[]): boolean {
    const mine = this.roles();
    return roles.some((role) => mine.includes(role));
  }

  requestCode(phoneNumber: string, languageCode: string) {
    return this.api.postAuthOtpRequest({ phoneNumber, languageCode });
  }

  /** Verifies the code. Fails with 'not-admin' (and signs out again) when the user has no admin role. */
  verifyCode(challengeId: string, code: string): Observable<Session> {
    return this.api.postAuthOtpVerify({ challengeId, code, deviceName: 'Payani admin panel' }).pipe(
      map(toSession),
      tap((session) => this.store(session)),
      map((session) => {
        if (!this.isAdmin()) {
          this.signOut(false);
          throw new Error('not-admin');
        }

        return session;
      }),
    );
  }

  /** Returns a fresh access token. Concurrent callers share one refresh request. */
  refresh(): Observable<string> {
    const current = this.session();
    if (!current) {
      return throwError(() => new Error('signed-out'));
    }

    this.refreshing$ ??= this.api.postAuthRefresh({ refreshToken: current.refreshToken }).pipe(
      map(toSession),
      tap((session) => this.store(session)),
      map((session) => session.accessToken),
      catchError((error: unknown) => {
        this.signOut(false);
        return throwError(() => error);
      }),
      finalize(() => (this.refreshing$ = null)),
      shareReplay(1),
    );
    return this.refreshing$;
  }

  /** Signs out on the server (best effort) and here, then shows the sign-in page. */
  signOut(callServer = true): void {
    const current = this.session();
    this.store(null);
    if (callServer && current) {
      this.api
        .postAuthLogout({ refreshToken: current.refreshToken, allDevices: false })
        .pipe(catchError(() => of(undefined)))
        .subscribe();
    }

    void this.router.navigate(['/login']);
  }

  private store(session: Session | null): void {
    saveSession(session);
    this.session.set(session);
  }
}
