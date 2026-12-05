import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { Badge, Card, Empty, ListItem, Loading, Muted, Screen , Header, IconBubble, type IconName } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { fmtDate, humanize } from "@/lib/format";
import { must, supabase } from "@/lib/supabase";

const ICONS: Record<string, IconName> = { farmer: "person-outline", farm: "map-outline", pond: "water-outline", culture: "leaf-outline", harvest: "basket-outline" };
type Row = { entity_type: string; entity_id: string; code: string; title: string; subtitle: string; district: string; status: string; submitted_at: string; created_by: string };

export default function Verify() {
  const { profile } = useAuth();
  const q = useQuery({ queryKey: ["vqueue"], queryFn: () => must(supabase.rpc("verification_queue")) as Promise<Row[]> });
  return (
    <Screen refreshing={q.isFetching} onRefresh={q.refetch} header={<Header title="Verification" subtitle="Records waiting for review" />}>
      <Muted>Records waiting for review. Approving locks a record; changes then need a new revision.</Muted>
      <Card>
        {q.isLoading ? <Loading /> : !q.data?.length ? <Empty text="Nothing to verify" /> : q.data.map((r) => (
          <ListItem key={`${r.entity_type}${r.entity_id}`} left={<IconBubble name={ICONS[r.entity_type] ?? "document-outline"} />}
            title={`${humanize(r.entity_type)} · ${r.title}`}
            subtitle={`${r.code} · ${r.subtitle} · ${r.district} · ${fmtDate(r.submitted_at)}${r.created_by === profile?.id ? " · created by you" : ""}`}
            right={<Badge status={r.status} />}
            onPress={() => router.push(`/review/${r.entity_type}/${r.entity_id}`)} />
        ))}
      </Card>
    </Screen>
  );
}
