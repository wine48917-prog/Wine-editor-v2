const crypto = require('node:crypto');

const COOKIE = 'wine_owner_session';
const cookieOptions = 'Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=28800';

function expectedToken(password) {
  return crypto.createHmac('sha256', password).update('WINE-EDITOR-OWNER-V2').digest('hex');
}
function readCookie(req) {
  const raw = req.headers.cookie || '';
  const part = raw.split(';').map(v => v.trim()).find(v => v.startsWith(COOKIE + '='));
  return part ? decodeURIComponent(part.slice(COOKIE.length + 1)) : '';
}
function authorized(req, password) {
  const actual = readCookie(req);
  const expected = expectedToken(password);
  if (!actual || actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(actual), Buffer.from(expected));
}

module.exports = function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, private');
  res.setHeader('Vary', 'Cookie');
  const password = process.env.OWNER_PASSWORD;
  if (!password) return res.status(503).json({ ok: false, error: 'OWNER_PASSWORD is not configured in Vercel.' });

  if (req.method === 'POST') {
    const supplied = typeof req.body?.password === 'string' ? req.body.password : '';
    const a = Buffer.from(supplied);
    const b = Buffer.from(password);
    const valid = a.length === b.length && crypto.timingSafeEqual(a, b);
    if (!valid) return res.status(401).json({ ok: false, error: 'كلمة المرور غير صحيحة.' });
    res.setHeader('Set-Cookie', COOKIE + '=' + expectedToken(password) + '; ' + cookieOptions);
    return res.status(200).json({ ok: true });
  }

  if (req.method === 'GET') {
    if (!authorized(req, password)) return res.status(401).json({ ok: false });
    return res.status(200).json({
      ok: true,
      product: 'WINE EDITOR V2',
      features: { photoEditor: true, videoEditor: true, aiEditing: Boolean(process.env.FAL_KEY || process.env.fal_key), ownerPanel: true },
      environment: process.env.VERCEL_ENV || 'unknown'
    });
  }

  if (req.method === 'DELETE') {
    res.setHeader('Set-Cookie', COOKIE + '=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0');
    return res.status(200).json({ ok: true });
  }
  res.setHeader('Allow', 'GET, POST, DELETE');
  return res.status(405).json({ ok: false });
};
