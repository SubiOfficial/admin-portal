import { Text, Spinner, Button, Badge } from "@fluentui/react-components";
import { useState, useMemo } from "react";
import { useBillingEvents } from "../api/queries";
import { formatBillingDate } from "../hooks/useBillingFormat";
import type { BillingEventType } from "../domain/types";

const T = {
  text: "#1A1D23", textSec: "#3A3F4A", textMuted: "#6B6F78", textFaint: "#8A8E96",
  blue: "#1F4FC4", blueTint: "#EEF2FC", green: "#2D7A3E", greenTint: "#EAF5EC",
  red: "#B42335", redTint: "#FCEDEE", amber: "#D97A2B", amberTint: "#FDF5EC",
  teal: "#0E7C77", tealTint: "#E9F5F4", border: "#E6E5E1", divider: "#EFEEEA",
  font: "'IBM Plex Sans', -apple-system, sans-serif",
} as const;

const EVENT_META: Record<string, { icon: React.ReactNode; label: string }> = {
  payment_succeeded: {
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.green} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5"/></svg>,
    label: "Payment succeeded",
  },
  payment_failed: {
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.red} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>,
    label: "Payment failed",
  },
  plan_changed: {
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.blue} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>,
    label: "Plan changed",
  },
  seats_changed: {
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.teal} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>,
    label: "Seats changed",
  },
  payment_method_added: {
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.blue} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>,
    label: "Payment method added",
  },
  payment_method_removed: {
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.red} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/><line x1="4" y1="15" x2="10" y2="15"/></svg>,
    label: "Payment method removed",
  },
  billing_email_changed: {
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.blue} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>,
    label: "Billing email changed",
  },
  subscription_created: {
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.green} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>,
    label: "Subscription created",
  },
  subscription_canceled: {
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.red} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="5" y1="12" x2="19" y2="12"/></svg>,
    label: "Subscription canceled",
  },
  subscription_reactivated: {
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.green} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>,
    label: "Subscription reactivated",
  },
  coupon_applied: {
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.amber} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>,
    label: "Coupon applied",
  },
  refund_issued: {
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.amber} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>,
    label: "Refund issued",
  },
  invoice_finalized: {
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.blue} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>,
    label: "Invoice finalized",
  },
};

const ACTOR_BADGE: Record<string, { bg: string; color: string; label: string }> = {
  user: { bg: T.blueTint, color: T.blue, label: "User" },
  system: { bg: T.divider, color: T.textMuted, label: "System" },
  platform_admin: { bg: T.amberTint, color: T.amber, label: "Platform" },
};

const EVENT_TYPES: { value: string; label: string }[] = [
  { value: "", label: "All events" },
  { value: "payment_succeeded", label: "Payment succeeded" },
  { value: "payment_failed", label: "Payment failed" },
  { value: "plan_changed", label: "Plan changed" },
  { value: "seats_changed", label: "Seats changed" },
  { value: "payment_method_added", label: "Payment method added" },
  { value: "payment_method_removed", label: "Payment method removed" },
  { value: "billing_email_changed", label: "Billing email changed" },
  { value: "subscription_created", label: "Subscription created" },
  { value: "subscription_canceled", label: "Subscription canceled" },
  { value: "coupon_applied", label: "Coupon applied" },
  { value: "refund_issued", label: "Refund issued" },
];

export function BillingHistoryTab() {
  const [filterType, setFilterType] = useState<string>("");
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const events = useBillingEvents(filterType || undefined);

  function handleExport() {
    setToastMsg("Export started");
    setTimeout(() => setToastMsg(null), 2500);
  }

  if (events.isLoading) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} style={{ height: 56, borderRadius: 10, backgroundColor: T.divider, animation: "pulse 1.5s infinite" }} />
        ))}
      </div>
    );
  }

  if (events.isError) {
    return (
      <div style={{ padding: "22px 24px", borderRadius: 14, backgroundColor: T.redTint, border: `1px solid ${T.border}` }}>
        <Text style={{ color: T.red, fontFamily: T.font, fontWeight: 600, fontSize: 14 }}>Failed to load billing history</Text>
        <Button appearance="outline" size="small" onClick={() => void events.refetch()} style={{ marginLeft: 12 }} data-testid="history-retry">Retry</Button>
      </div>
    );
  }

  const items = events.data?.items ?? [];
  const isEmpty = items.length === 0;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, fontFamily: T.font }}>
      {/* Filters row */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          style={{ padding: "6px 12px", borderRadius: 8, border: `1px solid ${T.border}`, fontSize: 13, fontFamily: T.font, color: T.text, backgroundColor: "#fff" }}
          data-testid="history-filter-type"
        >
          {EVENT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
        <div style={{ flex: 1 }} />
        <Button appearance="outline" size="small" onClick={handleExport} data-testid="history-export-csv">Export CSV</Button>
      </div>

      {/* Empty state */}
      {isEmpty && (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "80px 20px", gap: 12 }}>
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke={T.textFaint} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          <Text style={{ fontSize: 16, fontWeight: 600, color: T.text, fontFamily: T.font }}>No billing events yet</Text>
          <Text style={{ fontSize: 13, color: T.textMuted, fontFamily: T.font }}>Events will appear here as your billing changes.</Text>
        </div>
      )}

      {/* Timeline */}
      {!isEmpty && (
        <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
          {items.map((event, idx) => {
            const meta = EVENT_META[event.type] ?? { icon: <span style={{ width: 16, height: 16, display: "block", borderRadius: "50%", backgroundColor: T.divider }} />, label: event.type };
            const actor = ACTOR_BADGE[event.actorType] ?? ACTOR_BADGE.system;
            const isLast = idx === items.length - 1;

            return (
              <div key={event.id} style={{ display: "flex", gap: 14, minHeight: 56 }}>
                {/* Timeline line + icon */}
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 32, flexShrink: 0 }}>
                  <div style={{ width: 32, height: 32, borderRadius: "50%", backgroundColor: "#F5F6F8", display: "grid", placeItems: "center", flexShrink: 0, border: `1px solid ${T.divider}` }}>
                    {meta.icon}
                  </div>
                  {!isLast && <div style={{ width: 1, flex: 1, backgroundColor: T.divider, marginTop: 4, marginBottom: 4, minHeight: 16 }} />}
                </div>

                {/* Content */}
                <div style={{ flex: 1, paddingBottom: isLast ? 0 : 16 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <Text style={{ fontSize: 13, fontWeight: 600, color: T.text, fontFamily: T.font }}>{event.description}</Text>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4 }}>
                    <span style={{
                      display: "inline-flex", padding: "1px 8px", borderRadius: 99, fontSize: 10, fontWeight: 600,
                      backgroundColor: actor.bg, color: actor.color, fontFamily: T.font,
                    }}>
                      {actor.label}
                    </span>
                    <Text style={{ fontSize: 12, color: T.textMuted, fontFamily: T.font }}>{event.actorName}</Text>
                    <Text style={{ fontSize: 12, color: T.textFaint, fontFamily: T.font }}>{formatBillingDate(event.createdAt)}</Text>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Toast */}
      {toastMsg && (
        <div style={{
          position: "fixed", bottom: 24, right: 24, padding: "10px 20px", borderRadius: 10,
          backgroundColor: T.text, color: "#fff", fontSize: 13, fontFamily: T.font, zIndex: 100,
        }}>
          {toastMsg}
        </div>
      )}
    </div>
  );
}
