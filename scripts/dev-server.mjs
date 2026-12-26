// Local preview: serves the built site and runs the api/ handlers the way Vercel does.
// FIXTURE=fixtures/ctn-prelaunch.json loads a stored report so no network is needed.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';

process.env.DASHBOARD_PASSWORD ||= 'local-dev-only';
process.env.TEAM_PASSWORD ||= 'local-team-only';
const root = new URL('../dist/', import.meta.url).pathname;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json' };

if (process.env.FIXTURE) {
  const { writeReport } = await import('../server/store.js');
  const { loadClient } = await import('../clients/index.js');
  await writeReport(loadClient().slug, JSON.parse(readFileSync(process.env.FIXTURE, 'utf8')));
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    const file = new URL(`../api/${url.pathname.slice(5).replace(/[^a-z0-9-]/gi, '')}.js`, import.meta.url);
    if (!existsSync(file)) { res.writeHead(404); return res.end(); }
    let body = ''; for await (const chunk of req) body += chunk;
    req.query = Object.fromEntries(url.searchParams); req.body = body;
    res.status = code => { res.statusCode = code; return res; };
    res.json = obj => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(obj)); };
    try { await (await import(file.href)).default(req, res); } catch (e) { console.error(e); res.statusCode = 500; res.end('error'); }
    return;
  }
  let p = normalize(join(root, url.pathname === '/' ? 'index.html' : url.pathname));
  if (!p.startsWith(root) || !existsSync(p)) p = join(root, 'index.html');
  res.writeHead(200, { 'Content-Type': types[extname(p)] || 'application/octet-stream' });
  res.end(await readFile(p));
}).listen(process.env.PORT || 4173, () => console.log(`http://localhost:${process.env.PORT || 4173}`));
