import { useEffect, useState, type FormEvent, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { Plus, Save, Tag, X } from "lucide-react";
import { saveRoute } from "../db/dexie";
import type { RoutingResult } from "../types/route";

export const PRESET_ROUTE_TAGS = ["#plano", "#parque", "#longão"] as const;
const MIN_WAYPOINTS_FOR_SAVE = 2;

export interface SaveRouteModalProps {
  isOpen: boolean;
  initialName: string;
  initialTags: string[];
  activeRouteId?: number;
  actualDistanceKm: number;
  targetDistanceKm: number;
  elevationGainM?: number;
  waypoints: [number, number][];
  routingResult: RoutingResult;
  onClose: () => void;
  onSaved: (saved: { id: number; name: string; tags: string[] }) => void;
  onError: (message: string) => void;
}

function normalizeTag(rawTag: string): string {
  const trimmed = rawTag.trim().toLowerCase();
  if (!trimmed) {
    return "";
  }
  return trimmed.startsWith("#") ? trimmed : `#${trimmed}`;
}

export function SaveRouteModal({
  isOpen,
  initialName,
  initialTags,
  activeRouteId,
  actualDistanceKm,
  targetDistanceKm,
  elevationGainM,
  waypoints,
  routingResult,
  onClose,
  onSaved,
  onError,
}: SaveRouteModalProps) {
  const [name, setName] = useState(initialName);
  const [selectedTags, setSelectedTags] = useState<string[]>(initialTags);
  const [customTagInput, setCustomTagInput] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    setName(initialName);
    setSelectedTags(initialTags);
    setCustomTagInput("");
    setValidationError(null);
    setIsSaving(false);
  }, [isOpen, initialName, initialTags]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSaving) {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, isSaving, onClose]);

  if (!isOpen) {
    return null;
  }

  const presetSet = new Set<string>(PRESET_ROUTE_TAGS);
  const customTags = selectedTags.filter((tag) => !presetSet.has(tag));
  const hasEnoughWaypoints = waypoints.length >= MIN_WAYPOINTS_FOR_SAVE;

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  };

  const handleAddCustomTag = () => {
    const normalized = normalizeTag(customTagInput);
    if (!normalized) {
      return;
    }
    setSelectedTags((prev) =>
      prev.includes(normalized) ? prev : [...prev, normalized]
    );
    setCustomTagInput("");
  };

  const handleCustomTagKeyDown = (
    event: ReactKeyboardEvent<HTMLInputElement>
  ) => {
    if (event.key === "Enter") {
      event.preventDefault();
      handleAddCustomTag();
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmedName = name.trim();

    if (!trimmedName) {
      setValidationError("Informe um nome para a rota.");
      return;
    }

    if (!hasEnoughWaypoints) {
      setValidationError(
        "Adicione pelo menos 2 pontos no mapa antes de salvar."
      );
      return;
    }

    setValidationError(null);
    setIsSaving(true);

    try {
      const savedId = await saveRoute({
        id: activeRouteId,
        name: trimmedName,
        targetDistanceKm,
        actualDistanceKm,
        elevationGainM,
        waypoints,
        geometry: routingResult.geometry,
        splits: routingResult.splits,
        tags: selectedTags,
      });

      onSaved({
        id: savedId,
        name: trimmedName,
        tags: selectedTags,
      });
    } catch {
      onError("Não foi possível salvar a rota no banco local.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={() => {
        if (!isSaving) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="save-route-modal-title"
        className="hud-surface rounded-2xl w-full max-w-md p-5 shadow-2xl space-y-4"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-accent/15 text-accent">
              <Save className="w-4 h-4" aria-hidden="true" />
            </span>
            <h2
              id="save-route-modal-title"
              className="text-base font-semibold text-text-primary"
            >
              {activeRouteId ? "Atualizar Rota" : "Salvar Rota"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Fechar modal de salvar rota"
            className="p-1.5 rounded-lg text-text-secondary hover:text-text-primary hover:bg-border/30 transition-colors disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Route summary */}
          <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-border bg-canvas/40 p-3">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-text-secondary">
                Distância
              </p>
              <p className="metric-readout text-base font-bold text-text-primary">
                {actualDistanceKm.toFixed(2)} km
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-text-secondary">
                Meta
              </p>
              <p className="metric-readout text-base font-bold text-accent">
                {targetDistanceKm.toFixed(1)} km
              </p>
            </div>
            {typeof elevationGainM === "number" && (
              <div className="col-span-2 pt-1 border-t border-border/60 flex items-center justify-between text-xs text-text-secondary">
                <span>Ganho de elevação</span>
                <span className="metric-readout font-semibold text-text-primary">
                  +{Math.round(elevationGainM)} m
                </span>
              </div>
            )}
          </div>

          {/* Route name input */}
          <div className="space-y-1.5">
            <label
              htmlFor="route-name-input"
              className="block text-xs font-medium text-text-secondary"
            >
              Nome da rota
            </label>
            <input
              id="route-name-input"
              type="text"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (validationError) {
                  setValidationError(null);
                }
              }}
              placeholder="Ex: Treino Ibirapuera 10K"
              maxLength={80}
              className="w-full rounded-xl border border-border bg-canvas/60 px-3 py-2 text-sm text-text-primary placeholder:text-text-secondary/60 focus:outline-none focus:border-accent"
            />
          </div>

          {/* Tags */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-medium text-text-secondary">
              <Tag className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tags</span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {PRESET_ROUTE_TAGS.map((tag) => {
                const isSelected = selectedTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    aria-pressed={isSelected}
                    className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                      isSelected
                        ? "bg-accent text-slate-950"
                        : "border border-border text-text-secondary hover:text-text-primary hover:bg-border/20"
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}

              {customTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  aria-pressed={true}
                  title="Remover tag"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-accent-secondary/20 text-accent-secondary border border-accent-secondary/40 hover:bg-accent-secondary/30 transition-colors"
                >
                  <span>{tag}</span>
                  <X className="w-3 h-3" aria-hidden="true" />
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={customTagInput}
                onChange={(event) => setCustomTagInput(event.target.value)}
                onKeyDown={handleCustomTagKeyDown}
                placeholder="Nova tag (ex: subida)"
                aria-label="Adicionar tag personalizada"
                maxLength={24}
                className="flex-1 rounded-xl border border-border bg-canvas/60 px-3 py-1.5 text-xs text-text-primary placeholder:text-text-secondary/60 focus:outline-none focus:border-accent"
              />
              <button
                type="button"
                onClick={handleAddCustomTag}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-border text-xs font-medium text-text-primary hover:bg-border/20 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Adicionar</span>
              </button>
            </div>
          </div>

          {validationError && (
            <p role="alert" className="text-xs font-medium text-marker">
              {validationError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-4 py-2 rounded-xl text-sm font-medium text-text-secondary hover:text-text-primary border border-border hover:bg-border/20 transition-colors disabled:opacity-40"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving || !hasEnoughWaypoints}
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-accent text-slate-950 hover:opacity-90 transition-opacity disabled:opacity-40"
            >
              {isSaving ? "Salvando..." : "Salvar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
