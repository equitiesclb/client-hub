import { clientFor } from '../clients/index.js';
import { checkLogin, sessionCookie, clearCookie } from '../server/auth.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'DELETE') { res.setHeader('Set-Cookie', clearCookie()); return res.status(200).json({ ok: true }); }
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const client = clientFor(req);
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  await new Promise(r => setTimeout(r, 400)); // slows password guessing
  const role = checkLogin(client, body.username, body.password);
  if (!role) return res.status(401).json({ error: 'Those details did not match.' });
  res.setHeader('Set-Cookie', sessionCookie(client, role));
  return res.status(200).json({ ok: true });
}
