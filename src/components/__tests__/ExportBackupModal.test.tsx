import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { db, listRoutes, saveRoute } from "../../db/dexie";
import * as exportService from "../../services/exportService";
import type { RoutingResult } from "../../types/route";
import { ExportBackupModal } from "../ExportBackupModal";

const ACTIVE_ROUTING_RESULT: RoutingResult = {
  geometry: {
    type: "LineString",
    coordinates: [
      [-46.658, -23.588],
      [-46.648, -23.578],
    ],
  },
  distanceKm: 4.5,
  splits: [],
  mode: "ORS_SNAP",
};

describe("ExportBackupModal", () => {
  beforeEach(async () => {
    await db.routes.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("displays storage meter, GPX 1.1 preview, and downloads .gpx and .json backup", async () => {
    const downloadSpy = vi
      .spyOn(exportService, "downloadFile")
      .mockImplementation(() => {});

    await saveRoute({
      name: "Rota Salva Teste",
      targetDistanceKm: 10,
      actualDistanceKm: 10,
      waypoints: [
        [-46.658, -23.588],
        [-46.648, -23.578],
      ],
      geometry: ACTIVE_ROUTING_RESULT.geometry,
      splits: [],
      tags: [],
    });

    const onNotify = vi.fn();

    render(
      <ExportBackupModal
        isOpen={true}
        activeRouteName="Parque Villa-Lobos"
        activeRoutingResult={ACTIVE_ROUTING_RESULT}
        onClose={vi.fn()}
        onNotify={onNotify}
      />
    );

    await waitFor(() => {
      expect(screen.getByTestId("gpx-preview").textContent).toContain(
        "<name>Parque Villa-Lobos</name>"
      );
    });

    expect(screen.getByTestId("storage-usage-text")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Baixar .GPX" }));
    expect(downloadSpy).toHaveBeenCalledWith(
      expect.stringContaining('<gpx version="1.1"'),
      "parque-villa-lobos.gpx",
      "application/gpx+xml"
    );

    fireEvent.click(screen.getByRole("button", { name: "Backup .JSON" }));
    await waitFor(() => {
      expect(downloadSpy).toHaveBeenCalledWith(
        expect.stringContaining("Rota Salva Teste"),
        expect.stringMatching(/^runmapper-backup-\d{4}-\d{2}-\d{2}\.json$/),
        "application/json"
      );
    });
  });

  it("imports routes from a .json backup file and notifies user", async () => {
    const onNotify = vi.fn();

    render(
      <ExportBackupModal
        isOpen={true}
        activeRouteName="Nova Rota"
        activeRoutingResult={{
          geometry: { type: "LineString", coordinates: [] },
          distanceKm: 0,
          splits: [],
          mode: "OFFLINE_DIRECT",
        }}
        onClose={vi.fn()}
        onNotify={onNotify}
      />
    );

    const backupPayload = JSON.stringify({
      version: 1,
      exportedAt: "2026-12-13T12:00:00.000Z",
      routes: [
        {
          name: "Rota Restaurada",
          targetDistanceKm: 10,
          actualDistanceKm: 9.95,
          waypoints: [
            [-46.658, -23.588],
            [-46.648, -23.578],
          ],
          geometry: {
            type: "LineString",
            coordinates: [
              [-46.658, -23.588],
              [-46.648, -23.578],
            ],
          },
          splits: [{ km: 1, coordinates: [-46.655, -23.585] }],
          tags: ["#plano"],
          createdAt: "2026-12-12T09:00:00.000Z",
          updatedAt: "2026-12-12T09:00:00.000Z",
        },
      ],
    });

    const fileInput = screen.getByLabelText("Restaurar .JSON");
    const file = new File([backupPayload], "backup.json", {
      type: "application/json",
    });
    Object.defineProperty(file, "text", {
      value: async () => backupPayload,
    });

    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(async () => {
      const routes = await listRoutes();
      expect(routes).toHaveLength(1);
      expect(routes[0].name).toBe("Rota Restaurada");
    });

    expect(onNotify).toHaveBeenCalledWith(
      "1 rota restaurada com sucesso.",
      "success"
    );
  });
});
