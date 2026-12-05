import { useQueryClient } from "@tanstack/react-query";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { GpsField, type Gps } from "@/components/gps-field";
import { PhotoPicker } from "@/components/photo-picker";
import { Button, Card, Choice, ErrorText, Input, Muted, Screen } from "@/components/ui";
import { today } from "@/lib/format";
import { uploadPhotos, type Photo } from "@/lib/media";
import { errorMessage, supabase } from "@/lib/supabase";

export default function NewHarvest() {
  const { cultureId } = useLocalSearchParams<{ cultureId: string }>();
  const qc = useQueryClient();
  const [f, setF] = useState({ date: today(), qty: "", rejected: "0", count: "", size: "", quality: "A", method: "full_drain", partial: "no" });
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }));
  const [gps, setGps] = useState<Gps | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const save = async () => {
    setErr(null);
    const qty = Number(f.qty), rej = Number(f.rejected || 0);
    if (!(qty > 0)) return setErr("Harvest quantity must be greater than zero.");
    if (rej < 0 || rej > qty) return setErr("Rejected quantity must be between 0 and the harvest quantity.");
    if (!photos.length) return setErr("Add at least one harvest photo.");
    setBusy(true);
    const { data, error } = await supabase.from("harvests").insert({
      culture_id: cultureId, harvest_date: f.date, quantity_kg: qty, rejected_kg: rej,
      count_per_kg: f.count ? Number(f.count) : null, size_grade: f.size || null, quality_grade: f.quality || null,
      harvest_method: f.method, is_partial: f.partial === "yes",
    }).select("id").single();
    if (error) { setBusy(false); return setErr(errorMessage(error)); }
    try { await uploadPhotos("harvest", data.id, photos, "Harvest photo", gps); } catch (e) { setErr(`Harvest saved, but: ${(e as Error).message}`); setBusy(false); return; }
    setBusy(false);
    qc.invalidateQueries({ queryKey: ["culture-harvests", cultureId] });
    qc.invalidateQueries({ queryKey: ["culture", cultureId] });
    router.back();
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: "Record harvest" }} />
      <Muted>The harvest must be verified before any buyer can procure it.</Muted>
      <Card>
        <Input label="Harvest date (YYYY-MM-DD)" required value={f.date} onChangeText={set("date")} />
        <Choice label="Harvest" value={f.partial} onChange={set("partial")} options={[{ value: "no", label: "Final (completes culture)" }, { value: "yes", label: "Partial" }]} />
        <Input label="Quantity (kg)" required value={f.qty} onChangeText={set("qty")} keyboardType="decimal-pad" />
        <Input label="Rejected at pond (kg)" value={f.rejected} onChangeText={set("rejected")} keyboardType="decimal-pad" />
        <Input label="Count per kg" value={f.count} onChangeText={set("count")} keyboardType="number-pad" />
        <Input label="Size grade" value={f.size} onChangeText={set("size")} placeholder="e.g. 40 count" />
        <Choice label="Quality grade" value={f.quality} onChange={set("quality")} options={["A", "B", "C"].map((g) => ({ value: g, label: g }))} />
        <Choice label="Method" value={f.method} onChange={set("method")} options={[{ value: "full_drain", label: "Full drain" }, { value: "cast_net", label: "Cast net" }, { value: "drag_net", label: "Drag net" }]} />
        <GpsField value={gps} onChange={setGps} />
        <PhotoPicker photos={photos} onChange={setPhotos} label="Harvest photos *" />
      </Card>
      <ErrorText>{err}</ErrorText>
      <Button title="Save harvest" loading={busy} onPress={save} />
    </Screen>
  );
}
