import { clientFor } from '../clients/index.js';
import { isAuthed } from '../server/auth.js';
import { readReport, writeReport, readTicks } from '../server/store.js';
import { collect, present } from '../server/collect.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  const client = clientFor(req);
  const role = isAuthed(req, client);
  if (!role) return res.status(401).json({ error: 'Sign in required' });
  let report = await readReport(client.slug);
  // First visit before the daily job has run: build the report on the spot.
  if (!report) { report = await collect(client, null); await writeReport(client.slug, report); }
  const { review, hidden, benchmarks, ...view } = present(client, report, await readTicks(client.slug));
  // Only the Equities Club team gets the posts waiting on a call and the index comparison.
  return res.status(200).json(role === 'team' ? { ...view, review, hidden, benchmarks, team: true } : view);
}
