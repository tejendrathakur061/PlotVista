export const AUTH_COOKIE_NAME = 'authToken';

const isProduction = () => process.env.NODE_ENV === 'production';

export const authCookieOptions = (maxAge = 1000 * 60 * 60 * 24 * 7) => ({
  httpOnly: true,
  secure: isProduction(),
  sameSite: isProduction() ? 'none' : 'lax',
  path: '/',
  maxAge,
});