export const fmtInt = v => (v === null || v === undefined ? '–' : Math.round(v).toLocaleString('en-AU'));

export function fmtCompact(v) {
  if (v === null || v === undefined) return '–';
  const a = Math.abs(v);
  if (a >= 1e9) return `${(v / 1e9).toFixed(2)}B`;
  const trim = s => s.replace(/\.0+$|(\.\d*[1-9])0+$/, '$1');
  if (a >= 1e6) return `${trim((v / 1e6).toFixed(a >= 1e7 ? 1 : 2))}M`;
  if (a >= 1e4) return `${trim((v / 1e3).toFixed(a >= 1e5 ? 0 : 1))}k`;
  return Math.round(v).toLocaleString('en-AU');
}

// Small caps trade in fractions of a cent, so show cents below a dollar.
export function fmtPrice(v) {
  if (v === null || v === undefined) return '–';
  if (v < 1) { const c = v * 100; return `${Number.isInteger(Math.round(c * 10) / 10) ? Math.round(c) : c.toFixed(1)}c`; }
  return `$${v.toFixed(2)}`;
}

export const fmtPct = (v, signed = true) => (v === null || v === undefined || !Number.isFinite(v) ? '–' : `${signed && v > 0 ? '+' : ''}${v.toFixed(Math.abs(v) >= 100 ? 0 : 1)}%`);

const d = s => new Date(`${String(s).slice(0, 10)}T12:00:00`);
const M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ML = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// House style puts the month first: "December 8", never "8 December".
export const fmtDate = s => (s ? `${M[d(s).getMonth()]} ${d(s).getDate()}, ${d(s).getFullYear()}` : '');
export const fmtDay = s => (s ? `${M[d(s).getMonth()]} ${d(s).getDate()}` : '');
export const fmtLongDay = s => (s ? `${ML[d(s).getMonth()]} ${d(s).getDate()}` : '');

export function fmtStamp(iso) {
  if (!iso) return null;
  const t = new Date(iso);
  return `${M[t.getMonth()]} ${t.getDate()}, ${t.toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' })}`;
}

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
// House style for sentences: one to nine spelled out, 10 and up in numerals.
export const count = n => (Number.isInteger(n) && n >= 0 && n < 10 ? WORDS[n] : fmtInt(n));
export const plural = (n, one, many = `${one}s`) => `${count(n)} ${n === 1 ? one : many}`;
export const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

// Dollar figures for value traded. Small caps are quoted in Australian dollars.
export const fmtMoney = v => (v === null || v === undefined ? '–' : `$${fmtCompact(v)}`);
export const fmtTimes = v => (v === null || v === undefined || !Number.isFinite(v) ? '–' : `${v >= 10 ? Math.round(v) : v.toFixed(1)} times`);
