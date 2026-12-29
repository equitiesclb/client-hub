import { fmtInt, fmtCompact, fmtPrice, fmtPct, fmtLongDay, plural, cap } from './format.js';

// null means "not measured". It is never treated as zero in a total unless every value is null.
const sum = (rows, pick) => {
  let total = null;
  for (const r of rows) { const v = pick(r); if (v !== null && v !== undefined) total = (total || 0) + v; }
  return total;
};

export const engagement = p => (p.engagements ?? null) !== null ? p.engagements : sum([p], x => (x.likes ?? null) === null && (x.replies ?? null) === null && (x.reposts ?? null) === null && (x.saves ?? null) === null ? null : (x.likes || 0) + (x.replies || 0) + (x.reposts || 0) + (x.saves || 0));

export function derive(r) {
  const c = r.client;
  // "Today" is the Sydney date of the last refresh, so the page and its numbers always agree.
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Sydney' }).format(new Date(r.generatedAt || Date.now()));
  const launched = today >= c.launchDate;
  const days = r.stock?.days || [];
  const since = days.filter(d => d.date >= c.launchDate);
  const before = days.filter(d => d.date < c.launchDate);
  const last = days[days.length - 1] || null;
  const avg = rows => (rows.length ? rows.reduce((a, d) => a + d.volume, 0) / rows.length : null);
  const peak = since.reduce((m, d) => (!m || d.volume > m.volume ? d : m), null);

  const stock = {
    last,
    entry: c.entryPrice,
    change: last && launched ? ((last.close - c.entryPrice) / c.entryPrice) * 100 : null,
    high: since.length ? Math.max(...since.map(d => d.high ?? d.close)) : null,
    low: since.length ? Math.min(...since.map(d => d.low ?? d.close)) : null,
    sessions: since.length,
    totalVolume: since.length ? since.reduce((a, d) => a + d.volume, 0) : null,
    avgSince: avg(since), avgBefore: avg(before), beforeSessions: before.length, peak,
    // Value traded is each day's volume at that day's close, so it is a close estimate of the dollars that changed hands.
    valueSince: since.length ? since.reduce((a, d) => a + d.volume * d.close, 0) : null,
    valueBefore: before.length ? before.reduce((a, d) => a + d.volume * d.close, 0) / before.length : null,
  };
  stock.valueAvg = since.length ? stock.valueSince / since.length : null;
  stock.volumeTimes = stock.avgSince && stock.avgBefore && before.length >= 5 ? stock.avgSince / stock.avgBefore : null;

  // The share price against the indices, as a percentage change from one shared starting day.
  // After launch that day is the last session before launch, and CTN is measured from our entry price so it matches the figure used everywhere else.
  const baseDay = launched && since.length ? (before[before.length - 1] || days[0]) : days[0];
  const fromEntry = launched && since.length > 0;
  const pct = (v, b) => (v == null || !b ? null : Number((((v - b) / b) * 100).toFixed(2)));
  const series = [{ key: 'own', label: c.ticker, base: fromEntry ? c.entryPrice : baseDay?.close, at: new Map(days.map(d => [d.date, d.close])) }];
  (r.benchmarks || []).forEach((b, i) => {
    const prior = b.days.filter(d => baseDay && d.date <= baseDay.date).pop();
    if (prior) series.push({ key: `b${i}`, label: b.label, base: prior.close, at: new Map(b.days.map(d => [d.date, d.close])) });
  });
  const rows = baseDay ? days.filter(d => d.date >= baseDay.date).map(d => {
    const row = { date: d.date };
    series.forEach(s => { row[s.key] = d.date === baseDay.date && !(s.key === 'own' && fromEntry) ? 0 : pct(s.at.get(d.date), s.base); });
    return row;
  }) : [];
  const lastOf = key => { for (let i = rows.length - 1; i >= 0; i--) if (rows[i][key] != null) return rows[i][key]; return null; };
  const compare = { rows, baseDate: baseDay?.date || null, sinceLaunch: fromEntry, series: series.map(s => ({ key: s.key, label: s.label, change: lastOf(s.key) })) };

  const articles = r.articles || [];
  const dedicated = articles.filter(a => a.kind === 'dedicated');
  const shared = articles.filter(a => a.kind === 'shared');
  const content = {
    dedicated, shared,
    reads: sum(articles, a => a.reads),
    sends: sum(articles, a => a.sends),
    pieces: articles.length + (r.videos || []).length,
  };

  const posts = r.social || [];
  const yt = r.videos || [];
  const social = {
    posts,
    views: sum(posts, p => p.views),
    // Video views: what each platform reports for the video. On X that is the post's public view figure.
    videoPlays: sum([...posts.map(p => ({ v: p.videoViews })), ...yt.map(v => ({ v: v.views }))], x => x.v),
    engagements: sum([...posts.map(p => ({ v: engagement(p) })), ...yt.map(v => ({ v: (v.likes || 0) + (v.comments || 0) }))], x => x.v),
    platforms: [...new Set(posts.map(p => p.platform))],
  };

  const markers = [
    ...articles.map(a => ({ date: a.date, type: 'article', title: a.title, url: a.url, shared: a.kind === 'shared' })),
    ...yt.map(v => ({ date: v.date, type: 'video', title: v.title, url: v.url })),
    ...(r.announcements || []).filter(a => a.priceSensitive && days.length && a.date >= days[0].date).map(a => ({ date: a.date, type: 'announcement', title: a.title, url: a.url })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  return { launched, stock, compare, content, social, markers, text: commentary(r, { launched, stock, compare, content, social }) };
}

// Plain sentences built from the live numbers. A hand-written paragraph in the client settings wins when present.
function commentary(r, { launched, stock, compare, content, social }) {
  const c = r.client;
  const o = c.commentary || {};

  let overview;
  if (!launched) {
    overview = `${c.name} joins the Equities Club portfolio on ${fmtLongDay(c.launchDate)}. Our coverage of the company will show up here from launch morning, alongside the share price and trading volume.`;
  } else {
    const nArt = content.dedicated.length + content.shared.length;
    const nVid = (r.videos || []).length;
    const made = [nArt ? plural(nArt, 'article') : null, nVid ? plural(nVid, 'video') : null].filter(Boolean);
    // The entry price is only named when the stock is at or above it.
    const under = stock.change != null && stock.change < 0;
    const open = `We backed ${c.name}${under ? '' : ` at ${fmtPrice(c.entryPrice)}`} on ${fmtLongDay(c.launchDate)}`;
    const s1 = made.length ? `${open} and have covered the company in ${made.join(' and ')} since.` : `${open}. Coverage will appear here as it is published.`;
    const s2 = content.reads ? ` The articles have been read ${fmtInt(content.reads)} times.` : '';
    const s3 = social.posts.length ? ` ${cap(plural(social.posts.length, 'social post'))} ${social.posts.length === 1 ? 'has' : 'have'} gone out${social.views ? ` and been seen ${fmtCompact(social.views)} times` : ''}.` : '';
    overview = `${s1}${s2}${s3}`;
  }

  let stockText = null;
  if (launched && stock.sessions && stock.last) {
    const down = stock.change != null && stock.change < 0;
    const bits = down ? [] : [`${c.ticker} last closed at ${fmtPrice(stock.last.close)}, ${stock.change >= 0 ? 'up' : 'down'} ${fmtPct(Math.abs(stock.change), false)} on our ${fmtPrice(stock.entry)} entry.`];
    if (stock.avgBefore && stock.avgSince && stock.beforeSessions >= 5 && !(down && stock.avgSince < stock.avgBefore)) {
      const dir = stock.avgSince >= stock.avgBefore ? 'up from' : 'down from';
      bits.push(`An average of ${fmtCompact(stock.avgSince)} shares a day have changed hands since launch, ${dir} ${fmtCompact(stock.avgBefore)} a day across the ${stock.beforeSessions} sessions before.`);
    } else if (stock.totalVolume) {
      bits.push(`${fmtCompact(stock.totalVolume)} shares have changed hands across ${plural(stock.sessions, 'trading day')} since launch.`);
    }
    stockText = bits.join(' ') || null;
  }

  return { overview: o.overview || overview, stock: o.stock || stockText, content: o.content || null, social: o.social || null, audience: o.audience || null, market: o.market || null };
}
