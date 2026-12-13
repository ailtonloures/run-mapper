---
title: Core Types, IndexedDB (Dexie), Geospatial, Routing, and Export Services
number: 002
priority: high
tags: [database, geospatial, routing, export, testing]
dependencies: [001-project-bootstrap-and-pwa.spec.md]
related_prd: .agents/prds/runmapper-pwa.prd.md
status: pending
created: 2026-12-13
---

# 002 - Core Types, IndexedDB (Dexie), Geospatial, Routing, and Export Services

## Overview
Implement the data contracts, Dexie.js IndexedDB v1 database (`RunMapperDB`), `@turf/turf` geospatial math service, OpenRouteService + offline fallback routing service, GPX 1.1 / JSON export service, and comprehensive Vitest unit tests.

## Related PRD
- **Source**: [RunMapper PWA PRD](../prds/runmapper-pwa.prd.md)
- **Section Reference**: Implementation Decisions (Local-First Persistence, Routing & Offline Fallback, Geospatial Math)

## Prerequisites
- [ ] `001-project-bootstrap-and-pwa.spec.md` completed (`npm install` and build working)

## Dependencies
- `001-project-bootstrap-and-pwa.spec.md` - Project setup, dependencies, and Vitest configuration

## Implementation Tasks
### 1. Domain Types
- [ ] Create `src/types/route.ts` with `ThemeMode`, `RouteSplit`, `RoutingMode` (`"ORS_SNAP" | "OFFLINE_DIRECT"`), `RoutingResult`, and `RunningRoute`

### 2. Local Database (`src/db/dexie.ts`)
- [ ] Create `RunMapperDB` extending `Dexie` (version 1) with store `routes: "++id, name, actualDistanceKm, *tags, createdAt"`
- [ ] Implement `saveRoute`, `listRoutes`, `deleteRoute`, `getRouteById`, `exportDatabaseJSON`, `importDatabaseJSON` (validating parsed structure and restoring dates), and `getStorageEstimate`

### 3. Geospatial & Routing Services
- [ ] Create `src/services/geoMathService.ts` using `@turf/turf`:
  - `calculateDistanceKm(geometry: GeoJSON.LineString): number`
  - `calculateSplits(geometry: GeoJSON.LineString): RouteSplit[]` (`1k`, `2k`, ... via `turf.along`)
  - `calculateBounds(geometry: GeoJSON.LineString): [[number, number], [number, number]] | null` (`turf.bbox`)
- [ ] Create `src/services/routingService.ts`:
  - Online: `POST https://api.openrouteservice.org/v2/directions/foot-running/geojson` with `Authorization: import.meta.env.VITE_ORS_API_KEY` and `{ coordinates, elevation: true, instructions: false, preference: "recommended" }`
  - Offline/Fallback (`mode: "OFFLINE_DIRECT"`): triggered if `waypoints.length < 2` (returns empty), `!navigator.onLine`, `VITE_ORS_API_KEY` is missing, Snap is OFF, or fetch fails; uses `turf.lineString(waypoints)` + `geoMathService`

### 4. Export Service
- [ ] Create `src/services/exportService.ts`:
  - `generateGPX(route)` generating valid GPX 1.1 XML (`<gpx version="1.1" creator="RunMapper PWA">`) with `<trk><name>...</name><trkseg><trkpt lat="..." lon="...">...</trkpt></trkseg></trk>` and proper XML escaping
  - `downloadFile(content, filename, mimeType)` helper

### 5. Unit Tests
- [ ] Add Vitest unit tests in `src/services/__tests__/` and `src/db/__tests__/` covering `geoMathService`, `routingService` (offline fallback & mocked ORS), `exportService` (GPX 1.1 XML), and `dexie` (CRUD + JSON backup/restore via `fake-indexeddb`)

## Acceptance Criteria
### Must Have
- [ ] `npx tsc --noEmit` passes
- [ ] `npx vitest run` passes all unit tests
- [ ] Routing works cleanly without `VITE_ORS_API_KEY`

## Testing Requirements
```bash
npx tsc --noEmit && npx vitest run
```

## Rollback Plan
Delete `src/types/route.ts`, `src/db/dexie.ts`, `src/services/*`, and associated test files.
