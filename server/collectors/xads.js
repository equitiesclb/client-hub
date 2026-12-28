import crypto from 'node:crypto';
import { env, aliasRegex, sydneyDateOf, UA } from '../util.js';

// Paid delivery of promoted X posts, read from the X Ads API with the account's own OAuth 1.0a keys.
const HOST = 'https://ads-api.x.com';
const enc = s => encodeURIComponent(s).replace(/[!'()*]/g, ch => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`);

function sign(method, url, params, k) {
  const oauth = {
    oauth_consumer_key: k.key, oauth_nonce: crypto.randomBytes(16).toString('hex'), oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: String(Math.floor(Date.now() / 1000)), oauth_token: k.token, oauth_version: '1.0',
  };
  const all = Object.entries({ ...params, ...oauth }).map(([a, b]) => [enc(a), enc(String(b))]).sort((p, q) => (p[0] < q[0] ? -1 : p[0] > q[0] ? 1 : p[1] < q[1] ? -1 : 1));
  const base = [method, enc(url), enc(all.map(p => p.join('=')).join('&'))].join('&');
  oauth.oauth_signature = crypto.createHmac('sha1', `${enc(k.secret)}&${enc(k.tokenSecret)}`).update(base).digest('base64');
  return `OAuth ${Object.entries(oauth).map(([a, b]) => `${enc(a)}="${enc(b)}"`).join(', ')}`;
}

async function call(k, path, params = {}) {
  const url = `${HOST}/${k.version}/${path}`;
  const res = await fetch(`${url}?${Object.entries(params).map(([a, b]) => `${enc(a)}=${enc(String(b))}`).join('&')}`, {
    headers: { ...UA, Accept: 'application/json', Authorization: sign('GET', url, params, k) }, signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) {
    let why = '';
    try { const b = await res.json(); why = String(b?.errors?.[0]?.message || b?.errors?.[0]?.code || '').replace(/[A-Za-z0-9_\-|]{30,}/g, '[cut]').slice(0, 110); } catch { /* no body */ }
    throw new Error(`X Ads returned ${res.status}${why ? `: ${why}` : ''}`);
  }
  return res.json();
}

async function list(k, path, params = {}) {
  const out = [];
  let cursor;
  for (let i = 0; i < 10; i += 1) {
    const r = await call(k, path, { ...params, count: 1000, with_deleted: true, ...(cursor ? { cursor } : {}) });
    out.push(...(r.data || []));
    cursor = r.next_cursor;
    if (!cursor) break;
  }
  return out;
}

const chunks = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
const hour = d => `${new Date(d).toISOString().slice(0, 13)}:00:00Z`;
const DAY = 86400000;

export async function xads(c) {
  const k = { key: env('X_ADS_API_KEY'), secret: env('X_ADS_API_SECRET'), token: env('X_ADS_ACCESS_TOKEN'), tokenSecret: env('X_ADS_ACCESS_SECRET'), version: env('X_ADS_API_VERSION') || '12' };
  if (!k.key || !k.secret || !k.token || !k.tokenSecret) throw new Error('X ad account not connected');
  const began = Date.now();
  const accounts = env('X_ADS_ACCOUNT_ID') ? [{ id: env('X_ADS_ACCOUNT_ID') }] : (await call(k, 'accounts', { count: 200 })).data || [];
  const rows = new Map();
  for (const acct of accounts) {
    const base = `accounts/${acct.id}`;
    const campaigns = (await list(k, `${base}/campaigns`)).filter(x => c.meta.campaignAliases.some(a => aliasRegex([a]).test(x.name || '')));
    if (!campaigns.length) continue;
    const campaignOf = new Map(campaigns.map(x => [x.id, x]));
    const lineItems = [];
    for (const ids of chunks(campaigns.map(x => x.id), 200)) lineItems.push(...await list(k, `${base}/line_items`, { campaign_ids: ids.join(',') }));
    const lineOf = new Map(lineItems.map(l => [l.id, l]));
    const promoted = [];
    for (const ids of chunks(lineItems.map(l => l.id), 200)) promoted.push(...await list(k, `${base}/promoted_tweets`, { line_item_ids: ids.join(',') }));
    if (!promoted.length) continue;
    const info = new Map(promoted.map(p => [p.id, { tweetId: p.tweet_id, campaign: campaignOf.get(lineOf.get(p.line_item_id)?.campaign_id) }]));

    // The stats call covers seven days at a time, so walk each campaign's own run, week by week.
    const now = Date.now();
    const jobs = [];
    for (const camp of campaigns) {
      const ids = promoted.filter(p => lineOf.get(p.line_item_id)?.campaign_id === camp.id).map(p => p.id);
      if (!ids.length) continue;
      const from = Math.floor(new Date(camp.start_time || camp.created_at).getTime() / DAY) * DAY;
      const to = Math.min(now, camp.end_time ? new Date(camp.end_time).getTime() + DAY : now);
      const weeks = Math.min(Math.ceil((to - from) / (7 * DAY)), 16);
      for (let w = 0; w < weeks; w += 1) for (const part of chunks(ids, 20)) jobs.push({ ids: part, start: from + w * 7 * DAY, end: Math.min(from + (w + 1) * 7 * DAY, Math.ceil(to / 3600000) * 3600000) });
    }
    for (const batch of chunks(jobs, 5)) {
      if (Date.now() - began > 45000) throw new Error('X Ads took too long, will finish on the next run');
      const results = await Promise.all(batch.map(j => call(k, `stats/${base}`, {
        entity: 'PROMOTED_TWEET', entity_ids: j.ids.join(','), start_time: hour(j.start), end_time: hour(j.end), granularity: 'TOTAL', placement: 'ALL_ON_TWITTER', metric_groups: 'ENGAGEMENT,VIDEO',
      })));
      for (const r of results) for (const item of r.data || []) {
        const m = item.id_data?.[0]?.metrics || {};
        const v = name => (Array.isArray(m[name]) ? m[name].reduce((s, n) => s + (Number(n) || 0), 0) : 0);
        const meta = info.get(item.id);
        if (!meta?.tweetId) continue;
        const cur = rows.get(meta.tweetId) || {
          id: `xad-${meta.tweetId}`, platform: 'X', paid: true, match: { how: 'paid' }, url: `https://x.com/${c.x?.handle || 'i'}/status/${meta.tweetId}`,
          date: sydneyDateOf(meta.campaign?.start_time || meta.campaign?.created_at || Date.now()), text: meta.campaign?.name || 'Promoted post', thumbnail: null,
          isVideo: false, views: 0, videoViews: 0, engagements: 0, clicks: 0, likes: 0, replies: 0, reposts: 0, saves: null,
        };
        cur.views += v('impressions');
        cur.videoViews += v('video_total_views');
        cur.engagements += v('engagements');
        cur.clicks += v('clicks');
        cur.likes += v('likes');
        cur.replies += v('replies');
        cur.reposts += v('retweets');
        cur.isVideo = cur.isVideo || cur.videoViews > 0;
        rows.set(meta.tweetId, cur);
      }
    }
  }
  return [...rows.values()].filter(r => r.views > 0).map(r => ({ ...r, videoViews: r.isVideo ? r.videoViews : null }));
}
