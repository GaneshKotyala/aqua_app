import { useEffect, useState } from "react";
import { Animated, Easing, type ViewStyle } from "react-native";

/** Fades and lifts its children in; `index` staggers siblings. */
export function FadeIn({ children, index = 0, style, distance = 14 }: { children: React.ReactNode; index?: number; style?: ViewStyle; distance?: number }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 420, delay: Math.min(index, 8) * 70, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [v, index]);
  return (
    <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

/** Animated 0→1 value for progress bars. */
export function useGrow(target: number, delay = 150) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(v, { toValue: target, duration: 700, delay, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [v, target, delay]);
  return v;
}
