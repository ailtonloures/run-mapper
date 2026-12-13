---
title: Save Route Modal, Saved Routes Drawer, and GPX/JSON Export Modal
number: 004
priority: high
tags: [ui, indexeddb, gpx, export, backup]
dependencies: [003-map-and-route-planner-ui.spec.md]
related_prd: .agents/prds/runmapper-pwa.prd.md
status: pending
created: 2026-12-13
---

# 004 - Save Route Modal, Saved Routes Drawer, and GPX/JSON Export Modal

## Overview
Implement Screens 2 and 3 plus the save workflow: `SaveRouteModal.tsx` for naming and tagging routes, `SavedRoutesDrawer.tsx` ("Minhas Rotas & Metas") for filtering, loading onto the map (`fitBounds`), and deleting routes in IndexedDB, and `ExportBackupModal.tsx` ("Exportar GPX & Backup") with storage meter, GPX 1.1 XML preview, `.gpx` download, and `.json` backup/restore.

## Related PRD
- **Source**: [RunMapper PWA PRD](../prds/runmapper-pwa.prd.md)
- **Section Reference**: User Stories 8-11, 14

## Prerequisites
- [ ] `003-map-and-route-planner-ui.spec.md` completed

## Dependencies
- `003-map-and-route-planner-ui.spec.md` - Planner state, MapCanvas `fitBounds`, and custom toast/confirm UI

## Implementation Tasks
### 1. Save Route Modal (`src/components/SaveRouteModal.tsx`)
- [ ] Custom modal to input/edit route name, review distance & goal, and select/add tags (`#plano`, `#parque`, `#longão`, plus custom tag input)
- [ ] Persist to `RunMapperDB` via `saveRoute` and show custom toast feedback

### 2. Saved Routes Drawer (`src/components/SavedRoutesDrawer.tsx`)
- [ ] List all routes from IndexedDB sorted by `createdAt` descending
- [ ] Filter chips: `Todas`, `5K`, `10K`, `Meia 21K`
- [ ] Display route distance, goal, tags, and creation date
- [ ] `Abrir no Mapa` button loads the route into the planner and triggers `fitBounds`
- [ ] `Excluir` button opens custom confirmation (no `window.confirm`) and deletes from IndexedDB

### 3. Export & Backup Modal (`src/components/ExportBackupModal.tsx`)
- [ ] Display IndexedDB storage usage meter using `getStorageEstimate()`
- [ ] Display scrollable GPX 1.1 XML preview for the active route (or selected route)
- [ ] `Baixar .GPX` button downloads `<route-slug>.gpx`
- [ ] `Backup .JSON` button downloads full IndexedDB JSON export
- [ ] `Restaurar .JSON` file input imports routes via `importDatabaseJSON` and refreshes the route list with custom toast feedback

### 4. Final End-to-End Verification
- [ ] Verify `npx tsc --noEmit`, `npx vitest run`, and `npm run build` (confirming `dist/sw.js` and `dist/manifest.webmanifest` exist)
- [ ] Confirm zero occurrences of `window.alert` or `window.confirm` across `src/`

## Acceptance Criteria
### Must Have
- [ ] Routes can be saved, filtered, loaded onto the map (`fitBounds`), and deleted in IndexedDB
- [ ] GPX 1.1 XML preview and `.gpx` download work for active routes
- [ ] `.json` backup export and restore round-trip works cleanly
- [ ] `npx tsc --noEmit`, `npx vitest run`, and `npm run build` all pass

## Testing Requirements
```bash
npx tsc --noEmit && npx vitest run && npm run build
```

## Rollback Plan
Revert `src/components/SaveRouteModal.tsx`, `SavedRoutesDrawer.tsx`, `ExportBackupModal.tsx`, and their integration in `src/App.tsx`.
