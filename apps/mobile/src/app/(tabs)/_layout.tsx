import { Ionicons } from "@expo/vector-icons";
import { Redirect } from "expo-router";
import type { ColorValue } from "react-native";
import { Tabs } from "expo-router/js-tabs";
import { isFieldEditor, isVerifier, useAuth } from "@/lib/auth";
import { FONT } from "@/components/text";
import { C } from "@/lib/theme";

type IconName = React.ComponentProps<typeof Ionicons>["name"];
const icon = (on: IconName, off: IconName) =>
  function TabIcon({ color, focused }: { color: ColorValue; focused: boolean }) {
    return <Ionicons name={focused ? on : off} size={23} color={color as string} />;
  };

export default function TabsLayout() {
  const { session, profile } = useAuth();
  if (!session) return <Redirect href="/login" />;
  if (!profile || profile.status !== "approved") return <Redirect href="/pending" />;
  const r = profile.role;
  const farmer = r === "farmer";
  const show = {
    farmers: isFieldEditor(r) || r === "verifier",
    verify: isVerifier(r),
    ponds: farmer,
    cultures: farmer || r === "field_officer",
    scan: !farmer,
  };
  const hide = (on: boolean) => (on ? undefined : null);
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.primary,
        tabBarInactiveTintColor: "#8193AB",
        tabBarLabelStyle: { fontSize: 11, fontFamily: FONT[600] },
        tabBarStyle: { height: 64, paddingTop: 6, paddingBottom: 8, borderTopWidth: 0, backgroundColor: "#fff", boxShadow: "0px -4px 16px rgba(15,39,71,0.06)" },
        sceneStyle: { backgroundColor: C.bg },
      }}
    >
      <Tabs.Screen name="home" options={{ title: "Home", tabBarIcon: icon("home", "home-outline") }} />
      <Tabs.Screen name="ponds" options={{ title: "Ponds", href: hide(show.ponds), tabBarIcon: icon("water", "water-outline") }} />
      <Tabs.Screen name="farmers" options={{ title: "Farmers", href: hide(show.farmers), tabBarIcon: icon("people", "people-outline") }} />
      <Tabs.Screen name="verify" options={{ title: "Verify", href: hide(show.verify), tabBarIcon: icon("shield-checkmark", "shield-checkmark-outline") }} />
      <Tabs.Screen name="cultures" options={{ title: "Cultivation", href: hide(show.cultures), tabBarIcon: icon("leaf", "leaf-outline") }} />
      <Tabs.Screen name="scan" options={{ title: "Scan QR", href: hide(show.scan), tabBarIcon: icon("qr-code", "qr-code-outline") }} />
      <Tabs.Screen name="account" options={{ title: "Profile", tabBarIcon: icon("person", "person-outline") }} />
    </Tabs>
  );
}
