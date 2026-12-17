import { Text } from "@fluentui/react-components";
import type { BillingTab } from "../domain/types";

const T = {
  text: "#1A1D23", textMuted: "#6B6F78", blue: "#1F4FC4", blueTint: "#EEF2FC",
  border: "#E6E5E1", font: "'IBM Plex Sans', -apple-system, sans-serif",
} as const;

const TABS: { key: BillingTab; label: string }[] = [
  { key: "overview", label: "Overview" },
  { key: "plan", label: "Plan" },
  { key: "usage", label: "Usage" },
  { key: "invoices", label: "Invoices" },
  { key: "payment-methods", label: "Payment Methods" },
  { key: "billing-details", label: "Billing Details" },
  { key: "history", label: "History" },
];

interface Props {
  active: BillingTab;
  onChange: (tab: BillingTab) => void;
}

export function BillingTabs({ active, onChange }: Props) {
  return (
    <>
      {/* Desktop: horizontal tabs */}
      <div
        role="tablist"
        aria-label="Billing sections"
        style={{
          display: "flex", gap: "0", borderBottom: `1px solid ${T.border}`,
          fontFamily: T.font, overflowX: "auto", WebkitOverflowScrolling: "touch",
        }}
      >
        {TABS.map((tab) => {
          const isActive = tab.key === active;
          return (
            <button
              key={tab.key}
              role="tab"
              aria-selected={isActive}
              data-testid={`billing-tab-${tab.key}`}
              onClick={() => onChange(tab.key)}
              style={{
                padding: "10px 18px",
                fontSize: "13px",
                fontWeight: isActive ? 600 : 400,
                color: isActive ? T.blue : T.textMuted,
                backgroundColor: "transparent",
                border: "none",
                borderBottom: isActive ? `2px solid ${T.blue}` : "2px solid transparent",
                cursor: "pointer",
                fontFamily: T.font,
                whiteSpace: "nowrap",
                transition: "color 150ms, border-color 150ms",
                marginBottom: "-1px",
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
    </>
  );
}
