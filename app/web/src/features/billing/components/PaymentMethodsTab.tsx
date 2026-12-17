import { useState } from "react";
import { Text, Spinner, Button, Badge, Dialog, DialogSurface, DialogBody, DialogContent, DialogActions, DialogTitle } from "@fluentui/react-components";
import { usePaymentMethods, useSetDefaultPaymentMethod, useRemovePaymentMethod } from "../api/queries";
import type { PaymentMethod } from "../domain/types";

const T = {
  text: "#1A1D23", textMuted: "#6B6F78",
  blue: "#1F4FC4", blueTint: "#EEF2FC",
  green: "#2D7A3E", greenTint: "#EAF5EC",
  red: "#B42335", redTint: "#FCEDEE",
  amber: "#D97A2B", amberTint: "#FDF5EC",
  border: "#E6E5E1",
  font: "'IBM Plex Sans', -apple-system, sans-serif",
} as const;

function VisaIcon() {
  return (
    <svg width="40" height="26" viewBox="0 0 40 26" fill="none">
      <rect width="40" height="26" rx="4" fill="#1A1F71" />
      <path d="M16.4 17.5h-2.6l1.6-10h2.6l-1.6 10zm11.1-9.7c-.5-.2-1.3-.4-2.3-.4-2.6 0-4.4 1.4-4.4 3.3 0 1.4 1.3 2.2 2.3 2.7 1 .5 1.4.8 1.4 1.3 0 .7-.8 1-1.6 1-1.1 0-1.6-.2-2.5-.5l-.3-.2-.4 2.2c.6.3 1.8.5 3 .5 2.7 0 4.5-1.3 4.5-3.4 0-1.1-.7-2-2.2-2.7-1-.5-1.5-.8-1.5-1.3 0-.4.5-.9 1.6-.9.9 0 1.5.2 2 .4l.2.1.2-2.1zM31.6 7.5h-2c-.6 0-1.1.2-1.4.8l-3.9 9.2h2.7l.5-1.5h3.3l.3 1.5H34l-2.4-10zm-3.3 6.5l1.4-3.7.8 3.7h-2.2zM13.4 7.5l-2.4 6.8-.3-1.3c-.5-1.6-1.9-3.3-3.6-4.2l2.3 8.7h2.8l4.1-10h-2.9z" fill="#fff" />
      <path d="M9 7.5H5l0 .2c3.3.8 5.4 2.9 6.3 5.3L10.4 8.3c-.2-.6-.6-.8-1.1-.8H9z" fill="#F7B600" />
    </svg>
  );
}

function MastercardIcon() {
  return (
    <svg width="40" height="26" viewBox="0 0 40 26" fill="none">
      <rect width="40" height="26" rx="4" fill="#252525" />
      <circle cx="16" cy="13" r="7" fill="#EB001B" />
      <circle cx="24" cy="13" r="7" fill="#F79E1B" />
      <path d="M20 7.6a7 7 0 0 1 2.6 5.4A7 7 0 0 1 20 18.4a7 7 0 0 1-2.6-5.4A7 7 0 0 1 20 7.6z" fill="#FF5F00" />
    </svg>
  );
}

function AmexIcon() {
  return (
    <svg width="40" height="26" viewBox="0 0 40 26" fill="none">
      <rect width="40" height="26" rx="4" fill="#2E77BC" />
      <text x="20" y="15" textAnchor="middle" fill="#fff" fontSize="8" fontWeight="700" fontFamily="Arial">AMEX</text>
    </svg>
  );
}

function BankIcon() {
  return (
    <svg width="40" height="26" viewBox="0 0 40 26" fill="none">
      <rect width="40" height="26" rx="4" fill="#F3F4F6" stroke={T.border} />
      <path d="M20 5l8 5H12l8-5zm-7 7h2v6h-2v-6zm5 0h2v6h-2v-6zm5 0h2v6h-2v-6zm-12 7h18v2H11v-2z" fill="#6B7280" />
    </svg>
  );
}

function GenericCardIcon() {
  return (
    <svg width="40" height="26" viewBox="0 0 40 26" fill="none">
      <rect width="40" height="26" rx="4" fill="#E5E7EB" />
      <rect x="6" y="8" width="10" height="7" rx="1.5" fill="#9CA3AF" />
      <rect x="6" y="18" width="16" height="2" rx="1" fill="#9CA3AF" />
    </svg>
  );
}

function brandIcon(pm: PaymentMethod) {
  if (pm.type === "us_bank_account" || pm.type === "sepa_debit") return <BankIcon />;
  switch (pm.brand?.toLowerCase()) {
    case "visa": return <VisaIcon />;
    case "mastercard": return <MastercardIcon />;
    case "amex": case "american express": return <AmexIcon />;
    default: return <GenericCardIcon />;
  }
}

function SkeletonCard() {
  const bar = (w: string, h = "14px") => (
    <div style={{ width: w, height: h, borderRadius: "6px", backgroundColor: "#E5E7EB", animation: "billing-pulse 1.5s ease-in-out infinite" }} />
  );
  return (
    <div style={{ padding: "20px 24px", borderRadius: "14px", border: `1px solid ${T.border}`, backgroundColor: "#fff", display: "flex", alignItems: "center", gap: "16px" }}>
      <div style={{ width: "40px", height: "26px", borderRadius: "4px", backgroundColor: "#E5E7EB" }} />
      <div style={{ display: "flex", flexDirection: "column", gap: "6px", flex: 1 }}>
        {bar("140px", "16px")}
        {bar("90px")}
      </div>
      <div style={{ display: "flex", gap: "8px" }}>
        {bar("80px", "32px")}
        {bar("80px", "32px")}
      </div>
    </div>
  );
}

export function PaymentMethodsTab() {
  const { data: methods, isLoading } = usePaymentMethods();
  const setDefault = useSetDefaultPaymentMethod();
  const remove = useRemovePaymentMethod();

  const [addOpen, setAddOpen] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<PaymentMethod | null>(null);
  const [removeConfirmText, setRemoveConfirmText] = useState("");

  const canRemove = (pm: PaymentMethod) => {
    if (!methods) return false;
    if (methods.length <= 1) return false;
    return true;
  };

  const handleRemove = () => {
    if (removeTarget && removeConfirmText === "REMOVE") {
      remove.mutate(removeTarget.id, { onSuccess: () => { setRemoveTarget(null); setRemoveConfirmText(""); } });
    }
  };

  if (isLoading) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        <style>{`@keyframes billing-pulse { 0%,100% { opacity: 1 } 50% { opacity: .4 } }`}</style>
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (!methods || methods.length === 0) {
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "16px", padding: "60px 24px", textAlign: "center" }}>
        <div style={{ width: "56px", height: "56px", borderRadius: "14px", backgroundColor: T.blueTint, display: "grid", placeItems: "center" }}>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={T.blue} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="4" width="22" height="16" rx="2" /><line x1="1" y1="10" x2="23" y2="10" /></svg>
        </div>
        <Text style={{ fontSize: "16px", fontWeight: 600, color: T.text, fontFamily: T.font }}>No payment methods yet</Text>
        <Text style={{ fontSize: "14px", color: T.textMuted, fontFamily: T.font, maxWidth: "360px" }}>Add a payment method to start your subscription.</Text>
        <Button appearance="primary" data-testid="add-payment-method-empty" onClick={() => setAddOpen(true)} style={{ marginTop: "4px" }}>Add payment method</Button>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px", fontFamily: T.font }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ fontSize: "16px", fontWeight: 600, color: T.text, fontFamily: T.font }}>Payment Methods</Text>
        <Button appearance="primary" size="small" data-testid="add-payment-method" onClick={() => setAddOpen(true)}>Add payment method</Button>
      </div>

      {methods.map((pm) => (
        <div
          key={pm.id}
          style={{
            display: "flex", alignItems: "center", gap: "16px", padding: "18px 22px",
            borderRadius: "14px", border: `1px solid ${pm.isDefault ? T.blue : T.border}`,
            backgroundColor: pm.isDefault ? "#FAFBFF" : "#fff",
            flexWrap: "wrap",
          }}
        >
          {brandIcon(pm)}

          <div style={{ flex: 1, minWidth: "160px", display: "flex", flexDirection: "column", gap: "2px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <Text style={{ fontSize: "15px", fontWeight: 600, color: T.text, fontFamily: T.font }}>
                {pm.type === "us_bank_account" || pm.type === "sepa_debit"
                  ? `${pm.bankName ?? "Bank account"} ending in ${pm.last4}`
                  : `${pm.brand ?? "Card"} ending in ${pm.last4}`}
              </Text>
              {pm.isDefault && (
                <Badge appearance="filled" color="brand" size="small" style={{ fontWeight: 600 }}>Default</Badge>
              )}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              {pm.expMonth != null && pm.expYear != null && (
                <Text style={{ fontSize: "13px", color: pm.isExpiringSoon ? T.amber : T.textMuted, fontWeight: pm.isExpiringSoon ? 600 : 400, fontFamily: T.font }}>
                  {pm.isExpiringSoon && "⚠ "}Expires {String(pm.expMonth).padStart(2, "0")}/{pm.expYear}
                </Text>
              )}
              {pm.verificationStatus && (
                <span style={{
                  display: "inline-flex", alignItems: "center", gap: "4px", padding: "2px 8px", borderRadius: "99px", fontSize: "11px", fontWeight: 600,
                  backgroundColor: pm.verificationStatus === "verified" ? T.greenTint : pm.verificationStatus === "pending" ? T.amberTint : T.redTint,
                  color: pm.verificationStatus === "verified" ? T.green : pm.verificationStatus === "pending" ? T.amber : T.red,
                }}>
                  {pm.verificationStatus === "verified" ? "Verified" : pm.verificationStatus === "pending" ? "Pending verification" : "Verification failed"}
                </span>
              )}
            </div>
          </div>

          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            {!pm.isDefault && (
              <Button
                appearance="subtle"
                size="small"
                data-testid={`set-default-${pm.id}`}
                disabled={setDefault.isPending}
                onClick={() => setDefault.mutate(pm.id)}
              >
                Set as default
              </Button>
            )}
            {pm.verificationStatus === "pending" && (
              <Button appearance="subtle" size="small" data-testid={`verify-${pm.id}`}>
                Verify
              </Button>
            )}
            <Button
              appearance="subtle"
              size="small"
              data-testid={`remove-${pm.id}`}
              disabled={!canRemove(pm)}
              onClick={() => { setRemoveTarget(pm); setRemoveConfirmText(""); }}
              title={!canRemove(pm) ? "Cannot remove the only payment method on an active subscription" : undefined}
              style={canRemove(pm) ? { color: T.red } : {}}
            >
              Remove
            </Button>
          </div>
        </div>
      ))}

      {/* Add payment method modal */}
      <Dialog open={addOpen} onOpenChange={(_, d) => { if (!d.open) setAddOpen(false); }}>
        <DialogSurface style={{ borderRadius: "16px", maxWidth: "480px", padding: "28px" }}>
          <DialogBody>
            <DialogTitle style={{ fontFamily: T.font }}>Add payment method</DialogTitle>
            <DialogContent>
              <div style={{
                marginTop: "16px", padding: "32px 24px", borderRadius: "12px",
                border: `2px dashed ${T.border}`, backgroundColor: "#FAFBFC",
                display: "flex", flexDirection: "column", alignItems: "center", gap: "12px", textAlign: "center",
              }}>
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke={T.textMuted} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="1" y="4" width="22" height="16" rx="2" /><line x1="1" y1="10" x2="23" y2="10" />
                </svg>
                <Text style={{ fontSize: "14px", color: T.textMuted, fontFamily: T.font, lineHeight: 1.5 }}>
                  Stripe Payment Element will be integrated here. In production, this uses a SetupIntent for PCI-compliant card collection.
                </Text>
              </div>
            </DialogContent>
            <DialogActions style={{ paddingTop: "16px" }}>
              <Button appearance="secondary" onClick={() => setAddOpen(false)} data-testid="add-pm-cancel">Cancel</Button>
              <Button appearance="primary" data-testid="add-pm-submit" disabled>Add card</Button>
            </DialogActions>
          </DialogBody>
        </DialogSurface>
      </Dialog>

      {/* Remove confirmation modal */}
      <Dialog open={!!removeTarget} onOpenChange={(_, d) => { if (!d.open) { setRemoveTarget(null); setRemoveConfirmText(""); } }}>
        <DialogSurface style={{ borderRadius: "16px", maxWidth: "440px", padding: "28px" }}>
          <DialogBody>
            <DialogTitle style={{ fontFamily: T.font }}>Remove payment method</DialogTitle>
            <DialogContent>
              {removeTarget && (
                <div style={{ display: "flex", flexDirection: "column", gap: "14px", marginTop: "8px" }}>
                  <Text style={{ fontSize: "14px", color: T.text, fontFamily: T.font, lineHeight: 1.5 }}>
                    Remove {removeTarget.brand ?? removeTarget.bankName ?? "payment method"} ending in {removeTarget.last4}? This cannot be undone.
                  </Text>
                  <div>
                    <Text style={{ fontSize: "13px", color: T.textMuted, fontFamily: T.font, display: "block", marginBottom: "6px" }}>
                      Type <strong>REMOVE</strong> to confirm
                    </Text>
                    <input
                      data-testid="remove-confirm-input"
                      value={removeConfirmText}
                      onChange={(e) => setRemoveConfirmText(e.target.value)}
                      placeholder="REMOVE"
                      style={{
                        width: "100%", boxSizing: "border-box", padding: "10px 14px", borderRadius: "8px",
                        border: `1px solid ${T.border}`, fontSize: "14px", fontFamily: T.font, outline: "none",
                      }}
                      onFocus={(e) => { e.currentTarget.style.borderColor = T.blue; }}
                      onBlur={(e) => { e.currentTarget.style.borderColor = T.border; }}
                    />
                  </div>
                </div>
              )}
            </DialogContent>
            <DialogActions style={{ paddingTop: "16px" }}>
              <Button
                appearance="secondary"
                onClick={() => { setRemoveTarget(null); setRemoveConfirmText(""); }}
                data-testid="remove-pm-cancel"
              >
                Cancel
              </Button>
              <Button
                appearance="primary"
                data-testid="remove-pm-confirm"
                disabled={removeConfirmText !== "REMOVE" || remove.isPending}
                onClick={handleRemove}
                style={removeConfirmText === "REMOVE" ? { backgroundColor: T.red, borderColor: T.red } : {}}
              >
                {remove.isPending ? "Removing..." : "Remove"}
              </Button>
            </DialogActions>
          </DialogBody>
        </DialogSurface>
      </Dialog>
    </div>
  );
}
