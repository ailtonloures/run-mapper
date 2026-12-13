import { describe, expect, it } from "vitest";
import {
  calculateBounds,
  calculateDistanceKm,
  calculateSplits,
} from "../geoMathService";

describe("geoMathService", () => {
  it("returns 0 distance and empty splits for insufficient coordinates", () => {
    const emptyLine: GeoJSON.LineString = {
      type: "LineString",
      coordinates: [],
    };
    const singlePoint: GeoJSON.LineString = {
      type: "LineString",
      coordinates: [[-46.656, -23.588]],
    };

    expect(calculateDistanceKm(emptyLine)).toBe(0);
    expect(calculateDistanceKm(singlePoint)).toBe(0);
    expect(calculateSplits(emptyLine)).toEqual([]);
    expect(calculateSplits(singlePoint)).toEqual([]);
  });

  it("calculates distance and 1 km splits for a multi-kilometer route", () => {
    // 0.03 degrees of latitude at equator is ~3.3358 km
    const line: GeoJSON.LineString = {
      type: "LineString",
      coordinates: [
        [0, 0],
        [0, 0.03],
      ],
    };

    const distanceKm = calculateDistanceKm(line);
    expect(distanceKm).toBeGreaterThan(3.3);
    expect(distanceKm).toBeLessThan(3.4);

    const splits = calculateSplits(line);
    expect(splits).toHaveLength(3);
    expect(splits.map((s) => s.km)).toEqual([1, 2, 3]);
    for (const split of splits) {
      expect(split.coordinates[0]).toBeCloseTo(0, 5);
      expect(split.coordinates[1]).toBeGreaterThan(0);
      expect(split.coordinates[1]).toBeLessThan(0.03);
    }
  });

  it("returns no splits when total distance is under 1 km", () => {
    const shortLine: GeoJSON.LineString = {
      type: "LineString",
      coordinates: [
        [-46.656, -23.588],
        [-46.654, -23.586],
      ],
    };

    expect(calculateDistanceKm(shortLine)).toBeLessThan(1);
    expect(calculateSplits(shortLine)).toEqual([]);
  });

  it("computes bounding box and returns null for empty geometry", () => {
    const emptyLine: GeoJSON.LineString = {
      type: "LineString",
      coordinates: [],
    };
    expect(calculateBounds(emptyLine)).toBeNull();

    const line: GeoJSON.LineString = {
      type: "LineString",
      coordinates: [
        [-46.66, -23.59],
        [-46.64, -23.57],
        [-46.65, -23.58],
      ],
    };
    expect(calculateBounds(line)).toEqual([
      [-46.66, -23.59],
      [-46.64, -23.57],
    ]);
  });
});
