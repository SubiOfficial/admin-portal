export const D = {
  bg: "#F5F6F8",
  cardBg: "#ffffff",
  cardBorder: "#E2E5EA",
  cardRadius: "12px",
  cardShadow: "0 1px 3px rgba(0,0,0,.03), 0 4px 12px -4px rgba(0,0,0,.06)",
  cardShadowHover: "0 4px 16px -4px rgba(0,0,0,.12), 0 8px 24px -8px rgba(0,0,0,.08)",
  primary: "#1F3A5F",
  primaryHover: "#16304F",
  text: "#111827",
  textSecondary: "#5A6270",
  textMuted: "#9CA3AF",
  success: "#1E7A46",
  successBg: "#ECFDF3",
  warning: "#B26A00",
  warningBg: "#FFF8EB",
  danger: "#B42318",
  dangerBg: "#FEF3F2",
  info: "#1F5FBF",
  infoBg: "#EFF6FF",
  slate: "#7C8DA6",
  slateBg: "#F1F3F6",
  headerBg: "#F8F9FB",
  hoverBg: "#F9FAFB",
  activeBg: "#EEF2F7",
  activeBar: "#1F3A5F",
  sidebarIcon: "#6B7280",
  sparkStroke: 1.75,
  sparkWidth: 72,
  sparkHeight: 24,
} as const;

export const MODULE_COLORS: Record<string, string> = {
  PROCEDURE: "#2F5BEA",
  ROUTINE: "#7C3AED",
  INSPECTION: "#0891B2",
  TASK: "#EA580C",
  GUIDE: "#2F5BEA",
  BDA: "#E11D48",
  AUDIT: "#16A34A",
  AREA_MAP: "#D97706",
  FLIX: "#7C3AED",
  CAPTURE: "#0891B2",
  approval: "#0D9488",
  default: "#1F3A5F",
};

export function moduleColor(key: string): string {
  return MODULE_COLORS[key.toUpperCase()] ?? MODULE_COLORS.default;
}

export type StatusType = "success" | "warning" | "danger" | "info" | "slate" | "muted";

export function statusStyle(type: StatusType): { bg: string; color: string } {
  switch (type) {
    case "success": return { bg: D.successBg, color: D.success };
    case "warning": return { bg: D.warningBg, color: D.warning };
    case "danger": return { bg: D.dangerBg, color: D.danger };
    case "info": return { bg: D.infoBg, color: D.info };
    case "slate": return { bg: D.slateBg, color: D.slate };
    case "muted": return { bg: "#F3F4F6", color: "#6B7280" };
  }
}

export function activityStatusType(status: string): StatusType {
  switch (status) {
    case "COMPLETE": return "success";
    case "ACTIVE": case "Active": case "PUBLISHED": case "Published": return "success";
    case "IN_PROGRESS": return "info";
    case "SUBMITTED_FOR_REVIEW": case "PENDING_APPROVAL": case "PendingApproval": return "warning";
    case "REDO_REQUIRED": return "danger";
    case "OVERDUE": return "danger";
    case "OPEN": return "slate";
    case "CANCELLED": case "ARCHIVED": case "Archived": return "muted";
    case "DRAFT": case "Draft": return "muted";
    default: return "muted";
  }
}

export function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days} d ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}
