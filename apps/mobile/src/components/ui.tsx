import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View, type PressableProps, type TextInputProps, type ViewStyle } from "react-native";
import { Text, TextInput } from "@/components/text";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { C, GRAD, R, S, SHADOW, statusTone } from "@/lib/theme";
import { Wave } from "./art";

export type IconName = React.ComponentProps<typeof Ionicons>["name"];
export const Icon = ({ name, size = 20, color = C.primary }: { name: IconName; size?: number; color?: string }) => <Ionicons name={name} size={size} color={color} />;

export function Screen({ children, refreshing, onRefresh, padded = true, header, edges = ["left", "right"] }: {
  children: React.ReactNode; refreshing?: boolean; onRefresh?: () => void; padded?: boolean; header?: React.ReactNode; edges?: ("top" | "left" | "right" | "bottom")[];
}) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={edges}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 48 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={onRefresh ? <RefreshControl refreshing={Boolean(refreshing)} onRefresh={onRefresh} /> : undefined}
      >
        {header}
        <View style={{ padding: padded ? S.lg : 0, gap: S.md }}>{children}</View>
      </ScrollView>
    </SafeAreaView>
  );
}

/** Gradient app bar with a wave edge. */
export function Header({ title, subtitle, back, right, children, tall }: {
  title?: string; subtitle?: string; back?: boolean; right?: React.ReactNode; children?: React.ReactNode; tall?: boolean;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View>
      <LinearGradient colors={GRAD.header} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingTop: insets.top + 12, paddingHorizontal: S.lg, paddingBottom: tall ? 44 : 22 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 36 }}>
          {back && <IconButton name="chevron-back" onPress={() => router.back()} light />}
          <View style={{ flex: 1 }}>
            {title ? <Text style={{ color: "#fff", fontSize: 20, fontWeight: "800" }} numberOfLines={1}>{title}</Text> : null}
            {subtitle ? <Text style={{ color: "#D6E8FB", fontSize: 13, marginTop: 2 }}>{subtitle}</Text> : null}
          </View>
          {right}
        </View>
        {children}
      </LinearGradient>
      <View style={{ marginTop: -26 }}><Wave fill={C.bg} /></View>
    </View>
  );
}

export function IconButton({ name, onPress, light, badge }: { name: IconName; onPress?: () => void; light?: boolean; badge?: number }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} style={({ pressed }) => [{ width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center",
      backgroundColor: light ? "rgba(255,255,255,0.16)" : C.primarySoft, opacity: pressed ? 0.7 : 1 }]}>
      <Icon name={name} size={20} color={light ? "#fff" : C.primary} />
      {badge ? (
        <View style={{ position: "absolute", top: -2, right: -2, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: C.danger, alignItems: "center", justifyContent: "center", paddingHorizontal: 3 }}>
          <Text style={{ color: "#fff", fontSize: 10, fontWeight: "700" }}>{badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

export function Card({ children, style, onPress }: { children: React.ReactNode; style?: ViewStyle | ViewStyle[]; onPress?: () => void }) {
  if (onPress) return <Pressable onPress={onPress} style={({ pressed }) => [st.card, style, pressed && { opacity: 0.92, transform: [{ scale: 0.985 }] }]}>{children}</Pressable>;
  return <View style={[st.card, style]}>{children}</View>;
}

export function H1({ children }: { children: React.ReactNode }) { return <Text style={st.h1}>{children}</Text>; }
export function H2({ children }: { children: React.ReactNode }) { return <Text style={st.h2}>{children}</Text>; }
export function Muted({ children, style }: { children: React.ReactNode; style?: object }) { return <Text style={[st.muted, style]}>{children}</Text>; }
export function Body({ children, style }: { children: React.ReactNode; style?: object }) { return <Text style={[st.body, style]}>{children}</Text>; }

/** "My Ponds ........ View All →" */
export function Section({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 6 }}>
      <Text style={st.h2}>{title}</Text>
      {action ? (
        <Pressable onPress={onAction} hitSlop={8} style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
          <Text style={{ color: C.primary, fontWeight: "600", fontSize: 13 }}>{action}</Text>
          <Icon name="arrow-forward" size={14} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function Button({ title, onPress, variant = "primary", loading, disabled, style, icon }: {
  title: string; onPress?: PressableProps["onPress"]; variant?: "primary" | "outline" | "danger" | "success" | "ghost"; loading?: boolean; disabled?: boolean; style?: ViewStyle; icon?: IconName;
}) {
  const solid = variant === "primary" || variant === "danger" || variant === "success";
  const fg = solid ? "#fff" : variant === "ghost" ? C.primary : C.primaryDark;
  const inner = loading ? <ActivityIndicator color={fg} /> : (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      {icon ? <Icon name={icon} size={18} color={fg} /> : null}
      <Text style={[st.btnText, { color: fg }]}>{title}</Text>
    </View>
  );
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled || loading}
      style={({ pressed }) => [{ borderRadius: R.lg, overflow: "hidden", opacity: disabled ? 0.5 : pressed ? 0.9 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }, style]}>
      {variant === "primary" ? (
        <LinearGradient colors={GRAD.button} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={st.btn}>{inner}</LinearGradient>
      ) : (
        <View style={[st.btn, {
          backgroundColor: variant === "danger" ? C.danger : variant === "success" ? C.success : variant === "ghost" ? "transparent" : C.primarySoft,
          borderWidth: variant === "outline" ? 1 : 0, borderColor: "#C9DCF2",
        }]}>{inner}</View>
      )}
    </Pressable>
  );
}

export function Input({ label, error, required, style, icon, secureTextEntry, ...props }: TextInputProps & { label?: string; error?: string; required?: boolean; icon?: IconName }) {
  const [hidden, setHidden] = useState(Boolean(secureTextEntry));
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      {label ? <Text style={st.label}>{label}{required && <Text style={{ color: C.danger }}> *</Text>}</Text> : null}
      <View style={[st.inputWrap, focus && { borderColor: C.ocean, backgroundColor: "#fff" }, error ? { borderColor: C.danger } : null]}>
        {icon ? <Icon name={icon} size={19} color={focus ? C.primary : "#7D8FA8"} /> : null}
        <TextInput placeholderTextColor="#8A9AB0" style={[st.input, props.multiline && { minHeight: 70, textAlignVertical: "top" }, style]}
          secureTextEntry={hidden} onFocus={() => setFocus(true)} onBlur={(e) => { setFocus(false); props.onBlur?.(e); }} {...props} />
        {secureTextEntry ? (
          <Pressable onPress={() => setHidden((h) => !h)} hitSlop={8}><Icon name={hidden ? "eye-off-outline" : "eye-outline"} size={19} color="#7D8FA8" /></Pressable>
        ) : null}
      </View>
      {error ? <Text style={st.err}>{error}</Text> : null}
    </View>
  );
}

export function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly { value: T; label: string }[] | { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <View style={{ gap: 8 }}>
      {label ? <Text style={st.label}>{label}</Text> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Pressable key={o.value} onPress={() => onChange(o.value)} style={[st.chip, on && { backgroundColor: C.primary, borderColor: C.primary }]}>
              <Text style={{ color: on ? "#fff" : C.text, fontSize: 13, fontWeight: on ? "700" : "500" }}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function Badge({ status, label, icon }: { status?: string | null; label?: string; icon?: boolean }) {
  const t = statusTone(status);
  const showIcon = icon ?? (status === "approved" || status === "active" || status === "completed");
  return (
    <View style={{ backgroundColor: t.bg, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 4 }}>
      {showIcon ? <Icon name="checkmark-circle" size={13} color={t.fg} /> : null}
      <Text style={{ color: t.fg, fontSize: 12, fontWeight: "700", textTransform: "capitalize" }}>{label ?? t.label}</Text>
    </View>
  );
}

/** Coloured icon in a soft circle. */
export function IconBubble({ name, color = C.primary, bg = C.primarySoft, size = 40 }: { name: IconName; color?: string; bg?: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: "center", justifyContent: "center" }}>
      <Icon name={name} size={size * 0.5} color={color} />
    </View>
  );
}

/** Metric tile: icon, value, label. */
export function Metric({ icon, value, label, color = C.primary, bg = C.primarySoft, light }: { icon: IconName; value: string | number; label: string; color?: string; bg?: string; light?: boolean }) {
  return (
    <View style={{ flex: 1, alignItems: "center", gap: 6, paddingVertical: 4 }}>
      <IconBubble name={icon} color={light ? "#fff" : color} bg={light ? "rgba(255,255,255,0.16)" : bg} size={light ? 36 : 42} />
      <Text style={{ fontSize: light ? 20 : 18, fontWeight: "800", color: light ? "#fff" : C.text }} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={{ fontSize: 12, color: light ? "#D6E8FB" : C.muted, textAlign: "center" }} numberOfLines={1}>{label}</Text>
    </View>
  );
}

/** Row of metrics separated by hairlines (navy gradient or white). */
export function MetricStrip({ items, dark }: { items: { icon: IconName; value: string | number; label: string; color?: string; bg?: string }[]; dark?: boolean }) {
  const body = items.map((m, i) => (
    <View key={m.label} style={{ flex: 1, flexDirection: "row" }}>
      {i > 0 && <View style={{ width: StyleSheet.hairlineWidth, backgroundColor: dark ? "rgba(255,255,255,0.25)" : C.border, marginVertical: 8 }} />}
      <Metric {...m} light={dark} />
    </View>
  ));
  if (dark) {
    return (
      <LinearGradient colors={["#0B3A6E", "#1565C0"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[{ borderRadius: R.lg, padding: S.md, flexDirection: "row" }, SHADOW]}>
        {body}
      </LinearGradient>
    );
  }
  return <View style={[st.card, { flexDirection: "row", padding: S.md }]}>{body}</View>;
}

/** Legacy stat tile used by a few list screens. */
export function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <View style={[st.card, { flexBasis: "47%", flexGrow: 1 }]}>
      <Text style={{ fontSize: 11, color: C.muted, textTransform: "uppercase", letterSpacing: 0.5, fontWeight: "600" }}>{label}</Text>
      <Text style={{ fontSize: 22, fontWeight: "800", color: C.text }}>{value}</Text>
      {hint ? <Text style={st.muted}>{hint}</Text> : null}
    </View>
  );
}

export function Row({ k, v }: { k: string; v?: React.ReactNode }) {
  return (
    <View style={st.row}>
      <Text style={[st.body, { color: C.muted }]}>{k}</Text>
      <Text style={[st.body, { flexShrink: 1, textAlign: "right", fontWeight: "600" }]}>{v ?? "—"}</Text>
    </View>
  );
}

export function ListItem({ title, subtitle, right, onPress, left }: { title: string; subtitle?: string; right?: React.ReactNode; onPress?: () => void; left?: React.ReactNode }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [st.item, pressed && { backgroundColor: C.sky }]}>
      {left}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[st.body, { fontWeight: "700" }]} numberOfLines={1}>{title}</Text>
        {subtitle ? <Text style={st.muted} numberOfLines={2}>{subtitle}</Text> : null}
      </View>
      {right}
      {onPress && !right ? <Icon name="chevron-forward" size={18} color="#9AAAC0" /> : null}
    </Pressable>
  );
}

/** Profile-style menu entry. */
export function MenuItem({ icon, label, onPress, badge, color = C.primary }: { icon: IconName; label: string; onPress?: () => void; badge?: number; color?: string }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [{ flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 14, paddingHorizontal: 4 }, pressed && { opacity: 0.6 }]}>
      <Icon name={icon} size={21} color={color} />
      <Text style={[st.body, { flex: 1, fontWeight: "600" }]}>{label}</Text>
      {badge ? <View style={{ backgroundColor: C.danger, borderRadius: 10, minWidth: 20, height: 20, alignItems: "center", justifyContent: "center" }}><Text style={{ color: "#fff", fontSize: 11, fontWeight: "700" }}>{badge}</Text></View> : null}
      <Icon name="chevron-forward" size={18} color="#9AAAC0" />
    </Pressable>
  );
}

/** Initials avatar with an ocean gradient ring. */
export function Avatar({ name, size = 64 }: { name?: string | null; size?: number }) {
  const initials = (name ?? "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
  return (
    <LinearGradient colors={["#7FD0F5", "#1565C0"]} style={{ width: size, height: size, borderRadius: size / 2, padding: 3 }}>
      <View style={{ flex: 1, borderRadius: size / 2, backgroundColor: "#fff", padding: 2 }}>
        <LinearGradient colors={["#1E88E5", "#0B3A6E"]} style={{ flex: 1, borderRadius: size / 2, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: "#fff", fontWeight: "800", fontSize: size * 0.34 }}>{initials}</Text>
        </LinearGradient>
      </View>
    </LinearGradient>
  );
}

export function Notice({ text, tone = "info" }: { text: string; tone?: "info" | "success" | "warning" }) {
  const t = { info: [C.primarySoft, C.primary, "information-circle"], success: [C.successSoft, C.success, "checkmark-circle"], warning: [C.warningSoft, C.warning, "alert-circle"] }[tone] as [string, string, IconName];
  return (
    <View style={{ backgroundColor: t[0], borderRadius: R.md, padding: 14, flexDirection: "row", gap: 10, alignItems: "center" }}>
      <Icon name={t[2]} size={22} color={t[1]} />
      <Text style={[st.body, { flex: 1, fontWeight: "600" }]}>{text}</Text>
    </View>
  );
}

export function Loading() { return <View style={{ padding: 32 }}><ActivityIndicator color={C.primary} /></View>; }
export function Empty({ text, icon = "water-outline" }: { text: string; icon?: IconName }) {
  return (
    <View style={{ alignItems: "center", padding: 24, gap: 8 }}>
      <IconBubble name={icon} size={48} />
      <Text style={[st.muted, { textAlign: "center" }]}>{text}</Text>
    </View>
  );
}
export function ErrorText({ children }: { children?: React.ReactNode }) {
  return children ? <Text style={[st.err, { backgroundColor: C.dangerSoft, padding: 12, borderRadius: R.md }]}>{children}</Text> : null;
}

export const st = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: R.lg, padding: S.lg, gap: S.sm, ...SHADOW },
  h1: { fontSize: 24, fontWeight: "800", color: C.text },
  h2: { fontSize: 17, fontWeight: "800", color: C.text },
  body: { fontSize: 15, color: C.text },
  muted: { fontSize: 13, color: C.muted },
  label: { fontSize: 13, fontWeight: "700", color: C.text },
  inputWrap: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderColor: C.border, borderRadius: R.md, paddingHorizontal: 14, backgroundColor: C.sky },
  input: { flex: 1, paddingVertical: 13, fontSize: 15, color: C.text, outlineWidth: 0 } as object,
  err: { color: C.danger, fontSize: 13 },
  btn: { paddingVertical: 14, paddingHorizontal: 18, alignItems: "center", justifyContent: "center", minHeight: 50 },
  btnText: { fontSize: 16, fontWeight: "700" },
  chip: { borderWidth: 1, borderColor: C.border, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: "#fff" },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 12, paddingVertical: 9 },
  item: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 4, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.border },
});
