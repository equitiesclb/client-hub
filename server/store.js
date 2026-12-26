// Report storage. Uses private Vercel Blob when a token is present, otherwise memory (local dev, first deploy).
const mem = new Map();
const path = slug => `client-hub/${slug}/report.json`;

export async function readReport(slug) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return mem.get(slug) || null;
  const { get } = await import('@vercel/blob');
  try {
    const r = await get(path(slug), { access: 'private', useCache: false });
    if (r?.statusCode !== 200) return null;
    return JSON.parse(await new Response(r.stream).text());
  } catch { return null; }
}

export async function writeReport(slug, report) {
  mem.set(slug, report);
  if (!process.env.BLOB_READ_WRITE_TOKEN) return;
  const { put } = await import('@vercel/blob');
  await put(path(slug), JSON.stringify(report), { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json' });
}

// Ticks from the Check posts page: which borderline posts count and which are left out.
const ticksPath = slug => `client-hub/${slug}/overrides.json`;
const memTicks = new Map();
const blank = () => ({ include: [], exclude: [] });

export async function readTicks(slug) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return memTicks.get(slug) || blank();
  const { get } = await import('@vercel/blob');
  try {
    const r = await get(ticksPath(slug), { access: 'private', useCache: false });
    if (r?.statusCode !== 200) return blank();
    return { ...blank(), ...JSON.parse(await new Response(r.stream).text()) };
  } catch { return blank(); }
}

export async function writeTicks(slug, ticks) {
  memTicks.set(slug, ticks);
  if (!process.env.BLOB_READ_WRITE_TOKEN) return;
  const { put } = await import('@vercel/blob');
  await put(ticksPath(slug), JSON.stringify(ticks), { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json' });
}
