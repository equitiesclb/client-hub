import { useState } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell } from 'recharts';
import { Page, Panel, Figures, Stat, Lede, Empty, Updated } from '../components/ui.jsx';
import { fmtInt, fmtCompact, fmtDate, fmtDay } from '../lib/format.js';

const KIND = { dedicated: { color: 'var(--ink)', label: 'Dedicated article' }, shared: { color: '#A9B2AD', label: 'Weekly wrap mention' } };
const AXIS = { fontSize: 12, fill: '#55615C', fontFamily: '"Libre Franklin Variable", Arial, sans-serif' };

function Tip({ active, payload }) {
  const p = active && payload?.[0]?.payload;
  if (!p) return null;
  return (
    <div className="border border-ink bg-white px-3.5 py-3 text-[13px] max-w-[260px]">
      <div className="font-semibold text-ink leading-snug">{p.title}</div>
      <div className="text-muted mt-1">{fmtDate(p.date)}, {KIND[p.kind].label.toLowerCase()}</div>
      <div className="num font-bold text-ink mt-1.5">{fmtInt(p.reads)} reads</div>
    </div>
  );
}

export default function Content({ r, d }) {
  const [sort, setSort] = useState('date');
  const all = [...d.content.dedicated, ...d.content.shared];
  const rows = [...all].sort((a, b) => (sort === 'reads' ? (b.reads || 0) - (a.reads || 0) : b.date.localeCompare(a.date)));
  const chart = [...all].filter(a => a.reads !== null).sort((a, b) => a.date.localeCompare(b.date));
  const src = r.traffic?.sources || [];
  const srcTotal = src.reduce((a, s) => a + s.sessions, 0);
  return (
    <Page>
      <Lede>{d.text.content}</Lede>
      <Figures>
        <Stat label="Article reads" value={fmtInt(d.content.reads)} note="Newsletter and website" />
        <Stat label="Dedicated articles" value={fmtInt(d.content.dedicated.length)} note={`About ${r.client.name} alone`} />
        <Stat label="Weekly wrap mentions" value={fmtInt(d.content.shared.length)} note="Covered alongside other companies" />
        <Stat label="Emails sent" value={fmtCompact(d.content.sends)} note={r.client.subscribers ? `To a list of ${fmtInt(r.client.subscribers)} investors` : 'To Equities Club subscribers'} />
      </Figures>

      {r.client.showcase?.length > 0 && (
        <Panel title="Launch creative" sub="Graphics we made to carry the story on social and in the newsletter">
          <div className="grid sm:grid-cols-2 gap-5">
            {r.client.showcase.map(g => (
              <figure key={g.src}>
                <a href={g.src} target="_blank" rel="noreferrer"><img src={g.src} alt={g.alt} loading="lazy" className="w-full border border-line" /></a>
                {g.caption && <figcaption className="text-[13px] text-muted mt-2">{g.caption}</figcaption>}
              </figure>
            ))}
          </div>
        </Panel>
      )}

      <div className="grid lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-10">
        <Panel title="Reads per article" sub="In order of publication">
          {!chart.length ? <Empty title="No read counts yet">Reads are added after each article has been out for a day.</Empty> : (
            <>
              <div className="h-[230px]">
                <ResponsiveContainer>
                  <BarChart data={chart} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                    <CartesianGrid stroke="#E9ECEA" vertical={false} />
                    <XAxis dataKey="id" tick={AXIS} tickLine={false} axisLine={{ stroke: '#041B15' }} tickFormatter={id => fmtDay(chart.find(a => a.id === id)?.date)} />
                    <YAxis width={44} tick={AXIS} tickLine={false} axisLine={false} tickFormatter={fmtCompact} />
                    <Tooltip content={<Tip />} cursor={{ fill: '#F3F5F3' }} />
                    <Bar dataKey="reads" maxBarSize={24} radius={[2, 2, 0, 0]} isAnimationActive={false}>{chart.map(a => <Cell key={a.id} fill={KIND[a.kind].color} />)}</Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap gap-x-5 gap-y-1 mt-3 text-[13px] text-muted">
                {Object.entries(KIND).filter(([k]) => chart.some(a => a.kind === k)).map(([k, v]) => <span key={k} className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5" style={{ background: v.color }} />{v.label}</span>)}
              </div>
            </>
          )}
        </Panel>
        <Panel title="How readers arrive" sub="Website visits to the dedicated articles">
          {!src.length ? <Empty title="No traffic data yet" /> : (
            <table className="w-full text-[14.5px]">
              <tbody>
                {src.slice(0, 6).map(s => (
                  <tr key={s.label} className="border-b border-line last:border-0">
                    <td className="py-2.5 pr-3 whitespace-nowrap">{s.label}</td>
                    <td className="py-2.5 w-full"><div className="h-2 bg-ink" style={{ width: `${(s.sessions / src[0].sessions) * 100}%` }} /></td>
                    <td className="py-2.5 pl-3 text-right num font-bold">{Math.round((s.sessions / srcTotal) * 100)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>
      </div>

      <Panel title="Every article" sub={d.content.shared.length ? 'A weekly wrap covers several companies, so its read count is for the whole wrap.' : null}
        right={all.length > 1 && (
          <div className="no-print text-[14px]">
            {[['date', 'Newest'], ['reads', 'Most read']].map(([k, l]) => <button key={k} onClick={() => setSort(k)} aria-pressed={sort === k} className={`ml-4 ${sort === k ? 'font-bold text-ink underline' : 'text-muted hover:text-ink'}`}>{l}</button>)}
          </div>
        )}>
        {!rows.length ? <Empty title="None yet">New articles are picked up from equitiesclub.com each morning.</Empty> : (
          <table className="w-full text-[14.5px]">
            <thead>
              <tr className="text-left text-[13px] text-muted border-b border-ink">
                <th className="py-2 pr-4 font-medium">Published</th><th className="py-2 pr-4 font-medium">Article</th>
                <th className="py-2 pr-4 font-medium text-right max-sm:hidden">Emailed to</th><th className="py-2 font-medium text-right">Reads</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(a => (
                <tr key={a.id} className="border-b border-line last:border-0 align-baseline">
                  <td className="py-3 pr-4 text-muted num whitespace-nowrap">{fmtDate(a.date)}</td>
                  <td className="py-3 pr-4"><a href={a.url} target="_blank" rel="noreferrer" className="font-semibold text-ink hover:underline">{a.title}</a>{a.kind === 'shared' && <span className="text-muted"> (weekly wrap)</span>}</td>
                  <td className="py-3 pr-4 text-right num max-sm:hidden">{fmtInt(a.sends)}</td>
                  <td className="py-3 text-right num font-bold">{fmtInt(a.reads)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
      <Updated sources={r.sources} names={['articles', 'sheet', 'traffic']} />
    </Page>
  );
}
