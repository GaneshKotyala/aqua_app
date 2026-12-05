import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { Stack, router } from "expo-router";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { PhotoPicker } from "@/components/photo-picker";
import { Button, Card, Choice, ErrorText, Input, Muted, Screen } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { DISTRICTS } from "@/lib/format";
import type { Photo } from "@/lib/media";
import { uploadPhotos } from "@/lib/media";
import { errorMessage, supabase } from "@/lib/supabase";

const schema = z.object({
  full_name: z.string().trim().min(2, "Enter the farmer's full name"),
  mobile: z.string().trim().regex(/^[+0-9 ]{10,15}$/, "Enter a valid mobile number"),
  email: z.union([z.literal(""), z.email("Enter a valid email")]),
  address: z.string().trim(),
  village: z.string().trim().min(1, "Village is required"),
  mandal: z.string().trim().min(1, "Mandal is required"),
  district: z.string().min(1, "Select a district"),
  pincode: z.union([z.literal(""), z.string().regex(/^[1-9][0-9]{5}$/, "6-digit PIN code")]),
});
type F = z.infer<typeof schema>;

export default function NewFarmer() {
  const { profile } = useAuth();
  const qc = useQueryClient();
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const { control, handleSubmit, formState: { errors, isSubmitting } } = useForm<F>({
    resolver: zodResolver(schema),
    defaultValues: { full_name: "", mobile: "", email: "", address: "", village: "", mandal: "", district: "", pincode: "" },
  });

  const submit = handleSubmit(async (v) => {
    setErr(null);
    const { data, error } = await supabase.from("farmers").insert({
      ...v, email: v.email || null, pincode: v.pincode || null, address: v.address || null,
      assigned_field_officer_id: profile?.role === "field_officer" ? profile.id : null,
    }).select("id").single();
    if (error) { setErr(errorMessage(error)); return; }
    try { if (photos.length) await uploadPhotos("farmer", data.id, photos, "Farmer photo"); }
    catch (e) { setErr(`Farmer saved, but: ${(e as Error).message}`); }
    qc.invalidateQueries({ queryKey: ["farmers"] });
    router.replace(`/farmer/${data.id}`);
  });

  const text = (name: keyof F, label: string, extra: object = {}, required = false) => (
    <Controller control={control} name={name} render={({ field }) => (
      <Input label={label} required={required} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} error={errors[name]?.message} {...extra} />
    )} />
  );

  return (
    <Screen>
      <Stack.Screen options={{ title: "Register farmer" }} />
      <Muted>The farmer record starts as pending and must be verified before their produce can be sold through Aqua Origin. MPEDA and identity documents are added by authorised staff in the web app.</Muted>
      <Card>
        {text("full_name", "Full name", {}, true)}
        {text("mobile", "Mobile number", { keyboardType: "phone-pad" }, true)}
        {text("email", "Email (optional)", { keyboardType: "email-address", autoCapitalize: "none" })}
        {text("village", "Village", {}, true)}
        {text("mandal", "Mandal", {}, true)}
        <Controller control={control} name="district" render={({ field }) => (
          <Choice label="District *" value={field.value} onChange={field.onChange} options={DISTRICTS.map((d) => ({ value: d, label: d }))} />
        )} />
        {errors.district ? <ErrorText>{errors.district.message}</ErrorText> : null}
        {text("pincode", "PIN code", { keyboardType: "number-pad", maxLength: 6 })}
        {text("address", "Address", { multiline: true })}
        <PhotoPicker photos={photos} onChange={setPhotos} label="Farmer photo" />
      </Card>
      <ErrorText>{err}</ErrorText>
      <Button title="Save farmer" loading={isSubmitting} onPress={() => submit()} />
    </Screen>
  );
}
