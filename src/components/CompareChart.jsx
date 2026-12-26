import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine } from 'recharts';
import { fmtPct, fmtDay, fmtDate } from '../lib/format.js';
import { Panel } from './ui.jsx';

// The company is the ink line. The two index colours were checked for colour-blind separation.
const COLOURS = { own: 'var(--ink)', b0: '#C27A0E', b1: '#1F6FB5' };
const GRID = '#E9ECEA';
const AXIS = { fontSize: 12, fill: '#55615C', fontFamily: '"Familjen Grotesk Variable", Arial, sans-serif' };
const HEIGHT = 280; const TOP = 12; const BOTTOM = 30;

function Tip({ active, payload, series }) {
  const p = active && payload?.[0]?.payload;
  if (!p) return null;
  return (
    <div className="border border-ink bg-white px-3.5 py-3 text-[13px]">
      <div className="font-semibold text-ink mb-1.5">{fmtDate(p.date)}</div>
      {series.map(s => (
        <div key={s.key} className="flex items-center justify-between gap-6 text-muted">
          <span className="inline-flex items-center gap-2"><span className="w-3 h-[3px]" style={{ background: COLOURS[s.key] }} />{s.label}</span>
          <span className="num font-semibold text-ink">{fmtPct(p[s.key])}</span>
        </div>
      ))}
    </div>
  );
}

export default function CompareChart({ r, d }) {
  const { rows, series, sinceLaunch, baseDate } = d.compare;
  if (series.length < 2 || rows.length < 2) return null;
  const c = r.client;
  const vals = rows.flatMap(x => series.map(s => x[s.key])).filter(v => v != null);
  const lo = Math.min(0, ...vals); const hi = Math.max(0, ...vals);
  const step = [1, 2, 5, 10, 20, 25, 50, 100].find(s => (hi - lo) / s <= 6) || 200;
  const yMin = Math.floor(lo / step) * step; const yMax = Math.ceil(hi / step) * step;
  const ticks = Array.from({ length: Math.round((yMax - yMin) / step) + 1 }, (_, i) => yMin + i * step);

  // End labels sit beside each line. Where two finish close together they are nudged apart.
  const perPx = (yMax - yMin) / (HEIGHT - TOP - BOTTOM);
  const ends = series.filter(s => s.change !== null).map(s => ({ ...s, at: s.change })).sort((a, b) => b.at - a.at);
  for (let i = 1; i < ends.length; i++) if (ends[i - 1].at - ends[i].at < 15 * perPx) ends[i].at = ends[i - 1].at - 15 * perPx;
  const nudge = Object.fromEntries(ends.map(e => [e.key, (e.change - e.at) / perPx]));
  const lastIndex = key => { for (let i = rows.length - 1; i >= 0; i--) if (rows[i][key] != null) return i; return -1; };
  const EndLabel = s => ({ x, y, index }) => (index !== lastIndex(s.key) || y == null ? null : (
    <text x={x + 8} y={y + (nudge[s.key] || 0) + 4} fontSize={12.5} fontWeight={700} fill="#041B15" fontFamily={AXIS.fontFamily}>{fmtPct(s.change)}</text>
  ));
  const tick = Math.max(1, Math.round(rows.length / 9));
  const title = sinceLaunch ? `${c.ticker} against the gold sector and the market since launch` : `${c.ticker} against the gold sector and the market`;
  const sub = sinceLaunch
    ? `Only our team sees this chart. Percentage change, with ${c.ticker} measured from our entry price and each index from its close on ${fmtDate(baseDate)}.`
    : `Only our team sees this chart. Percentage change since ${fmtDate(baseDate)}.`;

  return (
    <Panel title={title} sub={sub}>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1.5 mb-3 text-[13.5px] text-muted">
        {series.map(s => <span key={s.key} className="inline-flex items-center gap-2"><span className="w-4 h-[3px]" style={{ background: COLOURS[s.key] }} />{s.label}</span>)}
      </div>
      <div style={{ height: HEIGHT }}>
        <ResponsiveContainer>
          <LineChart data={rows} margin={{ top: TOP, right: 64, bottom: 0, left: 0 }}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="date" height={BOTTOM} tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} tickFormatter={fmtDay} interval={tick} />
            <YAxis width={48} tick={AXIS} tickLine={false} axisLine={false} domain={[yMin, yMax]} ticks={ticks} tickFormatter={v => `${v > 0 ? '+' : ''}${v}%`} />
            <ReferenceLine y={0} stroke="#88928D" />
            <Tooltip content={<Tip series={series} />} cursor={{ stroke: '#88928D', strokeWidth: 1 }} />
            {[...series].reverse().map(s => (
              <Line key={s.key} type="linear" dataKey={s.key} stroke={COLOURS[s.key]} strokeWidth={s.key === 'own' ? 2.5 : 2} dot={false} connectNulls
                activeDot={{ r: 4, fill: COLOURS[s.key], stroke: '#fff', strokeWidth: 2 }} label={EndLabel(s)} isAnimationActive={false} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}
