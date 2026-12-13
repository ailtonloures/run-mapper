import { useCallback, useEffect, useRef } from "react";
import maplibregl from "maplibre-gl";
import type { RouteSplit, ThemeMode } from "../types/route";

export const MAP_STYLES: Record<ThemeMode, string> = {
  dark: "https://tiles.openfreemap.org/styles/dark",
  light: "https://tiles.openfreemap.org/styles/liberty",
};

const ROUTE_SOURCE_ID = "runmapper-route-source";
const ROUTE_CASING_LAYER_ID = "runmapper-route-casing";
const ROUTE_LINE_LAYER_ID = "runmapper-route-line";

const DEFAULT_CENTER: [number, number] = [-46.6333, -23.5505];
const DEFAULT_ZOOM = 13;

export interface MapCanvasProps {
  theme: ThemeMode;
  waypoints: [number, number][];
  geometry: GeoJSON.LineString;
  splits: RouteSplit[];
  boundsToFit?: [[number, number], [number, number]] | null;
  fitBoundsVersion?: number;
  userLocation?: [number, number] | null;
  centerTarget?: [number, number] | null;
  centerVersion?: number;
  onMapClick: (coordinates: [number, number]) => void;
}

function getRouteFeature(
  geometry: GeoJSON.LineString
): GeoJSON.Feature<GeoJSON.LineString> {
  return {
    type: "Feature",
    properties: {},
    geometry:
      geometry.coordinates.length >= 2
        ? geometry
        : { type: "LineString", coordinates: [] },
  };
}

function createWaypointElement(
  index: number,
  total: number,
  theme: ThemeMode
): HTMLDivElement {
  const isFinal = index === total - 1;
  const isStart = index === 0 && total > 1;

  const element = document.createElement("div");
  element.dataset.testid = isFinal
    ? "waypoint-marker-final"
    : "waypoint-marker";
  element.style.borderRadius = "9999px";
  element.style.boxSizing = "border-box";
  element.style.pointerEvents = "none";

  if (isFinal) {
    element.style.width = "16px";
    element.style.height = "16px";
    element.style.backgroundColor = theme === "dark" ? "#f43f5e" : "#e11d48";
    element.style.border = "2.5px solid #ffffff";
    element.style.boxShadow = "0 2px 8px rgba(0, 0, 0, 0.45)";
  } else if (isStart) {
    element.style.width = "14px";
    element.style.height = "14px";
    element.style.backgroundColor = theme === "dark" ? "#a3e635" : "#65a30d";
    element.style.border = "2px solid #ffffff";
    element.style.boxShadow = "0 2px 6px rgba(0, 0, 0, 0.4)";
  } else {
    element.style.width = "10px";
    element.style.height = "10px";
    element.style.backgroundColor = theme === "dark" ? "#090c12" : "#ffffff";
    element.style.border = `2px solid ${theme === "dark" ? "#a3e635" : "#65a30d"}`;
    element.style.boxShadow = "0 1px 4px rgba(0, 0, 0, 0.35)";
  }

  return element;
}

function createSplitBadgeElement(km: number, theme: ThemeMode): HTMLDivElement {
  const badge = document.createElement("div");
  badge.dataset.testid = `split-badge-${km}k`;
  badge.textContent = `${km}k`;
  badge.style.padding = "2px 6px";
  badge.style.borderRadius = "9999px";
  badge.style.fontFamily =
    'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace';
  badge.style.fontVariantNumeric = "tabular-nums";
  badge.style.fontSize = "11px";
  badge.style.fontWeight = "700";
  badge.style.lineHeight = "1.2";
  badge.style.pointerEvents = "none";
  badge.style.backgroundColor = theme === "dark" ? "#22d3ee" : "#0284c7";
  badge.style.color = theme === "dark" ? "#090c12" : "#ffffff";
  badge.style.border =
    theme === "dark"
      ? "1.5px solid #090c12"
      : "1.5px solid #ffffff";
  badge.style.boxShadow = "0 2px 6px rgba(0, 0, 0, 0.35)";

  return badge;
}

function createUserLocationElement(): HTMLDivElement {
  const wrapper = document.createElement("div");
  wrapper.dataset.testid = "user-location-marker";
  wrapper.style.width = "18px";
  wrapper.style.height = "18px";
  wrapper.style.borderRadius = "9999px";
  wrapper.style.backgroundColor = "rgba(56, 189, 248, 0.28)";
  wrapper.style.display = "flex";
  wrapper.style.alignItems = "center";
  wrapper.style.justifyContent = "center";
  wrapper.style.pointerEvents = "none";

  const dot = document.createElement("div");
  dot.style.width = "10px";
  dot.style.height = "10px";
  dot.style.borderRadius = "9999px";
  dot.style.backgroundColor = "#38bdf8";
  dot.style.border = "2px solid #ffffff";
  dot.style.boxShadow = "0 1px 6px rgba(0, 0, 0, 0.45)";
  wrapper.appendChild(dot);

  return wrapper;
}

export function MapCanvas({
  theme,
  waypoints,
  geometry,
  splits,
  boundsToFit = null,
  fitBoundsVersion = 0,
  userLocation = null,
  centerTarget = null,
  centerVersion = 0,
  onMapClick,
}: MapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const waypointMarkersRef = useRef<maplibregl.Marker[]>([]);
  const splitMarkersRef = useRef<maplibregl.Marker[]>([]);
  const userLocationMarkerRef = useRef<maplibregl.Marker | null>(null);

  const onMapClickRef = useRef(onMapClick);
  onMapClickRef.current = onMapClick;

  const geometryRef = useRef(geometry);
  geometryRef.current = geometry;

  const themeRef = useRef(theme);
  themeRef.current = theme;

  const appliedStyleThemeRef = useRef<ThemeMode>(theme);

  const syncRouteLayers = useCallback(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) {
      return;
    }

    const activeTheme = themeRef.current;
    const lineColor = activeTheme === "dark" ? "#a3e635" : "#65a30d";
    const casingColor = activeTheme === "dark" ? "#090c12" : "#ffffff";
    const feature = getRouteFeature(geometryRef.current);

    const existingSource = map.getSource(ROUTE_SOURCE_ID) as
      | maplibregl.GeoJSONSource
      | undefined;

    if (existingSource) {
      existingSource.setData(feature);
    } else {
      map.addSource(ROUTE_SOURCE_ID, {
        type: "geojson",
        data: feature,
      });
    }

    if (!map.getLayer(ROUTE_CASING_LAYER_ID)) {
      map.addLayer({
        id: ROUTE_CASING_LAYER_ID,
        type: "line",
        source: ROUTE_SOURCE_ID,
        layout: {
          "line-cap": "round",
          "line-join": "round",
        },
        paint: {
          "line-color": casingColor,
          "line-width": 8,
          "line-opacity": 0.75,
        },
      });
    } else {
      map.setPaintProperty(ROUTE_CASING_LAYER_ID, "line-color", casingColor);
    }

    if (!map.getLayer(ROUTE_LINE_LAYER_ID)) {
      map.addLayer({
        id: ROUTE_LINE_LAYER_ID,
        type: "line",
        source: ROUTE_SOURCE_ID,
        layout: {
          "line-cap": "round",
          "line-join": "round",
        },
        paint: {
          "line-color": lineColor,
          "line-width": 4.5,
          "line-opacity": 0.95,
        },
      });
    } else {
      map.setPaintProperty(ROUTE_LINE_LAYER_ID, "line-color", lineColor);
    }
  }, []);

  // Initialize MapLibre GL JS instance once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    const map = new maplibregl.Map({
      container,
      style: MAP_STYLES[themeRef.current],
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
    });

    appliedStyleThemeRef.current = themeRef.current;
    mapRef.current = map;

    map.getCanvas().style.cursor = "crosshair";

    const handleStyleLoad = () => {
      syncRouteLayers();
    };

    const handleMapClick = (event: maplibregl.MapMouseEvent) => {
      onMapClickRef.current([event.lngLat.lng, event.lngLat.lat]);
    };

    map.on("style.load", handleStyleLoad);
    map.on("click", handleMapClick);

    return () => {
      map.off("style.load", handleStyleLoad);
      map.off("click", handleMapClick);

      waypointMarkersRef.current.forEach((marker) => marker.remove());
      waypointMarkersRef.current = [];
      splitMarkersRef.current.forEach((marker) => marker.remove());
      splitMarkersRef.current = [];
      userLocationMarkerRef.current?.remove();
      userLocationMarkerRef.current = null;

      map.remove();
      mapRef.current = null;
    };
  }, [syncRouteLayers]);

  // Switch map style when theme changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || appliedStyleThemeRef.current === theme) {
      return;
    }

    appliedStyleThemeRef.current = theme;
    map.setStyle(MAP_STYLES[theme]);
  }, [theme]);

  // Update GeoJSON route polyline when geometry or theme changes
  useEffect(() => {
    syncRouteLayers();
  }, [geometry, theme, syncRouteLayers]);

  // Sync waypoint markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }

    waypointMarkersRef.current.forEach((marker) => marker.remove());
    waypointMarkersRef.current = waypoints.map((coords, index) => {
      const element = createWaypointElement(index, waypoints.length, theme);
      return new maplibregl.Marker({ element, anchor: "center" })
        .setLngLat(coords)
        .addTo(map);
    });
  }, [waypoints, theme]);

  // Sync 1 km split badges
  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }

    splitMarkersRef.current.forEach((marker) => marker.remove());
    splitMarkersRef.current = splits.map((split) => {
      const element = createSplitBadgeElement(split.km, theme);
      return new maplibregl.Marker({ element, anchor: "center" })
        .setLngLat(split.coordinates)
        .addTo(map);
    });
  }, [splits, theme]);

  // Fit bounds when a saved route is loaded
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !boundsToFit || fitBoundsVersion === 0) {
      return;
    }

    map.fitBounds(boundsToFit, {
      padding: { top: 190, bottom: 140, left: 48, right: 48 },
      maxZoom: 16,
      duration: 700,
    });
  }, [boundsToFit, fitBoundsVersion]);

  // Sync user GPS location marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }

    userLocationMarkerRef.current?.remove();
    userLocationMarkerRef.current = null;

    if (!userLocation) {
      return;
    }

    userLocationMarkerRef.current = new maplibregl.Marker({
      element: createUserLocationElement(),
      anchor: "center",
    })
      .setLngLat(userLocation)
      .addTo(map);
  }, [userLocation]);

  // Center map on requested coordinates (e.g. user geolocation)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !centerTarget || centerVersion === 0) {
      return;
    }

    if (typeof map.flyTo === "function") {
      map.flyTo({
        center: centerTarget,
        zoom: 14,
        duration: 900,
      });
    }
  }, [centerTarget, centerVersion]);

  return (
    <div
      ref={containerRef}
      data-testid="map-canvas"
      className="w-full h-[100dvh] relative select-none"
      aria-label="Mapa interativo de planejamento de corrida"
    />
  );
}
