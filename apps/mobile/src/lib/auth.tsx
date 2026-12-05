import type { Session } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { supabase } from "./supabase";

export type Role = "super_admin" | "admin" | "field_officer" | "verifier" | "farmer" | "buyer" | "procurement_staff" | "plant_manager";
export type Profile = { id: string; code: string; full_name: string; email: string | null; phone: string | null; role: Role; status: string; organization_id: string | null; rejection_reason: string | null };

type Ctx = { session: Session | null; profile: Profile | null; loading: boolean; refresh: () => Promise<void>; signOut: () => Promise<void> };
const AuthContext = createContext<Ctx>({ session: null, profile: null, loading: true, refresh: async () => {}, signOut: async () => {} });

export const ROLE_LABELS: Record<Role, string> = {
  super_admin: "Super Admin", admin: "Admin", field_officer: "Field Officer", verifier: "Verification Officer",
  farmer: "Farmer", buyer: "Buyer / Exporter", procurement_staff: "Procurement Staff", plant_manager: "Plant Manager",
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async (s: Session | null) => {
    if (!s) { setProfile(null); return; }
    const { data } = await supabase.from("profiles").select("*").eq("id", s.user.id).maybeSingle();
    setProfile((data as Profile) ?? null);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      await loadProfile(data.session);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      loadProfile(s);
    });
    return () => sub.subscription.unsubscribe();
  }, [loadProfile]);

  const value: Ctx = {
    session, profile, loading,
    refresh: () => loadProfile(session),
    signOut: async () => { await supabase.auth.signOut(); setProfile(null); },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
export const isFieldEditor = (r?: Role) => r === "field_officer" || r === "admin" || r === "super_admin";
export const isVerifier = (r?: Role) => r === "verifier" || r === "admin" || r === "super_admin";
