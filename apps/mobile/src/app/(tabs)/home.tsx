import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { Pressable, View } from "react-native";
import { Text } from "@/components/text";
import { PondPhoto, ShrimpBadge } from "@/components/art";
import { FadeIn } from "@/components/motion";
import { Avatar, Badge, Card, Empty, Header, Icon, IconBubble, IconButton, type IconName, ListItem, Loading, Metric, MetricStrip, Notice, Screen, Section, st } from "@/components/ui";
import { ROLE_LABELS, isFieldEditor, isVerifier, useAuth } from "@/lib/auth";
import { EVENT_TYPES, fmtDate, fmtInr, fmtKg, speciesLabel, timeAgo } from "@/lib/format";
import { must, supabase } from "@/lib/supabase";
import { C, SHADOW } from "@/lib/theme";

type Sum = Record<string, number>;
type Activity = { key: string; date: string; title: string; detail: string; icon: IconName; color: string; bg: string };
const kgShort = (v: number) => (v >= 10000 ? `${(v / 1000).toFixed(1)} t` : `${Math.round(v).toLocaleString("en-IN")} kg`);
const inrShort = (v: number) => (v >= 100000 ? `₹${(v / 100000).toFixed(2)} L` : fmtInr(v));

export default function Home() {
  const { profile } = useAuth();
  const role = profile!.role;
  const farmer = role === "farmer";
  const trade = role === "buyer" || role === "procurement_staff" || role === "plant_manager";

  const summary = useQuery({ queryKey: ["summary"], queryFn: () => must(supabase.rpc("dashboard_summary")) as Promise<Sum> });
  const ponds = useQuery({
    queryKey: ["home-ponds"], enabled: farmer,
    queryFn: () => must(supabase.from("ponds").select("id, code, name, area_acres, ownership_type, verification_status, cultures(status)").order("created_at")),
  });
  const cultures = useQuery({
    queryKey: ["home-cultures"], enabled: isFieldEditor(role),
    queryFn: () => must(supabase.from("cultures").select("id, code, species, expected_harvest_date, status, pond:ponds(name), farmer:farmers(full_name)")
      .in("status", ["planned", "active", "harvesting"]).order("expected_harvest_date").limit(6)),
  });
  const activity = useQuery({
    queryKey: ["home-activity"], enabled: farmer,
    queryFn: async (): Promise<Activity[]> => {
      const [h, p, e] = await Promise.all([
        must(supabase.from("harvests").select("id, harvest_date, quantity_kg, created_at").order("harvest_date", { ascending: false }).limit(5)),
        must(supabase.from("procurements").select("id, procurement_date, quantity_kg, total_amount, payment_status").order("procurement_date", { ascending: false }).limit(5)),
        must(supabase.from("culture_events").select("id, event_type, event_date, is_inspection").order("event_date", { ascending: false }).limit(5)),
      ]);
      const list: Activity[] = [
        ...(h ?? []).map((x) => ({ key: `h${x.id}`, date: x.harvest_date, title: "Harvest Recorded", detail: fmtKg(x.quantity_kg), icon: "checkmark" as IconName, color: "#fff", bg: C.success })),
        ...(p ?? []).map((x) => ({ key: `p${x.id}`, date: x.procurement_date, title: x.payment_status === "paid" ? "Sale Paid" : "Sale Recorded", detail: `${fmtKg(x.quantity_kg)} · ${fmtInr(x.total_amount)}`, icon: "cash-outline" as IconName, color: C.purple, bg: C.purpleSoft })),
        ...(e ?? []).map((x) => ({ key: `e${x.id}`, date: x.event_date, title: EVENT_TYPES.find((t) => t.value === x.event_type)?.label ?? "Culture update", detail: x.is_inspection ? "Field inspection" : "Culture record", icon: (x.is_inspection ? "shield-checkmark-outline" : "leaf-outline") as IconName, color: C.primary, bg: C.primarySoft })),
      ];
      return list.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
    },
  });

  const s = summary.data ?? {};
  const n = (k: string) => Number(s[k] ?? 0);
  const refresh = () => { summary.refetch(); ponds.refetch(); cultures.refetch(); activity.refetch(); };

  const strip = farmer
    ? [{ icon: "water" as IconName, value: n("ponds"), label: "Total Ponds" }, { icon: "leaf" as IconName, value: n("cultures_active"), label: "Active Crop" }, { icon: "layers" as IconName, value: kgShort(n("harvest_kg")), label: "Harvested" }]
    : role === "field_officer"
      ? [{ icon: "people" as IconName, value: n("farmers"), label: "Farmers" }, { icon: "leaf" as IconName, value: n("cultures_active"), label: "Active Cultures" }, { icon: "time" as IconName, value: n("pending_verifications"), label: "Awaiting Review" }]
      : trade
        ? [{ icon: "cube" as IconName, value: kgShort(n("procured_kg")), label: "Procured" }, { icon: "file-tray-stacked" as IconName, value: n("incoming_lots"), label: "Lots" }, { icon: "qr-code" as IconName, value: n("packages"), label: "Packages" }]
        : [{ icon: "shield-checkmark" as IconName, value: n("pending_verifications"), label: "To Verify" }, { icon: "people" as IconName, value: n("farmers"), label: "Farmers" }, { icon: "water" as IconName, value: n("ponds"), label: "Ponds" }];

  return (
    <Screen edges={["left", "right"]} refreshing={summary.isFetching} onRefresh={refresh}
      header={
        <Header tall>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14, marginTop: -8 }}>
            <Avatar name={profile!.full_name} size={62} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: "#fff", fontSize: 20, fontWeight: "800" }} numberOfLines={1}>Hello, {profile!.full_name.split(" ")[0]}!</Text>
              <Text style={{ color: "#D6E8FB", marginTop: 2 }}>{ROLE_LABELS[role]}</Text>
            </View>
            <IconButton name="qr-code-outline" light onPress={() => router.push("/scan-qr")} />
          </View>
        </Header>
      }>
      <View style={{ marginTop: -46 }}>
        {summary.isLoading ? <Card><Loading /></Card> : <FadeIn><MetricStrip dark items={strip} /></FadeIn>}
      </View>

      {farmer && <>
        <Section title="My Overview" />
        <View style={[{ backgroundColor: "#fff", borderRadius: 18, flexDirection: "row", paddingVertical: 14 }, SHADOW]}>
          <Metric icon="bag-check-outline" value={kgShort(n("procured_kg"))} label="Sold" color={C.success} bg={C.successSoft} />
          <Metric icon="cash-outline" value={inrShort(n("procured_value"))} label="Earnings" color={C.purple} bg={C.purpleSoft} />
          <Metric icon="pie-chart-outline" value={n("payments_pending") > 0 ? inrShort(n("payments_pending")) : "None"} label="Pending Payment" color={C.orange} bg={C.orangeSoft} />
        </View>

        <Section title="My Ponds" action="View All" onAction={() => router.push("/ponds")} />
        {ponds.isLoading ? <Loading /> : !ponds.data?.length ? <Card><Empty text="No ponds registered yet" /></Card> : ponds.data.slice(0, 3).map((p, i) => {
          const active = (p.cultures as { status: string }[]).some((c) => ["planned", "active", "harvesting"].includes(c.status));
          return (
            <FadeIn key={p.id} index={i + 2}>
            <Card onPress={() => router.push(`/pond/${p.id}`)} style={{ flexDirection: "row", alignItems: "center", gap: 14, padding: 10 }}>
              <View style={{ width: 110 }}><PondPhoto height={78} seed={p.id} radius={12} /></View>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={[st.body, { fontWeight: "800" }]}>{p.name}</Text>
                <Text style={st.muted}>{p.area_acres} Acres · {p.ownership_type === "leased" ? "Leased" : "Owned"}</Text>
                <Badge status={active ? "active" : "idle"} label={active ? "Active" : "Idle"} />
              </View>
              <Icon name="chevron-forward" size={18} color="#9AAAC0" />
            </Card>
            </FadeIn>
          );
        })}

        <Section title="Recent Activity" />
        <Card style={{ paddingVertical: 6 }}>
          {!activity.data?.length ? <Empty text="No activity yet" icon="time-outline" /> : activity.data.map((a, i) => (
            <View key={a.key} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: C.border }}>
              <IconBubble name={a.icon} color={a.color} bg={a.bg} size={34} />
              <View style={{ flex: 1 }}>
                <Text style={[st.body, { fontWeight: "700" }]}>{a.title}</Text>
                <Text style={st.muted}>{a.detail} · {timeAgo(a.date)}</Text>
              </View>
            </View>
          ))}
        </Card>
      </>}

      {!farmer && <>
        <Section title="Quick Actions" />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
          {[
            isFieldEditor(role) && { icon: "person-add-outline", label: "Register Farmer", to: "/farmer/new", color: C.primary, bg: C.primarySoft },
            (isFieldEditor(role) || role === "verifier") && { icon: "people-outline", label: "Farmers", to: "/farmers", color: C.success, bg: C.successSoft },
            isVerifier(role) && { icon: "shield-checkmark-outline", label: "Verify Queue", to: "/verify", color: C.orange, bg: C.orangeSoft },
            { icon: "qr-code-outline", label: "Scan Product", to: "/scan", color: C.purple, bg: C.purpleSoft },
          ].filter(Boolean).map((a) => {
            const x = a as { icon: IconName; label: string; to: string; color: string; bg: string };
            return (
              <Pressable key={x.label} onPress={() => router.push(x.to as never)} style={({ pressed }) => [{ flexBasis: "47%", flexGrow: 1, backgroundColor: "#fff", borderRadius: 18, padding: 16, gap: 10, opacity: pressed ? 0.85 : 1 }, SHADOW]}>
                <IconBubble name={x.icon} color={x.color} bg={x.bg} size={44} />
                <Text style={[st.body, { fontWeight: "700" }]}>{x.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {!trade && (
          <View style={[{ backgroundColor: "#fff", borderRadius: 18, flexDirection: "row", paddingVertical: 14 }, SHADOW]}>
            <Metric icon="hourglass-outline" value={n("farmers_pending")} label="Pending farmers" color={C.orange} bg={C.orangeSoft} />
            <Metric icon="calendar-outline" value={n("upcoming_harvests")} label="Harvests ≤14 days" color={C.success} bg={C.successSoft} />
            <Metric icon="checkmark-done-outline" value={n("cultures_completed")} label="Completed" color={C.purple} bg={C.purpleSoft} />
          </View>
        )}
        {trade && <>
          <View style={[{ backgroundColor: "#fff", borderRadius: 18, flexDirection: "row", paddingVertical: 14 }, SHADOW]}>
            <Metric icon="cash-outline" value={inrShort(n("procured_value"))} label="Purchase value" color={C.purple} bg={C.purpleSoft} />
            <Metric icon="construct-outline" value={n("batches")} label="Batches" color={C.success} bg={C.successSoft} />
            <Metric icon="scan-outline" value={n("qr_scans")} label="QR scans" color={C.orange} bg={C.orangeSoft} />
          </View>
          <Notice text="Procurement, processing and packaging are managed in the Aqua Origin web app." />
        </>}

        {isFieldEditor(role) && <>
          <Section title="Active Cultures" action="View All" onAction={() => router.push(role === "field_officer" ? "/cultures" : "/farmers")} />
          <Card style={{ paddingVertical: 4 }}>
            {cultures.isLoading ? <Loading /> : !cultures.data?.length ? <Empty text="No active cultures" icon="leaf-outline" /> : cultures.data.map((c) => (
              <ListItem key={c.id} left={<ShrimpBadge size={42} />} title={speciesLabel(c.species)}
                subtitle={`${(c.farmer as unknown as { full_name: string })?.full_name} · ${(c.pond as unknown as { name: string })?.name} · harvest ${fmtDate(c.expected_harvest_date)}`}
                right={<Badge status={c.status} />} onPress={() => router.push(`/culture/${c.id}`)} />
            ))}
          </Card>
        </>}
      </>}
    </Screen>
  );
}
