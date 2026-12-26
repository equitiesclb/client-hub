import { useMemo } from 'react';
import { ResponsiveContainer, ComposedChart, BarChart, Line, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine, Cell } from 'recharts';
import { fmtCompact, fmtPrice, fmtDay, fmtDate } from '../lib/format.js';
import { Panel, Empty } from './ui.jsx';

// Green and blue plus a hollow ring, so the three kinds differ by shape as well as colour and stay clear of the client's own colour in the bars.
export const MARKS = {
  article: { color: '#1E7A2E', label: 'Article' },
  video: { color: '#1F6FB5', label: 'Video' },
  announcement: { color: '#041B15', label: 'Price-sensitive announcement', hollow: true },
};
export const MarkDot = ({ type }) => <span className="inline-block w-2.5 h-2.5 rounded-full flex-shrink-0" style={MARKS[type].hollow ? { border: `2px solid ${MARKS[type].color}`, background: '#fff' } : { background: MARKS[type].color }} />;
const GRID = '#E9ECEA';
const AXIS = { fontSize: 12, fill: '#55615C', fontFamily: '"Familjen Grotesk Variable", Arial, sans-serif' };

function Dot({ cx, cy, payload }) {
  if (!payload.marks?.length || cx == null) return null;
  // One dot per day. When a day has several kinds of activity the tooltip lists them all.
  const type = ['announcement', 'video', 'article'].find(t => payload.marks.some(m => m.type === t));
  if (MARKS[type].hollow) return <circle cx={cx} cy={cy} r={4.5} fill="#fff" stroke={MARKS[type].color} strokeWidth={2} />;
  return <circle cx={cx} cy={cy} r={5.5} fill={MARKS[type].color} stroke="#fff" strokeWidth={2} />;
}

function Tip({ active, payload }) {
  const p = active && payload?.[0]?.payload;
  if (!p) return null;
  return (
    <div className="border border-ink bg-white px-3.5 py-3 text-[13px] max-w-[280px]">
      <div className="font-semibold text-ink mb-1.5">{fmtDate(p.date)}</div>
      <div className="flex justify-between gap-6 text-muted"><span>Close</span><span className="num font-semibold text-ink">{fmtPrice(p.close)}</span></div>
      <div className="flex justify-between gap-6 text-muted"><span>Volume</span><span className="num font-semibold text-ink">{fmtCompact(p.volume)}</span></div>
      {p.marks?.map((m, i) => (
        <div key={i} className="flex gap-2 mt-2 pt-2 border-t border-line">
          <span className="mt-1"><MarkDot type={m.type} /></span>
          <span className="text-ink leading-snug"><span className="text-muted">{MARKS[m.type].label}: </span>{m.title}</span>
        </div>
      ))}
    </div>
  );
}

export default function MarketChart({ r, d }) {
  const c = r.client;
  const days = r.stock?.days || [];
  const data = useMemo(() => {
    const byDate = new Map();
    for (const m of d.markers) {
      // Weekend activity lands on the next session so nothing falls off the chart.
      const target = days.find(x => x.date >= m.date);
      if (target) byDate.set(target.date, [...(byDate.get(target.date) || []), m]);
    }
    return days.map(x => ({ ...x, marks: byDate.get(x.date) || null }));
  }, [days, d.markers]);

  const used = [...new Set(d.markers.map(m => m.type))];
  const launchOn = days.find(x => x.date >= c.launchDate)?.date;
  const tick = Math.max(1, Math.round(data.length / 9));
  // Price axis in clean half-cent (or wider) steps that always includes the entry price.
  const lo = Math.min(c.entryPrice, ...days.map(x => x.close));
  const hi = Math.max(c.entryPrice, ...days.map(x => x.close));
  const step = [0.001, 0.005, 0.01, 0.02, 0.05, 0.1, 0.25, 0.5, 1].find(s => (hi - lo) / s <= 5) || 2;
  const yMin = Math.max(0, Math.floor(lo / step - 0.5) * step);
  const yMax = Math.ceil(hi / step + 0.5) * step;
  const yTicks = Array.from({ length: Math.round((yMax - yMin) / step) + 1 }, (_, i) => Number((yMin + i * step).toFixed(4)));

  return (
    <Panel title={`${c.ticker} share price and volume`} sub={`Daily close and shares traded${d.markers.length ? ', with Equities Club coverage marked' : ''}. ${days.length ? `Prices to ${fmtDate(days[days.length - 1].date)}.` : ''}`}>
      {!data.length ? <Empty title="Price data is not available right now">The chart returns as soon as the market data feed responds.</Empty> : (
        <>
          <div className="text-[13px] font-semibold text-ink mb-1">Share price</div>
          <div className="h-[250px]">
            <ResponsiveContainer>
              <ComposedChart data={data} syncId="mkt" margin={{ top: 8, right: 64, bottom: 0, left: 0 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="date" hide />
                <YAxis width={48} tick={AXIS} tickLine={false} axisLine={false} tickFormatter={fmtPrice} domain={[yMin, yMax]} ticks={yTicks} />
                <Tooltip content={<Tip />} cursor={{ stroke: '#88928D', strokeWidth: 1 }} />
                <ReferenceLine y={c.entryPrice} stroke="#88928D" strokeDasharray="0" label={{ value: `Entry ${fmtPrice(c.entryPrice)}`, position: 'right', fontSize: 12, fill: '#55615C' }} />
                {launchOn && <ReferenceLine x={launchOn} stroke="var(--accent)" strokeWidth={2} label={{ value: 'Launch', position: 'insideTopLeft', fontSize: 12, fontWeight: 700, fill: '#041B15' }} />}
                <Line type="linear" dataKey="close" stroke="var(--ink)" strokeWidth={2} dot={<Dot />} activeDot={{ r: 4, fill: 'var(--ink)', stroke: '#fff', strokeWidth: 2 }} isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <div className="text-[13px] font-semibold text-ink mt-5 mb-1">Shares traded per day</div>
          <div className="h-[120px]">
            <ResponsiveContainer>
              <BarChart data={data} syncId="mkt" margin={{ top: 4, right: 64, bottom: 0, left: 0 }} barCategoryGap={2}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="date" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} tickFormatter={fmtDay} interval={tick} />
                <YAxis width={48} tick={AXIS} tickLine={false} axisLine={false} tickFormatter={fmtCompact} tickCount={3} />
                <Tooltip content={() => null} cursor={{ fill: '#F3F5F3' }} />
                
                <Bar dataKey="volume" maxBarSize={24} radius={[2, 2, 0, 0]} isAnimationActive={false}>
                  {data.map(x => <Cell key={x.date} fill={x.date >= c.launchDate ? 'var(--accent)' : '#C3CAC6'} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 mt-4 text-[13px] text-muted">
            {used.map(t => <span key={t} className="inline-flex items-center gap-1.5"><MarkDot type={t} />{MARKS[t].label}</span>)}
            {d.launched && <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 bg-accent" />Volume since launch</span>}
            {d.launched && <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5" style={{ background: '#C3CAC6' }} />Volume before launch</span>}
          </div>
        </>
      )}
    </Panel>
  );
}
