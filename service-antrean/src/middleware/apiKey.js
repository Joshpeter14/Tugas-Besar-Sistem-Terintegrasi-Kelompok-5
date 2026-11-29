import crypto from 'node:crypto';

// Semua endpoint /api (kecuali /api/health) wajib menyertakan header x-api-key
// bila env API_KEY di-set. Data pasien bersifat sensitif, jadi baca pun dilindungi.
export function requireApiKey(req, res, next) {
  const expected = process.env.API_KEY;
  if (!expected) return next();

  const given = req.get('x-api-key') || '';
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  if (a.length === b.length && crypto.timingSafeEqual(a, b)) return next();

  res.status(401).json({ error: 'API key tidak valid atau tidak dikirim (header x-api-key)' });
}
