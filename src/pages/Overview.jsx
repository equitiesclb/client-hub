import { Page, Panel, Figures, Stat, Lede, Empty, Updated, Video, PostVideo } from '../components/ui.jsx';
import MarketChart from '../components/MarketChart.jsx';
import { fmtInt, fmtCompact, fmtPrice, fmtPct, fmtDate, plural, count, cap } from '../lib/format.js';

export default function Overview({ r, d, go }) {
  const c = r.client;
  const watched = [...r.videos.map(v => ({ ...v, yt: true, n: v.views || 0 })), ...d.social.posts.filter(p => p.isVideo && p.videoViews && p.thumbnail).map(p => ({ ...p, n: p.videoViews }))].sort((a, b) => b.n - a.n).slice(0, 4);
  const s = d.stock;
  const top = [...d.content.dedicated, ...d.content.shared].sort((a, b) => (b.reads || 0) - (a.reads || 0) || b.date.localeCompare(a.date)).slice(0, 5);
  return (
    <Page>
      <div className="relative overflow-hidden rounded-[28px] bg-lime px-6 sm:px-10 py-8 sm:py-10">
        <img src="/images/ec-mark-lime.svg" alt="" aria-hidden="true" className="pointer-events-none absolute -right-[12%] top-1/2 -translate-y-1/2 w-[70%] max-w-none" />
        <div className="relative grid lg:grid-cols-[minmax(0,1fr)_230px] gap-8 items-end">
          <Lede>{d.text.overview}</Lede>
          {s.last && (
            <div className="rounded-[20px] bg-ink text-white px-6 py-5">
              <div className="text-[13px] text-white/70">ASX: {c.ticker} last close</div>
              <div className="fig text-[58px] mt-1.5">{fmtPrice(s.last.close)}</div>
              <div className="text-[13px] text-white/70 mt-2">{fmtDate(s.last.date)}</div>
              {s.change !== null && s.change >= 0 && <div className="num text-[15px] font-bold mt-1 text-lime">{fmtPct(s.change)} on our {fmtPrice(s.entry)} entry</div>}
            </div>
          )}
        </div>
      </div>

      <Figures>
        <Stat label="Article reads" value={fmtInt(d.content.reads)} note="Newsletter and website" />
        <Stat label="Impressions" value={fmtCompact(d.social.views)} note="Across X, Facebook, Instagram and LinkedIn" />
        <Stat label="Video views" value={fmtCompact(d.social.videoPlays)} note="Across X, Facebook, Instagram, LinkedIn and YouTube" />
        <Stat label="Engagements" value={fmtCompact(d.social.engagements)} note="Likes, comments, shares, saves and clicks" />
      </Figures>

      {c.highlights?.length > 0 && (
        <div className="grid sm:grid-cols-2 gap-x-10 border-t-2 border-ink">
          {c.highlights.map(h => (
            <div key={h.title} className="py-4 border-b border-line">
              <div className="text-[17px] font-bold text-ink leading-snug">{h.title}</div>
              <p className="text-[14px] text-muted mt-1 leading-snug">{h.text}</p>
            </div>
          ))}
        </div>
      )}

      <MarketChart r={r} d={d} />

      <div className="grid lg:grid-cols-2 gap-10">
        <Panel title="Articles" sub={top.length ? `${cap(count(d.content.dedicated.length))} dedicated${d.content.shared.length ? `, plus ${plural(d.content.shared.length, 'weekly wrap mention')}` : ''}` : null}
          right={top.length > 0 && <button onClick={() => go('content')} className="no-print text-[14px] font-semibold text-ink underline">All articles</button>}>
          {!top.length ? <Empty title="None yet">The launch article lands here on {fmtDate(c.launchDate)}.</Empty> : (
            <table className="w-full text-[14.5px]">
              <tbody>
                {top.map(a => (
                  <tr key={a.id} className="border-b border-line last:border-0 align-top">
                    <td className="py-3 pr-4">
                      <a href={a.url} target="_blank" rel="noreferrer" className="font-semibold text-ink hover:underline">{a.title}</a>
                      <div className="text-[13px] text-muted mt-0.5">{fmtDate(a.date)}{a.kind === 'shared' ? ', weekly wrap' : ''}</div>
                    </td>
                    <td className="py-3 text-right num font-bold whitespace-nowrap">{fmtInt(a.reads)}<span className="block text-[12px] font-normal text-faint">reads</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>
        <Panel title="Most-watched videos" sub="Across X, Facebook, Instagram and YouTube">
          {!watched.length ? <Empty title="None yet">Interviews and explainers appear here the morning after they go up.</Empty> : (
            <div className="grid sm:grid-cols-2 gap-5">
              {watched.map(v => (v.yt ? <Video key={v.id} v={v} /> : <PostVideo key={v.id} p={v} />))}
            </div>
          )}
        </Panel>
      </div>
      <Updated sources={r.sources} names={['stock', 'articles', 'sheet', 'x', 'meta', 'videos']} />
    </Page>
  );
}
