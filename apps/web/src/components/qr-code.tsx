import { qrSvg } from "@/lib/qr";

export async function QrCode({ token, size = 140, className }: { token: string; size?: number; className?: string }) {
  const svg = await qrSvg(token, size);
  return <div className={className} style={{ width: size, height: size }} dangerouslySetInnerHTML={{ __html: svg }} />;
}
