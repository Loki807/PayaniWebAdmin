import { Session, readSession, writeSession } from '@payani/shared/core/session';

export { accessTokenExpiring, toSession, type Session } from '@payani/shared/core/session';

/** The admin panel's session key; the customer website keeps its own. */
const storageKey = 'payani.admin.session';

export function loadSession(storage: Storage = localStorage): Session | null {
  return readSession(storageKey, storage);
}

export function saveSession(session: Session | null, storage: Storage = localStorage): void {
  writeSession(storageKey, session, storage);
}
