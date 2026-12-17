// Canonical domain models for the billing module. UI components and hooks consume ONLY these types.
// Adapters (mock, Stripe-direct, custom API) map raw responses into these shapes.
// All monetary amounts are integer minor units (cents / paise) unless noted.

export type BillingStatus = "active" | "trialing" | "past_due" | "canceled" | "paused" | "unpaid";
export type BillingInterval = "month" | "year";
export type CollectionMethod = "charge_automatically" | "send_invoice";

export interface BillingSummary {
  orgId: string;
  orgName: string;
  orgLogo: string | null;
  plan: PlanInfo;
  status: BillingStatus;
  currentPeriodEnd: string; // ISO
  cancelAtPeriodEnd: boolean;
  cancelAt: string | null;
  trialEnd: string | null;
  seats: SeatInfo;
  nextInvoiceEstimate: InvoiceEstimate | null;
  defaultPaymentMethod: PaymentMethodSummary | null;
  accountBalance: AccountBalance;
  recentInvoices: Invoice[];
  billingContact: BillingContactSummary;
  topUsageItems: UsageItem[];
  scheduledChange: ScheduledChange | null;
  lastPaymentFailed: FailedPaymentInfo | null;
  cardExpiringWithin30Days: boolean;
}

export interface PlanInfo {
  code: string;
  name: string;
  interval: BillingInterval;
  /** Per-seat price in minor units */
  pricePerSeat: number;
  /** Flat base price in minor units (if any) */
  basePrice: number;
  currency: string;
  features: string[];
}

export interface SeatInfo {
  purchased: number;
  used: number;
  min: number;
  max: number;
}

export interface InvoiceEstimate {
  /** Total in minor units */
  amountDue: number;
  currency: string;
  dueDate: string;
  lines: InvoiceLineItem[];
}

export interface InvoiceLineItem {
  description: string;
  /** In minor units */
  amount: number;
  quantity: number | null;
  unitAmount: number | null;
  type: "subscription" | "usage" | "addon" | "discount" | "tax" | "credit";
}

export interface PaymentMethodSummary {
  id: string;
  type: "card" | "us_bank_account" | "sepa_debit";
  brand: string | null;
  last4: string;
  expMonth: number | null;
  expYear: number | null;
  bankName: string | null;
  isDefault: boolean;
  isExpiringSoon: boolean;
}

export interface AccountBalance {
  /** Credit balance in minor units (positive = credit the customer can use) */
  creditBalance: number;
  /** Prepaid funds in minor units */
  prepaidFunds: number;
  currency: string;
  promoCode: string | null;
  promoDiscount: string | null;
}

export interface BillingContactSummary {
  emails: string[];
  companyName: string | null;
  taxId: string | null;
}

export interface ScheduledChange {
  type: "plan_change" | "cancellation" | "pause" | "resume";
  description: string;
  effectiveDate: string;
}

export interface FailedPaymentInfo {
  amount: number;
  currency: string;
  failedAt: string;
  graceEndDate: string;
  reason: string;
}

// --- Plans ---

export interface AvailablePlan {
  code: string;
  name: string;
  description: string;
  monthlyPrice: number;
  annualPrice: number;
  currency: string;
  maxSeats: number;
  features: PlanFeature[];
  isCurrentPlan: boolean;
  isPopular: boolean;
}

export interface PlanFeature {
  name: string;
  included: boolean;
  limit: string | null;
}

export interface ProrationPreview {
  immediateAmount: number;
  creditAmount: number;
  currency: string;
  description: string;
  lines: InvoiceLineItem[];
  appliesImmediately: boolean;
}

export interface CouponValidation {
  valid: boolean;
  code: string;
  name: string | null;
  percentOff: number | null;
  amountOff: number | null;
  currency: string | null;
  duration: "once" | "repeating" | "forever";
  durationInMonths: number | null;
}

// --- Usage ---

export interface UsageItem {
  meterCode: string;
  name: string;
  unitPrice: number;
  currency: string;
  includedQuantity: number;
  usedQuantity: number;
  overageQuantity: number;
  cost: number;
  unit: string;
}

export interface UsagePeriod {
  from: string;
  to: string;
  totalCost: number;
  projectedCost: number;
  currency: string;
  items: UsageItem[];
}

export interface DailyUsagePoint {
  date: string;
  meterCode: string;
  quantity: number;
}

export interface UsageAlert {
  meterCode: string;
  thresholdPercent: number;
  notifyEmail: boolean;
  hardCap: boolean;
}

// --- Invoices ---

export type InvoiceStatus = "paid" | "open" | "past_due" | "void" | "uncollectible" | "draft";

export interface Invoice {
  id: string;
  number: string;
  status: InvoiceStatus;
  issueDate: string;
  dueDate: string | null;
  periodStart: string;
  periodEnd: string;
  /** In minor units */
  amountDue: number;
  amountPaid: number;
  tax: number;
  currency: string;
  pdfUrl: string | null;
  hostedUrl: string | null;
  paymentMethodBrand: string | null;
  paymentMethodLast4: string | null;
  lines: InvoiceLineItem[];
  paymentAttempts: PaymentAttempt[];
  billingAddress: BillingAddress | null;
}

export interface PaymentAttempt {
  id: string;
  status: "succeeded" | "failed" | "pending";
  amount: number;
  currency: string;
  attemptedAt: string;
  failureReason: string | null;
}

export interface InvoiceFilters {
  status?: InvoiceStatus[];
  from?: string;
  to?: string;
  amountMin?: number;
  amountMax?: number;
  search?: string;
}

export interface PaginatedResult<T> {
  items: T[];
  hasMore: boolean;
  cursor: string | null;
  total: number | null;
}

// --- Payment Methods ---

export interface PaymentMethod {
  id: string;
  type: "card" | "us_bank_account" | "sepa_debit";
  brand: string | null;
  last4: string;
  expMonth: number | null;
  expYear: number | null;
  bankName: string | null;
  isDefault: boolean;
  isExpiringSoon: boolean;
  verificationStatus: "verified" | "pending" | "failed" | null;
  createdAt: string;
}

export interface SetupIntentResult {
  clientSecret: string;
}

// --- Billing Details ---

export interface BillingDetails {
  companyName: string;
  emails: string[];
  phone: string | null;
  address: BillingAddress;
  taxId: TaxIdInfo | null;
  poNumber: string | null;
  invoiceMemo: string | null;
  currency: string;
}

export interface BillingAddress {
  line1: string;
  line2: string | null;
  city: string;
  state: string | null;
  postalCode: string;
  country: string;
}

export interface TaxIdInfo {
  type: string;
  value: string;
  verificationStatus: "verified" | "pending" | "unverified";
}

// --- Billing Events ---

export type BillingEventType =
  | "plan_changed"
  | "seats_changed"
  | "payment_succeeded"
  | "payment_failed"
  | "refund_issued"
  | "payment_method_added"
  | "payment_method_removed"
  | "billing_email_changed"
  | "subscription_created"
  | "subscription_canceled"
  | "subscription_reactivated"
  | "coupon_applied"
  | "invoice_finalized";

export type ActorType = "user" | "system" | "platform_admin";

export interface BillingEvent {
  id: string;
  type: BillingEventType;
  description: string;
  actorName: string;
  actorType: ActorType;
  createdAt: string;
  metadata: Record<string, unknown>;
}

// --- Cancellation ---

export interface CancelRequest {
  reason: string;
  feedback: string;
  atPeriodEnd: boolean;
}

export interface RetentionOffer {
  type: "switch_annual" | "pause" | "discount";
  description: string;
  savingsPercent: number | null;
}

// --- Billing Tab type ---

export type BillingTab = "overview" | "plan" | "usage" | "invoices" | "payment-methods" | "billing-details" | "history";
