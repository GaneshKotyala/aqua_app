import { useQueryClient } from "@tanstack/react-query";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { GpsField, type Gps } from "@/components/gps-field";
import { PhotoPicker } from "@/components/photo-picker";
import { Button, Card, Choice, ErrorText, Input, Screen } from "@/components/ui";
import { DISTRICTS } from "@/lib/format";
import { uploadPhotos, type Photo } from "@/lib/media";
import { errorMessage, supabase } from "@/lib/supabase";

export default function NewFarm() {
  const p = useLocalSearchParams<{ farmerId: string; district?: string; village?: string; mandal?: string }>();
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [village, setVillage] = useState(p.village ?? "");
  const [mandal, setMandal] = useState(p.mandal ?? "");
  const [district, setDistrict] = useState(p.district ?? "");
  const [area, setArea] = useState("");
  const [location, setLocation] = useState("");
  const [gps, setGps] = useState<Gps | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const save = async () => {
    setErr(null);
    if (!name.trim() || !district) return setErr("Farm name and district are required.");
    const acres = area ? Number(area) : null;
    if (acres !== null && !(acres > 0)) return setErr("Total area must be a positive number.");
    setBusy(true);
    const { data, error } = await supabase.from("farms").insert({
      farmer_id: p.farmerId, name: name.trim(), village: village || null, mandal: mandal || null, district,
      location_text: location || null, total_area_acres: acres, latitude: gps?.latitude ?? null, longitude: gps?.longitude ?? null,
    }).select("id").single();
    if (error) { setBusy(false); return setErr(errorMessage(error)); }
    try { if (photos.length) await uploadPhotos("farm", data.id, photos, "Farm photo", gps); } catch (e) { setErr((e as Error).message); }
    setBusy(false);
    qc.invalidateQueries({ queryKey: ["farmer-farms", p.farmerId] });
    router.back();
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: "Add farm" }} />
      <Card>
        <Input label="Farm name" required value={name} onChangeText={setName} />
        <Input label="Village" value={village} onChangeText={setVillage} />
        <Input label="Mandal" value={mandal} onChangeText={setMandal} />
        <Choice label="District *" value={district} onChange={setDistrict} options={DISTRICTS.map((d) => ({ value: d, label: d }))} />
        <Input label="Location / landmark" value={location} onChangeText={setLocation} />
        <Input label="Total area (acres)" value={area} onChangeText={setArea} keyboardType="decimal-pad" />
        <GpsField value={gps} onChange={setGps} />
        <PhotoPicker photos={photos} onChange={setPhotos} />
      </Card>
      <ErrorText>{err}</ErrorText>
      <Button title="Save farm" loading={busy} onPress={save} />
    </Screen>
  );
}
