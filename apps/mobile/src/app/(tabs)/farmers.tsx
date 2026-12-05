import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { Badge, Button, Card, Empty, Input, ListItem, Loading, Screen , Header, Avatar } from "@/components/ui";
import { isFieldEditor, useAuth } from "@/lib/auth";
import { must, supabase } from "@/lib/supabase";

export default function Farmers() {
  const { profile } = useAuth();
  const [q, setQ] = useState("");
  const list = useQuery({
    queryKey: ["farmers"],
    queryFn: () => must(supabase.from("farmers").select("id, code, full_name, village, mandal, district, verification_status").order("created_at", { ascending: false }).limit(500)),
  });
  const rows = (list.data ?? []).filter((f) => !q || `${f.full_name} ${f.code} ${f.village ?? ""}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <Screen refreshing={list.isFetching} onRefresh={list.refetch} header={<Header title="Farmers" subtitle="Registered farmers you can see" />}>
      {isFieldEditor(profile?.role) && <Button icon="person-add-outline" title="Register farmer" onPress={() => router.push("/farmer/new")} />}
      <Input icon="search-outline" value={q} onChangeText={setQ} placeholder="Name, code or village" />
      <Card>
        {list.isLoading ? <Loading /> : !rows.length ? <Empty text="No farmers found" /> : rows.map((f) => (
          <ListItem key={f.id} left={<Avatar name={f.full_name} size={44} />} title={f.full_name} subtitle={`${f.code} · ${[f.village, f.mandal, f.district].filter(Boolean).join(", ")}`}
            right={<Badge status={f.verification_status} />} onPress={() => router.push(`/farmer/${f.id}`)} />
        ))}
      </Card>
    </Screen>
  );
}
