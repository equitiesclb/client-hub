import { env, canonicalUrl, UA } from '../util.js';

// View counts as the website's own Posts list shows them. The site only answers a request that carries the key.
export async function wpviews(c) {
  const key = env('WP_VIEWS_KEY');
  if (!key) throw new Error('WP_VIEWS_KEY not set');
  const base = (env('WP_VIEWS_URL') || c.wpViewsUrl || 'https://equitiesclub.com/wp-json/ec/v1/views').replace(/\/+$/, '');
  const out = [];
  for (let page = 1, pages = 1; page <= pages && page <= 10; page++) {
    const res = await fetch(`${base}?page=${page}`, { headers: { ...UA, 'X-EC-Key': key, Accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
    if (res.status === 403) throw new Error('Website refused the views key (403)');
    if (res.status === 404) throw new Error('Website views not connected yet (404)');
    if (!res.ok) throw new Error(`Website views returned ${res.status}`);
    const data = await res.json();
    pages = Number(data.pages) || 1;
    for (const p of data.posts || []) if (p.views != null) out.push({ key: canonicalUrl(p.link), views: Number(p.views) });
  }
  return out;
}
