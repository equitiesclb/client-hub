// Builds local test reports. Price history is real CTN data captured 6 Dec 2026; anything marked sample is invented for layout testing only.
import { writeFileSync } from 'node:fs';
import { sydneyDate } from '../server/util.js';

const ts = [1788480000,1788739200,1788825600,1788912000,1788998400,1789084800,1789344000,1789430400,1789516800,1789603200,1789689600,1789948800,1790035200,1790121600,1790208000,1790294400,1790553600,1790640000,1790726400,1790812800,1790899200,1791154800,1791241200,1791327600,1791414000,1791500400,1791759600,1791846000,1791932400,1792018800,1792105200,1792364400,1792450800,1792537200,1792623600,1792710000,1792969200,1793055600,1793142000,1793228400,1793314800,1793574000,1793660400,1793746800,1793833200,1793919600,1794178800,1794265200,1794351600,1794438000,1794524400,1794783600,1794870000,1794956400,1795042800,1795129200,1795388400,1795474800,1795561200,1795647600,1795734000,1795993200,1796079600,1796166000,1796252400,1796338800];
const close = [47,47,46,46,47,47,46,44,44,44,38,45,49,49,56,60,61,61,61,56,55,57,55,55,52,52,52,48,48,42,45,45,40,40,40,46,48,47,51,51,55,47,47,46,52,52,52,60,60,60,58,60,55,55,58,56,56,56,56,51,59,58,62,59,59,57];
const high = [48,47,46,49,47,47,47,44,44,44,41,45,50,49,56,60,61,61,61,61,56,57,55,55,53,52,52,48,48,45,45,46,45,40,40,46,48,47,51,51,56,56,47,46,57,52,52,65,63,63,62,61,60,56,58,56,56,56,56,51,59,60,62,59,59,58];
const low = [47,47,46,46,47,47,46,44,44,44,38,42,49,49,47,57,61,55,61,56,55,55,55,48,52,52,52,48,48,42,45,45,40,40,37,41,47,47,47,51,50,47,47,46,50,52,52,55,58,57,57,58,55,55,55,56,56,56,56,50,56,58,58,58,58,57];
const vol = [41778,119,43879,36222,25,1200,291328,51999,0,0,94641,161420,10371,210913,604791,350774,6976,311332,0,21199,160889,16254,73852,37244,33003,0,10000,10497,0,137806,19056,9131,130530,0,201932,63182,27,6,70796,0,463546,177127,0,11769,499930,0,0,3837240,632857,330233,1025561,995563,1226820,214853,37340,17095,16824,21125,36,273695,313468,84948,119848,308237,198470,716401];
const days = ts.map((t, i) => ({ date: sydneyDate(t), open: close[i] / 1000, high: high[i] / 1000, low: low[i] / 1000, close: close[i] / 1000, volume: vol[i] })).filter(d => d.date >= '2026-11-09');

// Real index closes for the same sessions, captured 6 Dec 2026.
const its = [1793746800,1793833200,1793919600,1794178800,1794265200,1794351600,1794438000,1794524400,1794783600,1794870000,1794956400,1795042800,1795129200,1795388400,1795474800,1795561200,1795647600,1795734000,1795993200,1796079600,1796166000,1796252400,1796338800];
const aord = [8954.9,9205.2,9144.7,9163.4,9267.8,9291.3,9274.2,9204.5,9165.4,8997.3,8932.4,8836.6,8692.8,8671,8832.6,8794.3,8866.1,8943.7,9039.7,9108.7,9174.3,9236.9,9269.7];
const axgd = [16521.4,18567.4,18071.5,18836.5,19271.3,19263.1,18571.1,18101.1,17749.1,17513.5,17024.7,16065.1,15347.7,15579.3,15971.7,15555.1,16379.3,16997.8,17770.5,17784.2,17685.3,18127,18434.5];
const idx = arr => its.map((t, i) => ({ date: sydneyDate(t), close: arr[i] })).filter(d => d.date >= '2026-11-09');
const benchmarks = [{ symbol: '^AXGD', label: 'ASX gold index', days: idx(axgd) }, { symbol: '^AORD', label: 'All Ordinaries', days: idx(aord) }];

const now = new Date().toISOString();
const ok = { status: 'ok', updatedAt: now };
const off = note => ({ status: 'not_connected', updatedAt: null, note });
const prelaunch = {
  version: 1, client: 'ctn', generatedAt: now,
  sources: { stock: ok, benchmarks: ok, announcements: off('test'), articles: ok, videos: off('x'), sheet: off('x'), traffic: off('x'), x: off('x'), meta: off('x'), audience: off('x'), news: off('x') },
  data: { stock: { days, currency: 'AUD' }, benchmarks, articles: [] },
};
writeFileSync(new URL('../fixtures/ctn-prelaunch.json', import.meta.url), JSON.stringify(prelaunch));

// SAMPLE: invented coverage on top of the real prices, to test a full page. Never deploy.
const extra = [['2026-12-08', 60, 64, 58, 4210000], ['2026-12-09', 66, 69, 60, 6830000], ['2026-12-10', 63, 67, 62, 2950000], ['2026-12-11', 65, 66, 62, 1740000], ['2026-12-14', 68, 70, 64, 2210000], ['2026-12-15', 67, 69, 66, 1180000]].map(([date, c, h, l, volume]) => ({ date, open: c / 1000, high: h / 1000, low: l / 1000, close: c / 1000, volume }));
const art = (id, date, kind, title, slug) => ({ id, date, kind, title, url: `https://equitiesclub.com/${slug}/`, key: `equitiesclub.com/${slug}`, image: null, isWrap: kind === 'shared', videoIds: [] });
const articles = [
  art('wp-1', '2026-12-08', 'dedicated', 'SAMPLE Catalina Resources (ASX: CTN): Our Newest Portfolio Addition', 'gold/sample-catalina-launch'),
  art('wp-2', '2026-12-10', 'dedicated', 'SAMPLE Catalina Starts Drilling at Badja', 'gold/sample-catalina-drilling'),
  art('wp-3', '2026-12-13', 'shared', 'SAMPLE Weekly Wrap: Gold Bounces and a New Portfolio Name', 'weekly-wraps/sample-wrap'),
];
const post = (id, platform, date, text, o) => ({ id, platform, date, text, url: 'https://example.com', thumbnail: null, isVideo: false, views: null, videoViews: null, likes: null, reposts: null, replies: null, saves: null, match: { how: 'named' }, ...o });
const sample = {
  version: 1, client: 'ctn', generatedAt: '2026-12-15T21:00:00.000Z',
  sources: Object.fromEntries(['stock', 'benchmarks', 'announcements', 'articles', 'videos', 'sheet', 'traffic', 'x', 'meta', 'audience', 'news'].map(k => [k, ok])),
  data: {
    stock: { days: [...days, ...extra], currency: 'AUD' },
    // SAMPLE index closes for the invented days.
    benchmarks: [
      { ...benchmarks[0], days: [...benchmarks[0].days, ...[18610, 18790, 18540, 18905, 19120, 19060].map((close, i) => ({ date: extra[i].date, close }))] },
      { ...benchmarks[1], days: [...benchmarks[1].days, ...[9281, 9302, 9264, 9310, 9348, 9339].map((close, i) => ({ date: extra[i].date, close }))] },
    ],
    announcements: [
      { id: 'a1', date: '2026-12-10', title: 'SAMPLE Drilling Commences at Badja Gold Project', url: 'https://www.asx.com.au', priceSensitive: true, type: '' },
      { id: 'a2', date: '2026-12-09', title: 'SAMPLE Change of Director\'s Interest Notice', url: 'https://www.asx.com.au', priceSensitive: false, type: '' },
    ],
    articles,
    videos: [{ id: 'v1', title: 'SAMPLE Catalina Resources MD on the Badja Gold Project', url: 'https://youtu.be/x', date: '2026-12-08', thumbnail: null, views: 4120, likes: 96, comments: 14 }],
    sheet: [{ key: articles[0].key, reads: 21400, sends: 31250 }, { key: articles[1].key, reads: 12850, sends: 31310 }, { key: articles[2].key, reads: 10900, sends: 31402 }],
    traffic: { pages: [{ key: articles[0].key, views: 9320 }, { key: articles[1].key, views: 3110 }, { key: articles[2].key, views: 1480 }], sources: [{ label: 'Organic Social', sessions: 6100 }, { label: 'Direct', sessions: 2300 }, { label: 'Email', sessions: 1500 }, { label: 'Organic Search', sessions: 640 }], cities: [{ label: 'Sydney', sessions: 3100 }, { label: 'Melbourne', sessions: 2500 }, { label: 'Perth', sessions: 2100 }, { label: 'Brisbane', sessions: 1300 }], devices: [{ label: 'mobile', sessions: 7900 }, { label: 'desktop', sessions: 2400 }, { label: 'tablet', sessions: 240 }] },
    x: [
      post('x-1', 'X', '2026-12-08', 'SAMPLE Our newest portfolio addition is Catalina Resources $CTN. Here is why we backed it at 5.8c.', { isVideo: true, views: 412000, videoViews: 38200, likes: 310, reposts: 74, replies: 22, saves: 96 }),
      post('x-2', 'X', '2026-12-10', 'SAMPLE Catalina has the rig turning at Badja.', { views: 128400, likes: 88, reposts: 19, replies: 6, saves: 12 }),
    ],
    meta: [
      post('fb-1', 'Facebook', '2026-12-08', 'SAMPLE Catalina Resources joins the Equities Club portfolio.', { isVideo: true, views: 96300, videoViews: 21700, likes: 240, reposts: 31, replies: 18 }),
      post('ig-1', 'Instagram', '2026-12-08', 'SAMPLE Why we backed Catalina.', { isVideo: true, views: 54100, videoViews: 54100, likes: 410, reposts: 22, replies: 9, saves: 61 }),
      post('ig-2', 'Instagram', '2026-12-10', 'SAMPLE Rig on site this morning. More on the website.', { views: 9100, likes: 51, match: { how: 'review' } }),
      post('fb-2', 'Facebook', '2026-12-13', 'SAMPLE This week in the wrap.', { views: 18200, likes: 44, reposts: 3, replies: 2, match: { how: 'linked', shared: true } }),
    ],
    audience: { campaignCount: 2, totals: { impressions: 310000, clicks: 5200, landingPageViews: 4100, videoViews: 41000 },
      ageGender: [['45-54 · male', 1500, 1100], ['35-44 · male', 1300, 900], ['55-64 · male', 1100, 900], ['25-34 · male', 700, 500], ['65+ · male', 400, 300]].map(([label, clicks, landingPageViews]) => ({ label, clicks, landingPageViews, impressions: clicks * 60, videoViews: 0 })),
      regions: [['Western Australia', 1700, 1300], ['New South Wales', 1500, 1200], ['Victoria', 1100, 900], ['Queensland', 700, 500]].map(([label, clicks, landingPageViews]) => ({ label, clicks, landingPageViews, impressions: clicks * 60, videoViews: 0 })),
      placements: [{ label: 'facebook · facebook_reels', clicks: 2400, landingPageViews: 1900, impressions: 140000, videoViews: 0 }], devices: [] },
    news: [{ title: 'SAMPLE Gold steadies after sell-off', url: 'https://example.com/1', source: 'Reuters', date: '2026-12-14' }, { title: 'SAMPLE WA explorers ramp up drilling', url: 'https://example.com/2', source: 'The West Australian', date: '2026-12-12' }],
  },
};
writeFileSync(new URL('../fixtures/ctn-sample.json', import.meta.url), JSON.stringify(sample));
console.log('fixtures written', days.length, 'sessions');
