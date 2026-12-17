import type { BillingSummary } from "../domain/types";
import { formatMoney, formatBillingDate, daysUntil } from "../hooks/useBillingFormat";
import { useState } from "react";

const T = {
  font: "'IBM Plex Sans', -apple-system, sans-serif",
  red: "#B42335", redBg: "#FEF2F2", redBorder: "#FECACA",
  amber: "#92400E", amberBg: "#FFFBEB", amberBorder: "#FDE68A",
  blue: "#1E40AF", blueBg: "#EFF6FF", blueBorder: "#BFDBFE",
  slate: "#1F2937", slateBg: "#F3F4F6", slateBorder: "#D1D5DB",
} as const;

interface AlertConfig {
  priority: number;
  bg: string;
  border: string;
  color: string;
  icon: string;
  message: string;
  actionLabel?: string;
  actionTestId?: string;
  dismissible: boolean;
}

function getAlerts(summary: BillingSummary): AlertConfig[] {
  const alerts: AlertConfig[] = [];

  if (summary.lastPaymentFailed) {
    const f = summary.lastPaymentFailed;
    alerts.push({
      priority: 1,
      bg: T.redBg, border: T.redBorder, color: T.red,
      icon: "🔴",
      message: `Your last payment of ${formatMoney(f.amount, f.currency)} failed on ${formatBillingDate(f.failedAt)}. Update your payment method to avoid suspension on ${formatBillingDate(f.graceEndDate)}.`,
      actionLabel: "Update payment method",
      actionTestId: "alert-update-pm",
      dismissible: false,
    });
  }

  if (summary.cardExpiringWithin30Days && summary.defaultPaymentMethod?.isExpiringSoon) {
    alerts.push({
      priority: 2,
      bg: T.amberBg, border: T.amberBorder, color: T.amber,
      icon: "🟠",
      message: `Your ${summary.defaultPaymentMethod.brand ?? "card"} ending in ${summary.defaultPaymentMethod.last4} expires ${summary.defaultPaymentMethod.expMonth}/${summary.defaultPaymentMethod.expYear}. Update it to avoid payment failures.`,
      actionLabel: "Update card",
      actionTestId: "alert-update-card",
      dismissible: true,
    });
  }

  if (summary.status === "trialing" && summary.trialEnd) {
    const days = daysUntil(summary.trialEnd);
    if (days <= 14) {
      alerts.push({
        priority: 3,
        bg: T.amberBg, border: T.amberBorder, color: T.amber,
        icon: "🟠",
        message: `Your trial ends in ${days} day${days !== 1 ? "s" : ""}. Add a payment method to continue using AiQMate.`,
        actionLabel: "Add payment method",
        actionTestId: "alert-add-pm",
        dismissible: true,
      });
    }
  }

  const highUsageItems = summary.topUsageItems.filter((u) => u.includedQuantity > 0 && (u.usedQuantity / u.includedQuantity) >= 0.8);
  if (highUsageItems.length > 0) {
    const pct = Math.round((highUsageItems[0].usedQuantity / highUsageItems[0].includedQuantity) * 100);
    const over = pct >= 100;
    alerts.push({
      priority: 4,
      bg: over ? T.amberBg : T.amberBg, border: over ? T.amberBorder : T.amberBorder, color: T.amber,
      icon: "🟠",
      message: `${highUsageItems[0].name} usage is at ${pct}% of your included quota${over ? " and overages may apply" : ""}.`,
      actionLabel: "View usage",
      actionTestId: "alert-view-usage",
      dismissible: true,
    });
  }

  if (summary.scheduledChange) {
    alerts.push({
      priority: 5,
      bg: T.blueBg, border: T.blueBorder, color: T.blue,
      icon: "🔵",
      message: `${summary.scheduledChange.description} on ${formatBillingDate(summary.scheduledChange.effectiveDate)}.`,
      dismissible: true,
    });
  }

  if (summary.status === "canceled" && summary.cancelAt) {
    alerts.push({
      priority: 6,
      bg: T.slateBg, border: T.slateBorder, color: T.slate,
      icon: "⚫",
      message: `Your subscription has been canceled. Access ends ${formatBillingDate(summary.cancelAt)}.`,
      actionLabel: "Reactivate",
      actionTestId: "alert-reactivate",
      dismissible: false,
    });
  }

  alerts.sort((a, b) => a.priority - b.priority);
  return alerts;
}

interface Props {
  summary: BillingSummary;
  onAction?: (testId: string) => void;
}

export function BillingAlertBanner({ summary, onAction }: Props) {
  const [dismissed, setDismissed] = useState<Set<number>>(new Set());
  const alerts = getAlerts(summary);
  const visible = alerts.filter((_, i) => !dismissed.has(i));

  if (visible.length === 0) return null;
  const alert = visible[0];
  const idx = alerts.indexOf(alert);

  return (
    <div
      style={{
        display: "flex", alignItems: "center", gap: "12px",
        padding: "12px 16px", borderRadius: "10px",
        backgroundColor: alert.bg, border: `1px solid ${alert.border}`,
        fontFamily: "'IBM Plex Sans', -apple-system, sans-serif",
        fontSize: "13px", color: alert.color, lineHeight: 1.5,
      }}
      role="alert"
    >
      <span style={{ fontSize: "16px", flexShrink: 0 }}>{alert.icon}</span>
      <span style={{ flex: 1 }}>{alert.message}</span>
      {alert.actionLabel && (
        <button
          data-testid={alert.actionTestId}
          onClick={() => onAction?.(alert.actionTestId ?? "")}
          style={{
            padding: "5px 14px", borderRadius: "6px", fontSize: "12px", fontWeight: 600,
            border: `1px solid ${alert.border}`, backgroundColor: "transparent", color: alert.color,
            cursor: "pointer", whiteSpace: "nowrap", fontFamily: "inherit",
          }}
        >
          {alert.actionLabel}
        </button>
      )}
      {alert.dismissible && (
        <button
          onClick={() => setDismissed((s) => new Set(s).add(idx))}
          style={{
            width: 24, height: 24, display: "grid", placeItems: "center",
            border: "none", backgroundColor: "transparent", cursor: "pointer", color: alert.color,
            borderRadius: "4px", fontSize: "16px", lineHeight: 1, padding: 0,
          }}
          aria-label="Dismiss"
        >
          ×
        </button>
      )}
    </div>
  );
}
