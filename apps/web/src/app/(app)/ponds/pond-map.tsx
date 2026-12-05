import Link from "next/link";

type P = { id: string; lat: number; lng: number; label: string; active: boolean };

/**
 * Lightweight map: a bounding-box OpenStreetMap embed plus an SVG overlay of all ponds
 * projected into the same box (Web Mercator), so it needs no map SDK or API key.
 */
export function PondMap({ points }: { points: P[] }) {
  if (!points.length) return null;
  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  const pad = 0.02;
  let minLat = Math.min(...lats) - pad, maxLat = Math.max(...lats) + pad;
  let minLng = Math.min(...lngs) - pad, maxLng = Math.max(...lngs) + pad;
  // keep a sensible aspect ratio (~16:9 in mercator)
  const y = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
  const span = Math.max(maxLng - minLng, ((y(maxLat) - y(minLat)) * 180) / Math.PI * (16 / 9));
  const cx = (minLng + maxLng) / 2;
  minLng = cx - span / 2; maxLng = cx + span / 2;
  const cy = (y(minLat) + y(maxLat)) / 2;
  const half = ((span * Math.PI) / 180) * (9 / 16) / 2;
  const toLat = (v: number) => (Math.atan(Math.exp(v)) * 360) / Math.PI - 90;
  minLat = toLat(cy - half); maxLat = toLat(cy + half);
  const px = (p: P) => ((p.lng - minLng) / (maxLng - minLng)) * 100;
  const py = (p: P) => ((y(maxLat) - y(p.lat)) / (y(maxLat) - y(minLat))) * 100;
  return (
    <div className="relative aspect-video overflow-hidden rounded-lg border">
      <iframe
        title="Pond map"
        className="pointer-events-none absolute inset-0 h-full w-full"
        loading="lazy"
        src={`https://www.openstreetmap.org/export/embed.html?bbox=${minLng},${minLat},${maxLng},${maxLat}&layer=mapnik`}
      />
      {points.map((p) => (
        <Link
          key={p.id}
          href={`/ponds/${p.id}`}
          title={p.label}
          className="group absolute -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${px(p)}%`, top: `${py(p)}%` }}
        >
          <span className={`block size-3.5 rounded-full border-2 border-white shadow ${p.active ? "bg-[#257de0]" : "bg-[#8a8a8a]"}`} />
          <span className="pointer-events-none absolute left-4 top-1/2 hidden -translate-y-1/2 whitespace-nowrap rounded bg-card px-2 py-0.5 text-xs shadow group-hover:block">{p.label}</span>
        </Link>
      ))}
      <div className="absolute bottom-2 left-2 flex gap-3 rounded bg-card/90 px-2 py-1 text-xs">
        <span className="flex items-center gap-1"><span className="size-2.5 rounded-full bg-[#257de0]" /> Active culture</span>
        <span className="flex items-center gap-1"><span className="size-2.5 rounded-full bg-[#8a8a8a]" /> Idle</span>
      </div>
    </div>
  );
}
