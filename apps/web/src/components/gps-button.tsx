"use client";
import { useState } from "react";
import { LocateFixed } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Fills the latitude/longitude inputs of the enclosing form from the device GPS. */
export function GpsButton() {
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="flex items-center gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={(e) => {
          const form = (e.currentTarget as HTMLButtonElement).form;
          if (!navigator.geolocation || !form) return setMsg("GPS not available on this device");
          setMsg("Locating…");
          navigator.geolocation.getCurrentPosition(
            (p) => {
              (form.elements.namedItem("latitude") as HTMLInputElement).value = p.coords.latitude.toFixed(6);
              (form.elements.namedItem("longitude") as HTMLInputElement).value = p.coords.longitude.toFixed(6);
              setMsg(`Captured (±${Math.round(p.coords.accuracy)} m)`);
            },
            (err) => setMsg(err.message),
            { enableHighAccuracy: true, timeout: 15000 },
          );
        }}
      >
        <LocateFixed /> Use my location
      </Button>
      {msg && <span className="text-xs text-muted-foreground">{msg}</span>}
    </div>
  );
}
