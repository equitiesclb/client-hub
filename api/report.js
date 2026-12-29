import { clientFor } from '../clients/index.js';
import { isAuthed } from '../server/auth.js';
import { readReport, writeReport, readTicks } from '../server/store.js';
import { collect, present, unfinished } from '../server/collect.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  const client = clientFor(req);
  const role = isAuthed(req, client);
  if (!role) return res.status(401).json({ error: 'Sign in required' });
  let report = await readReport(client.slug);
  // First visit before the daily job has run: build the report on the spot.
  const save = r => writeReport(client.slug, r);
  if (!report) { report = await collect(client, null, null, { budgetMs: 30000, save }); await save(report); }
  // A first report that ran out of time carries on from where it stopped, a slice per visit.
  else if (unfinished(report)) { report = await collect(client, report, unfinished(report), { budgetMs: 25000, save }); await save(report); }
  const { review, hidden, benchmarks, ...view } = present(client, report, await readTicks(client.slug));
  // Only the Equities Club team gets the posts waiting on a call and the index comparison.
  const pending = (report.pending || []).length;
  return res.status(200).json(role === 'team' ? { ...view, pending, review, hidden, benchmarks, team: true } : { ...view, pending });
}
