// Google OAuth 2.0 configuration.
//
// Required environment variables:
//   GOOGLE_CLIENT_ID
//   GOOGLE_CLIENT_SECRET
//   GOOGLE_REDIRECT_URI  (for example http://localhost:5000/api/auth/google/callback)
//   FRONTEND_URL         (for example http://localhost:5173)
//
// Create OAuth credentials in the Google Cloud Console and add the redirect URI
// to the authorized redirect URIs list.

export const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
export const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
export const GOOGLE_REDIRECT_URI = process.env.GOOGLE_REDIRECT_URI;
export const GOOGLE_OAUTH_SCOPES = ['openid', 'email', 'profile'];

export const isGoogleOAuthConfigured = () =>
  Boolean(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET && GOOGLE_REDIRECT_URI);

export default {
  GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET,
  GOOGLE_REDIRECT_URI,
  GOOGLE_OAUTH_SCOPES,
  isGoogleOAuthConfigured,
};