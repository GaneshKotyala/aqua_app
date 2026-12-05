import { Redirect } from "expo-router";
import { View } from "react-native";
import { Text } from "@/components/text";
import { Brand, OceanWaves } from "@/components/art";
import { Button, Card, IconBubble, Muted } from "@/components/ui";
import { ROLE_LABELS, useAuth } from "@/lib/auth";
import { C } from "@/lib/theme";

export default function Pending() {
  const { session, profile, refresh, signOut } = useAuth();
  if (!session) return <Redirect href="/login" />;
  if (profile?.status === "approved") return <Redirect href="/home" />;
  const rejected = profile?.status === "rejected" || profile?.status === "suspended";
  return (
    <View style={{ flex: 1, backgroundColor: "#fff" }}>
      <View style={{ flex: 1, justifyContent: "center", padding: 24, gap: 20 }}>
        <Brand size={64} />
        <Card style={{ alignItems: "center", gap: 12 }}>
          <IconBubble name={rejected ? "close-circle" : "hourglass-outline"} color={rejected ? C.danger : C.warning} bg={rejected ? C.dangerSoft : C.warningSoft} size={56} />
          <Text style={{ fontSize: 20, fontWeight: "800", color: C.text }}>{rejected ? "Account not approved" : "Awaiting approval"}</Text>
          <Muted style={{ textAlign: "center" }}>
            {profile ? `${profile.full_name}, your ${ROLE_LABELS[profile.role]} account is ${profile.status}.` : "Your registration was received."}
            {rejected && profile?.rejection_reason ? `\nReason: ${profile.rejection_reason}` : ""}
            {!rejected ? "\nAn administrator will review it shortly." : ""}
          </Muted>
          <Button title="Check again" icon="refresh" onPress={refresh} style={{ alignSelf: "stretch" }} />
          <Button title="Sign out" variant="outline" icon="log-out-outline" onPress={signOut} style={{ alignSelf: "stretch" }} />
        </Card>
      </View>
      <OceanWaves height={90} />
    </View>
  );
}
