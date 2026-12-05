import { useQuery } from "@tanstack/react-query";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { EvidencePhotos, VerificationHistory } from "@/components/evidence";
import { Badge, Button, Card, Empty, H1, H2, ListItem, Loading, Muted, Row, Screen } from "@/components/ui";
import { isFieldEditor, isVerifier, useAuth } from "@/lib/auth";
import { fmtDate, speciesLabel } from "@/lib/format";
import { must, supabase } from "@/lib/supabase";

export default function FarmerDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useAuth();
  const farmer = useQuery({ queryKey: ["farmer", id], queryFn: () => must(supabase.from("farmers").select("*").eq("id", id).single()) });
  const farms = useQuery({
    queryKey: ["farmer-farms", id],
    queryFn: () => must(supabase.from("farms").select("id, code, name, village, total_area_acres, verification_status, ponds(id, code, name, area_acres, ownership_type, verification_status)").eq("farmer_id", id).order("created_at")),
  });
  const cultures = useQuery({
    queryKey: ["farmer-cultures", id],
    queryFn: () => must(supabase.from("cultures").select("id, code, species, stocking_date, status, verification_status, pond:ponds(name)").eq("farmer_id", id).order("stocking_date", { ascending: false })),
  });
  const refresh = () => { farmer.refetch(); farms.refetch(); cultures.refetch(); };

  if (farmer.isLoading) return <Loading />;
  const f = farmer.data;
  if (!f) return <Screen><Empty text={farmer.error?.message ?? "Farmer not found"} /></Screen>;
  const canEdit = isFieldEditor(profile?.role);

  return (
    <Screen refreshing={farmer.isFetching} onRefresh={refresh}>
      <Stack.Screen options={{ title: f.code }} />
      <View style={{ gap: 4 }}>
        <H1>{f.full_name}</H1>
        <Badge status={f.verification_status} />
      </View>
      <Card>
        <Row k="Farmer ID" v={f.code} />
        <Row k="Mobile" v={f.mobile} />
        <Row k="Village" v={f.village} />
        <Row k="Mandal" v={f.mandal} />
        <Row k="District" v={f.district} />
        <Row k="Registered" v={fmtDate(f.created_at)} />
      </Card>
      {isVerifier(profile?.role) && f.verification_status !== "approved" && (
        <Button title="Review farmer" onPress={() => router.push(`/review/farmer/${f.id}`)} />
      )}

      <Card>
        <H2>Farms & ponds</H2>
        {farms.isLoading ? <Loading /> : !farms.data?.length ? <Empty text="No farms yet" /> : farms.data.map((fm) => (
          <View key={fm.id} style={{ gap: 4, paddingVertical: 4 }}>
            <ListItem title={`${fm.name} · ${fm.code}`} subtitle={`${fm.village ?? ""} · ${fm.total_area_acres ?? "—"} acres`} right={<Badge status={fm.verification_status} />}
              onPress={isVerifier(profile?.role) ? () => router.push(`/review/farm/${fm.id}`) : undefined} />
            {(fm.ponds as { id: string; code: string; name: string; area_acres: number; ownership_type: string; verification_status: string }[]).map((p) => (
              <View key={p.id} style={{ paddingLeft: 16 }}>
                <ListItem title={`${p.name} · ${p.code}`} subtitle={`${p.area_acres} ac · ${p.ownership_type}`} right={<Badge status={p.verification_status} />}
                  onPress={() => router.push({ pathname: "/culture/new", params: { pondId: p.id, pondName: p.name } })} />
              </View>
            ))}
            {canEdit && <Button title={`+ Add pond to ${fm.name}`} variant="outline" onPress={() => router.push({ pathname: "/pond/new", params: { farmId: fm.id } })} />}
          </View>
        ))}
        {canEdit && <Button title="+ Add farm" onPress={() => router.push({ pathname: "/farm/new", params: { farmerId: f.id, district: f.district, village: f.village ?? "", mandal: f.mandal ?? "" } })} />}
        {canEdit && <Muted>Tap a pond to start a new culture cycle in it.</Muted>}
      </Card>

      <Card>
        <H2>Culture cycles</H2>
        {!cultures.data?.length ? <Empty text="No cultures yet" /> : cultures.data.map((c) => (
          <ListItem key={c.id} title={`${c.code} · ${speciesLabel(c.species)}`}
            subtitle={`${(c.pond as unknown as { name: string })?.name} · stocked ${fmtDate(c.stocking_date)} · ${c.status}`}
            right={<Badge status={c.verification_status} />} onPress={() => router.push(`/culture/${c.id}`)} />
        ))}
      </Card>
      <EvidencePhotos entityType="farmer" entityId={f.id} />
      <VerificationHistory entityType="farmer" entityId={f.id} />
    </Screen>
  );
}
