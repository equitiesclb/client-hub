import { loadClient } from '../clients/index.js';
import { readReport, writeReport } from '../server/store.js';
import { isAuthed } from '../server/auth.js';
import { collect } from '../server/collect.js';

// Runs on the schedule in vercel.json. Vercel sends CRON_SECRET as a bearer token.
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const secret = process.env.CRON_SECRET;
  const client = loadClient();
  // The schedule carries the secret. A signed-in person can also ask for a refresh: our team any time, a client at most every three minutes.
  const scheduled = secret && req.headers.authorization === `Bearer ${secret}`;
  const role = req.method === 'POST' ? isAuthed(req, client) : false;
  if (!scheduled && !role) return res.status(401).json({ error: 'Unauthorised' });
  const previous = await readReport(client.slug);
  if (!scheduled && role !== 'team' && previous && Date.now() - new Date(previous.generatedAt) < 180000) return res.status(429).json({ error: 'Refreshed a moment ago. Try again in a few minutes.' });
  const only = typeof req.query?.only === 'string' && req.query.only ? req.query.only.split(',') : null;
  const report = await collect(client, previous, only);
  await writeReport(client.slug, report);
  return res.status(200).json({ ok: true, generatedAt: report.generatedAt, sources: report.sources });
}
