import { useState } from "react";
import {
  Text,
  Spinner,
  Button,
  Badge,
  Dialog,
  DialogSurface,
  DialogBody,
  DialogContent,
  DialogActions,
  DialogTitle,
} from "@fluentui/react-components";
import type { AvailablePlan, BillingSummary, ProrationPreview } from "../domain/types";
import {
  usePlans,
  usePreviewPlanChange,
  useChangePlan,
  useCancelSubscription,
  useReactivateSubscription,
  useValidateCoupon,
} from "../api/queries";
import { formatMoney } from "../hooks/useBillingFormat";

const T = {
  text: "#1A1D23", textMuted: "#6B6F78",
  blue: "#1F4FC4", blueTint: "#EEF2FC",
  green: "#2D7A3E", greenTint: "#EAF5EC",
  red: "#B42335", redTint: "#FCEDEE",
  amber: "#D97A2B", amberTint: "#FDF5EC",
  teal: "#0E7C77",
  border: "#E6E5E1", divider: "#EFEEEA",
  font: "'IBM Plex Sans', -apple-system, sans-serif",
} as const;

const CANCEL_REASONS = [
  "Too expensive",
  "Missing features",
  "Switching to another product",
  "No longer needed",
  "Technical issues",
  "Other",
];

function CheckIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <circle cx="8" cy="8" r="8" fill={T.greenTint} />
      <path d="M5 8l2 2 4-4" stroke={T.green} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function XIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <circle cx="8" cy="8" r="8" fill="#F3F4F6" />
      <path d="M5.5 5.5l5 5M10.5 5.5l-5 5" stroke="#9CA3AF" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

interface PlanTabProps {
  summary: BillingSummary;
}

export function PlanTab({ summary }: PlanTabProps) {
  const plans = usePlans();
  const previewMutation = usePreviewPlanChange();
  const changeMutation = useChangePlan();
  const cancelMutation = useCancelSubscription();
  const reactivateMutation = useReactivateSubscription();
  const couponMutation = useValidateCoupon();

  const [interval, setInterval] = useState<"month" | "year">(summary.plan.interval);
  const [changeOpen, setChangeOpen] = useState(false);
  const [changeStep, setChangeStep] = useState(0);
  const [selectedPlan, setSelectedPlan] = useState<AvailablePlan | null>(null);
  const [seats, setSeats] = useState(summary.seats.purchased);
  const [preview, setPreview] = useState<ProrationPreview | null>(null);

  const [couponCode, setCouponCode] = useState("");
  const [couponResult, setCouponResult] = useState<{ valid: boolean; label: string } | null>(null);

  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelStep, setCancelStep] = useState(0);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelFeedback, setCancelFeedback] = useState("");
  const [confirmName, setConfirmName] = useState("");

  const isCanceled = summary.status === "canceled";
  const isTrialing = summary.status === "trialing";

  // --- Helpers ---

  function openChangePlan(plan: AvailablePlan) {
    setSelectedPlan(plan);
    setSeats(summary.seats.purchased);
    setChangeStep(0);
    setPreview(null);
    setChangeOpen(true);
  }

  async function fetchPreview() {
    if (!selectedPlan) return;
    const result = await previewMutation.mutateAsync({
      planCode: selectedPlan.code,
      interval,
      seats,
    });
    setPreview(result);
    setChangeStep(1);
  }

  async function confirmChange() {
    if (!selectedPlan) return;
    await changeMutation.mutateAsync({
      planCode: selectedPlan.code,
      interval,
      seats,
      idempotencyKey: `change-${Date.now()}`,
    });
    setChangeOpen(false);
  }

  async function handleValidateCoupon() {
    if (!couponCode.trim()) return;
    const result = await couponMutation.mutateAsync(couponCode.trim());
    if (result.valid) {
      const desc = result.percentOff ? `${result.percentOff}% off` : result.amountOff ? formatMoney(result.amountOff, result.currency ?? "USD") + " off" : "Discount applied";
      setCouponResult({ valid: true, label: `${result.name ?? result.code}: ${desc}` });
    } else {
      setCouponResult({ valid: false, label: "Invalid coupon code" });
    }
  }

  async function handleCancel() {
    await cancelMutation.mutateAsync({ reason: cancelReason, feedback: cancelFeedback, atPeriodEnd: true });
    setCancelOpen(false);
    setCancelStep(0);
  }

  async function handleReactivate() {
    await reactivateMutation.mutateAsync();
  }

  // --- Plan price for display ---

  function planPrice(plan: AvailablePlan): number {
    return interval === "year" ? plan.annualPrice : plan.monthlyPrice;
  }

  function annualSavings(plan: AvailablePlan): number {
    const annual = plan.annualPrice;
    const monthly12 = plan.monthlyPrice * 12;
    if (monthly12 <= 0) return 0;
    return Math.round(((monthly12 - annual) / monthly12) * 100);
  }

  // --- Render ---

  if (plans.isLoading) {
    return <div style={{ display: "flex", justifyContent: "center", padding: 60 }}><Spinner size="medium" label="Loading plans..." /></div>;
  }

  const planList = plans.data ?? [];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 28, fontFamily: T.font }}>
      {/* Current plan banner */}
      <div style={{ padding: "18px 22px", borderRadius: 12, backgroundColor: T.blueTint, border: `1px solid ${T.blue}22`, display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
        <div>
          <Text style={{ fontSize: 15, fontWeight: 600, color: T.blue, fontFamily: T.font, display: "block" }}>
            Current plan: {summary.plan.name} ({summary.plan.interval === "year" ? "Annual" : "Monthly"})
          </Text>
          <Text style={{ fontSize: 13, color: T.textMuted, fontFamily: T.font }}>
            {summary.seats.used} of {summary.seats.purchased} seats used &middot; {formatMoney(summary.plan.pricePerSeat, summary.plan.currency)} / seat / {summary.plan.interval === "year" ? "year" : "month"}
          </Text>
        </div>
        {isCanceled && (
          <Button
            appearance="primary"
            data-testid="reactivate-subscription"
            onClick={() => void handleReactivate()}
            disabled={reactivateMutation.isPending}
          >
            {reactivateMutation.isPending ? "Reactivating..." : "Reactivate subscription"}
          </Button>
        )}
      </div>

      {/* Interval toggle */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
        <button
          onClick={() => setInterval("month")}
          data-testid="toggle-monthly"
          style={{
            padding: "7px 18px", borderRadius: "8px 0 0 8px", border: `1px solid ${T.border}`, cursor: "pointer",
            fontFamily: T.font, fontSize: 13, fontWeight: 600,
            backgroundColor: interval === "month" ? T.blue : "#fff",
            color: interval === "month" ? "#fff" : T.text,
          }}
        >
          Monthly
        </button>
        <button
          onClick={() => setInterval("year")}
          data-testid="toggle-annual"
          style={{
            padding: "7px 18px", borderRadius: "0 8px 8px 0", border: `1px solid ${T.border}`, cursor: "pointer",
            fontFamily: T.font, fontSize: 13, fontWeight: 600,
            backgroundColor: interval === "year" ? T.blue : "#fff",
            color: interval === "year" ? "#fff" : T.text,
          }}
        >
          Annual
          {planList.length > 0 && (
            <span style={{ marginLeft: 6, fontSize: 11, fontWeight: 700, color: interval === "year" ? T.greenTint : T.green }}>
              Save {annualSavings(planList[1] ?? planList[0])}%
            </span>
          )}
        </button>
      </div>

      {/* Plan cards */}
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${planList.length}, 1fr)`, gap: 16 }}>
        {planList.map((plan) => {
          const isCurrent = plan.code === summary.plan.code && interval === summary.plan.interval;
          return (
            <div
              key={plan.code}
              style={{
                padding: "24px 22px", borderRadius: 14,
                backgroundColor: "#fff",
                border: isCurrent ? `2px solid ${T.blue}` : `1px solid ${T.border}`,
                display: "flex", flexDirection: "column", gap: 16,
                position: "relative",
              }}
            >
              {plan.isPopular && (
                <Badge appearance="filled" color="brand" style={{ position: "absolute", top: -10, right: 16, fontSize: 10 }}>
                  Most Popular
                </Badge>
              )}
              {isCurrent && (
                <Badge appearance="filled" color="success" style={{ position: "absolute", top: -10, left: 16, fontSize: 10 }}>
                  Current Plan
                </Badge>
              )}

              <div>
                <Text style={{ fontSize: 18, fontWeight: 700, color: T.text, fontFamily: T.font, display: "block" }}>{plan.name}</Text>
                <Text style={{ fontSize: 12, color: T.textMuted, fontFamily: T.font }}>{plan.description}</Text>
              </div>

              <div style={{ display: "flex", alignItems: "baseline", gap: 4 }}>
                <Text style={{ fontSize: 32, fontWeight: 700, color: T.text, fontFamily: T.font, lineHeight: 1.1 }}>
                  {formatMoney(planPrice(plan), plan.currency)}
                </Text>
                <Text style={{ fontSize: 13, color: T.textMuted, fontFamily: T.font }}>
                  / seat / {interval === "year" ? "year" : "month"}
                </Text>
              </div>

              <Text style={{ fontSize: 12, color: T.textMuted, fontFamily: T.font }}>
                Up to {plan.maxSeats} seats
              </Text>

              <div style={{ borderTop: `1px solid ${T.divider}`, paddingTop: 14, display: "flex", flexDirection: "column", gap: 10, flex: 1 }}>
                {plan.features.map((f) => (
                  <div key={f.name} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    {f.included ? <CheckIcon /> : <XIcon />}
                    <Text style={{ fontSize: 13, color: f.included ? T.text : T.textMuted, fontFamily: T.font }}>
                      {f.name}
                      {f.limit && <span style={{ color: T.textMuted, fontWeight: 400 }}> ({f.limit})</span>}
                    </Text>
                  </div>
                ))}
              </div>

              {isCurrent ? (
                <Button appearance="secondary" disabled style={{ width: "100%" }}>Current plan</Button>
              ) : (
                <Button
                  appearance="primary"
                  data-testid={`select-plan-${plan.code}`}
                  style={{ width: "100%" }}
                  onClick={() => openChangePlan(plan)}
                  disabled={isCanceled}
                >
                  {planPrice(plan) > planPrice(planList.find((p) => p.isCurrentPlan) ?? plan) ? "Upgrade" : "Downgrade"} to {plan.name}
                </Button>
              )}
            </div>
          );
        })}
      </div>

      {/* Seats section */}
      <div style={{ padding: "22px 24px", borderRadius: 14, backgroundColor: "#fff", border: `1px solid ${T.border}`, display: "flex", flexDirection: "column", gap: 14 }}>
        <Text style={{ fontSize: 16, fontWeight: 600, color: T.text, fontFamily: T.font }}>Manage Seats</Text>
        <Text style={{ fontSize: 13, color: T.textMuted, fontFamily: T.font }}>
          You have {summary.seats.used} active users. Minimum seats: {summary.seats.min}.
        </Text>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <button
            onClick={() => setSeats((s) => Math.max(summary.seats.min, s - 1))}
            data-testid="seats-decrease"
            style={{
              width: 36, height: 36, borderRadius: 8, border: `1px solid ${T.border}`,
              cursor: "pointer", fontSize: 18, fontWeight: 600, backgroundColor: "#fff",
              color: T.text, fontFamily: T.font, display: "grid", placeItems: "center",
            }}
          >
            -
          </button>
          <Text style={{ fontSize: 24, fontWeight: 700, color: T.text, fontFamily: T.font, minWidth: 50, textAlign: "center" }}>
            {seats}
          </Text>
          <button
            onClick={() => setSeats((s) => Math.min(summary.seats.max, s + 1))}
            data-testid="seats-increase"
            style={{
              width: 36, height: 36, borderRadius: 8, border: `1px solid ${T.border}`,
              cursor: "pointer", fontSize: 18, fontWeight: 600, backgroundColor: "#fff",
              color: T.text, fontFamily: T.font, display: "grid", placeItems: "center",
            }}
          >
            +
          </button>
          <Text style={{ fontSize: 13, color: T.textMuted, fontFamily: T.font }}>
            {formatMoney(summary.plan.pricePerSeat * seats, summary.plan.currency)} / {summary.plan.interval === "year" ? "year" : "month"}
          </Text>
        </div>
        {seats !== summary.seats.purchased && (
          <Button
            appearance="primary"
            data-testid="update-seats"
            onClick={() => openChangePlan(planList.find((p) => p.isCurrentPlan) ?? planList[0])}
          >
            Update seats
          </Button>
        )}
      </div>

      {/* Coupon section */}
      <div style={{ padding: "22px 24px", borderRadius: 14, backgroundColor: "#fff", border: `1px solid ${T.border}`, display: "flex", flexDirection: "column", gap: 12 }}>
        <Text style={{ fontSize: 16, fontWeight: 600, color: T.text, fontFamily: T.font }}>Promo / Coupon Code</Text>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <input
            value={couponCode}
            onChange={(e) => { setCouponCode(e.target.value); setCouponResult(null); }}
            placeholder="Enter coupon code"
            data-testid="coupon-input"
            style={{
              flex: 1, padding: "9px 14px", borderRadius: 8, border: `1px solid ${T.border}`,
              fontSize: 14, fontFamily: T.font, outline: "none",
            }}
          />
          <Button
            appearance="primary"
            data-testid="validate-coupon"
            onClick={() => void handleValidateCoupon()}
            disabled={couponMutation.isPending || !couponCode.trim()}
          >
            {couponMutation.isPending ? "Validating..." : "Apply"}
          </Button>
        </div>
        {couponResult && (
          <Text style={{ fontSize: 13, fontWeight: 500, color: couponResult.valid ? T.green : T.red, fontFamily: T.font }}>
            {couponResult.label}
          </Text>
        )}
      </div>

      {/* Cancel subscription */}
      {!isCanceled && !isTrialing && (
        <div style={{ textAlign: "center", padding: "12px 0" }}>
          <button
            onClick={() => { setCancelOpen(true); setCancelStep(0); setCancelReason(""); setCancelFeedback(""); setConfirmName(""); }}
            data-testid="cancel-subscription"
            style={{
              background: "none", border: "none", cursor: "pointer", fontSize: 13,
              color: T.red, fontFamily: T.font, fontWeight: 500, textDecoration: "underline",
            }}
          >
            Cancel subscription
          </button>
        </div>
      )}

      {/* --- Change plan dialog --- */}
      <Dialog open={changeOpen} onOpenChange={(_, d) => { if (!d.open) setChangeOpen(false); }}>
        <DialogSurface style={{ borderRadius: 16, maxWidth: 520, padding: "28px" }}>
          <DialogBody>
            <DialogTitle style={{ fontFamily: T.font, fontSize: 18, fontWeight: 700, color: T.text }}>
              {changeStep === 0 ? "Change Plan" : changeStep === 1 ? "Proration Preview" : "Confirm Change"}
            </DialogTitle>
            <DialogContent style={{ fontFamily: T.font, display: "flex", flexDirection: "column", gap: 16, paddingTop: 12 }}>
              {changeStep === 0 && selectedPlan && (
                <>
                  <Text style={{ fontSize: 14, color: T.text }}>
                    Switching to <strong>{selectedPlan.name}</strong> ({interval === "year" ? "Annual" : "Monthly"})
                  </Text>
                  <Text style={{ fontSize: 13, color: T.textMuted }}>
                    Price: {formatMoney(planPrice(selectedPlan), selectedPlan.currency)} / seat / {interval === "year" ? "year" : "month"}
                  </Text>
                  <Text style={{ fontSize: 13, color: T.textMuted }}>
                    Seats: {seats} &middot; Total: {formatMoney(planPrice(selectedPlan) * seats, selectedPlan.currency)} / {interval === "year" ? "year" : "month"}
                  </Text>
                </>
              )}
              {changeStep === 1 && preview && (
                <>
                  <div style={{ padding: 14, borderRadius: 10, backgroundColor: "#F9FAFB", border: `1px solid ${T.border}` }}>
                    {preview.lines.map((line, i) => (
                      <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "4px 0", fontSize: 13 }}>
                        <Text style={{ color: T.text, fontFamily: T.font }}>{line.description}</Text>
                        <Text style={{ color: line.amount < 0 ? T.green : T.text, fontWeight: 600, fontFamily: T.font }}>
                          {formatMoney(line.amount, preview.currency)}
                        </Text>
                      </div>
                    ))}
                    <div style={{ borderTop: `1px solid ${T.divider}`, marginTop: 8, paddingTop: 8, display: "flex", justifyContent: "space-between" }}>
                      <Text style={{ fontWeight: 700, color: T.text, fontFamily: T.font }}>
                        {preview.immediateAmount > 0 ? "Charge today" : "Credit applied"}
                      </Text>
                      <Text style={{ fontWeight: 700, color: preview.immediateAmount > 0 ? T.text : T.green, fontFamily: T.font }}>
                        {formatMoney(preview.immediateAmount || preview.creditAmount, preview.currency)}
                      </Text>
                    </div>
                  </div>
                  <Text style={{ fontSize: 12, color: T.textMuted, fontFamily: T.font }}>{preview.description}</Text>
                </>
              )}
              {changeStep === 2 && (
                <Text style={{ fontSize: 14, color: T.text, fontFamily: T.font }}>
                  Click "Confirm" to apply the plan change. {preview?.appliesImmediately ? "This change applies immediately." : "This change takes effect at the end of your current billing period."}
                </Text>
              )}
            </DialogContent>
            <DialogActions style={{ paddingTop: 12, gap: 8 }}>
              <Button appearance="secondary" onClick={() => setChangeOpen(false)} data-testid="change-plan-cancel">Cancel</Button>
              {changeStep === 0 && (
                <Button appearance="primary" onClick={() => void fetchPreview()} disabled={previewMutation.isPending} data-testid="change-plan-next">
                  {previewMutation.isPending ? "Loading..." : "Next"}
                </Button>
              )}
              {changeStep === 1 && (
                <Button appearance="primary" onClick={() => setChangeStep(2)} data-testid="change-plan-review">Review</Button>
              )}
              {changeStep === 2 && (
                <Button appearance="primary" onClick={() => void confirmChange()} disabled={changeMutation.isPending} data-testid="change-plan-confirm">
                  {changeMutation.isPending ? "Applying..." : "Confirm"}
                </Button>
              )}
            </DialogActions>
          </DialogBody>
        </DialogSurface>
      </Dialog>

      {/* --- Cancel dialog --- */}
      <Dialog open={cancelOpen} onOpenChange={(_, d) => { if (!d.open) setCancelOpen(false); }}>
        <DialogSurface style={{ borderRadius: 16, maxWidth: 480, padding: "28px" }}>
          <DialogBody>
            <DialogTitle style={{ fontFamily: T.font, fontSize: 18, fontWeight: 700, color: T.text }}>
              {cancelStep === 0 ? "We're sorry to see you go" : "Confirm cancellation"}
            </DialogTitle>
            <DialogContent style={{ fontFamily: T.font, display: "flex", flexDirection: "column", gap: 14, paddingTop: 12 }}>
              {cancelStep === 0 && (
                <>
                  <Text style={{ fontSize: 13, color: T.textMuted }}>Before you cancel, would any of these help?</Text>
                  <div style={{ padding: 12, borderRadius: 10, backgroundColor: T.blueTint, border: `1px solid ${T.blue}22` }}>
                    <Text style={{ fontSize: 13, color: T.blue, fontWeight: 600, fontFamily: T.font, display: "block" }}>
                      Switch to annual billing and save 20%
                    </Text>
                    <Text style={{ fontSize: 12, color: T.textMuted, fontFamily: T.font }}>
                      You'd save {formatMoney(Math.round(summary.plan.pricePerSeat * summary.seats.purchased * 0.2), summary.plan.currency)} per year
                    </Text>
                  </div>
                  <div style={{ padding: 12, borderRadius: 10, backgroundColor: T.amberTint, border: `1px solid ${T.amber}22` }}>
                    <Text style={{ fontSize: 13, color: T.amber, fontWeight: 600, fontFamily: T.font }}>Pause for 1 to 3 months</Text>
                  </div>

                  <label style={{ fontSize: 13, fontWeight: 600, color: T.text, fontFamily: T.font }}>
                    Reason for cancelling <span style={{ color: T.red }}>*</span>
                  </label>
                  <select
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    data-testid="cancel-reason"
                    style={{
                      padding: "9px 12px", borderRadius: 8, border: `1px solid ${T.border}`,
                      fontSize: 14, fontFamily: T.font, backgroundColor: "#fff",
                    }}
                  >
                    <option value="">Select a reason...</option>
                    {CANCEL_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>

                  <label style={{ fontSize: 13, fontWeight: 600, color: T.text, fontFamily: T.font }}>Additional feedback</label>
                  <textarea
                    value={cancelFeedback}
                    onChange={(e) => setCancelFeedback(e.target.value)}
                    data-testid="cancel-feedback"
                    rows={3}
                    placeholder="Anything else you'd like us to know?"
                    style={{
                      padding: "9px 12px", borderRadius: 8, border: `1px solid ${T.border}`,
                      fontSize: 14, fontFamily: T.font, resize: "vertical",
                    }}
                  />
                </>
              )}
              {cancelStep === 1 && (
                <>
                  <Text style={{ fontSize: 13, color: T.text, fontFamily: T.font }}>
                    Your subscription will be canceled at the end of the current billing period. You'll retain access until then.
                  </Text>
                  <label style={{ fontSize: 13, fontWeight: 600, color: T.text, fontFamily: T.font }}>
                    Type <strong>{summary.orgName}</strong> to confirm
                  </label>
                  <input
                    value={confirmName}
                    onChange={(e) => setConfirmName(e.target.value)}
                    data-testid="cancel-confirm-name"
                    placeholder={summary.orgName}
                    style={{
                      padding: "9px 14px", borderRadius: 8, border: `1px solid ${T.border}`,
                      fontSize: 14, fontFamily: T.font, outline: "none",
                    }}
                  />
                </>
              )}
            </DialogContent>
            <DialogActions style={{ paddingTop: 12, gap: 8 }}>
              <Button appearance="secondary" onClick={() => setCancelOpen(false)} data-testid="cancel-dialog-dismiss">
                {cancelStep === 0 ? "Never mind" : "Go back"}
              </Button>
              {cancelStep === 0 && (
                <Button
                  appearance="primary"
                  style={{ backgroundColor: T.red }}
                  disabled={!cancelReason}
                  onClick={() => setCancelStep(1)}
                  data-testid="cancel-proceed"
                >
                  Continue with cancellation
                </Button>
              )}
              {cancelStep === 1 && (
                <Button
                  appearance="primary"
                  style={{ backgroundColor: T.red }}
                  disabled={confirmName !== summary.orgName || cancelMutation.isPending}
                  onClick={() => void handleCancel()}
                  data-testid="cancel-confirm"
                >
                  {cancelMutation.isPending ? "Cancelling..." : "Cancel subscription"}
                </Button>
              )}
            </DialogActions>
          </DialogBody>
        </DialogSurface>
      </Dialog>
    </div>
  );
}
