import { Image } from "expo-image";
import { Alert, Pressable, View } from "react-native";
import { Text } from "@/components/text";
import { takePhoto, type Photo } from "@/lib/media";
import { C } from "@/lib/theme";
import { Button, st } from "./ui";

export function PhotoPicker({ photos, onChange, label = "Photographs" }: { photos: Photo[]; onChange: (p: Photo[]) => void; label?: string }) {
  const add = async (lib: boolean) => {
    try {
      const p = await takePhoto(lib);
      if (p) onChange([...photos, p]);
    } catch (e) {
      Alert.alert("Photo", (e as Error).message);
    }
  };
  return (
    <View style={{ gap: 6 }}>
      <Text style={st.label}>{label}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {photos.map((p, i) => (
          <Pressable key={p.uri} onLongPress={() => onChange(photos.filter((_, j) => j !== i))}>
            <Image source={{ uri: p.uri }} style={{ width: 72, height: 72, borderRadius: 8, backgroundColor: C.border }} />
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Button title="Take photo" variant="outline" onPress={() => add(false)} style={{ flex: 1 }} />
        <Button title="From gallery" variant="outline" onPress={() => add(true)} style={{ flex: 1 }} />
      </View>
      {photos.length > 0 && <Text style={st.muted}>Long-press a photo to remove it.</Text>}
    </View>
  );
}
