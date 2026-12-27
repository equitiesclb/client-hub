import { env } from '../util.js';
// Website views per article and where the readers came from.
export async function traffic(c, ctx) {
  const raw = env('GA4_SERVICE_ACCOUNT_JSON');
  if (!raw) throw new Error('GA4_SERVICE_ACCOUNT_JSON not set');
  const arts = ctx.articles || [];
  if (!arts.length) return { pages: [], sources: [], cities: [], devices: [] };
  const { BetaAnalyticsDataClient } = await import('@google-analytics/data');
  const cred = JSON.parse(raw);
  const client = new BetaAnalyticsDataClient({ credentials: { client_email: cred.client_email, private_key: cred.private_key }, projectId: cred.project_id });
  const property = `properties/${env('GA4_PROPERTY_ID') || '427377176'}`;
  const dateRanges = [{ startDate: c.chartFrom, endDate: 'today' }];
  const pathOf = a => `/${a.key.split('/').slice(1).join('/')}`;
  const filterFor = list => ({ orGroup: { expressions: list.map(a => ({ filter: { fieldName: 'pagePath', stringFilter: { matchType: 'BEGINS_WITH', value: pathOf(a) } } })) } });

  const [pagesRep] = await client.runReport({ property, dateRanges, dimensions: [{ name: 'pagePath' }], metrics: [{ name: 'screenPageViews' }], dimensionFilter: filterFor(arts), limit: 250 });
  const views = new Map();
  for (const row of pagesRep.rows || []) {
    const path = row.dimensionValues[0].value.replace(/\/+$/, '').toLowerCase();
    const art = arts.find(a => path === pathOf(a) || path.startsWith(`${pathOf(a)}/`) || path.startsWith(`${pathOf(a)}?`));
    if (art) views.set(art.key, (views.get(art.key) || 0) + Number(row.metricValues[0].value));
  }

  // Audience breakdowns only use dedicated articles, so a weekly wrap's readers are not credited to one company.
  const dedicated = arts.filter(a => a.kind === 'dedicated');
  const breakdown = async dim => {
    if (!dedicated.length) return [];
    const [rep] = await client.runReport({ property, dateRanges, dimensions: [{ name: dim }], metrics: [{ name: 'sessions' }], dimensionFilter: filterFor(dedicated), orderBys: [{ metric: { metricName: 'sessions' }, desc: true }], limit: 12 });
    return (rep.rows || []).map(r => ({ label: r.dimensionValues[0].value || 'Unknown', sessions: Number(r.metricValues[0].value) })).filter(r => r.label !== '(not set)');
  };
  const [sources, cities, devices] = await Promise.all([breakdown('sessionDefaultChannelGroup'), breakdown('city'), breakdown('deviceCategory')]);
  return { pages: [...views].map(([key, v]) => ({ key, views: v })), sources, cities, devices };
}
