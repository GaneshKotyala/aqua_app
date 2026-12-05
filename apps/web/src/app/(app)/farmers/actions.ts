"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { parseForm, uploadAttachments } from "@/lib/actions/helpers";
import type { ActionState } from "@/lib/actions/state";
import { createClient } from "@/lib/supabase/server";
import { farmSchema, farmerSchema, pondSchema } from "@/lib/validation";
import { dbErrorMessage } from "@/lib/utils";

const EDITORS = ["field_officer", "admin", "super_admin"] as const;

export async function createFarmer(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser([...EDITORS]);
  const parsed = parseForm(farmerSchema, fd);
  if (!parsed.success) return parsed.error;
  const { mpeda_enrolment_no, id_document_type, ...farmer } = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.from("farmers").insert(farmer).select("id").single();
  if (error) return { error: dbErrorMessage(error) };
  if (mpeda_enrolment_no || id_document_type || fd.getAll("id_document").some((f) => f instanceof File && f.size > 0)) {
    const up = await uploadAttachments(supabase, fd, "id_document", "farmer", data.id, { bucket: "sensitive", kind: "document", caption: "Identity document" });
    if (up.error) return { error: up.error };
    const { error: sErr } = await supabase.from("farmer_sensitive").insert({
      farmer_id: data.id, mpeda_enrolment_no, id_document_type, id_document_path: up.paths[0] ?? null,
    });
    if (sErr) return { error: `Farmer saved, but sensitive details failed: ${dbErrorMessage(sErr)}` };
  }
  const photo = await uploadAttachments(supabase, fd, "photo", "farmer", data.id, { caption: "Profile photo" });
  if (photo.paths[0]) await supabase.from("farmers").update({ photo_path: photo.paths[0] }).eq("id", data.id);
  revalidatePath("/farmers");
  redirect(`/farmers/${data.id}`);
}

export async function updateFarmer(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser([...EDITORS]);
  const id = String(fd.get("id") ?? "");
  const parsed = parseForm(farmerSchema, fd);
  if (!parsed.success) return parsed.error;
  const { mpeda_enrolment_no: _m, id_document_type: _t, ...farmer } = parsed.data;
  void _m; void _t;
  const supabase = await createClient();
  const { error, count } = await supabase.from("farmers").update(farmer, { count: "exact" }).eq("id", id);
  if (error) return { error: dbErrorMessage(error) };
  if (!count) return { error: "You cannot edit this farmer." };
  revalidatePath(`/farmers/${id}`);
  return { ok: true, message: "Farmer details saved." };
}

export async function updateSensitive(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser(["super_admin", "admin"]);
  const farmer_id = String(fd.get("farmer_id") ?? "");
  const supabase = await createClient();
  const row = {
    farmer_id,
    mpeda_enrolment_no: String(fd.get("mpeda_enrolment_no") ?? "").trim() || null,
    id_document_type: String(fd.get("id_document_type") ?? "").trim() || null,
    notes: String(fd.get("notes") ?? "").trim() || null,
  };
  const { error } = await supabase.from("farmer_sensitive").upsert(row);
  if (error) return { error: dbErrorMessage(error) };
  revalidatePath(`/farmers/${farmer_id}`);
  return { ok: true, message: "Sensitive details saved." };
}

export async function createFarm(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser([...EDITORS]);
  const parsed = parseForm(farmSchema, fd);
  if (!parsed.success) return parsed.error;
  const supabase = await createClient();
  const { data, error } = await supabase.from("farms").insert(parsed.data).select("id").single();
  if (error) return { error: dbErrorMessage(error) };
  const up = await uploadAttachments(supabase, fd, "photos", "farm", data.id, { caption: "Farm photo" });
  if (up.error) return { error: up.error };
  revalidatePath(`/farmers/${parsed.data.farmer_id}`);
  return { ok: true, message: "Farm added. It is pending verification." };
}

export async function createPond(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser([...EDITORS]);
  const parsed = parseForm(pondSchema, fd);
  if (!parsed.success) return parsed.error;
  const { lessor_name, lease_start, lease_end, ...pond } = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.from("ponds").insert({ ...pond, farmer_id: "00000000-0000-0000-0000-000000000000" })
    .select("id, farmer_id").single();
  if (error) return { error: dbErrorMessage(error) };
  if (pond.ownership_type === "leased") {
    await supabase.from("pond_tenures").update({ lessor_name, lease_start, lease_end }).eq("pond_id", data.id).is("effective_to", null);
  }
  const up = await uploadAttachments(supabase, fd, "photos", "pond", data.id, { caption: "Pond photo" });
  if (up.error) return { error: up.error };
  revalidatePath(`/farmers/${data.farmer_id}`);
  revalidatePath("/ponds");
  return { ok: true, message: "Pond registered. It is pending verification." };
}

export async function changeTenure(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser([...EDITORS]);
  const pondId = String(fd.get("pond_id") ?? "");
  const type = String(fd.get("ownership_type") ?? "");
  const supabase = await createClient();
  const s = (k: string) => String(fd.get(k) ?? "").trim() || null;
  const { error } = await supabase.rpc("change_pond_tenure", {
    p_pond_id: pondId, p_ownership_type: type, p_lessor_name: s("lessor_name"),
    p_lease_start: s("lease_start"), p_lease_end: s("lease_end"), p_effective_from: s("effective_from") ?? new Date().toISOString().slice(0, 10),
  });
  if (error) return { error: dbErrorMessage(error) };
  revalidatePath(`/ponds/${pondId}`);
  return { ok: true, message: "Ownership updated. History kept; the pond returns to pending verification." };
}
