// Supabase Edge Function: transactional email notifications (account approval / rejection).
// Requires secrets: RESEND_API_KEY, NOTIFY_FROM (e.g. "Aqua Origin <no-reply@yourdomain.in>").
// Only callable by signed-in Super Admin / Admin users (checked against their JWT).
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const auth = req.headers.get("Authorization") ?? "";
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: auth } },
  });
  const { data: role } = await supabase.rpc("auth_role");
  if (role !== "super_admin" && role !== "admin") {
    return new Response(JSON.stringify({ error: "forbidden" }), { status: 403, headers: { ...cors, "Content-Type": "application/json" } });
  }

  const body = await req.json().catch(() => ({}));
  if (body.type !== "account_status" || typeof body.email !== "string") {
    return new Response(JSON.stringify({ error: "bad request" }), { status: 400, headers: cors });
  }
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) return new Response(JSON.stringify({ skipped: "RESEND_API_KEY not set" }), { headers: cors });

  const status = String(body.status);
  const subject = status === "approved" ? "Your Aqua Origin account is approved" : `Your Aqua Origin account was ${status}`;
  const html = `<p>Hello ${esc(String(body.name ?? ""))},</p>
    <p>Your Aqua Origin account is now <b>${esc(status)}</b>.</p>
    ${body.reason ? `<p>Reason: ${esc(String(body.reason))}</p>` : ""}
    ${status === "approved" ? "<p>You can now sign in.</p>" : ""}
    <p>— Aqua Origin</p>`;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: Deno.env.get("NOTIFY_FROM") ?? "Aqua Origin <onboarding@resend.dev>", to: [body.email], subject, html }),
  });
  return new Response(JSON.stringify({ sent: res.ok }), { status: res.ok ? 200 : 502, headers: { ...cors, "Content-Type": "application/json" } });
});
