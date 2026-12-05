import { CameraView, useCameraPermissions } from "expo-camera";
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, View } from "react-native";
import { Text, TextInput } from "@/components/text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { OceanWaves } from "./art";
import { Button, Icon, IconButton } from "./ui";
import { C } from "@/lib/theme";

/** Extract the package token from a scanned Aqua Origin QR link (or a raw token). */
export function tokenFrom(data: string) {
  const m = data.match(/\/traceability\/([^/?#\s]+)/);
  if (m) return decodeURIComponent(m[1]);
  return /^[A-Za-z0-9_-]{16,64}$/.test(data.trim()) ? data.trim() : null;
}

const Corner = ({ style }: { style: object }) => <View style={[{ position: "absolute", width: 44, height: 44, borderColor: "#fff" }, style]} />;

/** Full-screen dark QR scanner with framing corners, torch and manual entry. */
export function Scanner({ back }: { back?: boolean }) {
  const insets = useSafeAreaInsets();
  const [perm, requestPerm] = useCameraPermissions();
  const [active, setActive] = useState(true);
  const [torch, setTorch] = useState(false);
  const [manual, setManual] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const lock = useRef(false);

  useFocusEffect(useCallback(() => {
    setActive(true);
    lock.current = false;
    return () => setActive(false);
  }, []));

  const open = (data: string) => {
    if (lock.current) return;
    const t = tokenFrom(data);
    if (!t) { setMsg("This is not an Aqua Origin product code."); return; }
    lock.current = true;
    setMsg(null);
    router.push(`/trace/${encodeURIComponent(t)}`);
  };

  return (
    <LinearGradient colors={["#0A2E5C", "#06203F"]} style={{ flex: 1 }}>
      <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 16, flexDirection: "row", alignItems: "center" }}>
        <View style={{ width: 38 }}>{back && <IconButton name="chevron-back" light onPress={() => router.back()} />}</View>
        <View style={{ flex: 1, alignItems: "center" }}>
          <Text style={{ color: "#fff", fontSize: 20, fontWeight: "800" }}>Scan QR Code</Text>
          <Text style={{ color: "#BFD9F2", marginTop: 4, textAlign: "center" }}>Scan the QR code on the{"\n"}seafood package</Text>
        </View>
        <IconButton name={torch ? "flash" : "flash-outline"} light onPress={() => setTorch((t) => !t)} />
      </View>

      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <View style={{ width: 270, height: 270, borderRadius: 24, overflow: "hidden", backgroundColor: "#0D3B70" }}>
          {perm?.granted && active ? (
            <CameraView style={{ flex: 1 }} facing="back" enableTorch={torch} barcodeScannerSettings={{ barcodeTypes: ["qr"] }} onBarcodeScanned={({ data }) => open(data)} />
          ) : (
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 20, gap: 12 }}>
              <Icon name="camera-outline" size={40} color="#7FD0F5" />
              <Text style={{ color: "#D6E8FB", textAlign: "center" }}>{perm ? "Camera access is needed to scan package QR codes." : "Starting camera…"}</Text>
              {perm && !perm.granted && <Button title="Allow camera" onPress={requestPerm} />}
            </View>
          )}
        </View>
        <View pointerEvents="none" style={{ position: "absolute", width: 300, height: 300 }}>
          <Corner style={{ top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 18 }} />
          <Corner style={{ top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 18 }} />
          <Corner style={{ bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 18 }} />
          <Corner style={{ bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 18 }} />
        </View>
        {msg && <Text style={{ color: "#FFB4B4", marginTop: 24, fontWeight: "600" }}>{msg}</Text>}
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}><OceanWaves height={120} /></View>
        <View style={{ paddingHorizontal: 32, paddingBottom: insets.bottom + 28, gap: 12 }}>
          {manual !== null ? (
            <View style={{ flexDirection: "row", gap: 8, backgroundColor: "rgba(255,255,255,0.95)", borderRadius: 999, padding: 6, paddingLeft: 18, alignItems: "center" }}>
              <TextInput autoFocus value={manual} onChangeText={setManual} placeholder="Paste code or link" placeholderTextColor="#8A9AB0" autoCapitalize="none"
                onSubmitEditing={() => { lock.current = false; open(manual); }} style={{ flex: 1, fontSize: 15, color: C.text, paddingVertical: 8, outlineWidth: 0 } as object} />
              <Pressable onPress={() => { lock.current = false; open(manual); }} style={{ backgroundColor: C.primary, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10 }}>
                <Text style={{ color: "#fff", fontWeight: "700" }}>Trace</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable onPress={() => setManual("")} style={({ pressed }) => [{ alignSelf: "center", flexDirection: "row", gap: 10, alignItems: "center", borderWidth: 1.5, borderColor: "rgba(255,255,255,0.6)", borderRadius: 999, paddingHorizontal: 28, paddingVertical: 13, backgroundColor: "rgba(10,46,92,0.55)", opacity: pressed ? 0.8 : 1 }]}>
              <Icon name="keypad-outline" size={20} color="#fff" />
              <Text style={{ color: "#fff", fontWeight: "700", fontSize: 15 }}>Enter Manually</Text>
            </Pressable>
          )}
        </View>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}
