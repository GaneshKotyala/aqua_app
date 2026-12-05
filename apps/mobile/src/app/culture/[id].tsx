import { useQuery } from "@tanstack/react-query";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Animated, ScrollView, View } from "react-native";
import { Text } from "@/components/text";
import { EvidencePhotos, VerificationHistory } from "@/components/evidence";
import { Hero } from "@/components/hero";
import { FadeIn, useGrow } from "@/components/motion";
import { Badge, Button, Card, Empty, Icon, IconBubble, ListItem, Loading, Notice, Row, Section, st } from "@/components/ui";
import { isFieldEditor, isVerifier, useAuth } from "@/lib/auth";
import { EVENT_TYPES, fmtDate, fmtKg, fmtShort, humanize, speciesLabel } from "@/lib/format";
import { must, supabase } from "@/lib/supabase";
import { PHOTOS } from "@/lib/photos";
import { C } from "@/lib/theme";

const STAGES = [{ k: "initial", label: "Initial stage" }, { k: "mid", label: "Mid-culture" }, { k: "final", label: "Final stage" }, { k: "other", label: "Notes" }];
type Ev = { id: string; stage: string; event_type: string; event_date: string; data: Record<string, unknown> | null; remarks: string | null; is_inspection: boolean };

function Stepper({ steps }: { steps: { label: string; date: string; state: "done" | "current" | "todo" }[] }) {
  const grow = useGrow(1, 300);
  const pop = grow.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0.6, 1.12, 1] });
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", marginVertical: 6 }}>
      {steps.map((s, i) => (
        <View key={s.label} style={{ flex: 1, alignItems: "center" }}>
          <View style={{ flexDirection: "row", alignItems: "center", width: "100%" }}>
            <View style={{ flex: 1, height: 3, backgroundColor: i === 0 ? "transparent" : s.state === "todo" ? C.border : C.success }} />
            <Animated.View style={{ transform: [{ scale: s.state === "todo" ? 1 : pop }] }}>
            <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center",
              backgroundColor: s.state === "done" ? C.success : "#fff", borderWidth: s.state === "done" ? 0 : 3, borderColor: s.state === "current" ? C.ocean : C.border }}>
              {s.state === "done" ? <Icon name="checkmark" size={18} color="#fff" /> : s.state === "current" ? <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: C.ocean }} /> : null}
            </View>
            </Animated.View>
            <View style={{ flex: 1, height: 3, backgroundColor: i === steps.length - 1 ? "transparent" : steps[i + 1].state === "todo" ? C.border : C.success }} />
          </View>
          <Text style={{ marginTop: 6, fontWeight: "700", color: C.text, fontSize: 13 }}>{s.label}</Text>
          <Text style={st.muted}>{s.date}</Text>
        </View>
      ))}
    </View>
  );
}

export default function CultureDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useAuth();
  const [showLog, setShowLog] = useState(false);
  const c = useQuery({
    queryKey: ["culture", id],
    queryFn: () => must(supabase.from("cultures").select("*, pond:ponds(id, code, name, area_acres), farmer:farmers(id, code, full_name)").eq("id", id).single()),
  });
  const events = useQuery({ queryKey: ["culture-events", id], queryFn: () => must(supabase.from("culture_events").select("*").eq("culture_id", id).order("event_date").order("created_at")) as Promise<Ev[]> });
  const harvests = useQuery({ queryKey: ["culture-harvests", id], queryFn: () => must(supabase.from("harvests").select("id, code, harvest_date, quantity_kg, is_partial, verification_status").eq("culture_id", id).order("harvest_date")) });

  const cu = c.data;
  const evs = events.data ?? [];
  const pond = cu?.pond as { id: string; code: string; name: string; area_acres: number } | undefined;
  const farmer = cu?.farmer as { id: string; code: string; full_name: string } | undefined;
  const total = (harvests.data ?? []).reduce((s, h) => s + Number(h.quantity_kg), 0);
  const inspections = evs.filter((e) => e.is_inspection && e.event_type !== "seed_stocking");
  const lastInspection = inspections[inspections.length - 1];
  const harvested = cu ? ["harvesting", "completed"].includes(cu.status) : false;
  const steps = cu ? [
    { label: "Stocking", date: fmtShort(cu.stocking_date), state: "done" as const },
    { label: "Inspection", date: lastInspection ? fmtShort(lastInspection.event_date) : "Pending", state: lastInspection ? ("done" as const) : ("current" as const) },
    { label: "Harvest", date: fmtShort(cu.actual_harvest_date ?? harvests.data?.[0]?.harvest_date ?? cu.expected_harvest_date), state: cu.status === "completed" ? ("done" as const) : lastInspection ? ("current" as const) : ("todo" as const) },
  ] : [];
  const health = String(lastInspection?.data?.health ?? "").toLowerCase();
  const notice = !cu ? null : cu.status === "completed" ? { tone: "success" as const, text: `Harvest completed · ${fmtKg(total)} recorded` }
    : harvested ? { tone: "info" as const, text: `Harvest in progress · ${fmtKg(total)} so far` }
      : health === "good" || health === "excellent" ? { tone: "success" as const, text: "Your crop is healthy and on track!" }
        : lastInspection ? { tone: "warning" as const, text: `Last inspection noted: ${health || "see records"}` }
          : { tone: "info" as const, text: "Awaiting the first field inspection." };
  const canRecord = cu && isFieldEditor(profile?.role) && ["planned", "active", "harvesting"].includes(cu.status);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <Hero title="Cultivation Details" status={cu?.status} source={PHOTOS.aerator} height={220} />
        {c.isLoading ? <Loading /> : !cu ? <Empty text={c.error?.message ?? "Culture not found"} /> : (
          <View style={{ padding: 16, gap: 14 }}>
            <View style={{ gap: 4 }}>
              <Text style={{ fontSize: 21, fontWeight: "800", color: C.text }}>Culture ID: {cu.code}</Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Text style={[st.body, { fontWeight: "600" }]}>{speciesLabel(cu.species)}</Text>
                <Badge status={cu.verification_status} />
              </View>
            </View>
            <FadeIn index={1}><Card><Stepper steps={steps} /></Card></FadeIn>

            <Section title="Culture Information" />
            <Card style={{ gap: 0 }}>
              <Row k="Farmer" v={farmer?.full_name} />
              <Row k="Pond" v={`${pond?.name} · ${pond?.area_acres} ac`} />
              <Row k="Culture type" v={humanize(cu.culture_type)} />
              <Row k="Seed source" v={cu.seed_supplier} />
              <Row k="Seed Quantity" v={cu.seed_quantity?.toLocaleString("en-IN")} />
              <Row k="Stocking Density" v={cu.stocking_density_per_m2 ? `${cu.stocking_density_per_m2}/m²` : null} />
              <Row k="Stocked" v={fmtDate(cu.stocking_date)} />
              <Row k="Expected Harvest" v={fmtDate(cu.expected_harvest_date)} />
              <Row k="Harvested so far" v={fmtKg(total)} />
            </Card>
            {notice && <Notice tone={notice.tone} text={notice.text} />}

            {canRecord && (
              <View style={{ flexDirection: "row", gap: 10 }}>
                <Button title="Add record" icon="create-outline" style={{ flex: 1 }} onPress={() => router.push({ pathname: "/culture/event", params: { cultureId: cu.id } })} />
                <Button title="Harvest" icon="basket-outline" variant="success" style={{ flex: 1 }} onPress={() => router.push({ pathname: "/culture/harvest", params: { cultureId: cu.id } })} />
              </View>
            )}
            {isVerifier(profile?.role) && cu.verification_status !== "approved" && (
              <Button title="Review culture" icon="shield-checkmark-outline" variant="outline" onPress={() => router.push(`/review/culture/${cu.id}`)} />
            )}
            <Button title={showLog ? "Hide Inspections & Records" : `View Inspections & Records (${evs.length})`} icon="calendar-outline" variant="outline" onPress={() => setShowLog((s) => !s)} />

            {showLog && STAGES.map((sg) => {
              const list = evs.filter((e) => e.stage === sg.k);
              if (!list.length) return null;
              return (
                <Card key={sg.k}>
                  <Text style={st.h2}>{sg.label}</Text>
                  {list.map((e) => (
                    <View key={e.id} style={{ flexDirection: "row", gap: 12, paddingVertical: 8 }}>
                      <IconBubble name={e.is_inspection ? "shield-checkmark" : "leaf-outline"} color={e.is_inspection ? C.success : C.primary} bg={e.is_inspection ? C.successSoft : C.primarySoft} size={34} />
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={[st.body, { fontWeight: "700" }]}>{EVENT_TYPES.find((t) => t.value === e.event_type)?.label ?? humanize(e.event_type)}</Text>
                        <Text style={st.muted}>{fmtDate(e.event_date)}</Text>
                        {Object.entries(e.data ?? {}).filter(([k]) => !k.startsWith("gps")).map(([k, v]) => (
                          <Text key={k} style={st.muted}>{humanize(k)}: <Text style={{ color: C.text, fontWeight: "600" }}>{String(v)}</Text></Text>
                        ))}
                        {e.remarks ? <Text style={st.body}>{e.remarks}</Text> : null}
                      </View>
                    </View>
                  ))}
                </Card>
              );
            })}

            <Section title="Harvests" />
            <Card style={{ paddingVertical: 4 }}>
              {!harvests.data?.length ? <Empty text="No harvest recorded yet" icon="basket-outline" /> : harvests.data.map((h) => (
                <ListItem key={h.id} left={<IconBubble name="basket-outline" color={C.success} bg={C.successSoft} />} title={`${fmtKg(h.quantity_kg)}${h.is_partial ? " (partial)" : ""}`} subtitle={`${h.code} · ${fmtDate(h.harvest_date)}`}
                  right={<Badge status={h.verification_status} />} onPress={isVerifier(profile?.role) ? () => router.push(`/review/harvest/${h.id}`) : undefined} />
              ))}
            </Card>
            <Button title="Open pond" icon="water-outline" variant="ghost" onPress={() => router.push(`/pond/${pond?.id}`)} />
            <EvidencePhotos entityType="culture" entityId={cu.id} />
            <VerificationHistory entityType="culture" entityId={cu.id} />
          </View>
        )}
      </ScrollView>
    </View>
  );
}
