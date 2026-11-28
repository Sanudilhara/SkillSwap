export function isAllowedOrigin(req) {
  if (req.headers['sec-fetch-site'] === 'cross-site') return false;
  const origin = req.headers.origin;
  if (!origin) return true;

  const appUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
  const allowed = new Set([new URL(appUrl).origin]);
  // Vite proxies /api to port 4000, but browsers still send the frontend origin.
  if (process.env.NODE_ENV !== 'production') {
    allowed.add('http://127.0.0.1:5173');
    allowed.add('http://localhost:5173');
  }
  return allowed.has(origin);
}
