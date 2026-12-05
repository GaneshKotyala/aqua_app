import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Text } from "@/components/text";
import { ShrimpBadge } from "@/components/art";
import { Badge, Card, Choice, Empty, Header, Loading, Screen, st } from "@/components/ui";
import { fmtDate, speciesLabel } from "@/lib/format";
import { must, supabase } from "@/lib/supabase";

const LIVE = ["planned", "active", "harvesting"];

export default function Cultures() {
  const [filter, setFilter] = useState<"live" | "done" | "all">("live");
  const q = useQuery({
    queryKey: ["cultures-tab"],
    queryFn: () => must(supabase.from("cultures").select("id, code, species, stocking_date, expected_harvest_date, actual_harvest_date, status, verification_status, pond:ponds(name), farmer:farmers(full_name)").order("stocking_date", { ascending: false })),
  });
  const rows = (q.data ?? []).filter((c) => filter === "all" || (filter === "live" ? LIVE.includes(c.status) : !LIVE.includes(c.status)));
  return (
    <Screen refreshing={q.isFetching} onRefresh={q.refetch} header={<Header title="Cultivation" subtitle="Every crop cycle, stage by stage" />}>
      <Choice label="" value={filter} onChange={setFilter} options={[{ value: "live", label: "In progress" }, { value: "done", label: "Completed" }, { value: "all", label: "All" }]} />
      {q.isLoading ? <Loading /> : !rows.length ? <Card><Empty text="No cultures here" icon="leaf-outline" /></Card> : rows.map((c) => (
        <Card key={c.id} onPress={() => router.push(`/culture/${c.id}`)} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <ShrimpBadge size={52} />
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={[st.body, { fontWeight: "800" }]}>{speciesLabel(c.species)}</Text>
            <Text style={st.muted}>{(c.pond as unknown as { name: string })?.name} · {(c.farmer as unknown as { full_name: string })?.full_name}</Text>
            <Text style={st.muted}>{fmtDate(c.stocking_date)} – {fmtDate(c.actual_harvest_date ?? c.expected_harvest_date)}</Text>
          </View>
          <Badge status={c.status} />
        </Card>
      ))}
    </Screen>
  );
}
