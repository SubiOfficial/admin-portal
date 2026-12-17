import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getBillingAdapter } from "../adapters";
import type { BillingDetails, CancelRequest, InvoiceFilters, UsageAlert } from "../domain/types";

const K = {
  summary: ["billing", "summary"] as const,
  plans: ["billing", "plans"] as const,
  invoices: (filters: InvoiceFilters, cursor?: string) => ["billing", "invoices", filters, cursor] as const,
  invoice: (id: string) => ["billing", "invoice", id] as const,
  paymentMethods: ["billing", "payment-methods"] as const,
  billingDetails: ["billing", "details"] as const,
  events: (type?: string, cursor?: string) => ["billing", "events", type, cursor] as const,
  usage: (from: string, to: string) => ["billing", "usage", from, to] as const,
  dailyUsage: (from: string, to: string, meter?: string) => ["billing", "daily-usage", from, to, meter] as const,
  usageAlerts: ["billing", "usage-alerts"] as const,
};

// --- Queries ---

export function useBillingSummary() {
  return useQuery({
    queryKey: K.summary,
    queryFn: () => getBillingAdapter().getSummary(),
    staleTime: 30_000,
  });
}

export function usePlans() {
  return useQuery({
    queryKey: K.plans,
    queryFn: () => getBillingAdapter().getPlans(),
    staleTime: 60_000,
  });
}

export function useInvoices(filters: InvoiceFilters, cursor?: string, limit?: number) {
  return useQuery({
    queryKey: K.invoices(filters, cursor),
    queryFn: () => getBillingAdapter().getInvoices(filters, cursor, limit),
    staleTime: 30_000,
  });
}

export function useInvoice(id: string) {
  return useQuery({
    queryKey: K.invoice(id),
    queryFn: () => getBillingAdapter().getInvoice(id),
    enabled: !!id,
  });
}

export function usePaymentMethods() {
  return useQuery({
    queryKey: K.paymentMethods,
    queryFn: () => getBillingAdapter().getPaymentMethods(),
    staleTime: 30_000,
  });
}

export function useBillingDetails() {
  return useQuery({
    queryKey: K.billingDetails,
    queryFn: () => getBillingAdapter().getBillingDetails(),
    staleTime: 60_000,
  });
}

export function useBillingEvents(type?: string, cursor?: string, limit?: number) {
  return useQuery({
    queryKey: K.events(type, cursor),
    queryFn: () => getBillingAdapter().getEvents(type, cursor, limit),
    staleTime: 30_000,
  });
}

export function useUsage(from: string, to: string) {
  return useQuery({
    queryKey: K.usage(from, to),
    queryFn: () => getBillingAdapter().getUsage(from, to),
    staleTime: 60_000,
    enabled: !!from && !!to,
  });
}

export function useDailyUsage(from: string, to: string, meter?: string) {
  return useQuery({
    queryKey: K.dailyUsage(from, to, meter),
    queryFn: () => getBillingAdapter().getDailyUsage(from, to, meter),
    staleTime: 60_000,
    enabled: !!from && !!to,
  });
}

export function useUsageAlerts() {
  return useQuery({
    queryKey: K.usageAlerts,
    queryFn: () => getBillingAdapter().getUsageAlerts(),
    staleTime: 60_000,
  });
}

// --- Mutations ---

export function useChangePlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: { planCode: string; interval: string; seats: number; idempotencyKey: string }) =>
      getBillingAdapter().changePlan(p.planCode, p.interval, p.seats, p.idempotencyKey),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["billing"] }); },
  });
}

export function usePreviewPlanChange() {
  return useMutation({
    mutationFn: (p: { planCode: string; interval: string; seats: number }) =>
      getBillingAdapter().previewPlanChange(p.planCode, p.interval, p.seats),
  });
}

export function useCancelSubscription() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (req: CancelRequest) => getBillingAdapter().cancelSubscription(req),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["billing"] }); },
  });
}

export function useReactivateSubscription() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => getBillingAdapter().reactivateSubscription(),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["billing"] }); },
  });
}

export function useValidateCoupon() {
  return useMutation({
    mutationFn: (code: string) => getBillingAdapter().validateCoupon(code),
  });
}

export function useSetDefaultPaymentMethod() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => getBillingAdapter().setDefaultPaymentMethod(id),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: K.paymentMethods }); void qc.invalidateQueries({ queryKey: K.summary }); },
  });
}

export function useRemovePaymentMethod() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => getBillingAdapter().removePaymentMethod(id),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: K.paymentMethods }); },
  });
}

export function useUpdateBillingDetails() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (details: Partial<BillingDetails>) => getBillingAdapter().updateBillingDetails(details),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: K.billingDetails }); void qc.invalidateQueries({ queryKey: K.summary }); },
  });
}

export function useUpdateUsageAlerts() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (alerts: UsageAlert[]) => getBillingAdapter().updateUsageAlerts(alerts),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: K.usageAlerts }); },
  });
}

export function usePayInvoice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => getBillingAdapter().payInvoice(id),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["billing"] }); },
  });
}

export function useCreatePortalSession() {
  return useMutation({
    mutationFn: () => getBillingAdapter().createPortalSession(),
  });
}
