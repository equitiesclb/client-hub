import { useState } from 'react';
import { Page, Panel, Row, Lede, Updated, Empty } from '../components/ui.jsx';
import MarketChart, { MARKS, MarkDot } from '../components/MarketChart.jsx';
import CompareChart from '../components/CompareChart.jsx';
import { fmtCompact, fmtPrice, fmtPct, fmtDate, fmtInt, fmtMoney, fmtTimes } from '../lib/format.js';

export default function Stock({ r, d }) {
  const c = r.client; const s = d.stock;
  const log = [...d.markers].reverse();
  const [open, setOpen] = useState(false);
  const shown = open ? log : log.slice(0, 5);
  return (
    <Page>
      <Lede>{d.text.stock}</Lede>
      <div className="grid lg:grid-cols-2 gap-10">
        <Panel title="Price">
          <Row label="Our entry" note={fmtDate(c.launchDate)} value={fmtPrice(s.entry)} />
          <Row label="Last close" note={s.last ? fmtDate(s.last.date) : null} value={fmtPrice(s.last?.close)} />
          <Row label="Change on entry" value={fmtPct(s.change)} tone={s.change === null ? null : s.change >= 0 ? 'up' : 'down'} />
          <Row label="High since launch" value={fmtPrice(s.high)} />
          <Row label="Low since launch" value={fmtPrice(s.low)} />
        </Panel>
        <Panel title="Volume">
          <Row label="Busiest day" note={s.peak ? fmtDate(s.peak.date) : null} value={fmtCompact(s.peak?.volume)} />
          <Row label="Daily average since launch" value={fmtCompact(s.avgSince)} />
          <Row label={`Daily average over the ${s.beforeSessions} sessions before`} value={fmtCompact(s.avgBefore)} />
          <Row label="Volume against the sessions before" value={fmtTimes(s.volumeTimes)} />
          <Row label="Total shares traded since launch" value={fmtCompact(s.totalVolume)} />
          <Row label="Value of shares traded since launch" value={fmtMoney(s.valueSince)} />
          <Row label="Value traded on an average day" value={fmtMoney(s.valueAvg)} />
          <Row label="Trading days since launch" value={s.sessions ? fmtInt(s.sessions) : '–'} />
        </Panel>
      </div>
      <MarketChart r={r} d={d} />
      {r.team && <CompareChart r={r} d={d} />}
      <Panel title="What happened when" sub="Our coverage and price-sensitive announcements, newest first">
        {!log.length ? <Empty title="Nothing marked yet">Our coverage and any price-sensitive announcements are logged here as they happen.</Empty> : (
          <table className="w-full text-[14.5px]">
            <tbody>
              {shown.map((m, i) => (
                <tr key={i} className="border-b border-line last:border-0 align-baseline">
                  <td className="py-2.5 pr-4 text-muted num whitespace-nowrap w-[1%]">{fmtDate(m.date)}</td>
                  <td className="py-2.5 pr-4 whitespace-nowrap w-[1%]"><span className="inline-flex items-center gap-2 text-muted"><MarkDot type={m.type} />{m.type === 'article' && m.shared ? 'Weekly wrap' : MARKS[m.type].label}</span></td>
                  <td className="py-2.5">{m.url ? <a href={m.url} target="_blank" rel="noreferrer" className="font-semibold text-ink hover:underline">{m.title}</a> : <span className="font-semibold">{m.title}</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {log.length > 5 && <button onClick={() => setOpen(!open)} className="no-print mt-4 text-[14.5px] font-bold text-ink underline underline-offset-4">{open ? 'Show fewer' : `Show all ${log.length}`}</button>}
      </Panel>
      <Updated sources={r.sources} names={r.team ? ['stock', 'benchmarks', 'announcements'] : ['stock', 'announcements']} />
    </Page>
  );
}
