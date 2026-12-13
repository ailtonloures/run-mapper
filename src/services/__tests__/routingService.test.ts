import { afterEach, describe, expect, it, vi } from "vitest";
import { computeRoute } from "../routingService";

describe("routingService", () => {
  const sampleWaypoints: [number, number][] = [
    [-46.658, -23.587],
    [-46.648, -23.577],
  ];

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("returns empty OFFLINE_DIRECT result when fewer than 2 waypoints", async () => {
    const result = await computeRoute([[-46.658, -23.587]]);
    expect(result.mode).toBe("OFFLINE_DIRECT");
    expect(result.distanceKm).toBe(0);
    expect(result.splits).toEqual([]);
    expect(result.fallbackReason).toBe("insufficient_waypoints");
  });

  it("falls back to OFFLINE_DIRECT when Snap is disabled", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    const result = await computeRoute(sampleWaypoints, {
      snapToRoads: false,
      apiKey: "test-key",
    });

    expect(result.mode).toBe("OFFLINE_DIRECT");
    expect(result.fallbackReason).toBe("snap_disabled");
    expect(result.distanceKm).toBeGreaterThan(1);
    expect(result.splits.length).toBeGreaterThanOrEqual(1);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("falls back to OFFLINE_DIRECT when navigator is offline", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);

    const result = await computeRoute(sampleWaypoints, {
      snapToRoads: true,
      apiKey: "test-key",
    });

    expect(result.mode).toBe("OFFLINE_DIRECT");
    expect(result.fallbackReason).toBe("offline");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("falls back to OFFLINE_DIRECT when API key is missing", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);

    const result = await computeRoute(sampleWaypoints, {
      snapToRoads: true,
      apiKey: "",
    });

    expect(result.mode).toBe("OFFLINE_DIRECT");
    expect(result.fallbackReason).toBe("missing_api_key");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("falls back to OFFLINE_DIRECT when ORS fetch fails", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("Network error"))
    );

    const result = await computeRoute(sampleWaypoints, {
      snapToRoads: true,
      apiKey: "test-key",
    });

    expect(result.mode).toBe("OFFLINE_DIRECT");
    expect(result.fallbackReason).toBe("ors_fetch_failed");
    expect(result.distanceKm).toBeGreaterThan(1);
  });

  it("uses ORS_SNAP when online with API key and valid ORS response", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        features: [
          {
            geometry: {
              type: "LineString",
              coordinates: [
                [-46.658, -23.587, 760],
                [-46.653, -23.582, 772],
                [-46.648, -23.577, 785],
              ],
            },
            properties: {
              ascent: 24.6,
            },
          },
        ],
      }),
    });
    vi.stubGlobal("fetch", mockFetch);

    const result = await computeRoute(sampleWaypoints, {
      snapToRoads: true,
      apiKey: "ors-secret-key",
    });

    expect(mockFetch).toHaveBeenCalledWith(
      "https://api.openrouteservice.org/v2/directions/foot-running/geojson",
      expect.objectContaining({
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "ors-secret-key",
        },
        body: JSON.stringify({
          coordinates: sampleWaypoints,
          elevation: true,
          instructions: false,
          preference: "recommended",
        }),
      })
    );

    expect(result.mode).toBe("ORS_SNAP");
    expect(result.elevationGainM).toBe(25);
    expect(result.distanceKm).toBeGreaterThan(1);
    expect(result.splits).toHaveLength(1);
    expect(result.splits[0].km).toBe(1);
  });
});
