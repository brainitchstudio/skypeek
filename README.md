<div align="center">
  <img src="docs/sky-peek-banner.svg" alt="Sky Peek: forecasts, radar, and alerts beneath a calm sky" width="100%" />

  <p><strong>See the forecast. Explore the radar. Understand what is headed your way.</strong></p>
  <p>Sky Peek brings weather forecasts, live radar, and official alerts together for places across the United States.</p>

  <p>
    <a href="https://github.com/brainitchstudio/skypeek/actions/workflows/verify.yml"><img src="https://github.com/brainitchstudio/skypeek/actions/workflows/verify.yml/badge.svg" alt="Build and tests" /></a>
    &nbsp; Next.js 16 · React 19 · MapLibre GL · Node.js 22
  </p>
</div>

## A useful view of the weather

The main screens keep the everyday forecast simple: **Today**, **Hourly**, and **Look Ahead**. Look Ahead has a weekend planner and the 10 Day forecast. Open **Radar** when you want the detail behind it. Choose a place, step through real scan times, inspect a storm, and see active National Weather Service alerts on the map.

| Explore | What you can do |
| --- | --- |
| **Forecasts at a glance** | Check current conditions, the next hours, and a 10 day outlook for saved US places. |
| **Weekend planner** | Compare Saturday and Sunday, see explained three-hour forecast windows and a separate backup when available, and review current alerts and hourly coverage. Missing rain chances stay unknown. |
| **Photo, outdoor health and forecast changes** | Look Ahead shows provider-supplied golden hour, sunset, twilight, cloud, UV and modeled U.S. AQI forecasts, plus a browser-local comparison with an earlier displayed forecast. Each card can be hidden in Settings. Missing data stays unavailable. |
| **Radar with context** | Use NOAA national or station radar, or RainViewer. Play real frames, switch between a flat map and satellite imagery, and turn on storm, lightning, wind, temperature, and alert layers. |
| **A look ahead** | Continue NOAA national radar playback into clearly labeled HRRR model forecast frames for up to 18 hours. These are simulated weather, separate from observed radar. |
| **Storm SpotCheck** | Select a storm outline and a spot on the map to see a movement based arrival estimate, the spot forecast, and active warnings. You can also check a spot on its own. |
| **Official alerts and lightning awareness** | Read NWS warnings and advisories in the places they affect. Nearby lightning activity can trigger a prominent shelter notice. |
| **Places that matter to you** | Search cities, ZIP codes, and US street addresses; save favorites and choose a main location. |
| **A guided first visit** | Each browser starts by choosing a main location, previewing it on a map, and confirming it. A five-screen tour uses real desktop and mobile previews against the same weather scene shown at the beta entrance. Returning visitors see release notes when the app version advances. The tour and notes can be reopened from Settings. |
| **Weather in the scene** | Today uses an animated background matched to your active location’s current conditions and local time. Rain, snow, storms, fog, and clear skies each have their own look. |
| **How it works** | An in-app field guide traces the selected location’s live forecast, explains how source values are checked and chosen, and teaches the difference between observed radar, HRRR model frames, and live overlays. |

## Why Sky Peek is different

**The map tells you what you are looking at.** Radar frames show their time and source. Historical storm reports stay aligned with their selected frame when available, while live overlays are labeled as live. HRRR frames are marked as model forecasts. Missing data is shown as unavailable instead of filled with invented measurements.

**Forecast sources are used with care.** The National Weather Service provides the baseline. Sky Peek selects one eligible source for each forecast value, using coverage, freshness, and field meaning while showing source disagreement. Optional connected providers can add comparable forecasts. Caching and request budgets keep routine use measured. Official alerts have their own path, so a forecast source failure does not silently erase them.

**Accuracy can be checked over time.** Sky Peek keeps forecast and nearby observation records in your browser and offers an experiment dashboard at `/lab`. It reports coverage and error alongside request use. These records are descriptive; the app does not automatically change source selection.
For a repeatable file-based baseline, export raw records from `/lab` and run `npm run baseline -- path/to/export.jsonl`. The script reports exact-lead paired temperature errors, or explicitly says when no valid pairs exist. Data collected under the older `fusion-v1` policy remains separate from `selection-v1`.

> [!NOTE]
> Sky Peek is in beta and currently focuses on US locations. Storm movement and lightning proximity are estimates. For severe weather decisions, follow official [National Weather Service](https://www.weather.gov/) guidance.

## Run it locally

Use Node.js 22 and npm:

```bash
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Run `npm test` for the test suite and `npm run build` to check a production build. With no beta variables configured, local development opens without the access gate.

## Event release

For a folder upload on Node capable shared hosting, run `npm run package:shared` on a machine matching the host's OS and CPU architecture and follow [the upload installer guide](docs/shared-hosting-install.md). The package opens a one time browser setup at `/install` after the host starts its Node app. A plain PHP or static hosting folder cannot run this Next.js app.

Visitors can open `/` or `/app` without a code. The owner can edit information page text at `/beta-admin/homepage` without a new build. This event release adds per-process limits to public server routes and shares recent storm-feed work across visitors. The planned MySQL owner backend, passkey access, and opt-in usage logging remain on the separate `codex/public-link-release` branch for a later rollout.

This public repository contains the source. Deploy it as a **Node.js Web App** with HTTPS and the existing private runtime settings. A static site upload cannot run its weather APIs.

| Server only variable | Purpose |
| --- | --- |
| `BETA_ACCESS_CODE_HASHES` / `BETA_ACCESS_CODE` | Existing installation settings; leave them in place for now. Visitor routes no longer check them. |
| `BETA_SESSION_SECRET` | Keeps the existing installation and owner sessions configured. |
| `BETA_ADMIN_CODE` | Opens the existing owner page at `/beta-admin`. |

Keep real values in the host dashboard, never in GitHub. Generated visitor codes are no longer needed. This event release has no usage dashboard or MySQL dependency.

See the [deployment guide](docs/hostinger-deployment.md) for GitHub and Hostinger setup, and the [beta gate notes](docs/beta-code-gate-plan.md) for access behavior and limitations.

### Publishing an update

Advance the version in `package.json` and `package-lock.json` with `npm version <next-version> --no-git-tag-version`, then add that version's notes to `src/lib/releases.ts`. A returning visitor sees the notes for versions newer than the last version they opened. Tour completion uses a stable marker, and saved places and settings are written immediately with a recoverable previous copy of nonsecret preferences. They remain in that browser's local storage across deployments and beta code changes on the same domain. A new browser or cleared site data starts the location choice and tour again.

## Data and project notes

Sky Peek uses NWS and NOAA weather data, Open-Meteo for extended forecasts and place search, OpenStreetMap data through OpenFreeMap, and radar sources including NOAA and RainViewer. Optional OpenWeather, Tomorrow.io, WeatherAPI, and individual lightning products require suitable provider access. Full provider credits appear in **Settings → Data source** and map attribution remains on the radar.

Interface icons are from [Lucide](https://lucide.dev/); weather icons are [Meteocons](https://www.npmjs.com/package/@meteocons/svg-static). For source behavior, measurement limits, and radar implementation details, read the [technical notes](docs/technical-notes.md).

Activity-specific weekend preferences are deferred in the [feature backlog](docs/feature-backlog.md).
