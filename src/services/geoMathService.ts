import * as turf from "@turf/turf";
import type { RouteSplit } from "../types/route";

export function calculateDistanceKm(geometry: GeoJSON.LineString): number {
  if (!geometry || geometry.coordinates.length < 2) {
    return 0;
  }

  return turf.length(turf.feature(geometry), { units: "kilometers" });
}

export function calculateSplits(geometry: GeoJSON.LineString): RouteSplit[] {
  if (!geometry || geometry.coordinates.length < 2) {
    return [];
  }

  const line = turf.feature(geometry);
  const totalKm = turf.length(line, { units: "kilometers" });
  const wholeKilometers = Math.floor(totalKm);

  if (wholeKilometers < 1) {
    return [];
  }

  const splits: RouteSplit[] = [];
  for (let km = 1; km <= wholeKilometers; km += 1) {
    const point = turf.along(line, km, { units: "kilometers" });
    const [lng, lat] = point.geometry.coordinates;
    splits.push({
      km,
      coordinates: [lng, lat],
    });
  }

  return splits;
}

export function calculateBounds(
  geometry: GeoJSON.LineString
): [[number, number], [number, number]] | null {
  if (!geometry || geometry.coordinates.length === 0) {
    return null;
  }

  const [minLng, minLat, maxLng, maxLat] = turf.bbox(turf.feature(geometry));
  if (
    !Number.isFinite(minLng) ||
    !Number.isFinite(minLat) ||
    !Number.isFinite(maxLng) ||
    !Number.isFinite(maxLat)
  ) {
    return null;
  }

  return [
    [minLng, minLat],
    [maxLng, maxLat],
  ];
}
