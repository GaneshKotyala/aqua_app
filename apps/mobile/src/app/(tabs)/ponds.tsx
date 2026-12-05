import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { View } from "react-native";
import { Text } from "@/components/text";
import { PondPhoto } from "@/components/art";
import { FadeIn } from "@/components/motion";
import { Badge, Card, Empty, Header, Icon, Loading, Screen, st } from "@/components/ui";
import { speciesLabel } from "@/lib/format";
import { must, supabase } from "@/lib/supabase";
import { C } from "@/lib/theme";

const LIVE = ["planned", "active", "harvesting"];

export default function Ponds() {
  const q = useQuery({
    queryKey: ["ponds-tab"],
    queryFn: () => must(supabase.from("ponds").select("id, code, name, area_acres, depth_m, ownership_type, water_type, verification_status, farm:farms(name), cultures(species, status)").order("created_at")),
  });
  const total = (q.data ?? []).reduce((s, p) => s + Number(p.area_acres), 0);
  return (
    <Screen refreshing={q.isFetching} onRefresh={q.refetch}
      header={<Header title="My Ponds" subtitle={q.data ? `${q.data.length} ponds · ${total.toFixed(1)} acres in total` : undefined} />}>
      {q.isLoading ? <Loading /> : !q.data?.length ? <Card><Empty text="No ponds registered yet. Your field officer adds ponds after a site visit." /></Card> : q.data.map((p, i) => {
        const live = (p.cultures as { species: string; status: string }[]).find((c) => LIVE.includes(c.status));
        return (
          <FadeIn key={p.id} index={i}>
          <Card onPress={() => router.push(`/pond/${p.id}`)} style={{ padding: 0, overflow: "hidden" }}>
            <View>
              <PondPhoto height={150} seed={p.id} />
              <View style={{ position: "absolute", left: 12, bottom: 10 }}><Badge status={p.verification_status} /></View>
            </View>
            <View style={{ padding: 14, gap: 6 }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <Text style={[st.h2]}>{p.name}</Text>
                <Badge status={live ? "active" : "idle"} label={live ? "Active" : "Idle"} />
              </View>
              <Text style={st.muted}>{(p.farm as unknown as { name: string })?.name} · {p.code}</Text>
              <View style={{ flexDirection: "row", gap: 16, marginTop: 4 }}>
                <Text style={st.body}><Icon name="resize-outline" size={14} color={C.primary} /> {p.area_acres} ac</Text>
                {p.depth_m ? <Text style={st.body}><Icon name="arrow-down-outline" size={14} color={C.primary} /> {p.depth_m} m</Text> : null}
                <Text style={st.body}><Icon name="key-outline" size={14} color={C.primary} /> {p.ownership_type === "leased" ? "Leased" : "Owned"}</Text>
              </View>
              {live ? <Text style={[st.muted, { color: C.success, fontWeight: "600" }]}>Growing: {speciesLabel(live.species)}</Text> : null}
            </View>
          </Card>
          </FadeIn>
        );
      })}
    </Screen>
  );
}
