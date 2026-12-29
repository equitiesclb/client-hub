# Equities Club client hub

One codebase for every client reporting dashboard. Each client is a settings file in `clients/` and its own Vercel project with `CLIENT=<slug>`.

## How it works
- `api/cron.js` runs once a day (see `vercel.json`). It calls each collector in `server/collectors/`, keeps the last good copy of any source that fails, and stores the report in private Vercel Blob.
- `api/login.js` checks the username and password on the server and sets a signed, HttpOnly cookie. `api/report.js` only answers with that cookie. No reporting data is in the public JavaScript.
- The React app in `src/` draws the report. Summary sentences are built from the live numbers in `src/lib/derive.js`; a paragraph in the client's `commentary` settings replaces the automatic one.

## Sources
| Source | Collector | Needs |
|---|---|---|
| Price and volume | market.js `stock` | nothing |
| ASX announcements | market.js `announcements` | nothing |
| Sector news | market.js `news` | nothing |
| Articles (equitiesclub.com scan) | content.js `articles` | nothing |
| YouTube | content.js `videos` | `YOUTUBE_API_KEY` |
| Substack reads and sends | content.js `sheet` | `SHEET_CSV_URL` (Google Sheet published as CSV: url, reads, sends) |
| Website views and sources | ga4.js | `GA4_SERVICE_ACCOUNT_JSON`, `GA4_PROPERTY_ID` |
| X | social.js `x` | `TWITTER_BEARER_TOKEN` |
| Facebook and Instagram | social.js `meta` | `META_ACCESS_TOKEN` |
| Audience | social.js `audience` | `META_ACCESS_TOKEN`, `META_AD_ACCOUNT_IDS` |
| LinkedIn | `manualPosts` in the client settings | manual until API access is approved |

Also required: `CLIENT`, `DASHBOARD_PASSWORD`, `CRON_SECRET`, `BLOB_READ_WRITE_TOKEN`. Optional: `DASHBOARD_USERNAME`, `SESSION_SECRET`.

## Matching content to a client
An article is `dedicated` when the company is named in the headline and `shared` when it is only named in the body (a weekly wrap). A social post is included when it names the company or links to a matched article. A post that does neither but went out the same day as a dedicated article goes to a review list; add its id to `overrides.include` or `overrides.exclude` in the client settings.

## Counting rules
- A missing figure is `null` and shows as a dash. It is never counted as zero.
- Video plays only use a figure the platform reports as a play. Post views are never used in their place.
- Article reads = Substack reads from the sheet + website views from GA4.

## Local preview
```
npm install
node scripts/make-fixture.mjs
npx vite build
FIXTURE=fixtures/ctn-prelaunch.json node scripts/dev-server.mjs
```
`fixtures/ctn-sample.json` contains invented coverage for layout testing. Never deploy it.

## Not yet tested against live accounts
The X, Meta, YouTube, GA4 and sheet collectors were ported from the AI1 and FUN dashboards and have not run against the real keys yet. Test on a Vercel preview before launch.

## Added December 6 (second pass)

- `benchmarks` in the client settings lists Yahoo index symbols to hold the share price up against (CTN uses `^AXGD` and `^AORD`). The Stock page charts them as percentage change on one axis, for the team login only. The client login never receives the index data.
- Value traded is each day's volume at that day's close.
- Team sign-in: set `TEAM_PASSWORD` (and optionally `TEAM_USERNAME`, default `ec`) in Vercel. The team login adds a Check posts page where borderline posts are counted or left out. Ticks are stored in Blob at `client-hub/<slug>/overrides.json`. The client login never receives the review list.

## Branding (December 8)

Equities Club supplies the frame: ink green sidebar, lime panels, the arc mark from the EC logo, pill buttons. The client supplies the colour in the data through `brand.accent` (volume since launch, the launch line) and its logo in `logo`. Text is set in Libre Franklin. The EC website uses Lazare Grotesk, which is licensed. To use the real font, add the woff2 files to `public/fonts` and point `--font-sans` at them.

## Previewing another client

Set the `CLIENT` setting on a Vercel project to another slug in `clients/` (for example `ai1`) and redeploy. Each client keeps its own stored report, so switching back loses nothing.

The Meta key needs pages_read_user_content as well as ads_read, and lasts 60 days when made in the Graph API Explorer and extended.

Each client signs in with its ticker as the username. Its password is the DASHBOARD_PASSWORD_<TICKER> setting, for example DASHBOARD_PASSWORD_AI1.

Preview addresses follow the pattern <client>-ec.vercel.app (adisyn-ec, mrd-ec, fun-ec, ktk-ec, pow-ec, elk-ec, evg-ec, 10x-ec, catalina-ec).

Bubalus (bus-ec) and Black Horse (bhl-ec) were added on December 29, 2026.
