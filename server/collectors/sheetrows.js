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

export async function sheetrows(c, ctx) {
  const id = env('SHEET_ID') || c.sheetId;
  const raw = env('GA4_SERVICE_ACCOUNT_JSON');
  if (!id || !raw) throw new Error('No sheet connected yet');
  const cred = JSON.parse(raw);
  const auth = { Authorization: `Bearer ${await token(cred)}`, 'Content-Type': 'application/json' };
  const api = `https://sheets.googleapis.com/v4/spreadsheets/${id}`;
  const call = async (path, init = {}) => {
    const res = await fetch(`${api}/${path}`, { ...init, headers: auth, signal: AbortSignal.timeout(15000) });
    if (res.ok) return res.json();
    let why = '';
    try { why = String((await res.json())?.error?.message || '').slice(0, 70); } catch { /* no body */ }
    // The address to share the sheet with, or the service to switch on, is the fix in both cases.
    if (res.status === 403 || res.status === 404) throw new Error(`Sheet not open to ${cred.client_email} (${res.status}${why ? `: ${why}` : ''})`);
    throw new Error(`Google Sheets returned ${res.status}${why ? `: ${why}` : ''}`);
  };

  const got = await call('values/A:H');
  const rows = got.values || [];
  const head = (rows[0] || []).map(h => String(h).toLowerCase());
  const col = name => head.findIndex(h => h.includes(name));
  const [ic, idt, it, iu] = [col('compan'), col('date'), col('article'), col('url')];
  if (iu < 0) throw new Error('Sheet needs a "url" column');
  // The website's own view count is typed beside reads and sends; add its column the first time.
  if (head.length && !head.some(h => h.includes('website'))) await call(`values/${String.fromCharCode(65 + head.length)}1?valueInputOption=RAW`, { method: 'PUT', body: JSON.stringify({ values: [['website views']] }) });
  const at = new Map(rows.slice(1).map((r, i) => [canonicalUrl(r[iu] || ''), { row: i + 2, cells: r }]));

  const letter = i => String.fromCharCode(65 + i);
  const updates = [];
  const fresh = [];
  for (const a of ctx.articles || []) {
    const hit = at.get(a.key);
    if (hit) {
      // A weekly wrap covers several companies, so each client's dashboard adds its own code to the row.
      const have = String(hit.cells[ic] || '').split(/[,\s]+/).filter(Boolean);
      if (ic >= 0 && !have.some(t => t.toUpperCase() === c.ticker.toUpperCase())) updates.push({ range: `${letter(ic)}${hit.row}`, values: [[[...have, c.ticker].join(', ')]] });
      continue;
    }
    const line = Array(Math.max(head.length, 4)).fill('');
    if (ic >= 0) line[ic] = c.ticker;
    if (idt >= 0) line[idt] = a.date;
    if (it >= 0) line[it] = a.title;
    line[iu] = a.url;
    fresh.push(line);
  }
  if (updates.length) await call('values:batchUpdate', { method: 'POST', body: JSON.stringify({ valueInputOption: 'USER_ENTERED', data: updates }) });
  if (fresh.length) await call('values/A:H:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS', { method: 'POST', body: JSON.stringify({ values: fresh.sort((p, q) => String(p[idt]).localeCompare(String(q[idt]))) }) });
  return { added: fresh.length, tagged: updates.length, rows: rows.length - 1 + fresh.length };
}
