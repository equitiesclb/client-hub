import { clientFor } from '../clients/index.js';
import { isAuthed } from '../server/auth.js';
import { readReport, readTicks, writeTicks } from '../server/store.js';
import { present } from '../server/collect.js';

// Team only. Adds a borderline post to the dashboard, leaves one out, or undoes either.
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  const client = clientFor(req);
  if (isAuthed(req, client) !== 'team') return res.status(401).json({ error: 'Team sign in required' });
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const id = String(body.id || '').slice(0, 200);
  if (!id || !['include', 'exclude', 'reset'].includes(body.action)) return res.status(400).json({ error: 'Bad request' });
  const ticks = await readTicks(client.slug);
  const next = { include: ticks.include.filter(x => x !== id), exclude: ticks.exclude.filter(x => x !== id) };
  if (body.action !== 'reset') next[body.action].push(id);
  await writeTicks(client.slug, next);
  return res.status(200).json({ ...present(client, await readReport(client.slug), next), team: true });
}
