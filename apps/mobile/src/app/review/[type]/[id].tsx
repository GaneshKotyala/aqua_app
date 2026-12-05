import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Alert, View } from "react-native";
import { EvidencePhotos, VerificationHistory } from "@/components/evidence";
import { PhotoPicker } from "@/components/photo-picker";
import { Badge, Button, Card, Choice, Empty, ErrorText, H1, H2, Input, Loading, Muted, Row, Screen } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { fmtDate, humanize, speciesLabel } from "@/lib/format";
import { uploadPhotos, type Photo } from "@/lib/media";
import { errorMessage, must, supabase } from "@/lib/supabase";

type Entity = "farmer" | "farm" | "pond" | "culture" | "harvest";
const TABLE: Record<Entity, string> = { farmer: "farmers", farm: "farms", pond: "ponds", culture: "cultures", harvest: "harvests" };

/** Fields a verifier needs to check, per record type. */
const FIELDS: Record<Entity, [string, string][]> = {
  farmer: [["full_name", "Name"], ["mobile", "Mobile"], ["village", "Village"], ["mandal", "Mandal"], ["district", "District"], ["pincode", "PIN code"], ["address", "Address"]],
  farm: [["name", "Farm"], ["village", "Village"], ["mandal", "Mandal"], ["district", "District"], ["total_area_acres", "Area (acres)"], ["latitude", "Latitude"], ["longitude", "Longitude"]],
  pond: [["name", "Pond"], ["area_acres", "Area (acres)"], ["depth_m", "Depth (m)"], ["pond_type", "Type"], ["water_type", "Water"], ["water_source", "Source"], ["ownership_type", "Ownership"], ["latitude", "Latitude"], ["longitude", "Longitude"]],
  culture: [["species", "Species"], ["culture_type", "Culture type"], ["seed_supplier", "Seed supplier"], ["seed_hatchery_code", "Hatchery code"], ["seed_quantity", "Seed quantity"], ["stocking_date", "Stocking date"], ["expected_harvest_date", "Expected harvest"], ["overlap_exception_reason", "Overlap exception"]],
  harvest: [["harvest_date", "Harvest date"], ["species", "Species"], ["quantity_kg", "Quantity (kg)"], ["rejected_kg", "Rejected (kg)"], ["count_per_kg", "Count/kg"], ["size_grade", "Size"], ["quality_grade", "Quality"], ["harvest_method", "Method"], ["is_partial", "Partial"]],
};

const show = (k: string, v: unknown) => {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (k.endsWith("_date")) return fmtDate(String(v));
  if (k === "species") return speciesLabel(String(v));
  if (["pond_type", "water_type", "ownership_type", "culture_type", "harvest_method"].includes(k)) return humanize(String(v));
  return String(v);
};

export default function Review() {
  const { type, id } = useLocalSearchParams<{ type: Entity; id: string }>();
  const { profile } = useAuth();
  const qc = useQueryClient();
  const [decision, setDecision] = useState<"approved" | "correction_requested" | "rejected">("approved");
  const [remarks, setRemarks] = useState("");
  const [gpsChecked, setGpsChecked] = useState<"yes" | "no">("yes");
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const rec = useQuery({
    queryKey: ["review", type, id],
    enabled: type in TABLE,
    queryFn: () => must(supabase.from(TABLE[type]).select("*").eq("id", id).single()) as Promise<Record<string, unknown>>,
  });
  if (!(type in TABLE)) return <Screen><Empty text="Unknown record type" /></Screen>;
  if (rec.isLoading) return <Loading />;
  const r = rec.data;
  if (!r) return <Screen><Empty text={rec.error?.message ?? "Record not found"} /></Screen>;
  const ownRecord = r.created_by === profile?.id;
  const locked = r.verification_status === "approved";

  const submit = async () => {
    setErr(null);
    if (decision !== "approved" && !remarks.trim()) return setErr("Remarks are required when rejecting or requesting a correction.");
    setBusy(true);
    try {
      const evidence = photos.length ? await uploadPhotos(type, id, photos, "Verification evidence") : [];
      const { error } = await supabase.rpc("verify_record", {
        p_entity: type, p_entity_id: id, p_status: decision, p_remarks: remarks.trim() || null,
        p_evidence_paths: evidence, p_gps_checked: type === "pond" || type === "farm" ? gpsChecked === "yes" : null,
      });
      if (error) throw new Error(errorMessage(error));
      qc.invalidateQueries();
      Alert.alert("Saved", `Record marked as ${humanize(decision)}.`);
      router.back();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen refreshing={rec.isFetching} onRefresh={rec.refetch}>
      <Stack.Screen options={{ title: `Review ${humanize(type)}` }} />
      <View style={{ gap: 4 }}>
        <H1>{String(r.code)}</H1>
        <Badge status={String(r.verification_status)} />
      </View>
      <Card>
        {FIELDS[type].map(([k, label]) => <Row key={k} k={label} v={show(k, r[k])} />)}
        <Row k="Submitted" v={fmtDate(String(r.updated_at))} />
      </Card>
      {type === "farmer" && <Button title="Open farmer profile" variant="outline" onPress={() => router.push(`/farmer/${id}`)} />}
      {type === "culture" && <Button title="Open culture records" variant="outline" onPress={() => router.push(`/culture/${id}`)} />}
      <EvidencePhotos entityType={type} entityId={id} />

      {locked ? (
        <Card><Muted>This record is verified and locked. To change it, an admin must reopen it for correction in the web app.</Muted></Card>
      ) : ownRecord && profile?.role === "verifier" ? (
        <Card><Muted>You created this record, so another verifier must review it.</Muted></Card>
      ) : (
        <Card>
          <H2>Decision</H2>
          <Choice label="Outcome" value={decision} onChange={setDecision} options={[
            { value: "approved", label: "Approve" }, { value: "correction_requested", label: "Request correction" }, { value: "rejected", label: "Reject" }]} />
          {(type === "pond" || type === "farm") && (
            <Choice label="GPS checked on site?" value={gpsChecked} onChange={setGpsChecked} options={[{ value: "yes", label: "Yes" }, { value: "no", label: "No" }]} />
          )}
          <Input label={decision === "approved" ? "Remarks (optional)" : "Remarks"} required={decision !== "approved"} value={remarks} onChangeText={setRemarks} multiline />
          <PhotoPicker photos={photos} onChange={setPhotos} label="Evidence photos" />
          <ErrorText>{err}</ErrorText>
          <Button title="Submit decision" loading={busy} variant={decision === "rejected" ? "danger" : decision === "approved" ? "success" : "primary"} onPress={submit} />
        </Card>
      )}
      <VerificationHistory entityType={type} entityId={id} />
    </Screen>
  );
}
