import type {
  AvailablePlan,
  BillingDetails,
  BillingEvent,
  BillingSummary,
  BillingTab,
  CancelRequest,
  CouponValidation,
  DailyUsagePoint,
  Invoice,
  InvoiceFilters,
  PaginatedResult,
  PaymentMethod,
  ProrationPreview,
  RetentionOffer,
  SetupIntentResult,
  UsageAlert,
  UsagePeriod,
} from "../domain/types";

export interface BillingAdapter {
  // Overview
  getSummary(): Promise<BillingSummary>;

  // Plans
  getPlans(): Promise<AvailablePlan[]>;
  previewPlanChange(planCode: string, interval: string, seats: number): Promise<ProrationPreview>;
  changePlan(planCode: string, interval: string, seats: number, idempotencyKey: string): Promise<void>;
  cancelSubscription(request: CancelRequest): Promise<void>;
  reactivateSubscription(): Promise<void>;
  validateCoupon(code: string): Promise<CouponValidation>;
  getRetentionOffers(): Promise<RetentionOffer[]>;

  // Usage
  getUsage(from: string, to: string): Promise<UsagePeriod>;
  getDailyUsage(from: string, to: string, meterCode?: string): Promise<DailyUsagePoint[]>;
  getUsageAlerts(): Promise<UsageAlert[]>;
  updateUsageAlerts(alerts: UsageAlert[]): Promise<void>;

  // Invoices
  getInvoices(filters: InvoiceFilters, cursor?: string, limit?: number): Promise<PaginatedResult<Invoice>>;
  getInvoice(id: string): Promise<Invoice>;
  payInvoice(id: string): Promise<void>;
  getInvoicePdfUrl(id: string): Promise<string>;

  // Payment Methods
  getPaymentMethods(): Promise<PaymentMethod[]>;
  createSetupIntent(): Promise<SetupIntentResult>;
  setDefaultPaymentMethod(id: string): Promise<void>;
  removePaymentMethod(id: string): Promise<void>;

  // Billing Details
  getBillingDetails(): Promise<BillingDetails>;
  updateBillingDetails(details: Partial<BillingDetails>): Promise<BillingDetails>;

  // Events / History
  getEvents(type?: string, cursor?: string, limit?: number): Promise<PaginatedResult<BillingEvent>>;

  // Stripe Customer Portal (fallback)
  createPortalSession(): Promise<{ url: string }>;
}
