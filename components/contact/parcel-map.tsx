"use client";
// A small Leaflet map showing one parcel's outline on an OpenStreetMap background.
// Leaflet needs the browser (it touches `window`), so it's loaded inside useEffect.
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import type { ParcelGeometry } from "@/drizzle/schema";

export function ParcelMap({ geometry }: { geometry: ParcelGeometry }) {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let map: import("leaflet").Map | null = null;
    let cancelled = false;

    import("leaflet").then((L) => {
      if (cancelled || !container.current) return;
      // Don't hijack scrolling: no mouse-wheel zoom, and on phones a one-finger drag
      // scrolls the page instead of panning the map (pinch still zooms).
      map = L.map(container.current, { scrollWheelZoom: false, dragging: !L.Browser.mobile });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);
      const outline = L.geoJSON(geometry as GeoJSON.GeoJsonObject, {
        style: { color: "#1d4ed8", weight: 3, fillOpacity: 0.15 },
      }).addTo(map);
      map.fitBounds(outline.getBounds(), { padding: [24, 24], maxZoom: 19 });
    });

    // Tear the map down when the card goes away (or React re-runs the effect).
    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [geometry]);

  // `isolate` keeps Leaflet's high z-index layers from covering the nav bar when scrolling.
  return <div ref={container} className="isolate h-64 w-full overflow-hidden rounded-md border border-zinc-200" />;
}
