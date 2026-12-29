import { clientFor, loadClient, allClients } from '../clients/index.js';
import { readReport, writeReport } from '../server/store.js';
import { isAuthed } from '../server/auth.js';
import { collect } from '../server/collect.js';
import { tidyWraps } from '../server/collectors/sheetrows.js';

// Runs on the schedule in vercel.json. Vercel sends CRON_SECRET as a bearer token.
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const secret = process.env.CRON_SECRET;
  // The schedule carries the secret. A signed-in person can also ask for a refresh: our team any time, a client at most every three minutes.
  const scheduled = secret && req.headers.authorization === `Bearer ${secret}`;
  const named = scheduled && typeof req.query?.client === 'string' ? req.query.client : null;
  // The daily schedule arrives with no client named: start one refresh per client, each in its own run, a few seconds apart.
  if (scheduled && !named) {
    // The schedule can arrive on a deployment's own address, which Vercel may keep behind its login. The production address is open.
    const base = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL || req.headers['x-forwarded-host'] || req.headers.host}`;
    try { await tidyWraps(allClients()[0]); } catch { /* the sheet is optional */ }
    const started = [];
    for (const c of allClients()) {
      started.push(fetch(`${base}/api/cron?client=${c.slug}`, { headers: { authorization: `Bearer ${secret}` } }).then(r => r.status, e => String(e.message)));
      await new Promise(r => setTimeout(r, 3000));
    }
    const results = await Promise.all(started);
    return res.status(200).json({ ok: true, clients: allClients().map((c, i) => [c.slug, results[i]]) });
  }
  const client = named ? loadClient(named) : clientFor(req);
  const role = req.method === 'POST' ? isAuthed(req, client) : false;
  if (!scheduled && !role) return res.status(401).json({ error: 'Unauthorised' });
  const previous = await readReport(client.slug);
  if (!scheduled && role !== 'team' && previous && Date.now() - new Date(previous.generatedAt) < 180000) return res.status(429).json({ error: 'Refreshed a moment ago. Try again in a few minutes.' });
  const only = typeof req.query?.only === 'string' && req.query.only ? req.query.only.split(',') : null;
  const save = r => writeReport(client.slug, r);
  const report = await collect(client, previous, only, { budgetMs: 40000, save });
  await save(report);
  return res.status(200).json({ ok: true, generatedAt: report.generatedAt, sources: report.sources });
}
