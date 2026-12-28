import { useState } from 'react';

const c = globalThis.__EC_CLIENT__ || __CLIENT__;

export default function Login({ onDone }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const res = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password }) });
      if (res.ok) return onDone();
      setError(res.status === 401 ? 'Those details did not match. Check them and try again.' : 'Sign in is unavailable right now. Try again in a minute.');
    } catch { setError('No connection. Check your internet and try again.'); }
    setBusy(false);
  }

  const field = 'w-full rounded-[12px] border border-[#AEB6B1] bg-white px-4 py-3 text-[16px] text-ink';
  return (
    <div className="min-h-full grid lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] bg-white p-3 sm:p-4 gap-3 sm:gap-4">
      <div className="relative overflow-hidden rounded-[28px] bg-ink text-white px-8 sm:px-14 py-10 flex flex-col justify-between gap-16 min-h-[420px]">
        <img src="/images/ec-mark-deep.svg" alt="" aria-hidden="true" className="pointer-events-none absolute -right-[18%] top-1/2 -translate-y-1/2 w-[105%] max-w-none" />
        <img src="/images/equities-club-logo-light.svg" alt="Equities Club" className="relative h-6 self-start" />
        <div className="relative">
          <ClientMark dark />
          <h1 className="text-[44px] sm:text-[62px] leading-[1] font-bold mt-8">Your report<br />from <span className="text-lime">Equities Club</span></h1>
          <p className="text-[17px] text-white/75 mt-6 max-w-[38ch]">Our coverage of ASX: {c.ticker} and how the stock has traded since launch.</p>
        </div>
        <div className="relative text-[13px] text-white/55">Private. Prepared for the {c.name} board and management.</div>
      </div>
      <div className="flex items-center justify-center px-6 sm:px-14 py-12">
        <form onSubmit={submit} className="w-full max-w-[360px] space-y-4">
          <h2 className="text-[30px] font-bold text-ink leading-tight">Sign in</h2>
          <div className="pt-3">
            <label htmlFor="u" className="block text-[13.5px] font-semibold text-ink mb-1.5">Username</label>
            <input id="u" className={field} autoComplete="username" autoCapitalize="none" value={username} onChange={e => setUsername(e.target.value)} required />
          </div>
          <div>
            <label htmlFor="p" className="block text-[13.5px] font-semibold text-ink mb-1.5">Password</label>
            <input id="p" className={field} type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required />
          </div>
          {error && <p role="alert" className="text-[14px] text-negative">{error}</p>}
          <button disabled={busy} className="pill w-full bg-ink text-white py-3.5 text-[16px] font-bold disabled:opacity-60 hover:bg-black">{busy ? 'Signing in' : 'Sign in'}</button>
          <p className="text-[13px] text-muted pt-2">Ask your Equities Club contact if you have lost your login.</p>
        </form>
      </div>
    </div>
  );
}

// The client's own mark with its name beside it. Falls back to the name alone if the logo file is missing.
export function ClientMark({ small = false, dark = false }) {
  const [broken, setBroken] = useState(false);
  return (
    <div className="flex items-center gap-3">
      {c.logo && !broken && <img src={c.logo} alt="" onError={() => setBroken(true)} className={small ? 'h-10 w-10 object-contain' : 'h-14 w-14 object-contain'} />}
      <div>
        <div className={`font-bold leading-[1.05] ${dark ? 'text-white' : 'text-ink'} ${small ? 'text-[18px]' : 'text-[24px]'}`}>{c.name}</div>
        <div className={`mt-1 ${dark ? 'text-lime' : 'text-muted'} ${small ? 'text-[12.5px]' : 'text-[14px]'}`}>ASX: {c.ticker}</div>
      </div>
    </div>
  );
}
