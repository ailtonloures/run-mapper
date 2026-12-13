import {
  Loader2,
  LocateFixed,
  Magnet,
  Save,
  Trash2,
  Undo2,
  Wifi,
  WifiOff,
} from "lucide-react";
import type { RoutingMode } from "../types/route";

export interface PlannerDockProps {
  waypointsCount: number;
  snapToRoads: boolean;
  isOnline: boolean;
  routingMode: RoutingMode;
  isRouting: boolean;
  isLocating?: boolean;
  onToggleSnap: () => void;
  onLocateMe?: () => void;
  onUndo: () => void;
  onRequestClear: () => void;
  onSaveRoute: () => void;
}

export function PlannerDock({
  waypointsCount,
  snapToRoads,
  isOnline,
  routingMode,
  isRouting,
  isLocating = false,
  onToggleSnap,
  onLocateMe,
  onUndo,
  onRequestClear,
  onSaveRoute,
}: PlannerDockProps) {
  const isOfflineOrDirect = !isOnline || routingMode === "OFFLINE_DIRECT";
  const showWarningIndicator =
    !isOnline || (snapToRoads && waypointsCount >= 2 && routingMode === "OFFLINE_DIRECT");

  const networkLabel = !isOnline
    ? "Offline"
    : routingMode === "ORS_SNAP"
      ? "Online · ORS"
      : isOfflineOrDirect
        ? "Online · Direto"
        : "Online";

  return (
    <footer className="fixed bottom-3 left-1/2 -translate-x-1/2 z-20 w-[calc(100%-1.5rem)] max-w-xl pointer-events-auto">
      <div className="hud-surface rounded-2xl px-3 py-2.5 shadow-2xl space-y-2">
        {/* Status & routing toggles row */}
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleSnap}
              aria-pressed={snapToRoads}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-medium border transition-colors ${
                snapToRoads
                  ? "border-accent/50 bg-accent/15 text-accent"
                  : "border-border text-text-secondary hover:text-text-primary"
              }`}
            >
              <Magnet className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Snap: {snapToRoads ? "ON" : "OFF"}</span>
            </button>

            {onLocateMe && (
              <button
                type="button"
                onClick={onLocateMe}
                disabled={isLocating}
                aria-label="Centralizar na minha localização"
                title="Minha localização"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg font-medium border border-border text-text-secondary hover:text-text-primary hover:bg-border/20 disabled:opacity-50 transition-colors"
              >
                {isLocating ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-accent-secondary" />
                ) : (
                  <LocateFixed className="w-3.5 h-3.5 text-accent-secondary" />
                )}
                <span className="hidden sm:inline">GPS</span>
              </button>
            )}
          </div>

          <div
            data-testid="network-routing-status"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-medium border ${
              showWarningIndicator
                ? "border-warning/50 bg-warning/15 text-warning"
                : "border-border text-text-secondary"
            }`}
          >
            {isRouting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-accent-secondary" />
            ) : isOnline ? (
              <Wifi className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{isRouting ? "Calculando..." : networkLabel}</span>
          </div>
        </div>

        {/* Action buttons row */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={onUndo}
            disabled={waypointsCount === 0 || isRouting}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium border border-border text-text-primary hover:bg-border/20 disabled:opacity-40 disabled:pointer-events-none transition-colors"
          >
            <Undo2 className="w-4 h-4" aria-hidden="true" />
            <span>Desfazer</span>
          </button>

          <button
            type="button"
            onClick={onRequestClear}
            disabled={waypointsCount === 0}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium border border-border text-marker hover:bg-marker/10 disabled:opacity-40 disabled:pointer-events-none transition-colors"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
            <span>Limpar</span>
          </button>

          <button
            type="button"
            onClick={onSaveRoute}
            disabled={waypointsCount < 2}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-accent text-slate-950 hover:opacity-90 disabled:opacity-40 disabled:pointer-events-none transition-opacity shadow-sm"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            <span>Salvar Rota</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
