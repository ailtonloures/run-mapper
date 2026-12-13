---
title: Project Bootstrap, Tailwind Themes, and PWA Configuration
number: 001
priority: high
tags: [setup, pwa, theme, vite]
dependencies: []
related_prd: .agents/prds/runmapper-pwa.prd.md
status: pending
created: 2026-12-13
---

# 001 - Project Bootstrap, Tailwind Themes, and PWA Configuration

## Overview
Scaffold the Vite + React 18 + TypeScript + Tailwind CSS project in the workspace root, configure `vite-plugin-pwa` with Workbox tile caching for OpenFreeMap, add PWA icon assets, and establish the `Dark Tactical` and `Daylight Runner` theme tokens.

## Related PRD
- **Source**: [RunMapper PWA PRD](../prds/runmapper-pwa.prd.md)
- **Section Reference**: Implementation Decisions (PWA & Offline Caching, Map & Design System)

## Prerequisites
- [ ] Node.js 20+ and npm available in workspace

## Dependencies
- None

## Implementation Tasks
### 1. Package & TypeScript Setup
- [ ] Create `package.json` with dependencies (`react`, `react-dom`, `maplibre-gl`, `@turf/turf`, `dexie`, `lucide-react`, `workbox-window`) and devDependencies (`vite`, `@vitejs/plugin-react`, `vite-plugin-pwa`, `typescript`, `@types/react`, `@types/react-dom`, `tailwindcss`, `postcss`, `autoprefixer`, `vitest`, `fake-indexeddb`, `@testing-library/react`, `jsdom`)
- [ ] Create `tsconfig.json` and `tsconfig.node.json` with strict TypeScript settings and `vite-plugin-pwa/client` types
- [ ] Create `.env.example` with `VITE_ORS_API_KEY=sua_chave_opcional_openrouteservice`

### 2. PWA & Vite Configuration
- [ ] Create `vite.config.ts` configuring `@vitejs/plugin-react` and `VitePWA`:
  - `registerType: "autoUpdate"`
  - `manifest`: standalone, `name: "RunMapper PWA"`, `short_name: "RunMapper"`, `theme_color: "#090c12"`, `background_color: "#090c12"`, icons referencing `public/` SVG/PNG icons
  - `workbox.runtimeCaching`: `StaleWhileRevalidate` for `/^https:\/\/tiles\.openfreemap\.org\/.*/i` (`cacheName: "openfreemap-tiles"`, `maxEntries: 500`, `maxAgeSeconds: 2592000`)
- [ ] Create `public/icon-192.png` and `public/icon-512.png` (or valid SVG/PNG PWA icons) so `manifest.webmanifest` is complete

### 3. HTML, Styles & Theme Tokens
- [ ] Create `index.html` with mobile-first viewport (`width=device-width, initial-scale=1.0, viewport-fit=cover`), title `RunMapper PWA`, and MapLibre GL CSS import or stylesheet
- [ ] Create `tailwind.config.js` and `postcss.config.js`
- [ ] Create `src/index.css` with Tailwind directives, `100dvh` layout helpers, `font-mono tabular-nums` utilities, and CSS variables for Dark Tactical (`#090c12`, `#131823`, `#a3e635`, `#22d3ee`, `#f43f5e`, `#f59e0b`) and Daylight Runner (`#f8fafc`, `#ffffff`, `#65a30d`, `#0284c7`)
- [ ] Create minimal `src/main.tsx` and placeholder `src/App.tsx` (with Workbox registration via `virtual:pwa-register`) so `npm run build` succeeds immediately

## Acceptance Criteria
### Must Have
- [ ] `npm install` completes cleanly
- [ ] `npx tsc --noEmit` passes with zero errors
- [ ] `npm run build` generates `dist/sw.js` and `dist/manifest.webmanifest`

## Testing Requirements
```bash
npm install && npx tsc --noEmit && npm run build
```

## Rollback Plan
Remove generated `package.json`, config files, `public/`, and `src/` files if reverting to an empty workspace.
