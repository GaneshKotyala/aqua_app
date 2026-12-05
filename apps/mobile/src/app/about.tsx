import { Stack } from "expo-router";
import { Linking, View } from "react-native";
import { Text } from "@/components/text";
import { Brand } from "@/components/art";
import { Button, Card, H2, Header, Muted, Screen, st } from "@/components/ui";
import { WEB_URL } from "@/lib/supabase";

export default function About() {
  return (
    <Screen header={<Header back title="About & Help" />}>
      <Stack.Screen options={{ headerShown: false }} />
      <Card style={{ alignItems: "center", gap: 12, paddingVertical: 24 }}>
        <Brand size={64} tagline="Traceability from Farm to Fork" />
      </Card>
      <Card>
        <H2>What is Aqua Origin?</H2>
        <Text style={st.body}>A record of every step from pond to pack: farmers, ponds, culture cycles and harvests are registered by field officers and checked by verification officers. Each package gets a QR code that shows its origin.</Text>
      </Card>
      <Card>
        <H2>What does “Verified” mean?</H2>
        <Text style={st.body}>It means an Aqua Origin verification officer checked the record, its photos and location. Aqua Origin is an independent private platform. It is not a government application and is not connected to MPEDA or any certification body.</Text>
      </Card>
      <Card>
        <H2>Need help?</H2>
        <Muted>Contact your field officer, or manage your password and account in the web app.</Muted>
        <View style={{ gap: 8 }}>
          <Button title="Open web app" icon="globe-outline" variant="outline" onPress={() => Linking.openURL(WEB_URL)} />
          <Button title="Reset password" icon="key-outline" variant="outline" onPress={() => Linking.openURL(`${WEB_URL}/forgot-password`)} />
        </View>
      </Card>
    </Screen>
  );
}
