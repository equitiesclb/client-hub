import { useState } from 'react';
import { Page, Panel, Empty } from '../components/ui.jsx';
import { fmtDate } from '../lib/format.js';

// Team only. The client never sees this page or the posts on it.
export default function Review({ r, onChange }) {
  const [busy, setBusy] = useState(null);
  const [failed, setFailed] = useState(false);
  const act = async (id, action) => {
    setBusy(id); setFailed(false);
    try {
      const res = await fetch('/api/review', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, action }) });
      if (!res.ok) throw new Error();
      onChange(await res.json());
    } catch { setFailed(true); }
    setBusy(null);
  };
  const Btn = ({ id, action, solid, children }) => (
    <button disabled={busy === id} onClick={() => act(id, action)}
      className={`pill border border-ink px-4 py-1.5 text-[13.5px] font-semibold whitespace-nowrap disabled:opacity-40 ${solid ? 'bg-ink text-white' : 'text-ink hover:bg-ink hover:text-white'}`}>{children}</button>
  );
  const List = ({ rows, buttons }) => (
    <table className="w-full text-[14.5px]">
      <tbody>
        {rows.map(p => (
          <tr key={p.id} className="border-b border-line last:border-0 align-top">
            <td className="py-3 pr-4">
              <div className="text-[13px] text-muted"><span className="font-bold text-ink">{p.platform}</span>, {fmtDate(p.date)}</div>
              <a href={p.url} target="_blank" rel="noreferrer" className="block text-ink leading-snug mt-0.5 hover:underline max-w-[64ch]">{p.text || 'Open post'}</a>
            </td>
            <td className="py-3 w-[1%]"><div className="flex gap-2 justify-end">{buttons(p)}</div></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
  const waiting = r.review || []; const hidden = r.hidden || [];
  return (
    <Page>
      {failed && <p className="text-[14px] font-semibold text-negative">The change did not save. Try it again.</p>}
      <Panel title="Waiting on a call" sub={`These went out the same day as a ${r.client.name} article and never named the company. They stay off the dashboard until one of us counts them.`}>
        {!waiting.length ? <Empty title="All clear">Every post is either on the dashboard or left out.</Empty>
          : <List rows={waiting} buttons={p => <><Btn id={p.id} action="include" solid>Count it</Btn><Btn id={p.id} action="exclude">Leave it out</Btn></>} />}
      </Panel>
      <Panel title="On the dashboard" sub={`Every post the client can see. Take one off if it has nothing to do with ${r.client.name}.`}>
        {!r.social.length ? <Empty title="None yet" /> : <List rows={r.social} buttons={p => <Btn id={p.id} action="exclude">Take it off</Btn>} />}
      </Panel>
      {hidden.length > 0 && (
        <Panel title="Left out">
          <List rows={hidden} buttons={p => <Btn id={p.id} action="reset">Put it back</Btn>} />
        </Panel>
      )}
    </Page>
  );
}
