import { useCallback, useEffect, useRef, useState } from "react";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { ExportBackupModal } from "./components/ExportBackupModal";
import { GoalHudCard } from "./components/GoalHudCard";
import { MapCanvas } from "./components/MapCanvas";
import { PlannerDock } from "./components/PlannerDock";
import { SavedRoutesDrawer } from "./components/SavedRoutesDrawer";
import { SaveRouteModal } from "./components/SaveRouteModal";
import { Toast, type ToastMessage, type ToastVariant } from "./components/Toast";
import { calculateBounds } from "./services/geoMathService";
import { computeRoute } from "./services/routingService";
import type { RoutingResult, RunningRoute, ThemeMode } from "./types/route";

const THEME_STORAGE_KEY = "runmapper-theme";
const DEFAULT_ROUTE_NAME = "Nova Rota";
const DEFAULT_TARGET_DISTANCE_KM = 10;

const EMPTY_ROUTING_RESULT: RoutingResult = {
  geometry: {
    type: "LineString",
    coordinates: [],
  },
  distanceKm: 0,
  splits: [],
  mode: "OFFLINE_DIRECT",
};

function readInitialTheme(): ThemeMode {
  if (typeof window === "undefined") {
    return "dark";
  }

  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return stored === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

export function App() {
  const [theme, setTheme] = useState<ThemeMode>(readInitialTheme);
  const [waypoints, setWaypoints] = useState<[number, number][]>([]);
  const [routeName, setRouteName] = useState<string>(DEFAULT_ROUTE_NAME);
  const [targetDistanceKm, setTargetDistanceKm] = useState<number>(
    DEFAULT_TARGET_DISTANCE_KM
  );
  const [snapToRoads, setSnapToRoads] = useState<boolean>(true);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [routingResult, setRoutingResult] =
    useState<RoutingResult>(EMPTY_ROUTING_RESULT);
  const [isRouting, setIsRouting] = useState<boolean>(false);

  // Saved route metadata & map viewport fit state (used by Spec 004 drawers/modals)
  const [activeRouteId, setActiveRouteId] = useState<number | undefined>(
    undefined
  );
  const [activeRouteTags, setActiveRouteTags] = useState<string[]>([]);
  const [boundsToFit, setBoundsToFit] = useState<
    [[number, number], [number, number]] | null
  >(null);
  const [fitBoundsVersion, setFitBoundsVersion] = useState<number>(0);

  // User geolocation & map center state
  const [userLocation, setUserLocation] = useState<[number, number] | null>(
    null
  );
  const [centerTarget, setCenterTarget] = useState<[number, number] | null>(
    null
  );
  const [centerVersion, setCenterVersion] = useState<number>(0);
  const [isLocating, setIsLocating] = useState<boolean>(false);

  // Modal, drawer, and feedback state
  const [isClearConfirmOpen, setIsClearConfirmOpen] = useState<boolean>(false);
  const [isNewRouteConfirmOpen, setIsNewRouteConfirmOpen] =
    useState<boolean>(false);
  const [isSaveModalOpen, setIsSaveModalOpen] = useState<boolean>(false);
  const [isSavedRoutesOpen, setIsSavedRoutesOpen] = useState<boolean>(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const toastIdRef = useRef<number>(0);
  const skipNextRouteComputeRef = useRef<boolean>(false);
  const waypointsLengthRef = useRef<number>(0);
  waypointsLengthRef.current = waypoints.length;
  const fitBoundsVersionRef = useRef<number>(0);
  fitBoundsVersionRef.current = fitBoundsVersion;

  const showToast = useCallback(
    (message: string, variant: ToastVariant = "info") => {
      toastIdRef.current += 1;
      setToast({
        id: toastIdRef.current,
        message,
        variant,
      });
    },
    []
  );

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const requestUserLocation = useCallback(
    (options: { silent: boolean }) => {
      if (
        typeof navigator === "undefined" ||
        !navigator.geolocation ||
        typeof navigator.geolocation.getCurrentPosition !== "function"
      ) {
        if (!options.silent) {
          showToast(
            "Geolocalização não suportada neste navegador.",
            "warning"
          );
        }
        return;
      }

      if (!options.silent) {
        setIsLocating(true);
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          const coords: [number, number] = [
            position.coords.longitude,
            position.coords.latitude,
          ];
          setUserLocation(coords);
          setIsLocating(false);

          const shouldCenter =
            !options.silent ||
            (waypointsLengthRef.current === 0 &&
              fitBoundsVersionRef.current === 0);
          if (shouldCenter) {
            setCenterTarget(coords);
            setCenterVersion((prev) => prev + 1);
          }
        },
        () => {
          setIsLocating(false);
          if (!options.silent) {
            showToast(
              "Não foi possível obter sua localização. Verifique a permissão de GPS.",
              "warning"
            );
          }
        },
        {
          enableHighAccuracy: true,
          timeout: 8000,
          maximumAge: 60000,
        }
      );
    },
    [showToast]
  );

  // Request user's real location on startup so map centers on their city
  useEffect(() => {
    requestUserLocation({ silent: true });
  }, [requestUserLocation]);

  // Persist theme & update document root attribute + browser theme-color
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);

    const themeColorMeta = document.querySelector('meta[name="theme-color"]');
    if (themeColorMeta) {
      themeColorMeta.setAttribute(
        "content",
        theme === "dark" ? "#090c12" : "#f8fafc"
      );
    }

    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }, [theme]);

  // Track browser online/offline transitions
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      showToast("Conexão restaurada.", "success");
    };
    const handleOffline = () => {
      setIsOnline(false);
      showToast(
        "Modo offline ativo. Traçado direto entre pontos.",
        "warning"
      );
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [showToast]);

  // Recompute route whenever waypoints, snap mode, or connectivity changes
  useEffect(() => {
    if (skipNextRouteComputeRef.current) {
      skipNextRouteComputeRef.current = false;
      return;
    }

    if (waypoints.length < 2) {
      setIsRouting(false);
      setRoutingResult({
        geometry: {
          type: "LineString",
          coordinates: waypoints.length === 1 ? [waypoints[0]] : [],
        },
        distanceKm: 0,
        splits: [],
        mode: "OFFLINE_DIRECT",
      });
      return;
    }

    const controller = new AbortController();
    setIsRouting(true);

    computeRoute(waypoints, {
      snapToRoads,
      signal: controller.signal,
    })
      .then((result) => {
        if (controller.signal.aborted) {
          return;
        }
        setRoutingResult(result);
        setIsRouting(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setIsRouting(false);
          showToast("Erro ao calcular rota.", "error");
        }
      });

    return () => {
      controller.abort();
    };
  }, [waypoints, snapToRoads, isOnline, showToast]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

  const handleMapClick = useCallback((coordinates: [number, number]) => {
    setWaypoints((prev) => [...prev, coordinates]);
  }, []);

  const handleUndo = useCallback(() => {
    setWaypoints((prev) => {
      if (prev.length === 0) {
        return prev;
      }
      return prev.slice(0, -1);
    });
  }, []);

  const handleConfirmClear = useCallback(() => {
    setWaypoints([]);
    setRouteName(DEFAULT_ROUTE_NAME);
    setActiveRouteId(undefined);
    setActiveRouteTags([]);
    setRoutingResult(EMPTY_ROUTING_RESULT);
    setIsClearConfirmOpen(false);
    showToast("Rota limpa.", "info");
  }, [showToast]);

  const resetToNewRoute = useCallback(() => {
    setWaypoints([]);
    setRouteName(DEFAULT_ROUTE_NAME);
    setActiveRouteId(undefined);
    setActiveRouteTags([]);
    setRoutingResult(EMPTY_ROUTING_RESULT);
    setIsNewRouteConfirmOpen(false);
    showToast("Pronto para traçar uma nova rota.", "info");
  }, [showToast]);

  const handleRequestNewRoute = useCallback(() => {
    if (waypoints.length > 0 && activeRouteId === undefined) {
      setIsNewRouteConfirmOpen(true);
      return;
    }
    resetToNewRoute();
  }, [waypoints.length, activeRouteId, resetToNewRoute]);

  const handleToggleSnap = useCallback(() => {
    setSnapToRoads((prev) => !prev);
  }, []);

  const handleLoadSavedRoute = useCallback(
    (route: RunningRoute) => {
      skipNextRouteComputeRef.current = true;
      setWaypoints(route.waypoints);
      setRouteName(route.name);
      setTargetDistanceKm(route.targetDistanceKm);
      setActiveRouteId(route.id);
      setActiveRouteTags(route.tags);
      setRoutingResult({
        geometry: route.geometry,
        distanceKm: route.actualDistanceKm,
        elevationGainM: route.elevationGainM,
        splits: route.splits,
        mode: "ORS_SNAP",
      });

      const bounds = calculateBounds(route.geometry);
      if (bounds) {
        setBoundsToFit(bounds);
        setFitBoundsVersion((prev) => prev + 1);
      }

      setIsSavedRoutesOpen(false);
      showToast(`Rota "${route.name}" carregada.`, "success");
    },
    [showToast]
  );

  const handleRouteSaved = useCallback(
    (saved: { id: number; name: string; tags: string[] }) => {
      setActiveRouteId(saved.id);
      setRouteName(saved.name);
      setActiveRouteTags(saved.tags);
      setIsSaveModalOpen(false);
      showToast(`Rota "${saved.name}" salva com sucesso.`, "success");
    },
    [showToast]
  );

  const handleRouteDeleted = useCallback(
    (deletedId: number) => {
      if (deletedId === activeRouteId) {
        setActiveRouteId(undefined);
        setActiveRouteTags([]);
      }
    },
    [activeRouteId]
  );

  return (
    <main className="relative h-dvh-screen w-full overflow-hidden bg-canvas text-text-primary">
      <MapCanvas
        theme={theme}
        waypoints={waypoints}
        geometry={routingResult.geometry}
        splits={routingResult.splits}
        boundsToFit={boundsToFit}
        fitBoundsVersion={fitBoundsVersion}
        userLocation={userLocation}
        centerTarget={centerTarget}
        centerVersion={centerVersion}
        onMapClick={handleMapClick}
      />

      <GoalHudCard
        routeName={routeName}
        actualDistanceKm={routingResult.distanceKm}
        targetDistanceKm={targetDistanceKm}
        elevationGainM={routingResult.elevationGainM}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onTargetDistanceChange={setTargetDistanceKm}
        onNewRoute={handleRequestNewRoute}
        onOpenSavedRoutes={() => setIsSavedRoutesOpen(true)}
        onOpenExport={() => setIsExportModalOpen(true)}
      />

      <PlannerDock
        waypointsCount={waypoints.length}
        snapToRoads={snapToRoads}
        isOnline={isOnline}
        routingMode={routingResult.mode}
        isRouting={isRouting}
        isLocating={isLocating}
        onToggleSnap={handleToggleSnap}
        onLocateMe={() => requestUserLocation({ silent: false })}
        onUndo={handleUndo}
        onRequestClear={() => setIsClearConfirmOpen(true)}
        onSaveRoute={() => setIsSaveModalOpen(true)}
      />

      <ConfirmDialog
        isOpen={isClearConfirmOpen}
        title="Limpar rota atual?"
        message="Todos os pontos marcados no mapa serão removidos. Esta ação não pode ser desfeita."
        confirmLabel="Limpar"
        cancelLabel="Cancelar"
        variant="danger"
        onConfirm={handleConfirmClear}
        onCancel={() => setIsClearConfirmOpen(false)}
      />

      <ConfirmDialog
        isOpen={isNewRouteConfirmOpen}
        title="Iniciar nova rota?"
        message="Os pontos atuais ainda não foram salvos. Deseja descartar e começar uma nova rota?"
        confirmLabel="Nova Rota"
        cancelLabel="Cancelar"
        variant="danger"
        onConfirm={resetToNewRoute}
        onCancel={() => setIsNewRouteConfirmOpen(false)}
      />

      <SaveRouteModal
        isOpen={isSaveModalOpen}
        initialName={routeName}
        initialTags={activeRouteTags}
        activeRouteId={activeRouteId}
        actualDistanceKm={routingResult.distanceKm}
        targetDistanceKm={targetDistanceKm}
        elevationGainM={routingResult.elevationGainM}
        waypoints={waypoints}
        routingResult={routingResult}
        onClose={() => setIsSaveModalOpen(false)}
        onSaved={handleRouteSaved}
        onError={(message) => showToast(message, "error")}
      />

      <SavedRoutesDrawer
        isOpen={isSavedRoutesOpen}
        activeRouteId={activeRouteId}
        onClose={() => setIsSavedRoutesOpen(false)}
        onSelectRoute={handleLoadSavedRoute}
        onRouteDeleted={handleRouteDeleted}
        onNotify={showToast}
      />

      <ExportBackupModal
        isOpen={isExportModalOpen}
        activeRouteName={routeName}
        activeRoutingResult={routingResult}
        onClose={() => setIsExportModalOpen(false)}
        onNotify={showToast}
      />

      <Toast toast={toast} onDismiss={dismissToast} />
    </main>
  );
}

export default App;
