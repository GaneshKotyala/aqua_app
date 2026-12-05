import { useQueryClient } from "@tanstack/react-query";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { GpsField, type Gps } from "@/components/gps-field";
import { PhotoPicker } from "@/components/photo-picker";
import { Button, Card, Choice, ErrorText, Input, Screen } from "@/components/ui";
import { EVENT_FIELDS, EVENT_TYPES, today } from "@/lib/format";
import { uploadPhotos, type Photo } from "@/lib/media";
import { errorMessage, supabase } from "@/lib/supabase";

export default function NewEvent() {
  const { cultureId } = useLocalSearchParams<{ cultureId: string }>();
  const qc = useQueryClient();
  const [type, setType] = useState<string>("water_quality");
  const [date, setDate] = useState(today());
  const [vals, setVals] = useState<Record<string, string>>({});
  const [remarks, setRemarks] = useState("");
  const [gps, setGps] = useState<Gps | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const def = EVENT_TYPES.find((t) => t.value === type)!;
  const fields = EVENT_FIELDS[type] ?? [];

  const save = async () => {
    setErr(null);
    const data: Record<string, string | number> = {};
    for (const fd of fields) {
      const raw = (vals[fd.key] ?? "").trim();
      if (!raw) continue;
      if (fd.numeric) {
        const n = Number(raw);
        if (!Number.isFinite(n)) return setErr(`${fd.label} must be a number.`);
        data[fd.key] = n;
      } else data[fd.key] = raw;
    }
    if (gps) { data.gps_lat = gps.latitude; data.gps_lng = gps.longitude; }
    const inspection = "inspection" in def && def.inspection === true;
    if (inspection && !photos.length) return setErr("Inspections need at least one photo as evidence.");
    setBusy(true);
    const { data: ev, error } = await supabase.from("culture_events").insert({
      culture_id: cultureId, stage: def.stage, event_type: type, event_date: date, data, remarks: remarks || null, is_inspection: inspection,
    }).select("id").single();
    if (error) { setBusy(false); return setErr(errorMessage(error)); }
    try { if (photos.length) await uploadPhotos("culture_event", ev.id, photos, def.label, gps); } catch (e) { setErr((e as Error).message); setBusy(false); return; }
    setBusy(false);
    qc.invalidateQueries({ queryKey: ["culture-events", cultureId] });
    router.back();
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: "Record culture event" }} />
      <Card>
        <Choice label="Event" value={type} onChange={(v) => { setType(v); setVals({}); }} options={EVENT_TYPES.map((t) => ({ value: t.value, label: t.label }))} />
        <Input label="Date (YYYY-MM-DD)" value={date} onChangeText={setDate} />
        {fields.map((fd) => (
          <Input key={fd.key} label={fd.label} value={vals[fd.key] ?? ""} keyboardType={fd.numeric ? "decimal-pad" : "default"}
            onChangeText={(v) => setVals((s) => ({ ...s, [fd.key]: v }))} />
        ))}
        <Input label="Remarks" value={remarks} onChangeText={setRemarks} multiline />
        <GpsField value={gps} onChange={setGps} />
        <PhotoPicker photos={photos} onChange={setPhotos} />
      </Card>
      <ErrorText>{err}</ErrorText>
      <Button title="Save record" loading={busy} onPress={save} />
    </Screen>
  );
}
