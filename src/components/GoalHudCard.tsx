import { useEffect, useState } from "react";
import { Download, FilePlus2, FolderOpen, Moon, Mountain, Sun } from "lucide-react";
import type { ThemeMode } from "../types/route";

export const PRESET_GOALS_KM = [
  { label: "5K", value: 5 },
  { label: "10K", value: 10 },
  { label: "15K", value: 15 },
  { label: "21.1K", value: 21.1 },
] as const;

const MIN_TARGET_DISTANCE_KM = 0.5;
const MAX_TARGET_DISTANCE_KM = 200;

export interface GoalHudCardProps {
  routeName: string;
  actualDistanceKm: number;
  targetDistanceKm: number;
  elevationGainM?: number;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onTargetDistanceChange: (km: number) => void;
  onNewRoute?: () => void;
  onOpenSavedRoutes: () => void;
  onOpenExport: () => void;
}

export function GoalHudCard({
  routeName,
  actualDistanceKm,
  targetDistanceKm,
  elevationGainM,
  theme,
  onToggleTheme,
  onTargetDistanceChange,
  onNewRoute,
  onOpenSavedRoutes,
  onOpenExport,
}: GoalHudCardProps) {
  const [customInput, setCustomInput] = useState(() =>
    targetDistanceKm.toString()
  );

  useEffect(() => {
    setCustomInput(targetDistanceKm.toString());
  }, [targetDistanceKm]);

  const safeTarget = targetDistanceKm > 0 ? targetDistanceKm : 1;
  const rawPercent = (actualDistanceKm / safeTarget) * 100;
  const completionPercent = Math.round(rawPercent);
  const progressBarPercent = Math.min(100, Math.max(0, rawPercent));

  const progressGradient =
    theme === "dark"
      ? "linear-gradient(90deg, #a3e635 0%, #22d3ee 100%)"
      : "linear-gradient(90deg, #65a30d 0%, #0284c7 100%)";

  const handleCustomInputChange = (value: string) => {
    setCustomInput(value);
    const parsed = Number.parseFloat(value);
    if (
      Number.isFinite(parsed) &&
      parsed >= MIN_TARGET_DISTANCE_KM &&
      parsed <= MAX_TARGET_DISTANCE_KM
    ) {
      onTargetDistanceChange(parsed);
    }
  };

  const handleCustomInputBlur = () => {
    const parsed = Number.parseFloat(customInput);
    if (!Number.isFinite(parsed) || parsed < MIN_TARGET_DISTANCE_KM) {
      setCustomInput(targetDistanceKm.toString());
      return;
    }
    const clamped = Math.min(MAX_TARGET_DISTANCE_KM, parsed);
    onTargetDistanceChange(clamped);
    setCustomInput(clamped.toString());
  };

  return (
    <header className="fixed top-3 left-1/2 -translate-x-1/2 z-20 w-[calc(100%-1.5rem)] max-w-xl pointer-events-auto">
      <div className="hud-surface rounded-2xl px-4 py-3 shadow-2xl space-y-2.5">
        {/* Top row: Route name + action buttons */}
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex items-center gap-2">
            <span
              className="w-2 h-2 rounded-full bg-accent shrink-0"
              aria-hidden="true"
            />
            <h1 className="text-sm font-semibold text-text-primary truncate">
              {routeName.trim() || "Nova Rota"}
            </h1>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onNewRoute && (
              <button
                type="button"
                onClick={onNewRoute}
                aria-label="Nova rota"
                title="Nova rota"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium text-text-primary border border-border hover:bg-border/20 transition-colors"
              >
                <FilePlus2 className="w-3.5 h-3.5 text-accent" />
                <span className="hidden sm:inline">Nova Rota</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenSavedRoutes}
              aria-label="Abrir rotas salvas"
              title="Rotas salvas"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium text-text-primary border border-border hover:bg-border/20 transition-colors"
            >
              <FolderOpen className="w-3.5 h-3.5 text-accent-secondary" />
              <span className="hidden sm:inline">Rotas</span>
            </button>

            <button
              type="button"
              onClick={onOpenExport}
              aria-label="Exportar ou fazer backup"
              title="Exportar / Backup"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium text-text-primary border border-border hover:bg-border/20 transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-accent" />
              <span className="hidden sm:inline">Exportar</span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={
                theme === "dark"
                  ? "Mudar para tema Daylight Runner"
                  : "Mudar para tema Dark Tactical"
              }
              title={
                theme === "dark" ? "Daylight Runner" : "Dark Tactical"
              }
              className="p-1.5 rounded-xl text-text-secondary hover:text-text-primary border border-border hover:bg-border/20 transition-colors"
            >
              {theme === "dark" ? (
                <Sun className="w-4 h-4 text-warning" />
              ) : (
                <Moon className="w-4 h-4 text-accent-secondary" />
              )}
            </button>
          </div>
        </div>

        {/* Distance readout & completion */}
        <div className="flex items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-2 min-w-0">
            <span
              data-testid="distance-readout"
              className="metric-readout font-mono tabular-nums text-lg sm:text-xl font-bold text-text-primary tracking-tight"
            >
              {actualDistanceKm.toFixed(2)} / {targetDistanceKm.toFixed(1)} km
            </span>
            {typeof elevationGainM === "number" && (
              <span className="inline-flex items-center gap-1 text-xs metric-readout font-mono tabular-nums text-text-secondary">
                <Mountain className="w-3.5 h-3.5 text-accent-secondary" />+
                {elevationGainM}m
              </span>
            )}
          </div>

          <span
            data-testid="completion-percentage"
            className="metric-readout font-mono tabular-nums text-xs font-semibold px-2 py-0.5 rounded-full bg-accent/15 text-accent shrink-0"
          >
            {completionPercent}%
          </span>
        </div>

        {/* Gradient progress bar */}
        <div
          role="progressbar"
          aria-valuenow={Math.min(100, Math.max(0, completionPercent))}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Progresso da meta de distância"
          className="h-2 w-full rounded-full bg-border/40 overflow-hidden"
        >
          <div
            data-testid="goal-progress-fill"
            className="h-full rounded-full transition-all duration-300 ease-out"
            style={{
              width: `${progressBarPercent}%`,
              background: progressGradient,
            }}
          />
        </div>

        {/* Goal chips + custom input */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            {PRESET_GOALS_KM.map((preset) => {
              const isActive = Math.abs(targetDistanceKm - preset.value) < 0.01;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => onTargetDistanceChange(preset.value)}
                  aria-pressed={isActive}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold transition-colors ${
                    isActive
                      ? "bg-accent text-slate-950 shadow-sm"
                      : "border border-border text-text-secondary hover:text-text-primary hover:bg-border/20"
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <label className="flex items-center gap-1.5 text-xs text-text-secondary">
            <span>Meta:</span>
            <input
              type="number"
              inputMode="decimal"
              min={MIN_TARGET_DISTANCE_KM}
              max={MAX_TARGET_DISTANCE_KM}
              step={0.5}
              value={customInput}
              onChange={(event) => handleCustomInputChange(event.target.value)}
              onBlur={handleCustomInputBlur}
              aria-label="Meta personalizada em quilômetros"
              className="w-16 px-2 py-1 rounded-lg border border-border bg-canvas/60 text-text-primary metric-readout font-mono tabular-nums text-xs text-right focus:outline-none focus:ring-2 focus:ring-accent/60"
            />
            <span>km</span>
          </label>
        </div>
      </div>
    </header>
  );
}
