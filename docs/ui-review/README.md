# SkyPeek UI review and improvement plan

**December 14, 2026 · v1.8.0 · Local release**

## Final implementation

Groups A and B and the four design changes in C are implemented. The older screenshots and findings below document how the design evolved.

- Phones up to 700 CSS pixels wide and at least 550 pixels tall have a labeled bar. Today, Hourly, Radar and Alerts open directly. More leads with Look Ahead and includes saved places. Shorter screens keep the compact menu. [Compare the original mockups](navigation.html).
- Today shows the current local date’s available high and low. Forecast screens offer a retry after an empty response. Alerts distinguishes a failed check from an all-clear.
- Hourly keeps conditions visible when collapsed. The bar follows the first numeric probability displayed. A December 14 Fairbanks NWS response showed light snow with 84% precipitation. That value covers all precipitation. A separate snow percentage requires an explicit provider value.
- [Today](release-today.png) · [Hourly with NWS snow data](release-snow.png) · [More](release-more.png) · [Weekend](release-weekend.png) · [10 Day](release-days.png) · [Radar](release-radar.png)

**Local checks** — 1,015 tests across 72 files and the production build passed. Chrome checks used simulated forecasts and failures, demo radar, and a recorded NWS hourly response. Tested phone sizes included 320 × 568, 375 × 667, 390 × 844 and 667 × 375. Checked 200% visual viewport zoom, a long location name, keyboard dismissal and focus return, reduced motion, version upgrade, reload and a shortened viewport with the search field focused.

**Device verification** — No connected iPhone or Android test device was available. The earlier iOS simulator checks are documented below. The physical Safari relaunch, native keyboard and Android Chrome checks remain unverified. Publication and live-site checks are outside the requested local release.

## Earlier implementation notes

[Updated Today](updated-today.png) · [Updated Hourly](updated-hourly.png) · [Updated 10 Day](updated-days.png) · [Updated Weekend Planner](updated-weekend.png)

These 375 × 667 Chrome captures used a simulated Brooklyn place-search result. The production build and 1,000 tests passed. Browser checks covered preview, interrupted setup, Skip and Finish, missing completion markers, blocked local storage, keyboard focus on replay, day selection, tab persistence, alert history and Radar dismissal order.

**Safari verification** — On a disposable iPhone 17 simulator running iOS 27, Safari retained [Chicago after Skip](safari-relaunch.png) and [Denver after resuming and finishing the tour](safari-finish.png). Both checks used the local development app, separate origins, a page reload and a Safari process relaunch. Temporary automation was removed before each final relaunch.

**Still to verify** — Repeat the A0 checks on physical iPhone Safari at the deployed origin. Browser tests verified recovery paths without establishing the cause on the reported device. A first-party cookie backs up progress only. Clearing all site data still resets setup. Snow percentages require an explicit hourly value from a connected WeatherAPI source. Weekend windows use inline hourly breakdowns.

## Follow-up · Locations and Settings

[Today with high and low labels](location-today.png) · [Search inside the picker](location-picker.png) · [Saved places](location-locations.png) · [Undo removal](location-removed.png) · [Landscape Settings](location-landscape-fixed.png)

The picker can save a place and show its forecast immediately. In Settings, Save keeps the current forecast and offers View forecast separately. Selecting a saved result reuses the existing place. The main place is protected from removal. Undo restores the last removed place, including its favorite status, list position and previous selection, until you leave Locations or add or remove another place.

On mobile, a native selector replaces the two rows of Settings tabs. Desktop keeps tabs. Keyboard users can move through grouped preferences with the arrow keys, Home and End.

The production build and 1,003 tests passed. Chrome checks used a simulated Denver search result, a failed request, an empty response and a duplicate. They verified retry, Escape, undo, persistence after reload, keyboard controls, all five Settings sections at 320 pixels and the landscape selector. These changes have not been tested on a physical phone.

## Follow-up · Alerts and Radar

[Mobile alert list](alerts-list.png) · [Full alert and timeline](alerts-detail.png) · [Alert on Radar](alerts-radar.png) · [Landscape search](alerts-end667.png)

These screenshots use sample alerts and search results for layout testing. On phones, selecting an alert opens the full text and timeline. Desktop keeps the list and preview together. View on radar opens the selected alert with the alert layer enabled for the visit. Demo mode offers an imagery selector. Browser Back and Forward preserve the selected alert.

SpotCheck now shows the condition and precipitation chance for the requested period. Missing periods stay unavailable. The live map card displays the two hourly probabilities separately in device time. Radar search keeps Close available during scrolling, and Make main clears the previous viewing override.

Chrome checks covered switching between two sample alerts, browser history, the alert overlay, long results and playback controls at 320, 667 and 1280 pixels wide. All 1,006 tests and the production build passed. Physical phone testing remains outstanding.

## Follow-up · Today and Radar accessibility

Today keeps the observation or estimate time visible. Expand it for source details. Unknown station distances are omitted, and Celsius users see kilometers. Saved place selection remains in the picker. GPS status, preview and stale data notices stay visible.

Radar shows the number of enabled layers in the panel and its trigger’s accessible name. Each layer has an On or Off label alongside its checkbox. Active SpotCheck has a checkmark, while open tool menus have an underline.

The production build and 1,013 tests passed, including seven new rendering checks.

## Original review

I recommend starting with three things people need to trust SkyPeek — a way through setup when search fails, a readable forecast on small screens, and confidence that the city or warning they chose is still the one they’re reading. Keep the illustrated sky, large temperature, and six-hour preview.

| Approval group | Proposed scope | Priority |
| --- | --- | --- |
| A | Repeated iPhone onboarding, first-run recovery, search accuracy, alert identity, Today layout, Hourly precipitation | First |
| A6–A8 | 10 Day comparison, Weekend Planner recommendations and timing accuracy | Include in A |
| B | Radar exits, keyboard focus, navigation and selection continuity | Next |
| C | Visual refinements and faster navigation | Optional, review mockups first |

**Evidence.** I opened the local /app route in a fresh headless Chrome profile and tested Escape. I marked onboarding as seen in temporary profiles to inspect Today and both Look Ahead tabs at 375 × 667 and 1280 × 800. Items marked *source review* follow from the current components and still need browser tests. This review covers the main weather experience. It excludes admin, marketing, design studies and native-device testing.

## A · Fix the highest-impact problems

### A0 · Onboarding repeats every time SkyPeek opens in iPhone Safari — user reported

**Investigate first.** A returning user has to repeat onboarding on every load. This is separate from the missing exit in A1. The original failure has not been reproduced on a physical iPhone.

**What the code shows** — Confirm location saves a location marker. Only Skip, Finish or tour Escape records completion and the seen version. Closing the tab midway can therefore replay the tour. If storage writes fail, the app silently continues. If reads fail on startup, it assumes a new visit. A valid saved version also counts as completion, so losing just the tour marker should not restart onboarding.

**Diagnosis before changes**

1. On the affected deployment, record which screen returns — city selection, the five-step tour, or What’s new. Check whether the city and a changed unit preference survive. Keep existing site data intact.
2. Compare immediate reload, a new tab and a full Safari relaunch after Skip and Finish separately. Also test leaving after location confirmation. Compare the final site origin and app version each time, including after beta access renewal.
3. In a diagnostic build, check whether each marker was written, readable immediately and present at next startup. Record only success, missing or error type. Avoid logging coordinates, city names, credentials or storage contents.

**Proposed behavior** — After Skip or Finish, open Today on return. After an interrupted tour with a confirmed city, offer a nonblocking “Resume tour” action. Keep Replay in Settings. If saving is unavailable, explain that preferences may not persist and let people use the app without a mandatory tour. Preserve existing completion markers. Never overwrite saved places just because completion is unknown.

**Pass when** normal iPhone Safari retains the city and skips onboarding across all three reopen paths after both Skip and Finish. An update may show What’s new once. Test denied reads, failed writes and missing markers separately. If no storage survives, require an immediate way to continue rather than promising persistence.

Evidence — src/components/App.tsx, src/lib/onboardingState.ts and src/lib/settings.tsx. All 15 existing onboarding and settings persistence tests passed locally. They do not establish persistence across real Safari launches.

### A1 · First-run location can block the entire app — reproduced

Open SkyPeek with empty storage. “Where should we look first?” ignores Escape. There is no Close or Skip. The only forward action appears after selecting a search result. If lookup fails, the message says to try later and the rest of the app stays inaccessible.

**Proposal** — Add “Explore with Brooklyn, NY” using the existing default on a fresh install. Escape should leave setup for the same clearly labeled preview. Show “Preview location · Choose yours” on Today until a real choice is made. Preserve existing saved places for returning users. Add Retry to the failed search state and keep the query. Never mark a preview as the user's confirmed home or prompt for GPS automatically.

**Pass when** a failed lookup, denied location access or blocked storage still allows a way out for this visit. With no network, show an honest unavailable state. Preview users can reopen setup from Today. Confirming a city still leads to the skippable tour.

Evidence — src/components/Onboarding.tsx, LocationWelcome and OnboardingFrame. src/components/App.tsx, chooseFirstPlace.

### A2 · A new search can select the previous city — source review

Search for Dallas, wait for results, replace the text with Denver and immediately press Enter. The search hook keeps old matches during the debounce and request. Welcome still accepts the first match. A confirmation step catches some mistakes, but a stale city should never be offered.

**Proposal** — Associate matches with the query that produced them. Clear selectable rows as soon as the query changes. Enable Enter only for a current result. Keep region visible alongside each city. Apply the same rule wherever the shared hook is used.

**Pass when** rapid edits, slow responses, clearing the field and retrying cannot select a stale match by touch or keyboard.

Evidence — src/lib/usePlaceSearch.ts and src/components/Onboarding.tsx.

### A3 · An open warning can silently become another warning — source review

Open alert A while B is also active. If A disappears on refresh, the shared selection helper falls back to the first remaining alert. That makes sense for an initial list selection. In a full alert it can replace the instructions someone was reading without explanation.

**Proposal** — Keep the detail view bound to the chosen ID. If it disappears after a successful refresh, show “This alert is no longer listed for [place]” and a prominent “All alerts” action. On a stale or pending feed, show verification status instead of implying expiry. On location change, return to the new place’s alert list.

**Pass when** removing A, reordering A and B, changing city and losing connectivity never substitute B’s text inside A’s detail. Preserve the existing distinction between clear, stale, checking and unsupported coverage.

Evidence — src/screens/Alerts.tsx, useCurrent and AlertDetailScreen.

### A4 · Today loses the forecast summary — reproduced

[Phone capture, 375 × 667](today-mobile.png) · [Desktop capture, 1280 × 800](today-desktop.png)

<img src="today-mobile.png" width="250" alt="The Cloudy overnight sentence is clipped above the hourly strip and the tree reaches the observation line.">

In the phone capture, only the tops of the letters survive above the hourly strip. The desktop capture also lacks a readable summary. Both used the seasonal theme with a Wind Advisory. The hero can shrink to zero while the hourly strip reserves its height. The summary clips overflow.

**Proposal** — Give the alert, condition and at least one complete forecast sentence room before allocating decorative space. Allow vertical scrolling when content exceeds the viewport. Reduce the temperature and spacing on short screens, move the tree away from text, and reserve clearance for navigation. Keep the advisory visible and tappable. Avoid shrinking body type to make it fit.

**Pass when** both captures can be repeated with complete readable copy, including longer city names, two-line advisories, seasonal art off and enlarged text. If the summary is shortened, provide a way to read the rest.

Evidence — src/screens/Today.tsx and src/app/globals.css, today-hero, today-summary and today-hours.

### A5 · Show snow and other conditions without expanding Hourly — user reported and confirmed in source

**Goal** — Scan the next few hours on an iPhone and answer “Is it snowing, how likely is snow, and when does it change to rain?” without opening any rows.

**What’s wrong** — Mobile shows an icon, temperature, “Rain” and wind. The condition text lives inside the selected row. The screen reader also calls every percentage rain. The percentage can actually mean any precipitation over one hour, any precipitation over three hours, or rain alone. The outlook can say “Dry for the next 24 hours” when rain chances are low even if the forecast calls for snow. The hourly model has no separate snow chance. A WeatherAPI test response includes both rain and snow chances, but the adapter keeps only rain.

**Proposed collapsed rows** — Keep time, icon, temperature and wind aligned. Give the condition and probability their own readable space on every row. Use a second line on narrow phones. Reserve expansion for sources, estimates and other supporting details. These examples illustrate different data cases.

| Time | Forecast | Chance shown | Wind |
| --- | --- | --- | --- |
| 2 PM | 29° · Snow showers | Snow 70% | 9 mph |
| 3 PM | 31° · Snow | Any precip. 80% | 11 mph |
| 4 PM | 33° · Wintry mix | Snow 40% · Rain 50% | 12 mph |
| 5 PM | 35° · Rain | Precip. 60% over 3 hr | 8 mph |

**Data and display rules**

- Carry explicit snow probabilities from supporting sources through to Hourly with the correct hour and source. Keep rain and snow chances independent. Never add them or convert a generic chance into a snow percentage based on an icon or temperature.
- For snow with only rain data, show “Snow chance unavailable” prominently and keep any rain-only figure clearly labeled separately. Missing is different from 0%. Preserve freezing rain, sleet, thunderstorms and mixed conditions in text.
- Distinguish observed weather from the forecast. If a recent observation reports snow, show “Snowing now” with its observation time above the forecast. Keep the hourly probability separate. Without an observation, use forecast language.
- Make the outlook describe transitions such as “Snow showers through 3 PM, then a wintry mix” when supported. Avoid “Dry” based on rain-only data. Use the same terminology on desktop, in screen-reader labels and in the source notes.

**Pass when** a phone user can identify snowy hours, available snow chances and a change to rain without tapping. Test snow with 0% rain, mixed precipitation, generic probabilities, missing values, three-hour windows and an observation differing from the forecast. Verify the layout at 320 and 375 pixels and with enlarged text.

Evidence — src/screens/Hourly.tsx, src/app/globals.css, src/lib/forecast.ts (hourlyOutlook), src/lib/types.ts, src/weather/service.ts and src/weather/adapters.ts with adapters.test.ts.

### A6 · Make 10 Day useful before opening a day — reproduced

[10 Day on mobile](ten-day-mobile.png) · [10 Day on desktop](ten-day-desktop.png)

<img src="ten-day-mobile.png" width="250" alt="Today expanded by default, with a 100% row above a 90% narrative.">

**Comparison first.** At 375 × 667 the expanded Today card fills the rest of the screen. Tomorrow is offscreen. The collapsed row has an icon, an unlabeled percentage and two temperatures. On desktop the tree crosses the weekday list, the garland crosses the heading and the selected day's narrative disappears at 1280 × 800.

- Start mobile with all days collapsed. Show weekday and date, a short condition, a labeled chance and aligned low/high values. Keep the desktop range bars. Give missing values and estimated highs a readable explanation. Use the same probability rules as A5, with daily data. Never substitute the highest hourly chance for a daily probability.
- Example row with illustrative data — **Sat 19 · Snow showers · Precip. 60% · L 24° H 33°**. Wrap onto two lines on phones. Aim for at least three complete days at 375 × 667 with standard text. Keep wind, timing, amounts when supplied and source details in the expansion.
- Keep decorations away from text on both tabs. Let desktop detail scroll if needed. Keep the selected date, background weather and visible detail in sync. Exclude the hidden animation pane from screen readers. On mobile, tapping the same row again should fully collapse it.

**Resolve conflicting figures.** The captured row and Rain tile say 100%, while the narrative says 90%. The Wind tile says 25 mph alongside a narrative describing 7–18 mph with gusts to 33. Trace the source, forecast period and aggregation for each figure before changing values. Show one primary figure per metric and label differing periods or sources explicitly. Preserve the original provider wording in an attributed detail view.

**Correct the headline.** dailyOutlook currently returns “Mostly dry” even when all chances are missing. Summarize meaningful changes by date, including snow or wintry mix when supported. If coverage is incomplete, say how many days are available. Omit conclusions the data cannot support.

**Pass when** a reader can compare several days without tapping, distinguish two Mondays, identify a snowy day, and read the full selected forecast on either layout. Test missing chances, fewer than ten days, rapid selection, midnight rollover and changing cities.

Evidence — src/screens/Days.tsx, src/lib/forecast.ts (dailyOutlook) and src/app/globals.css (.pane .summary).

### A7 · Lead Weekend Planner with the comparison — reproduced

[Weekend Planner on mobile](weekend-mobile.png) · [Weekend Planner on desktop](weekend-desktop.png)

<img src="weekend-mobile.png" width="250" alt="Repeated headings and introductory text push the first Saturday card near the bottom of the phone.">

At 375 × 667, Saturday starts about 500 pixels down. Sunday and the timing result require scrolling. In the captured forecast both days have similar chances and identical wind. The headline “Find your moment outside” misses the useful comparison.

**Proposed first screen using the captured forecast**

> **Dec 19–20 · Both days look similar**<br>
> Saturday · High 46° · Precip. 4% · Wind 9 mph<br>
> Sunday · High 48° · Precip. 5% · Wind 9 mph<br>
> Hourly timing isn’t available for this weekend yet.

1. Replace the repeated introduction and numbered section headings with the dates and a short explanation of the difference. Include condition text and lows when available. Distinguish a close comparison from insufficient data to compare.
2. Put relevant alerts and stale-data notices beside the recommendation. When timing exists, lead with the best three-hour stretch and explain why it ranks well. Keep the nonoverlapping backup. Show the expected conditions, including snow or ice, alongside the numbers.
3. Let a day open its dated 10 Day detail. Let a suggested time open the matching hours, even beyond Hourly’s current 31-entry limit. If the destination lacks those hours, show an inline breakdown instead. Back restores the planner and scroll position.
4. Move near-term sky and health details into a clearly dated “Today and the next 24 hours” section. The current cards use near-term data even when the weekend is days away. Keep source, update and scoring details available below the comparison.

**Pass when** both days and the timing status fit on the reference phone at standard text size with no alerts. Allow extra space for alerts and larger text. On desktop, keep the dock clear of the comparison and its actions.

### A8 · Keep suggested times current and explain missing recommendations — source review

| Finding | Proposed behavior |
| --- | --- |
| Sunday deliberately jumps to the next complete weekend. Saturday evening can still rank Saturday after all eligible hours have passed. | On Sunday offer “Rest of today” alongside “Next weekend” with exact dates. Stop ranking elapsed days. Preserve access to next weekend. |
| The planner recomputes when forecast or alerts change. The screen’s minute timer does not refresh the calculation. | Recalculate on relevant local time changes and when the app resumes. Remove elapsed windows even if the forecast is unchanged. |
| Three consecutive hours count as coverage before checking for missing wind or usable precipitation. Missing inputs can produce the same rejection as poor weather. | Distinguish “Hourly forecast not available yet”, “Missing wind or precipitation data” and “No suitable three-hour stretch”. Show coverage gaps per day. Never imply Sunday was evaluated if only Saturday has data. |
| A window labeled “RAIN CHANCE / HOUR” actually uses any-precipitation probabilities. Snow and freezing rain have no explicit condition check in the score. | Label the range “Hourly precipitation chance”. Surface the expected condition. Avoid an unqualified outdoor recommendation during freezing rain or other disruptive conditions. Keep the existing thunder and alert checks. |
| Day and window scores use different inputs and can favor different days. | Explain “Better overall” versus “Best three hours” with the actual tradeoff. If alert data is unavailable, state that beside the result. |

**Pass when** a frozen-clock test advances through a window start, Saturday evening, Sunday morning and local midnight without fetching new data. Include a weekend with one missing day, interrupted hours, snow, freezing rain, an alert and a close tie. Verify a rain-only percentage never becomes an all-precipitation recommendation.

Evidence — src/lib/weekendPlanner.ts, src/screens/Days.tsx and src/screens/LookAheadDetails.tsx. All 52 existing forecast and planner tests passed locally. The Sunday behavior is covered by an existing test, so changing it is a product decision.

## B · Make controls predictable

### B1 · Give Radar one clear exit at a time — source review

Layers and Radar imagery have close buttons. Search handles Escape inside its input. Map picks and SpotCheck listen for Escape globally. Opening a dock menu does not itself clear SpotCheck. Escape can therefore cancel work behind an open panel. Before a spot is selected, the prompt offers no nearby Cancel.

**Proposal** — Put Cancel beside every SpotCheck prompt. Use “Select a spot on the map” for mouse and touch. Close the frontmost surface first, restore focus to its trigger, and preserve the map position, frame and active layers. A modal location picker must take precedence over all map shortcuts.

**Pass when** starting SpotCheck, opening Layers and pressing Escape closes only Layers. A second Escape cancels SpotCheck. Repeat with Search focused on a result, a radar site card, the location picker and touch-only controls. Closing a panel must never select a map point underneath it.

Evidence — src/screens/Radar.tsx, RadarDock.tsx and RadarSearch.tsx.

### B2 · Define where focus and Back go — source review

| Surface | Current behavior | Proposed behavior |
| --- | --- | --- |
| Weather location | Native dialog with X, Escape, outside click and focus restoration | Keep as the reference. When Manage opens Settings, focus the destination heading. |
| Mobile menu | Moves focus in and supports Escape, but underlying controls remain in the tab order | While the backdrop is present, keep focus in the menu including Close. Restore the trigger on dismissal. |
| Replay welcome tour | Skip, Escape and Finish all send the user to Today | Return replays to Settings and focus Replay. Keep Today for first launch. |
| What’s new | Escape and Explore already close it | Keep both. Add a top close control reachable before scrolling long release notes. |
| Alert detail | All alerts exists, but internal navigation only changes app state | Make browser Back return from detail to its originating screen with scroll position preserved. Avoid a history entry for each refresh or tab click. |

**Pass when** keyboard-only users can enter and leave every surface, see focus throughout, and resume the original task. Verify browser Forward as well as Back. No dismissal should change unrelated settings.

Evidence — src/components/App.tsx, MobileNav.tsx, LocationPicker.tsx and Onboarding.tsx.

### B3 · Keep the selected hour stable — source review

Today passes a row index to Hourly. That index persists in App across place changes and can point to a different time when the forecast rolls forward. Hourly also scrolls the selected row into view whenever the forecast object changes.

**Proposal** — Track the selected forecast timestamp and place. Reset to the first available hour when changing city or when the selection expires. Scroll on intentional selection or entry, leaving manual reading position alone during refresh.

**Pass when** a selected 4 PM stays 4 PM after a refresh, changing cities clears the old selection, and reading later rows does not cause a surprise jump.

Evidence — src/components/App.tsx and src/screens/Hourly.tsx.

### B4 · Remember the Look Ahead view — reproduced

I selected 10 Day, went to Today and returned to Look Ahead. Weekend Planner reopened. Remember the last tab during the visit and restore the chosen date when it is still available for that location. Use date identity rather than row index. If Weekend Planner has no data, offer a working “View 10 Day” action in the empty state.

**Pass when** leaving and returning preserves the tab and date, including after opening an alert. Switching places must not show the previous city’s detail. Verify with keyboard, touch and browser Back.

## C · Design ideas to preview before coding

1. **Clarify observation versus forecast.** The captures show 52° in the hero and 51° under “Now”. Both can be valid. Keep the observation time with 52°, label the forecast strip “Hourly forecast” and use the hour for its first cell. Replace the bare 65° / 61° pair with explicit High and Low labels once the forecast period is clear. Verify the overnight low and daily range refer to the intended periods before changing copy.
2. **Make location easier to scan.** Bring the city closer to the temperature. Combine county and day into one quiet line. Move routine saved-place and station details into a disclosure while keeping stale data, GPS fallback and preview status visible. Compare with the phone capture using the same advisory and artwork.
3. **Try labeled navigation.** Mock up Today, Hourly, Radar, Alerts and More on phones, with Look Ahead first under More. Compare against the existing menu by asking someone to find the weekend forecast and then a warning. Keep the current menu if the extra bar costs too much forecast space or makes Look Ahead harder to find.
4. **Make radar modes legible on touch.** Show a short active label such as “SpotCheck · Cancel” and distinguish an open panel from an enabled layer using text and a checkmark. Keep the timeline clear of notices and map credits.

## Verification and approval

For an approved implementation, pair focused state tests for search, alert identity and time selection with browser tests for dismissal, focus and scrolling. Compare before and after at 320 × 568, 375 × 667, 390 × 844, landscape and 1280 × 800. Include 200% zoom, reduced motion, keyboard-only navigation, mobile keyboard open, long text, failed requests and active alerts. Check real iOS Safari and Android Chrome before release.

**Original recommendation** — Implement A and B. Review C as mockups separately. The main product choice is whether Escape on first launch should open a labeled preview or return to a simple start page with Retry and Explore. I recommend the preview because it immediately lets people inspect the app without saving a location.
