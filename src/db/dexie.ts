import Dexie, { type Table } from "dexie";
import type { RouteSplit, RunningRoute } from "../types/route";

export class RunMapperDB extends Dexie {
  routes!: Table<RunningRoute, number>;

  constructor(databaseName = "RunMapperDB") {
    super(databaseName);
    this.version(1).stores({
      routes: "++id, name, actualDistanceKm, *tags, createdAt",
    });
  }
}

export const db = new RunMapperDB();

export type SaveRouteInput = Omit<
  RunningRoute,
  "id" | "createdAt" | "updatedAt"
> &
  Partial<Pick<RunningRoute, "id" | "createdAt" | "updatedAt">>;

export interface DatabaseBackupPayload {
  version: number;
  exportedAt: string;
  routes: RunningRoute[];
}

export interface StorageEstimateInfo {
  usageBytes: number;
  quotaBytes: number;
  usagePercent: number;
}

export async function saveRoute(route: SaveRouteInput): Promise<number> {
  const now = new Date();
  const payload: RunningRoute = {
    name: route.name,
    targetDistanceKm: route.targetDistanceKm,
    actualDistanceKm: route.actualDistanceKm,
    elevationGainM: route.elevationGainM,
    waypoints: route.waypoints,
    geometry: route.geometry,
    splits: route.splits,
    tags: route.tags,
    createdAt: route.createdAt ?? now,
    updatedAt: now,
  };

  if (route.id !== undefined) {
    payload.id = route.id;
    return db.routes.put(payload);
  }

  return db.routes.add(payload);
}

export async function listRoutes(): Promise<RunningRoute[]> {
  return db.routes.orderBy("createdAt").reverse().toArray();
}

export async function getRouteById(
  id: number
): Promise<RunningRoute | undefined> {
  return db.routes.get(id);
}

export async function deleteRoute(id: number): Promise<void> {
  await db.routes.delete(id);
}

export async function exportDatabaseJSON(): Promise<string> {
  const routes = await listRoutes();
  const backup: DatabaseBackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    routes,
  };
  return JSON.stringify(backup, null, 2);
}

function isCoordinatePair(value: unknown): value is [number, number] {
  return (
    Array.isArray(value) &&
    value.length >= 2 &&
    typeof value[0] === "number" &&
    Number.isFinite(value[0]) &&
    typeof value[1] === "number" &&
    Number.isFinite(value[1])
  );
}

function isRouteSplit(value: unknown): value is RouteSplit {
  if (!value || typeof value !== "object") {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.km === "number" &&
    Number.isFinite(candidate.km) &&
    isCoordinatePair(candidate.coordinates)
  );
}

function parseValidDate(value: unknown, fallback: Date): Date {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value;
  }
  if (typeof value === "string" || typeof value === "number") {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }
  return fallback;
}

function validateAndNormalizeRoute(
  raw: unknown,
  index: number
): Omit<RunningRoute, "id"> {
  if (!raw || typeof raw !== "object") {
    throw new Error(`Invalid route entry at index ${index}`);
  }

  const candidate = raw as Record<string, unknown>;

  if (typeof candidate.name !== "string" || candidate.name.trim() === "") {
    throw new Error(`Route at index ${index} is missing a valid name`);
  }

  if (
    typeof candidate.targetDistanceKm !== "number" ||
    !Number.isFinite(candidate.targetDistanceKm) ||
    candidate.targetDistanceKm < 0
  ) {
    throw new Error(
      `Route "${candidate.name}" has invalid targetDistanceKm`
    );
  }

  if (
    typeof candidate.actualDistanceKm !== "number" ||
    !Number.isFinite(candidate.actualDistanceKm) ||
    candidate.actualDistanceKm < 0
  ) {
    throw new Error(
      `Route "${candidate.name}" has invalid actualDistanceKm`
    );
  }

  if (
    candidate.elevationGainM !== undefined &&
    (typeof candidate.elevationGainM !== "number" ||
      !Number.isFinite(candidate.elevationGainM))
  ) {
    throw new Error(`Route "${candidate.name}" has invalid elevationGainM`);
  }

  if (
    !Array.isArray(candidate.waypoints) ||
    !candidate.waypoints.every(isCoordinatePair)
  ) {
    throw new Error(`Route "${candidate.name}" has invalid waypoints`);
  }

  const geometry = candidate.geometry as Record<string, unknown> | undefined;
  if (
    !geometry ||
    geometry.type !== "LineString" ||
    !Array.isArray(geometry.coordinates) ||
    !geometry.coordinates.every(isCoordinatePair)
  ) {
    throw new Error(`Route "${candidate.name}" has invalid LineString geometry`);
  }

  if (
    !Array.isArray(candidate.splits) ||
    !candidate.splits.every(isRouteSplit)
  ) {
    throw new Error(`Route "${candidate.name}" has invalid splits`);
  }

  if (
    !Array.isArray(candidate.tags) ||
    !candidate.tags.every((tag) => typeof tag === "string")
  ) {
    throw new Error(`Route "${candidate.name}" has invalid tags`);
  }

  const now = new Date();
  const createdAt = parseValidDate(candidate.createdAt, now);
  const updatedAt = parseValidDate(candidate.updatedAt, createdAt);

  return {
    name: candidate.name.trim(),
    targetDistanceKm: candidate.targetDistanceKm,
    actualDistanceKm: candidate.actualDistanceKm,
    elevationGainM: candidate.elevationGainM,
    waypoints: candidate.waypoints.map(([lng, lat]) => [lng, lat]),
    geometry: {
      type: "LineString",
      coordinates: geometry.coordinates.map((coord) => [...coord]),
    },
    splits: candidate.splits.map((split) => ({
      km: split.km,
      coordinates: [split.coordinates[0], split.coordinates[1]],
    })),
    tags: [...candidate.tags],
    createdAt,
    updatedAt,
  };
}

export async function importDatabaseJSON(jsonString: string): Promise<number> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonString);
  } catch {
    throw new Error("Invalid JSON backup file");
  }

  if (!parsed || typeof parsed !== "object") {
    throw new Error("Backup JSON must be an object");
  }

  const payload = parsed as Record<string, unknown>;
  if (!Array.isArray(payload.routes)) {
    throw new Error("Backup JSON must contain a 'routes' array");
  }

  const normalizedRoutes = payload.routes.map((entry, index) =>
    validateAndNormalizeRoute(entry, index)
  );

  if (normalizedRoutes.length === 0) {
    return 0;
  }

  await db.routes.bulkAdd(normalizedRoutes);
  return normalizedRoutes.length;
}

export async function getStorageEstimate(): Promise<StorageEstimateInfo> {
  if (
    typeof navigator === "undefined" ||
    !navigator.storage ||
    typeof navigator.storage.estimate !== "function"
  ) {
    return {
      usageBytes: 0,
      quotaBytes: 0,
      usagePercent: 0,
    };
  }

  try {
    const estimate = await navigator.storage.estimate();
    const usageBytes = estimate.usage ?? 0;
    const quotaBytes = estimate.quota ?? 0;
    const usagePercent =
      quotaBytes > 0 ? Math.min(100, (usageBytes / quotaBytes) * 100) : 0;

    return {
      usageBytes,
      quotaBytes,
      usagePercent,
    };
  } catch {
    return {
      usageBytes: 0,
      quotaBytes: 0,
      usagePercent: 0,
    };
  }
}
