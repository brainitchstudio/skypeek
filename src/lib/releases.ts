import { version as APP_VERSION } from '../../package.json';

export { APP_VERSION };

export type Release = { version: string; title: string; changes: string[] };

// Add an entry when package.json's version moves forward. Versions skipped by a
// visitor are shown together the next time they open the app.
export const RELEASES: Release[] = [
  {
    version: '1.8.1',
    title: 'Explore SkyPeek',
    changes: [
      'Find SkyPeek News, a tour of the forecast tools and the weather guide together in Explore SkyPeek. On phones, open More or the compact menu.',
    ],
  },
  {
    version: '1.8.0',
    title: 'More forecast details at a glance',
    changes: [
      'See hourly snow chances when available, compare the next ten days, and find a three-hour window for weekend plans.',
      'On taller phones, tap More for Look Ahead, saved places and Settings. Alerts opens directly from the bottom bar.',
      'Open a warning on Radar and use Back to return to its details.',
      'Sky Peek now keeps a backup of setup progress to help prevent repeated welcome tours.',
    ],
  },
  {
    version: '1.7.2',
    title: 'Sky Peek is open',
    changes: [
      'Anyone with the link can now explore the forecasts, radar, and alerts without an access code.',
      'Weather routes have added traffic limits and shared short-term storm-feed caching for busy moments.',
    ],
  },
  {
    version: '1.7.1',
    title: 'The Sky Peek field guide',
    changes: [
      'A new How it works page traces a live forecast for your selected location and explains how source data becomes the values on screen.',
      'The guide explains observed radar, station velocity, HRRR forecast frames, live overlays, and source limitations with links for further learning.',
    ],
  },
  {
    version: '1.7.0',
    title: 'More ways to look ahead',
    changes: [
      'Photo & sky shows supplied golden-hour, sunset, twilight, cloud-cover, and clear-sky forecast data.',
      'Outdoor health shows modeled UV and U.S. AQI forecasts with source labels; unavailable values stay blank.',
      'What changed? compares matching forecast dates and hours saved in this browser. Each new card can be hidden in Settings.',
    ],
  },
  {
    version: '1.6.2',
    title: 'A fresh look ahead',
    changes: [
      'Look Ahead now carries a subtle weather scene based on the forecast shown in each view.',
      'The weekend planner makes the day comparison and suggested outdoor times easier to scan.',
    ],
  },
  {
    version: '1.6.1',
    title: 'Clearer weekend plans',
    changes: [
      'Suggested weekend hours now show their rain chance, wind, and temperature ranges, plus a separate backup when one qualifies.',
      'Thunderstorms and overlapping current NWS alerts are checked before suggesting an outdoor window.',
      'The planner shows when hourly detail ends, which rain chances are missing, and when forecast data was last fetched.',
    ],
  },
  {
    version: '1.6.0',
    title: 'Plan the weekend in Look Ahead',
    changes: [
      'Look Ahead now has separate Weekend planner and 10 Day views.',
      'The weekend planner compares Saturday and Sunday and highlights an outdoor window when hourly data supports one.',
      'Forecast values now come from one eligible source at a time, with source disagreement kept visible.',
      'Missing hourly forecast times now appear as unavailable instead of disappearing from the timeline.',
      'The Lab shows browser-local request denials, selected cache hits, and forecast request efficiency.',
    ],
  },
  {
    version: '1.5.0',
    title: 'Forecasts that fit your phone',
    changes: [
      'Hourly is now a touch-friendly list. Tap an hour to see its conditions and forecast sources right there.',
      '10 Day forecasts now expand inside each day’s card, with a smooth open and close animation.',
      'Radar controls are easier to use on a phone, and you can select NOAA radar sites directly on the map.',
    ],
  },
  {
    version: '0.5.0',
    title: 'Weather all around Today',
    changes: [
      'Today now shows an animated scene for your saved location’s current weather and local time of day.',
      'The scene changes as conditions or the local time change while Sky Peek is open.',
    ],
  },
  {
    version: '0.4.0',
    title: 'A calmer first visit',
    changes: [
      'Preview your first location on a map and confirm it before the tour begins.',
      'The five-screen tour keeps the weather scene from your beta entrance throughout.',
    ],
  },
  {
    version: '0.3.0',
    title: 'See Sky Peek before you explore',
    changes: [
      'The welcome tour now shows real desktop and mobile previews of each main screen.',
      'Location suggestions float over the welcome card while you search.',
    ],
  },
  {
    version: '0.2.0',
    title: 'A new first look',
    changes: [
      'Choose your first forecast location, then tour the forecast, radar, alerts, and settings.',
      'The beta entrance now opens with a changing time of day and weather scene.',
      'The radar map now loads reliably on the hosted app.',
    ],
  },
];

export function compareVersions(a: string, b: string) {
  const left = a.split('.').map(Number);
  const right = b.split('.').map(Number);
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const difference = (left[i] || 0) - (right[i] || 0);
    if (difference) return Math.sign(difference);
  }
  return 0;
}

export function unseenReleases(lastSeen: string | null, current = APP_VERSION) {
  if (lastSeen && compareVersions(current, lastSeen) <= 0) return [];
  return RELEASES.filter(release => compareVersions(release.version, lastSeen ?? '0.0.0') > 0 && compareVersions(release.version, current) <= 0)
    .sort((a, b) => compareVersions(b.version, a.version));
}
