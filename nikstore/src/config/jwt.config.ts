import { registerAs } from '@nestjs/config';
export default registerAs('jwt', () => ({
  secret: process.env.JWT_SECRET,
  expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  refreshSecret: process.env.JWT_REFRESH_SECRET,
  // Not used for sessions any more: they last SESSION_TTL_HOURS (modules/auth/session.constants.ts).
  refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '36h',
}));
