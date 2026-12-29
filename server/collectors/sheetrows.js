import crypto from 'node:crypto';
import { env, canonicalUrl } from '../util.js';

// Keeps the reads-and-sends sheet complete: every article we find gets a row, so the only typing left is the two numbers.
const b64 = v => Buffer.from(v).toString('base64url');

export async function token(cred) {
  const now = Math.floor(Date.now() / 1000);
  const head = b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const body = b64(JSON.stringify({ iss: cred.client_email, scope: 'https://www.googleapis.com/auth/spreadsheets', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 600 }));
  const sig = crypto.createSign('RSA-SHA256').update(`${head}.${body}`).sign(cred.private_key).toString('base64url');
  const res = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${body}.${sig}` }), signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`Google sign-in for the sheet returned ${res.status}`);
  return (await res.json()).access_token;
}

export const WRAPS = 'Weekly wraps';
const CLIENT_HEAD = ['date', 'article', 'url', 'reads', 'sends', 'website views'];
const WRAPS_HEAD = ['companies', ...CLIENT_HEAD];
const rng = (tab, a1) => encodeURIComponent(`'${tab}'!${a1}`);
const isWrapRow = (url, title) => /weekly-wrap|\/wraps?\//i.test(url || '') || /weekly wrap/i.test(title || '');

// One sign-in and one small client for the shared sheet.
export async function sheetApi(c) {
  const id = env('SHEET_ID') || c.sheetId;
  const raw = env('GA4_SERVICE_ACCOUNT_JSON');
  if (!id || !raw) throw new Error('No sheet connected yet');
  const cred = JSON.parse(raw);
  const auth = { Authorization: `Bearer ${await token(cred)}`, 'Content-Type': 'application/json' };
  const api = `https://sheets.googleapis.com/v4/spreadsheets/${id}`;
  const call = async (path, init = {}) => {
    const res = await fetch(`${api}${path}`, { ...init, headers: auth, signal: AbortSignal.timeout(15000) });
    if (res.ok) return res.json();
    let why = '';
    try { why = String((await res.json())?.error?.message || '').slice(0, 70); } catch { /* no body */ }
    // The address to share the sheet with, or the service to switch on, is the fix in both cases.
    if (res.status === 403 || res.status === 404) throw new Error(`Sheet not open to ${cred.client_email} (${res.status}${why ? `: ${why}` : ''})`);
    throw new Error(`Google Sheets returned ${res.status}${why ? `: ${why}` : ''}`);
  };
  const titles = async () => ((await call('?fields=sheets.properties.title')).sheets || []).map(x => x.properties.title);
  const values = async (tab, a1 = 'A:H') => (await call(`/values/${rng(tab, a1)}`)).values || [];
  const put = (tab, rows) => call(`/values/${rng(tab, 'A1')}?valueInputOption=USER_ENTERED`, { method: 'PUT', body: JSON.stringify({ values: rows }) });
  const append = (tab, rows) => call(`/values/${rng(tab, 'A:H')}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`, { method: 'POST', body: JSON.stringify({ values: rows }) });
  const addTab = async tab => { try { await call(':batchUpdate', { method: 'POST', body: JSON.stringify({ requests: [{ addSheet: { properties: { title: tab } } }] }) }); return true; } catch (e) { if (/already exists/i.test(e.message)) return false; throw e; } };
  return { call, titles, values, put, append, addTab };
}

// The sheet has a tab per client for its own articles and one "Weekly wraps" tab, because a wrap covers
// several clients and its numbers should be typed once. Every article found gets a row, so the only
// typing left is reads, sends and website views.
export async function sheetrows(c, ctx) {
  const g = await sheetApi(c);
  const tab = c.ticker;
  const have = await g.titles();
  const arts = ctx.articles || [];
  const shared = new Map(arts.map(a => [a.key, a.isWrap || a.kind === 'shared']));

  // The first version of the sheet was one list with a company column. Numbers typed there are carried over once.
  const ours = t => t === WRAPS || t === 'LinkedIn' || /^[A-Z0-9]{2,4}$/.test(t);
  const legacyTab = have.find(t => !ours(t));
  let legacy = [];
  if (legacyTab && (!have.includes(tab) || !have.includes(WRAPS))) {
    const rows = await g.values(legacyTab);
    const head = (rows[0] || []).map(h => String(h).toLowerCase());
    const col = name => head.findIndex(h => h.includes(name));
    const [ic, idt, it, iu, ir, is, iw] = ['compan', 'date', 'article', 'url', 'read', 'sen', 'website'].map(col);
    if (ic >= 0 && iu >= 0) legacy = rows.slice(1).filter(r => r[iu]).map(r => ({
      companies: String(r[ic] || '').split(/[,\s]+/).filter(Boolean).map(t => t.toUpperCase()),
      cells: [r[idt] || '', r[it] || '', r[iu], ir >= 0 ? r[ir] || '' : '', is >= 0 ? r[is] || '' : '', iw >= 0 ? r[iw] || '' : ''],
      wrap: shared.get(canonicalUrl(r[iu])) ?? isWrapRow(r[iu], r[it]),
    }));
  }
  if (!have.includes(WRAPS) && await g.addTab(WRAPS)) await g.put(WRAPS, [WRAPS_HEAD, ...legacy.filter(l => l.wrap).map(l => [l.companies.join(', '), ...l.cells])]);
  if (!have.includes(tab) && await g.addTab(tab)) await g.put(tab, [CLIENT_HEAD, ...legacy.filter(l => !l.wrap && l.companies.includes(tab.toUpperCase())).map(l => l.cells)]);

  // Once the tabs exist the first list is no longer read. Its name says so, so nobody types numbers into it.
  if (legacyTab && !/^old list/i.test(legacyTab) && have.includes(WRAPS) && have.includes(tab)) {
    try {
      const meta = await g.call('?fields=sheets.properties(sheetId,title)');
      const sid = (meta.sheets || []).find(x => x.properties.title === legacyTab)?.properties.sheetId;
      if (sid != null) await g.call(':batchUpdate', { method: 'POST', body: JSON.stringify({ requests: [{ updateSheetProperties: { properties: { sheetId: sid, title: 'Old list (not used)' }, fields: 'title' } }] }) });
    } catch { /* cosmetic */ }
  }

  // An article already listed in the wraps tab stays there, so numbers typed against it are not split across two rows.
  const wr = await g.values(WRAPS);
  const wHead = (wr[0] || []).map(h => String(h).toLowerCase());
  const [wc, wu] = [wHead.findIndex(h => h.includes('compan')), wHead.findIndex(h => h.includes('url'))];
  if (wc < 0 || wu < 0) throw new Error('The Weekly wraps tab needs "companies" and "url" columns');
  const at = new Map();
  wr.slice(1).forEach((r, i) => { const k = canonicalUrl(r[wu] || ''); if (k && !at.has(k)) at.set(k, { row: i + 2, cells: r }); });

  // This client's own articles.
  const own = await g.values(tab);
  const ownHead = (own[0] || []).map(h => String(h).toLowerCase());
  const ou = ownHead.findIndex(h => h.includes('url'));
  if (ou < 0) throw new Error(`The ${tab} tab needs a "url" column`);
  const ownKeys = new Set(own.slice(1).map(r => canonicalUrl(r[ou] || '')));
  const line = (head, a) => head.map(h => (h.includes('date') ? a.date : h.includes('article') ? a.title : h.includes('url') ? a.url : ''));
  const freshOwn = arts.filter(a => !shared.get(a.key) && !ownKeys.has(a.key) && !at.has(a.key)).sort((p, q) => p.date.localeCompare(q.date)).map(a => line(ownHead, a));
  if (freshOwn.length) await g.append(tab, freshOwn);

  // Wraps: add the row if it is new, otherwise add this client's code to the row's companies.
  const tags = [];
  const freshWraps = [];
  for (const a of arts.filter(x => shared.get(x.key)).sort((p, q) => p.date.localeCompare(q.date))) {
    const hit = at.get(a.key);
    if (!hit) { const l = line(wHead, a); l[wc] = c.ticker; freshWraps.push(l); continue; }
    const list = String(hit.cells[wc] || '').split(/[,\s]+/).filter(Boolean);
    if (!list.some(t => t.toUpperCase() === c.ticker.toUpperCase())) tags.push({ range: `'${WRAPS}'!${String.fromCharCode(65 + wc)}${hit.row}`, values: [[[...list, c.ticker].join(', ')]] });
  }
  if (tags.length) await g.call('/values:batchUpdate', { method: 'POST', body: JSON.stringify({ valueInputOption: 'USER_ENTERED', data: tags }) });
  if (freshWraps.length) await g.append(WRAPS, freshWraps);
  return { added: freshOwn.length + freshWraps.length, tagged: tags.length, rows: own.length - 1 + freshOwn.length, wraps: wr.length - 1 + freshWraps.length };
}

// Reads, sends and website views for this client: its own tab plus the wraps tab.
export async function sheetReads(c) {
  const g = await sheetApi(c);
  const have = await g.titles();
  if (!have.includes(c.ticker) && !have.includes(WRAPS)) return null;
  const clean = v => { const x = String(v ?? '').replace(/[, ]/g, ''); return x === '' || Number.isNaN(Number(x)) ? null : Number(x); };
  const out = new Map();
  for (const t of [c.ticker, WRAPS].filter(x => have.includes(x))) {
    const rows = await g.values(t);
    const head = (rows[0] || []).map(h => String(h).toLowerCase());
    const col = name => head.findIndex(h => h.includes(name));
    const [iu, ir, is, iw] = ['url', 'read', 'sen', 'website'].map(col);
    if (iu < 0) continue;
    for (const r of rows.slice(1)) {
      const key = canonicalUrl(r[iu] || '');
      if (!key) continue;
      const row = { key, reads: ir >= 0 ? clean(r[ir]) : null, sends: is >= 0 ? clean(r[is]) : null, websiteViews: iw >= 0 ? clean(r[iw]) : null, updated: null };
      const old = out.get(key);
      // Two rows for one article (two dashboards adding a wrap in the same minute): keep the one with numbers in it.
      if (!old || (old.reads == null && row.reads != null)) out.set(key, { ...old, ...Object.fromEntries(Object.entries(row).filter(([, v]) => v != null)), key });
    }
  }
  return [...out.values()].map(r => ({ reads: null, sends: null, websiteViews: null, updated: null, ...r }));
}

// Run once a day before the clients refresh: folds duplicate wrap rows into one, keeping every number and company.
export async function tidyWraps(c) {
  const g = await sheetApi(c);
  if (!(await g.titles()).includes(WRAPS)) return { merged: 0 };
  const rows = await g.values(WRAPS);
  const head = (rows[0] || []).map(h => String(h).toLowerCase());
  const [wc, wu] = [head.findIndex(h => h.includes('compan')), head.findIndex(h => h.includes('url'))];
  if (wc < 0 || wu < 0) return { merged: 0 };
  const keep = new Map();
  const order = [];
  for (const r of rows.slice(1)) {
    const k = canonicalUrl(r[wu] || '') || `row-${order.length}`;
    const cells = head.map((_, i) => r[i] ?? '');
    if (!keep.has(k)) { keep.set(k, cells); order.push(k); continue; }
    const first = keep.get(k);
    head.forEach((_, i) => {
      if (i === wc) first[i] = [...new Set(`${first[i]}, ${cells[i]}`.split(/[,\s]+/).filter(Boolean))].join(', ');
      else if (String(first[i]).trim() === '' && String(cells[i]).trim() !== '') first[i] = cells[i];
    });
  }
  const merged = rows.length - 1 - order.length;
  if (!merged) return { merged: 0 };
  const out = [rows[0], ...order.map(k => keep.get(k))];
  // Blank lines overwrite the rows the merge freed up.
  for (let i = 0; i < merged; i++) out.push(head.map(() => ''));
  await g.put(WRAPS, out);
  return { merged };
}
