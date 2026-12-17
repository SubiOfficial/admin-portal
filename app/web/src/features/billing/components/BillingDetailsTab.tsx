import { Text, Spinner, Button, Badge } from "@fluentui/react-components";
import { useState, useEffect, useCallback } from "react";
import { useBillingDetails, useUpdateBillingDetails } from "../api/queries";
import type { BillingDetails } from "../domain/types";

const T = {
  text: "#1A1D23", textSec: "#3A3F4A", textMuted: "#6B6F78", textFaint: "#8A8E96",
  blue: "#1F4FC4", blueTint: "#EEF2FC", green: "#2D7A3E", greenTint: "#EAF5EC",
  red: "#B42335", redTint: "#FCEDEE", amber: "#D97A2B", amberTint: "#FDF5EC",
  border: "#E6E5E1", divider: "#EFEEEA",
  font: "'IBM Plex Sans', -apple-system, sans-serif",
} as const;

const COUNTRIES = [
  { code: "US", name: "United States" }, { code: "GB", name: "United Kingdom" },
  { code: "CA", name: "Canada" }, { code: "AU", name: "Australia" },
  { code: "DE", name: "Germany" }, { code: "FR", name: "France" },
  { code: "IN", name: "India" }, { code: "JP", name: "Japan" },
  { code: "SG", name: "Singapore" }, { code: "BR", name: "Brazil" },
];

const TAX_ID_TYPES = [
  { code: "EIN", label: "EIN (US)" }, { code: "VAT", label: "VAT (EU)" },
  { code: "GSTIN", label: "GSTIN (India)" }, { code: "ABN", label: "ABN (Australia)" },
];

const inputStyle: React.CSSProperties = {
  width: "100%", padding: "9px 14px", borderRadius: 8, border: `1px solid ${T.border}`,
  fontSize: 14, fontFamily: T.font, color: T.text, backgroundColor: "#fff",
  outline: "none", boxSizing: "border-box", transition: "border-color 0.15s",
};

const labelStyle: React.CSSProperties = { fontSize: 13, fontWeight: 600, color: T.textSec, fontFamily: T.font, marginBottom: 4, display: "block" };

function FieldGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <label style={labelStyle}>{label}</label>
      {children}
    </div>
  );
}

function EmailChips({ emails, onChange }: { emails: string[]; onChange: (v: string[]) => void }) {
  const [input, setInput] = useState("");

  function addEmail() {
    const trimmed = input.trim();
    if (trimmed && trimmed.includes("@") && !emails.includes(trimmed)) {
      onChange([...emails, trimmed]);
      setInput("");
    }
  }

  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, padding: "6px 10px", borderRadius: 8, border: `1px solid ${T.border}`, backgroundColor: "#fff", minHeight: 40, alignItems: "center" }}>
      {emails.map((email) => (
        <span key={email} style={{
          display: "inline-flex", alignItems: "center", gap: 4, padding: "3px 10px 3px 12px",
          borderRadius: 99, backgroundColor: T.blueTint, color: T.blue, fontSize: 12, fontFamily: T.font, fontWeight: 500,
        }}>
          {email}
          <button
            onClick={() => onChange(emails.filter((e) => e !== email))}
            style={{ background: "none", border: "none", cursor: "pointer", color: T.blue, padding: 0, fontSize: 14, lineHeight: 1, fontWeight: 700 }}
            aria-label={`Remove ${email}`}
            data-testid={`billing-remove-email-${email}`}
          >&times;</button>
        </span>
      ))}
      <input
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addEmail(); } }}
        onBlur={addEmail}
        placeholder={emails.length === 0 ? "billing@company.com" : "Add email..."}
        style={{ ...inputStyle, border: "none", padding: "4px 6px", flex: 1, minWidth: 150 }}
      />
    </div>
  );
}

function SkeletonForm() {
  const bar = (w: string, h = 38) => (
    <div style={{ width: w, height: h, borderRadius: 8, backgroundColor: T.divider, animation: "pulse 1.5s infinite" }} />
  );
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {bar("100%", 16)}
      {bar("100%")}
      {bar("100%")}
      {bar("60%")}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>{bar("100%")}{bar("100%")}</div>
      {bar("100%")}
    </div>
  );
}

export function BillingDetailsTab() {
  const details = useBillingDetails();
  const updateMutation = useUpdateBillingDetails();
  const [form, setForm] = useState<BillingDetails | null>(null);
  const [dirty, setDirty] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    if (details.data && !form) setForm(structuredClone(details.data));
  }, [details.data, form]);

  const checkDirty = useCallback((updated: BillingDetails) => {
    if (!details.data) return false;
    return JSON.stringify(updated) !== JSON.stringify(details.data);
  }, [details.data]);

  function update(partial: Partial<BillingDetails>) {
    if (!form) return;
    const next = { ...form, ...partial };
    setForm(next);
    setDirty(checkDirty(next));
  }

  function updateAddress(partial: Partial<BillingDetails["address"]>) {
    if (!form) return;
    const next = { ...form, address: { ...form.address, ...partial } };
    setForm(next);
    setDirty(checkDirty(next));
  }

  async function handleSave() {
    if (!form) return;
    try {
      await updateMutation.mutateAsync(form);
      setDirty(false);
      setToastMsg("Billing details saved");
      setTimeout(() => setToastMsg(null), 2500);
    } catch {
      setToastMsg("Failed to save");
      setTimeout(() => setToastMsg(null), 3000);
    }
  }

  if (details.isLoading) return <SkeletonForm />;

  if (details.isError) {
    return (
      <div style={{ padding: "22px 24px", borderRadius: 14, backgroundColor: T.redTint, border: `1px solid ${T.border}` }}>
        <Text style={{ color: T.red, fontFamily: T.font, fontWeight: 600, fontSize: 14 }}>Failed to load billing details</Text>
        <Button appearance="outline" size="small" onClick={() => void details.refetch()} style={{ marginLeft: 12 }} data-testid="details-retry">Retry</Button>
      </div>
    );
  }

  if (!form) return null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20, fontFamily: T.font, maxWidth: 720 }}>
      {/* Unsaved changes banner */}
      {dirty && (
        <div style={{
          padding: "10px 18px", borderRadius: 10, backgroundColor: T.amberTint,
          border: `1px solid ${T.amber}`, display: "flex", alignItems: "center", gap: 10,
        }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.amber} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          <Text style={{ fontSize: 13, fontWeight: 600, color: T.amber, fontFamily: T.font }}>You have unsaved changes</Text>
        </div>
      )}

      {/* Company name */}
      <FieldGroup label="Company legal name">
        <input
          style={inputStyle}
          value={form.companyName}
          onChange={(e) => update({ companyName: e.target.value })}
          placeholder="Your company legal name"
          data-testid="details-company-name"
        />
      </FieldGroup>

      {/* Billing emails */}
      <FieldGroup label="Billing email(s)">
        <EmailChips emails={form.emails} onChange={(emails) => update({ emails })} />
        <Text style={{ fontSize: 11, color: T.textFaint, fontFamily: T.font, marginTop: 2 }}>Invoices and receipts are sent to these addresses</Text>
      </FieldGroup>

      {/* Phone */}
      <FieldGroup label="Phone">
        <input
          style={inputStyle}
          value={form.phone ?? ""}
          onChange={(e) => update({ phone: e.target.value || null })}
          placeholder="+1 (555) 000-0000"
          data-testid="details-phone"
        />
      </FieldGroup>

      {/* Address */}
      <div style={{ padding: "18px 22px", borderRadius: 14, backgroundColor: "#fff", border: `1px solid ${T.border}`, display: "flex", flexDirection: "column", gap: 14 }}>
        <Text style={{ fontSize: 14, fontWeight: 600, color: T.text, fontFamily: T.font }}>Billing address</Text>
        <FieldGroup label="Address line 1">
          <input style={inputStyle} value={form.address.line1} onChange={(e) => updateAddress({ line1: e.target.value })} placeholder="Street address" data-testid="details-line1" />
        </FieldGroup>
        <FieldGroup label="Address line 2">
          <input style={inputStyle} value={form.address.line2 ?? ""} onChange={(e) => updateAddress({ line2: e.target.value || null })} placeholder="Apt, suite, etc. (optional)" data-testid="details-line2" />
        </FieldGroup>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
          <FieldGroup label="City">
            <input style={inputStyle} value={form.address.city} onChange={(e) => updateAddress({ city: e.target.value })} data-testid="details-city" />
          </FieldGroup>
          <FieldGroup label="State / Province">
            <input style={inputStyle} value={form.address.state ?? ""} onChange={(e) => updateAddress({ state: e.target.value || null })} data-testid="details-state" />
          </FieldGroup>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
          <FieldGroup label="Postal code">
            <input style={inputStyle} value={form.address.postalCode} onChange={(e) => updateAddress({ postalCode: e.target.value })} data-testid="details-postal" />
          </FieldGroup>
          <FieldGroup label="Country">
            <select
              style={inputStyle}
              value={form.address.country}
              onChange={(e) => updateAddress({ country: e.target.value })}
              data-testid="details-country"
            >
              {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
            </select>
          </FieldGroup>
        </div>
      </div>

      {/* Tax ID */}
      <div style={{ padding: "18px 22px", borderRadius: 14, backgroundColor: "#fff", border: `1px solid ${T.border}`, display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <Text style={{ fontSize: 14, fontWeight: 600, color: T.text, fontFamily: T.font }}>Tax ID</Text>
          {form.taxId?.verificationStatus && (
            <Badge
              appearance="tint"
              color={form.taxId.verificationStatus === "verified" ? "success" : form.taxId.verificationStatus === "pending" ? "warning" : "danger"}
              size="small"
            >
              {form.taxId.verificationStatus}
            </Badge>
          )}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 14 }}>
          <FieldGroup label="Type">
            <select
              style={inputStyle}
              value={form.taxId?.type ?? ""}
              onChange={(e) => {
                const type = e.target.value;
                update({ taxId: type ? { type, value: form.taxId?.value ?? "", verificationStatus: "unverified" } : null });
              }}
              data-testid="details-tax-type"
            >
              <option value="">None</option>
              {TAX_ID_TYPES.map((t) => <option key={t.code} value={t.code}>{t.label}</option>)}
            </select>
          </FieldGroup>
          <FieldGroup label="Value">
            <input
              style={inputStyle}
              value={form.taxId?.value ?? ""}
              onChange={(e) => {
                if (form.taxId) update({ taxId: { ...form.taxId, value: e.target.value } });
              }}
              disabled={!form.taxId}
              placeholder={form.taxId ? "Enter tax ID" : "Select type first"}
              data-testid="details-tax-value"
            />
          </FieldGroup>
        </div>
      </div>

      {/* PO number, memo */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
        <FieldGroup label="PO number / cost center">
          <input style={inputStyle} value={form.poNumber ?? ""} onChange={(e) => update({ poNumber: e.target.value || null })} placeholder="PO-2026-001" data-testid="details-po" />
        </FieldGroup>
        <FieldGroup label="Currency">
          <input style={{ ...inputStyle, backgroundColor: "#F9FAFB", color: T.textMuted }} value={form.currency} readOnly data-testid="details-currency" />
        </FieldGroup>
      </div>

      <FieldGroup label="Invoice memo / footer">
        <textarea
          style={{ ...inputStyle, minHeight: 60, resize: "vertical" }}
          value={form.invoiceMemo ?? ""}
          onChange={(e) => update({ invoiceMemo: e.target.value || null })}
          placeholder="Attn: Accounts Payable"
          data-testid="details-memo"
        />
      </FieldGroup>

      {/* Save */}
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, paddingTop: 8 }}>
        <Button
          appearance="outline"
          size="medium"
          disabled={!dirty}
          onClick={() => { setForm(details.data ? structuredClone(details.data) : null); setDirty(false); }}
          data-testid="details-discard"
        >
          Discard changes
        </Button>
        <Button
          appearance="primary"
          size="medium"
          disabled={!dirty || updateMutation.isPending}
          onClick={() => void handleSave()}
          data-testid="details-save"
        >
          {updateMutation.isPending ? "Saving..." : "Save changes"}
        </Button>
      </div>

      {/* Toast */}
      {toastMsg && (
        <div style={{
          position: "fixed", bottom: 24, right: 24, padding: "10px 20px", borderRadius: 10,
          backgroundColor: toastMsg.includes("Failed") ? T.red : T.text, color: "#fff",
          fontSize: 13, fontFamily: T.font, zIndex: 100,
        }}>
          {toastMsg}
        </div>
      )}
    </div>
  );
}
