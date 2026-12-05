import { FileText } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Input } from "@/components/ui/input";
import { uploadFilesAction } from "@/app/(app)/actions";
import { createClient } from "@/lib/supabase/server";
import { fmtDate } from "@/lib/utils";

type Att = { id: string; bucket: string; path: string; kind: string; caption: string | null; created_at: string };

export async function Attachments({ entityType, entityId, path, canUpload }: { entityType: string; entityId: string; path: string; canUpload: boolean }) {
  const supabase = await createClient();
  const { data } = await supabase.from("attachments").select("id, bucket, path, kind, caption, created_at")
    .eq("entity_type", entityType).eq("entity_id", entityId).order("created_at", { ascending: false });
  const rows = (data ?? []) as Att[];
  const signed = await Promise.all(rows.map(async (a) => {
    if (a.bucket === "public-media") return supabase.storage.from(a.bucket).getPublicUrl(a.path).data.publicUrl;
    const { data: s } = await supabase.storage.from(a.bucket).createSignedUrl(a.path, 600);
    return s?.signedUrl ?? null;
  }));
  return (
    <div className="grid gap-3">
      {rows.length === 0 && <p className="text-sm text-muted-foreground">No photos or documents yet.</p>}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {rows.map((a, i) => (
          <a key={a.id} href={signed[i] ?? "#"} target="_blank" rel="noreferrer" className="group overflow-hidden rounded-md border bg-muted">
            {a.kind === "photo" && signed[i] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={signed[i]!} alt={a.caption ?? "photo"} className="aspect-[4/3] w-full object-cover transition group-hover:opacity-90" />
            ) : (
              <div className="grid aspect-[4/3] place-items-center"><FileText className="size-8 text-muted-foreground" /></div>
            )}
            <p className="truncate px-2 py-1 text-xs">{a.caption ?? a.path.split("/").pop()} · {fmtDate(a.created_at)}</p>
          </a>
        ))}
      </div>
      {canUpload && (
        <ActionForm action={uploadFilesAction} resetOnSuccess className="flex flex-col gap-2 sm:flex-row sm:items-start">
          <input type="hidden" name="entity_type" value={entityType} />
          <input type="hidden" name="entity_id" value={entityId} />
          <input type="hidden" name="path" value={path} />
          <Input type="file" name="files" multiple accept="image/jpeg,image/png,image/webp,application/pdf" capture="environment" className="sm:max-w-sm" />
          <SubmitButton variant="outline" size="sm" pendingText="Uploading…">Upload</SubmitButton>
        </ActionForm>
      )}
    </div>
  );
}
