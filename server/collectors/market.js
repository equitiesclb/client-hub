import { getJson, getText, sydneyDate, decodeEntities } from '../util.js';

// Daily price and volume. No key needed.
export async function stock(c) {
  const p1 = Math.floor(new Date(c.chartFrom).getTime() / 1000);
  const p2 = Math.floor(Date.now() / 1000);
  const json = await getJson(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(c.yahooTicker)}?period1=${p1}&period2=${p2}&interval=1d`);
  const r = json.chart?.result?.[0];
  if (!r?.timestamp) throw new Error('No price data returned');
  const q = r.indicators.quote[0];
  const meta = r.meta || {};
  const round = v => (v == null ? null : Number(v.toFixed(4)));
  const byDate = new Map();
  r.timestamp.forEach((ts, i) => {
    if (q.close?.[i] == null) return;
    byDate.set(sydneyDate(ts), { date: sydneyDate(ts), open: round(q.open[i]), high: round(q.high[i]), low: round(q.low[i]), close: round(q.close[i]), volume: q.volume?.[i] || 0 });
  });
  // The chart series can lag the latest session, so fold in the live quote.
  if (meta.regularMarketPrice && meta.regularMarketTime) {
    const d = sydneyDate(meta.regularMarketTime);
    const last = [...byDate.keys()].sort().pop();
    if (!last || d >= last) {
      byDate.set(d, { ...(byDate.get(d) || { date: d, open: round(meta.regularMarketPrice), high: round(meta.regularMarketDayHigh ?? meta.regularMarketPrice), low: round(meta.regularMarketDayLow ?? meta.regularMarketPrice) }), close: round(meta.regularMarketPrice), volume: meta.regularMarketVolume || byDate.get(d)?.volume || 0 });
    }
  }
  const days = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
  if (!days.length) throw new Error('No trading sessions returned');
  return { days, currency: meta.currency || 'AUD' };
}

// Index closes to hold the share price up against. One failed symbol does not sink the others.
export async function benchmarks(c) {
  const list = c.benchmarks || [];
  if (!list.length) throw new Error('Benchmarks not set');
  const p1 = Math.floor(new Date(c.chartFrom).getTime() / 1000);
  const p2 = Math.floor(Date.now() / 1000);
  const out = [];
  for (const b of list) {
    try {
      const json = await getJson(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(b.symbol)}?period1=${p1}&period2=${p2}&interval=1d`);
      const r = json.chart?.result?.[0];
      const closes = r?.indicators?.quote?.[0]?.close || [];
      const byDate = new Map();
      (r?.timestamp || []).forEach((ts, i) => { if (closes[i] != null) byDate.set(sydneyDate(ts), Number(closes[i].toFixed(2))); });
      const days = [...byDate].map(([date, close]) => ({ date, close })).sort((a, b2) => a.date.localeCompare(b2.date));
      if (days.length) out.push({ symbol: b.symbol, label: b.label, days });
    } catch { /* keep going */ }
  }
  if (!out.length) throw new Error('No index data returned');
  return out;
}

// Company announcements from the ASX. No key needed.
export async function announcements(c) {
  const json = await getJson(`https://asx.api.markitdigital.com/asx-research/1.0/companies/${c.ticker}/announcements?count=50&market_sensitive=false`);
  const items = json?.data?.items;
  if (!Array.isArray(items)) throw new Error('No announcements returned');
  return items.map(a => ({
    id: a.documentKey || `${a.date}-${a.headline}`,
    date: a.date ? a.date.slice(0, 10) : '',
    title: a.headline || '',
    url: a.documentKey ? `https://www.asx.com.au/asxpdf/${a.documentKey}.pdf` : '',
    priceSensitive: !!a.isPriceSensitive,
    type: a.announcementType || '',
  }));
}

const BLOCKED = ['discoveryalert', 'discovery alert', 'grafa', 'stockhead', 'kalkine', 'market index', 'hotcopper', 'small caps', 'smallcaps', 'the market online', 'mining weekly', 'australian mining'];
const TRUSTED = ['afr', 'financial review', 'abc', 'bloomberg', 'reuters', 'sydney morning herald', 'the australian', 'financial times', 'cnbc', 'bbc', 'guardian', 'marketwatch', 'wall street journal', 'the west australian', 'yahoo', 'the conversation', 'barron', 'kitco', 'mining.com', 'mining journal', 'northern miner', 'world gold council', 'business news', 'wa today', 'perthnow', 'livewire'];

// Sector headlines from Google News, limited to known publications and never competitors.
export async function news(c) {
  const out = [];
  for (const q of c.news.queries) {
    try {
      const xml = await getText(`https://news.google.com/rss/search?q=${encodeURIComponent(`${q} when:30d`)}&hl=en-AU&gl=AU&ceid=AU:en`);
      for (const item of xml.split('<item>').slice(1)) {
        const pick = tag => decodeEntities((item.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`)) || [])[1] || '');
        const source = pick('source');
        const title = pick('title').replace(new RegExp(`\\s+-\\s+${source.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`), '');
        const t = title.toLowerCase(); const s = source.toLowerCase();
        if (!title || BLOCKED.some(b => s.includes(b) || t.includes(b))) continue;
        if (!TRUSTED.some(x => s.includes(x))) continue;
        if (!c.news.relevantTerms.some(x => t.includes(x))) continue;
        if (c.news.excludeTerms.some(x => t.includes(x))) continue;
        const pub = pick('pubDate');
        out.push({ title, url: pick('link'), source, date: pub ? new Date(pub).toISOString().slice(0, 10) : '' });
      }
    } catch { /* one failed query should not sink the rest */ }
  }
  const seen = new Set();
  const unique = out.filter(a => { const k = a.title.toLowerCase().slice(0, 70); if (seen.has(k)) return false; seen.add(k); return true; });
  if (!unique.length) throw new Error('No sector news returned');
  return unique.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10);
}
