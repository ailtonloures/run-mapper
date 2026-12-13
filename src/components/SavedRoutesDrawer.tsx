import { useCallback, useEffect, useMemo, useState } from "react";
import { Calendar, FolderOpen, MapPin, Trash2, X } from "lucide-react";
import { deleteRoute, listRoutes } from "../db/dexie";
import type { RunningRoute } from "../types/route";
import { ConfirmDialog } from "./ConfirmDialog";
import type { ToastVariant } from "./Toast";

export type RouteDistanceFilter = "ALL" | "5K" | "10K" | "21K";

const FILTER_OPTIONS: { id: RouteDistanceFilter; label: string }[] = [
  { id: "ALL", label: "Todas" },
  { id: "5K", label: "5K" },
  { id: "10K", label: "10K" },
  { id: "21K", label: "Meia 21K" },
];

export interface SavedRoutesDrawerProps {
  isOpen: boolean;
  activeRouteId?: number;
  onClose: () => void;
  onSelectRoute: (route: RunningRoute) => void;
  onRouteDeleted?: (routeId: number) => void;
  onNotify: (message: string, variant?: ToastVariant) => void;
}

function matchesDistanceFilter(
  route: RunningRoute,
  filter: RouteDistanceFilter
): boolean {
  if (filter === "ALL") {
    return true;
  }
  if (filter === "5K") {
    return (
      Math.abs(route.targetDistanceKm - 5) < 0.5 ||
      (route.actualDistanceKm >= 4.5 && route.actualDistanceKm <= 6)
    );
  }
  if (filter === "10K") {
    return (
      Math.abs(route.targetDistanceKm - 10) < 0.5 ||
      (route.actualDistanceKm >= 9 && route.actualDistanceKm <= 11.5)
    );
  }
  return (
    Math.abs(route.targetDistanceKm - 21.1) < 0.6 ||
    (route.actualDistanceKm >= 20 && route.actualDistanceKm <= 22.5)
  );
}

function formatRouteDate(dateValue: Date): string {
  const date = dateValue instanceof Date ? dateValue : new Date(dateValue);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

export function SavedRoutesDrawer({
  isOpen,
  activeRouteId,
  onClose,
  onSelectRoute,
  onRouteDeleted,
  onNotify,
}: SavedRoutesDrawerProps) {
  const [routes, setRoutes] = useState<RunningRoute[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [activeFilter, setActiveFilter] = useState<RouteDistanceFilter>("ALL");
  const [routePendingDelete, setRoutePendingDelete] =
    useState<RunningRoute | null>(null);

  const loadSavedRoutes = useCallback(async () => {
    setIsLoading(true);
    try {
      const items = await listRoutes();
      setRoutes(items);
    } catch {
      onNotify("Erro ao carregar rotas salvas.", "error");
    } finally {
      setIsLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    void loadSavedRoutes();
  }, [isOpen, loadSavedRoutes]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !routePendingDelete) {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, routePendingDelete, onClose]);

  const filteredRoutes = useMemo(
    () => routes.filter((route) => matchesDistanceFilter(route, activeFilter)),
    [routes, activeFilter]
  );

  const handleConfirmDelete = async () => {
    if (!routePendingDelete?.id) {
      setRoutePendingDelete(null);
      return;
    }

    const deletedId = routePendingDelete.id;
    const deletedName = routePendingDelete.name;

    try {
      await deleteRoute(deletedId);
      setRoutes((prev) => prev.filter((item) => item.id !== deletedId));
      onRouteDeleted?.(deletedId);
      onNotify(`Rota "${deletedName}" excluída.`, "info");
    } catch {
      onNotify("Erro ao excluir rota.", "error");
    } finally {
      setRoutePendingDelete(null);
    }
  };

  if (!isOpen) {
    return null;
  }

  return (
    <>
      <div
        className="fixed inset-0 z-40 flex justify-end bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      >
        <aside
          role="dialog"
          aria-modal="true"
          aria-labelledby="saved-routes-drawer-title"
          className="hud-surface h-full w-full max-w-md border-l border-border shadow-2xl flex flex-col"
          onClick={(event) => event.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-border">
            <div className="flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-accent/15 text-accent">
                <FolderOpen className="w-4 h-4" aria-hidden="true" />
              </span>
              <div>
                <h2
                  id="saved-routes-drawer-title"
                  className="text-base font-semibold text-text-primary"
                >
                  Minhas Rotas & Metas
                </h2>
                <p className="text-xs text-text-secondary">
                  {routes.length}{" "}
                  {routes.length === 1 ? "rota salva" : "rotas salvas"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar gaveta de rotas"
              className="p-1.5 rounded-lg text-text-secondary hover:text-text-primary hover:bg-border/30 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Filter chips */}
          <div className="px-5 py-3 border-b border-border flex flex-wrap gap-1.5">
            {FILTER_OPTIONS.map((filter) => {
              const isSelected = activeFilter === filter.id;
              return (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => setActiveFilter(filter.id)}
                  aria-pressed={isSelected}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                    isSelected
                      ? "bg-accent text-slate-950"
                      : "border border-border text-text-secondary hover:text-text-primary hover:bg-border/20"
                  }`}
                >
                  {filter.label}
                </button>
              );
            })}
          </div>

          {/* Routes list */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {isLoading ? (
              <p className="text-sm text-text-secondary text-center py-8">
                Carregando rotas...
              </p>
            ) : filteredRoutes.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border p-6 text-center space-y-1.5">
                <p className="text-sm font-medium text-text-primary">
                  {routes.length === 0
                    ? "Nenhuma rota salva ainda."
                    : "Nenhuma rota encontrada para este filtro."}
                </p>
                <p className="text-xs text-text-secondary">
                  {routes.length === 0
                    ? "Marque pontos no mapa e clique em Salvar Rota."
                    : "Selecione outro filtro de distância acima."}
                </p>
              </div>
            ) : (
              filteredRoutes.map((route) => {
                const isCurrent =
                  activeRouteId !== undefined && route.id === activeRouteId;
                return (
                  <article
                    key={route.id ?? `${route.name}-${route.createdAt.toString()}`}
                    className={`rounded-2xl border p-4 space-y-3 transition-colors ${
                      isCurrent
                        ? "border-accent bg-accent/5"
                        : "border-border bg-canvas/40"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-text-primary truncate">
                          {route.name}
                        </h3>
                        <div className="flex items-center gap-2 mt-1 text-xs text-text-secondary">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3 h-3" aria-hidden="true" />
                            <span>{formatRouteDate(route.createdAt)}</span>
                          </span>
                          {isCurrent && (
                            <span className="px-1.5 py-0.5 rounded bg-accent/20 text-accent text-[10px] font-semibold uppercase tracking-wide">
                              Ativa
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="metric-readout text-sm font-bold text-text-primary">
                          {route.actualDistanceKm.toFixed(2)} km
                        </p>
                        <p className="metric-readout text-[11px] text-text-secondary">
                          Meta {route.targetDistanceKm.toFixed(1)} km
                        </p>
                      </div>
                    </div>

                    {route.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {route.tags.map((tag) => (
                          <span
                            key={tag}
                            className="px-2 py-0.5 rounded-full text-[11px] font-medium border border-border text-text-secondary"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setRoutePendingDelete(route)}
                        aria-label={`Excluir ${route.name}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-marker border border-marker/30 hover:bg-marker/15 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Excluir</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectRoute(route)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-accent text-slate-950 hover:opacity-90 transition-opacity"
                      >
                        <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Abrir no Mapa</span>
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </aside>
      </div>

      <ConfirmDialog
        isOpen={routePendingDelete !== null}
        title="Excluir rota salva?"
        message={
          routePendingDelete
            ? `A rota "${routePendingDelete.name}" será removida permanentemente do armazenamento local.`
            : ""
        }
        confirmLabel="Excluir"
        cancelLabel="Cancelar"
        variant="danger"
        onConfirm={() => {
          void handleConfirmDelete();
        }}
        onCancel={() => setRoutePendingDelete(null)}
      />
    </>
  );
}
