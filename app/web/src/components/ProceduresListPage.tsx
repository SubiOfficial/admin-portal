import { useMemo, useState } from "react";

const T = {
  bg: "#F7F7F5", cardBg: "#FFFFFF", border: "#E6E5E1", divider: "#EFEEEA", rowDivider: "#F1F0EC",
  headerBg: "#FAFAF8", inputBorder: "#DAD9D4",
  text: "#1A1D23", textSec: "#3A3F4A", muted: "#6B6F78", faint: "#8A8E96",
  blue: "#1F4FC4", blueTint: "#EEF2FC",
  green: "#2D7A3E", greenTint: "#EAF5EC",
  amber: "#8A4B08", amberTint: "#FDF3E4", amberWarn: "#D97A2B",
  purple: "#6941C6", purpleTint: "#F2EEFB",
  greyTint: "#F4F3F0",
  font: "'IBM Plex Sans', -apple-system, sans-serif",
  mono: "'IBM Plex Mono', monospace",
} as const;

const STATUS_PILL: Record<string, { bg: string; color: string; label: string }> = {
  PUBLISHED: { bg: T.greenTint, color: T.green, label: "Published" },
  DRAFT: { bg: T.greyTint, color: T.textSec, label: "Draft" },
  PENDING_APPROVAL: { bg: T.amberTint, color: T.amber, label: "Pending approval" },
  PendingApproval: { bg: T.amberTint, color: T.amber, label: "Pending approval" },
  Published: { bg: T.greenTint, color: T.green, label: "Published" },
  Draft: { bg: T.greyTint, color: T.textSec, label: "Draft" },
  ARCHIVED: { bg: T.greyTint, color: T.faint, label: "Archived" },
};

const CAT_STYLE: Record<string, { color: string; bg: string }> = {
  Maintenance: { color: T.blue, bg: T.blueTint },
  Quality: { color: T.purple, bg: T.purpleTint },
  Operational: { color: T.green, bg: T.greenTint },
  Safety: { color: T.amberWarn, bg: T.amberTint },
};

const TAB_ORDER = ["ALL", "PUBLISHED", "DRAFT", "PENDING_APPROVAL"] as const;
const TAB_LABELS: Record<string, string> = { ALL: "All", PUBLISHED: "Published", DRAFT: "Draft", PENDING_APPROVAL: "Pending approval" };
const PAGE_SIZE = 8;

interface ProcItem {
  id: string; title: string; templateId?: string; status: string;
  category?: string | null; assetName?: string | null; updatedAt: string;
  createdByName?: string; version?: string | null;
}

function getInitials(name: string): { text: string; bg: string; color: string } {
  if (!name) return { text: "?", bg: T.greyTint, color: T.textSec };
  if (name.includes("Op1") || name.includes("Orgadmin")) return { text: "AO", bg: "#F3DCCB", color: "#7A3410" };
  if (name.includes("Op2")) return { text: "A2", bg: "#DCE6FB", color: "#1F3F8F" };
  if (name.includes("Sup") || name.toLowerCase().includes("subramani")) return { text: "SR", bg: "#E3F1E6", color: "#22603A" };
  if (name.toLowerCase().includes("priyanka")) return { text: "PR", bg: "#DCE6FB", color: "#1F3F8F" };
  const parts = name.split(/\s+/);
  return { text: (parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? ""), bg: T.greyTint, color: T.textSec };
}

function relTime(iso: string): { main: string; sub: string } {
  const d = new Date(iso);
  const diff = Math.floor((Date.now() - d.getTime()) / 86400000);
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const date = d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  if (diff < 1) return { main: "Today", sub: time };
  if (diff === 1) return { main: "Yesterday", sub: time };
  if (diff < 7) return { main: `${diff} days ago`, sub: date };
  return { main: date, sub: "" };
}

export function ProceduresListPage({ items, isLoading, orgName, onOpen, title = "Procedures" }: {
  items: ProcItem[]; isLoading: boolean; orgName?: string; onOpen: (item: ProcItem) => void; title?: string;
}) {
  const [tab, setTab] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("");
  const [page, setPage] = useState(1);

  const counts = useMemo(() => {
    const c: Record<string, number> = { ALL: items.length };
    items.forEach((i) => { c[i.status] = (c[i.status] ?? 0) + 1; });
    return c;
  }, [items]);

  const categories = useMemo(() => {
    const s = new Set<string>();
    items.forEach((i) => { if (i.category) s.add(i.category); });
    return Array.from(s).sort();
  }, [items]);

  const published = counts.PUBLISHED ?? counts.Published ?? 0;
  const draft = counts.DRAFT ?? counts.Draft ?? 0;
  const pending = (counts.PENDING_APPROVAL ?? 0) + (counts.PendingApproval ?? 0);
  const total = items.length;
  const pubPct = total > 0 ? (published / total) * 100 : 0;
  const draftPct = total > 0 ? (draft / total) * 100 : 0;

  const filtered = useMemo(() => {
    let list = items;
    if (tab !== "ALL") list = list.filter((i) => i.status === tab || (tab === "PENDING_APPROVAL" && i.status === "PendingApproval"));
    if (catFilter) list = list.filter((i) => i.category === catFilter);
    if (search) {
      const q = search.toLowerCase();
      list = list.filter((i) => i.title.toLowerCase().includes(q) || (i.templateId ?? "").toLowerCase().includes(q) || (i.category ?? "").toLowerCase().includes(q) || (i.assetName ?? "").toLowerCase().includes(q));
    }
    return list;
  }, [items, tab, search, catFilter]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const pageNums = useMemo(() => {
    const nums: (number | "...")[] = [];
    for (let i = 1; i <= totalPages; i++) {
      if (i <= 3 || i === totalPages || Math.abs(i - page) <= 1) nums.push(i);
      else if (nums[nums.length - 1] !== "...") nums.push("...");
    }
    return nums;
  }, [totalPages, page]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px", fontFamily: T.font }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "12px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
          <div style={{ width: "48px", height: "48px", borderRadius: "12px", backgroundColor: T.blueTint, display: "grid", placeItems: "center", flexShrink: 0 }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={T.blue} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
          </div>
          <div>
            <div style={{ fontSize: "13px", color: T.muted }}>{orgName ?? "AiQMate Test Org"} · Work</div>
            <h1 style={{ fontSize: "28px", fontWeight: 600, color: T.text, margin: 0, letterSpacing: "-0.02em", fontFamily: T.font }}>{title}</h1>
          </div>
        </div>
        <div style={{ display: "flex", gap: "8px" }}>
          <button style={{ height: "40px", padding: "0 16px", border: `1px solid ${T.inputBorder}`, borderRadius: "8px", backgroundColor: T.cardBg, fontSize: "13px", color: T.textSec, cursor: "pointer", display: "flex", alignItems: "center", gap: "6px", fontFamily: T.font }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
            Import
          </button>
          <button style={{ height: "40px", padding: "0 16px", border: "none", borderRadius: "8px", backgroundColor: T.blue, color: "#fff", fontSize: "13px", fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: "6px", fontFamily: T.font }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            New procedure
          </button>
        </div>
      </div>
      <div style={{ fontSize: "14px", color: T.muted }}>Procedures of your organisation. Open one to see its details and attributes.</div>

      {/* Summary */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "14px" }}>
        <div style={{ padding: "16px 18px", border: `1px solid ${T.border}`, borderRadius: "12px", backgroundColor: T.cardBg }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "4px" }}>
            <div style={{ width: "40px", height: "40px", borderRadius: "10px", backgroundColor: T.blueTint, display: "grid", placeItems: "center" }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={T.blue} strokeWidth="1.6" strokeLinecap="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
            </div>
            <div><div style={{ fontSize: "13px", color: T.muted }}>Total procedures</div><div style={{ fontSize: "24px", fontWeight: 600, color: T.text, fontVariantNumeric: "tabular-nums" }}>{total}</div></div>
          </div>
          <div style={{ display: "flex", gap: "2px", height: "6px", borderRadius: "3px", overflow: "hidden", margin: "8px 0 6px" }}>
            <div style={{ width: `${pubPct}%`, backgroundColor: T.green, borderRadius: "3px" }} />
            <div style={{ width: `${draftPct}%`, backgroundColor: T.faint, borderRadius: "3px" }} />
            <div style={{ flex: 1, backgroundColor: T.amberWarn, borderRadius: "3px" }} />
          </div>
          <div style={{ fontSize: "12px", color: T.muted }}>{published} live · {draft} draft · {pending} waiting</div>
        </div>
        <div style={{ padding: "16px 18px", border: `1px solid ${T.border}`, borderRadius: "12px", backgroundColor: T.cardBg }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div style={{ width: "40px", height: "40px", borderRadius: "10px", backgroundColor: T.greenTint, display: "grid", placeItems: "center" }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={T.green} strokeWidth="1.6" strokeLinecap="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
            </div>
            <div><div style={{ fontSize: "13px", color: T.muted }}>Published</div><div style={{ fontSize: "24px", fontWeight: 600, color: T.text, fontVariantNumeric: "tabular-nums" }}>{published}</div></div>
          </div>
          <div style={{ fontSize: "12px", color: T.muted, marginTop: "6px" }}>{total > 0 ? Math.round(pubPct) : 0}% of library is live</div>
        </div>
        <div style={{ padding: "16px 18px", border: `1px solid ${T.border}`, borderRadius: "12px", backgroundColor: T.cardBg }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div style={{ width: "40px", height: "40px", borderRadius: "10px", backgroundColor: T.greyTint, display: "grid", placeItems: "center" }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={T.faint} strokeWidth="1.6" strokeLinecap="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
            </div>
            <div><div style={{ fontSize: "13px", color: T.muted }}>Draft</div><div style={{ fontSize: "24px", fontWeight: 600, color: T.text, fontVariantNumeric: "tabular-nums" }}>{draft}</div></div>
          </div>
          <div style={{ fontSize: "12px", color: T.muted, marginTop: "6px" }}>Editable, not yet published</div>
        </div>
        <div style={{ padding: "16px 18px", border: `1px solid ${T.border}`, borderRadius: "12px", backgroundColor: T.cardBg }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div style={{ width: "40px", height: "40px", borderRadius: "10px", backgroundColor: T.amberTint, display: "grid", placeItems: "center" }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={T.amber} strokeWidth="1.6" strokeLinecap="round"><path d="M5 22h14"/><path d="M5 2h14"/><path d="M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22"/><path d="M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"/></svg>
            </div>
            <div><div style={{ fontSize: "13px", color: T.muted }}>Pending approval</div><div style={{ fontSize: "24px", fontWeight: 600, color: T.text, fontVariantNumeric: "tabular-nums" }}>{pending}</div></div>
          </div>
          <div style={{ fontSize: "12px", color: T.blue, fontWeight: 500, marginTop: "6px", cursor: "pointer" }} onClick={() => setTab("PENDING_APPROVAL")}>Review now →</div>
        </div>
      </div>

      {/* Table Card */}
      <div style={{ border: `1px solid ${T.border}`, borderRadius: "12px", backgroundColor: T.cardBg, overflow: "hidden" }}>
        {/* Tabs */}
        <div style={{ display: "flex", gap: 0, padding: "6px 20px 0", borderBottom: `1px solid ${T.divider}`, overflowX: "auto" }}>
          {TAB_ORDER.map((key) => {
            const count = key === "PENDING_APPROVAL" ? pending : (counts[key] ?? 0);
            const active = tab === key;
            return (
              <button key={key} onClick={() => { setTab(key); setPage(1); }} style={{
                display: "flex", alignItems: "center", gap: "6px", padding: "10px 14px", cursor: "pointer",
                fontSize: "13px", fontWeight: active ? 600 : 400, color: active ? T.text : T.muted,
                borderBottom: active ? `2px solid ${T.blue}` : "2px solid transparent",
                backgroundColor: "transparent", border: "none", borderBottomStyle: "solid", fontFamily: T.font,
              }}>
                {TAB_LABELS[key]}
                <span style={{ padding: "1px 7px", borderRadius: "99px", fontSize: "11px", fontWeight: 600, fontVariantNumeric: "tabular-nums", backgroundColor: active ? T.blueTint : T.greyTint, color: active ? T.blue : T.muted }}>{count}</span>
              </button>
            );
          })}
        </div>

        {/* Toolbar */}
        <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "14px 20px", flexWrap: "wrap" }}>
          <div style={{ position: "relative", flex: "1 1 280px", maxWidth: "360px" }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.faint} strokeWidth="1.6" strokeLinecap="round" style={{ position: "absolute", left: "12px", top: "11px" }}><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search by title, asset, code or category" style={{ width: "100%", height: "38px", border: `1px solid ${T.inputBorder}`, borderRadius: "8px", padding: "0 12px 0 36px", fontSize: "13px", color: T.text, fontFamily: T.font, boxSizing: "border-box" }} />
          </div>
          <select value={catFilter} onChange={(e) => { setCatFilter(e.target.value); setPage(1); }} style={{ height: "38px", padding: "0 28px 0 12px", border: `1px solid ${T.inputBorder}`, borderRadius: "8px", fontSize: "13px", color: catFilter ? T.blue : T.textSec, fontFamily: T.font, backgroundColor: T.cardBg, appearance: "none", backgroundImage: `url("data:image/svg+xml,%3Csvg width='10' height='6' viewBox='0 0 10 6' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M1 1l4 4 4-4' stroke='%238A8E96' stroke-width='1.4' stroke-linecap='round'/%3E%3C/svg%3E")`, backgroundRepeat: "no-repeat", backgroundPosition: "right 10px center", cursor: "pointer" }}>
            <option value="">All categories</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <span style={{ marginLeft: "auto", fontSize: "12px", color: T.faint, fontVariantNumeric: "tabular-nums" }}>{filtered.length} of {total}</span>
        </div>

        {/* Table */}
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", minWidth: "900px", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={{ width: "36px", padding: "10px 10px 10px 20px", backgroundColor: T.headerBg, borderBottom: `1px solid ${T.divider}` }}></th>
                <th style={{ textAlign: "left", padding: "10px 14px", fontSize: "11px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", color: T.muted, backgroundColor: T.headerBg, borderBottom: `1px solid ${T.divider}`, fontFamily: T.font }}>Title</th>
                <th style={{ textAlign: "left", padding: "10px 14px", fontSize: "11px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", color: T.muted, backgroundColor: T.headerBg, borderBottom: `1px solid ${T.divider}`, width: "110px", fontFamily: T.font }}>Code</th>
                <th style={{ textAlign: "left", padding: "10px 14px", fontSize: "11px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", color: T.muted, backgroundColor: T.headerBg, borderBottom: `1px solid ${T.divider}`, width: "150px", fontFamily: T.font }}>Status</th>
                <th style={{ textAlign: "left", padding: "10px 14px", fontSize: "11px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", color: T.muted, backgroundColor: T.headerBg, borderBottom: `1px solid ${T.divider}`, width: "140px", fontFamily: T.font }}>Category</th>
                <th style={{ textAlign: "left", padding: "10px 14px", fontSize: "11px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", color: T.text, backgroundColor: T.headerBg, borderBottom: `1px solid ${T.divider}`, width: "150px", fontFamily: T.font, cursor: "pointer" }}>Updated ↓</th>
                <th style={{ width: "44px", backgroundColor: T.headerBg, borderBottom: `1px solid ${T.divider}` }}></th>
              </tr>
            </thead>
            <tbody>
              {isLoading && <tr><td colSpan={7} style={{ padding: "40px", textAlign: "center", color: T.faint }}>Loading...</td></tr>}
              {!isLoading && pageItems.length === 0 && <tr><td colSpan={7} style={{ padding: "40px", textAlign: "center", color: T.faint }}>{search || catFilter || tab !== "ALL" ? "No procedures match your filters." : "No procedures yet."}</td></tr>}
              {pageItems.map((p) => {
                const pill = STATUS_PILL[p.status] ?? STATUS_PILL.DRAFT;
                const cat = CAT_STYLE[p.category ?? ""] ?? { color: T.muted, bg: T.greyTint };
                const parts = p.title.split(" · ");
                const titleName = parts[0];
                const asset = parts.length > 1 ? parts.slice(1).join(" · ") : p.assetName;
                const code = (p.templateId ?? p.id).slice(0, 8);
                const isCopy = titleName.includes("(copy");
                const ini = getInitials(p.createdByName ?? "");
                const time = relTime(p.updatedAt);

                return (
                  <tr key={p.id} style={{ borderTop: `1px solid ${T.rowDivider}`, cursor: "pointer" }} onClick={() => onOpen(p)} onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = T.headerBg)} onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "")}>
                    <td style={{ padding: "10px 10px 10px 20px" }} onClick={(e) => e.stopPropagation()}><input type="checkbox" style={{ accentColor: T.blue, width: "15px", height: "15px" }} /></td>
                    <td style={{ padding: "10px 14px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                        <div style={{ width: "34px", height: "34px", borderRadius: "8px", backgroundColor: cat.bg, display: "grid", placeItems: "center", flexShrink: 0 }}>
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={cat.color} strokeWidth="1.6" strokeLinecap="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                            <span style={{ fontSize: "14px", fontWeight: 500, color: T.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontFamily: T.font }}>{titleName}</span>
                            {isCopy && <span style={{ padding: "1px 5px", borderRadius: "4px", fontSize: "11px", fontWeight: 500, backgroundColor: T.amberTint, color: T.amber }}>Copy</span>}
                          </div>
                          {asset && <div style={{ fontSize: "12px", color: T.muted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{asset}</div>}
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: "10px 14px" }} onClick={(e) => { e.stopPropagation(); navigator.clipboard?.writeText(p.templateId ?? p.id); }}>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", height: "26px", padding: "0 8px", backgroundColor: T.headerBg, border: `1px solid #ECEBE7`, borderRadius: "6px", fontSize: "12px", fontFamily: T.mono, color: T.textSec, cursor: "pointer" }} title="Click to copy">
                        {code}
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={T.faint} strokeWidth="1.6" strokeLinecap="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                      </span>
                    </td>
                    <td style={{ padding: "10px 14px" }}>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", padding: "4px 10px 4px 8px", borderRadius: "99px", fontSize: "12px", fontWeight: 500, backgroundColor: pill.bg, color: pill.color, fontFamily: T.font }}>
                        <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                          {pill.label === "Published" && <><circle cx="8" cy="8" r="6" fill={pill.color}/><path d="M5 8l2 2 4-4" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></>}
                          {pill.label === "Draft" && <><circle cx="8" cy="8" r="6" stroke={pill.color} strokeWidth="1.4" fill="none"/><path d="M6 6l4 4M10 6l-1 1" stroke={pill.color} strokeWidth="1.2" strokeLinecap="round"/></>}
                          {pill.label === "Pending approval" && <><circle cx="8" cy="8" r="6" stroke={pill.color} strokeWidth="1.4" fill="none"/><path d="M8 5v3l2 1" stroke={pill.color} strokeWidth="1.2" strokeLinecap="round"/></>}
                        </svg>
                        {pill.label}
                      </span>
                    </td>
                    <td style={{ padding: "10px 14px" }}>
                      {p.category ? (
                        <div style={{ display: "flex", alignItems: "center", gap: "5px", fontSize: "13px", color: cat.color }}>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={cat.color} strokeWidth="1.6" strokeLinecap="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>
                          {p.category}
                        </div>
                      ) : <span style={{ color: T.faint }}>-</span>}
                    </td>
                    <td style={{ padding: "10px 14px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span style={{ width: "24px", height: "24px", borderRadius: "50%", display: "grid", placeItems: "center", fontSize: "9px", fontWeight: 600, backgroundColor: ini.bg, color: ini.color, flexShrink: 0 }}>{ini.text}</span>
                        <div>
                          <div style={{ fontSize: "13px", color: T.text, fontFamily: T.font }}>{time.main}</div>
                          {time.sub && <div style={{ fontSize: "12px", color: T.muted }}>{time.sub}</div>}
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: "10px 10px", textAlign: "center" }} onClick={(e) => e.stopPropagation()}>
                      <button style={{ width: "32px", height: "32px", border: "none", backgroundColor: "transparent", cursor: "pointer", borderRadius: "6px", display: "grid", placeItems: "center" }} aria-label={`Actions for ${titleName}`}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="5" r="1.5" fill={T.muted}/><circle cx="12" cy="12" r="1.5" fill={T.muted}/><circle cx="12" cy="19" r="1.5" fill={T.muted}/></svg>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        {filtered.length > 0 && (
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 20px", borderTop: `1px solid ${T.divider}`, fontSize: "13px", color: T.muted }}>
            <span>Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length} procedures</span>
            <div style={{ display: "flex", gap: "4px" }}>
              <button onClick={() => setPage(Math.max(1, page - 1))} disabled={page === 1} style={{ height: "34px", padding: "0 12px", border: `1px solid ${T.inputBorder}`, borderRadius: "8px", backgroundColor: T.cardBg, fontSize: "13px", color: page === 1 ? T.faint : T.textSec, cursor: page === 1 ? "default" : "pointer", fontFamily: T.font }}>Previous</button>
              {pageNums.map((n, i) => n === "..." ? (
                <span key={`e${i}`} style={{ padding: "0 6px", lineHeight: "34px", color: T.faint }}>…</span>
              ) : (
                <button key={n} onClick={() => setPage(n as number)} style={{
                  width: "34px", height: "34px", border: page === n ? `1px solid ${T.blue}` : `1px solid ${T.inputBorder}`,
                  borderRadius: "8px", backgroundColor: page === n ? T.blueTint : T.cardBg,
                  color: page === n ? T.blue : T.textSec, fontWeight: page === n ? 600 : 400,
                  fontSize: "13px", cursor: "pointer", fontFamily: T.font, fontVariantNumeric: "tabular-nums",
                }}>{n}</button>
              ))}
              <button onClick={() => setPage(Math.min(totalPages, page + 1))} disabled={page === totalPages} style={{ height: "34px", padding: "0 12px", border: `1px solid ${T.inputBorder}`, borderRadius: "8px", backgroundColor: T.cardBg, fontSize: "13px", color: page === totalPages ? T.faint : T.textSec, cursor: page === totalPages ? "default" : "pointer", fontFamily: T.font }}>Next</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
