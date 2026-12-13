import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { PlannerDock } from "../PlannerDock";

describe("PlannerDock", () => {
  afterEach(() => {
    cleanup();
  });

  it("disables undo, clear, and save when no waypoints exist", () => {
    render(
      <PlannerDock
        waypointsCount={0}
        snapToRoads={true}
        isOnline={true}
        routingMode="OFFLINE_DIRECT"
        isRouting={false}
        onToggleSnap={vi.fn()}
        onUndo={vi.fn()}
        onRequestClear={vi.fn()}
        onSaveRoute={vi.fn()}
      />
    );

    expect(
      (screen.getByRole("button", { name: "Desfazer" }) as HTMLButtonElement)
        .disabled
    ).toBe(true);
    expect(
      (screen.getByRole("button", { name: "Limpar" }) as HTMLButtonElement)
        .disabled
    ).toBe(true);
    expect(
      (
        screen.getByRole("button", {
          name: "Salvar Rota",
        }) as HTMLButtonElement
      ).disabled
    ).toBe(true);
  });

  it("shows warning indicator when offline or in OFFLINE_DIRECT fallback with snap enabled", () => {
    render(
      <PlannerDock
        waypointsCount={3}
        snapToRoads={true}
        isOnline={false}
        routingMode="OFFLINE_DIRECT"
        isRouting={false}
        onToggleSnap={vi.fn()}
        onUndo={vi.fn()}
        onRequestClear={vi.fn()}
        onSaveRoute={vi.fn()}
      />
    );

    const statusBadge = screen.getByTestId("network-routing-status");
    expect(statusBadge.textContent).toContain("Offline");
    expect(statusBadge.className).toContain("text-warning");
  });

  it("triggers Snap toggle, Undo, Clear, and Save callbacks", () => {
    const onToggleSnap = vi.fn();
    const onUndo = vi.fn();
    const onRequestClear = vi.fn();
    const onSaveRoute = vi.fn();

    render(
      <PlannerDock
        waypointsCount={2}
        snapToRoads={true}
        isOnline={true}
        routingMode="ORS_SNAP"
        isRouting={false}
        onToggleSnap={onToggleSnap}
        onUndo={onUndo}
        onRequestClear={onRequestClear}
        onSaveRoute={onSaveRoute}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /Snap: ON/i }));
    expect(onToggleSnap).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Desfazer" }));
    expect(onUndo).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Limpar" }));
    expect(onRequestClear).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Salvar Rota" }));
    expect(onSaveRoute).toHaveBeenCalledTimes(1);
  });
});
