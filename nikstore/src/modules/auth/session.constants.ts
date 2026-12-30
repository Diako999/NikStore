/**
 * How long a login lasts: 36 hours. It slides forward — every silent refresh (app start, expired
 * access token) issues a fresh 36 hours — so someone who keeps using the shop stays signed in,
 * and someone who stays away for 36 hours has to log in again.
 *
 * One value drives the refresh cookie, the stored refresh record and the refresh JWT itself, so
 * they can never disagree (a JWT_REFRESH_EXPIRES_IN env var left at an old value used to cut
 * sessions short or let the cookie outlive its token).
 */
export const SESSION_TTL_HOURS = 36;
export const SESSION_TTL_MS = SESSION_TTL_HOURS * 60 * 60 * 1000;
export const SESSION_TTL_SECONDS = SESSION_TTL_HOURS * 60 * 60;
