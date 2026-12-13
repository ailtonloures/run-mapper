import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const {
  mockSetStyle,
  mockSetData,
  mockSetPaintProperty,
  mockFitBounds,
  mockFlyTo,
  mockMarkerSetLngLat,
  mockMarkerAddTo,
  mockMarkerRemove,
  registeredHandlers,
} = vi.hoisted(() => ({
  mockSetStyle: vi.fn(),
  mockSetData: vi.fn(),
  mockSetPaintProperty: vi.fn(),
  mockFitBounds: vi.fn(),
  mockFlyTo: vi.fn(),
  mockMarkerSetLngLat: vi.fn(),
  mockMarkerAddTo: vi.fn(),
  mockMarkerRemove: vi.fn(),
  registeredHandlers: new Map<string, (event?: unknown) => void>(),
}));

vi.mock("maplibre-gl", () => {
  class MockMarker {
    setLngLat(coords: [number, number]) {
      mockMarkerSetLngLat(coords);
      return this;
    }
    addTo() {
      mockMarkerAddTo();
      return this;
    }
    remove() {
      mockMarkerRemove();
    }
  }

  class MockMap {
    private styleLoaded = true;
    private sources = new Map<string, { setData: typeof mockSetData }>();
    private layers = new Set<string>();

    getCanvas() {
      return { style: { cursor: "" } };
    }
    on(event: string, handler: (event?: unknown) => void) {
      registeredHandlers.set(event, handler);
    }
    off(event: string) {
      registeredHandlers.delete(event);
    }
    isStyleLoaded() {
      return this.styleLoaded;
    }
    getSource(id: string) {
      return this.sources.get(id);
    }
    addSource(id: string) {
      this.sources.set(id, { setData: mockSetData });
    }
    getLayer(id: string) {
      return this.layers.has(id) ? { id } : undefined;
    }
    addLayer(layer: { id: string }) {
      this.layers.add(layer.id);
    }
    setPaintProperty(id: string, prop: string, value: unknown) {
      mockSetPaintProperty(id, prop, value);
    }
    setStyle(styleUrl: string) {
      mockSetStyle(styleUrl);
    }
    fitBounds(bounds: unknown, options: unknown) {
      mockFitBounds(bounds, options);
    }
    flyTo(options: unknown) {
      mockFlyTo(options);
    }
    remove() {
      // noop
    }
  }

  return {
    default: {
      Map: MockMap,
      Marker: MockMarker,
    },
  };
});

import App from "../../App";

describe("App planner orchestration", () => {
  beforeEach(() => {
    window.localStorage.clear();
    registeredHandlers.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it("plots waypoints on map click, updates distance, and clears via custom ConfirmDialog", async () => {
    render(<App />);

    const clickHandler = registeredHandlers.get("click");
    expect(clickHandler).toBeDefined();

    // Click two points ~1.5 km apart in São Paulo (offline direct fallback since no API key)
    clickHandler?.({ lngLat: { lng: -46.658, lat: -23.588 } });
    clickHandler?.({ lngLat: { lng: -46.643, lat: -23.588 } });

    await waitFor(() => {
      const readout = screen.getByTestId("distance-readout").textContent ?? "";
      expect(readout.startsWith("0.00")).toBe(false);
    });

    // Click "Limpar" -> opens custom ConfirmDialog (never window.confirm)
    fireEvent.click(screen.getByRole("button", { name: "Limpar" }));
    expect(screen.getByRole("dialog")).toBeTruthy();

    fireEvent.click(screen.getAllByRole("button", { name: "Limpar" })[1]);
    await waitFor(() => {
      expect(screen.getByTestId("distance-readout").textContent).toBe(
        "0.00 / 10.0 km"
      );
    });
  });

  it("toggles theme between dark and light on document and MapLibre style", () => {
    render(<App />);

    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");

    fireEvent.click(
      screen.getByLabelText("Mudar para tema Daylight Runner")
    );

    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    expect(mockSetStyle).toHaveBeenCalledWith(
      "https://tiles.openfreemap.org/styles/liberty"
    );
  });

  it("centers map on user geolocation (e.g. Rio de Janeiro) on startup and via GPS button", async () => {
    const getCurrentPosition = vi.fn(
      (success: PositionCallback) => {
        success({
          coords: {
            latitude: -22.9068,
            longitude: -43.1729,
            accuracy: 10,
            altitude: null,
            altitudeAccuracy: null,
            heading: null,
            speed: null,
            toJSON: () => ({}),
          },
          timestamp: Date.now(),
          toJSON: () => ({}),
        });
      }
    );

    Object.defineProperty(navigator, "geolocation", {
      value: { getCurrentPosition },
      configurable: true,
    });

    render(<App />);

    await waitFor(() => {
      expect(mockFlyTo).toHaveBeenCalledWith(
        expect.objectContaining({
          center: [-43.1729, -22.9068],
        })
      );
    });

    mockFlyTo.mockClear();
    fireEvent.click(screen.getByLabelText("Centralizar na minha localização"));

    await waitFor(() => {
      expect(mockFlyTo).toHaveBeenCalledWith(
        expect.objectContaining({
          center: [-43.1729, -22.9068],
        })
      );
    });
  });

  it("resets route via Nova Rota button without reloading the page", async () => {
    render(<App />);

    const clickHandler = registeredHandlers.get("click");
    clickHandler?.({ lngLat: { lng: -43.18, lat: -22.91 } });
    clickHandler?.({ lngLat: { lng: -43.165, lat: -22.91 } });

    await waitFor(() => {
      const readout = screen.getByTestId("distance-readout").textContent ?? "";
      expect(readout.startsWith("0.00")).toBe(false);
    });

    fireEvent.click(screen.getByLabelText("Nova rota"));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Nova Rota" }));

    await waitFor(() => {
      expect(screen.getByTestId("distance-readout").textContent).toBe(
        "0.00 / 10.0 km"
      );
    });
  });
});
