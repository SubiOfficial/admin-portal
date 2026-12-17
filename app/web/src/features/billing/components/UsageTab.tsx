import { Text, Spinner, Button, Badge } from "@fluentui/react-components";
import { useState, useMemo } from "react";
import { useUsage, useDailyUsage } from "../api/queries";
import { formatMoney } from "../hooks/useBillingFormat";
import type { UsageItem, DailyUsagePoint } from "../domain/types";

const T = {
  text: "#1A1D23", textSec: "#3A3F4A", textMuted: "#6B6F78", textFaint: "#8A8E96",
  blue: "#1F4FC4", blueTint: "#EEF2FC", green: "#2D7A3E", greenTint: "#EAF5EC",
  red: "#B42335", redTint: "#FCEDEE", amber: "#D97A2B", amberTint: "#FDF5EC",
  teal: "#0E7C77", tealTint: "#E9F5F4", border: "#E6E5E1", divider: "#EFEEEA",
  font: "'IBM Plex Sans', -apple-system, sans-serif",
} as const;

type SortKey = "name" | "unitPrice" | "includedQuantity" | "usedQuantity" | "overageQuantity" | "cost";
type SortDir = "asc" | "desc";

function periodDates(offset: number): { from: string; to: string } {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() - offset, 1);
  const end = new Date(now.getFullYear(), now.getMonth() - offset + 1, 0);
  return { from: start.toISOString(), to: end.toISOString() };
}

function ProgressBar({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  const color = pct >= 95 ? T.red : pct >= 75 ? T.amber : T.green;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <div style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: T.divider, overflow: "hidden" }}>
        <div style={{ height: "100%", borderRadius: 3, backgroundColor: color, width: `${pct}%`, transition: "width 0.4s ease-out" }} />
      </div>
      <Text style={{ fontSize: 12, color: T.textFaint, fontFamily: T.font, minWidth: 36, textAlign: "right" }}>{pct}%</Text>
    </div>
  );
}

function DailyChart({ data, meter }: { data: DailyUsagePoint[]; meter: string | null }) {
  const filtered = useMemo(() => {
    const pts = meter ? data.filter((d) => d.meterCode === meter) : data;
    const grouped = new Map<string, number>();
    for (const p of pts) grouped.set(p.date, (grouped.get(p.date) ?? 0) + p.quantity);
    return Array.from(grouped.entries()).map(([date, quantity]) => ({ date, quantity }));
  }, [data, meter]);

  const maxQty = Math.max(1, ...filtered.map((d) => d.quantity));
  const [hovered, setHovered] = useState<number | null>(null);

  if (filtered.length === 0) return <Text style={{ color: T.textMuted, fontFamily: T.font, fontSize: 13 }}>No usage data for chart</Text>;

  const barW = Math.max(6, Math.floor(640 / filtered.length) - 2);
  const chartW = filtered.length * (barW + 2);
  const chartH = 120;

  return (
    <div style={{ position: "relative", overflowX: "auto" }}>
      <svg width={chartW} height={chartH + 24} style={{ display: "block" }}>
        {filtered.map((d, i) => {
          const h = (d.quantity / maxQty) * chartH;
          const x = i * (barW + 2);
          const isHov = hovered === i;
          return (
            <g key={d.date}
              onMouseEnter={() => setHovered(i)}
              onMouseLeave={() => setHovered(null)}
            >
              <rect x={x} y={chartH - h} width={barW} height={h} rx={2}
                fill={isHov ? T.blue : T.blueTint}
                style={{ transition: "fill 0.15s" }}
              />
              {i % 5 === 0 && (
                <text x={x + barW / 2} y={chartH + 14} textAnchor="middle" fontSize={9} fill={T.textFaint}>
                  {d.date.slice(5)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {hovered !== null && filtered[hovered] && (
        <div style={{
          position: "absolute", top: 0, left: hovered * (barW + 2),
          backgroundColor: T.text, color: "#fff", padding: "4px 8px", borderRadius: 6,
          fontSize: 11, fontFamily: T.font, whiteSpace: "nowrap", pointerEvents: "none", zIndex: 2,
          transform: "translateY(-100%)",
        }}>
          {filtered[hovered].date}: {filtered[hovered].quantity.toLocaleString()}
        </div>
      )}
    </div>
  );
}

function MobileCard({ item }: { item: UsageItem }) {
  return (
    <div style={{ padding: "16px 20px", borderRadius: 14, backgroundColor: "#fff", border: `1px solid ${T.border}`, display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Text style={{ fontSize: 15, fontWeight: 600, color: T.text, fontFamily: T.font }}>{item.name}</Text>
        <Text style={{ fontSize: 14, fontWeight: 700, color: T.text, fontFamily: T.font }}>{formatMoney(item.cost, item.currency)}</Text>
      </div>
      <ProgressBar value={item.usedQuantity} max={item.includedQuantity} />
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: T.textMuted, fontFamily: T.font }}>
        <span>{item.usedQuantity.toLocaleString()} / {item.includedQuantity.toLocaleString()} {item.unit}</span>
        <span>Overage: {item.overageQuantity.toLocaleString()}</span>
      </div>
      <Text style={{ fontSize: 12, color: T.textFaint, fontFamily: T.font }}>Unit price: {formatMoney(item.unitPrice, item.currency)}</Text>
    </div>
  );
}

export function UsageTab() {
  const [periodOffset, setPeriodOffset] = useState(0);
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [chartMeter, setChartMeter] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const { from, to } = periodDates(periodOffset);
  const usage = useUsage(from, to);
  const dailyUsage = useDailyUsage(from, to, undefined);

  const sortedItems = useMemo(() => {
    const items = [...(usage.data?.items ?? [])];
    items.sort((a, b) => {
      let cmp = 0;
      if (sortKey === "name") cmp = a.name.localeCompare(b.name);
      else cmp = (a[sortKey] as number) - (b[sortKey] as number);
      return sortDir === "asc" ? cmp : -cmp;
    });
    return items;
  }, [usage.data, sortKey, sortDir]);

  const meterCodes = useMemo(() => Array.from(new Set((usage.data?.items ?? []).map((i) => i.meterCode))), [usage.data]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((d) => d === "asc" ? "desc" : "asc");
    else { setSortKey(key); setSortDir("asc"); }
  }

  function handleExport() {
    setToastMsg("Export started");
    setTimeout(() => setToastMsg(null), 2500);
  }

  if (usage.isLoading) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {[1, 2, 3].map((i) => <div key={i} style={{ height: 60, borderRadius: 14, backgroundColor: T.divider, animation: "pulse 1.5s infinite" }} />)}
      </div>
    );
  }

  if (usage.isError) {
    return (
      <div style={{ padding: "22px 24px", borderRadius: 14, backgroundColor: T.redTint, border: `1px solid ${T.border}` }}>
        <Text style={{ color: T.red, fontFamily: T.font, fontWeight: 600, fontSize: 14 }}>Failed to load usage data</Text>
        <Button appearance="outline" size="small" onClick={() => void usage.refetch()} style={{ marginLeft: 12 }} data-testid="usage-retry">Retry</Button>
      </div>
    );
  }

  const data = usage.data!;
  const isEmpty = data.items.length === 0;

  if (isEmpty) {
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "80px 20px", gap: 12 }}>
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke={T.textFaint} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 3v18h18"/><path d="M7 16l4-8 4 4 5-6"/></svg>
        <Text style={{ fontSize: 16, fontWeight: 600, color: T.text, fontFamily: T.font }}>No usage data yet</Text>
        <Text style={{ fontSize: 13, color: T.textMuted, fontFamily: T.font }}>Usage will appear here once your team starts working.</Text>
      </div>
    );
  }

  const thStyle: React.CSSProperties = { padding: "10px 14px", textAlign: "left", fontSize: 12, fontWeight: 600, color: T.textMuted, fontFamily: T.font, cursor: "pointer", userSelect: "none", borderBottom: `1px solid ${T.divider}`, whiteSpace: "nowrap" };
  const tdStyle: React.CSSProperties = { padding: "12px 14px", fontSize: 13, color: T.text, fontFamily: T.font, borderBottom: `1px solid ${T.divider}` };

  const sortArrow = (key: SortKey) => sortKey === key ? (sortDir === "asc" ? " ↑" : " ↓") : "";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20, fontFamily: T.font }}>
      {/* Period selector + export */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <Button appearance={periodOffset === 0 ? "primary" : "outline"} size="small" onClick={() => setPeriodOffset(0)} data-testid="usage-period-current">Current period</Button>
        <Button appearance={periodOffset === 1 ? "primary" : "outline"} size="small" onClick={() => setPeriodOffset(1)} data-testid="usage-period-previous">Previous period</Button>
        <div style={{ flex: 1 }} />
        <Button appearance="outline" size="small" onClick={handleExport} data-testid="usage-export-csv">Export CSV</Button>
      </div>

      {/* Summary row */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
        <div style={{ padding: "18px 22px", borderRadius: 14, backgroundColor: "#fff", border: `1px solid ${T.border}` }}>
          <Text style={{ fontSize: 12, color: T.textMuted, fontFamily: T.font, display: "block", marginBottom: 4 }}>Total billable usage</Text>
          <Text style={{ fontSize: 24, fontWeight: 700, color: T.text, fontFamily: T.font }}>{formatMoney(data.totalCost, data.currency)}</Text>
        </div>
        <div style={{ padding: "18px 22px", borderRadius: 14, backgroundColor: "#fff", border: `1px solid ${T.border}` }}>
          <Text style={{ fontSize: 12, color: T.textMuted, fontFamily: T.font, display: "block", marginBottom: 4 }}>Projected end-of-period</Text>
          <Text style={{ fontSize: 24, fontWeight: 700, color: T.text, fontFamily: T.font }}>{formatMoney(data.projectedCost, data.currency)}</Text>
        </div>
      </div>

      {/* Metered items table (desktop) */}
      <div className="billing-usage-table" style={{ borderRadius: 14, backgroundColor: "#fff", border: `1px solid ${T.border}`, overflow: "hidden" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <th style={thStyle} onClick={() => toggleSort("name")}>Item{sortArrow("name")}</th>
              <th style={{ ...thStyle, textAlign: "right" }} onClick={() => toggleSort("unitPrice")}>Unit Price{sortArrow("unitPrice")}</th>
              <th style={{ ...thStyle, textAlign: "right" }} onClick={() => toggleSort("includedQuantity")}>Included{sortArrow("includedQuantity")}</th>
              <th style={{ ...thStyle, textAlign: "right" }} onClick={() => toggleSort("usedQuantity")}>Used{sortArrow("usedQuantity")}</th>
              <th style={thStyle}>Progress</th>
              <th style={{ ...thStyle, textAlign: "right" }} onClick={() => toggleSort("overageQuantity")}>Overage{sortArrow("overageQuantity")}</th>
              <th style={{ ...thStyle, textAlign: "right" }} onClick={() => toggleSort("cost")}>Cost{sortArrow("cost")}</th>
            </tr>
          </thead>
          <tbody>
            {sortedItems.map((item) => (
              <tr key={item.meterCode}>
                <td style={tdStyle}><Text style={{ fontWeight: 600 }}>{item.name}</Text></td>
                <td style={{ ...tdStyle, textAlign: "right" }}>{formatMoney(item.unitPrice, item.currency)}/{item.unit}</td>
                <td style={{ ...tdStyle, textAlign: "right" }}>{item.includedQuantity.toLocaleString()}</td>
                <td style={{ ...tdStyle, textAlign: "right" }}>{item.usedQuantity.toLocaleString()}</td>
                <td style={{ ...tdStyle, minWidth: 120 }}><ProgressBar value={item.usedQuantity} max={item.includedQuantity} /></td>
                <td style={{ ...tdStyle, textAlign: "right" }}>{item.overageQuantity.toLocaleString()}</td>
                <td style={{ ...tdStyle, textAlign: "right", fontWeight: 600 }}>{formatMoney(item.cost, item.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards (hidden on desktop via inline media check not possible — rendered always, hidden via CSS class) */}
      <div className="billing-usage-mobile" style={{ display: "none", flexDirection: "column", gap: 10 }}>
        {sortedItems.map((item) => <MobileCard key={item.meterCode} item={item} />)}
      </div>

      {/* Daily usage chart */}
      <div style={{ padding: "22px 24px", borderRadius: 14, backgroundColor: "#fff", border: `1px solid ${T.border}` }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
          <Text style={{ fontSize: 15, fontWeight: 600, color: T.text, fontFamily: T.font }}>Daily Usage</Text>
          <select
            value={chartMeter ?? ""}
            onChange={(e) => setChartMeter(e.target.value || null)}
            style={{ padding: "4px 10px", borderRadius: 8, border: `1px solid ${T.border}`, fontSize: 12, fontFamily: T.font, color: T.text, backgroundColor: "#fff" }}
            data-testid="usage-chart-meter-filter"
          >
            <option value="">All items</option>
            {meterCodes.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
        {dailyUsage.isLoading ? <Spinner size="small" /> : dailyUsage.data ? <DailyChart data={dailyUsage.data} meter={chartMeter} /> : null}
      </div>

      {/* Toast */}
      {toastMsg && (
        <div style={{
          position: "fixed", bottom: 24, right: 24, padding: "10px 20px", borderRadius: 10,
          backgroundColor: T.text, color: "#fff", fontSize: 13, fontFamily: T.font, zIndex: 100,
          animation: "fadeIn 0.2s ease-out",
        }}>
          {toastMsg}
        </div>
      )}

      <style>{`
        @media (max-width: 768px) {
          .billing-usage-table { display: none !important; }
          .billing-usage-mobile { display: flex !important; }
        }
      `}</style>
    </div>
  );
}
