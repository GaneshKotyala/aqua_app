import { Badge } from "@/components/ui/badge";
import { humanize } from "@/lib/utils";

type V = "default" | "success" | "warning" | "destructive" | "muted" | "outline";

const MAP: Record<string, V> = {
  approved: "success",
  paid: "success",
  active: "success",
  accepted: "success",
  completed: "success",
  pending: "warning",
  partially_paid: "warning",
  partially_accepted: "warning",
  correction_requested: "warning",
  in_progress: "default",
  harvesting: "default",
  planned: "muted",
  received: "muted",
  rejected: "destructive",
  cancelled: "destructive",
  suspended: "destructive",
  deactivated: "destructive",
  abandoned: "muted",
};

export function StatusBadge({ status, label }: { status: string | null | undefined; label?: string }) {
  if (!status) return <Badge variant="muted">—</Badge>;
  const text = label ?? (status === "approved" ? "Verified" : status === "correction_requested" ? "Correction requested" : humanize(status));
  return <Badge variant={MAP[status] ?? "outline"}>{text}</Badge>;
}
