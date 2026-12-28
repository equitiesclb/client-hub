import { env } from '../util.js';
import { token } from './sheetrows.js';

// LinkedIn gives post numbers only to approved apps, so they are typed into a "LinkedIn" tab of the shared sheet.
const TAB = 'LinkedIn';
const HEAD = ['company', 'date', 'post', 'link', 'impressions', 'video views', 'reactions', 'comments', 'reposts'];

export async function linkedin(c) {
  const id = env('SHEET_ID') || c.sheetId;
  const raw = env('GA4_SERVICE_ACCOUNT_JSON');
  if (!id || !raw) throw new Error('No sheet connected yet');
  const auth = { Authorization: `Bearer ${await token(JSON.parse(raw))}`, 'Content-Type': 'application/json' };
  const api = `https://sheets.googleapis.com/v4/spreadsheets/${id}`;
  const call = async (path, init = {}) => {
    const res = await fetch(`${api}${path}`, { ...init, headers: auth, signal: AbortSignal.timeout(15000) });
    if (res.ok) return res.json();
    throw new Error(`Google Sheets returned ${res.status} for the LinkedIn tab`);
  };

  const meta = await call('?fields=sheets.properties.title');
  const seed = (c.manualPosts || []).filter(p => p.platform === 'LinkedIn')
    .sort((a, b) => a.date.localeCompare(b.date))
    .map(p => [c.ticker, p.date, p.text || '', p.url || '', p.views ?? '', p.videoViews ?? '', p.likes ?? '', p.replies ?? '', p.reposts ?? '']);
  if (!(meta.sheets || []).some(s => s.properties.title === TAB)) {
    await call(':batchUpdate', { method: 'POST', body: JSON.stringify({ requests: [{ addSheet: { properties: { title: TAB } } }] }) });
    await call(`/values/${TAB}!A1?valueInputOption=USER_ENTERED`, { method: 'PUT', body: JSON.stringify({ values: [HEAD, ...seed] }) });
  }

  const rows = (await call(`/values/${TAB}!A:I`)).values || [];
  const head = (rows[0] || []).map(h => String(h).toLowerCase());
  const col = name => head.findIndex(h => h.includes(name));
  const [ic, id2, it, il, ii, iv, ir, im, ip] = ['compan', 'date', 'post', 'link', 'impression', 'video', 'reaction', 'comment', 'repost'].map(col);
  const n = v => { const x = String(v ?? '').replace(/[, ]/g, ''); return x === '' || Number.isNaN(Number(x)) ? null : Number(x); };
  const mine = rows.slice(1).filter(r => String(r[ic] || '').split(/[,\s]+/).some(t => t.toUpperCase() === c.ticker.toUpperCase()) && r[id2]);
  // A client with nothing in the tab yet gets its earlier hand-entered posts copied in once.
  if (!mine.length && seed.length && rows.length) {
    await call(`/values/${TAB}!A:I:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`, { method: 'POST', body: JSON.stringify({ values: seed }) });
    return seed.map((r, i) => shape(c, i, { date: r[1], text: r[2], url: r[3], views: n(r[4]), videoViews: n(r[5]), likes: n(r[6]), replies: n(r[7]), reposts: n(r[8]) }));
  }
  return mine.map((r, i) => shape(c, i, { date: String(r[id2]).slice(0, 10), text: r[it] || '', url: r[il] || '', views: n(r[ii]), videoViews: n(r[iv]), likes: n(r[ir]), replies: n(r[im]), reposts: n(r[ip]) }));
}

function shape(c, i, p) {
  const old = (c.manualPosts || []).find(m => m.platform === 'LinkedIn' && m.date === p.date);
  return { id: `li-${p.date}-${i}`, platform: 'LinkedIn', thumbnail: old?.thumbnail || null, isVideo: p.videoViews != null && p.videoViews > 0, reach: p.views, saves: null, engagements: (p.likes || 0) + (p.replies || 0) + (p.reposts || 0), match: { how: 'manual' }, ...p, url: p.url || 'https://www.linkedin.com/company/equities-club/' };
}
