import { Text as RNText, TextInput as RNTextInput, StyleSheet, type TextInputProps, type TextProps } from "react-native";

/** Poppins family for each weight (custom fonts ignore fontWeight on Android). */
export const FONT = {
  400: "Poppins_400Regular",
  500: "Poppins_500Medium",
  600: "Poppins_600SemiBold",
  700: "Poppins_700Bold",
  800: "Poppins_800ExtraBold",
} as const;

function family(style: TextProps["style"]) {
  const flat = StyleSheet.flatten(style) ?? {};
  const w = Number(flat.fontWeight === "bold" ? 700 : flat.fontWeight ?? 400);
  const key = (w >= 800 ? 800 : w >= 700 ? 700 : w >= 600 ? 600 : w >= 500 ? 500 : 400) as keyof typeof FONT;
  return { fontFamily: flat.fontFamily ?? FONT[key], fontWeight: "normal" as const };
}

/** Drop-in Text that renders in Poppins at the requested weight. */
export function Text({ style, ...props }: TextProps) {
  return <RNText {...props} style={[style, family(style)]} />;
}

export function TextInput({ style, ...props }: TextInputProps) {
  return <RNTextInput {...props} style={[style, family(style)]} />;
}
