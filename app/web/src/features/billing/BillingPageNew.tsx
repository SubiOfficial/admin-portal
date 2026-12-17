import { Spinner, Text } from "@fluentui/react-components";
import { useCallback, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { RequireRoles } from "@/components/RequireRoles";
import { useSession } from "@/lib/auth/session";
import { isPlatformRole } from "@/lib/auth/roles";
import type { BillingTab } from "./domain/types";
import { useBillingSummary } from "./api/queries";
import { BillingHeader } from "./components/BillingHeader";
import { BillingAlertBanner } from "./components/BillingAlertBanner";
import { BillingTabs } from "./components/BillingTabs";
import { OverviewTab } from "./components/OverviewTab";
import { PlanTab } from "./components/PlanTab";
import { UsageTab } from "./components/UsageTab";
import { InvoicesTab } from "./components/InvoicesTab";
import { PaymentMethodsTab } from "./components/PaymentMethodsTab";
import { BillingDetailsTab } from "./components/BillingDetailsTab";
import { BillingHistoryTab } from "./components/BillingHistoryTab";
import { ScenarioSwitcher } from "./components/ScenarioSwitcher";
import { billingFeatures } from "./config/billing.features";
import { onScenarioChange, setMockOrgName } from "./adapters/MockBillingAdapter";
import { billingApiConfig } from "./config/billing.api.config";
import { useOrgMetadata } from "@/lib/api/metadata";
import { useConfig } from "@/lib/api/config";

const T = {
  text: "#1A1D23", textMuted: "#6B6F78",
  font: "'IBM Plex Sans', -apple-system, sans-serif",
} as const;

function getTabFromSearch(): BillingTab {
  if (typeof window === "undefined") return "overview";
  const params = new URLSearchParams(window.location.search);
  const tab = params.get("tab");
  const valid: BillingTab[] = ["overview", "plan", "usage", "invoices", "payment-methods", "billing-details", "history"];
  return valid.includes(tab as BillingTab) ? (tab as BillingTab) : "overview";
}

export function BillingPageNew() {
  const session = useSession();
  const isSuperAdmin = isPlatformRole(session.roles);
  const queryClient = useQueryClient();
  const config = useConfig();
  const metadata = useOrgMetadata(session.user.id, session.roles);
  const orgName = (metadata.data as Record<string, unknown> | undefined)?.orgName as string || config.branding.customerName || "AiQMate";

  // Pass the real org name to the mock adapter so it shows the actual tenant name
  if (billingApiConfig.provider === "mock") {
    setMockOrgName(orgName);
  }

  const [activeTab, setActiveTab] = useState<BillingTab>(getTabFromSearch);
  const summary = useBillingSummary();

  const handleTabChange = useCallback((tab: BillingTab) => {
    setActiveTab(tab);
    const url = new URL(window.location.href);
    if (tab === "overview") {
      url.searchParams.delete("tab");
    } else {
      url.searchParams.set("tab", tab);
    }
    window.history.replaceState(null, "", url.toString());
  }, []);

  useEffect(() => {
    if (billingApiConfig.provider === "mock") {
      return onScenarioChange(() => {
        void queryClient.invalidateQueries({ queryKey: ["billing"] });
      });
    }
  }, [queryClient]);

  const handleAlertAction = useCallback((testId: string) => {
    if (testId === "alert-update-pm" || testId === "alert-update-card" || testId === "alert-add-pm") {
      handleTabChange("payment-methods");
    } else if (testId === "alert-view-usage") {
      handleTabChange("usage");
    } else if (testId === "alert-reactivate") {
      handleTabChange("plan");
    }
  }, [handleTabChange]);

  return (
    <RequireRoles roles={["ORG_ADMIN"]}>
      <div style={{ display: "flex", flexDirection: "column", gap: "16px", fontFamily: T.font }}>
        {/* Title */}
        <div>
          <Text style={{ fontSize: "24px", fontWeight: 700, color: T.text, fontFamily: T.font, display: "block" }}>
            Billing & Payments
          </Text>
          <Text style={{ fontSize: "13px", color: T.textMuted, fontFamily: T.font }}>
            Manage your subscription, payment methods and billing details
          </Text>
        </div>

        {/* Super Admin banner */}
        {isSuperAdmin && (
          <div style={{
            padding: "10px 16px", borderRadius: "8px", fontSize: "13px", fontWeight: 500,
            backgroundColor: "#FFF7ED", border: "1px solid #FDBA74", color: "#9A3412", fontFamily: T.font,
          }}>
            Viewing as platform admin. Actions are logged.
          </div>
        )}

        {/* Header */}
        <BillingHeader
          summary={summary.data}
          loading={summary.isLoading}
          onUpdatePaymentMethod={() => handleTabChange("payment-methods")}
          onUpgrade={() => handleTabChange("plan")}
          onReactivate={() => handleTabChange("plan")}
        />

        {/* Alert banner */}
        {summary.data && (
          <BillingAlertBanner summary={summary.data} onAction={handleAlertAction} />
        )}

        {/* Tabs */}
        <BillingTabs active={activeTab} onChange={handleTabChange} />

        {/* Tab content */}
        <div style={{ minHeight: 400 }}>
          {summary.isLoading ? (
            <div style={{ display: "flex", justifyContent: "center", padding: "80px 0" }}>
              <Spinner size="large" label="Loading billing..." />
            </div>
          ) : summary.error ? (
            <div style={{
              padding: "24px", borderRadius: "14px", backgroundColor: "#FEF2F2", border: "1px solid #FECACA",
              textAlign: "center", fontFamily: T.font,
            }}>
              <Text style={{ fontSize: "15px", fontWeight: 600, color: "#B42335", display: "block", marginBottom: 8 }}>
                Failed to load billing data
              </Text>
              <Text style={{ fontSize: "13px", color: "#6B6F78", display: "block", marginBottom: 12 }}>
                {(summary.error as Error).message}
              </Text>
              <button
                data-testid="billing-retry"
                onClick={() => void summary.refetch()}
                style={{
                  padding: "8px 20px", borderRadius: "8px", fontSize: "13px", fontWeight: 600,
                  border: "1px solid #FECACA", backgroundColor: "#fff", color: "#B42335",
                  cursor: "pointer", fontFamily: T.font,
                }}
              >
                Retry
              </button>
            </div>
          ) : summary.data ? (
            <TabContent tab={activeTab} summary={summary.data} onTabChange={handleTabChange} />
          ) : null}
        </div>

        {/* Scenario Switcher (dev only) */}
        {billingFeatures.scenarioSwitcher && billingApiConfig.provider === "mock" && (
          <ScenarioSwitcher />
        )}
      </div>
    </RequireRoles>
  );
}

function TabContent({ tab, summary, onTabChange }: { tab: BillingTab; summary: import("./domain/types").BillingSummary; onTabChange: (t: BillingTab) => void }) {
  switch (tab) {
    case "overview":
      return <OverviewTab summary={summary} onTabChange={onTabChange} />;
    case "plan":
      return <PlanTab summary={summary} />;
    case "usage":
      return <UsageTab />;
    case "invoices":
      return <InvoicesTab />;
    case "payment-methods":
      return <PaymentMethodsTab />;
    case "billing-details":
      return <BillingDetailsTab />;
    case "history":
      return <BillingHistoryTab />;
    default:
      return <OverviewTab summary={summary} onTabChange={onTabChange} />;
  }
}
