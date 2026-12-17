import { Text, Spinner } from "@fluentui/react-components";
import type { BillingSummary, BillingStatus } from "../domain/types";
import { formatBillingDate, daysUntil } from "../hooks/useBillingFormat";

const T = {
  text: "#1A1D23", textMuted: "#6B6F78",
  blue: "#1F4FC4", blueTint: "#EEF2FC",
  green: "#2D7A3E", greenTint: "#EAF5EC",
  red: "#B42335", redTint: "#FCEDEE",
  amber: "#D97A2B", amberTint: "#FDF5EC",
  purple: "#6941C6", purpleTint: "#F2EEFB",
  slate: "#6B6F78", slateTint: "#F4F3F0",
  font: "'IBM Plex Sans', -apple-system, sans-serif",
} as const;

const STATUS_STYLE: Record<BillingStatus, { bg: string; color: string; label: string }> = {
  active: { bg: T.greenTint, color: T.green, label: "Active" },
  trialing: { bg: T.blueTint, color: T.blue, label: "Trialing" },
  past_due: { bg: T.redTint, color: T.red, label: "Past Due" },
  canceled: { bg: T.slateTint, color: T.slate, label: "Canceled" },
  paused: { bg: T.amberTint, color: T.amber, label: "Paused" },
  unpaid: { bg: T.redTint, color: T.red, label: "Unpaid" },
};

interface Props {
  summary: BillingSummary | undefined;
  loading: boolean;
  onUpdatePaymentMethod: () => void;
  onUpgrade: () => void;
  onReactivate: () => void;
}

export function BillingHeader({ summary, loading, onUpdatePaymentMethod, onUpgrade, onReactivate }: Props) {
  if (loading || !summary) {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: "16px", padding: "24px 0 8px", fontFamily: T.font }}>
        <div style={{ width: 200, height: 28, borderRadius: 6, backgroundColor: "#E8EBF0", animation: "pulse 1.5s ease-in-out infinite" }} />
        <div style={{ width: 80, height: 24, borderRadius: 99, backgroundColor: "#E8EBF0", animation: "pulse 1.5s ease-in-out infinite" }} />
      </div>
    );
  }

  const ss = STATUS_STYLE[summary.status] ?? STATUS_STYLE.active;

  let ctaLabel = "Upgrade Plan";
  let ctaAction = onUpgrade;
  let ctaStyle: React.CSSProperties = {
    padding: "8px 20px", borderRadius: "8px", fontSize: "13px", fontWeight: 600, fontFamily: T.font,
    border: "none", cursor: "pointer", color: "#fff", backgroundColor: T.blue,
    transition: "background-color 150ms",
  };

  if (summary.status === "past_due") {
    ctaLabel = "Update Payment Method";
    ctaAction = onUpdatePaymentMethod;
    ctaStyle = { ...ctaStyle, backgroundColor: T.red };
  } else if (summary.status === "canceled") {
    ctaLabel = "Reactivate";
    ctaAction = onReactivate;
    ctaStyle = { ...ctaStyle, backgroundColor: T.green };
  }

  return (
    <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "12px", padding: "0 0 4px", fontFamily: T.font }}>
      <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
        {summary.orgLogo && <img src={summary.orgLogo} alt="" style={{ width: 32, height: 32, borderRadius: 8 }} />}
        <Text style={{ fontSize: "22px", fontWeight: 700, color: T.text, fontFamily: T.font }}>{summary.orgName}</Text>
      </div>
      <span style={{
        padding: "3px 12px", borderRadius: "99px", fontSize: "12px", fontWeight: 600,
        backgroundColor: T.purpleTint, color: T.purple, fontFamily: T.font,
      }}>
        {summary.plan.name}
      </span>
      <span style={{
        padding: "3px 12px", borderRadius: "99px", fontSize: "12px", fontWeight: 600,
        backgroundColor: ss.bg, color: ss.color, fontFamily: T.font,
      }}>
        {ss.label}
      </span>
      <div style={{ marginLeft: "auto" }}>
        <button data-testid="billing-header-cta" onClick={ctaAction} style={ctaStyle}>
          {ctaLabel}
        </button>
      </div>
    </div>
  );
}
