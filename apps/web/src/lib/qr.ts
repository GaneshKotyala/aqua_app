import "server-only";
import QRCode from "qrcode";
import { SITE_URL } from "./supabase/env";

export const traceUrl = (token: string) => `${SITE_URL}/traceability/${encodeURIComponent(token)}`;

export async function qrSvg(token: string, size = 160) {
  return QRCode.toString(traceUrl(token), { type: "svg", margin: 1, width: size, errorCorrectionLevel: "M", color: { dark: "#0b1f33", light: "#ffffff" } });
}
