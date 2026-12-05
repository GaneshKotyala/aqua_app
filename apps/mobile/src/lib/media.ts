import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { supabase } from "./supabase";

export type Photo = { uri: string; mimeType: string; name: string };

export async function takePhoto(fromLibrary = false): Promise<Photo | null> {
  const perm = fromLibrary ? await ImagePicker.requestMediaLibraryPermissionsAsync() : await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) throw new Error(fromLibrary ? "Photo library permission denied" : "Camera permission denied");
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 0.6, exif: false };
  const res = fromLibrary ? await ImagePicker.launchImageLibraryAsync(opts) : await ImagePicker.launchCameraAsync(opts);
  if (res.canceled || !res.assets?.[0]) return null;
  const a = res.assets[0];
  return { uri: a.uri, mimeType: a.mimeType ?? "image/jpeg", name: a.fileName ?? `photo-${Date.now()}.jpg` };
}

export async function currentGps() {
  const perm = await Location.requestForegroundPermissionsAsync();
  if (!perm.granted) throw new Error("Location permission denied");
  const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
  return { latitude: Number(pos.coords.latitude.toFixed(6)), longitude: Number(pos.coords.longitude.toFixed(6)), accuracy: pos.coords.accuracy ?? null };
}

/** Upload photos to the private evidence bucket and register them as attachments (RLS-checked). */
export async function uploadPhotos(entityType: string, entityId: string, photos: Photo[], caption?: string, gps?: { latitude: number; longitude: number } | null): Promise<string[]> {
  const paths: string[] = [];
  const { data: u } = await supabase.auth.getUser();
  for (const p of photos) {
    const ext = p.mimeType === "image/png" ? "png" : p.mimeType === "image/webp" ? "webp" : "jpg";
    const path = `${entityType}/${entityId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const body = await (await fetch(p.uri)).arrayBuffer();
    const { error } = await supabase.storage.from("evidence").upload(path, body, { contentType: p.mimeType });
    if (error) throw new Error(`Photo upload failed: ${error.message}`);
    const { error: aErr } = await supabase.from("attachments").insert({
      entity_type: entityType, entity_id: entityId, bucket: "evidence", path, kind: "photo", caption: caption ?? null,
      latitude: gps?.latitude ?? null, longitude: gps?.longitude ?? null, uploaded_by: u.user?.id,
    });
    if (aErr) throw new Error(aErr.message);
    paths.push(path);
  }
  return paths;
}
