/**
 * Hand-built vector artwork (no photos needed): logo, shrimp, pond scenes and waves.
 * Everything scales to its container and works on iOS, Android and web.
 */
import { Image } from "expo-image";
import { useId } from "react";
import { View, type ViewStyle } from "react-native";
import { Text } from "@/components/text";
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop } from "react-native-svg";
import { PHOTOS, pondPhoto } from "@/lib/photos";
import { C } from "@/lib/theme";

/** SVG gradient ids are document-global on web, so every drawing gets its own. */
const useSvgId = () => useId().replace(/[^a-zA-Z0-9]/g, "");

/** Open ring with a sleek fish swimming through it, over a water line. */
export function LogoMark({ size = 72 }: { size?: number }) {
  const k = useSvgId();
  return (
    <Svg width={size} height={size * 0.86} viewBox="0 0 120 104">
      <Defs>
        <LinearGradient id={`lm-ring${k}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#4FC3F7" />
          <Stop offset="0.55" stopColor="#1E88E5" />
          <Stop offset="1" stopColor="#0B3A6E" />
        </LinearGradient>
        <LinearGradient id={`lm-fish${k}`} x1="0" y1="0" x2="1" y2="0.3">
          <Stop offset="0" stopColor="#0B3A6E" />
          <Stop offset="0.5" stopColor="#1565C0" />
          <Stop offset="1" stopColor="#4FC3F7" />
        </LinearGradient>
      </Defs>
      <Path d="M98 26 A44 44 0 1 0 101 76" stroke={`url(#lm-ring${k})`} strokeWidth={8} strokeLinecap="round" fill="none" />
      <Path d="M30 84 C42 78 52 90 64 84 C74 79 82 86 92 82" stroke="#4FC3F7" strokeWidth={3} strokeLinecap="round" fill="none" opacity={0.8} />
      <Path d="M24 56 C40 36 70 30 98 40 C106 43 112 47 116 50 C110 54 104 57 96 60 C70 70 42 68 24 56 Z" fill={`url(#lm-fish${k})`} />
      <Path d="M26 56 L8 42 C12 50 12 54 10 58 C12 62 12 66 8 72 Z" fill="#0B3A6E" />
      <Path d="M58 37 C64 26 76 22 84 24 C78 28 74 32 74 38 Z" fill="#1565C0" />
      <Path d="M60 64 C64 70 70 73 76 73 C72 69 70 66 70 63 Z" fill="#1565C0" />
      <Path d="M36 54 C56 46 80 44 106 49" stroke="#FFFFFF" strokeWidth={2.2} strokeLinecap="round" fill="none" opacity={0.85} />
      <Circle cx={101} cy={47} r={2.8} fill="#FFFFFF" />
      <Circle cx={101.6} cy={46.6} r={1.2} fill="#0B3A6E" />
    </Svg>
  );
}

/** Logo mark + stacked wordmark. */
export function Brand({ size = 72, light = false, tagline }: { size?: number; light?: boolean; tagline?: string }) {
  const ink = light ? "#FFFFFF" : C.navy;
  return (
    <View style={{ alignItems: "center" }}>
      <LogoMark size={size} />
      <Text style={{ fontSize: size * 0.4, fontWeight: "800", color: ink, letterSpacing: 2, lineHeight: size * 0.48, marginTop: 6 }}>AQUA</Text>
      <Text style={{ fontSize: size * 0.4, fontWeight: "800", color: ink, letterSpacing: 2, lineHeight: size * 0.48 }}>ORIGIN</Text>
      {tagline ? <Text style={{ marginTop: 8, color: light ? "#E3F2FD" : C.muted, fontSize: 15 }}>{tagline}</Text> : null}
    </View>
  );
}

/** Stylised vannamei shrimp, built from curved segments. */
export function ShrimpArt({ width = 220, style }: { width?: number; style?: ViewStyle }) {
  const k = useSvgId();
  const segs = Array.from({ length: 7 }, (_, i) => {
    const a = (-165 + i * 30) * (Math.PI / 180);
    const r = 46;
    const cx = 110 + r * Math.cos(a);
    const cy = 92 + r * Math.sin(a) * 0.85;
    const rot = (-165 + i * 30) + 90;
    const s = 1 - i * 0.09;
    return { cx, cy, rot, rx: 20 * s, ry: 15 * s };
  });
  const tail = segs[segs.length - 1];
  return (
    <View style={style}>
      <Svg width={width} height={width * 0.8} viewBox="0 0 220 176">
        <Defs>
          <LinearGradient id={`sh-body${k}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#FFB57A" />
            <Stop offset="0.6" stopColor="#F5822A" />
            <Stop offset="1" stopColor="#D9541B" />
          </LinearGradient>
        </Defs>
        {/* antennae */}
        <Path d="M66 72 C40 40 20 30 4 34" stroke="#E0702A" strokeWidth={1.6} fill="none" />
        <Path d="M64 78 C30 70 14 82 2 100" stroke="#E0702A" strokeWidth={1.4} fill="none" />
        {/* swimmerets on the inner side of the curl */}
        {segs.slice(0, 5).map((g, i) => {
          const dx = 110 - g.cx, dy = 100 - g.cy, len = Math.hypot(dx, dy) || 1;
          const x1 = g.cx + (dx / len) * g.ry * 0.7, y1 = g.cy + (dy / len) * g.ry * 0.7;
          return <Path key={i} d={`M${x1} ${y1} l${(dx / len) * 14} ${(dy / len) * 14 + 3}`} stroke="#E8763A" strokeWidth={2.4} strokeLinecap="round" />;
        })}
        {/* body segments, tail first so the head sits on top */}
        {[...segs].reverse().map((s, i) => (
          <Ellipse key={i} cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} fill={`url(#sh-body${k})`} stroke="#C9501E" strokeWidth={1.2}
            transform={`rotate(${s.rot} ${s.cx} ${s.cy})`} />
        ))}
        {segs.slice(1).map((s, i) => (
          <Path key={`h${i}`} d={`M${s.cx - 6} ${s.cy - 8} q6 4 12 0`} stroke="#FFD9B8" strokeWidth={1.5} fill="none" opacity={0.8} />
        ))}
        {/* tail fan, continuing the curl */}
        {[60, 100, 140].map((deg, i) => {
          const r = (deg * Math.PI) / 180, L = 17;
          const ex = tail.cx + Math.cos(r) * L, ey = tail.cy + Math.sin(r) * L;
          return <Ellipse key={i} cx={(tail.cx + ex) / 2} cy={(tail.cy + ey) / 2} rx={L / 2 + 2} ry={5} fill={i === 1 ? "#E8692A" : "#F59A55"} stroke="#C9501E" strokeWidth={1}
            transform={`rotate(${deg} ${(tail.cx + ex) / 2} ${(tail.cy + ey) / 2})`} />;
        })}
        {/* head */}
        <Ellipse cx={70} cy={82} rx={26} ry={17} fill={`url(#sh-body${k})`} stroke="#C9501E" strokeWidth={1.2} transform="rotate(-20 70 82)" />
        <Path d="M50 76 L28 64 L52 72 Z" fill="#E8692A" />
        <Circle cx={60} cy={76} r={3.6} fill="#2B1B12" />
        <Circle cx={59} cy={75} r={1.1} fill="#FFFFFF" />
      </Svg>
    </View>
  );
}

/** Round species photo for list rows. */
export function ShrimpBadge({ size = 44 }: { size?: number; tone?: string }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: "hidden", borderWidth: 2, borderColor: "#FFE3CC" }}>
      <Image source={PHOTOS.species} style={{ width: "100%", height: "100%" }} contentFit="cover" />
    </View>
  );
}

/** Rounded photo of a pond (stable per record). */
export function PondPhoto({ seed, height = 180, radius = 0, source }: { seed?: string | number | null; height?: number; radius?: number; source?: number }) {
  return (
    <View style={{ height, borderRadius: radius, overflow: "hidden", backgroundColor: "#CFE8FB" }}>
      <Image source={source ?? pondPhoto(seed)} style={{ width: "100%", height: "100%" }} contentFit="cover" transition={250} />
    </View>
  );
}

/** Aquaculture pond landscape: sky, palms, bund and rippling water. */
export function PondScene({ height = 180, variant = 0, aerator = false, radius = 0 }: { height?: number; variant?: number; aerator?: boolean; radius?: number }) {
  const k = useSvgId();
  const v = Math.abs(variant) % 4;
  const palms = [[40, 96], [92, 90], [150, 98], [262, 92], [318, 96], [372, 90]].map(([x, y], i) => [x + ((v * 23 + i * 11) % 30) - 15, y]);
  const trees = Array.from({ length: 22 }, (_, i) => [i * 19 + ((v * 7 + i * 5) % 9), 100 - ((i * 13 + v * 3) % 9), 11 + ((i * 7) % 6)]);
  return (
    <View style={{ height, borderRadius: radius, overflow: "hidden", backgroundColor: "#CFE8FB" }}>
      <Svg width="100%" height="100%" viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id={`ps-sky${k}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#8CCBF5" />
            <Stop offset="1" stopColor="#E6F5FF" />
          </LinearGradient>
          <LinearGradient id={`ps-water${k}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#6FB7E3" />
            <Stop offset="0.5" stopColor="#3C8FC9" />
            <Stop offset="1" stopColor="#1C5E99" />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={400} height={120} fill={`url(#ps-sky${k})`} />
        <Ellipse cx={60 + v * 70} cy={30} rx={50} ry={14} fill="#FFFFFF" opacity={0.7} />
        <Ellipse cx={300 - v * 40} cy={22} rx={40} ry={10} fill="#FFFFFF" opacity={0.6} />
        <Path d="M0 100 C60 80 120 92 180 84 C240 76 300 90 400 80 L400 112 L0 112 Z" fill="#7FB38A" opacity={0.7} />
        {trees.map(([x, y, r], i) => <Circle key={i} cx={x} cy={y} r={r} fill={i % 3 ? "#3E8E4E" : "#2F7740"} />)}
        {palms.map(([x, y], i) => (
          <G key={`p${i}`}>
            <Path d={`M${x} ${y + 14} Q${x + 3} ${y - 14} ${x + 1} ${y - 34}`} stroke="#6B4E2E" strokeWidth={3} fill="none" />
            {[-60, -25, 10, 45, 80, 140].map((a, j) => {
              const rad = (a * Math.PI) / 180;
              const ex = x + 1 + Math.cos(rad) * 18, ey = y - 34 + Math.sin(rad) * 8 + 6;
              return <Path key={j} d={`M${x + 1} ${y - 34} Q${(x + ex) / 2} ${y - 44} ${ex} ${ey}`} stroke="#2E7D3A" strokeWidth={4} strokeLinecap="round" fill="none" />;
            })}
          </G>
        ))}
        <Rect x={0} y={106} width={400} height={10} fill="#6FA35A" />
        <Rect x={0} y={114} width={400} height={86} fill={`url(#ps-water${k})`} />
        {trees.slice(0, 14).map(([x, , r], i) => <Ellipse key={`r${i}`} cx={x + 8} cy={124} rx={r} ry={4} fill="#2F7740" opacity={0.25} />)}
        {Array.from({ length: 14 }, (_, i) => (
          <Path key={`w${i}`} d={`M${(i * 53 + v * 17) % 380} ${132 + ((i * 17) % 60)} h${18 + (i % 3) * 8}`} stroke="#FFFFFF" strokeWidth={1.6} strokeLinecap="round" opacity={0.45} />
        ))}
        {aerator && (
          <G>
            <Ellipse cx={170} cy={160} rx={42} ry={10} fill="#FFFFFF" opacity={0.55} />
            {Array.from({ length: 16 }, (_, i) => (
              <Circle key={i} cx={140 + ((i * 37) % 64)} cy={142 + ((i * 13) % 18)} r={2 + (i % 3)} fill="#FFFFFF" opacity={0.8} />
            ))}
            <Rect x={160} y={156} width={22} height={6} rx={2} fill="#2E7D3A" />
          </G>
        )}
      </Svg>
    </View>
  );
}

/** Soft wave that sits at the bottom of a header (fill = colour of the page below). */
export function Wave({ fill = C.bg, height = 28, flip = false }: { fill?: string; height?: number; flip?: boolean }) {
  return (
    <Svg width="100%" height={height} viewBox="0 0 400 40" preserveAspectRatio="none" style={flip ? { transform: [{ scaleX: -1 }] } : undefined}>
      <Path d="M0 22 C70 2 140 38 220 20 C290 6 340 14 400 24 L400 40 L0 40 Z" fill={fill} />
    </Svg>
  );
}

/** Layered ocean waves for footers and the splash screen. */
export function OceanWaves({ height = 90 }: { height?: number }) {
  const k = useSvgId();
  return (
    <Svg width="100%" height={height} viewBox="0 0 400 90" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={`ow-a${k}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#3DA9EA" />
          <Stop offset="1" stopColor="#0B4C8F" />
        </LinearGradient>
        <LinearGradient id={`ow-b${k}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#1565C0" />
          <Stop offset="1" stopColor="#0A2E5C" />
        </LinearGradient>
      </Defs>
      <Path d="M0 30 C80 0 150 46 240 26 C310 10 360 18 400 28 L400 90 L0 90 Z" fill="#BFE3FA" opacity={0.7} />
      <Path d="M0 44 C90 18 170 64 260 40 C330 22 370 34 400 42 L400 90 L0 90 Z" fill={`url(#ow-a${k})`} />
      <Path d="M0 62 C100 42 180 84 280 60 C340 48 380 56 400 62 L400 90 L0 90 Z" fill={`url(#ow-b${k})`} />
    </Svg>
  );
}

/** Underwater light rays + bubbles for the splash background. */
export function Underwater() {
  const k = useSvgId();
  return (
    <Svg width="100%" height="100%" viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice" style={{ position: "absolute" }}>
      <Defs>
        <RadialGradient id={`uw-glow${k}`} cx="0.5" cy="0" r="0.8">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.55} />
          <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect x={0} y={0} width={400} height={500} fill={`url(#uw-glow${k})`} />
      {[[120, 40], [180, 30], [250, 50], [300, 36]].map(([x, w], i) => (
        <Polygon key={i} points={`${x},0 ${x + w},0 ${x + w * 3 - 60},800 ${x - w * 2},800`} fill="#FFFFFF" opacity={0.07} />
      ))}
      {Array.from({ length: 18 }, (_, i) => (
        <Circle key={i} cx={(i * 67) % 400} cy={420 + ((i * 97) % 300)} r={2 + (i % 4)} fill="none" stroke="#FFFFFF" strokeWidth={1} opacity={0.5} />
      ))}
    </Svg>
  );
}
