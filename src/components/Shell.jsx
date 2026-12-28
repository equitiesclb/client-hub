import { ClientMark } from './Login.jsx';

const c = globalThis.__EC_CLIENT__ || __CLIENT__;

export const PAGES = [
  { id: 'overview', label: 'Overview', sub: `What we have published on ${c.name} and what it reached` },
  { id: 'stock', label: 'Stock activity', sub: 'Share price and trading volume since launch' },
  { id: 'content', label: 'Content and reach', sub: 'Every article and how many people read it' },
  { id: 'social', label: 'Social media', sub: `Every post we have put out on ${c.name}` },
  { id: 'audience', label: 'Audience', sub: `Who is paying attention to ${c.name}` },
  { id: 'market', label: 'Market pulse', sub: 'ASX announcements and sector news' },
];
// Shown to the Equities Club team only.
const TEAM_PAGE = { id: 'review', label: 'Check posts', sub: 'Decide which borderline posts count. Only our team can open this page' };

export function Sidebar({ active, onNavigate, team, staff, waiting }) {
  return (
    <aside className="relative overflow-hidden w-[248px] h-full flex flex-col bg-ink text-white">
      <img src="/images/ec-mark-deep.svg" alt="" aria-hidden="true" className="pointer-events-none absolute -left-[55%] top-[30%] w-[230%] max-w-none" />
      <div className="relative px-6 pt-7 pb-7"><ClientMark small dark /></div>
      <nav className="relative flex-1 overflow-y-auto px-3" aria-label="Report sections">
        {[...PAGES, ...(staff ? [TEAM_PAGE] : [])].map(({ id, label }) => {
          const on = active === id;
          return (
            <button key={id} onClick={() => onNavigate(id)} aria-current={on ? 'page' : undefined}
              className={`pill w-full text-left px-4 py-2.5 mb-1 text-[15px] ${on ? 'bg-lime font-bold text-ink' : 'text-white/75 hover:text-white hover:bg-white/10'}`}>
              {label}{id === 'review' && waiting > 0 ? ` (${waiting})` : ''}
            </button>
          );
        })}
      </nav>
      {team?.length > 0 && (
        <div className="relative px-6 py-6 text-[13px]">
          <div className="font-bold text-lime mb-3">Your Equities Club team</div>
          {team.map(p => (
            <div key={p.email} className="mb-3">
              <div className="font-semibold text-white">{p.name}</div>
              <a className="block text-white/70 hover:underline break-all" href={`mailto:${p.email}`}>{p.email}</a>
              <a className="block text-white/70 hover:underline num" href={`tel:${p.phone.replace(/\s/g, '')}`}>{p.phone}</a>
            </div>
          ))}
          <a href={`https://wa.me/${team[0].phone.replace(/\D/g, '')}?text=${encodeURIComponent(`Hi ${team[0].name.split(' ')[0]}, I'm looking at the ${c.ticker} dashboard`)}`} target="_blank" rel="noreferrer"
            className="pill no-print block text-center bg-lime text-ink font-bold text-[14px] px-4 py-2.5 mt-5 hover:bg-white">Message us</a>
          <button onClick={async () => { await fetch('/api/login', { method: 'DELETE' }); location.reload(); }} className="no-print block text-white/70 hover:text-white underline mt-4">Sign out</button>
          <img src="/images/equities-club-logo-light.svg" alt="Equities Club" className="h-5 mt-6" />
        </div>
      )}
    </aside>
  );
}

export function Header({ active, onMenu }) {
  const page = [...PAGES, TEAM_PAGE].find(p => p.id === active) || PAGES[0];
  return (
    <header className="flex items-end justify-between gap-4 px-5 sm:px-10 pt-7 pb-5 max-w-[1180px]">
      <div className="min-w-0">
        <button onClick={onMenu} className="pill no-print lg:hidden bg-ink text-white text-[14px] font-bold px-4 py-1.5 mb-4">Menu</button>
        <h1 className="text-[36px] sm:text-[46px] font-bold text-ink leading-none">{page.label}</h1>
        <p className="text-[15px] text-muted mt-2">{page.sub}</p>
      </div>
      <button onClick={() => window.print()} className="pill no-print hidden sm:block flex-shrink-0 bg-ink px-5 py-2.5 text-[14px] font-semibold text-white hover:bg-black">Save as PDF</button>
    </header>
  );
}
