import * as turf from "@turf/turf";
import type { RoutingResult } from "../types/route";
import { calculateDistanceKm, calculateSplits } from "./geoMathService";

const ORS_DIRECTIONS_URL =
  "https://api.openrouteservice.org/v2/directions/foot-running/geojson";

export interface ComputeRouteOptions {
  snapToRoads?: boolean;
  apiKey?: string;
  signal?: AbortSignal;
}

interface OrsFeature {
  geometry?: {
    type?: string;
    coordinates?: number[][];
  };
  properties?: {
    ascent?: number;
    summary?: {
      ascent?: number;
      distance?: number;
    };
  };
}

interface OrsGeoJsonResponse {
  features?: OrsFeature[];
}

function buildDirectFallback(
  waypoints: [number, number][],
  fallbackReason: string
): RoutingResult {
  const line = turf.lineString(waypoints);
  const geometry = line.geometry;

  return {
    geometry,
    distanceKm: calculateDistanceKm(geometry),
    splits: calculateSplits(geometry),
    mode: "OFFLINE_DIRECT",
    fallbackReason,
  };
}

function extractElevationGainM(feature: OrsFeature): number | undefined {
  const rawAscent =
    feature.properties?.ascent ?? feature.properties?.summary?.ascent;

  if (typeof rawAscent === "number" && Number.isFinite(rawAscent)) {
    return Math.round(rawAscent);
  }

  return undefined;
}

export async function computeRoute(
  waypoints: [number, number][],
  options: ComputeRouteOptions = {}
): Promise<RoutingResult> {
  if (waypoints.length < 2) {
    return {
      geometry: {
        type: "LineString",
        coordinates: waypoints.length === 1 ? [waypoints[0]] : [],
      },
      distanceKm: 0,
      splits: [],
      mode: "OFFLINE_DIRECT",
      fallbackReason: "insufficient_waypoints",
    };
  }

  const snapToRoads = options.snapToRoads ?? true;
  if (!snapToRoads) {
    return buildDirectFallback(waypoints, "snap_disabled");
  }

  const isOnline = typeof navigator !== "undefined" ? navigator.onLine : true;
  if (!isOnline) {
    return buildDirectFallback(waypoints, "offline");
  }

  const apiKey = (
    options.apiKey ??
    import.meta.env.VITE_ORS_API_KEY ??
    ""
  ).trim();
  if (!apiKey) {
    return buildDirectFallback(waypoints, "missing_api_key");
  }

  try {
    const response = await fetch(ORS_DIRECTIONS_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: apiKey,
      },
      body: JSON.stringify({
        coordinates: waypoints,
        elevation: true,
        instructions: false,
        preference: "recommended",
      }),
      signal: options.signal,
    });

    if (!response.ok) {
      return buildDirectFallback(waypoints, `ors_http_${response.status}`);
    }

    const data = (await response.json()) as OrsGeoJsonResponse;
    const feature = data.features?.[0];
    const coords = feature?.geometry?.coordinates;

    if (
      feature?.geometry?.type !== "LineString" ||
      !Array.isArray(coords) ||
      coords.length < 2
    ) {
      return buildDirectFallback(waypoints, "invalid_ors_response");
    }

    const geometry: GeoJSON.LineString = {
      type: "LineString",
      coordinates: coords,
    };

    return {
      geometry,
      distanceKm: calculateDistanceKm(geometry),
      elevationGainM: extractElevationGainM(feature),
      splits: calculateSplits(geometry),
      mode: "ORS_SNAP",
    };
  } catch (error) {
    const reason =
      error instanceof Error && error.name === "AbortError"
        ? "request_aborted"
        : "ors_fetch_failed";
    return buildDirectFallback(waypoints, reason);
  }
}
