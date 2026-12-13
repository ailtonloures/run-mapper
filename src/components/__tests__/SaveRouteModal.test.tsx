import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { db, getRouteById } from "../../db/dexie";
import type { RoutingResult } from "../../types/route";
import { SaveRouteModal } from "../SaveRouteModal";

const SAMPLE_WAYPOINTS: [number, number][] = [
  [-46.658, -23.588],
  [-46.648, -23.578],
];

const SAMPLE_ROUTING_RESULT: RoutingResult = {
  geometry: {
    type: "LineString",
    coordinates: SAMPLE_WAYPOINTS,
  },
  distanceKm: 5.12,
  elevationGainM: 38,
  splits: [{ km: 1, coordinates: [-46.655, -23.585] }],
  mode: "ORS_SNAP",
};

describe("SaveRouteModal", () => {
  beforeEach(async () => {
    await db.routes.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it("renders summary, toggles preset & custom tags, and saves route to IndexedDB", async () => {
    const onSaved = vi.fn();

    render(
      <SaveRouteModal
        isOpen={true}
        initialName="Nova Rota"
        initialTags={[]}
        actualDistanceKm={5.12}
        targetDistanceKm={5}
        elevationGainM={38}
        waypoints={SAMPLE_WAYPOINTS}
        routingResult={SAMPLE_ROUTING_RESULT}
        onClose={vi.fn()}
        onSaved={onSaved}
        onError={vi.fn()}
      />
    );

    expect(screen.getByText("5.12 km")).toBeTruthy();
    expect(screen.getByText("5.0 km")).toBeTruthy();
    expect(screen.getByText("+38 m")).toBeTruthy();

    const nameInput = screen.getByLabelText("Nome da rota");
    fireEvent.change(nameInput, { target: { value: "Ibirapuera 5K" } });

    fireEvent.click(screen.getByRole("button", { name: "#plano" }));
    fireEvent.click(screen.getByRole("button", { name: "#parque" }));

    const customTagInput = screen.getByLabelText("Adicionar tag personalizada");
    fireEvent.change(customTagInput, { target: { value: "subida" } });
    fireEvent.click(screen.getByRole("button", { name: "Adicionar" }));

    expect(screen.getByText("#subida")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledTimes(1);
    });

    const savedArg = onSaved.mock.calls[0][0] as {
      id: number;
      name: string;
      tags: string[];
    };
    expect(savedArg.name).toBe("Ibirapuera 5K");
    expect(savedArg.tags).toEqual(["#plano", "#parque", "#subida"]);

    const stored = await getRouteById(savedArg.id);
    expect(stored?.name).toBe("Ibirapuera 5K");
    expect(stored?.actualDistanceKm).toBe(5.12);
    expect(stored?.tags).toEqual(["#plano", "#parque", "#subida"]);
  });

  it("shows validation error when route name is blank", async () => {
    const onSaved = vi.fn();

    render(
      <SaveRouteModal
        isOpen={true}
        initialName=""
        initialTags={[]}
        actualDistanceKm={5.12}
        targetDistanceKm={5}
        waypoints={SAMPLE_WAYPOINTS}
        routingResult={SAMPLE_ROUTING_RESULT}
        onClose={vi.fn()}
        onSaved={onSaved}
        onError={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(screen.getByRole("alert").textContent).toContain(
      "Informe um nome para a rota."
    );
    expect(onSaved).not.toHaveBeenCalled();
  });
});
