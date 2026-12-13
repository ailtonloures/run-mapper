import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import {
  db,
  deleteRoute,
  exportDatabaseJSON,
  getRouteById,
  getStorageEstimate,
  importDatabaseJSON,
  listRoutes,
  saveRoute,
} from "../dexie";

describe("RunMapperDB (dexie)", () => {
  beforeEach(async () => {
    await db.routes.clear();
  });

  it("saves, retrieves, lists in descending createdAt order, and deletes routes", async () => {
    const olderDate = new Date("2026-12-10T08:00:00.000Z");
    const newerDate = new Date("2026-12-13T08:00:00.000Z");

    const id1 = await saveRoute({
      name: "Treino 5K",
      targetDistanceKm: 5,
      actualDistanceKm: 5.04,
      waypoints: [
        [-46.658, -23.587],
        [-46.648, -23.577],
      ],
      geometry: {
        type: "LineString",
        coordinates: [
          [-46.658, -23.587],
          [-46.648, -23.577],
        ],
      },
      splits: [{ km: 1, coordinates: [-46.655, -23.584] }],
      tags: ["#plano"],
      createdAt: olderDate,
    });

    const id2 = await saveRoute({
      name: "Longão 21K",
      targetDistanceKm: 21.1,
      actualDistanceKm: 21.15,
      waypoints: [
        [-46.66, -23.59],
        [-46.64, -23.57],
      ],
      geometry: {
        type: "LineString",
        coordinates: [
          [-46.66, -23.59],
          [-46.64, -23.57],
        ],
      },
      splits: [],
      tags: ["#longão"],
      createdAt: newerDate,
    });

    const fetched = await getRouteById(id1);
    expect(fetched?.name).toBe("Treino 5K");

    const routes = await listRoutes();
    expect(routes).toHaveLength(2);
    expect(routes[0].id).toBe(id2);
    expect(routes[1].id).toBe(id1);

    await deleteRoute(id1);
    expect(await getRouteById(id1)).toBeUndefined();
    expect(await listRoutes()).toHaveLength(1);
  });

  it("exports and imports JSON backup while restoring Date instances", async () => {
    await saveRoute({
      name: "Parque 10K",
      targetDistanceKm: 10,
      actualDistanceKm: 10.02,
      elevationGainM: 42,
      waypoints: [
        [-46.658, -23.587],
        [-46.648, -23.577],
      ],
      geometry: {
        type: "LineString",
        coordinates: [
          [-46.658, -23.587],
          [-46.648, -23.577],
        ],
      },
      splits: [{ km: 1, coordinates: [-46.655, -23.584] }],
      tags: ["#parque"],
      createdAt: new Date("2026-12-12T10:00:00.000Z"),
    });

    const json = await exportDatabaseJSON();
    await db.routes.clear();
    expect(await listRoutes()).toHaveLength(0);

    const importedCount = await importDatabaseJSON(json);
    expect(importedCount).toBe(1);

    const restored = await listRoutes();
    expect(restored).toHaveLength(1);
    expect(restored[0].name).toBe("Parque 10K");
    expect(restored[0].elevationGainM).toBe(42);
    expect(restored[0].createdAt).toBeInstanceOf(Date);
    expect(restored[0].updatedAt).toBeInstanceOf(Date);
    expect(restored[0].createdAt.toISOString()).toBe(
      "2026-12-12T10:00:00.000Z"
    );
  });

  it("rejects malformed JSON backups", async () => {
    await expect(importDatabaseJSON("not-json")).rejects.toThrow(
      "Invalid JSON backup file"
    );
    await expect(importDatabaseJSON(JSON.stringify({}))).rejects.toThrow(
      "Backup JSON must contain a 'routes' array"
    );
    await expect(
      importDatabaseJSON(
        JSON.stringify({
          routes: [{ name: "" }],
        })
      )
    ).rejects.toThrow("missing a valid name");
  });

  it("returns storage estimate safely", async () => {
    const estimate = await getStorageEstimate();
    expect(estimate.usageBytes).toBeGreaterThanOrEqual(0);
    expect(estimate.quotaBytes).toBeGreaterThanOrEqual(0);
    expect(estimate.usagePercent).toBeGreaterThanOrEqual(0);
  });
});
