# RunMapper PWA — Project Instructions

## Overview
RunMapper PWA is a 100% local-first Progressive Web App for planning running routes. It runs entirely in the browser with no backend or authentication, using OpenFreeMap vector tiles, optional OpenRouteService snap-to-roads routing with automatic offline straight-line fallback, 1 km split markers, IndexedDB persistence, and GPX 1.1 / JSON export.

## Tech Stack
- **Framework**: React 18 + TypeScript + Vite 5
- **Styling**: Tailwind CSS 3 (`dark` and `light` themes via `data-theme` attribute on `<html>`)
- **Maps & Geo**: `maplibre-gl` (OpenFreeMap styles), `@turf/turf` (distance, 1 km splits, bounding boxes)
- **Persistence**: `dexie` (IndexedDB database `RunMapperDB`, v1)
- **PWA**: `vite-plugin-pwa` + `workbox-window` (caches `https://tiles.openfreemap.org/*` with `StaleWhileRevalidate`)
- **Testing**: `vitest` + `@testing-library/react` + `jsdom` + `fake-indexeddb`

## Architecture & Key Files
- `src/types/route.ts` — Core domain types (`ThemeMode`, `RouteSplit`, `RoutingMode`, `RoutingResult`, `RunningRoute`).
- `src/db/dexie.ts` — `RunMapperDB` schema (`routes: "++id, name, actualDistanceKm, *tags, createdAt"`), CRUD helpers, JSON backup export/import, and storage usage estimation.
- `src/services/geoMathService.ts` — Distance calculation, 1 km split computation, and bounding box calculation via `@turf/turf`.
- `src/services/routingService.ts` — OpenRouteService `foot-running` GeoJSON routing (`ORS_SNAP`) with mandatory `OFFLINE_DIRECT` straight-line fallback.
- `src/services/exportService.ts` — GPX 1.1 XML serialization and file download helpers.
- `src/components/`:
  - `MapCanvas.tsx` — Full-viewport (`100dvh`) MapLibre GL JS canvas, waypoint/route/split layers, geolocation marker, theme switching.
  - `GoalHudCard.tsx` — Floating HUD displaying current vs. target distance, completion percentage, and progress bar.
  - `PlannerDock.tsx` — Bottom/floating controls for goal presets (`5K`, `10K`, `15K`, `21.1K`, custom), Snap-to-Roads toggle, Undo, Clear, Save, Saved Routes, Export, Geolocation, and Theme toggle.
  - `SavedRoutesDrawer.tsx` — Slide-over drawer ("Minhas Rotas & Metas") with category filters (`Todas`, `5K`, `10K`, `Meia 21K`), load (`fitBounds`), and delete actions.
  - `SaveRouteModal.tsx` — Modal for saving/updating routes with custom name and tags.
  - `ExportBackupModal.tsx` — Storage usage meter, GPX 1.1 XML preview & download, and full `.json` backup export/import.
  - `ConfirmDialog.tsx` & `Toast.tsx` — Custom confirmation dialogs and non-blocking notifications.

## Commands
- `npm run dev` — Start local Vite dev server.
- `npm run typecheck` — Run `tsc --noEmit`.
- `npm test` — Run Vitest unit and component tests (`vitest run`).
- `npm run build` — Typecheck and build production bundle + PWA service worker into `dist/`.
- `npm run preview` — Preview production build locally.
- `docker build -t run-mapper-pwa .` — Build multi-stage Nginx container (supports `--build-arg VITE_ORS_API_KEY=...`).
- `docker run -p 8080:80 run-mapper-pwa` — Run the containerized PWA on port 8080.

## Project Conventions & Invariants
- **Local-First & Zero-Config**: The app must work immediately after `npm install && npm run dev` with no `.env` file or `VITE_ORS_API_KEY`. When offline, when Snap is off, or when the API key is missing/fails, `computeRoute` must silently fall back to `OFFLINE_DIRECT`.
- **No Native Browser Dialogs**: Never use `window.alert()`, `window.confirm()`, or `window.prompt()`. Always use `Toast` and `ConfirmDialog`.
- **UI & Typography**: Use `font-mono tabular-nums` for distance, goal, and split readouts. Support both `dark` (Dark Tactical) and `light` (Daylight Runner) themes.
- **Language**: UI copy is in Portuguese (`pt-BR`). Code, comments, and this `GEMINI.md` are written in English.
- **PRDs & Specs**: Product requirements and execution specs live in `.agents/prds/` and `.agents/specs/`.
