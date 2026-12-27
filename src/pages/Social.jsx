import { useState } from 'react';
import { Page, Panel, Figures, Stat, Lede, Empty, Updated } from '../components/ui.jsx';
import { engagement } from '../lib/derive.js';
import { fmtCompact, fmtInt, fmtDate } from '../lib/format.js';

const ORDER = ['X', 'Facebook', 'Instagram', 'LinkedIn', 'YouTube'];
const total = (rows, pick) => rows.reduce((t, r) => { const v = pick(r); return v === null || v === undefined ? t : (t || 0) + v; }, null);

export default function Social({ r, d }) {
  const [tab, setTab] = useState('All');
  const yt = r.videos.map(v => ({ id: `yt-${v.id}`, platform: 'YouTube', url: v.url, date: v.date, text: v.title, thumbnail: v.thumbnail, isVideo: true, views: null, videoViews: v.views, likes: v.likes, replies: v.comments, reposts: null, saves: null }));
  const all = [...d.social.posts, ...yt];
  const tabs = ['All', ...ORDER.filter(p => all.some(x => x.platform === p))];
  const rows = all.filter(p => tab === 'All' || p.platform === tab).sort((a, b) => (b.views ?? b.videoViews ?? 0) - (a.views ?? a.videoViews ?? 0));
  const th = 'py-2 pl-4 font-medium text-right';
  const td = 'py-3 pl-4 text-right num';
  return (
    <Page>
      <Lede>{d.text.social}</Lede>
      {tabs.length > 2 && (
        <div className="no-print flex flex-wrap gap-x-6 gap-y-2 text-[15px] border-b border-line">
          {tabs.map(t => <button key={t} onClick={() => setTab(t)} aria-pressed={tab === t} className={`pb-2 -mb-px border-b-[3px] ${tab === t ? 'border-ink font-bold text-ink' : 'border-transparent text-muted hover:text-ink'}`}>{t === 'All' ? 'All platforms' : t}</button>)}
        </div>
      )}
      <Figures>
        <Stat label="Views" value={fmtCompact(total(rows, p => p.views))} note="Times a post appeared on a screen" />
        <Stat label="Video views" value={fmtCompact(total(rows, p => p.videoViews))} note="Across X, Facebook, Instagram, LinkedIn and YouTube" />
        <Stat label="Engagements" value={fmtCompact(total(rows, engagement))} note="Likes, comments, shares, saves" />
        <Stat label="Posts" value={fmtInt(rows.length)} note={tab === 'All' ? null : `On ${tab}`} />
      </Figures>
      <Panel title="Every post" sub="Most seen first">
        {!rows.length ? <Empty title="None yet">Posts naming {r.client.name}, or linking to an article about it, are collected each morning.</Empty> : (
          <div className="overflow-x-auto">
            <table className="w-full text-[14.5px] min-w-[640px]">
              <thead>
                <tr className="text-left text-[13px] text-muted border-b border-ink">
                  <th className="py-2 font-medium" colSpan={2}>Post</th>
                  <th className={th}>Views</th><th className={th}>Video views</th><th className={th}>Likes</th><th className={th}>Shares</th><th className={th}>Comments</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(p => (
                  <tr key={p.id} className="border-b border-line last:border-0 align-top">
                    <td className="py-3 pr-3 w-[76px]">
                      <a href={p.url} target="_blank" rel="noreferrer" aria-label={`Open on ${p.platform}`} className="block w-[64px] h-[64px] bg-wash overflow-hidden">
                        {p.thumbnail && <img src={p.thumbnail} alt="" loading="lazy" className="w-full h-full object-cover" onError={e => { e.currentTarget.style.display = 'none'; }} />}
                      </a>
                    </td>
                    <td className="py-3">
                      <div className="text-[13px] text-muted"><span className="font-bold text-ink">{p.platform}</span>, {fmtDate(p.date)}{p.isVideo ? ', video' : ''}{p.shared ? ', weekly wrap' : ''}</div>
                      <a href={p.url} target="_blank" rel="noreferrer" className="block text-ink leading-snug mt-0.5 line-clamp-2 hover:underline max-w-[52ch]">{p.text || 'Open post'}</a>
                      {(p.reach || p.avgWatchSec) && <div className="text-[13px] text-muted num mt-1">{[p.reach && `Reached ${fmtCompact(p.reach)} people`, p.avgWatchSec && `watched for ${p.avgWatchSec} seconds on average`].filter(Boolean).join(', ')}</div>}
                    </td>
                    <td className={`${td} font-bold`}>{fmtCompact(p.views)}</td>
                    <td className={td}>{fmtCompact(p.videoViews)}</td>
                    <td className={td}>{fmtCompact(p.likes)}</td>
                    <td className={td}>{fmtCompact(p.reposts)}</td>
                    <td className={td}>{fmtCompact(p.replies)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      <Updated sources={r.sources} names={['x', 'meta', 'ads', 'videos']} />
    </Page>
  );
}
