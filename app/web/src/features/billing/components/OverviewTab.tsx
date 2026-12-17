import { Text } from "@fluentui/react-components";
import type { BillingSummary, BillingTab, InvoiceStatus } from "../domain/types";
import { formatMoney, formatBillingDate, formatPercent } from "../hooks/useBillingFormat";

const T = {
  text: "#1A1D23", textSec: "#3A3F4A", textMuted: "#6B6F78", textFaint: "#8A8E96",
  blue: "#1F4FC4", blueTint: "#EEF2FC", green: "#2D7A3E", greenTint: "#EAF5EC",
  red: "#B42335", redTint: "#FCEDEE", amber: "#D97A2B", amberTint: "#FDF5EC",
  teal: "#0E7C77", tealTint: "#E9F5F4", purple: "#6941C6", purpleTint: "#F2EEFB",
  border: "#E6E5E1", divider: "#EFEEEA",
  font: "'IBM Plex Sans', -apple-system, sans-serif",
} as const;

const card: React.CSSProperties = {
  padding: "22px 24px",
  borderRadius: "14px",
  backgroundColor: "#fff",
  border: `1px solid ${T.border}`,
  display: "flex",
  flexDirection: "column",
  gap: "14px",
};

const cardHeader: React.CSSProperties = { display: "flex", alignItems: "center", gap: "10px" };

function iconBox(bg: string): React.CSSProperties {
  return { width: 36, height: 36, borderRadius: 10, backgroundColor: bg, display: "grid", placeItems: "center", flexShrink: 0 };
}

const linkBtn: React.CSSProperties = {
  background: "none", border: "none", color: T.blue, fontSize: 13, fontWeight: 600,
  fontFamily: T.font, cursor: "pointer", padding: 0, textAlign: "left",
};

const INVOICE_STATUS: Record<string, { bg: string; color: string; label: string }> = {
  paid: { bg: T.greenTint, color: T.green, label: "Paid" },
  open: { bg: T.blueTint, color: T.blue, label: "Open" },
  past_due: { bg: T.redTint, color: T.red, label: "Past due" },
  void: { bg: "#F4F3F0", color: "#6B6F78", label: "Void" },
  uncollectible: { bg: T.amberTint, color: T.amber, label: "Uncollectible" },
  draft: { bg: "#F4F3F0", color: "#6B6F78", label: "Draft" },
};

function StatusPill({ status }: { status: InvoiceStatus }) {
  const s = INVOICE_STATUS[status] ?? INVOICE_STATUS.draft;
  return (
    <span style={{ padding: "2px 10px", borderRadius: 99, backgroundColor: s.bg, color: s.color, fontSize: 11, fontWeight: 600, fontFamily: T.font, whiteSpace: "nowrap" }}>
      {s.label}
    </span>
  );
}

function ProgressBar({ value, max, color }: { value: number; max: number; color: string }) {
  const pct = formatPercent(value, max);
  return (
    <div style={{ height: 6, borderRadius: 3, backgroundColor: T.divider, overflow: "hidden", width: "100%" }}>
      <div style={{ height: "100%", borderRadius: 3, backgroundColor: color, width: `${pct}%`, transition: "width 0.6s ease-out" }} />
    </div>
  );
}

function barColor(pct: number): string {
  if (pct >= 90) return T.red;
  if (pct >= 70) return T.amber;
  return T.green;
}

function CardBrandIcon({ brand }: { brand: string | null }) {
  const b = (brand ?? "").toLowerCase();
  if (b === "visa") {
    return (
      <svg width="32" height="20" viewBox="0 0 32 20" fill="none">
        <rect width="32" height="20" rx="3" fill="#1A1F71" />
        <text x="16" y="13" textAnchor="middle" fill="#fff" fontSize="8" fontWeight="700" fontFamily="sans-serif">VISA</text>
      </svg>
    );
  }
  if (b === "mastercard") {
    return (
      <svg width="32" height="20" viewBox="0 0 32 20" fill="none">
        <rect width="32" height="20" rx="3" fill="#252525" />
        <circle cx="13" cy="10" r="6" fill="#EB001B" />
        <circle cx="19" cy="10" r="6" fill="#F79E1B" />
      </svg>
    );
  }
  return (
    <svg width="32" height="20" viewBox="0 0 32 20" fill="none">
      <rect width="32" height="20" rx="3" fill="#E6E5E1" />
      <text x="16" y="13" textAnchor="middle" fill="#6B6F78" fontSize="7" fontFamily="sans-serif">CARD</text>
    </svg>
  );
}

export function OverviewTab({ summary, onTabChange }: { summary: BillingSummary; onTabChange: (tab: BillingTab) => void }) {
  const seatPct = formatPercent(summary.seats.used, summary.seats.purchased);
  const seatColor = barColor(seatPct);

  return (
    <div data-billing-overview style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, fontFamily: T.font }}>
      {/* --- Current plan --- */}
      <div style={card}>
        <div style={cardHeader}>
          <div style={iconBox(T.blueTint)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={T.blue} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="4" width="22" height="16" rx="2" /><line x1="1" y1="10" x2="23" y2="10" /></svg>
          </div>
          <div>
            <Text style={{ fontSize: 15, fontWeight: 600, color: T.text, fontFamily: T.font, display: "block" }}>Current Plan</Text>
            <Text style={{ fontSize: 12, color: T.textMuted, fontFamily: T.font }}>{summary.plan.name} &middot; {summary.plan.interval === "year" ? "Annual" : "Monthly"}</Text>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
          <Text style={{ fontSize: 28, fontWeight: 700, color: T.text, fontFamily: T.font, lineHeight: 1.1 }}>
            {formatMoney(summary.plan.interval === "year" ? summary.plan.pricePerSeat * 12 : summary.plan.pricePerSeat, summary.plan.currency)}
          </Text>
          <Text style={{ fontSize: 13, color: T.textMuted, fontFamily: T.font }}>/seat/{summary.plan.interval === "year" ? "yr" : "mo"}</Text>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Text style={{ fontSize: 13, color: T.textSec, fontFamily: T.font }}>{summary.seats.used} / {summary.seats.purchased} seats</Text>
          <ProgressBar value={summary.seats.used} max={summary.seats.purchased} color={seatColor} />
        </div>
        <Text style={{ fontSize: 12, color: T.textFaint, fontFamily: T.font }}>Renews {formatBillingDate(summary.currentPeriodEnd)}</Text>
        <div style={{ display: "flex", gap: 12 }}>
          <button style={linkBtn} data-testid="overview-change-plan" onClick={() => onTabChange("plan")}>Change plan</button>
          <button style={linkBtn} data-testid="overview-manage-seats" onClick={() => onTabChange("plan")}>Manage seats</button>
        </div>
      </div>

      {/* --- Next invoice estimate --- */}
      <div style={card}>
        <div style={cardHeader}>
          <div style={iconBox(T.greenTint)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={T.green} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /></svg>
          </div>
          <div>
            <Text style={{ fontSize: 15, fontWeight: 600, color: T.text, fontFamily: T.font, display: "block" }}>Next Invoice</Text>
            <Text style={{ fontSize: 12, color: T.textMuted, fontFamily: T.font }}>Estimate</Text>
          </div>
        </div>
        {summary.nextInvoiceEstimate ? (
          <>
            <Text style={{ fontSize: 28, fontWeight: 700, color: T.text, fontFamily: T.font, lineHeight: 1.1 }}>
              {formatMoney(summary.nextInvoiceEstimate.amountDue, summary.nextInvoiceEstimate.currency)}
            </Text>
            <Text style={{ fontSize: 12, color: T.textFaint, fontFamily: T.font }}>
              Due {formatBillingDate(summary.nextInvoiceEstimate.dueDate)}
            </Text>
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              {summary.nextInvoiceEstimate.lines.slice(0, 3).map((line, idx) => (
                <div key={idx} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontFamily: T.font }}>
                  <Text style={{ color: T.textMuted }}>{line.description}</Text>
                  <Text style={{ color: T.textSec, fontWeight: 500 }}>{formatMoney(line.amount, summary.nextInvoiceEstimate!.currency)}</Text>
                </div>
              ))}
            </div>
            <button style={linkBtn} data-testid="overview-view-breakdown" onClick={() => onTabChange("invoices")}>View breakdown</button>
          </>
        ) : (
          <Text style={{ fontSize: 13, color: T.textMuted, fontFamily: T.font }}>No upcoming invoice</Text>
        )}
      </div>

      {/* --- Current period usage --- */}
      <div style={card}>
        <div style={cardHeader}>
          <div style={iconBox(T.tealTint)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={T.teal} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12" /></svg>
          </div>
          <div>
            <Text style={{ fontSize: 15, fontWeight: 600, color: T.text, fontFamily: T.font, display: "block" }}>Usage</Text>
            <Text style={{ fontSize: 12, color: T.textMuted, fontFamily: T.font }}>Current period</Text>
          </div>
        </div>
        {summary.topUsageItems.length > 0 ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {summary.topUsageItems.map((item) => {
              const pct = formatPercent(item.usedQuantity, item.includedQuantity);
              return (
                <div key={item.meterCode} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontFamily: T.font }}>
                    <Text style={{ color: T.textSec, fontWeight: 500 }}>{item.name}</Text>
                    <Text style={{ color: T.textMuted }}>{item.usedQuantity.toLocaleString()} / {item.includedQuantity.toLocaleString()}</Text>
                  </div>
                  <ProgressBar value={item.usedQuantity} max={item.includedQuantity} color={barColor(pct)} />
                </div>
              );
            })}
          </div>
        ) : (
          <Text style={{ fontSize: 13, color: T.textMuted, fontFamily: T.font }}>No usage data yet</Text>
        )}
        <button style={linkBtn} data-testid="overview-view-usage" onClick={() => onTabChange("usage")}>View all usage</button>
      </div>

      {/* --- Default payment method --- */}
      <div style={card}>
        <div style={cardHeader}>
          <div style={iconBox(T.purpleTint)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={T.purple} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="4" width="22" height="16" rx="2" /><line x1="1" y1="10" x2="23" y2="10" /></svg>
          </div>
          <div>
            <Text style={{ fontSize: 15, fontWeight: 600, color: T.text, fontFamily: T.font, display: "block" }}>Payment Method</Text>
            <Text style={{ fontSize: 12, color: T.textMuted, fontFamily: T.font }}>Default</Text>
          </div>
        </div>
        {summary.defaultPaymentMethod ? (
          <>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <CardBrandIcon brand={summary.defaultPaymentMethod.brand} />
              <div>
                <Text style={{ fontSize: 15, fontWeight: 600, color: T.text, fontFamily: T.font, display: "block" }}>
                  {summary.defaultPaymentMethod.brand ?? "Card"} &bull;&bull;&bull;&bull; {summary.defaultPaymentMethod.last4}
                </Text>
                {summary.defaultPaymentMethod.expMonth != null && summary.defaultPaymentMethod.expYear != null && (
                  <Text style={{ fontSize: 12, color: summary.defaultPaymentMethod.isExpiringSoon ? T.amber : T.textMuted, fontWeight: summary.defaultPaymentMethod.isExpiringSoon ? 600 : 400, fontFamily: T.font }}>
                    Expires {String(summary.defaultPaymentMethod.expMonth).padStart(2, "0")}/{summary.defaultPaymentMethod.expYear}
                    {summary.defaultPaymentMethod.isExpiringSoon && " (expiring soon)"}
                  </Text>
                )}
              </div>
            </div>
            <span style={{ padding: "3px 10px", borderRadius: 99, backgroundColor: T.blueTint, color: T.blue, fontSize: 11, fontWeight: 600, fontFamily: T.font, alignSelf: "flex-start" }}>Default</span>
            <button style={linkBtn} data-testid="overview-change-pm" onClick={() => onTabChange("payment-methods")}>Change</button>
          </>
        ) : (
          <>
            <Text style={{ fontSize: 13, color: T.textMuted, fontFamily: T.font }}>No payment method on file</Text>
            <button style={linkBtn} data-testid="overview-add-pm" onClick={() => onTabChange("payment-methods")}>Add payment method</button>
          </>
        )}
      </div>

      {/* --- Account balance / credits --- */}
      <div style={card}>
        <div style={cardHeader}>
          <div style={iconBox(T.amberTint)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={T.amber} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="1" x2="12" y2="23" /><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></svg>
          </div>
          <div>
            <Text style={{ fontSize: 15, fontWeight: 600, color: T.text, fontFamily: T.font, display: "block" }}>Balance &amp; Credits</Text>
            <Text style={{ fontSize: 12, color: T.textMuted, fontFamily: T.font }}>Account</Text>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontFamily: T.font }}>
            <Text style={{ color: T.textMuted }}>Credit balance</Text>
            <Text style={{ color: T.text, fontWeight: 600 }}>{formatMoney(summary.accountBalance.creditBalance, summary.accountBalance.currency)}</Text>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontFamily: T.font }}>
            <Text style={{ color: T.textMuted }}>Prepaid funds</Text>
            <Text style={{ color: T.text, fontWeight: 600 }}>{formatMoney(summary.accountBalance.prepaidFunds, summary.accountBalance.currency)}</Text>
          </div>
          {summary.accountBalance.promoCode && (
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontFamily: T.font }}>
              <Text style={{ color: T.textMuted }}>Promo</Text>
              <span style={{ padding: "2px 8px", borderRadius: 99, backgroundColor: T.greenTint, color: T.green, fontSize: 11, fontWeight: 600, fontFamily: T.font }}>
                {summary.accountBalance.promoCode} &mdash; {summary.accountBalance.promoDiscount}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* --- Recent invoices --- */}
      <div style={card}>
        <div style={cardHeader}>
          <div style={iconBox("#F4F3F0")}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6B6F78" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /></svg>
          </div>
          <div>
            <Text style={{ fontSize: 15, fontWeight: 600, color: T.text, fontFamily: T.font, display: "block" }}>Recent Invoices</Text>
            <Text style={{ fontSize: 12, color: T.textMuted, fontFamily: T.font }}>Last 3</Text>
          </div>
        </div>
        {summary.recentInvoices.length > 0 ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {summary.recentInvoices.map((inv) => (
              <div key={inv.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 12, fontFamily: T.font, padding: "6px 0", borderBottom: `1px solid ${T.divider}` }}>
                <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                  <Text style={{ color: T.textSec, fontWeight: 500 }}>{inv.number}</Text>
                  <Text style={{ color: T.textFaint, fontSize: 11 }}>{formatBillingDate(inv.issueDate)}</Text>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Text style={{ color: T.text, fontWeight: 600 }}>{formatMoney(inv.amountPaid || inv.amountDue, inv.currency)}</Text>
                  <StatusPill status={inv.status} />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <Text style={{ fontSize: 13, color: T.textMuted, fontFamily: T.font }}>No invoices yet</Text>
        )}
        <button style={linkBtn} data-testid="overview-view-invoices" onClick={() => onTabChange("invoices")}>View all invoices</button>
      </div>

      {/* --- Billing contact --- */}
      <div style={{ ...card, gridColumn: "1 / -1" }}>
        <div style={cardHeader}>
          <div style={iconBox(T.blueTint)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={T.blue} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" /><polyline points="22,6 12,13 2,6" /></svg>
          </div>
          <div>
            <Text style={{ fontSize: 15, fontWeight: 600, color: T.text, fontFamily: T.font, display: "block" }}>Billing Contact</Text>
            <Text style={{ fontSize: 12, color: T.textMuted, fontFamily: T.font }}>Where invoices and receipts are sent</Text>
          </div>
        </div>
        <div style={{ display: "flex", gap: 32, flexWrap: "wrap", fontSize: 13, fontFamily: T.font }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <Text style={{ color: T.textMuted, fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.04em" }}>Email</Text>
            {summary.billingContact.emails.length > 0
              ? summary.billingContact.emails.map((e) => <Text key={e} style={{ color: T.textSec }}>{e}</Text>)
              : <Text style={{ color: T.textFaint }}>Not set</Text>}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <Text style={{ color: T.textMuted, fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.04em" }}>Company</Text>
            <Text style={{ color: T.textSec }}>{summary.billingContact.companyName ?? "Not set"}</Text>
          </div>
          {summary.billingContact.taxId && (
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <Text style={{ color: T.textMuted, fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.04em" }}>Tax ID</Text>
              <Text style={{ color: T.textSec }}>{summary.billingContact.taxId}</Text>
            </div>
          )}
        </div>
        <button style={linkBtn} data-testid="overview-edit-billing-details" onClick={() => onTabChange("billing-details")}>Edit billing details</button>
      </div>

      <style>{`
        @media (max-width: 1024px) {
          [data-billing-overview] { grid-template-columns: repeat(2, 1fr) !important; }
        }
        @media (max-width: 640px) {
          [data-billing-overview] { grid-template-columns: 1fr !important; }
          [data-billing-overview] > div:last-child { grid-column: 1 !important; }
        }
      `}</style>
    </div>
  );
}
