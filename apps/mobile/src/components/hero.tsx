import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { View } from "react-native";
import { Text } from "@/components/text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PondPhoto } from "./art";
import { Badge, IconButton } from "./ui";

/** Photo-style hero with a translucent top bar and a status pill. */
export function Hero({ title, status, statusLabel, seed, source, right, height = 250 }: {
  title: string; status?: string | null; statusLabel?: string; seed?: string | null; source?: number; right?: React.ReactNode; height?: number;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ height: height + insets.top, borderBottomLeftRadius: 26, borderBottomRightRadius: 26, overflow: "hidden" }}>
      <PondPhoto height={height + insets.top} seed={seed} source={source} />
      <LinearGradient colors={["rgba(11,58,110,0.92)", "rgba(11,58,110,0.25)", "rgba(0,0,0,0)"]} style={{ position: "absolute", left: 0, right: 0, top: 0, height: 120 + insets.top }} />
      <View style={{ position: "absolute", left: 16, right: 16, top: insets.top + 12, flexDirection: "row", alignItems: "center" }}>
        <IconButton name="chevron-back" light onPress={() => router.back()} />
        <Text style={{ flex: 1, textAlign: "center", color: "#fff", fontSize: 18, fontWeight: "800" }}>{title}</Text>
        <View style={{ width: 38 }}>{right}</View>
      </View>
      {status ? (
        <View style={{ position: "absolute", left: 16, bottom: 14, backgroundColor: "#fff", borderRadius: 999, padding: 2 }}>
          <Badge status={status} label={statusLabel} icon />
        </View>
      ) : null}
    </View>
  );
}
