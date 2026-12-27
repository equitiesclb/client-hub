import { getJson, aliasRegex, canonicalUrl, sydneyDateOf, num, env } from '../util.js';

// How a post gets tied to a client:
//   named    the post names the company
//   linked   the post links to an article about the company
//   review   same day as a dedicated article but neither of the above, so a person decides
function match(c, ctx, text, urls, date) {
  if (aliasRegex(c.aliases).test(text || '')) return { how: 'named' };
  const arts = ctx.articles || [];
  const keys = urls.map(canonicalUrl);
  const hit = arts.find(a => keys.includes(a.key));
  if (hit) return { how: 'linked', article: hit.key, shared: hit.kind === 'shared' };
  if (arts.some(a => a.kind === 'dedicated' && a.date === date)) return { how: 'review' };
  return null;
}

const urlsIn = (text = '') => [...text.matchAll(/https?:\/\/[^\s)]+/g)].map(m => m[0]);

// X: posts from the EC account's timeline, then a refresh of every post already on file.
export async function x(c, ctx) {
  const token = env('TWITTER_BEARER_TOKEN');
  if (!token) throw new Error('TWITTER_BEARER_TOKEN not set');
  const h = { headers: { Authorization: `Bearer ${token}` } };
  const fields = 'tweet.fields=created_at,public_metrics,entities,attachments&expansions=attachments.media_keys&media.fields=type,preview_image_url,url,public_metrics';
  const map = d => {
    const media = Object.fromEntries((d.includes?.media || []).map(m => [m.media_key, m]));
    return (d.data || []).map(t => {
      const m = (t.attachments?.media_keys || []).map(k => media[k]).filter(Boolean);
      const video = m.find(v => v.type === 'video' || v.type === 'animated_gif');
      const pm = t.public_metrics || {};
      return {
        id: `x-${t.id}`, platform: 'X', url: `https://x.com/${c.x.handle}/status/${t.id}`,
        date: sydneyDateOf(t.created_at), text: t.text,
        links: (t.entities?.urls || []).map(u => u.unwound_url || u.expanded_url).filter(Boolean),
        thumbnail: video?.preview_image_url || m[0]?.url || null,
        isVideo: !!video,
        views: num(pm.impression_count),
        videoViews: num(video?.public_metrics?.view_count),
        likes: num(pm.like_count), reposts: num((pm.retweet_count || 0) + (pm.quote_count || 0)), replies: num(pm.reply_count), saves: num(pm.bookmark_count),
      };
    });
  };
  // The account timeline reaches back about 3,200 posts, where search stops at seven days.
  // First run for a client reads back to chartFrom. After that, only the last ten days.
  const known = (ctx.previous?.x || []).map(p => p.id.slice(2));
  const tenDaysAgo = new Date(Date.now() - 10 * 86400000).toISOString().slice(0, 10);
  const from = known.length && tenDaysAgo > c.chartFrom ? tenDaysAgo : c.chartFrom;
  const user = await getJson(`https://api.twitter.com/2/users/by/username/${c.x.handle}`, h);
  if (!user.data?.id) throw new Error(`X account @${c.x.handle} not found`);
  const recent = [];
  let next;
  for (let i = 0; i < 32; i++) {
    const page = await getJson(`https://api.twitter.com/2/users/${user.data.id}/tweets?exclude=retweets,replies&max_results=100&start_time=${from}T00:00:00Z&${fields}${next ? `&pagination_token=${next}` : ''}`, h);
    recent.push(...map(page));
    next = page.meta?.next_token;
    if (!next) break;
  }
  const stale = known.filter(id => !recent.some(r => r.id === `x-${id}`)).slice(0, 100);
  const refreshed = stale.length ? map(await getJson(`https://api.twitter.com/2/tweets?ids=${stale.join(',')}&${fields}`, h)) : [];
  const out = [];
  for (const p of [...recent, ...refreshed]) {
    const m = match(c, ctx, p.text, p.links, p.date);
    if (m) out.push({ ...p, match: m });
  }
  return out;
}

// Facebook and Instagram posts from the EC page, read-only.
export async function meta(c, ctx) {
  const token = env('META_ACCESS_TOKEN');
  if (!token) throw new Error('META_ACCESS_TOKEN not set');
  const g = (path, params, cred = token) => getJson(`https://graph.facebook.com/v21.0/${path}?${new URLSearchParams(params)}`, { headers: { Authorization: `Bearer ${cred}` } });
  const pages = await g('me/accounts', { fields: 'id,name,access_token,instagram_business_account', limit: '100' });
  const page = pages.data?.find(p => p.name.toLowerCase().includes(c.meta.pageNameMatch));
  if (!page) throw new Error('Equities Club page not found on this Meta login');
  const since = c.chartFrom;
  const insight = async (id, metrics) => {
    try {
      const r = await g(`${id}/insights`, { metric: metrics }, page.access_token);
      return Object.fromEntries((r.data || []).map(d => [d.name, d.values?.[0]?.value ?? d.total_value?.value ?? null]));
    } catch { return {}; }
  };
  const out = [];

  let after;
  for (let i = 0; i < 5; i++) {
    const feed = await g(`${page.id}/posts`, { fields: 'id,message,created_time,permalink_url,full_picture,status_type,attachments{media_type,unshimmed_url,url},shares,reactions.limit(0).summary(true),comments.limit(0).summary(true)', limit: '50', since, ...(after ? { after } : {}) }, page.access_token);
    for (const p of feed.data || []) {
      const date = sydneyDateOf(p.created_time);
      const links = [...urlsIn(p.message), ...(p.attachments?.data || []).map(a => a.unshimmed_url || a.url).filter(Boolean)];
      const m = match(c, ctx, p.message, links, date);
      if (!m) continue;
      const isVideo = (p.attachments?.data || []).some(a => /video/i.test(a.media_type || '')) || /video/i.test(p.status_type || '');
      // Meta is replacing post_impressions with post_media_view, so ask for each on its own and take whichever answers.
      const ins = { ...(await insight(p.id, 'post_impressions')), ...(isVideo ? await insight(p.id, 'post_video_views') : {}) };
      if (ins.post_impressions === undefined || ins.post_impressions === null) ins.post_impressions = (await insight(p.id, 'post_media_view')).post_media_view ?? null;
      // Asked for separately: if Meta refuses one of these, the main figures above still stand.
      const more = { ...(await insight(p.id, 'post_impressions_unique')), ...(isVideo ? await insight(p.id, 'post_video_avg_time_watched') : {}) };
      out.push({
        reach: num(more.post_impressions_unique), avgWatchSec: more.post_video_avg_time_watched ? Math.round(more.post_video_avg_time_watched / 1000) : null,
        id: `fb-${p.id}`, platform: 'Facebook', url: p.permalink_url, date, text: p.message || '', thumbnail: p.full_picture || null, isVideo,
        views: num(ins.post_impressions), videoViews: isVideo ? num(ins.post_video_views) : null,
        likes: num(p.reactions?.summary?.total_count), replies: num(p.comments?.summary?.total_count), reposts: num(p.shares?.count), saves: null, match: m,
      });
    }
    after = feed.paging?.cursors?.after;
    if (!feed.paging?.next || !after) break;
  }

  if (page.instagram_business_account) {
    try {
      let cursor;
      for (let i = 0; i < 5; i++) {
        const feed = await g(`${page.instagram_business_account.id}/media`, { fields: 'id,caption,timestamp,permalink,media_type,media_product_type,media_url,thumbnail_url,like_count,comments_count', limit: '50', ...(cursor ? { after: cursor } : {}) }, page.access_token);
        let old = false;
        for (const p of feed.data || []) {
          if (p.timestamp.slice(0, 10) < since) { old = true; continue; }
          const date = sydneyDateOf(p.timestamp);
          const m = match(c, ctx, p.caption, urlsIn(p.caption), date);
          if (!m) continue;
          const isVideo = p.media_type === 'VIDEO';
          const ins = await insight(p.id, 'views,reach,saved,shares');
          const watch = p.media_product_type === 'REELS' ? await insight(p.id, 'ig_reels_avg_watch_time') : {};
          out.push({
            reach: num(ins.reach), avgWatchSec: watch.ig_reels_avg_watch_time ? Math.round(watch.ig_reels_avg_watch_time / 1000) : null,
            id: `ig-${p.id}`, platform: 'Instagram', url: p.permalink, date, text: p.caption || '', thumbnail: p.thumbnail_url || (isVideo ? null : p.media_url) || null, isVideo,
            views: num(ins.views), videoViews: isVideo ? num(ins.views) : null,
            likes: num(p.like_count), replies: num(p.comments_count), reposts: num(ins.shares), saves: num(ins.saved), match: m,
          });
        }
        cursor = feed.paging?.cursors?.after;
        if (old || !feed.paging?.next || !cursor) break;
      }
    } catch { /* Facebook results stand when Instagram access is missing */ }
  }
  return out;
}

// Who responded to paid Meta campaigns for this client. Spend is never collected.
export async function audience(c) {
  const token = env('META_ACCESS_TOKEN');
  const accounts = (env('META_AD_ACCOUNT_IDS') || '').split(',').map(s => s.trim()).filter(Boolean);
  if (!token || !accounts.length) throw new Error('Meta ad account not connected');
  const g = (path, params) => getJson(`https://graph.facebook.com/v21.0/${path}?${new URLSearchParams(params)}`, { headers: { Authorization: `Bearer ${token}` } });
  const campaigns = [];
  for (const id of accounts) {
    const acct = id.startsWith('act_') ? id : `act_${id}`;
    const r = await g(`${acct}/campaigns`, { fields: 'name,start_time', limit: '200' });
    campaigns.push(...(r.data || []).filter(k => c.meta.campaignAliases.some(a => aliasRegex([a]).test(k.name || ''))));
  }
  const specs = { ageGender: ['age', 'gender'], regions: ['region'], placements: ['publisher_platform', 'platform_position'], devices: ['device_platform'] };
  const groups = Object.fromEntries(Object.keys(specs).map(k => [k, new Map()]));
  const totals = { impressions: 0, clicks: 0, landingPageViews: 0, videoViews: 0 };
  for (const camp of campaigns) {
    for (const [name, keys] of Object.entries(specs)) {
      let rows = [];
      try { rows = (await g(`${camp.id}/insights`, { fields: 'impressions,clicks,actions', date_preset: 'maximum', breakdowns: keys.join(','), limit: '200' })).data || []; } catch { /* skip one breakdown */ }
      for (const row of rows) {
        const label = keys.map(k => row[k] || 'Unknown').join(' · ');
        const act = Object.fromEntries((row.actions || []).map(a => [a.action_type, Number(a.value) || 0]));
        const cur = groups[name].get(label) || { label, impressions: 0, clicks: 0, landingPageViews: 0, videoViews: 0 };
        cur.impressions += Number(row.impressions) || 0;
        cur.clicks += act.link_click || 0;
        cur.landingPageViews += act.landing_page_view || 0;
        cur.videoViews += act.video_view || 0;
        groups[name].set(label, cur);
        if (name === 'devices') Object.keys(totals).forEach(k => { totals[k] += { impressions: Number(row.impressions) || 0, clicks: act.link_click || 0, landingPageViews: act.landing_page_view || 0, videoViews: act.video_view || 0 }[k]; });
      }
    }
  }
  const rank = m => [...m.values()].sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions);
  return { campaignCount: campaigns.length, totals, ...Object.fromEntries(Object.entries(groups).map(([k, m]) => [k, rank(m)])) };
}

// Paid delivery on Facebook and Instagram, one row per promoted post per platform. Spend is never collected.
export async function ads(c) {
  const token = env('META_ACCESS_TOKEN');
  const accounts = env('META_AD_ACCOUNT_IDS').split(',').map(s => s.trim()).filter(Boolean);
  if (!token || !accounts.length) throw new Error('Meta ad account not connected');
  const g = (path, params) => getJson(`https://graph.facebook.com/v21.0/${path}?${new URLSearchParams(params)}`, { headers: { Authorization: `Bearer ${token}` } });
  const rows = new Map();
  for (const id of accounts) {
    const acct = id.startsWith('act_') ? id : `act_${id}`;
    const list = await g(`${acct}/campaigns`, { fields: 'name,start_time', limit: '200' });
    const campaigns = (list.data || []).filter(k => c.meta.campaignAliases.some(a => aliasRegex([a]).test(k.name || '')));
    for (const camp of campaigns) {
      const creative = new Map();
      try {
        const r = await g(`${camp.id}/ads`, { fields: 'id,name,created_time,creative{effective_object_story_id,thumbnail_url,body,title,object_type,instagram_permalink_url}', limit: '200' });
        (r.data || []).forEach(a => creative.set(a.id, a));
      } catch { /* figures still count without the artwork */ }
      const ins = await g(`${camp.id}/insights`, { level: 'ad', fields: 'ad_id,ad_name,impressions,reach,actions', breakdowns: 'publisher_platform', date_preset: 'maximum', limit: '500' });
      for (const row of ins.data || []) {
        const ad = creative.get(row.ad_id);
        const cr = ad?.creative || {};
        const platform = row.publisher_platform === 'instagram' ? 'Instagram' : 'Facebook';
        const key = `${cr.effective_object_story_id || row.ad_id}-${platform}`;
        const act = Object.fromEntries((row.actions || []).map(a => [a.action_type, Number(a.value) || 0]));
        const story = (cr.effective_object_story_id || '').split('_');
        const cur = rows.get(key) || {
          id: `ad-${key}`, platform, paid: true, match: { how: 'paid' },
          url: platform === 'Instagram' && cr.instagram_permalink_url ? cr.instagram_permalink_url : story.length === 2 ? `https://www.facebook.com/${story[0]}/posts/${story[1]}` : null,
          date: sydneyDateOf(ad?.created_time || camp.start_time), text: cr.body || cr.title || row.ad_name || camp.name, thumbnail: cr.thumbnail_url || null,
          isVideo: false, views: 0, videoViews: 0, reach: 0, engagements: 0, clicks: 0, likes: 0, replies: 0, reposts: 0, saves: 0,
        };
        cur.views += Number(row.impressions) || 0;
        cur.reach += Number(row.reach) || 0;
        cur.videoViews += act.video_view || 0;
        cur.engagements += act.post_engagement || 0;
        cur.clicks += act.link_click || 0;
        cur.likes += act.post_reaction || 0;
        cur.replies += act.comment || 0;
        cur.reposts += act.post || 0;
        cur.saves += act['onsite_conversion.post_save'] || 0;
        cur.isVideo = cur.isVideo || cur.videoViews > 0 || /video/i.test(cr.object_type || '');
        rows.set(key, cur);
      }
    }
  }
  return [...rows.values()].map(r => ({ ...r, videoViews: r.isVideo ? r.videoViews : null }));
}
