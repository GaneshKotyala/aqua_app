import { Stack } from "expo-router";
import { Scanner } from "@/components/scanner";

export default function ScanScreen() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <Scanner back />
    </>
  );
}
