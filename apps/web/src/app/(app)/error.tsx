"use client";
import { Button } from "@/components/ui/button";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-6">
      <p className="font-medium text-destructive">Something went wrong</p>
      <p className="mt-1 text-sm text-muted-foreground">{error.message || "Unexpected error"}{error.digest && ` (ref ${error.digest})`}</p>
      <Button variant="outline" size="sm" className="mt-3" onClick={reset}>Try again</Button>
    </div>
  );
}
