import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Text } from "@/components/text";
import { Avatar, Badge, Button, Card, Header, type IconName, MenuItem, MetricStrip, Row, Screen } from "@/components/ui";
import { ROLE_LABELS, isFieldEditor, isVerifier, useAuth } from "@/lib/auth";
import { fmtKg } from "@/lib/format";
import { must, supabase } from "@/lib/supabase";
import { C } from "@/lib/theme";

export default function Account() {
  const { profile, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const s = useQuery({ queryKey: ["summary"], queryFn: () => must(supabase.rpc("dashboard_summary")) as Promise<Record<string, number>> });
  if (!profile) return null;
  const r = profile.role;
  const n = (k: string) => Number(s.data?.[k] ?? 0);
  const corrections = n("farmers_pending");
  const stats: { icon: IconName; value: string | number; label: string; color?: string; bg?: string }[] = r === "farmer"
    ? [{ icon: "water", value: n("ponds"), label: "Ponds" }, { icon: "leaf", value: n("cultures_active"), label: "Crops", color: C.success, bg: C.successSoft }, { icon: "layers", value: fmtKg(n("harvest_kg")), label: "Harvested", color: C.success, bg: C.successSoft }]
    : [{ icon: "people", value: n("farmers"), label: "Farmers" }, { icon: "water", value: n("ponds"), label: "Ponds", color: C.success, bg: C.successSoft }, { icon: "cube", value: n("packages"), label: "Packages", color: C.orange, bg: C.orangeSoft }];

  return (
    <Screen header={
      <Header tall>
        <View style={{ alignItems: "center", gap: 8, marginTop: 4 }}>
          <Avatar name={profile.full_name} size={84} />
          <Text style={{ color: "#fff", fontSize: 21, fontWeight: "800" }}>{profile.full_name}</Text>
          <View style={{ backgroundColor: "rgba(255,255,255,0.18)", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 3 }}>
            <Text style={{ color: "#fff", fontWeight: "700", fontSize: 12 }}>{ROLE_LABELS[r]}</Text>
          </View>
        </View>
      </Header>
    }>
      <View style={{ marginTop: -46 }}><MetricStrip items={stats} /></View>
      <Card style={{ paddingVertical: 4 }}>
        <MenuItem icon="person-outline" label="My Profile" onPress={() => setOpen((o) => !o)} />
        {open && (
          <View style={{ paddingBottom: 8 }}>
            <Row k="User ID" v={profile.code} />
            <Row k="Email" v={profile.email} />
            <Row k="Phone" v={profile.phone} />
            <Row k="Status" v={<Badge status={profile.status} />} />
          </View>
        )}
        {r === "farmer" && <>
          <MenuItem icon="water-outline" label="My Farms & Ponds" onPress={() => router.push("/ponds")} />
          <MenuItem icon="leaf-outline" label="Cultivation History" onPress={() => router.push("/cultures")} />
          <MenuItem icon="wallet-outline" label="Sales & Earnings" onPress={() => router.push("/sales")} />
        </>}
        {(isFieldEditor(r) || r === "verifier") && <MenuItem icon="people-outline" label="Farmers" onPress={() => router.push("/farmers")} badge={isFieldEditor(r) ? corrections : undefined} />}
        {isVerifier(r) && <MenuItem icon="shield-checkmark-outline" label="Verification Queue" onPress={() => router.push("/verify")} badge={n("pending_verifications") || undefined} />}
        <MenuItem icon="qr-code-outline" label="Scan a Product" onPress={() => router.push("/scan-qr")} />
        <MenuItem icon="help-circle-outline" label="Help & Support" onPress={() => router.push("/about")} />
        <MenuItem icon="information-circle-outline" label="About Aqua Origin" onPress={() => router.push("/about")} />
      </Card>
      <Button title="Log Out" variant="outline" icon="log-out-outline" onPress={signOut} />
    </Screen>
  );
}
