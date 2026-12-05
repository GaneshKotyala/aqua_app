import { useQuery } from "@tanstack/react-query";
import { LinearGradient } from "expo-linear-gradient";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { Linking, ScrollView, Share, View } from "react-native";
import { Text } from "@/components/text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { FadeIn } from "@/components/motion";
import { PHOTOS } from "@/lib/photos";
import { Button, Card, Empty, Icon, IconBubble, IconButton, Loading, Row, Section, st } from "@/components/ui";
import { fmtDate, humanize, speciesLabel } from "@/lib/format";
import { supabase, WEB_URL } from "@/lib/supabase";
import { C, SHADOW } from "@/lib/theme";

type Origin = {
  harvest_code: string; harvest_date: string; species: string; size_grade: string | null; count_per_kg: number | null; harvest_verified: boolean;
  culture_code: string; culture_type: string; stocking_date: string; culture_days: number; culture_verified: boolean; inspection_count: number;
  pond_code: string | null; pond_type: string; water_type: string | null; pond_verified: boolean;
  village: string | null; mandal: string | null; district: string; state: string; farmer_name: string | null; farmer_verified: boolean;
};
type Trace = {
  found: boolean; active?: boolean; message?: string; package_code?: string;
  product?: { name: string; type: string; net_weight_kg: number; packaging_date: string; expiry_date: string | null; storage_conditions: string | null };
  batch?: { code: string; species: string; product_form: string; grading: string | null; processing_method: string; processing_date: string };
  plant?: { name: string; district: string | null; state: string | null };
  origins?: Origin[]; all_records_verified?: boolean; timeline?: { date: string; label: string; detail: string }[];
};

const STEP_TITLE: Record<string, string> = { "Pond stocked": "Cultivation", Harvested: "Harvest", "Received at processing plant": "Received at Plant", Processed: "Processing", Packed: "Packaging" };

function Check({ ok, label }: { ok: boolean | null | undefined; label: string }) {
  const t = ok === true ? { fg: C.success, bg: C.successSoft, i: "checkmark-circle" as const } : ok === false ? { fg: C.warning, bg: C.warningSoft, i: "alert-circle" as const } : { fg: C.muted, bg: "#EEF2F7", i: "help-circle" as const };
  return (
    <View style={{ backgroundColor: t.bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, flexDirection: "row", alignItems: "center", gap: 4 }}>
      <Icon name={t.i} size={13} color={t.fg} />
      <Text style={{ color: t.fg, fontSize: 12, fontWeight: "700" }}>{label}</Text>
    </View>
  );
}

export default function TraceScreen() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const insets = useSafeAreaInsets();
  const url = `${WEB_URL}/traceability/${encodeURIComponent(token)}`;
  const q = useQuery({
    queryKey: ["trace", token],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_public_trace", { p_token: token });
      if (error) throw new Error(error.message);
      supabase.rpc("record_qr_scan", { p_token: token, p_source: "mobile_app", p_user_agent: "aqua-origin-mobile" }).then(() => {}, () => {});
      return data as Trace;
    },
  });
  const t = q.data;
  const o = t?.origins?.[0];
  const verified = Boolean(t?.all_records_verified);
  const steps = [...(t?.timeline ?? [])].reverse();
  const origin = o ? [o.mandal, o.district, o.state].filter(Boolean).join(", ") : null;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={{ paddingTop: insets.top + 10, paddingHorizontal: 16, paddingBottom: 10, flexDirection: "row", alignItems: "center", backgroundColor: "#fff" }}>
        <IconButton name="chevron-back" onPress={() => router.back()} />
        <Text style={{ flex: 1, textAlign: "center", fontSize: 18, fontWeight: "800", color: C.text }}>Product Traceability</Text>
        <IconButton name="share-social-outline" onPress={() => Share.share({ message: `Check where this seafood comes from: ${url}` })} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
        {q.isLoading ? <Loading /> : !t?.found ? (
          <Card style={{ alignItems: "center", gap: 10, paddingVertical: 28 }}>
            <IconBubble name="help-circle-outline" size={60} color={C.muted} bg="#EEF2F7" />
            <Text style={st.h2}>Code not recognised</Text>
            <Text style={[st.muted, { textAlign: "center" }]}>{q.error?.message ?? "This QR code does not match any Aqua Origin package."}</Text>
          </Card>
        ) : !t.active ? (
          <Card style={{ alignItems: "center", gap: 10, paddingVertical: 28 }}>
            <IconBubble name="ban-outline" size={60} color={C.danger} bg={C.dangerSoft} />
            <Text style={st.h2}>QR code deactivated</Text>
            <Text style={[st.muted, { textAlign: "center" }]}>{t.message} (Package {t.package_code})</Text>
          </Card>
        ) : <>
          <View style={[{ borderRadius: 22, overflow: "hidden", backgroundColor: "#fff" }, SHADOW]}>
            <LinearGradient colors={verified ? ["#E6F7EE", "#F4FBF7"] : ["#FFF3DC", "#FFFAF0"]} style={{ alignItems: "center", paddingVertical: 20, gap: 6 }}>
              <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: verified ? C.success : C.warning, alignItems: "center", justifyContent: "center" }}>
                <Icon name={verified ? "checkmark" : "alert"} size={40} color="#fff" />
              </View>
              <Text style={{ fontSize: 22, fontWeight: "800", color: verified ? "#137A43" : "#9A5B00" }}>{verified ? "Verified Product" : "Partially Verified"}</Text>
              <Text style={{ color: C.muted }}>{verified ? "Complete traceability information" : "Some origin records are still being verified"}</Text>
            </LinearGradient>
            <Image source={PHOTOS.product} style={{ height: 170, width: "100%" }} contentFit="cover" transition={250} />
            <View style={{ flexDirection: "row", padding: 14 }}>
              <View style={{ flex: 1 }}>
                <Text style={[st.muted, { fontWeight: "700" }]}>Package ID</Text>
                <Text style={[st.body, { fontWeight: "800" }]}>{t.package_code}</Text>
              </View>
              <View style={{ width: 1, backgroundColor: C.border, marginHorizontal: 10 }} />
              <View style={{ flex: 1, alignItems: "flex-end" }}>
                <Text style={[st.muted, { fontWeight: "700" }]}>Product Weight</Text>
                <Text style={[st.body, { fontWeight: "800" }]}>{t.product ? (t.product.net_weight_kg < 1 ? `${t.product.net_weight_kg * 1000} g` : `${t.product.net_weight_kg} kg`) : "—"}</Text>
              </View>
            </View>
          </View>

          <Text style={st.h2}>{t.product?.name}</Text>

          <Card>
            {steps.map((s, i) => (
              <FadeIn key={i} index={i + 1}>
              <View style={{ flexDirection: "row", gap: 12 }}>
                <View style={{ alignItems: "center" }}>
                  <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: C.success, alignItems: "center", justifyContent: "center" }}>
                    <Icon name="checkmark" size={16} color="#fff" />
                  </View>
                  {i < steps.length - 1 && <View style={{ width: 2, flex: 1, backgroundColor: "#BFE6CF", marginVertical: 2 }} />}
                </View>
                <View style={{ flex: 1, paddingBottom: i < steps.length - 1 ? 16 : 0 }}>
                  <Text style={[st.body, { fontWeight: "800" }]}>{STEP_TITLE[s.label] ?? s.label}</Text>
                  <Text style={st.muted}>{fmtDate(s.date)} · {s.label === "Packed" || s.label === "Processed" ? t.plant?.name ?? s.detail : s.detail}</Text>
                </View>
              </View>
              </FadeIn>
            ))}
          </Card>

          {origin && (
            <View style={{ backgroundColor: C.primarySoft, borderRadius: 16, padding: 14, flexDirection: "row", alignItems: "center", gap: 10 }}>
              <Icon name="location" size={20} color={C.primary} />
              <Text style={[st.body, { fontWeight: "700", color: C.primaryDark, flex: 1 }]}>Origin: {origin}</Text>
            </View>
          )}

          <Section title="Product Details" />
          <Card style={{ gap: 0 }}>
            <Row k="Species" v={speciesLabel(t.batch?.species)} />
            <Row k="Product" v={humanize(t.batch?.product_form)} />
            <Row k="Grade" v={t.batch?.grading} />
            <Row k="Packed on" v={fmtDate(t.product?.packaging_date)} />
            <Row k="Best before" v={fmtDate(t.product?.expiry_date)} />
            <Row k="Storage" v={t.product?.storage_conditions} />
          </Card>

          {(t.origins ?? []).map((x) => (
            <View key={x.harvest_code} style={{ gap: 10 }}>
              <Section title="Farm Origin" />
              <Card style={{ gap: 0 }}>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
                  <Check ok={x.farmer_verified} label="Farmer" />
                  <Check ok={x.pond_verified} label="Pond" />
                  <Check ok={x.culture_verified} label="Culture" />
                  <Check ok={x.harvest_verified} label="Harvest" />
                </View>
                <Row k="Farmer" v={x.farmer_name} />
                <Row k="Pond" v={[x.pond_code, humanize(x.pond_type)].filter(Boolean).join(" · ")} />
                <Row k="Water" v={x.water_type ? humanize(x.water_type) : null} />
                <Row k="Culture duration" v={`${x.culture_days} days`} />
                <Row k="Field inspections" v={String(x.inspection_count)} />
                <Row k="Size" v={x.size_grade ?? (x.count_per_kg ? `${x.count_per_kg}/kg` : null)} />
              </Card>
            </View>
          ))}
          <Text style={[st.muted, { textAlign: "center" }]}>“Verified” means checked by an Aqua Origin verification officer. It is not a government certification.</Text>
          <Button title="Open public page" icon="open-outline" variant="outline" onPress={() => Linking.openURL(url)} />
        </>}
        {!q.isLoading && !t && <Empty text="Nothing to show" />}
      </ScrollView>
    </View>
  );
}
