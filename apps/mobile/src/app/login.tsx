import { Link, router } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, View } from "react-native";
import { Text } from "@/components/text";
import { SafeAreaView } from "react-native-safe-area-context";
import { Brand, OceanWaves } from "@/components/art";
import { Button, ErrorText, Icon, Input, st } from "@/components/ui";
import { DEMO_PASSWORD, DEMO_USERS } from "@/demo/demo-core";
import { ROLE_LABELS, type Role } from "@/lib/auth";
import { DEMO_MODE, supabase, WEB_URL } from "@/lib/supabase";
import { C } from "@/lib/theme";

const REMEMBER_KEY = "ao.remember_email";
const remember = {
  get: async () => (Platform.OS === "web" ? globalThis.localStorage?.getItem(REMEMBER_KEY) ?? null : SecureStore.getItemAsync(REMEMBER_KEY)),
  set: async (v: string | null) => {
    if (Platform.OS === "web") return v ? globalThis.localStorage?.setItem(REMEMBER_KEY, v) : globalThis.localStorage?.removeItem(REMEMBER_KEY);
    return v ? SecureStore.setItemAsync(REMEMBER_KEY, v) : SecureStore.deleteItemAsync(REMEMBER_KEY);
  },
};

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [keep, setKeep] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { remember.get().then((v) => { if (v) { setEmail(v); setKeep(true); } }); }, []);

  const signIn = async (asEmail?: string) => {
    setError(null);
    if (!asEmail && (!email.trim() || !password)) return setError("Enter your email and password.");
    setBusy(true);
    const { error: e } = await supabase.auth.signInWithPassword(asEmail ? { email: asEmail, password: DEMO_PASSWORD } : { email: email.trim(), password });
    setBusy(false);
    if (e) return setError(e.message === "Invalid login credentials" ? "Incorrect email or password." : e.message);
    if (!asEmail) await remember.set(keep ? email.trim() : null);
    router.replace("/");
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#fff" }} edges={["top"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
          <View style={{ paddingHorizontal: 24, paddingTop: 28, gap: 16, flex: 1 }}>
            <Brand size={80} />
            <View style={{ alignItems: "center", marginTop: 6 }}>
              <Text style={{ fontSize: 26, fontWeight: "800", color: C.navy }}>Welcome Back</Text>
              <Text style={{ color: C.muted, marginTop: 4 }}>Sign in to your account</Text>
            </View>
            <Input icon="mail-outline" placeholder="Email or Username" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
            <Input icon="lock-closed-outline" placeholder="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" onSubmitEditing={() => signIn()} />
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Pressable onPress={() => setKeep((k) => !k)} style={{ flexDirection: "row", alignItems: "center", gap: 8 }} hitSlop={6}>
                <View style={{ width: 20, height: 20, borderRadius: 5, borderWidth: 1.5, borderColor: keep ? C.primary : "#A9B8CC", backgroundColor: keep ? C.primary : "#fff", alignItems: "center", justifyContent: "center" }}>
                  {keep && <Icon name="checkmark" size={14} color="#fff" />}
                </View>
                <Text style={st.body}>Remember me</Text>
              </Pressable>
              <Pressable onPress={() => Linking.openURL(`${WEB_URL}/forgot-password`)} hitSlop={6}>
                <Text style={{ color: C.primary, fontWeight: "600" }}>Forgot Password?</Text>
              </Pressable>
            </View>
            <ErrorText>{error}</ErrorText>
            <Button title="Sign In" onPress={() => signIn()} loading={busy} />
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <View style={{ flex: 1, height: 1, backgroundColor: C.border }} />
              <Text style={{ color: C.muted, fontWeight: "600" }}>OR</Text>
              <View style={{ flex: 1, height: 1, backgroundColor: C.border }} />
            </View>
            <Link href="/register" asChild>
              <Pressable style={{ borderWidth: 1, borderColor: "#C9DCF2", backgroundColor: C.sky, borderRadius: 18, paddingVertical: 14, alignItems: "center" }}>
                <Text style={{ color: C.primaryDark, fontWeight: "700", fontSize: 16 }}>Create Account</Text>
              </Pressable>
            </Link>
            {DEMO_MODE && (
              <View style={{ backgroundColor: "#FFF8E6", borderRadius: 16, padding: 14, gap: 10, borderWidth: 1, borderColor: "#F6DFA6" }}>
                <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
                  <Icon name="flask-outline" size={18} color="#9A6700" />
                  <Text style={{ fontWeight: "800", color: "#7A5300" }}>Demo mode · tap a sample user</Text>
                </View>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  {DEMO_USERS.filter((u) => u.status === "approved").map((u) => (
                    <Pressable key={u.id} onPress={() => signIn(u.email)} style={({ pressed }) => [{ backgroundColor: "#fff", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, borderWidth: 1, borderColor: "#F0D79A", opacity: pressed ? 0.7 : 1 }]}>
                      <Text style={{ fontSize: 13, fontWeight: "600", color: "#7A5300" }}>{ROLE_LABELS[u.role as Role] ?? u.role}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}
          </View>
          <View style={{ marginTop: 24 }}>
            <OceanWaves height={110} />
            <View style={{ position: "absolute", bottom: 14, left: 0, right: 0, alignItems: "center" }}>
              <Text style={{ color: "#fff", fontWeight: "700" }}>Clean Seafood. Healthy Tomorrow.</Text>
              <Text style={{ color: "#BFD9F2", fontSize: 10, marginTop: 2 }}>Independent private platform · not a government application</Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
