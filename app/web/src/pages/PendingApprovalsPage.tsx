import { Text, makeStyles } from "@fluentui/react-components";
import { ArrowLeft24Regular } from "@fluentui/react-icons";
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useApprovalsList, useActivityCounts } from "@/lib/api/work";
import type { ApprovalRow } from "@/lib/api/work";

const T = {
  bg: "#F7F7F5", cardBg: "#FFFFFF", border: "#E6E5E1", divider: "#EFEEEA", dividerLight: "#F4F3F0",
  text: "#1A1D23", textSec: "#3A3F4A", muted: "#6B6F78", faint: "#8A8E96",
  blue: "#1F4FC4", blueTint: "#EEF2FC", red: "#B42335", redTint: "#FCEDEE",
  green: "#2D7A3E", greenTint: "#EAF5EC", amber: "#8A4B08", amberTint: "#FDF3E4",
  purple: "#6941C6", purpleTint: "#F2EEFB", teal: "#0E7C77", tealTint: "#E9F5F4",
  greyTint: "#F4F3F0", font: "'IBM Plex Sans', -apple-system, sans-serif",
} as const;

const KIND_CONFIG: Record<string, { color: string; bg: string; label: string }> = {
  activity: { color: T.blue, bg: T.blueTint, label: "Tasks" },
  procedure: { color: T.blue, bg: T.blueTint, label: "Procedures" },
  routine: { color: T.purple, bg: T.purpleTint, label: "Routines" },
  inspection: { color: T.teal, bg: T.tealTint, label: "Inspections" },
  bda: { color: T.red, bg: T.redTint, label: "BDAs" },
  concern: { color: T.amber, bg: T.amberTint, label: "On-demand Audits" },
  plannedAudit: { color: T.amber, bg: T.amberTint, label: "Planned Audits" },
  audit: { color: T.amber, bg: T.amberTint, label: "Audit Definitions" },
  flix: { color: "#E11D48", bg: "#FFF1F2", label: "Flix" },
};

const TAB_ICONS: Record<string, string> = {
  activity: "M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11",
  procedure: "M4 6h16M4 10h16M4 14h10M4 18h7",
  routine: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM12 6v6l4 2",
  inspection: "M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11",
  bda: "M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z",
  concern: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6zM14 2v6h6",
  plannedAudit: "M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6zM16 2v4M8 2v4M3 10h18",
  audit: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6zM14 2v6h6",
  flix: "M23 7l-7 5 7 5V7zM14 5H3a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2z",
};

function KindIcon({ kind, activityType, size = 20 }: { kind: string; activityType?: string; size?: number }) {
  const color = "#6B7280";
  if (kind === "procedure") {
    return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round"><path d="M4 6h16M4 10h16M4 14h10M4 18h7"/></svg>;
  }
  if (kind === "activity" && activityType === "BDA") {
    return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>;
  }
  if (kind === "bda") {
    return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>;
  }
  if (kind === "activity") {
    return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round"><path d="M4 6h16M4 10h16M4 14h10M4 18h7"/></svg>;
  }
  if (kind === "routine") {
    return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>;
  }
  if (kind === "flix") {
    return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M23 7l-7 5 7 5V7z"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>;
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round"><path d={TAB_ICONS[kind] ?? TAB_ICONS.activity}/></svg>;
}

const TAB_ORDER = ["All", "activity", "concern", "plannedAudit", "procedure", "routine", "bda", "flix"] as const;

const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest due date" },
  { value: "name", label: "Name A\u2013Z" },
] as const;

const useStyles = makeStyles({
  page: { display: "flex", flexDirection: "column", gap: "20px", fontFamily: T.font, paddingTop: "8px" },
  backBtn: { alignSelf: "flex-start", color: T.muted, fontWeight: 500, fontSize: "13px", fontFamily: T.font, border: "none", backgroundColor: "transparent", cursor: "pointer", display: "flex", alignItems: "center", gap: "6px", padding: "6px 0" },
  card: { border: `1px solid ${T.border}`, borderRadius: "12px", backgroundColor: T.cardBg, overflow: "hidden" },
  toolbar: { display: "flex", alignItems: "center", gap: "10px", padding: "14px 20px", borderBottom: `1px solid ${T.divider}`, flexWrap: "wrap" },
  searchBox: {
    display: "flex", alignItems: "center", gap: "6px", flex: "1 1 220px", minWidth: "180px",
    padding: "7px 12px", border: `1px solid ${T.border}`, borderRadius: "8px", backgroundColor: "#fff",
    fontSize: "13px", fontFamily: T.font, color: T.text,
  },
  searchInput: { flex: 1, border: "none", outline: "none", fontSize: "13px", fontFamily: T.font, color: T.text, backgroundColor: "transparent" },
  selectWrap: {
    display: "inline-flex", alignItems: "center", gap: "4px", padding: "7px 12px",
    border: `1px solid ${T.border}`, borderRadius: "8px", backgroundColor: "#fff",
    fontSize: "13px", fontFamily: T.font, color: T.text, cursor: "pointer",
  },
  select: {
    border: "none", outline: "none", fontSize: "13px", fontFamily: T.font, color: T.text,
    backgroundColor: "transparent", cursor: "pointer",
    ...{ WebkitAppearance: "none", MozAppearance: "none", appearance: "none" } as Record<string, string>,
  },
  tabs: { display: "flex", gap: 0, padding: "0 20px", borderBottom: `1px solid ${T.divider}`, overflowX: "auto" },
  tab: {
    display: "flex", alignItems: "center", gap: "6px", padding: "12px 16px", cursor: "pointer",
    fontSize: "13px", fontWeight: 400, color: T.muted, whiteSpace: "nowrap", fontFamily: T.font,
    backgroundColor: "transparent", border: "none", borderBottom: "2px solid transparent",
    ":hover": { color: T.textSec },
  },
  tabActive: { color: T.text, fontWeight: 600 },
  pill: {
    display: "inline-flex", alignItems: "center", justifyContent: "center",
    padding: "1px 7px", borderRadius: "99px", fontSize: "11px", fontWeight: 600,
    minWidth: "20px", fontFamily: T.font,
  },
  row: {
    display: "flex", alignItems: "center", gap: "16px", padding: "14px 20px",
    cursor: "pointer", transition: "background-color 150ms",
    ":hover": { backgroundColor: T.greyTint } as Record<string, string>,
  },
  empty: { padding: "40px 20px", textAlign: "center", fontSize: "14px", color: T.muted, fontFamily: T.font },
  pagination: { display: "flex", justifyContent: "flex-end", alignItems: "center", gap: "8px", padding: "14px 20px", borderTop: `1px solid ${T.divider}` },
  pageBtn: {
    padding: "6px 14px", border: `1px solid ${T.border}`, borderRadius: "6px",
    backgroundColor: "#fff", fontSize: "12px", fontWeight: 500, fontFamily: T.font,
    color: T.text, cursor: "pointer",
    ":hover": { backgroundColor: T.greyTint } as Record<string, string>,
  },
});

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function rowRoute(item: ApprovalRow): string {
  if (item.kind === "activity") return `/work/activities/${item.id}`;
  if (item.kind === "procedure") return `/work/procedures/${item.id}`;
  return `/work/activities/${item.id}`;
}

function waitingLabel(isoDate: string | null | undefined, now: number): { value: string; unit: string } {
  if (!isoDate) return { value: "0", unit: "m" };
  const ms = now - new Date(isoDate).getTime();
  if (ms < 0) return { value: "0", unit: "m" };
  const mins = Math.floor(ms / 60000);
  if (mins < 60) return { value: String(mins), unit: "m" };
  const hrs = Math.floor(ms / 3600000);
  if (hrs < 24) return { value: String(hrs), unit: "h" };
  const days = Math.floor(ms / 86400000);
  return { value: String(days), unit: "d" };
}

function Highlight({ text, query }: { text: string; query: string }) {
  if (!query) return <>{text}</>;
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${escaped})`, "gi"));
  return <>{parts.map((p, i) => p.toLowerCase() === query.toLowerCase() ? <span key={i} style={{ backgroundColor: "#E8E8E5", borderRadius: "3px", padding: "1px 2px", fontWeight: 600 }}>{p}</span> : p)}</>;
}

function fmtTime(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

export function PendingApprovalsPage() {
  const s = useStyles();
  const navigate = useNavigate();
  const [now] = useState(() => Date.now());
  const [activeKind, setActiveKind] = useState<string>("All");
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("newest");
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);

  const { data: actCounts } = useActivityCounts();
  const approvals = useApprovalsList(page, activeKind === "All" ? undefined : activeKind, undefined, sortBy, search);
  const allForSuggestions = useApprovalsList(1, undefined, undefined, "newest", "");
  const suggestions = (() => {
    if (!searchInput || !allForSuggestions.data?.data) return [];
    const q = searchInput.toLowerCase();
    return allForSuggestions.data.data
      .filter((item) => item.title.toLowerCase().includes(q) || (item.assignedToName ?? "").toLowerCase().includes(q) || (item.assetFullPath ?? "").toLowerCase().includes(q))
      .slice(0, 6);
  })();
  const items = approvals.data?.data ?? [];
  const total = approvals.data?.total ?? 0;
  const totalPages = approvals.data?.totalPages ?? 1;
  const counts = approvals.data?.counts ?? {};
  const allTotal = counts.all ?? actCounts?.inReview ?? 0;

  return (
    <div className={s.page}>
      <button className={s.backBtn} onClick={() => navigate({ to: "/dashboard" as never })}>
        <ArrowLeft24Regular style={{ width: 16, height: 16 }} /> Back to Dashboard
      </button>

      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
          <div style={{ width: "44px", height: "44px", borderRadius: "12px", backgroundColor: T.amberTint, display: "grid", placeItems: "center" }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={T.amber} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          </div>
          <div>
            <h1 style={{ fontSize: "24px", fontWeight: 600, color: T.text, margin: 0, fontFamily: T.font }}>Pending Approvals</h1>
            <Text style={{ fontSize: "14px", color: T.muted, fontFamily: T.font }}>{allTotal} submissions awaiting your review</Text>
          </div>
        </div>
        <Text style={{ fontSize: "14px", color: T.muted, fontFamily: T.font }}>{allTotal} approvals</Text>
      </div>

      {/* Main card */}
      <div className={s.card}>
        {/* Toolbar */}
        <div className={s.toolbar}>
          <div className={s.searchBox} style={{ position: "relative" }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={T.muted} strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input className={s.searchInput} placeholder="Search by title or assignee..." value={searchInput}
              onChange={(e) => { setSearchInput(e.target.value); setShowSuggestions(true); }}
              onKeyDown={(e) => { if (e.key === "Enter") { setSearch(searchInput); setPage(1); setShowSuggestions(false); } }}
              onFocus={() => { if (searchInput.length >= 1) setShowSuggestions(true); }}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 200)} />
            {searchInput && (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={T.muted} strokeWidth="2" strokeLinecap="round"
                style={{ cursor: "pointer", flexShrink: 0 }}
                onClick={() => { setSearchInput(""); setSearch(""); setPage(1); setShowSuggestions(false); }}>
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            )}
            {showSuggestions && suggestions.length > 0 && (
              <div style={{
                position: "absolute", top: "calc(100% + 6px)", left: "-1px", right: "-1px", zIndex: 100,
                backgroundColor: "#fff", border: `1px solid ${T.border}`, borderRadius: "12px",
                boxShadow: "0 10px 32px rgba(0,0,0,0.10)", overflow: "hidden", padding: "4px 0",
              }}>
                <div style={{ padding: "6px 14px 4px", fontSize: "10px", fontWeight: 600, color: T.faint, letterSpacing: "0.5px", textTransform: "uppercase", fontFamily: T.font }}>Suggestions</div>
                {suggestions.map((item, idx) => (
                  <div key={`${item.kind}-${item.id}`}
                    style={{ display: "flex", alignItems: "center", gap: "10px", padding: "9px 14px", cursor: "pointer", fontSize: "13px", fontFamily: T.font, borderTop: idx > 0 ? `1px solid ${T.dividerLight}` : "none" }}
                    onMouseDown={() => { setSearchInput(item.title); setSearch(item.title); setPage(1); setShowSuggestions(false); }}
                    onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = T.greyTint; }}
                    onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = ""; }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={T.faint} strokeWidth="1.6" strokeLinecap="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ color: T.text, fontSize: "13px", lineHeight: 1.3 }}><Highlight text={item.title} query={searchInput} /></div>
                      {item.assetFullPath && <div style={{ fontSize: "11px", color: T.faint, marginTop: "1px" }}>{item.assetFullPath}</div>}
                    </div>
                    {item.assignedToName && <span style={{ fontSize: "11px", color: T.faint, flexShrink: 0 }}>{item.assignedToName}</span>}
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className={s.selectWrap}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={T.muted} strokeWidth="1.8" strokeLinecap="round"><path d="M3 6h18M6 12h12M9 18h6"/></svg>
            <select className={s.select} value={sortBy} onChange={(e) => { setSortBy(e.target.value); setPage(1); }}>
              {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <svg width="10" height="10" viewBox="0 0 12 12"><path d="M3 4.5l3 3 3-3" stroke={T.muted} strokeWidth="1.4" fill="none" strokeLinecap="round" /></svg>
          </div>
        </div>

        {/* Tabs matching mobile: All, Tasks, On-demand Audits, Planned Audits, Procedures, Routines, BDAs, Flix */}
        <div className={s.tabs}>
          {TAB_ORDER.map((k) => {
            const active = activeKind === k;
            const cfg = k === "All" ? { color: T.amber, bg: T.amberTint, label: "All" } : KIND_CONFIG[k] ?? KIND_CONFIG.activity;
            const count = k === "All" ? allTotal : (counts[k] ?? 0);
            const tabIcon = TAB_ICONS[k];
            return (
              <button key={k} className={`${s.tab} ${active ? s.tabActive : ""}`}
                onClick={() => { setActiveKind(k); setPage(1); }}
                style={{ borderBottomColor: active ? cfg.color : "transparent" }}>
                {cfg.label}
                <span className={s.pill} style={{ backgroundColor: active ? `${cfg.color}18` : T.greyTint, color: active ? cfg.color : T.muted }}>{count}</span>
              </button>
            );
          })}
        </div>

        {/* Loading */}
        {approvals.isLoading && <div className={s.empty}>Loading approvals...</div>}

        {/* Items */}
        {!approvals.isLoading && items.length === 0 && (
          <div className={s.empty}>
            {search ? `No approvals matching "${search}".` : "No pending approvals in this category."}
          </div>
        )}

        <div style={{ display: "flex", flexDirection: "column", gap: "12px", padding: "16px 20px" }}>
        {!approvals.isLoading && items.map((item) => {
          const waitDate = item.submittedAt ?? item.createdAt ?? item.updatedAt;
          const wait = waitingLabel(waitDate, now);
          const submittedDate = waitDate ? new Date(waitDate).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "";
          const submittedTime = waitDate ? fmtTime(waitDate) : "";
          const kindLabel = item.kind === "activity"
            ? (item.activityType === "BDA" ? "BDA" : item.activityType === "ROUTINE" ? "Routine" : "Task")
            : (item.kind === "procedure" ? "Procedure" : (KIND_CONFIG[item.kind] ?? KIND_CONFIG.activity).label);
          const kindColor = item.kind === "activity"
            ? (item.activityType === "BDA" ? T.red : item.activityType === "ROUTINE" ? T.purple : T.blue)
            : (item.kind === "procedure" ? T.red : (KIND_CONFIG[item.kind] ?? KIND_CONFIG.activity).color);
          const prog = item.progress;
          const hasProgress = prog && prog.total > 0;
          const barPct = hasProgress ? Math.round((prog.done / prog.total) * 100) : 0;
          return (
            <div key={`${item.kind}-${item.id}`}
              onClick={() => navigate({ to: rowRoute(item) as never })}
              style={{
                position: "relative", display: "flex", overflow: "hidden", cursor: "pointer",
                border: `1px solid ${T.border}`, borderRadius: "12px", backgroundColor: "#fff",
              }}>
              {/* Left rail: icon + divider + age + WAITING */}
              <div style={{
                flex: "none", boxSizing: "border-box", display: "flex", flexDirection: "column",
                alignItems: "center", justifyContent: "center", width: "69px",
                borderRight: "1px solid #e5d9d9", backgroundColor: "#fbeeee", color: "#c82727",
              }}>
                <KindIcon kind={item.kind} activityType={item.activityType ?? undefined} size={16} />
                <div style={{ width: "18px", height: "1px", marginTop: "8px", backgroundColor: "#e6dada" }} />
                <div style={{ marginTop: "7px", fontSize: "18px", lineHeight: "22px", fontWeight: 700, fontFamily: T.font }}>{wait.value}{wait.unit}</div>
                <div style={{ fontSize: "10px", lineHeight: "13px", fontWeight: 700, letterSpacing: "0.4px", fontFamily: T.font }}>WAITING</div>
              </div>
              {/* Right body */}
              <div style={{ flex: 1, minWidth: 0, padding: "11px 16px 16px", color: T.muted, fontSize: "12px", lineHeight: "16px", fontFamily: T.font }}>
                <div style={{ color: T.text, fontSize: "15px", lineHeight: "22px", fontWeight: 600, overflowWrap: "anywhere" }}>{item.title}</div>
                <div style={{ marginTop: "3px" }}>
                  <span style={{ color: kindColor, fontWeight: 600 }}>{kindLabel}</span>
                  {item.assetFullPath && <span> &nbsp;&middot;&nbsp; {item.assetFullPath}</span>}
                </div>
                <div style={{ marginTop: "7px" }}>Submitted by {item.assignedToName ?? "Unknown"} &middot; {submittedDate}{submittedTime ? ` ${submittedTime}` : ""}</div>
                {/* Status row */}
                {item.kind === "activity" && (
                  <div style={{ display: "flex", alignItems: "center", marginTop: "9px" }}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#1c2222" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none", marginRight: "5px" }}>
                      <circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>
                    </svg>
                    <strong style={{ color: "#1c2222", fontWeight: 600 }}>In Review</strong>
                    {hasProgress && <span style={{ marginLeft: "12px", color: "#545f6c" }}>{prog.done} of {prog.total} done</span>}
                  </div>
                )}
                {item.kind === "procedure" && (
                  <div style={{ display: "flex", alignItems: "center", marginTop: "9px" }}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#0059cc" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none", marginRight: "5px" }}>
                      <path d="M5 12h14M12 5v14"/>
                    </svg>
                    <strong style={{ color: "#0059cc", fontWeight: 600 }}>New{item.stepCount ? `, ${item.stepCount} steps` : ""}</strong>
                  </div>
                )}
              </div>
              {/* Blue progress bar at bottom */}
              {hasProgress && <div style={{ position: "absolute", left: 0, bottom: 0, height: "3px", backgroundColor: T.blue, width: `${barPct}%` }} />}
            </div>
          );
        })}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className={s.pagination}>
            <button className={s.pageBtn} disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              style={{ opacity: page <= 1 ? 0.4 : 1, cursor: page <= 1 ? "default" : "pointer" }}>
              Previous
            </button>
            <Text style={{ fontSize: "12px", color: T.muted, fontFamily: T.font }}>Page {page} of {totalPages}</Text>
            <button className={s.pageBtn} disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              style={{ opacity: page >= totalPages ? 0.4 : 1, cursor: page >= totalPages ? "default" : "pointer" }}>
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
