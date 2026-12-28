import { useState } from 'react';
import { fmtStamp, fmtDate, fmtInt, fmtCompact } from '../lib/format.js';

// A ruled section. No boxes: the heavy top rule and the heading do the separating.
export function Panel({ title, sub, right, children, className = '' }) {
  return (
    <section className={`border-t-2 border-ink pt-4 ${className}`}>
      {(title || right) && (
        <div className="flex items-baseline justify-between gap-4 mb-4">
          <div className="min-w-0">
            {title && <h2 className="text-[17px] font-bold text-ink leading-snug">{title}</h2>}
            {sub && <p className="text-[13.5px] text-muted mt-0.5">{sub}</p>}
          </div>
          {right && <div className="flex-shrink-0">{right}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

// Headline figures sit in one ruled strip, the way a results summary is set.
export function Figures({ children }) {
  return <div className="grid grid-cols-2 lg:grid-cols-4 border-y border-line divide-line max-lg:[&>*:nth-child(odd)]:border-r max-lg:[&>*:nth-child(n+3)]:border-t lg:divide-x [&>*]:border-line">{children}</div>;
}

export function Stat({ label, value, note }) {
  return (
    <div className="px-4 lg:px-5 py-4 first:pl-0 lg:[&:not(:first-child)]:pl-5 max-lg:odd:pl-0">
      <div className="text-[13px] text-muted">{label}</div>
      <div className="fig text-[38px] sm:text-[44px] text-ink mt-2">{value}</div>
      {note && <div className="text-[12.5px] text-faint mt-2 leading-snug">{note}</div>}
    </div>
  );
}

export function Row({ label, value, note, tone }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5 border-b border-line last:border-0">
      <span className="text-[14px] text-muted">{label}{note && <span className="text-faint"> · {note}</span>}</span>
      <span className={`num text-[15px] font-semibold text-right ${tone === 'up' ? 'text-positive' : tone === 'down' ? 'text-negative' : 'text-ink'}`}>{value}</span>
    </div>
  );
}

export function Lede({ children }) {
  if (!children) return null;
  return <p className="text-[21px] sm:text-[25px] leading-[1.35] font-medium text-ink max-w-[58ch]" style={{ fontStretch: '92%' }}>{children}</p>;
}

export function Empty({ title, children }) {
  return <p className="text-[14px] text-muted py-2 max-w-[60ch]"><span className="font-semibold text-ink">{title}{children ? '. ' : ''}</span>{children}</p>;
}

const LABELS = { ads: 'Promoted posts', xads: 'Promoted X posts', wpviews: 'Website views', linkedin: 'LinkedIn', sheetrows: 'Sheet rows', stock: 'Price and volume', benchmarks: 'Index comparison', announcements: 'ASX announcements', articles: 'Articles', videos: 'YouTube', sheet: 'Newsletter reads', traffic: 'Website traffic', x: 'X', meta: 'Facebook and Instagram', audience: 'Audience', news: 'Sector news' };

// Says when each number was last refreshed. A source that failed today keeps its older stamp.
export function Updated({ sources, names }) {
  const parts = names.map(n => {
    const s = sources?.[n];
    if (!s) return null;
    if (s.status === 'not_connected' && !s.updatedAt) return null;
    if (!s.updatedAt) return `${LABELS[n]} unavailable`;
    return `${LABELS[n]} ${fmtStamp(s.updatedAt)}${s.status === 'error' ? ' (latest refresh failed, showing the last good figures)' : ''}`;
  }).filter(Boolean);
  if (!parts.length) return null;
  return <p className="text-[12px] text-faint border-t border-line pt-3">Last updated: {parts.join('; ')}.</p>;
}

export const Disclosure = ({ text }) => (text ? <p className="text-[12px] text-faint">{text}</p> : null);

export const Kind = ({ children }) => <span className="text-muted">{children}</span>;

export const Page = ({ children }) => <div className="px-5 sm:px-10 py-8 space-y-10 max-w-[1180px]">{children}</div>;

// A video plays where it sits. YouTube only loads once someone presses play.
export function Video({ v }) {
  const [playing, setPlaying] = useState(false);
  return (
    <div>
      <div className="aspect-video bg-ink overflow-hidden">
        {playing ? (
          <iframe className="w-full h-full" src={`https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&rel=0`} title={v.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
        ) : (
          <button onClick={() => setPlaying(true)} aria-label={`Play ${v.title}`} className="group relative block w-full h-full">
            {v.thumbnail && <img src={v.thumbnail} alt="" className="w-full h-full object-cover" />}
            <span className="pill no-print absolute left-3 bottom-3 bg-lime text-ink text-[13px] font-bold px-4 py-1.5 group-hover:bg-white">Play</span>
          </button>
        )}
      </div>
      <a href={v.url} target="_blank" rel="noreferrer" className="block text-[14.5px] font-semibold text-ink mt-2 leading-snug hover:underline">{v.title}</a>
      <div className="text-[13px] text-muted num">YouTube, {fmtDate(v.date)}, {fmtInt(v.views)} views</div>
    </div>
  );
}

// A video that ran as a social post, shown beside the YouTube ones so a video's reach is not judged on YouTube alone.
export function PostVideo({ p }) {
  const text = (p.text || '').replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim();
  return (
    <div>
      <a href={p.url || undefined} target="_blank" rel="noreferrer" className="block aspect-video bg-ink overflow-hidden">
        {p.thumbnail && <img src={p.thumbnail} alt="" className="w-full h-full object-cover" />}
      </a>
      <a href={p.url || undefined} target="_blank" rel="noreferrer" className="block text-[14.5px] font-semibold text-ink mt-2 leading-snug hover:underline">{text.length > 90 ? `${text.slice(0, 88).trim()}…` : text}</a>
      <div className="text-[13px] text-muted num">{p.platform}, {fmtDate(p.date)}, {fmtCompact(p.videoViews)} views</div>
    </div>
  );
}
