export default function Loading() {
  return (
    <div className="grid gap-3">
      <div className="h-8 w-64 animate-pulse rounded bg-muted" />
      <div className="grid gap-3 sm:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-24 animate-pulse rounded-xl bg-muted" />)}</div>
      <div className="h-72 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}
