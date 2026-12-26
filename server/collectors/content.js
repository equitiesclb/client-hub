import { getJson, getText, aliasRegex, stripTags, decodeEntities, canonicalUrl, sydneyDateOf, num } from '../util.js';

const SITE = 'https://equitiesclub.com';

function ytIds(html = '') {
  const ids = new Set();
  for (const m of html.matchAll(/(?:youtube(?:-nocookie)?\.com\/(?:embed\/|watch\?v=|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/g)) ids.add(m[1]);
  return [...ids];
}

function classify(c, title, body) {
  const strong = aliasRegex(c.strongAliases);
  const any = aliasRegex(c.aliases);
  if (strong.test(title) || any.test(title)) return 'dedicated';
  if (strong.test(body)) return 'shared';
  return null;
}

async function viaRest(c, since) {
  const posts = [];
  for (let page = 1; page <= 5; page++) {
    const url = `${SITE}/wp-json/wp/v2/posts?after=${since}T00:00:00&per_page=50&page=${page}&_embed=wp:featuredmedia&_fields=id,date_gmt,link,title,content,_links,_embedded`;
    let batch;
    try { batch = await getJson(url, { timeout: 30000 }); } catch (e) { if (page === 1) throw e; break; }
    if (!Array.isArray(batch) || !batch.length) break;
    posts.push(...batch.map(p => ({
      id: `wp-${p.id}`,
      url: p.link,
      publishedAt: `${p.date_gmt}Z`,
      title: decodeEntities(p.title?.rendered || ''),
      html: p.content?.rendered || '',
      image: p._embedded?.['wp:featuredmedia']?.[0]?.source_url || null,
    })));
    if (batch.length < 50) break;
  }
  return posts;
}

async function viaFeed() {
  const xml = await getText(`${SITE}/feed/`, { timeout: 30000 });
  return xml.split('<item>').slice(1).map(item => {
    const pick = tag => (item.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`)) || [])[1] || '';
    const link = decodeEntities(pick('link')).trim();
    return { id: `wp-${canonicalUrl(link)}`, url: link, publishedAt: new Date(decodeEntities(pick('pubDate'))).toISOString(), title: decodeEntities(pick('title')), html: decodeEntities(pick('content:encoded') || pick('description')), image: null };
  });
}

// Scan equitiesclub.com for anything published about this company.
// Company named in the headline counts as dedicated. Named only in the body (a weekly wrap) counts as shared.
export async function articles(c) {
  const since = new Date(new Date(c.launchDate).getTime() - 3 * 86400000).toISOString().slice(0, 10);
  let posts;
  try { posts = await viaRest(c, since); } catch { posts = (await viaFeed()).filter(p => p.publishedAt.slice(0, 10) >= since); }
  const matched = [];
  for (const p of posts) {
    const kind = classify(c, p.title, stripTags(p.html));
    if (!kind) continue;
    matched.push({
      id: p.id, url: p.url, key: canonicalUrl(p.url), title: p.title, image: p.image,
      date: sydneyDateOf(p.publishedAt), kind,
      isWrap: /weekly-wrap|\/wraps?\//i.test(p.url) || /weekly wrap/i.test(p.title),
      videoIds: ytIds(p.html),
    });
  }
  return matched.sort((a, b) => a.date.localeCompare(b.date));
}

// YouTube: videos embedded in matched articles plus anything on the EC channel naming the company.
export async function videos(c, ctx) {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) throw new Error('YOUTUBE_API_KEY not set');
  const channel = process.env.YOUTUBE_CHANNEL_ID || 'UCMeY33Ys0V-YKXQr2Rl494g';
  const ids = new Set((ctx.articles || []).filter(a => a.kind === 'dedicated').flatMap(a => a.videoIds || []));
  (ctx.previous?.videos || []).forEach(v => ids.add(v.id));
  const any = aliasRegex(c.aliases);
  for (const q of c.strongAliases.slice(0, 2)) {
    const s = await getJson(`https://www.googleapis.com/youtube/v3/search?part=snippet&channelId=${channel}&q=${encodeURIComponent(q)}&type=video&maxResults=25&order=date&publishedAfter=${c.chartFrom}T00:00:00Z&key=${key}`);
    (s.items || []).filter(v => any.test(decodeEntities(v.snippet?.title || ''))).forEach(v => ids.add(v.id.videoId));
  }
  if (!ids.size) return [];
  const stats = await getJson(`https://www.googleapis.com/youtube/v3/videos?part=statistics,snippet&id=${[...ids].slice(0, 50).join(',')}&key=${key}`);
  return (stats.items || [])
    .filter(v => v.snippet.channelId === channel)
    .map(v => ({
      id: v.id, title: v.snippet.title, url: `https://youtu.be/${v.id}`,
      date: sydneyDateOf(v.snippet.publishedAt),
      thumbnail: v.snippet.thumbnails?.maxres?.url || v.snippet.thumbnails?.high?.url || v.snippet.thumbnails?.medium?.url || null,
      views: num(v.statistics.viewCount), likes: num(v.statistics.likeCount), comments: num(v.statistics.commentCount),
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

// Substack reads and email sends, typed into a Google Sheet published as CSV.
// Columns: url, reads, sends (header row required, order does not matter).
export async function sheet(c) {
  const url = process.env.SHEET_CSV_URL || c.sheetCsvUrl;
  if (!url) throw new Error('No sheet connected yet');
  const csv = await getText(url);
  const rows = csv.trim().split(/\r?\n/).map(line => {
    const cells = []; let cur = ''; let q = false;
    for (const ch of line) { if (ch === '"') q = !q; else if (ch === ',' && !q) { cells.push(cur); cur = ''; } else cur += ch; }
    cells.push(cur); return cells.map(s => s.trim());
  });
  const head = rows.shift().map(h => h.toLowerCase());
  const col = name => head.findIndex(h => h.includes(name));
  const [iu, ir, is, id] = [col('url'), col('read'), col('sen'), col('updated')];
  if (iu < 0 || ir < 0) throw new Error('Sheet needs "url" and "reads" columns');
  const clean = v => num(String(v ?? '').replace(/[, ]/g, ''));
  return rows.filter(r => r[iu]).map(r => ({ key: canonicalUrl(r[iu]), reads: clean(r[ir]), sends: is >= 0 ? clean(r[is]) : null, updated: id >= 0 ? r[id] : null }));
}
