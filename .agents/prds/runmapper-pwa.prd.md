# PRD: RunMapper PWA (Local-First Route Planner)

## Problem Statement
Runners frequently plan training routes before heading out, but existing route-mapping tools either require user accounts and cloud backends, fail completely when offline, or lack quick distance-goal tracking (5K, 10K, 15K, 21.1K) with 1 km split markers and instant GPX 1.1 export for sports watches (Strava, Garmin, Coros, Apple Watch).

## Solution
RunMapper PWA is a 100% Local-First Progressive Web App built with Vite, React 18, TypeScript, MapLibre GL JS, Turf.js, Dexie.js (IndexedDB), and Workbox. It allows runners to plot routes on real vector maps with optional snap-to-roads routing (OpenRouteService) and automatic offline straight-line fallback, monitor distance goals in real time, inspect 1 km splits, persist routes locally in IndexedDB, export GPX 1.1 / JSON backups, and run offline after the first visit.

## User Stories
1. As a runner, I want to click or tap points on an interactive real map, so that I can trace my upcoming running route.
2. As a runner, I want my route to snap to streets, sidewalks, and park paths when online with an API key configured, so that my distance measurement reflects real runnable paths.
3. As a runner, I want the app to automatically fall back to direct straight-line routing when offline, when Snap is toggled OFF, or when no OpenRouteService API key is configured, so that the planner always works without errors or setup friction.
4. As a runner, I want to see 1 km split badges (`1k`, `2k`, `3k`, ...) plotted along the route line, so that I can visualize pacing checkpoints before my run.
5. As a runner, I want to select quick distance goal presets (`5K`, `10K`, `15K`, `21.1K`) or enter a custom distance goal, so that I can tailor my route to my training target.
6. As a runner, I want a real-time floating HUD showing current distance vs. target distance, completion percentage, and a gradient progress bar, so that I know immediately when my route hits my goal.
7. As a runner, I want to undo the last waypoint or clear the current route (with a custom confirmation modal), so that I can easily fix mistakes without losing work accidentally.
8. As a runner, I want to save routes locally in IndexedDB with a custom name and tags (such as `#plano`, `#parque`, `#longão`), so that I can build a personal route library without any backend or login.
9. As a runner, I want to open a "Minhas Rotas & Metas" drawer, filter saved routes (`Todas`, `5K`, `10K`, `Meia 21K`), load a route onto the map with automatic `fitBounds`, or delete routes with custom confirmation, so that I can reuse and manage my routes.
10. As a runner, I want to export any active or saved route as a valid GPX 1.1 (`.gpx`) file with an XML preview, so that I can import it into Strava, Garmin, Coros, or Apple Watch.
11. As a runner, I want to view my IndexedDB storage usage and export/import a full `.json` backup of all saved routes, so that I never lose my local data across devices or browser resets.
12. As a runner, I want to switch between Dark Tactical (default) and Daylight Runner themes, so that the map and HUD remain legible both at night and in bright sunlight.
13. As a runner, I want the app to install as a standalone PWA and cache OpenFreeMap tiles via Workbox, so that it works reliably offline after the first load.
14. As a runner, I want all feedback and confirmations to use custom toasts and modals rather than `window.alert()` or `window.confirm()`, so that the PWA feels native and polished.

## Implementation Decisions
- **Local-First Persistence (Dexie.js / IndexedDB v1)**:
  - Database name: `RunMapperDB`, version `1`, store `routes: "++id, name, actualDistanceKm, *tags, createdAt"`.
  - `RunningRoute` shape:
    ```ts
    export interface RunningRoute {
      id?: number;
      name: string;
      targetDistanceKm: number;
      actualDistanceKm: number;
      elevationGainM?: number;
      waypoints: [number, number][];
      geometry: GeoJSON.LineString;
      splits: { km: number; coordinates: [number, number] }[];
      tags: string[];
      createdAt: Date;
      updatedAt: Date;
    }
    ```
- **Routing & Offline Fallback**:
  - Online snap-to-roads endpoint: `POST https://api.openrouteservice.org/v2/directions/foot-running/geojson` with `Authorization: import.meta.env.VITE_ORS_API_KEY`, body `{ coordinates, elevation: true, instructions: false, preference: "recommended" }`.
  - Mandatory fallback (`mode: "OFFLINE_DIRECT"`): if `waypoints.length < 2`, return empty; if `!navigator.onLine`, `VITE_ORS_API_KEY` is missing, Snap is OFF, or the API request fails, connect waypoints with `turf.lineString(waypoints)` and compute distance/splits via `@turf/turf`.
- **Geospatial Math (`@turf/turf`)**:
  - Use `turf.length` (kilometers), `turf.along` for every integer kilometer split (`1k`, `2k`, ...), and `turf.bbox` for map `fitBounds`.
- **Map & Design System (`RunMapper_PWA_UI_v1`)**:
  - MapLibre GL JS at `100dvh` using OpenFreeMap styles (`https://tiles.openfreemap.org/styles/dark` for Dark Tactical, `https://tiles.openfreemap.org/styles/liberty` for Daylight Runner).
  - Dark Tactical palette: `#090c12` canvas, `#131823` surface, `rgba(19, 24, 35, 0.90)` + `backdrop-blur-md` HUD, `#a3e635` primary route/progress/CTA, `#22d3ee` split badges, `#f43f5e` final marker, `#f59e0b` offline/API warning.
  - Daylight Runner palette: `#f8fafc` canvas, `#ffffff` surface, `#65a30d` primary, `#0284c7` secondary.
  - Monospace tabular numerals (`font-mono tabular-nums`) for all distance and goal readouts.
- **PWA & Offline Caching**:
  - `vite-plugin-pwa` with `registerType: "autoUpdate"`, standalone manifest (`theme_color: "#090c12"`, `background_color: "#090c12"`), and Workbox `StaleWhileRevalidate` runtime caching for `/^https:\/\/tiles\.openfreemap\.org\/.*/i` (`cacheName: "openfreemap-tiles"`, `maxEntries: 500`, `maxAgeSeconds: 2592000`).

## Testing Decisions
- Test external behavior and contracts rather than internal React state implementation details:
  - **Geospatial math**: verify exact distance calculation, 1 km split coordinate generation, and bounding box computation for known coordinates.
  - **Routing fallback**: verify `OFFLINE_DIRECT` fallback when `VITE_ORS_API_KEY` is absent, when `navigator.onLine` is `false`, when Snap is OFF, or when fetch fails, plus `ORS_SNAP` success path with mocked fetch.
  - **GPX 1.1 & JSON export**: verify valid GPX 1.1 XML structure (`<gpx version="1.1">`, `<trkpt lat="..." lon="...">`) and Dexie CRUD + JSON export/import round-trip using `fake-indexeddb`.
  - **Build & PWA verification**: verify `tsc --noEmit` and `npm run build` produce zero TypeScript errors and emit `dist/sw.js` and `dist/manifest.webmanifest`.

## Out of Scope
- User authentication, cloud sync, or backend API servers.
- Live GPS turn-by-turn navigation during a run (this is a pre-run route planner).
- Elevation profile charts beyond storing optional `elevationGainM` from OpenRouteService.

## Further Notes
- Never use `window.alert()` or `window.confirm()`.
- Must work immediately after `npm install && npm run dev` with zero environment configuration.
