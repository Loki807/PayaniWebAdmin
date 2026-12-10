import { AuthResponse } from '@payani/shared/api/identity-api';
import { Session } from '../core/session';

/** A session that expires `accessInMs` from now (refresh token: one week). */
export function makeSession(roles: string[] = ['Operations'], accessInMs = 10 * 60_000): Session {
  return {
    accessToken: 'access-1',
    accessTokenExpiresAt: new Date(Date.now() + accessInMs).toISOString(),
    refreshToken: 'refresh-1',
    refreshTokenExpiresAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
    user: {
      id: 'u-1',
      phoneNumber: '+94770000001',
      fullName: 'Test Admin',
      languageCode: 'en',
      roles,
    },
  };
}

export function makeAuthResponse(roles: string[], accessToken = 'access-2'): AuthResponse {
  const session = makeSession(roles);
  return { ...session, accessToken, refreshToken: 'refresh-2', isNewUser: false };
}

/** NSwag clients read every response as a Blob. */
export function jsonBlob(body: unknown): Blob {
  return new Blob([body === null ? '' : JSON.stringify(body)], { type: 'application/json' });
}

/** Any URL matches, so sign-out can navigate to /login in tests. */
export const anyRoute = [{ path: '**', children: [] }];

/** NSwag reads response Blobs with FileReader, so results arrive a few ticks after flush(). */
export async function settle(): Promise<void> {
  for (let i = 0; i < 3; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}
