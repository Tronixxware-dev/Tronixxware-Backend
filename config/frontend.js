// Which websites may call this API (CORS) and where customers are sent back
// to after paying on Paystack.
//
// FRONTEND_URL can hold one address or several separated by commas, e.g.
//   FRONTEND_URL=https://www.tronixxware.com,https://tronixxware.com
// The FIRST one is the main site (used for the Paystack return link).
// The live site addresses below are always allowed, so a wrong or missing
// FRONTEND_URL can no longer lock the website out.

const clean = (url) => url.trim().replace(/\/+$/, '');

const fromEnv = (process.env.FRONTEND_URL || '')
  .split(',')
  .map(clean)
  .filter(Boolean);

const ALLOWED_ORIGINS = Array.from(
  new Set([
    ...fromEnv,
    'https://www.tronixxware.com',
    'https://tronixxware.com',
    'http://localhost:3000',
  ])
);

// Vercel preview deployments of this project, e.g. https://tronixxware-git-main-xyz.vercel.app
const VERCEL_PREVIEW = /^https:\/\/tronixxware[a-z0-9-]*\.vercel\.app$/i;

const PRIMARY_FRONTEND_URL = fromEnv[0] || 'http://localhost:3000';

function corsOrigin(origin, callback) {
  // No Origin header = server-to-server call (Paystack webhook, curl, etc.)
  if (!origin) return callback(null, true);
  if (ALLOWED_ORIGINS.includes(origin) || VERCEL_PREVIEW.test(origin)) {
    return callback(null, true);
  }
  return callback(null, false);
}

module.exports = { ALLOWED_ORIGINS, PRIMARY_FRONTEND_URL, corsOrigin };
