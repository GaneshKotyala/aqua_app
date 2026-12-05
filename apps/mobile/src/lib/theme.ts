/** Aqua Origin design tokens — deep-ocean navy, clear water blues, fresh greens. */
export const C = {
  navy: "#0A2E5C",
  primaryDark: "#0B3A6E",
  primary: "#1565C0",
  ocean: "#1E88E5",
  aqua: "#29B6F6",
  primarySoft: "#E8F1FC",
  sky: "#F1F7FE",
  bg: "#F4F8FC",
  card: "#FFFFFF",
  text: "#0F2747",
  muted: "#6B7A90",
  border: "#E2EBF5",
  success: "#1FA35B",
  successSoft: "#E3F6EA",
  warning: "#E08A00",
  warningSoft: "#FFF3DC",
  danger: "#D64545",
  dangerSoft: "#FCE8E8",
  orange: "#F5822A",
  orangeSoft: "#FFF0E3",
  purple: "#7C5CE0",
  purpleSoft: "#F0EBFF",
};

export const GRAD = {
  header: ["#0B3A6E", "#1565C0", "#1E88E5"] as const,
  ocean: ["#0A4D8C", "#1478C8", "#3DA9EA"] as const,
  deep: ["#7FD0F5", "#2A8BD6", "#0B4C8F", "#082F5E"] as const,
  button: ["#0B3A6E", "#14549B"] as const,
};

export const S = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
export const R = { sm: 8, md: 12, lg: 18, xl: 24 };

export const SHADOW = { boxShadow: "0px 6px 18px rgba(15, 39, 71, 0.08)" } as const;
export const SHADOW_LG = { boxShadow: "0px 10px 28px rgba(11, 58, 110, 0.22)" } as const;

export const statusTone = (s?: string | null) => {
  switch (s) {
    case "approved": case "paid": case "active": case "completed": case "accepted":
      return { fg: C.success, bg: C.successSoft, label: s === "approved" ? "Verified" : s };
    case "pending": case "partially_paid": case "correction_requested": case "harvesting": case "planned":
      return { fg: C.warning, bg: C.warningSoft, label: s === "correction_requested" ? "Correction requested" : s.replace(/_/g, " ") };
    case "rejected": case "cancelled": case "deactivated": case "suspended": case "abandoned":
      return { fg: C.danger, bg: C.dangerSoft, label: s };
    default:
      return { fg: C.muted, bg: "#EEF2F7", label: (s ?? "—").replace(/_/g, " ") };
  }
};
