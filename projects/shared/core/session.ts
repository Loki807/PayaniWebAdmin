import { AuthResponse, AuthUser } from '@payani/shared/api/identity-api';

/** What a signed-in browser keeps between page loads (localStorage): the token pair and the user. */
export interface Session {
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
  user: AuthUser;
}

export function toSession(response: AuthResponse): Session {
  return {
    accessToken: response.accessToken,
    accessTokenExpiresAt: response.accessTokenExpiresAt,
    refreshToken: response.refreshToken,
    refreshTokenExpiresAt: response.refreshTokenExpiresAt,
    user: response.user,
  };
}

/** The saved session under `key`, or null when there is none or its refresh token has run out. */
export function readSession(key: string, storage: Storage): Session | null {
  const raw = storage.getItem(key);
  if (!raw) {
    return null;
  }

  try {
    const session = JSON.parse(raw) as Session;
    return Date.parse(session.refreshTokenExpiresAt) > Date.now() ? session : null;
  } catch {
    return null;
  }
}

export function writeSession(key: string, session: Session | null, storage: Storage): void {
  if (session) {
    storage.setItem(key, JSON.stringify(session));
  } else {
    storage.removeItem(key);
  }
}

/** True when the access token is missing or expires within the next 30 seconds. */
export function accessTokenExpiring(session: Session, now = Date.now()): boolean {
  return Date.parse(session.accessTokenExpiresAt) - now < 30_000;
}
