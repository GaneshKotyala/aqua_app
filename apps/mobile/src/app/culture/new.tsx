import { useQueryClient } from "@tanstack/react-query";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Button, Card, Choice, ErrorText, Input, Muted, Screen } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { SPECIES, today } from "@/lib/format";
import { errorMessage, supabase } from "@/lib/supabase";

export default function NewCulture() {
  const { pondId, pondName } = useLocalSearchParams<{ pondId: string; pondName?: string }>();
  const { profile } = useAuth();
  const qc = useQueryClient();
  const [f, setF] = useState({ species: "vannamei", culture_type: "semi_intensive", seed_supplier: "", seed_hatchery_code: "", seed_quantity: "", stocking_date: today(), density: "", expected: "", exception: "" });
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const canOverride = profile?.role === "admin" || profile?.role === "super_admin";

  const save = async () => {
    setErr(null);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.stocking_date)) return setErr("Stocking date must be YYYY-MM-DD.");
    if (f.expected && f.expected < f.stocking_date) return setErr("Expected harvest cannot be before stocking.");
    setBusy(true);
    const { data, error } = await supabase.from("cultures").insert({
      pond_id: pondId, species: f.species, culture_type: f.culture_type, seed_supplier: f.seed_supplier || null,
      seed_hatchery_code: f.seed_hatchery_code || null, seed_quantity: f.seed_quantity ? Number(f.seed_quantity) : null,
      stocking_date: f.stocking_date, stocking_density_per_m2: f.density ? Number(f.density) : null,
      expected_harvest_date: f.expected || null,
      field_officer_id: profile?.role === "field_officer" ? profile.id : null,
      overlap_exception_reason: canOverride && f.exception.trim() ? f.exception.trim() : null,
    }).select("id").single();
    setBusy(false);
    if (error) return setErr(errorMessage(error));
    qc.invalidateQueries({ queryKey: ["farmer-cultures"] });
    qc.invalidateQueries({ queryKey: ["home-cultures"] });
    router.replace(`/culture/${data.id}`);
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: "New culture cycle" }} />
      <Muted>Pond: {pondName ?? pondId}. A pond can have only one active culture at a time.</Muted>
      <Card>
        <Choice label="Species" value={f.species} onChange={set("species")} options={SPECIES} />
        <Choice label="Culture type" value={f.culture_type} onChange={set("culture_type")} options={[
          { value: "extensive", label: "Extensive" }, { value: "semi_intensive", label: "Semi-intensive" }, { value: "intensive", label: "Intensive" }]} />
        <Input label="Seed supplier / hatchery" value={f.seed_supplier} onChangeText={set("seed_supplier")} />
        <Input label="Hatchery code" value={f.seed_hatchery_code} onChangeText={set("seed_hatchery_code")} />
        <Input label="Seed quantity" value={f.seed_quantity} onChangeText={set("seed_quantity")} keyboardType="number-pad" />
        <Input label="Stocking date (YYYY-MM-DD)" required value={f.stocking_date} onChangeText={set("stocking_date")} />
        <Input label="Stocking density (per m²)" value={f.density} onChangeText={set("density")} keyboardType="decimal-pad" />
        <Input label="Expected harvest date (YYYY-MM-DD)" value={f.expected} onChangeText={set("expected")} />
        {canOverride && <Input label="Overlap exception reason (admins only)" value={f.exception} onChangeText={set("exception")} multiline
          placeholder="Only if this pond already has an active culture" />}
      </Card>
      <ErrorText>{err}</ErrorText>
      <Button title="Start culture" loading={busy} onPress={save} />
    </Screen>
  );
}
