import { describe, expect, it, vi } from "vitest";
import type { RunningRoute } from "../../types/route";
import {
  downloadFile,
  generateGPX,
  slugifyRouteName,
} from "../exportService";

describe("exportService", () => {
  it("generates valid GPX 1.1 XML with escaped characters and elevation", () => {
    const route: RunningRoute = {
      name: 'Treino 10K & "Parque" <Sul>',
      targetDistanceKm: 10,
      actualDistanceKm: 10.12,
      waypoints: [
        [-46.658, -23.587],
        [-46.648, -23.577],
      ],
      geometry: {
        type: "LineString",
        coordinates: [
          [-46.658, -23.587, 760.4],
          [-46.648, -23.577],
        ],
      },
      splits: [],
      tags: ["#parque"],
      createdAt: new Date("2026-12-13T10:00:00.000Z"),
      updatedAt: new Date("2026-12-13T10:00:00.000Z"),
    };

    const gpx = generateGPX(route);

    expect(gpx).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(gpx).toContain(
      '<gpx version="1.1" creator="RunMapper PWA" xmlns="http://www.topografix.com/GPX/1/1">'
    );
    expect(gpx).toContain(
      "<name>Treino 10K &amp; &quot;Parque&quot; &lt;Sul&gt;</name>"
    );
    expect(gpx).toContain("<time>2026-12-13T10:00:00.000Z</time>");
    expect(gpx).toContain(
      '<trkpt lat="-23.587" lon="-46.658"><ele>760.4</ele></trkpt>'
    );
    expect(gpx).toContain('<trkpt lat="-23.577" lon="-46.648"></trkpt>');
  });

  it("slugifies route names cleanly", () => {
    expect(slugifyRouteName("Longão do Ibirapuera 21K!")).toBe(
      "longao-do-ibirapuera-21k"
    );
    expect(slugifyRouteName("   ")).toBe("runmapper-route");
  });

  it("triggers browser file download and cleans up object URL", () => {
    const createObjectURL = vi.fn().mockReturnValue("blob:mock-url");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", {
      createObjectURL,
      revokeObjectURL,
    });

    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    downloadFile("<gpx />", "rota.gpx", "application/gpx+xml");

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:mock-url");

    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
});
