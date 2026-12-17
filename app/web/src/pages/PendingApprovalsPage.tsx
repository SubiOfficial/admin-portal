import { Badge, Text, makeStyles } from "@fluentui/react-components";
import { ArrowLeft24Regular } from "@fluentui/react-icons";
import { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useApprovalsList, useActivityCounts } from "@/lib/api/work";

const T = {
  bg: "#F7F7F5", cardBg: "#FFFFFF", border: "#E6E5E1", divider: "#EFEEEA", dividerLight: "#F4F3F0",
  text: "#1A1D23", textSec: "#3A3F4A", muted: "#6B6F78", faint: "#8A8E96",
  blue: "#1F4FC4", blueTint: "#EEF2FC", red: "#B42335", redTint: "#FCEDEE",
  green: "#2D7A3E", greenTint: "#EAF5EC", amber: "#8A4B08", amberTint: "#FDF3E4",
  greyTint: "#F4F3F0", font: "'IBM Plex Sans', -apple-system, sans-serif",
} as const;

const TYPE_CONFIG: Record<string, { color: string; bg: string; icon: string; label: string }> = {
  PROCEDURE: { color: "#1F4FC4", bg: "#EEF2FC", label: "Procedure", icon: "M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M8 2h8v4H8V2zM9 14l2 2 4-4" },
  ROUTINE: { color: "#6941C6", bg: "#F2EEFB", label: "Routine", icon: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM12 6v6l4 2" },
  INSPECTION: { color: "#0E7C77", bg: "#E9F5F4", label: "Inspection", icon: "M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" },
  AUDIT: { color: "#8A4B08", bg: "#FDF3E4", label: "Audit", icon: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6zM14 2v6h6M16 13H8M16 17H8M10 9H8" },
  BDA: { color: "#B42335", bg: "#FCEDEE", label: "BDA", icon: "M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0zM12 9v4M12 17h.01" },
};

const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest due date" },
  { value: "name", label: "Name A–Z" },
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
  searchInput: {
    flex: 1, border: "none", outline: "none", fontSize: "13px", fontFamily: T.font, color: T.text,
    backgroundColor: "transparent",
  },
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
  pagination: { display: "flex", justifyContent: "center", alignItems: "center", gap: "8px", padding: "14px 20px", borderTop: `1px solid ${T.divider}` },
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

export function PendingApprovalsPage() {
  const s = useStyles();
  const navigate = useNavigate();
  const [now] = useState(() => Date.now());
  const [activeType, setActiveType] = useState("All");
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("newest");
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");

  const { data: actCounts } = useActivityCounts();
  const approvals = useApprovalsList(page, activeType, sortBy, search);
  const items = approvals.data?.data ?? [];
  const total = approvals.data?.total ?? actCounts?.inReview ?? 0;
  const totalPages = approvals.data?.totalPages ?? 1;

  const typeCounts = useMemo(() => {
    const c: Record<string, number> = {};
    items.forEach((t) => { const type = t.type ?? "PROCEDURE"; c[type] = (c[type] ?? 0) + 1; });
    return c;
  }, [items]);

  const tabKeys = ["All", ...Object.keys(TYPE_CONFIG)];

  const handleSearch = () => {
    setSearch(searchInput);
    setPage(1);
  };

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
            <Text style={{ fontSize: "14px", color: T.muted, fontFamily: T.font }}>{total} submissions awaiting your review</Text>
          </div>
        </div>
        <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "40px", height: "40px", borderRadius: "50%", backgroundColor: T.amber, color: "#fff", fontSize: "18px", fontWeight: 700, fontFamily: T.font }}>{total}</span>
      </div>

      {/* Main card */}
      <div className={s.card}>
        {/* Toolbar: Search + Sort */}
        <div className={s.toolbar}>
          <div className={s.searchBox}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={T.muted} strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input
              className={s.searchInput}
              placeholder="Search by title or assignee..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") handleSearch(); }}
            />
            {searchInput && (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={T.muted} strokeWidth="2" strokeLinecap="round"
                style={{ cursor: "pointer", flexShrink: 0 }}
                onClick={() => { setSearchInput(""); setSearch(""); setPage(1); }}>
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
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

        {/* Type tabs */}
        <div className={s.tabs}>
          {tabKeys.map((t) => {
            const active = activeType === t;
            const cfg = t === "All" ? { color: T.amber, bg: T.amberTint, icon: "", label: "All" } : TYPE_CONFIG[t] ?? TYPE_CONFIG.PROCEDURE;
            const count = t === "All" ? total : (typeCounts[t] ?? 0);
            return (
              <button key={t} className={`${s.tab} ${active ? s.tabActive : ""}`}
                onClick={() => { setActiveType(t); setPage(1); }}
                style={{ borderBottomColor: active ? cfg.color : "transparent" }}>
                {t !== "All" && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={active ? cfg.color : T.muted} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={cfg.icon}/></svg>}
                {cfg.label}
                {(t === "All" || count > 0) && <span className={s.pill} style={{ backgroundColor: active ? `${cfg.color}18` : T.greyTint, color: active ? cfg.color : T.muted }}>{count}</span>}
              </button>
            );
          })}
        </div>

        {/* Loading */}
        {approvals.isLoading && (
          <div className={s.empty}>Loading approvals...</div>
        )}

        {/* Items */}
        {!approvals.isLoading && items.length === 0 && (
          <div className={s.empty}>
            {search ? `No approvals matching "${search}".` : "No pending approvals in this category."}
          </div>
        )}

        {!approvals.isLoading && items.map((t, i) => {
          const cfg = TYPE_CONFIG[t.type ?? "PROCEDURE"] ?? TYPE_CONFIG.PROCEDURE;
          const due = t.dueDate ? new Date(t.dueDate) : null;
          const overdue = due && due.getTime() < now;
          return (
            <div key={t.id} className={s.row} onClick={() => navigate({ to: `/work/activities/${t.id}` as never })}
              style={{ borderTop: i > 0 ? `1px solid ${T.dividerLight}` : "none" }}>
              <div style={{ width: "40px", height: "40px", borderRadius: "10px", backgroundColor: cfg.bg, display: "grid", placeItems: "center", flexShrink: 0 }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={cfg.color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={cfg.icon}/></svg>
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ fontSize: "15px", fontWeight: 500, color: T.text, fontFamily: T.font, display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.title}</Text>
                <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap", marginTop: "4px" }}>
                  {t.assetFullPath && <Text style={{ fontSize: "12px", color: T.muted, fontFamily: T.font }}>{t.assetFullPath}</Text>}
                  {t.assignedToName && (
                    <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={T.muted} strokeWidth="1.8" strokeLinecap="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z"/></svg>
                      <Text style={{ fontSize: "12px", color: T.muted, fontFamily: T.font }}>{t.assignedToName}</Text>
                    </div>
                  )}
                </div>
              </div>

              <div style={{ textAlign: "right", flexShrink: 0, minWidth: "90px" }}>
                <Text style={{ fontSize: "13px", color: overdue ? T.red : T.text, fontWeight: overdue ? 600 : 400, fontFamily: T.font, display: "block" }}>{fmtDate(t.dueDate)}</Text>
                {overdue && <Text style={{ fontSize: "11px", color: T.red, fontFamily: T.font }}>Overdue</Text>}
              </div>

              <Badge appearance="outline" size="small" style={{ borderColor: `${cfg.color}40`, color: cfg.color, fontFamily: T.font }}>{cfg.label}</Badge>

              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.muted} strokeWidth="2" strokeLinecap="round" style={{ flexShrink: 0 }}><path d="M9 18l6-6-6-6"/></svg>
            </div>
          );
        })}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className={s.pagination}>
            <button className={s.pageBtn} disabled={page <= 1}
              onClick={() => setPage(p => Math.max(1, p - 1))}
              style={{ opacity: page <= 1 ? 0.4 : 1, cursor: page <= 1 ? "default" : "pointer" }}>
              Previous
            </button>
            <Text style={{ fontSize: "12px", color: T.muted, fontFamily: T.font }}>
              Page {page} of {totalPages}
            </Text>
            <button className={s.pageBtn} disabled={page >= totalPages}
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              style={{ opacity: page >= totalPages ? 0.4 : 1, cursor: page >= totalPages ? "default" : "pointer" }}>
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
