import QRCode from "qrcode";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { traceUrl } from "@/lib/qr";

/** PNG download of a package QR code. Only for signed-in users who can see the package. */
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/qr/[token]">) {
  const { token } = await ctx.params;
  const supabase = await createClient();
  const { data: pkg } = await supabase.from("packages").select("id, code").eq("public_token", token).maybeSingle();
  if (!pkg) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await supabase.rpc("log_qr_event", { p_package_ids: [pkg.id], p_event: "downloaded" });
  const png = await QRCode.toBuffer(traceUrl(token), { type: "png", width: 600, margin: 2, errorCorrectionLevel: "M" });
  return new NextResponse(new Uint8Array(png), {
    headers: { "Content-Type": "image/png", "Content-Disposition": `attachment; filename="${pkg.code}-qr.png"`, "Cache-Control": "private, no-store" },
  });
}
