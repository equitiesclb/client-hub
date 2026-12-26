import { Page, Panel, Lede, Empty, Updated } from '../components/ui.jsx';
import { fmtDate } from '../lib/format.js';

export default function Market({ r, d }) {
  const c = r.client;
  const row = 'border-b border-line last:border-0 align-baseline';
  return (
    <Page>
      <Lede>{d.text.market}</Lede>
      <div className="grid lg:grid-cols-2 gap-10">
        <Panel title={`${c.ticker} on the ASX`} sub="Latest company announcements">
          {!r.announcements.length ? <Empty title="No announcements to show" /> : (
            <table className="w-full text-[14.5px]"><tbody>
              {r.announcements.slice(0, 12).map(a => (
                <tr key={a.id} className={row}>
                  <td className="py-2.5 pr-4 text-muted num whitespace-nowrap w-[1%]">{fmtDate(a.date)}</td>
                  <td className="py-2.5"><a href={a.url} target="_blank" rel="noreferrer" className="font-semibold text-ink hover:underline">{a.title}</a>{a.priceSensitive && <span className="text-muted"> (price sensitive)</span>}</td>
                </tr>
              ))}
            </tbody></table>
          )}
        </Panel>
        <Panel title="Around the sector" sub={c.newsLabel}>
          {!r.news.length ? <Empty title="No sector headlines right now" /> : (
            <table className="w-full text-[14.5px]"><tbody>
              {r.news.map(n => (
                <tr key={n.url} className={row}>
                  <td className="py-2.5 pr-4 text-muted num whitespace-nowrap w-[1%]">{fmtDate(n.date)}</td>
                  <td className="py-2.5"><a href={n.url} target="_blank" rel="noreferrer" className="font-semibold text-ink hover:underline">{n.title}</a><span className="text-muted">, {n.source}</span></td>
                </tr>
              ))}
            </tbody></table>
          )}
        </Panel>
      </div>
      <Updated sources={r.sources} names={['announcements', 'news']} />
    </Page>
  );
}
