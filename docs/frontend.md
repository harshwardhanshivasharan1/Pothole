# Frontend Documentation (`src/frontend/`)

Plain HTML/CSS/vanilla JS — **no build step**. Served statically by Express. Libraries come from CDNs: Firebase JS SDK **8.10.0** (namespaced API: `firebase.database()`), **MapLibre GL 4.7.1**, Google Fonts.

## Pages
| File | Purpose |
|---|---|
| `index.html` | Landing page: hero, how-it-works, tech stack, area screenshots, mini-map, live pothole count |
| `frontend.html` | Full-screen live dashboard: map, stats panel, recent detections, legend, style switcher |

Script load order (important): Firebase SDK → MapLibre → `firebaseConfig.js` → `map.js` / `script.js`. `firebaseConfig` is a global that later scripts read.

## js/firebaseConfig.js
Public client config (apiKey, databaseURL, projectId…). Safe to expose; **Firebase Security Rules** are the real protection. Never put Admin credentials here.

## js/map.js (dashboard logic, wrapped in an IIFE)
1. Initialise Firebase once (`if (!firebase.apps.length)`).
2. `.info/connected` listener → shows “—” placeholders when offline.
3. Create MapLibre map (centre Pune `[73.8567, 18.5204]`, zoom 13) with 3 OpenFreeMap styles (liberty / positron / dark); `switchStyle()` swaps them and `styledata` re-adds markers.
4. `potholes` `child_added` listener → for each record: update counters (total, average, low/mid/high), prepend to “recent detections” (max 8), create coloured marker + popup.
5. Colours: ≤4 green `#10b981`, ≤7 amber `#f59e0b`, else red `#ef4444`.
6. Clicking a detection calls `map.flyTo(...)` (requires `window.map`, added in the patch).
7. Also drives the landing-page mini-map if `#mini-map` exists.

## js/script.js (landing page UX)
Custom cursor, parallax, scroll-spy nav, IntersectionObserver reveal animations, animated counters (`data-count`), particles, mobile menu, smooth scroll, card tilt, typing effect, and the **Firebase live count** (`ref('potholes').on('value')` → `numChildren()` into `#hero-live-count` & `#summary-live-count`).

## css/style.css
Shared dark theme stylesheet for the landing page (frontend.html keeps its dashboard CSS inline).

## Security notes
Marker/popup HTML is built from numeric values only (lat/lon/severity are type-checked), so no XSS from DB text. Keep it that way if you add text fields.

## Improvements to mention
- Show the real on-chain status (`onChain`/`txHash` → Etherscan link) instead of a static badge.
- Marker clustering for many points; filter by severity/date.
- Move the dashboard’s inline CSS into `style.css`.
