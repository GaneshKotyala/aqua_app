import { zodResolver } from "@hookform/resolvers/zod";
import { router } from "expo-router";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { Button, Card, Choice, ErrorText, Input, Muted, Screen , Header } from "@/components/ui";
import { DISTRICTS } from "@/lib/format";
import { supabase } from "@/lib/supabase";

const schema = z.object({
  requested_role: z.enum(["farmer", "field_officer"]),
  full_name: z.string().trim().min(2, "Enter your full name"),
  phone: z.string().trim().regex(/^(\+91[ -]?)?[6-9]\d{4}[ -]?\d{5}$/, "Enter a valid mobile number"),
  district: z.string().min(2, "Select your district"),
  email: z.email("Enter a valid email"),
  password: z.string().min(10, "At least 10 characters").regex(/[A-Za-z]/, "Needs a letter").regex(/\d/, "Needs a number"),
});
type F = z.infer<typeof schema>;

export default function Register() {
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit, formState: { errors, isSubmitting } } = useForm<F>({
    resolver: zodResolver(schema),
    defaultValues: { requested_role: "farmer", full_name: "", phone: "", district: "West Godavari", email: "", password: "" },
  });
  const onSubmit = async (v: F) => {
    setError(null);
    const { error: e } = await supabase.auth.signUp({
      email: v.email, password: v.password,
      options: { data: { full_name: v.full_name, phone: v.phone, district: v.district, requested_role: v.requested_role } },
    });
    if (e) return setError(e.message);
    router.replace("/pending");
  };
  return (
    <Screen edges={["left", "right", "bottom"]} header={<Header back title="Create Account" subtitle="Join Aqua Origin as a farmer or field officer" />}>
      <Card>
        <Muted>Your account stays pending until an administrator approves it. Buyers, plants and exporters are onboarded by Aqua Origin.</Muted>
        <Controller control={control} name="requested_role" render={({ field }) => (
          <Choice label="I am a" value={field.value} onChange={field.onChange} options={[{ value: "farmer", label: "Farmer" }, { value: "field_officer", label: "Field Officer" }]} />
        )} />
        <Controller control={control} name="full_name" render={({ field }) => <Input icon="person-outline" label="Full name" required value={field.value} onChangeText={field.onChange} error={errors.full_name?.message} />} />
        <Controller control={control} name="phone" render={({ field }) => <Input icon="call-outline" label="Mobile number" required keyboardType="phone-pad" value={field.value} onChangeText={field.onChange} error={errors.phone?.message} />} />
        <Controller control={control} name="district" render={({ field }) => (
          <Choice label="District" value={field.value} onChange={field.onChange} options={DISTRICTS.map((d) => ({ value: d, label: d }))} />
        )} />
        <Controller control={control} name="email" render={({ field }) => <Input icon="mail-outline" label="Email" required autoCapitalize="none" keyboardType="email-address" value={field.value} onChangeText={field.onChange} error={errors.email?.message} />} />
        <Controller control={control} name="password" render={({ field }) => <Input icon="lock-closed-outline" label="Password" required secureTextEntry value={field.value} onChangeText={field.onChange} error={errors.password?.message} />} />
        <ErrorText>{error}</ErrorText>
        <Button title="Submit registration" onPress={() => handleSubmit(onSubmit)()} loading={isSubmitting} />
      </Card>
    </Screen>
  );
}
