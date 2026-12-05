import { LinearGradient } from "expo-linear-gradient";
import { Redirect } from "expo-router";
import { useEffect, useState } from "react";
import { Animated, Easing, View } from "react-native";
import { Image } from "expo-image";
import { Brand, OceanWaves, Underwater } from "@/components/art";
import { PHOTOS } from "@/lib/photos";
import { useAuth } from "@/lib/auth";

/** Branded splash, then route by session state. */
export default function Splash() {
  const { session, profile } = useAuth();
  const [progress] = useState(() => new Animated.Value(0));
  const [rise] = useState(() => new Animated.Value(30));
  // Only animate on a cold start; returning here after sign-in routes straight on.
  const [done, setDone] = useState(() => Boolean(session));

  useEffect(() => {
    if (done) return;
    Animated.parallel([
      Animated.timing(progress, { toValue: 1, duration: 1400, useNativeDriver: false }),
      Animated.timing(rise, { toValue: 0, duration: 700, easing: Easing.out(Easing.back(1.4)), useNativeDriver: false }),
    ]).start(() => setDone(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (done) {
    if (!session) return <Redirect href="/login" />;
    if (!profile) return null; // profile still loading
    return <Redirect href={profile.status === "approved" ? "/home" : "/pending"} />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: "#0B4C8F" }}>
      <Image source={PHOTOS.underwater} style={{ position: "absolute", width: "100%", height: "100%" }} contentFit="cover" />
      <LinearGradient colors={["rgba(127,208,245,0.15)", "rgba(30,136,229,0.35)", "rgba(11,76,143,0.85)", "#082F5E"]} locations={[0, 0.35, 0.75, 1]} style={{ position: "absolute", width: "100%", height: "100%" }} />
      <Underwater />
      <View style={{ flex: 1, alignItems: "center", paddingTop: "22%" }}>
        <View style={{ backgroundColor: "rgba(255,255,255,0.9)", borderRadius: 28, paddingVertical: 22, paddingHorizontal: 30 }}>
          <Brand size={84} tagline="Traceability from Farm to Fork" />
        </View>
        <Animated.View style={{ marginTop: 36, opacity: progress.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }), transform: [{ translateY: rise }] }}>
          <View style={{ width: 190, height: 190, borderRadius: 95, borderWidth: 5, borderColor: "rgba(255,255,255,0.85)", overflow: "hidden", boxShadow: "0px 16px 40px rgba(4,32,70,0.45)" }}>
            <Image source={PHOTOS.harvest} style={{ width: "100%", height: "100%" }} contentFit="cover" />
          </View>
        </Animated.View>
        <Animated.Text style={{ marginTop: 22, color: "#fff", fontFamily: "Poppins_600SemiBold", fontSize: 15, opacity: progress }}>Pond · Harvest · Plant · Pack</Animated.Text>
      </View>
      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}>
        <OceanWaves height={130} />
        <View style={{ position: "absolute", bottom: 36, alignSelf: "center", width: 90, height: 5, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.25)", overflow: "hidden" }}>
          <Animated.View style={{ height: 5, borderRadius: 3, backgroundColor: "#4FC3F7", width: progress.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }) }} />
        </View>
      </View>
    </View>
  );
}
