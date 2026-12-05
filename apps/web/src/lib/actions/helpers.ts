import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";
import type { ActionState } from "./state";

/** FormData -> plain object. Empty strings become undefined. Repeated keys become arrays. */
export function formObject(fd: FormData): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of fd.entries()) {
    if (v instanceof File) continue;
    const val = typeof v === "string" && v.trim() === "" ? undefined : v;
    if (k in out) {
      const prev = out[k];
      out[k] = Array.isArray(prev) ? [...prev, val] : [prev, val];
    } else out[k] = val;
  }
  return out;
}

export function parseForm<T extends z.ZodType>(schema: T, fd: FormData):
  { success: true; data: z.infer<T> } | { success: false; error: ActionState } {
  const res = schema.safeParse(formObject(fd));
  if (res.success) return { success: true, data: res.data };
  const fieldErrors: Record<string, string> = {};
  for (const issue of res.error.issues) fieldErrors[issue.path.join(".")] ??= issue.message;
  const first = res.error.issues[0];
  return {
    success: false,
    error: { error: `${first.path.length ? `${first.path.join(".")}: ` : ""}${first.message}`, fieldErrors },
  };
}

const ALLOWED = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

/** Upload files from a form field into Storage and register them as attachments. */
export async function uploadAttachments(
  supabase: SupabaseClient,
  fd: FormData,
  field: string,
  entityType: string,
  entityId: string,
  opts: { bucket?: string; kind?: "photo" | "document"; isPublic?: boolean; caption?: string } = {},
): Promise<{ paths: string[]; error?: string }> {
  const files = fd.getAll(field).filter((f): f is File => f instanceof File && f.size > 0);
  const bucket = opts.bucket ?? "evidence";
  const paths: string[] = [];
  for (const file of files) {
    if (!ALLOWED.includes(file.type)) return { paths, error: `${file.name}: only JPG, PNG, WebP or PDF files are allowed` };
    if (file.size > 10 * 1024 * 1024) return { paths, error: `${file.name}: file is larger than 10 MB` };
    const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
    const path = `${entityType}/${entityId}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from(bucket).upload(path, file, { contentType: file.type, upsert: false });
    if (error) return { paths, error: `Upload failed for ${file.name}: ${error.message}` };
    paths.push(path);
    if (bucket === "sensitive") continue; // sensitive files are referenced only from farmer_sensitive
    const { data: u } = await supabase.auth.getClaims();
    const { error: aErr } = await supabase.from("attachments").insert({
      entity_type: entityType, entity_id: entityId, bucket, path,
      kind: opts.kind ?? (file.type === "application/pdf" ? "document" : "photo"),
      caption: opts.caption ?? file.name, is_public: opts.isPublic ?? false, uploaded_by: u?.claims?.sub,
    });
    if (aErr) return { paths, error: aErr.message };
  }
  return { paths };
}
