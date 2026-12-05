import { useQueryClient } from "@tanstack/react-query";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { GpsField, type Gps } from "@/components/gps-field";
import { PhotoPicker } from "@/components/photo-picker";
import { Button, Card, Choice, ErrorText, Input, Muted, Screen } from "@/components/ui";
import { today } from "@/lib/format";
import { uploadPhotos, type Photo } from "@/lib/media";
import { errorMessage, supabase } from "@/lib/supabase";

export default function NewPond() {
  const { farmId } = useLocalSearchParams<{ farmId: string }>();
  const qc = useQueryClient();
  const [f, setF] = useState({ name: "", area: "", depth: "", pond_type: "earthen", water_source: "", water_type: "brackish", ownership: "owned", lessor: "", lease_start: today(), lease_end: "" });
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }));
  const [gps, setGps] = useState<Gps | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const save = async () => {
    setErr(null);
    const area = Number(f.area);
    if (!f.name.trim()) return setErr("Pond name is required.");
    if (!(area > 0)) return setErr("Area must be a positive number of acres.");
    if (!gps) return setErr("Capture the pond's GPS location while standing at the pond.");
    if (f.ownership === "leased" && !f.lessor.trim()) return setErr("Lessor (land owner) name is required for a leased pond.");
    if (!photos.length) return setErr("Add at least one photo of the pond.");
    setBusy(true);
    const { data: farm, error: fe } = await supabase.from("farms").select("farmer_id").eq("id", farmId).single();
    if (fe) { setBusy(false); return setErr(errorMessage(fe)); }
    const { data, error } = await supabase.from("ponds").insert({
      farm_id: farmId, farmer_id: farm.farmer_id, name: f.name.trim(), area_acres: area, depth_m: f.depth ? Number(f.depth) : null,
      pond_type: f.pond_type, water_source: f.water_source || null, water_type: f.water_type, ownership_type: f.ownership,
      latitude: gps.latitude, longitude: gps.longitude,
    }).select("id").single();
    if (error) { setBusy(false); return setErr(errorMessage(error)); }
    try {
      if (f.ownership === "leased") {
        const { error: te } = await supabase.from("pond_tenures").update({ lessor_name: f.lessor.trim(), lease_start: f.lease_start || null, lease_end: f.lease_end || null })
          .eq("pond_id", data.id).is("effective_to", null);
        if (te) throw new Error(errorMessage(te));
      }
      await uploadPhotos("pond", data.id, photos, "Pond photo", gps);
    } catch (e) { setErr(`Pond saved, but: ${(e as Error).message}`); setBusy(false); return; }
    setBusy(false);
    qc.invalidateQueries({ queryKey: ["farmer-farms"] });
    router.back();
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: "Add pond" }} />
      <Card>
        <Input label="Pond name / number" required value={f.name} onChangeText={set("name")} />
        <Input label="Area (acres)" required value={f.area} onChangeText={set("area")} keyboardType="decimal-pad" />
        <Input label="Depth (m)" value={f.depth} onChangeText={set("depth")} keyboardType="decimal-pad" />
        <Choice label="Pond type" value={f.pond_type} onChange={set("pond_type")} options={[{ value: "earthen", label: "Earthen" }, { value: "lined", label: "Lined" }, { value: "concrete", label: "Concrete" }]} />
        <Choice label="Water type" value={f.water_type} onChange={set("water_type")} options={[{ value: "freshwater", label: "Freshwater" }, { value: "brackish", label: "Brackish" }, { value: "saline", label: "Saline" }]} />
        <Input label="Water source" value={f.water_source} onChangeText={set("water_source")} placeholder="Canal, creek, borewell…" />
        <Choice label="Ownership" value={f.ownership} onChange={set("ownership")} options={[{ value: "owned", label: "Owned" }, { value: "leased", label: "Leased" }]} />
        {f.ownership === "leased" && <>
          <Input label="Lessor (land owner)" required value={f.lessor} onChangeText={set("lessor")} />
          <Input label="Lease start (YYYY-MM-DD)" value={f.lease_start} onChangeText={set("lease_start")} />
          <Input label="Lease end (YYYY-MM-DD)" value={f.lease_end} onChangeText={set("lease_end")} />
          <Muted>Upload the lease agreement from the web app (sensitive documents).</Muted>
        </>}
        <GpsField value={gps} onChange={setGps} required label="Pond GPS location" />
        <PhotoPicker photos={photos} onChange={setPhotos} label="Pond photos *" />
      </Card>
      <ErrorText>{err}</ErrorText>
      <Button title="Save pond" loading={busy} onPress={save} />
    </Screen>
  );
}
