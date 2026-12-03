export const AUTH_COOKIE_NAME = 'authToken';

export const authCookieOptions = (maxAge = 1000 * 60 * 60 * 24 * 7) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
  maxAge,
});
