export const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; ECClientHub/1.0)' };

export async function getJson(url, opts = {}) {
  const res = await fetch(url, { ...opts, headers: { ...UA, Accept: 'application/json', ...(opts.headers || {}) }, signal: AbortSignal.timeout(opts.timeout || 20000) });
  if (!res.ok) {
    // Say why, in the service's own words, so a failed source can be fixed without the logs. Long strings are cut in case a service echoes a key back.
    let why = '';
    try { const b = await res.json(); why = String(b?.error?.message || b?.detail || b?.title || b?.error || '').replace(/[A-Za-z0-9_\-|]{30,}/g, '[cut]').slice(0, 110); } catch { /* no body */ }
    throw new Error(`${new URL(url).hostname} returned ${res.status}${why ? `: ${why}` : ''}`);
  }
  return res.json();
}

// A setting pasted as NAME=value, or wrapped in quotes, still works.
export function env(name) {
  let v = (process.env[name] || '').trim();
  if (v.startsWith(`${name}=`)) v = v.slice(name.length + 1).trim();
  if (/^(".*"|'.*')$/s.test(v)) v = v.slice(1, -1);
  return v;
}

export async function getText(url, opts = {}) {
  const res = await fetch(url, { ...opts, headers: { ...UA, ...(opts.headers || {}) }, signal: AbortSignal.timeout(opts.timeout || 20000) });
  if (!res.ok) throw new Error(`${new URL(url).hostname} returned ${res.status}`);
  return res.text();
}

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Word-boundary match so "CTN" does not fire inside another word.
export function aliasRegex(aliases) {
  return new RegExp(`(^|[^A-Za-z0-9])(${aliases.map(esc).join('|')})(?![A-Za-z0-9])`, 'i');
}

export function decodeEntities(s = '') {
  return s
    .replace(/<!\[CDATA\[|\]\]>/g, '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ');
}

export const stripTags = (html = '') => decodeEntities(html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

export const canonicalUrl = (u = '') => {
  try { const x = new URL(u); return `${x.hostname.replace(/^www\./, '')}${x.pathname.replace(/\/+$/, '')}`.toLowerCase(); }
  catch { return String(u).toLowerCase().replace(/\/+$/, ''); }
};

// ASX trading date for a unix timestamp (Sydney time, daylight saving aware).
export const sydneyDate = ts => new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Sydney' }).format(new Date(ts * 1000));
export const sydneyDateOf = iso => new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Sydney' }).format(new Date(iso));

export const num = v => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Number(v));
