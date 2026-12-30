import {
  SESSION_TTL_HOURS,
  SESSION_TTL_MS,
  SESSION_TTL_SECONDS,
} from './session.constants';

describe('session length', () => {
  it('is 36 hours, expressed consistently for the cookie, the DB record and the JWT', () => {
    expect(SESSION_TTL_HOURS).toBe(36);
    expect(SESSION_TTL_MS).toBe(129_600_000);
    expect(SESSION_TTL_SECONDS * 1000).toBe(SESSION_TTL_MS);
  });
});
