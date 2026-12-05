import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { View } from "react-native";
import { Text } from "@/components/text";
import { fmtDate, humanize } from "@/lib/format";
import { must, supabase } from "@/lib/supabase";
import { Badge, Card, H2, st } from "./ui";

/** Photos attached to a record (private bucket, shown through short-lived signed URLs). */
export function EvidencePhotos({ entityType, entityId }: { entityType: string; entityId: string }) {
  const q = useQuery({
    queryKey: ["attachments", entityType, entityId],
    queryFn: async () => {
      const rows = (await must(supabase.from("attachments").select("id, bucket, path, caption, created_at").eq("entity_type", entityType).eq("entity_id", entityId).eq("bucket", "evidence").order("created_at"))) ?? [];
      if (!rows.length) return [];
      const { data } = await supabase.storage.from("evidence").createSignedUrls(rows.map((r) => r.path), 600);
      return rows.map((r, i) => ({ ...r, url: data?.[i]?.signedUrl ?? null }));
    },
  });
  if (!q.data?.length) return null;
  return (
    <Card>
      <H2>Photos</H2>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {q.data.map((a) => a.url ? <Image key={a.id} source={{ uri: a.url }} style={{ width: 96, height: 96, borderRadius: 8 }} contentFit="cover" /> : null)}
      </View>
    </Card>
  );
}

/** Verification history (who, when, decision, remarks). */
export function VerificationHistory({ entityType, entityId }: { entityType: string; entityId: string }) {
  const q = useQuery({
    queryKey: ["verifications", entityType, entityId],
    queryFn: () => must(supabase.from("verifications").select("id, revision, status, remarks, gps_checked, verified_at, verifier:profiles!verifications_verifier_id_fkey(full_name)")
      .eq("entity_type", entityType).eq("entity_id", entityId).order("revision", { ascending: false })),
  });
  if (!q.data?.length) return null;
  return (
    <Card>
      <H2>Verification history</H2>
      {q.data.map((v) => (
        <View key={v.id} style={{ gap: 2, paddingVertical: 6 }}>
          <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
            <Badge status={v.status} />
            <Text style={st.muted}>Rev {v.revision} · {fmtDate(v.verified_at)} · {(v.verifier as unknown as { full_name: string } | null)?.full_name ?? "—"}</Text>
          </View>
          {v.remarks ? <Text style={st.body}>{v.remarks}</Text> : null}
          {v.gps_checked !== null ? <Text style={st.muted}>GPS checked on site: {v.gps_checked ? "Yes" : "No"}</Text> : null}
        </View>
      ))}
    </Card>
  );
}

export const entityLabel = (t: string) => humanize(t);
