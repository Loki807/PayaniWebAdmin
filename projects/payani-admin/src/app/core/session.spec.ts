import { makeSession } from '../testing/fixtures';
import { accessTokenExpiring, loadSession, saveSession } from './session';

describe('session', () => {
  beforeEach(() => localStorage.clear());

  it('saves and loads a session', () => {
    const session = makeSession();
    saveSession(session);
    expect(loadSession()).toEqual(session);
  });

  it('drops a session whose refresh token has expired', () => {
    const session = {
      ...makeSession(),
      refreshTokenExpiresAt: new Date(Date.now() - 1000).toISOString(),
    };
    saveSession(session);
    expect(loadSession()).toBeNull();
  });

  it('ignores broken storage', () => {
    localStorage.setItem('payani.admin.session', '{not json');
    expect(loadSession()).toBeNull();
  });

  it('removes the session on sign-out', () => {
    saveSession(makeSession());
    saveSession(null);
    expect(localStorage.getItem('payani.admin.session')).toBeNull();
  });

  it('says the access token is expiring within 30 seconds', () => {
    expect(accessTokenExpiring(makeSession(['Operations'], 20_000))).toBe(true);
    expect(accessTokenExpiring(makeSession(['Operations'], 120_000))).toBe(false);
  });
});
