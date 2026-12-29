import { stock, benchmarks, announcements, news } from './collectors/market.js';
import { articles, videos, sheet } from './collectors/content.js';
import { x, meta, audience, ads } from './collectors/social.js';
import { xads } from './collectors/xads.js';
import { sheetrows } from './collectors/sheetrows.js';
import { wpviews } from './collectors/wpviews.js';
import { linkedin } from './collectors/linkedin.js';
import { traffic } from './collectors/ga4.js';

// Order matters: later sources use the article list to match posts and page views.
const SOURCES = [
  ['stock', stock], ['benchmarks', benchmarks], ['announcements', announcements], ['articles', articles],
  ['videos', videos], ['sheetrows', sheetrows], ['sheet', sheet], ['traffic', traffic], ['wpviews', wpviews], ['linkedin', linkedin],
  ['x', x], ['meta', meta], ['ads', ads], ['xads', xads], ['audience', audience], ['news', news],
];

const NOT_CONNECTED = /not set|not connected|No sheet connected/i;

/**
 * Build today's report. Every source is independent: if one fails, the last good
 * copy of that source is kept and its "updated" stamp is left alone.
 */
export async function collect(client, previous = null, only = null, opts = {}) {
  // A run has to finish inside the host's time limit. Past the budget, the sources still to do are listed as pending and the next run picks them up.
  const deadline = opts.budgetMs ? Date.now() + opts.budgetMs : null;
  let saved = Date.now();
  const report = { version: 1, client: client.slug, generatedAt: new Date().toISOString(), sources: { ...(previous?.sources || {}) }, data: { ...(previous?.data || {}) } };
  const ctx = { previous: previous?.data || null, articles: previous?.data?.articles || [], deadline };
  const wanted = SOURCES.map(([name]) => name).filter(name => !only || only.includes(name));
  report.pending = [];
  for (const [name, fn] of SOURCES) {
    if (only && !only.includes(name)) continue;
    if (deadline && Date.now() > deadline) { report.pending = wanted.slice(wanted.indexOf(name)); break; }
    // Keep what has been gathered so far, so a run cut short by the host loses nothing.
    if (opts.save && Date.now() - saved > 5000) { report.pending = wanted.slice(wanted.indexOf(name)); try { await opts.save(report); } catch { /* try again next time */ } saved = Date.now(); report.pending = []; }
    // A client's settings can hold a source back, for example the paid X feed until its first long read is approved.
    if ((client.skip || []).includes(name)) { report.sources[name] = { status: 'not_connected', updatedAt: previous?.sources?.[name]?.updatedAt || null, note: 'Held back in this client\'s settings' }; continue; }
    try {
      const data = await fn(client, ctx);
      report.data[name] = name === 'x' || name === 'meta' ? mergePosts(previous?.data?.[name], data) : data;
      report.sources[name] = { status: 'ok', updatedAt: report.generatedAt };
      if (name === 'articles') { ctx.articles = data; if (ctx.articleScan) report.data.articleScan = ctx.articleScan; }
    } catch (err) {
      const prev = previous?.sources?.[name];
      report.sources[name] = {
        status: NOT_CONNECTED.test(err.message) ? 'not_connected' : 'error',
        updatedAt: prev?.updatedAt || null,
        note: String(err.message).slice(0, 160),
      };
    }
  }
  // An article scan that ran out of time has more pages to read, and everything after it leans on the article list.
  if (ctx.scanIncomplete && !report.pending.includes('articles')) report.pending = wanted.slice(wanted.indexOf('articles'));
  return report;
}

/** Sources to run to finish a report that was cut short. */
export function unfinished(report) {
  const p = report?.pending || [];
  if (!p.length) return null;
  const names = SOURCES.map(([name]) => name);
  if (!p.includes('articles')) return p;
  const from = Math.min(names.indexOf('articles'), ...p.map(n => names.indexOf(n)).filter(i => i >= 0));
  return names.slice(from);
}

// A daily run only reads the last ten days from X, so keep everything already on file.
function mergePosts(prev = [], next = []) {
  const map = new Map(prev.map(p => [p.id, p]));
  next.forEach(p => map.set(p.id, { ...map.get(p.id), ...p }));
  return [...map.values()];
}

/** Shape the stored report for the browser: join the sources and apply manual ticks. */
export function present(client, report, stored = null) {
  const d = report?.data || {};
  // Ticks made on the Check posts page sit on top of anything written in the client settings.
  const include = new Set([...(client.overrides?.include || []), ...(stored?.include || [])]);
  const exclude = new Set([...(client.overrides?.exclude || []), ...(stored?.exclude || [])]);
  (stored?.include || []).forEach(id => exclude.delete(id));
  const sheetRows = new Map((d.sheet || []).map(r => [r.key, r]));
  const webViews = new Map((d.traffic?.pages || []).map(p => [p.key, p.views]));
  // The website's own count wins where we have it; Google's is the stand-in until then.
  const siteViews = new Map((d.wpviews || []).map(p => [p.key, p.views]));

  const arts = (d.articles || []).filter(a => !exclude.has(a.id)).map(a => {
    const s = sheetRows.get(a.key);
    const substack = s?.reads ?? null;
    // A count typed into the sheet wins, then the website's own, then Google's.
    const website = s?.websiteViews ?? siteViews.get(a.key) ?? webViews.get(a.key) ?? null;
    return { ...a, substackReads: substack, websiteViews: website, reads: substack === null && website === null ? null : (substack || 0) + (website || 0), sends: s?.sends ?? null };
  });

  // LinkedIn has no approved API access yet, so its posts are entered in the client settings.
  // LinkedIn rows typed into the sheet replace the ones kept in the client settings.
  const fromSheet = d.linkedin?.length ? d.linkedin : null;
  const manual = [...(client.manualPosts || []).filter(p => !(fromSheet && p.platform === 'LinkedIn')), ...(fromSheet || [])].map(p => ({ thumbnail: null, isVideo: false, views: null, videoViews: null, likes: null, reposts: null, replies: null, saves: null, match: { how: 'manual' }, ...p }));
  // On X a video post carries one public view figure, and we report it as the video's views, as the earlier portals did.
  const big = (a, b) => (a === null || a === undefined ? b ?? null : b === null || b === undefined ? a : Math.max(a, b));
  // A promoted X post keeps one row. Its paid figures sit beside the public ones, and the larger of the two is shown.
  const xPaid = new Map((d.xads || []).map(a => [a.id, a]));
  const xPosts = (d.x || []).map(p => {
    const q = p.isVideo && p.views ? { ...p, videoViewsReported: p.videoViews, videoViews: p.views } : p;
    const a = xPaid.get(`xad-${p.id.replace(/^x-/, '')}`);
    if (!a) return q;
    xPaid.delete(a.id);
    return { ...q, paid: true, publicViews: q.views, paidViews: a.views, views: big(q.views, a.views), videoViews: big(q.videoViews, a.videoViews), clicks: a.clicks, engagements: big((q.likes || 0) + (q.replies || 0) + (q.reposts || 0) + (q.saves || 0), a.engagements) };
  });
  // Paid and free delivery of the same Meta post become one row. Meta's free figures already include paid views, so take the larger, never the sum.
  const paid = new Map((d.ads || []).map(a => [a.id, a]));
  const metaPosts = (d.meta || []).map(p => {
    const a = paid.get(`ad-${p.id.replace(/^fb-/, '')}-${p.platform}`);
    if (!a) return p;
    paid.delete(a.id);
    return { ...p, paid: true, views: big(p.views, a.views), videoViews: big(p.videoViews, a.videoViews), reach: big(p.reach, a.reach), clicks: a.clicks, engagements: big((p.likes || 0) + (p.replies || 0) + (p.reposts || 0) + (p.saves || 0), a.engagements) };
  });
  const every = [...xPosts, ...xPaid.values(), ...metaPosts, ...paid.values(), ...manual];
  const brief = p => ({ id: p.id, platform: p.platform, date: p.date, text: p.text, url: p.url });
  const posts = every.filter(p => !exclude.has(p.id));
  const hidden = every.filter(p => exclude.has(p.id)).map(brief);
  const social = posts.filter(p => p.match?.how !== 'review' || include.has(p.id)).map(p => ({ ...p, shared: !!p.match?.shared }));
  const review = posts.filter(p => p.match?.how === 'review' && !include.has(p.id)).map(brief);

  return {
    generatedAt: report?.generatedAt || null,
    sources: report?.sources || {},
    client: {
      slug: client.slug, name: client.name, legalName: client.legalName, ticker: client.ticker, sector: client.sector, project: client.project,
      launchDate: client.launchDate, entryPrice: client.entryPrice, logo: client.logo, brand: client.brand, team: client.team,
      investmentPage: client.investmentPage, newsLabel: client.news.label, commentary: client.commentary || {}, disclosure: client.disclosure || '',
      highlights: client.highlights || [], showcase: client.showcase || [], subscribers: client.subscribers || null,
    },
    stock: d.stock || null,
    benchmarks: d.benchmarks || [],
    announcements: d.announcements || [],
    articles: arts,
    videos: d.videos || [],
    social,
    review,
    hidden,
    traffic: d.traffic ? { sources: d.traffic.sources, cities: d.traffic.cities, devices: d.traffic.devices } : null,
    audience: d.audience || null,
    news: d.news || [],
  };
}
