import { useState } from "react";
import { View } from "react-native";
import { Text } from "@/components/text";
import { currentGps } from "@/lib/media";
import { Button, st } from "./ui";

export type Gps = { latitude: number; longitude: number; accuracy: number | null };

/** Captures the device position while standing at the site. */
export function GpsField({ value, onChange, label = "GPS location", required }: { value: Gps | null; onChange: (g: Gps) => void; label?: string; required?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const capture = async () => {
    setBusy(true); setErr(null);
    try { onChange(await currentGps()); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <View style={{ gap: 6 }}>
      <Text style={st.label}>{label}{required ? " *" : ""}</Text>
      {value ? (
        <Text style={st.body}>{value.latitude}, {value.longitude}{value.accuracy ? `  (±${Math.round(value.accuracy)} m)` : ""}</Text>
      ) : <Text style={st.muted}>Stand at the site and capture the location.</Text>}
      <Button title={value ? "Recapture location" : "Capture current location"} variant="outline" loading={busy} onPress={capture} />
      {err ? <Text style={st.err}>{err}</Text> : null}
    </View>
  );
}
