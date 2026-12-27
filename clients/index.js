import ctn from './ctn.json' with { type: 'json' };
import ai1 from './ai1.json' with { type: 'json' };

// One entry per client. Adding a company is a new settings file and a line here.
const CLIENTS = { ctn, ai1 };

export function loadClient(slug = process.env.CLIENT || 'ctn') {
  const c = CLIENTS[String(slug).toLowerCase()];
  if (!c) throw new Error(`Unknown client "${slug}"`);
  return c;
}

// The slice of client settings that is safe to ship to the browser before login.
export function publicClient(c) {
  return { slug: c.slug, name: c.name, ticker: c.ticker, logo: c.logo, brand: c.brand, username: c.username };
}
