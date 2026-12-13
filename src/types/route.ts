export type ThemeMode = "dark" | "light";

export interface RouteSplit {
  km: number;
  coordinates: [number, number];
}

export type RoutingMode = "ORS_SNAP" | "OFFLINE_DIRECT";

export interface RoutingResult {
  geometry: GeoJSON.LineString;
  distanceKm: number;
  elevationGainM?: number;
  splits: RouteSplit[];
  mode: RoutingMode;
  fallbackReason?: string;
}

export interface RunningRoute {
  id?: number;
  name: string;
  targetDistanceKm: number;
  actualDistanceKm: number;
  elevationGainM?: number;
  waypoints: [number, number][];
  geometry: GeoJSON.LineString;
  splits: RouteSplit[];
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
}
