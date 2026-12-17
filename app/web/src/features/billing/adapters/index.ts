import type { BillingAdapter } from "./BillingAdapter";
import { MockBillingAdapter } from "./MockBillingAdapter";
import { billingApiConfig } from "../config/billing.api.config";

let instance: BillingAdapter | null = null;

export function getBillingAdapter(): BillingAdapter {
  if (instance) return instance;
  switch (billingApiConfig.provider) {
    case "mock":
      instance = new MockBillingAdapter();
      break;
    case "stripe":
    case "custom":
      // StripeDirectAdapter and CustomApiAdapter will be added when real APIs are connected.
      // For now, fall back to mock.
      instance = new MockBillingAdapter();
      break;
  }
  return instance;
}
