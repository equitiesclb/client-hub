import { loadClient } from '../clients/index.js';
import { readReport, writeReport } from '../server/store.js';
import { isAuthed } from '../server/auth.js';
import { collect } from '../server/collect.js';

// Runs on the schedule in vercel.json. Vercel sends CRON_SECRET as a bearer token.
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const secret = process.env.CRON_SECRET;
  const client = loadClient();
  // The schedule carries the secret. Our own team can also ask for a refresh while signed in.
  const scheduled = secret && req.headers.authorization === `Bearer ${secret}`;
  const byTeam = req.method === 'POST' && isAuthed(req, client) === 'team';
  if (!scheduled && !byTeam) return res.status(401).json({ error: 'Unauthorised' });
  const previous = await readReport(client.slug);
  const report = await collect(client, previous);
  await writeReport(client.slug, report);
  return res.status(200).json({ ok: true, generatedAt: report.generatedAt, sources: report.sources });
}
