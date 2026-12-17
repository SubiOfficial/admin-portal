import type { BillingAdapter } from "./BillingAdapter";
import type {
  AvailablePlan,
  BillingDetails,
  BillingEvent,
  BillingSummary,
  BillingStatus,
  CancelRequest,
  CouponValidation,
  DailyUsagePoint,
  Invoice,
  InvoiceFilters,
  InvoiceStatus,
  PaginatedResult,
  PaymentMethod,
  ProrationPreview,
  RetentionOffer,
  SetupIntentResult,
  UsageAlert,
  UsagePeriod,
} from "../domain/types";

export type MockScenario = "enterprise" | "trialing" | "past_due" | "canceled" | "empty";

let currentScenario: MockScenario = "enterprise";
let tenantOrgName = "Your Organisation";
const listeners: Set<() => void> = new Set();

export function setMockOrgName(name: string) { tenantOrgName = name; }

export function getMockScenario(): MockScenario { return currentScenario; }
export function setMockScenario(s: MockScenario) {
  currentScenario = s;
  listeners.forEach((fn) => fn());
}
export function onScenarioChange(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }

function delay(ms = 300): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function isoDate(daysFromNow: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  return d.toISOString();
}

function isoMonth(monthsAgo: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() - monthsAgo);
  return d.toISOString();
}

const PLANS: AvailablePlan[] = [
  {
    code: "starter",
    name: "Starter",
    description: "For small teams getting started with digital work management",
    monthlyPrice: 1900,
    annualPrice: 15600,
    currency: "USD",
    maxSeats: 25,
    features: [
      { name: "Procedures", included: true, limit: "100 / month" },
      { name: "Routines", included: true, limit: "50 / month" },
      { name: "Inspections", included: true, limit: "25 / month" },
      { name: "Tasks", included: true, limit: "Unlimited" },
      { name: "Custom attributes", included: false, limit: null },
      { name: "API access", included: false, limit: null },
      { name: "Priority support", included: false, limit: null },
      { name: "SSO / SAML", included: false, limit: null },
    ],
    isCurrentPlan: false,
    isPopular: false,
  },
  {
    code: "pro",
    name: "Pro",
    description: "For growing teams that need advanced workflow and reporting",
    monthlyPrice: 4900,
    annualPrice: 39600,
    currency: "USD",
    maxSeats: 100,
    features: [
      { name: "Procedures", included: true, limit: "1,000 / month" },
      { name: "Routines", included: true, limit: "500 / month" },
      { name: "Inspections", included: true, limit: "250 / month" },
      { name: "Tasks", included: true, limit: "Unlimited" },
      { name: "Custom attributes", included: true, limit: "20 fields" },
      { name: "API access", included: true, limit: "10,000 calls / day" },
      { name: "Priority support", included: false, limit: null },
      { name: "SSO / SAML", included: false, limit: null },
    ],
    isCurrentPlan: false,
    isPopular: true,
  },
  {
    code: "enterprise",
    name: "Enterprise",
    description: "For large organisations with custom requirements and dedicated support",
    monthlyPrice: 9900,
    annualPrice: 79200,
    currency: "USD",
    maxSeats: 500,
    features: [
      { name: "Procedures", included: true, limit: "Unlimited" },
      { name: "Routines", included: true, limit: "Unlimited" },
      { name: "Inspections", included: true, limit: "Unlimited" },
      { name: "Tasks", included: true, limit: "Unlimited" },
      { name: "Custom attributes", included: true, limit: "Unlimited" },
      { name: "API access", included: true, limit: "Unlimited" },
      { name: "Priority support", included: true, limit: null },
      { name: "SSO / SAML", included: true, limit: null },
    ],
    isCurrentPlan: false,
    isPopular: false,
  },
];

function buildInvoices(): Invoice[] {
  const invoices: Invoice[] = [];
  for (let i = 0; i < 14; i++) {
    const isPastDue = i === 0;
    const isVoid = i === 5;
    let status: InvoiceStatus = "paid";
    if (isPastDue) status = "past_due";
    if (isVoid) status = "void";

    invoices.push({
      id: `inv_${String(i + 1).padStart(3, "0")}`,
      number: `INV-2026-${String(14 - i).padStart(4, "0")}`,
      status,
      issueDate: isoMonth(i),
      dueDate: isoMonth(i - 0.5),
      periodStart: isoMonth(i + 1),
      periodEnd: isoMonth(i),
      amountDue: isPastDue ? 1188000 : 0,
      amountPaid: status === "paid" ? 1188000 : 0,
      tax: 108000,
      currency: "USD",
      pdfUrl: "#mock-pdf",
      hostedUrl: "#mock-hosted",
      paymentMethodBrand: "visa",
      paymentMethodLast4: "4242",
      lines: [
        { description: "Enterprise plan (annual)", amount: 1080000, quantity: 150, unitAmount: 7200, type: "subscription" },
        { description: "Sales tax", amount: 108000, quantity: null, unitAmount: null, type: "tax" },
      ],
      paymentAttempts: status === "paid"
        ? [{ id: `pa_${i}`, status: "succeeded", amount: 1188000, currency: "USD", attemptedAt: isoMonth(i), failureReason: null }]
        : isPastDue
          ? [{ id: `pa_${i}`, status: "failed", amount: 1188000, currency: "USD", attemptedAt: isoMonth(0), failureReason: "Card declined: insufficient funds" }]
          : [],
      billingAddress: { line1: "100 Main Street", line2: "Suite 400", city: "Dallas", state: "TX", postalCode: "75201", country: "US" },
    });
  }
  return invoices;
}

function buildPaymentMethods(): PaymentMethod[] {
  return [
    {
      id: "pm_visa_4242",
      type: "card",
      brand: "Visa",
      last4: "4242",
      expMonth: 12,
      expYear: 2027,
      bankName: null,
      isDefault: true,
      isExpiringSoon: false,
      verificationStatus: null,
      createdAt: isoMonth(11),
    },
    {
      id: "pm_mc_5555",
      type: "card",
      brand: "Mastercard",
      last4: "5555",
      expMonth: 1,
      expYear: 2027,
      bankName: null,
      isDefault: false,
      isExpiringSoon: true,
      verificationStatus: null,
      createdAt: isoMonth(6),
    },
    {
      id: "pm_ach_6789",
      type: "us_bank_account",
      brand: null,
      last4: "6789",
      expMonth: null,
      expYear: null,
      bankName: "JPMorgan Chase",
      isDefault: false,
      isExpiringSoon: false,
      verificationStatus: "verified",
      createdAt: isoMonth(3),
    },
  ];
}

function buildUsageItems(): import("../domain/types").UsageItem[] {
  return [
    { meterCode: "procedures", name: "Procedures", unitPrice: 15, currency: "USD", includedQuantity: 10000, usedQuantity: 8420, overageQuantity: 0, cost: 0, unit: "runs" },
    { meterCode: "routines", name: "Routines", unitPrice: 10, currency: "USD", includedQuantity: 5000, usedQuantity: 3850, overageQuantity: 0, cost: 0, unit: "runs" },
    { meterCode: "inspections", name: "Inspections", unitPrice: 25, currency: "USD", includedQuantity: 2000, usedQuantity: 1920, overageQuantity: 0, cost: 0, unit: "inspections" },
    { meterCode: "api_calls", name: "API Calls", unitPrice: 1, currency: "USD", includedQuantity: 100000, usedQuantity: 67400, overageQuantity: 0, cost: 0, unit: "calls" },
  ];
}

function buildDailyUsage(): DailyUsagePoint[] {
  const points: DailyUsagePoint[] = [];
  const meters = ["procedures", "routines", "inspections", "api_calls"];
  const baselines = [280, 128, 64, 2200];
  for (let day = 29; day >= 0; day--) {
    const date = isoDate(-day).split("T")[0];
    meters.forEach((m, idx) => {
      const variance = 0.7 + Math.random() * 0.6;
      const weekend = new Date(date).getDay() % 6 === 0 ? 0.3 : 1;
      points.push({ date, meterCode: m, quantity: Math.round(baselines[idx] * variance * weekend) });
    });
  }
  return points;
}

function buildEvents(): BillingEvent[] {
  return [
    { id: "evt_1", type: "payment_failed", description: "Payment of $11,880.00 failed: Card declined", actorName: "System", actorType: "system", createdAt: isoDate(-2), metadata: {} },
    { id: "evt_2", type: "payment_succeeded", description: "Payment of $11,880.00 succeeded", actorName: "System", actorType: "system", createdAt: isoMonth(1), metadata: {} },
    { id: "evt_3", type: "seats_changed", description: "Seats changed from 140 to 150", actorName: "Admin", actorType: "user", createdAt: isoMonth(1.5), metadata: {} },
    { id: "evt_4", type: "payment_method_added", description: "Mastercard ending in 5555 added", actorName: "Admin", actorType: "user", createdAt: isoMonth(2), metadata: {} },
    { id: "evt_5", type: "payment_succeeded", description: "Payment of $11,880.00 succeeded", actorName: "System", actorType: "system", createdAt: isoMonth(2), metadata: {} },
    { id: "evt_6", type: "coupon_applied", description: "Coupon WELCOME20 applied: 20% off for 3 months", actorName: "Platform Admin", actorType: "platform_admin", createdAt: isoMonth(3), metadata: {} },
    { id: "evt_7", type: "plan_changed", description: "Plan changed from Pro to Enterprise (annual)", actorName: "Admin", actorType: "user", createdAt: isoMonth(6), metadata: {} },
    { id: "evt_8", type: "subscription_created", description: "Subscription created: Pro plan (monthly)", actorName: "System", actorType: "system", createdAt: isoMonth(12), metadata: {} },
    { id: "evt_9", type: "payment_method_added", description: "Visa ending in 4242 added", actorName: "Admin", actorType: "user", createdAt: isoMonth(12), metadata: {} },
    { id: "evt_10", type: "billing_email_changed", description: "Billing email updated", actorName: "Admin", actorType: "user", createdAt: isoMonth(12), metadata: {} },
  ];
}

function scenarioSummary(scenario: MockScenario): BillingSummary {
  const base: BillingSummary = {
    orgId: "org-current",
    orgName: tenantOrgName,
    orgLogo: null,
    plan: {
      code: "enterprise",
      name: "Enterprise",
      interval: "year",
      pricePerSeat: 7200,
      basePrice: 0,
      currency: "USD",
      features: ["Unlimited procedures", "Unlimited routines", "SSO / SAML", "Priority support", "API access", "Custom attributes"],
    },
    status: "active",
    currentPeriodEnd: isoDate(23),
    cancelAtPeriodEnd: false,
    cancelAt: null,
    trialEnd: null,
    seats: { purchased: 150, used: 145, min: 145, max: 500 },
    nextInvoiceEstimate: {
      amountDue: 1188000,
      currency: "USD",
      dueDate: isoDate(23),
      lines: [
        { description: "Enterprise plan (150 seats x $72.00)", amount: 1080000, quantity: 150, unitAmount: 7200, type: "subscription" },
        { description: "Sales tax (10%)", amount: 108000, quantity: null, unitAmount: null, type: "tax" },
      ],
    },
    defaultPaymentMethod: {
      id: "pm_visa_4242",
      type: "card",
      brand: "Visa",
      last4: "4242",
      expMonth: 12,
      expYear: 2027,
      bankName: null,
      isDefault: true,
      isExpiringSoon: false,
    },
    accountBalance: { creditBalance: 0, prepaidFunds: 0, currency: "USD", promoCode: null, promoDiscount: null },
    recentInvoices: buildInvoices().slice(0, 3),
    billingContact: { emails: ["billing@company.com"], companyName: tenantOrgName, taxId: "EIN: 12-3456789" },
    topUsageItems: buildUsageItems().slice(0, 3),
    scheduledChange: null,
    lastPaymentFailed: null,
    cardExpiringWithin30Days: true,
  };

  switch (scenario) {
    case "trialing":
      return {
        ...base,
        status: "trialing",
        trialEnd: isoDate(10),
        plan: { ...base.plan, code: "pro", name: "Pro" },
        seats: { purchased: 25, used: 8, min: 8, max: 100 },
        defaultPaymentMethod: null,
        nextInvoiceEstimate: null,
        recentInvoices: [],
        topUsageItems: buildUsageItems().map((u) => ({ ...u, usedQuantity: Math.round(u.usedQuantity * 0.1), overageQuantity: 0, cost: 0 })),
        cardExpiringWithin30Days: false,
        accountBalance: { creditBalance: 0, prepaidFunds: 0, currency: "USD", promoCode: "TRIAL14", promoDiscount: "14-day free trial" },
      };
    case "past_due":
      return {
        ...base,
        status: "past_due",
        lastPaymentFailed: {
          amount: 1188000,
          currency: "USD",
          failedAt: isoDate(-5),
          graceEndDate: isoDate(16),
          reason: "Card declined: insufficient funds",
        },
      };
    case "canceled":
      return {
        ...base,
        status: "canceled",
        cancelAtPeriodEnd: true,
        cancelAt: isoDate(23),
        scheduledChange: { type: "cancellation", description: "Subscription ends on renewal date", effectiveDate: isoDate(23) },
      };
    case "empty":
      return {
        ...base,
        orgName: "New Organisation",
        status: "trialing",
        trialEnd: isoDate(14),
        plan: { ...base.plan, code: "starter", name: "Starter", pricePerSeat: 1900 },
        seats: { purchased: 5, used: 1, min: 1, max: 25 },
        defaultPaymentMethod: null,
        nextInvoiceEstimate: null,
        recentInvoices: [],
        topUsageItems: [],
        cardExpiringWithin30Days: false,
        accountBalance: { creditBalance: 0, prepaidFunds: 0, currency: "USD", promoCode: null, promoDiscount: null },
        billingContact: { emails: [], companyName: null, taxId: null },
      };
    default:
      return base;
  }
}

export class MockBillingAdapter implements BillingAdapter {
  async getSummary(): Promise<BillingSummary> {
    await delay();
    return scenarioSummary(currentScenario);
  }

  async getPlans(): Promise<AvailablePlan[]> {
    await delay(200);
    const current = scenarioSummary(currentScenario).plan.code;
    return PLANS.map((p) => ({ ...p, isCurrentPlan: p.code === current }));
  }

  async previewPlanChange(planCode: string, _interval: string, seats: number): Promise<ProrationPreview> {
    await delay(400);
    const plan = PLANS.find((p) => p.code === planCode);
    const price = plan?.annualPrice ?? 4900;
    const total = price * seats;
    return {
      immediateAmount: total > 1080000 ? total - 1080000 : 0,
      creditAmount: total < 1080000 ? 1080000 - total : 0,
      currency: "USD",
      description: total > 1080000 ? `You'll be charged $${((total - 1080000) / 100).toFixed(2)} today` : `You'll receive $${((1080000 - total) / 100).toFixed(2)} credit`,
      lines: [
        { description: `${plan?.name ?? planCode} plan (${seats} seats)`, amount: total, quantity: seats, unitAmount: price, type: "subscription" },
        { description: "Current plan credit", amount: -1080000, quantity: null, unitAmount: null, type: "credit" },
      ],
      appliesImmediately: total >= 1080000,
    };
  }

  async changePlan(): Promise<void> { await delay(600); }
  async cancelSubscription(_req: CancelRequest): Promise<void> { await delay(500); setMockScenario("canceled"); }
  async reactivateSubscription(): Promise<void> { await delay(500); setMockScenario("enterprise"); }

  async validateCoupon(code: string): Promise<CouponValidation> {
    await delay(300);
    if (code.toUpperCase() === "SAVE20") {
      return { valid: true, code, name: "20% Off", percentOff: 20, amountOff: null, currency: null, duration: "repeating", durationInMonths: 3 };
    }
    return { valid: false, code, name: null, percentOff: null, amountOff: null, currency: null, duration: "once", durationInMonths: null };
  }

  async getRetentionOffers(): Promise<RetentionOffer[]> {
    await delay(200);
    return [
      { type: "switch_annual", description: "Switch to annual billing and save 20%", savingsPercent: 20 },
      { type: "pause", description: "Pause your subscription for 1 to 3 months", savingsPercent: null },
    ];
  }

  async getUsage(from: string, to: string): Promise<UsagePeriod> {
    await delay(250);
    const items = buildUsageItems();
    return {
      from, to,
      totalCost: items.reduce((s, i) => s + i.cost, 0),
      projectedCost: 0,
      currency: "USD",
      items,
    };
  }

  async getDailyUsage(): Promise<DailyUsagePoint[]> {
    await delay(200);
    return buildDailyUsage();
  }

  async getUsageAlerts(): Promise<UsageAlert[]> {
    await delay(150);
    return [
      { meterCode: "procedures", thresholdPercent: 80, notifyEmail: true, hardCap: false },
      { meterCode: "procedures", thresholdPercent: 100, notifyEmail: true, hardCap: false },
    ];
  }

  async updateUsageAlerts(): Promise<void> { await delay(300); }

  async getInvoices(filters: InvoiceFilters, _cursor?: string, limit = 10): Promise<PaginatedResult<Invoice>> {
    await delay(300);
    let items = buildInvoices();
    if (filters.status?.length) items = items.filter((inv) => filters.status!.includes(inv.status));
    if (filters.search) items = items.filter((inv) => inv.number.toLowerCase().includes(filters.search!.toLowerCase()));
    if (currentScenario === "empty" || currentScenario === "trialing") items = [];
    return { items: items.slice(0, limit), hasMore: items.length > limit, cursor: null, total: items.length };
  }

  async getInvoice(id: string): Promise<Invoice> {
    await delay(200);
    const inv = buildInvoices().find((i) => i.id === id);
    if (!inv) throw new Error("Invoice not found");
    return inv;
  }

  async payInvoice(): Promise<void> { await delay(500); }

  async getInvoicePdfUrl(): Promise<string> {
    await delay(100);
    return "#mock-pdf-download";
  }

  async getPaymentMethods(): Promise<PaymentMethod[]> {
    await delay(200);
    if (currentScenario === "empty") return [];
    return buildPaymentMethods();
  }

  async createSetupIntent(): Promise<SetupIntentResult> {
    await delay(300);
    return { clientSecret: "seti_mock_client_secret" };
  }

  async setDefaultPaymentMethod(): Promise<void> { await delay(300); }
  async removePaymentMethod(): Promise<void> { await delay(300); }

  async getBillingDetails(): Promise<BillingDetails> {
    await delay(200);
    if (currentScenario === "empty") {
      return {
        companyName: "",
        emails: [],
        phone: null,
        address: { line1: "", line2: null, city: "", state: null, postalCode: "", country: "US" },
        taxId: null,
        poNumber: null,
        invoiceMemo: null,
        currency: "USD",
      };
    }
    return {
      companyName: tenantOrgName,
      emails: ["billing@company.com", "finance@company.com"],
      phone: "+1 (555) 123-4567",
      address: { line1: "100 Main Street", line2: "Suite 400", city: "Dallas", state: "TX", postalCode: "75201", country: "US" },
      taxId: { type: "EIN", value: "12-3456789", verificationStatus: "verified" },
      poNumber: "PO-2026-ORG-4891",
      invoiceMemo: "Attn: Accounts Payable",
      currency: "USD",
    };
  }

  async updateBillingDetails(details: Partial<BillingDetails>): Promise<BillingDetails> {
    await delay(400);
    const current = await this.getBillingDetails();
    return { ...current, ...details };
  }

  async getEvents(_type?: string, _cursor?: string, limit = 20): Promise<PaginatedResult<BillingEvent>> {
    await delay(200);
    let events = buildEvents();
    if (_type) events = events.filter((e) => e.type === _type);
    if (currentScenario === "empty") events = [];
    return { items: events.slice(0, limit), hasMore: events.length > limit, cursor: null, total: events.length };
  }

  async createPortalSession(): Promise<{ url: string }> {
    await delay(200);
    return { url: "#mock-stripe-portal" };
  }
}
