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
import { SavedRoutesDrawer } from "../SavedRoutesDrawer";

describe("SavedRoutesDrawer", () => {
  beforeEach(async () => {
    await db.routes.clear();
  });

  afterEach(() => {
    cleanup();
  });

  async function seedRoutes() {
    await saveRoute({
      name: "Treino 5K Parque",
      targetDistanceKm: 5,
      actualDistanceKm: 5.05,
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
      splits: [],
      tags: ["#parque"],
      createdAt: new Date("2026-12-10T10:00:00.000Z"),
    });

    await saveRoute({
      name: "Rodagem 10K",
      targetDistanceKm: 10,
      actualDistanceKm: 10.12,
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
      tags: ["#plano"],
      createdAt: new Date("2026-12-12T10:00:00.000Z"),
    });

    await saveRoute({
      name: "Meia Maratona",
      targetDistanceKm: 21.1,
      actualDistanceKm: 21.15,
      waypoints: [
        [-46.67, -23.6],
        [-46.63, -23.56],
      ],
      geometry: {
        type: "LineString",
        coordinates: [
          [-46.67, -23.6],
          [-46.63, -23.56],
        ],
      },
      splits: [],
      tags: ["#longão"],
      createdAt: new Date("2026-12-13T10:00:00.000Z"),
    });
  }

  it("lists routes descending by createdAt and filters by 5K, 10K, and Meia 21K", async () => {
    await seedRoutes();

    render(
      <SavedRoutesDrawer
        isOpen={true}
        onClose={vi.fn()}
        onSelectRoute={vi.fn()}
        onNotify={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByText("Meia Maratona")).toBeTruthy();
    });

    const headings = screen
      .getAllByRole("heading", { level: 3 })
      .map((el) => el.textContent);
    expect(headings).toEqual([
      "Meia Maratona",
      "Rodagem 10K",
      "Treino 5K Parque",
    ]);

    fireEvent.click(screen.getByRole("button", { name: "5K" }));
    expect(screen.getByText("Treino 5K Parque")).toBeTruthy();
    expect(screen.queryByText("Rodagem 10K")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "10K" }));
    expect(screen.getByText("Rodagem 10K")).toBeTruthy();
    expect(screen.queryByText("Meia Maratona")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Meia 21K" }));
    expect(screen.getByText("Meia Maratona")).toBeTruthy();
    expect(screen.queryByText("Treino 5K Parque")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Todas" }));
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(3);
  });

  it("loads selected route onto map and deletes via custom ConfirmDialog", async () => {
    await seedRoutes();
    const onSelectRoute = vi.fn();
    const onRouteDeleted = vi.fn();
    const onNotify = vi.fn();

    render(
      <SavedRoutesDrawer
        isOpen={true}
        onClose={vi.fn()}
        onSelectRoute={onSelectRoute}
        onRouteDeleted={onRouteDeleted}
        onNotify={onNotify}
      />
    );

    await waitFor(() => {
      expect(screen.getByText("Treino 5K Parque")).toBeTruthy();
    });

    const openButtons = screen.getAllByRole("button", {
      name: "Abrir no Mapa",
    });
    fireEvent.click(openButtons[0]);
    expect(onSelectRoute).toHaveBeenCalledTimes(1);
    expect(onSelectRoute.mock.calls[0][0].name).toBe("Meia Maratona");

    fireEvent.click(
      screen.getByRole("button", { name: "Excluir Treino 5K Parque" })
    );

    expect(screen.getByText("Excluir rota salva?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Excluir" }));

    await waitFor(async () => {
      const remaining = await listRoutes();
      expect(remaining).toHaveLength(2);
    });

    expect(onRouteDeleted).toHaveBeenCalledTimes(1);
    expect(onNotify).toHaveBeenCalledWith(
      'Rota "Treino 5K Parque" excluída.',
      "info"
    );
  });
});
