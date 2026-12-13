---
title: MapCanvas, GoalHudCard, PlannerDock, and Planner State Orchestration
number: 003
priority: high
tags: [ui, maplibre, hud, planner, mobile-first]
dependencies: [002-core-types-db-and-services.spec.md]
related_prd: .agents/prds/runmapper-pwa.prd.md
status: pending
created: 2026-12-13
---

# 003 - MapCanvas, GoalHudCard, PlannerDock, and Planner State Orchestration

## Overview
Build Screen 1 (Route Planner) following `RunMapper_PWA_UI_v1`: full-screen `100dvh` MapLibre GL JS canvas with OpenFreeMap dark/liberty styles, route polyline (`#a3e635`), waypoint markers (`#f43f5e` final), 1 km split badges (`#22d3ee`), floating top `GoalHudCard`, floating bottom `PlannerDock`, custom toast/confirm dialogs (no `window.alert`/`window.confirm`), and `App.tsx` orchestration.

## Related PRD
- **Source**: [RunMapper PWA PRD](../prds/runmapper-pwa.prd.md)
- **Section Reference**: User Stories 1-7, 12, 14; Implementation Decisions (Map & Design System)

## Prerequisites
- [ ] `002-core-types-db-and-services.spec.md` completed and unit tests passing

## Dependencies
- `002-core-types-db-and-services.spec.md` - Types, geoMathService, and routingService

## Implementation Tasks
### 1. Map Canvas (`src/components/MapCanvas.tsx`)
- [ ] Render MapLibre GL JS map filling `100dvh` (`w-full h-[100dvh]`)
- [ ] Switch style between `https://tiles.openfreemap.org/styles/dark` (Dark Tactical) and `https://tiles.openfreemap.org/styles/liberty` (Daylight Runner)
- [ ] Handle map click/tap to append `[lng, lat]` waypoint
- [ ] Render GeoJSON route line (`#a3e635` dark / `#65a30d` light), waypoint markers (distinct final marker `#f43f5e`), and 1 km split badges (`1k`, `2k`, `3k`... in `#22d3ee` / `#0284c7`)
- [ ] Support `fitBounds` when a saved route is loaded

### 2. Floating Top HUD (`src/components/GoalHudCard.tsx`)
- [ ] Render elevated HUD card (`rgba(19, 24, 35, 0.90)` + `backdrop-blur-md` in Dark Tactical; white card in Daylight Runner)
- [ ] Show route name, theme toggle (Dark Tactical / Daylight Runner), and action buttons to open Saved Routes and Export/Backup
- [ ] Show distance readout (`actualDistanceKm.toFixed(2) / targetDistanceKm.toFixed(1) km`) in `font-mono tabular-nums` and completion percentage
- [ ] Render gradient progress bar (`#a3e635 -> #22d3ee` in dark)
- [ ] Render quick goal chips (`5K`, `10K`, `15K`, `21.1K`) plus custom distance input

### 3. Floating Bottom Dock (`src/components/PlannerDock.tsx`)
- [ ] Render toggles for `Snap: ON/OFF` and `Online/Offline` (with `#f59e0b` indicator when offline or in `OFFLINE_DIRECT` mode)
- [ ] Render actions: `Desfazer` (undo last waypoint), `Limpar` (clear route via custom confirmation dialog), and `Salvar Rota` (primary CTA)

### 4. Custom Feedback & App Orchestration
- [ ] Create lightweight custom `Toast` and `ConfirmDialog` components (never use `window.alert` or `window.confirm`)
- [ ] Wire `src/App.tsx` to manage waypoints, routing computation (`computeRoute`), theme persistence, goal target, and modal/drawer visibility

## Acceptance Criteria
### Must Have
- [ ] Clicking/tapping the map plots waypoints, updates distance in real time, and renders `1k`, `2k` split badges
- [ ] Goal chips (`5K`, `10K`, `15K`, `21.1K`) and custom goal update progress bar immediately
- [ ] Theme toggle switches both UI and MapLibre style cleanly
- [ ] Zero `window.alert()` or `window.confirm()` calls

## Testing Requirements
```bash
npx tsc --noEmit && npx vitest run && npm run build
```

## Rollback Plan
Revert `src/components/MapCanvas.tsx`, `GoalHudCard.tsx`, `PlannerDock.tsx`, and `src/App.tsx`.
