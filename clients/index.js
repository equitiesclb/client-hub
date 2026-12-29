import ctn from './ctn.json' with { type: 'json' };
import ai1 from './ai1.json' with { type: 'json' };
import mrd from './mrd.json' with { type: 'json' };
import fun from './fun.json' with { type: 'json' };
import ktk from './ktk.json' with { type: 'json' };
import pow from './pow.json' with { type: 'json' };
import elk from './elk.json' with { type: 'json' };
import evg from './evg.json' with { type: 'json' };
import x10 from './10x.json' with { type: 'json' };
import bus from './bus.json' with { type: 'json' };
import bhl from './bhl.json' with { type: 'json' };

// One entry per client. Adding a company is a new settings file and a line here.
const CLIENTS = { ctn, ai1, mrd, fun, ktk, pow, elk, evg, '10x': x10, bus, bhl };

export function loadClient(slug = process.env.CLIENT || 'ctn') {
  const c = CLIENTS[String(slug).toLowerCase()];
  if (!c) throw new Error(`Unknown client "${slug}"`);
  return c;
}

export const allClients = () => Object.values(CLIENTS);

// One deployment serves every client. The web address picks the client: ai1.equitiesclub.com is Adisyn,
// ctn.equitiesclub.com is Catalina. Any other address (the Vercel test address) uses the CLIENT setting.
export function clientForHost(host) {
  const h = String(host || '').toLowerCase().split(':')[0];
  const first = h.split('.')[0];
  const hit = Object.values(CLIENTS).find(c => c.slug === first || (c.hosts || []).includes(h));
  return hit || loadClient();
}

export const clientFor = req => clientForHost(req?.headers?.['x-forwarded-host'] || req?.headers?.host);

// The slice of client settings that is safe to ship to the browser before login.
export function publicClient(c) {
  return { slug: c.slug, name: c.name, ticker: c.ticker, logo: c.logo, brand: c.brand, username: c.username };
}
