import { Page, Panel, Figures, Stat, Lede, Empty, Updated } from '../components/ui.jsx';
import { fmtCompact } from '../lib/format.js';

const STATES = { 'New South Wales': 'NSW', Victoria: 'Victoria', Queensland: 'Queensland', 'Western Australia': 'WA', 'South Australia': 'SA', Tasmania: 'Tasmania', 'Australian Capital Territory': 'ACT', 'Northern Territory': 'NT' };
const state = s => STATES[s] || s;
const nice = s => s.replace(/\bmale\b/i, 'men').replace(/\bfemale\b/i, 'women').replace(/_/g, ' ').replace(/ · unknown/i, '').replace(/^(\S+) · (men|women)$/, (_, a, g) => `${g[0].toUpperCase()}${g.slice(1)} ${a}`).replace(/^[a-z]/, m => m.toUpperCase());

function Bars({ rows, value, unit }) {
  const top = rows.filter(r => value(r) > 0).slice(0, 6);
  const max = Math.max(...top.map(value), 1);
  if (!top.length) return <Empty title="Not enough data yet" />;
  return (
    <table className="w-full text-[14.5px]">
      <tbody>
        {top.map(r => (
          <tr key={r.label} className="border-b border-line last:border-0">
            <td className="py-2.5 pr-3 whitespace-nowrap">{STATES[r.label] ? r.label : nice(r.label)}</td>
            <td className="py-2.5 w-full"><div className="h-2 bg-ink" style={{ width: `${(value(r) / max) * 100}%` }} /></td>
            <td className="py-2.5 pl-3 text-right num font-bold whitespace-nowrap">{fmtCompact(value(r))} <span className="font-normal text-muted">{unit}</span></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function Audience({ r, d }) {
  const a = r.audience; const t = r.traffic;
  const clicks = x => x.clicks;
  const useClicks = a && a.ageGender.some(x => clicks(x) > 0);
  const val = useClicks ? clicks : x => x.impressions;
  const unit = useClicks ? 'clicks' : 'views';
  const lead = a?.ageGender?.[0]; const region = a?.regions?.[0]; const place = a?.placements?.[0];
  const has = (a && a.campaignCount > 0) || (t && (t.cities?.length || t.devices?.length));
  const auto = lead && region ? `The ${r.client.name} story is landing hardest with ${nice(lead.label).toLowerCase()} in ${state(region.label)}. Each new article and video goes back to the people who clicked on the last one.` : null;
  return (
    <Page>
      <Lede>{d.text.audience || auto || `Once people start clicking on our ${r.client.name} coverage, we will show who they are and where they live. It takes a few days of activity to fill in.`}</Lede>
      {!has ? null : (
        <>
          {a && a.campaignCount > 0 && (
            <Figures>
              <Stat label="Strongest group" value={lead ? nice(lead.label) : '–'} note="By clicks through to our coverage" />
              <Stat label="Strongest state" value={region ? state(region.label) : '–'} />
              <Stat label="Best placement" value={place ? nice(place.label.split(' · ').pop()) : '–'} />
              <Stat label="Clicks through" value={fmtCompact(a.totals.clicks)} note={`${fmtCompact(a.totals.landingPageViews)} reached the article`} />
            </Figures>
          )}
          <div className="grid lg:grid-cols-2 gap-10">
            {a && a.campaignCount > 0 && <Panel title="Who is responding" sub="Age and gender, from promoted posts on Facebook and Instagram"><Bars rows={a.ageGender} value={val} unit={unit} /></Panel>}
            {a && a.campaignCount > 0 && <Panel title="Where they are" sub="By state"><Bars rows={a.regions.map(x => ({ ...x, label: state(x.label) }))} value={val} unit={unit} /></Panel>}
            {t?.cities?.length > 0 && <Panel title="Article readers by city" sub="Website visits to the dedicated articles"><Bars rows={t.cities} value={x => x.sessions} unit="visits" /></Panel>}
            {t?.devices?.length > 0 && <Panel title="How they read" sub="Device used on equitiesclub.com"><Bars rows={t.devices} value={x => x.sessions} unit="visits" /></Panel>}
          </div>
        </>
      )}
      <Updated sources={r.sources} names={['audience', 'traffic']} />
    </Page>
  );
}
