export const billingFeatures = {
  enableBackupPaymentMethod: false,
  allowImmediateCancel: false,
  enablePause: false,
  enableAddons: true,
  enableCoupons: true,
  enableUsageAlerts: true,
  enableHardSpendingCap: false,
  enableBulkInvoiceDownload: true,
  enableBankTransfer: true,
  reauthMode: "confirm" as "confirm" | "password",
  scenarioSwitcher: true,
} as const;

export type BillingFeatures = typeof billingFeatures;
