import { AuthResponse, AuthUser } from '../api/identity-api';

/** What the admin panel keeps between page loads (localStorage). */
export interface Session {
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
  user: AuthUser;
}

const storageKey = 'payani.admin.session';

export function toSession(response: AuthResponse): Session {
  return {
    accessToken: response.accessToken,
    accessTokenExpiresAt: response.accessTokenExpiresAt,
    refreshToken: response.refreshToken,
    refreshTokenExpiresAt: response.refreshTokenExpiresAt,
    user: response.user,
  };
}

export function loadSession(storage: Storage = localStorage): Session | null {
  const raw = storage.getItem(storageKey);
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

export function saveSession(session: Session | null, storage: Storage = localStorage): void {
  if (session) {
    storage.setItem(storageKey, JSON.stringify(session));
  } else {
    storage.removeItem(storageKey);
  }
}

/** True when the access token is missing or expires within the next 30 seconds. */
export function accessTokenExpiring(session: Session, now = Date.now()): boolean {
  return Date.parse(session.accessTokenExpiresAt) - now < 30_000;
}
