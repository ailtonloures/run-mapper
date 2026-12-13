import type { RunningRoute } from "../types/route";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function slugifyRouteName(name: string): string {
  const normalized = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return normalized || "runmapper-route";
}

export function generateGPX(
  route: Pick<RunningRoute, "name" | "geometry"> & { createdAt?: Date }
): string {
  const safeName = escapeXml(route.name.trim() || "RunMapper Route");
  const timestamp = (route.createdAt ?? new Date()).toISOString();
  const coordinates = route.geometry?.coordinates ?? [];

  const trackPoints = coordinates
    .map((coord) => {
      const [lon, lat, ele] = coord;
      const eleTag =
        typeof ele === "number" && Number.isFinite(ele)
          ? `<ele>${ele.toFixed(1)}</ele>`
          : "";
      return `      <trkpt lat="${lat}" lon="${lon}">${eleTag}</trkpt>`;
    })
    .join("\n");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<gpx version="1.1" creator="RunMapper PWA" xmlns="http://www.topografix.com/GPX/1/1">',
    "  <metadata>",
    `    <name>${safeName}</name>`,
    `    <time>${timestamp}</time>`,
    "  </metadata>",
    "  <trk>",
    `    <name>${safeName}</name>`,
    "    <trkseg>",
    trackPoints,
    "    </trkseg>",
    "  </trk>",
    "</gpx>",
  ]
    .filter((line) => line !== "")
    .join("\n");
}

export function downloadFile(
  content: string,
  filename: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
