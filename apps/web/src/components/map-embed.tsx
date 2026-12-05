import { ExternalLink } from "lucide-react";

/** OpenStreetMap embed (no API key required) with a link out to Google Maps. */
export function MapEmbed({ lat, lng, zoomSpan = 0.01, height = 260 }: { lat: number; lng: number; zoomSpan?: number; height?: number }) {
  const bbox = [lng - zoomSpan, lat - zoomSpan / 1.6, lng + zoomSpan, lat + zoomSpan / 1.6].join(",");
  return (
    <div className="overflow-hidden rounded-lg border">
      <iframe
        title="Location map"
        className="w-full"
        style={{ height }}
        loading="lazy"
        src={`https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lng}`}
      />
      <a
        href={`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`}
        target="_blank"
        rel="noreferrer"
        className="flex items-center gap-1 border-t px-3 py-1.5 text-xs text-primary hover:underline"
      >
        {lat.toFixed(5)}, {lng.toFixed(5)} · Open in Google Maps <ExternalLink className="size-3" />
      </a>
    </div>
  );
}
