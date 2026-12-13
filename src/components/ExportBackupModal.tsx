import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import {
  Database,
  Download,
  FileCode2,
  HardDrive,
  Upload,
  X,
} from "lucide-react";
import {
  exportDatabaseJSON,
  getStorageEstimate,
  importDatabaseJSON,
  listRoutes,
  type StorageEstimateInfo,
} from "../db/dexie";
import {
  downloadFile,
  generateGPX,
  slugifyRouteName,
} from "../services/exportService";
import type { RoutingResult, RunningRoute } from "../types/route";
import type { ToastVariant } from "./Toast";

const ACTIVE_ROUTE_OPTION_VALUE = "__active__";
const EMPTY_STORAGE: StorageEstimateInfo = {
  usageBytes: 0,
  quotaBytes: 0,
  usagePercent: 0,
};

export interface ExportBackupModalProps {
  isOpen: boolean;
  activeRouteName: string;
  activeRoutingResult: RoutingResult;
  onClose: () => void;
  onNotify: (message: string, variant?: ToastVariant) => void;
}

function formatBytes(bytes: number): string {
  if (bytes <= 0) {
    return "0 B";
  }
  const units = ["B", "KB", "MB", "GB"];
  const exponent = Math.min(
    units.length - 1,
    Math.floor(Math.log(bytes) / Math.log(1024))
  );
  const value = bytes / 1024 ** exponent;
  return `${value.toFixed(exponent === 0 ? 0 : 1)} ${units[exponent]}`;
}

export function ExportBackupModal({
  isOpen,
  activeRouteName,
  activeRoutingResult,
  onClose,
  onNotify,
}: ExportBackupModalProps) {
  const [savedRoutes, setSavedRoutes] = useState<RunningRoute[]>([]);
  const [selectedOption, setSelectedOption] = useState<string>("");
  const [storageEstimate, setStorageEstimate] =
    useState<StorageEstimateInfo>(EMPTY_STORAGE);
  const [isExportingJson, setIsExportingJson] = useState(false);
  const [isImportingJson, setIsImportingJson] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const hasActiveRouteGeometry =
    activeRoutingResult.geometry.coordinates.length >= 2;

  const refreshData = useCallback(async () => {
    try {
      const [routes, estimate] = await Promise.all([
        listRoutes(),
        getStorageEstimate(),
      ]);
      setSavedRoutes(routes);
      setStorageEstimate(estimate);

      setSelectedOption((current) => {
        if (current === ACTIVE_ROUTE_OPTION_VALUE && hasActiveRouteGeometry) {
          return current;
        }
        if (
          current.startsWith("saved:") &&
          routes.some((route) => `saved:${route.id}` === current)
        ) {
          return current;
        }
        if (hasActiveRouteGeometry) {
          return ACTIVE_ROUTE_OPTION_VALUE;
        }
        if (routes.length > 0 && routes[0].id !== undefined) {
          return `saved:${routes[0].id}`;
        }
        return "";
      });
    } catch {
      onNotify("Erro ao carregar dados de exportação.", "error");
    }
  }, [hasActiveRouteGeometry, onNotify]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    void refreshData();
  }, [isOpen, refreshData]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  const selectedRouteForGpx = useMemo(() => {
    if (
      selectedOption === ACTIVE_ROUTE_OPTION_VALUE &&
      hasActiveRouteGeometry
    ) {
      return {
        name: activeRouteName.trim() || "Nova Rota",
        geometry: activeRoutingResult.geometry,
      };
    }

    if (selectedOption.startsWith("saved:")) {
      const id = Number.parseInt(selectedOption.slice("saved:".length), 10);
      const found = savedRoutes.find((route) => route.id === id);
      if (found) {
        return {
          name: found.name,
          geometry: found.geometry,
          createdAt: found.createdAt,
        };
      }
    }

    return null;
  }, [
    selectedOption,
    hasActiveRouteGeometry,
    activeRouteName,
    activeRoutingResult.geometry,
    savedRoutes,
  ]);

  const gpxPreview = useMemo(() => {
    if (!selectedRouteForGpx) {
      return "";
    }
    return generateGPX(selectedRouteForGpx);
  }, [selectedRouteForGpx]);

  if (!isOpen) {
    return null;
  }

  const handleDownloadGpx = () => {
    if (!selectedRouteForGpx || !gpxPreview) {
      return;
    }
    const filename = `${slugifyRouteName(selectedRouteForGpx.name)}.gpx`;
    downloadFile(gpxPreview, filename, "application/gpx+xml");
    onNotify(`Arquivo ${filename} baixado.`, "success");
  };

  const handleBackupJson = async () => {
    setIsExportingJson(true);
    try {
      const jsonContent = await exportDatabaseJSON();
      const dateStamp = new Date().toISOString().slice(0, 10);
      const filename = `runmapper-backup-${dateStamp}.json`;
      downloadFile(jsonContent, filename, "application/json");
      onNotify(`Backup ${filename} gerado com sucesso.`, "success");
    } catch {
      onNotify("Erro ao gerar backup JSON.", "error");
    } finally {
      setIsExportingJson(false);
    }
  };

  const handleRestoreFileChange = async (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }

    setIsImportingJson(true);
    try {
      const text = await file.text();
      const importedCount = await importDatabaseJSON(text);
      await refreshData();

      if (importedCount === 0) {
        onNotify("Nenhuma rota encontrada no arquivo de backup.", "warning");
      } else {
        onNotify(
          `${importedCount} ${
            importedCount === 1 ? "rota restaurada" : "rotas restauradas"
          } com sucesso.`,
          "success"
        );
      }
    } catch {
      onNotify(
        "Erro ao restaurar backup JSON. Verifique o formato do arquivo.",
        "error"
      );
    } finally {
      setIsImportingJson(false);
    }
  };

  const meterWidth = Math.min(100, Math.max(0, storageEstimate.usagePercent));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-backup-modal-title"
        className="hud-surface rounded-2xl w-full max-w-xl max-h-[90dvh] flex flex-col shadow-2xl overflow-hidden"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-border">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-accent/15 text-accent">
              <FileCode2 className="w-4 h-4" aria-hidden="true" />
            </span>
            <h2
              id="export-backup-modal-title"
              className="text-base font-semibold text-text-primary"
            >
              Exportar GPX & Backup
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal de exportação"
            className="p-1.5 rounded-lg text-text-secondary hover:text-text-primary hover:bg-border/30 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Storage meter */}
          <section className="rounded-xl border border-border bg-canvas/40 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-text-primary">
                <HardDrive className="w-3.5 h-3.5 text-accent-secondary" aria-hidden="true" />
                <span>Armazenamento IndexedDB</span>
              </span>
              <span
                data-testid="storage-usage-text"
                className="metric-readout text-text-secondary"
              >
                {formatBytes(storageEstimate.usageBytes)} /{" "}
                {formatBytes(storageEstimate.quotaBytes)} (
                {storageEstimate.usagePercent.toFixed(1)}%)
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="Uso de armazenamento IndexedDB"
              aria-valuenow={Math.round(meterWidth)}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-2 w-full rounded-full bg-border/40 overflow-hidden"
            >
              <div
                className="h-full rounded-full bg-accent-secondary transition-all duration-300"
                style={{ width: `${meterWidth}%` }}
              />
            </div>
          </section>

          {/* GPX Export Section */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-text-primary">
                Preview GPX 1.1
              </h3>
              {(hasActiveRouteGeometry || savedRoutes.length > 0) && (
                <select
                  aria-label="Selecionar rota para exportar GPX"
                  value={selectedOption}
                  onChange={(event) => setSelectedOption(event.target.value)}
                  className="rounded-xl border border-border bg-canvas/70 px-2.5 py-1.5 text-xs text-text-primary focus:outline-none focus:border-accent max-w-xs"
                >
                  {hasActiveRouteGeometry && (
                    <option value={ACTIVE_ROUTE_OPTION_VALUE}>
                      Rota atual: {activeRouteName.trim() || "Nova Rota"} (
                      {activeRoutingResult.distanceKm.toFixed(2)} km)
                    </option>
                  )}
                  {savedRoutes.map((route) =>
                    route.id !== undefined ? (
                      <option key={route.id} value={`saved:${route.id}`}>
                        {route.name} ({route.actualDistanceKm.toFixed(2)} km)
                      </option>
                    ) : null
                  )}
                </select>
              )}
            </div>

            {gpxPreview ? (
              <pre
                data-testid="gpx-preview"
                className="max-h-48 overflow-auto rounded-xl border border-border bg-canvas/70 p-3 text-[11px] leading-relaxed font-mono text-text-secondary whitespace-pre"
              >
                {gpxPreview}
              </pre>
            ) : (
              <div className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-text-secondary">
                Desenhe uma rota no mapa ou salve/restaure uma rota para
                visualizar o XML GPX 1.1.
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleDownloadGpx}
                disabled={!gpxPreview}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-accent text-slate-950 hover:opacity-90 transition-opacity disabled:opacity-40"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Baixar .GPX</span>
              </button>
            </div>
          </section>

          {/* JSON Backup & Restore Section */}
          <section className="rounded-xl border border-border bg-canvas/40 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-accent" aria-hidden="true" />
              <div>
                <h3 className="text-sm font-semibold text-text-primary">
                  Backup Completo (.JSON)
                </h3>
                <p className="text-xs text-text-secondary">
                  {savedRoutes.length}{" "}
                  {savedRoutes.length === 1
                    ? "rota armazenada localmente"
                    : "rotas armazenadas localmente"}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  void handleBackupJson();
                }}
                disabled={isExportingJson}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border border-border text-text-primary hover:bg-border/20 transition-colors disabled:opacity-40"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isExportingJson ? "Exportando..." : "Backup .JSON"}</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                aria-label="Restaurar .JSON"
                onChange={(event) => {
                  void handleRestoreFileChange(event);
                }}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isImportingJson}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border border-border text-text-primary hover:bg-border/20 transition-colors disabled:opacity-40"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {isImportingJson ? "Restaurando..." : "Restaurar .JSON"}
                </span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
