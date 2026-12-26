import { useCallback, useEffect, useMemo, useState } from 'react';
import Login from './components/Login.jsx';
import { Sidebar, Header } from './components/Shell.jsx';
import { derive } from './lib/derive.js';
import Overview from './pages/Overview.jsx';
import Stock from './pages/Stock.jsx';
import Content from './pages/Content.jsx';
import Social from './pages/Social.jsx';
import Audience from './pages/Audience.jsx';
import Market from './pages/Market.jsx';
import Review from './pages/Review.jsx';

const VIEWS = { overview: Overview, stock: Stock, content: Content, social: Social, audience: Audience, market: Market, review: Review };

export default function App() {
  const [state, setState] = useState('loading'); // loading | login | ready | error
  const [report, setReport] = useState(null);
  const [page, setPage] = useState(() => (VIEWS[location.hash.slice(1)] ? location.hash.slice(1) : 'overview'));
  const [menu, setMenu] = useState(false);

  const load = useCallback(async () => {
    setState('loading');
    try {
      const res = await fetch('/api/report', { credentials: 'same-origin' });
      if (res.status === 401) return setState('login');
      if (!res.ok) throw new Error();
      setReport(await res.json()); setState('ready');
    } catch { setState('error'); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const go = id => { setPage(id); setMenu(false); history.replaceState(null, '', `#${id}`); document.querySelector('main')?.scrollTo(0, 0); };
  const d = useMemo(() => (report ? derive(report) : null), [report]);

  if (state === 'login') return <Login onDone={load} />;
  if (state === 'loading') return <div className="h-full flex items-center justify-center text-[14px] text-muted">Loading the report</div>;
  if (state === 'error') return (
    <div className="h-full flex flex-col items-center justify-center gap-3 px-6 text-center">
      <p className="text-[15px] text-ink font-semibold">The report did not load.</p>
      <button onClick={load} className="pill bg-ink text-white px-5 py-2 text-[14px] font-semibold">Try again</button>
    </div>
  );

  const View = page === 'review' && !report.team ? Overview : VIEWS[page];
  return (
    <div className="app-shell flex h-full overflow-hidden">
      {menu && <div className="fixed inset-0 bg-black/40 z-40 lg:hidden" onClick={() => setMenu(false)} />}
      <div className={`fixed inset-y-0 left-0 z-50 transition-transform duration-200 lg:static lg:translate-x-0 ${menu ? 'translate-x-0' : '-translate-x-full'}`}>
        <Sidebar active={page} onNavigate={go} team={report.client.team} staff={report.team} waiting={report.review?.length || 0} />
      </div>
      <main className="flex-1 min-w-0 overflow-y-auto">
        <Header active={page} onMenu={() => setMenu(true)} />
        <View r={report} d={d} go={go} onChange={setReport} />
        {report.client.disclosure && <p className="px-5 sm:px-10 pb-8 max-w-[1180px] text-[12px] text-faint">{report.client.disclosure}</p>}
      </main>
    </div>
  );
}
