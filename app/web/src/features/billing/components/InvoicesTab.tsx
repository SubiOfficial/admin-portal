import { useState } from "react";
import {
  Text,
  Spinner,
  Button,
  Badge,
  Input,
  Dialog,
  DialogSurface,
  DialogBody,
  DialogTitle,
  DialogContent,
  Checkbox,
  Popover,
  PopoverTrigger,
  PopoverSurface,
  Tooltip,
} from "@fluentui/react-components";
import { useInvoices, usePayInvoice } from "../api/queries";
import { formatMoney, formatBillingDate, formatBillingDateShort } from "../hooks/useBillingFormat";
import type { Invoice, InvoiceFilters, InvoiceStatus } from "../domain/types";
import { useMediaQuery } from "@/lib/media";

const F = "'IBM Plex Sans', -apple-system, sans-serif";

const T = {
  text: "#1A1D23", textMuted: "#6B6F78", textFaint: "#8A8E96",
  blue: "#1F4FC4", blueTint: "#EEF2FC",
  green: "#2D7A3E", greenTint: "#EAF5EC",
  red: "#B42335", redTint: "#FCEDEE",
  amber: "#D97A2B", amberTint: "#FDF5EC",
  border: "#E6E5E1", divider: "#EFEEEA",
} as const;

const STATUS_STYLE: Record<InvoiceStatus, { bg: string; color: string; label: string }> = {
  paid: { bg: T.greenTint, color: T.green, label: "Paid" },
  open: { bg: T.blueTint, color: T.blue, label: "Open" },
  past_due: { bg: T.redTint, color: T.red, label: "Past Due" },
  void: { bg: "#F3F4F6", color: "#6B7280", label: "Void" },
  uncollectible: { bg: T.amberTint, color: T.amber, label: "Uncollectible" },
  draft: { bg: "#F3F4F6", color: "#6B7280", label: "Draft" },
};

const ALL_STATUSES: InvoiceStatus[] = ["paid", "open", "past_due", "void", "uncollectible", "draft"];

function StatusPill({ status }: { status: InvoiceStatus }) {
  const s = STATUS_STYLE[status] ?? STATUS_STYLE.draft;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", padding: "3px 10px", borderRadius: 99, backgroundColor: s.bg, color: s.color, fontSize: 12, fontWeight: 600, fontFamily: F, whiteSpace: "nowrap" }}>
      {s.label}
    </span>
  );
}

function CardBrandIcon({ brand }: { brand: string | null }) {
  const b = (brand ?? "").toLowerCase();
  const label = b === "visa" ? "Visa" : b === "mastercard" ? "MC" : b === "amex" ? "Amex" : b || "Card";
  return <span style={{ fontSize: 11, fontWeight: 600, color: T.textMuted, fontFamily: F }}>{label}</span>;
}

function SkeletonRow({ columns }: { columns: number }) {
  return (
    <tr>
      {Array.from({ length: columns }).map((_, i) => (
        <td key={i} style={{ padding: "14px 12px" }}>
          <div style={{ height: 14, borderRadius: 4, backgroundColor: "#F0F0F0", width: `${50 + Math.random() * 40}%`, animation: "pulse 1.5s ease-in-out infinite" }} />
        </td>
      ))}
    </tr>
  );
}

function InvoiceDetailDrawer({ invoice, open, onClose }: { invoice: Invoice | null; open: boolean; onClose: () => void }) {
  if (!invoice) return null;
  const ss = STATUS_STYLE[invoice.status] ?? STATUS_STYLE.draft;

  return (
    <Dialog open={open} onOpenChange={(_, d) => { if (!d.open) onClose(); }}>
      <DialogSurface style={{ maxWidth: 560, width: "100%", borderRadius: 16, padding: 0, overflow: "hidden" }}>
        <DialogBody style={{ padding: 0 }}>
          <DialogTitle style={{ padding: "20px 24px 0", fontFamily: F, fontSize: 18, fontWeight: 700, color: T.text, display: "flex", alignItems: "center", gap: 10 }}>
            {invoice.number}
            <StatusPill status={invoice.status} />
          </DialogTitle>
          <DialogContent style={{ padding: "16px 24px 24px", display: "flex", flexDirection: "column", gap: 20 }}>
            {/* Summary */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div>
                <Text style={{ fontSize: 11, color: T.textFaint, fontFamily: F, display: "block", textTransform: "uppercase", letterSpacing: "0.04em" }}>Amount Due</Text>
                <Text style={{ fontSize: 22, fontWeight: 700, color: T.text, fontFamily: F }}>{formatMoney(invoice.amountDue, invoice.currency)}</Text>
              </div>
              <div>
                <Text style={{ fontSize: 11, color: T.textFaint, fontFamily: F, display: "block", textTransform: "uppercase", letterSpacing: "0.04em" }}>Amount Paid</Text>
                <Text style={{ fontSize: 22, fontWeight: 700, color: invoice.amountPaid > 0 ? T.green : T.textMuted, fontFamily: F }}>{formatMoney(invoice.amountPaid, invoice.currency)}</Text>
              </div>
              <div>
                <Text style={{ fontSize: 11, color: T.textFaint, fontFamily: F, display: "block", textTransform: "uppercase", letterSpacing: "0.04em" }}>Issue Date</Text>
                <Text style={{ fontSize: 14, fontWeight: 500, color: T.text, fontFamily: F }}>{formatBillingDate(invoice.issueDate)}</Text>
              </div>
              <div>
                <Text style={{ fontSize: 11, color: T.textFaint, fontFamily: F, display: "block", textTransform: "uppercase", letterSpacing: "0.04em" }}>Due Date</Text>
                <Text style={{ fontSize: 14, fontWeight: 500, color: T.text, fontFamily: F }}>{formatBillingDate(invoice.dueDate)}</Text>
              </div>
            </div>

            {/* Line items */}
            <div>
              <Text style={{ fontSize: 13, fontWeight: 600, color: T.text, fontFamily: F, marginBottom: 8, display: "block" }}>Line Items</Text>
              <div style={{ border: `1px solid ${T.border}`, borderRadius: 10, overflow: "hidden" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontFamily: F, fontSize: 13 }}>
                  <thead>
                    <tr style={{ backgroundColor: "#FAFAFA" }}>
                      <th style={{ padding: "8px 12px", textAlign: "left", fontWeight: 600, color: T.textMuted, fontSize: 11, textTransform: "uppercase" }}>Description</th>
                      <th style={{ padding: "8px 12px", textAlign: "right", fontWeight: 600, color: T.textMuted, fontSize: 11, textTransform: "uppercase" }}>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoice.lines.map((line, idx) => (
                      <tr key={idx} style={{ borderTop: `1px solid ${T.divider}` }}>
                        <td style={{ padding: "10px 12px", color: T.text }}>{line.description}</td>
                        <td style={{ padding: "10px 12px", textAlign: "right", color: T.text, fontWeight: 500, fontVariantNumeric: "tabular-nums" }}>{formatMoney(line.amount, invoice.currency)}</td>
                      </tr>
                    ))}
                    <tr style={{ borderTop: `2px solid ${T.border}` }}>
                      <td style={{ padding: "10px 12px", fontWeight: 700, color: T.text }}>Total</td>
                      <td style={{ padding: "10px 12px", textAlign: "right", fontWeight: 700, color: T.text, fontVariantNumeric: "tabular-nums" }}>{formatMoney(invoice.amountDue, invoice.currency)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Payment attempts */}
            {invoice.paymentAttempts.length > 0 && (
              <div>
                <Text style={{ fontSize: 13, fontWeight: 600, color: T.text, fontFamily: F, marginBottom: 8, display: "block" }}>Payment Attempts</Text>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {invoice.paymentAttempts.map((attempt) => {
                    const isOk = attempt.status === "succeeded";
                    return (
                      <div key={attempt.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", borderRadius: 8, backgroundColor: isOk ? T.greenTint : T.redTint }}>
                        <span style={{ width: 8, height: 8, borderRadius: 99, backgroundColor: isOk ? T.green : T.red, flexShrink: 0 }} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <Text style={{ fontSize: 13, fontWeight: 500, color: isOk ? T.green : T.red, fontFamily: F }}>{isOk ? "Succeeded" : "Failed"}</Text>
                          {attempt.failureReason && <Text style={{ fontSize: 12, color: T.red, fontFamily: F, display: "block" }}>{attempt.failureReason}</Text>}
                        </div>
                        <Text style={{ fontSize: 12, color: T.textMuted, fontFamily: F, whiteSpace: "nowrap" }}>{formatBillingDate(attempt.attemptedAt)}</Text>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Billing address */}
            {invoice.billingAddress && (
              <div>
                <Text style={{ fontSize: 13, fontWeight: 600, color: T.text, fontFamily: F, marginBottom: 4, display: "block" }}>Billing Address</Text>
                <Text style={{ fontSize: 13, color: T.textMuted, fontFamily: F, lineHeight: 1.6 }}>
                  {invoice.billingAddress.line1}
                  {invoice.billingAddress.line2 ? `, ${invoice.billingAddress.line2}` : ""}
                  <br />
                  {invoice.billingAddress.city}, {invoice.billingAddress.state} {invoice.billingAddress.postalCode}
                  <br />
                  {invoice.billingAddress.country}
                </Text>
              </div>
            )}

            {/* Footer actions */}
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", paddingTop: 4 }}>
              <Button
                appearance="secondary"
                data-testid="invoice-drawer-download-pdf"
                onClick={() => invoice.pdfUrl && window.open(invoice.pdfUrl, "_blank")}
                style={{ fontFamily: F }}
              >
                Download PDF
              </Button>
              <Button
                appearance="primary"
                data-testid="invoice-drawer-close"
                onClick={onClose}
                style={{ fontFamily: F }}
              >
                Close
              </Button>
            </div>
          </DialogContent>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
}

function InvoiceCard({ invoice, onView, onPay }: { invoice: Invoice; onView: () => void; onPay: () => void }) {
  const ss = STATUS_STYLE[invoice.status] ?? STATUS_STYLE.draft;
  const payable = invoice.status === "open" || invoice.status === "past_due";
  return (
    <div style={{ padding: "16px 18px", borderRadius: 14, backgroundColor: "#fff", border: `1px solid ${T.border}`, display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Text style={{ fontSize: 14, fontWeight: 600, color: T.text, fontFamily: F }}>{invoice.number}</Text>
        <StatusPill status={invoice.status} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, fontSize: 13, fontFamily: F }}>
        <div>
          <Text style={{ color: T.textFaint, fontSize: 11, display: "block" }}>Issued</Text>
          <Text style={{ color: T.text }}>{formatBillingDateShort(invoice.issueDate)}</Text>
        </div>
        <div>
          <Text style={{ color: T.textFaint, fontSize: 11, display: "block" }}>Due</Text>
          <Text style={{ color: T.text }}>{formatBillingDateShort(invoice.dueDate)}</Text>
        </div>
        <div>
          <Text style={{ color: T.textFaint, fontSize: 11, display: "block" }}>Amount</Text>
          <Text style={{ color: T.text, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{formatMoney(invoice.amountDue, invoice.currency)}</Text>
        </div>
        <div>
          <Text style={{ color: T.textFaint, fontSize: 11, display: "block" }}>Method</Text>
          <Text style={{ color: T.text }}>
            {invoice.paymentMethodBrand ? <><CardBrandIcon brand={invoice.paymentMethodBrand} /> ****{invoice.paymentMethodLast4}</> : "N/A"}
          </Text>
        </div>
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
        <Button size="small" appearance="subtle" data-testid={`invoice-view-${invoice.id}`} onClick={onView} style={{ fontFamily: F, flex: 1 }}>View</Button>
        {payable && <Button size="small" appearance="primary" data-testid={`invoice-pay-${invoice.id}`} onClick={onPay} style={{ fontFamily: F, flex: 1 }}>Pay Now</Button>}
      </div>
    </div>
  );
}

export function InvoicesTab() {
  const wide = useMediaQuery("(min-width: 768px)");
  const [filters, setFilters] = useState<InvoiceFilters>({});
  const [search, setSearch] = useState("");
  const [selectedStatuses, setSelectedStatuses] = useState<InvoiceStatus[]>([]);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const effectiveFilters: InvoiceFilters = {
    ...filters,
    status: selectedStatuses.length > 0 ? selectedStatuses : undefined,
    search: search || undefined,
  };

  const { data, isLoading } = useInvoices(effectiveFilters);
  const payMutation = usePayInvoice();

  const toggleStatus = (s: InvoiceStatus) => {
    setSelectedStatuses((prev) =>
      prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s],
    );
  };

  const handleView = (inv: Invoice) => {
    setSelectedInvoice(inv);
    setDrawerOpen(true);
  };

  const handlePay = (inv: Invoice) => {
    if (confirm(`Pay ${formatMoney(inv.amountDue, inv.currency)} for invoice ${inv.number}?`)) {
      payMutation.mutate(inv.id);
    }
  };

  const handleCopyLink = (inv: Invoice) => {
    void navigator.clipboard.writeText(inv.hostedUrl ?? `invoice:${inv.id}`);
  };

  const invoices = data?.items ?? [];
  const total = data?.total ?? 0;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, fontFamily: F }}>
      {/* Filter bar */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
        {/* Status filter */}
        <Popover withArrow>
          <PopoverTrigger>
            <Button appearance="outline" size="small" data-testid="invoice-filter-status" style={{ fontFamily: F }}>
              Status{selectedStatuses.length > 0 ? ` (${selectedStatuses.length})` : ""}
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" style={{ marginLeft: 4 }}><path d="M3 4.5l3 3 3-3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </Button>
          </PopoverTrigger>
          <PopoverSurface style={{ padding: "8px 4px", minWidth: 160 }}>
            {ALL_STATUSES.map((s) => (
              <div key={s} style={{ padding: "2px 8px" }}>
                <Checkbox
                  checked={selectedStatuses.includes(s)}
                  onChange={() => toggleStatus(s)}
                  label={<span style={{ fontFamily: F, fontSize: 13 }}>{STATUS_STYLE[s].label}</span>}
                />
              </div>
            ))}
            {selectedStatuses.length > 0 && (
              <div style={{ padding: "4px 8px", borderTop: `1px solid ${T.divider}`, marginTop: 4 }}>
                <Button size="small" appearance="subtle" onClick={() => setSelectedStatuses([])} style={{ fontFamily: F, width: "100%", fontSize: 12 }}>Clear all</Button>
              </div>
            )}
          </PopoverSurface>
        </Popover>

        {/* Search */}
        <Input
          placeholder="Search invoice number..."
          value={search}
          onChange={(_, d) => setSearch(d.value)}
          size="small"
          data-testid="invoice-search"
          style={{ fontFamily: F, minWidth: 200, flex: wide ? undefined : 1 }}
          contentBefore={
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={T.textFaint} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
          }
        />

        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 6 }}>
          <Text style={{ fontSize: 12, color: T.textFaint, fontFamily: F }}>{total} invoice{total !== 1 ? "s" : ""}</Text>
        </div>
      </div>

      {/* Loading */}
      {isLoading && (
        <div style={{ border: `1px solid ${T.border}`, borderRadius: 14, overflow: "hidden", backgroundColor: "#fff" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <tbody>
              {Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} columns={8} />)}
            </tbody>
          </table>
        </div>
      )}

      {/* Empty */}
      {!isLoading && invoices.length === 0 && (
        <div style={{ padding: "60px 24px", textAlign: "center", backgroundColor: "#fff", borderRadius: 14, border: `1px solid ${T.border}` }}>
          <div style={{ width: 56, height: 56, borderRadius: 14, backgroundColor: T.blueTint, display: "grid", placeItems: "center", margin: "0 auto 16px" }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={T.blue} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
          </div>
          <Text style={{ fontSize: 16, fontWeight: 600, color: T.text, fontFamily: F, display: "block", marginBottom: 6 }}>No invoices yet</Text>
          <Text style={{ fontSize: 13, color: T.textMuted, fontFamily: F }}>Your first invoice will be generated at the end of your billing period.</Text>
        </div>
      )}

      {/* Responsive: stacked cards on mobile */}
      {!isLoading && invoices.length > 0 && !wide && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {invoices.map((inv) => (
            <InvoiceCard key={inv.id} invoice={inv} onView={() => handleView(inv)} onPay={() => handlePay(inv)} />
          ))}
        </div>
      )}

      {/* Desktop table */}
      {!isLoading && invoices.length > 0 && wide && (
        <div style={{ border: `1px solid ${T.border}`, borderRadius: 14, overflow: "hidden", backgroundColor: "#fff" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontFamily: F, fontSize: 13 }}>
            <thead>
              <tr style={{ backgroundColor: "#FAFAFA" }}>
                <th style={{ ...thStyle }}>Invoice #</th>
                <th style={{ ...thStyle }}>Issue Date</th>
                <th style={{ ...thStyle }}>Due Date</th>
                <th style={{ ...thStyle }}>Period</th>
                <th style={{ ...thStyle, textAlign: "right" }}>Amount</th>
                <th style={{ ...thStyle, textAlign: "right" }}>Tax</th>
                <th style={{ ...thStyle }}>Status</th>
                <th style={{ ...thStyle }}>Method</th>
                <th style={{ ...thStyle, textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((inv) => {
                const payable = inv.status === "open" || inv.status === "past_due";
                return (
                  <tr key={inv.id} style={{ borderTop: `1px solid ${T.divider}`, cursor: "pointer" }} onClick={() => handleView(inv)}>
                    <td style={{ ...tdStyle, fontWeight: 600, color: T.blue }}>{inv.number}</td>
                    <td style={{ ...tdStyle }}>{formatBillingDateShort(inv.issueDate)}</td>
                    <td style={{ ...tdStyle }}>{formatBillingDateShort(inv.dueDate)}</td>
                    <td style={{ ...tdStyle, color: T.textMuted, fontSize: 12 }}>{formatBillingDateShort(inv.periodStart)} - {formatBillingDateShort(inv.periodEnd)}</td>
                    <td style={{ ...tdStyle, textAlign: "right", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{formatMoney(inv.amountDue, inv.currency)}</td>
                    <td style={{ ...tdStyle, textAlign: "right", color: T.textMuted, fontVariantNumeric: "tabular-nums" }}>{formatMoney(inv.tax, inv.currency)}</td>
                    <td style={{ ...tdStyle }}><StatusPill status={inv.status} /></td>
                    <td style={{ ...tdStyle }}>
                      {inv.paymentMethodBrand ? (
                        <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                          <CardBrandIcon brand={inv.paymentMethodBrand} />
                          <span style={{ color: T.textMuted }}>****{inv.paymentMethodLast4}</span>
                        </span>
                      ) : (
                        <span style={{ color: T.textFaint }}>N/A</span>
                      )}
                    </td>
                    <td style={{ ...tdStyle, textAlign: "right" }}>
                      <div style={{ display: "flex", justifyContent: "flex-end", gap: 4 }} onClick={(e) => e.stopPropagation()}>
                        <Tooltip content="View details" relationship="label">
                          <Button
                            size="small"
                            appearance="subtle"
                            data-testid={`invoice-view-${inv.id}`}
                            onClick={() => handleView(inv)}
                            icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>}
                          />
                        </Tooltip>
                        <Tooltip content="Download PDF" relationship="label">
                          <Button
                            size="small"
                            appearance="subtle"
                            data-testid={`invoice-download-${inv.id}`}
                            onClick={() => inv.pdfUrl && window.open(inv.pdfUrl, "_blank")}
                            icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>}
                          />
                        </Tooltip>
                        {payable && (
                          <Tooltip content="Pay now" relationship="label">
                            <Button
                              size="small"
                              appearance="primary"
                              data-testid={`invoice-pay-${inv.id}`}
                              onClick={() => handlePay(inv)}
                              style={{ fontFamily: F, fontSize: 12 }}
                            >
                              Pay
                            </Button>
                          </Tooltip>
                        )}
                        <Tooltip content="Copy link" relationship="label">
                          <Button
                            size="small"
                            appearance="subtle"
                            data-testid={`invoice-copy-${inv.id}`}
                            onClick={() => handleCopyLink(inv)}
                            icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>}
                          />
                        </Tooltip>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination info */}
      {!isLoading && data && data.hasMore && (
        <div style={{ display: "flex", justifyContent: "center", paddingTop: 4 }}>
          <Button appearance="subtle" data-testid="invoice-load-more" style={{ fontFamily: F, color: T.blue }}>Load more invoices</Button>
        </div>
      )}

      {/* Detail drawer */}
      <InvoiceDetailDrawer invoice={selectedInvoice} open={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </div>
  );
}

const thStyle: React.CSSProperties = {
  padding: "10px 12px",
  textAlign: "left",
  fontWeight: 600,
  color: "#6B6F78",
  fontSize: 11,
  textTransform: "uppercase",
  letterSpacing: "0.04em",
  fontFamily: "'IBM Plex Sans', -apple-system, sans-serif",
  whiteSpace: "nowrap",
};

const tdStyle: React.CSSProperties = {
  padding: "12px 12px",
  color: "#1A1D23",
  fontFamily: "'IBM Plex Sans', -apple-system, sans-serif",
  whiteSpace: "nowrap",
};
