import { useQuery } from "@tanstack/react-query";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { Linking, ScrollView, View } from "react-native";
import { Text } from "@/components/text";
import { ShrimpBadge } from "@/components/art";
import { EvidencePhotos, VerificationHistory } from "@/components/evidence";
import { Hero } from "@/components/hero";
import { FadeIn } from "@/components/motion";
import { Avatar, Badge, Button, Card, Empty, IconBubble, type IconName, Loading, Section, st } from "@/components/ui";
import { isFieldEditor, isVerifier, useAuth } from "@/lib/auth";
import { fmtShort, humanize, speciesLabel } from "@/lib/format";
import { must, supabase } from "@/lib/supabase";
import { C, SHADOW } from "@/lib/theme";

function Tile({ icon, value, label }: { icon: IconName; value: string; label: string }) {
  return (
    <View style={[{ flex: 1, backgroundColor: "#fff", borderRadius: 16, paddingVertical: 14, paddingHorizontal: 8, alignItems: "center", gap: 6 }, SHADOW]}>
      <IconBubble name={icon} size={38} />
      <Text style={{ fontWeight: "800", color: C.text, textAlign: "center", fontSize: 14 }} numberOfLines={2}>{value}</Text>
      <Text style={st.muted}>{label}</Text>
    </View>
  );
}

export default function PondDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useAuth();
  const q = useQuery({
    queryKey: ["pond", id],
    queryFn: () => must(supabase.from("ponds").select("*, farm:farms(name, village, mandal, district), farmer:farmers(id, full_name, mobile, code)").eq("id", id).single()),
  });
  const cultures = useQuery({
    queryKey: ["pond-cultures", id],
    queryFn: () => must(supabase.from("cultures").select("id, code, species, stocking_date, expected_harvest_date, actual_harvest_date, status").eq("pond_id", id).order("stocking_date", { ascending: false })),
  });
  const p = q.data;
  const farmer = p?.farmer as { id: string; full_name: string; mobile: string; code: string } | undefined;
  const farm = p?.farm as { name: string; village: string | null; mandal: string | null; district: string } | undefined;
  const live = (cultures.data ?? []).some((c) => ["planned", "active", "harvesting"].includes(c.status));

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <Hero title="Pond Details" status={p?.verification_status} seed={p?.id} />
        {q.isLoading ? <Loading /> : !p ? <Empty text={q.error?.message ?? "Pond not found"} /> : (
          <View style={{ padding: 16, gap: 14 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <View>
                <Text style={{ fontSize: 24, fontWeight: "800", color: C.text }}>{p.name}</Text>
                <Text style={st.muted}>{p.code} · {farm?.name}</Text>
              </View>
              <Badge status={live ? "active" : "idle"} label={live ? "Active" : "Idle"} />
            </View>
            <FadeIn index={1}><View style={{ flexDirection: "row", gap: 10 }}>
              <Tile icon="resize-outline" value={`${p.area_acres} Acres`} label="Area" />
              <Tile icon="arrow-down-outline" value={p.depth_m ? `${p.depth_m} m` : "—"} label="Depth" />
              <Tile icon="location-outline" value={`${Number(p.latitude).toFixed(2)}° N\n${Number(p.longitude).toFixed(2)}° E`} label="Location" />
            </View></FadeIn>
            <FadeIn index={2}><View style={{ flexDirection: "row", gap: 10 }}>
              <Tile icon="water-outline" value={humanize(p.water_type)} label="Water" />
              <Tile icon="layers-outline" value={humanize(p.pond_type)} label="Type" />
              <Tile icon="key-outline" value={humanize(p.ownership_type)} label="Ownership" />
            </View></FadeIn>

            <Section title="Farmer Details" />
            <Card style={{ flexDirection: "row", alignItems: "center", gap: 14 }} onPress={isFieldEditor(profile?.role) || profile?.role === "verifier" ? () => router.push(`/farmer/${farmer?.id}`) : undefined}>
              <Avatar name={farmer?.full_name} size={48} />
              <View style={{ flex: 1 }}>
                <Text style={[st.body, { fontWeight: "800" }]}>{farmer?.full_name}</Text>
                <Text style={st.muted}>{farmer?.mobile} · {[farm?.village, farm?.mandal, farm?.district].filter(Boolean).join(", ")}</Text>
              </View>
            </Card>

            <Section title="Cultivation History" />
            <Card style={{ paddingVertical: 6 }}>
              {!cultures.data?.length ? <Empty text="No cultures in this pond yet" icon="leaf-outline" /> : cultures.data.map((c, i) => (
                <View key={c.id} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: C.border }}>
                  <Card onPress={() => router.push(`/culture/${c.id}`)} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 8, boxShadow: "none" } as object}>
                    <ShrimpBadge size={46} />
                    <View style={{ flex: 1 }}>
                      <Text style={[st.body, { fontWeight: "800" }]}>{speciesLabel(c.species)}</Text>
                      <Text style={st.muted}>{fmtShort(c.stocking_date)} – {fmtShort(c.actual_harvest_date ?? c.expected_harvest_date)}</Text>
                    </View>
                    <Badge status={c.status} />
                  </Card>
                </View>
              ))}
            </Card>

            {isFieldEditor(profile?.role) && !live && (
              <Button title="Start new culture" icon="add-circle-outline" variant="outline" onPress={() => router.push({ pathname: "/culture/new", params: { pondId: p.id, pondName: p.name } })} />
            )}
            {isVerifier(profile?.role) && p.verification_status !== "approved" && (
              <Button title="Review this pond" icon="shield-checkmark-outline" variant="outline" onPress={() => router.push(`/review/pond/${p.id}`)} />
            )}
            <EvidencePhotos entityType="pond" entityId={p.id} />
            <VerificationHistory entityType="pond" entityId={p.id} />
            <Button title="View on Map" icon="location" onPress={() => Linking.openURL(`https://www.openstreetmap.org/?mlat=${p.latitude}&mlon=${p.longitude}#map=17/${p.latitude}/${p.longitude}`)} />
          </View>
        )}
      </ScrollView>
    </View>
  );
}
