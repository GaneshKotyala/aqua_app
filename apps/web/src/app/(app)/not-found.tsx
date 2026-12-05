import Link from "next/link";
import { EmptyState } from "@/components/page";

export default function NotFound() {
  return <EmptyState title="Record not found">It may not exist, or you may not have access to it. <Link href="/dashboard" className="text-primary hover:underline">Back to dashboard</Link></EmptyState>;
}
