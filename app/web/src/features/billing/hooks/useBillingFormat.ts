// Money and date formatting for billing. All amounts are in minor units (cents).

const formatters = new Map<string, Intl.NumberFormat>();

function getFormatter(currency: string): Intl.NumberFormat {
  if (!formatters.has(currency)) {
    formatters.set(currency, new Intl.NumberFormat("en-US", { style: "currency", currency, minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  }
  return formatters.get(currency)!;
}

export function formatMoney(minorUnits: number, currency = "USD"): string {
  return getFormatter(currency).format(minorUnits / 100);
}

export function formatMoneyCompact(minorUnits: number, currency = "USD"): string {
  const major = minorUnits / 100;
  if (major >= 1000) {
    return `$${(major / 1000).toFixed(major % 1000 === 0 ? 0 : 1)}k`;
  }
  return getFormatter(currency).format(major);
}

export function formatBillingDate(iso: string | null | undefined): string {
  if (!iso) return "N/A";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Invalid date";
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(d);
}

export function formatBillingDateShort(iso: string | null | undefined): string {
  if (!iso) return "N/A";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Invalid";
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(d);
}

export function daysUntil(iso: string): number {
  return Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000));
}

export function formatPercent(value: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.round((value / total) * 100));
}
