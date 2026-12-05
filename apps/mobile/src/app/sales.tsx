import { useQuery } from "@tanstack/react-query";
import { View } from "react-native";
import { Text } from "@/components/text";
import { Badge, Card, Empty, Header, IconBubble, Loading, Metric, Screen, Section, st } from "@/components/ui";
import { fmtDate, fmtInr, fmtKg, speciesLabel } from "@/lib/format";
import { must, supabase } from "@/lib/supabase";
import { C, SHADOW } from "@/lib/theme";
import { Stack } from "expo-router";

export default function Sales() {
  const q = useQuery({
    queryKey: ["sales"],
    queryFn: () => must(supabase.from("procurements").select("id, code, procurement_date, species, quantity_kg, price_per_kg, total_amount, amount_paid, payment_status").order("procurement_date", { ascending: false })),
  });
  const live = (q.data ?? []).filter((p) => p.payment_status !== "cancelled");
  const sum = (k: "quantity_kg" | "total_amount" | "amount_paid") => live.reduce((s, p) => s + Number(p[k]), 0);
  return (
    <Screen refreshing={q.isFetching} onRefresh={q.refetch} header={<Header back title="Sales & Earnings" subtitle="Every sale linked to your verified harvest" />}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[{ backgroundColor: "#fff", borderRadius: 18, flexDirection: "row", paddingVertical: 14, marginTop: -30 }, SHADOW]}>
        <Metric icon="bag-check-outline" value={fmtKg(sum("quantity_kg"))} label="Sold" color={C.success} bg={C.successSoft} />
        <Metric icon="cash-outline" value={fmtInr(sum("total_amount"))} label="Earnings" color={C.purple} bg={C.purpleSoft} />
        <Metric icon="time-outline" value={fmtInr(sum("total_amount") - sum("amount_paid"))} label="Pending" color={C.orange} bg={C.orangeSoft} />
      </View>
      <Section title="Sales" />
      {q.isLoading ? <Loading /> : !q.data?.length ? <Card><Empty text="No sales yet" icon="wallet-outline" /></Card> : q.data.map((p) => (
        <Card key={p.id} style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
          <IconBubble name="cash-outline" color={C.purple} bg={C.purpleSoft} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[st.body, { fontWeight: "800" }]}>{fmtInr(p.total_amount)}</Text>
            <Text style={st.muted}>{fmtKg(p.quantity_kg)} {speciesLabel(p.species)} @ {fmtInr(p.price_per_kg)}/kg</Text>
            <Text style={st.muted}>{p.code} · {fmtDate(p.procurement_date)}</Text>
          </View>
          <Badge status={p.payment_status} />
        </Card>
      ))}
    </Screen>
  );
}
