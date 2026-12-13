import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { GoalHudCard } from "../GoalHudCard";

describe("GoalHudCard", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders distance readout, completion percentage, and progress bar width", () => {
    render(
      <GoalHudCard
        routeName="Parque Ibirapuera"
        actualDistanceKm={5.25}
        targetDistanceKm={10}
        elevationGainM={42}
        theme="dark"
        onToggleTheme={vi.fn()}
        onTargetDistanceChange={vi.fn()}
        onOpenSavedRoutes={vi.fn()}
        onOpenExport={vi.fn()}
      />
    );

    expect(screen.getByTestId("distance-readout").textContent).toBe(
      "5.25 / 10.0 km"
    );
    expect(screen.getByTestId("completion-percentage").textContent).toBe("53%");
    expect(screen.getByTestId("goal-progress-fill").style.width).toBe("52.5%");
    expect(screen.getByText("+42m")).toBeTruthy();
    expect(screen.getByText("Parque Ibirapuera")).toBeTruthy();
  });

  it("updates goal when clicking preset chips (5K, 10K, 15K, 21.1K) and custom input", () => {
    const onTargetDistanceChange = vi.fn();

    render(
      <GoalHudCard
        routeName="Nova Rota"
        actualDistanceKm={2}
        targetDistanceKm={10}
        theme="dark"
        onToggleTheme={vi.fn()}
        onTargetDistanceChange={onTargetDistanceChange}
        onOpenSavedRoutes={vi.fn()}
        onOpenExport={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "5K" }));
    expect(onTargetDistanceChange).toHaveBeenCalledWith(5);

    fireEvent.click(screen.getByRole("button", { name: "21.1K" }));
    expect(onTargetDistanceChange).toHaveBeenCalledWith(21.1);

    const customInput = screen.getByLabelText(
      "Meta personalizada em quilômetros"
    );
    fireEvent.change(customInput, { target: { value: "12.5" } });
    expect(onTargetDistanceChange).toHaveBeenCalledWith(12.5);
  });

  it("triggers theme toggle, saved routes, and export callbacks", () => {
    const onToggleTheme = vi.fn();
    const onOpenSavedRoutes = vi.fn();
    const onOpenExport = vi.fn();

    render(
      <GoalHudCard
        routeName="Nova Rota"
        actualDistanceKm={0}
        targetDistanceKm={10}
        theme="light"
        onToggleTheme={onToggleTheme}
        onTargetDistanceChange={vi.fn()}
        onOpenSavedRoutes={onOpenSavedRoutes}
        onOpenExport={onOpenExport}
      />
    );

    fireEvent.click(screen.getByLabelText("Mudar para tema Dark Tactical"));
    expect(onToggleTheme).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByLabelText("Abrir rotas salvas"));
    expect(onOpenSavedRoutes).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByLabelText("Exportar ou fazer backup"));
    expect(onOpenExport).toHaveBeenCalledTimes(1);
  });
});
