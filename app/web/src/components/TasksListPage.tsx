import { Badge, Button, Checkbox, Menu, MenuItem, MenuList, MenuPopover, MenuTrigger, Text, makeStyles } from "@fluentui/react-components";
import { Add24Regular, MoreHorizontal24Regular } from "@fluentui/react-icons";
import { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/client";
import { CreateTaskDialog } from "./CreateTaskDialog";
import { useActivityCounts } from "@/lib/api/work";

const T = {
  bg: "#F7F7F5", cardBg: "#FFFFFF", border: "#E6E5E1", divider: "#EFEEEA", rowDivider: "#F1F0EC",
  headerBg: "#FAFAF8", text: "#1A1D23", textSec: "#3A3F4A", muted: "#6B6F78", faint: "#8A8E96",
  blue: "#1F4FC4", blueTint: "#EEF2FC", inputBorder: "#DAD9D4",
  red: "#B42335", redTint: "#FCEDEE", green: "#2D7A3E", greenTint: "#EAF5EC",
  amber: "#8A4B08", amberTint: "#FDF3E4", greyTint: "#F4F3F0",
  font: "'IBM Plex Sans', -apple-system, sans-serif",
} as const;

const STATUS_PILL: Record<string, { bg: string; color: string; label: string }> = {
  OPEN: { bg: T.greyTint, color: T.textSec, label: "Not Started" },
  IN_PROGRESS: { bg: T.blueTint, color: T.blue, label: "In Progress" },
  SUBMITTED_FOR_REVIEW: { bg: T.amberTint, color: T.amber, label: "In Review" },
  COMPLETE: { bg: T.greenTint, color: T.green, label: "Completed" },
  CANCELLED: { bg: T.greyTint, color: T.muted, label: "Canceled" },
  REDO_REQUIRED: { bg: T.redTint, color: T.red, label: "Redo Requested" },
};

const TAB_ORDER = ["ALL", "ASSIGNED", "NEEDS_REVIEW", "COMPLETE", "DRAFT", "CANCELED"] as const;
const TAB_STATUSES: Record<string, string[]> = {
  ALL: [], ASSIGNED: ["OPEN", "IN_PROGRESS", "REDO_REQUIRED"],
  NEEDS_REVIEW: ["SUBMITTED_FOR_REVIEW"], COMPLETE: ["COMPLETE"],
  DRAFT: ["DRAFT"], CANCELED: ["CANCELLED"],
};

interface TaskItem {
  id: string; title: string; status: string; assignedToName: string | null;
  dueDate: string | null; assetFullPath: string | null; description: string | null;
  createdAt: string; updatedAt: string; type?: string;
}

const useStyles = makeStyles({
  page: { display: "flex", flexDirection: "column", gap: "20px", fontFamily: T.font, paddingTop: "8px" },
  headerRow: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "12px" },
  headerLeft: { display: "flex", flexDirection: "column", gap: "4px" },
  breadcrumb: { fontSize: "13px", color: T.muted },
  h1: { fontSize: "28px", fontWeight: 600, color: T.text, letterSpacing: "-0.02em", margin: 0 },
  desc: { fontSize: "14px", color: T.muted },
  headerRight: { display: "flex", gap: "8px", alignItems: "center" },
  summaryGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "14px" },
  summaryCard: {
    display: "flex", alignItems: "center", gap: "14px", padding: "16px 18px",
    border: `1px solid ${T.border}`, borderRadius: "12px", backgroundColor: T.cardBg,
  },
  summaryIcon: { width: "40px", height: "40px", borderRadius: "10px", display: "grid", placeItems: "center", flexShrink: 0 },
  summaryLabel: { fontSize: "13px", color: T.muted, fontFamily: T.font },
  summaryVal: { fontSize: "24px", fontWeight: 600, color: T.text, fontVariantNumeric: "tabular-nums", fontFamily: T.font },
  summarySub: { fontSize: "12px", color: T.muted, marginLeft: "6px", fontFamily: T.font },
  tableCard: { border: `1px solid ${T.border}`, borderRadius: "12px", backgroundColor: T.cardBg, overflow: "hidden" },
  tabs: { display: "flex", gap: "0", padding: "6px 20px 0", borderBottom: `1px solid ${T.divider}`, overflowX: "auto" },
  tab: {
    display: "flex", alignItems: "center", gap: "6px", padding: "10px 14px", cursor: "pointer",
    fontSize: "13px", color: T.muted, fontWeight: 400, borderBottom: "2px solid transparent",
    whiteSpace: "nowrap", fontFamily: T.font, backgroundColor: "transparent", border: "none",
    ":hover": { color: T.textSec },
  },
  tabActive: { color: T.text, fontWeight: 600, borderBottomColor: T.blue },
  tabPill: {
    display: "inline-flex", alignItems: "center", justifyContent: "center",
    padding: "1px 7px", borderRadius: "99px", fontSize: "11px", fontWeight: 600,
    fontVariantNumeric: "tabular-nums", minWidth: "20px", fontFamily: T.font,
  },
  toolbar: { display: "flex", alignItems: "center", gap: "8px", padding: "14px 20px", flexWrap: "wrap" },
  searchBox: { width: "280px", minWidth: "180px" },
  filterBtn: {
    display: "inline-flex", alignItems: "center", gap: "4px", padding: "7px 12px",
    border: `1px solid ${T.inputBorder}`, borderRadius: "8px", backgroundColor: T.cardBg,
    fontSize: "13px", color: T.textSec, cursor: "pointer", fontFamily: T.font,
    ":hover": { borderColor: "#c0bfba" } as Record<string, string>,
  },
  overdueBtn: {
    display: "inline-flex", alignItems: "center", gap: "4px", padding: "7px 12px",
    border: `1px solid ${T.inputBorder}`, borderRadius: "8px", backgroundColor: T.cardBg,
    fontSize: "13px", color: T.textSec, cursor: "pointer", fontFamily: T.font,
    ":hover": { borderColor: "#c0bfba" } as Record<string, string>,
  },
  overdueBtnActive: { backgroundColor: T.greyTint, fontWeight: 600 },
  spacer: { flex: 1 },
  scroll: { overflowX: "auto" },
  table: { width: "100%", minWidth: "900px", borderCollapse: "collapse" },
  th: {
    textAlign: "left", padding: "10px 14px", fontSize: "11px", fontWeight: 600,
    textTransform: "uppercase", letterSpacing: "0.06em", color: T.muted,
    backgroundColor: T.headerBg, borderBottom: `1px solid ${T.divider}`,
    whiteSpace: "nowrap", fontFamily: T.font,
  },
  thSort: { cursor: "pointer", userSelect: "none", ":hover": { color: T.text } as Record<string, string> },
  thActive: { color: T.text },
  thCheck: { width: "36px", padding: "10px 10px 10px 20px" },
  thAction: { width: "44px" },
  tr: {
    borderTop: `1px solid ${T.rowDivider}`,
    ":hover": { backgroundColor: "#FAFAF8" } as Record<string, string>,
  },
  td: { padding: "12px 14px", verticalAlign: "middle", fontSize: "13px", color: T.text, fontFamily: T.font },
  tdCheck: { width: "36px", padding: "12px 10px 12px 20px" },
  tdAction: { width: "44px", textAlign: "center" },
  titleCell: { display: "flex", flexDirection: "column", gap: "2px" },
  titleText: { fontSize: "14px", fontWeight: 500, color: T.text, cursor: "pointer", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontFamily: T.font, ":hover": { color: T.blue } as Record<string, string> },
  titleCancelled: { color: T.muted },
  titleSub: { fontSize: "12px", color: T.muted, fontFamily: T.font },
  statusPill: {
    display: "inline-flex", alignItems: "center", gap: "5px", padding: "4px 10px 4px 8px",
    borderRadius: "99px", fontSize: "12px", fontWeight: 500, whiteSpace: "nowrap", fontFamily: T.font,
  },
  assigneeCell: { display: "flex", alignItems: "center", gap: "8px" },
  avatar: {
    width: "26px", height: "26px", borderRadius: "50%", display: "grid", placeItems: "center",
    fontSize: "10px", fontWeight: 600, flexShrink: 0, fontFamily: T.font,
  },
  dueCell: { display: "flex", flexDirection: "column", gap: "1px" },
  dueDate: { fontSize: "13px", color: T.text, fontVariantNumeric: "tabular-nums", fontFamily: T.font },
  dueSub: { fontSize: "12px", fontFamily: T.font },
  assetCell: { display: "flex", alignItems: "center", gap: "8px" },
  assetIcon: { width: "26px", height: "26px", borderRadius: "6px", backgroundColor: T.greyTint, display: "grid", placeItems: "center", flexShrink: 0 },
  assetNone: { border: `1px dashed ${T.inputBorder}`, backgroundColor: "transparent" },
  moreBtn: { width: "32px", height: "32px", border: "none", backgroundColor: "transparent", cursor: "pointer", borderRadius: "6px", display: "grid", placeItems: "center", ":hover": { backgroundColor: T.greyTint } as Record<string, string> },
  footer: {
    display: "flex", justifyContent: "space-between", alignItems: "center",
    padding: "14px 20px", borderTop: `1px solid ${T.divider}`, fontSize: "13px", color: T.muted, fontFamily: T.font,
  },
  footerBtns: { display: "flex", gap: "8px" },
  footerBtn: { height: "34px", fontSize: "13px", borderTopColor: T.inputBorder, borderRightColor: T.inputBorder, borderBottomColor: T.inputBorder, borderLeftColor: T.inputBorder, fontFamily: T.font },
  empty: { padding: "60px 20px", textAlign: "center", fontSize: "14px", color: T.muted, fontFamily: T.font },
});

function getInitials(name: string): { text: string; bg: string; color: string } {
  const n = (name ?? "").trim();
  if (n.includes("Op1") || n.includes("Orgadmin")) return { text: "AO", bg: "#F3DCCB", color: "#7A3410" };
  if (n.includes("Op2")) return { text: "A2", bg: "#DCE6FB", color: "#1F3F8F" };
  if (n.includes("Op3")) return { text: "A3", bg: "#E8DCF3", color: "#5B2D8E" };
  if (n.includes("Op4")) return { text: "A4", bg: "#DCF3E8", color: "#2D6E4F" };
  if (n.includes("Sup1")) return { text: "AS", bg: "#DCE6FB", color: "#1F3F8F" };
  if (n.includes("Sup2")) return { text: "S2", bg: "#F3E8DC", color: "#7A5410" };
  if (n.includes("Sup3")) return { text: "S3", bg: "#E3F1E6", color: "#22603A" };
  if (n.toLowerCase().includes("priyanka")) return { text: "PR", bg: "#E3F1E6", color: "#22603A" };
  if (n.toLowerCase().includes("swetha")) return { text: "SW", bg: "#F3DCCB", color: "#7A3410" };
  const parts = n.split(/\s+/);
  const t = parts.length >= 2 ? (parts[0][0] + parts[1][0]).toUpperCase() : n.slice(0, 2).toUpperCase();
  return { text: t || "??", bg: "#F4F3F0", color: "#3A3F4A" };
}

function dueInfo(due: string | null, status: string): { date: string; note: string; noteColor: string } {
  if (!due) return { date: "", note: "", noteColor: T.muted };
  const d = new Date(due);
  const dateStr = d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  if (status === "CANCELLED") return { date: dateStr, note: "", noteColor: T.muted };
  if (status === "COMPLETE") return { date: dateStr, note: "Done", noteColor: T.green };
  if (status === "SUBMITTED_FOR_REVIEW") return { date: dateStr, note: "Awaiting review", noteColor: T.amber };
  const diff = Math.floor((d.getTime() - Date.now()) / 86400000);
  if (diff < 0) return { date: dateStr, note: "Late", noteColor: T.red };
  if (diff === 0) return { date: dateStr, note: "Today", noteColor: T.muted };
  if (diff === 1) return { date: dateStr, note: "Tomorrow", noteColor: T.muted };
  if (diff <= 7) return { date: dateStr, note: `In ${diff} days`, noteColor: T.muted };
  return { date: dateStr, note: "", noteColor: T.muted };
}

function StatusDot({ status }: { status: string }) {
  const pill = STATUS_PILL[status] ?? STATUS_PILL.OPEN;
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
      {status === "OPEN" && <circle cx="8" cy="8" r="6" stroke={pill.color} strokeWidth="1.6" />}
      {status === "IN_PROGRESS" && <><circle cx="8" cy="8" r="6" stroke={pill.color} strokeWidth="1.6" /><path d="M8 2a6 6 0 0 1 0 12" fill={pill.color} /></>}
      {status === "SUBMITTED_FOR_REVIEW" && <><circle cx="8" cy="8" r="3" fill={pill.color} /><circle cx="8" cy="8" r="6" stroke={pill.color} strokeWidth="1.6" /></>}
      {status === "COMPLETE" && <><circle cx="8" cy="8" r="6" fill={pill.color} /><path d="M5 8l2 2 4-4" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></>}
      {status === "CANCELLED" && <><circle cx="8" cy="8" r="6" stroke={pill.color} strokeWidth="1.6" /><path d="M5.5 5.5l5 5M10.5 5.5l-5 5" stroke={pill.color} strokeWidth="1.4" strokeLinecap="round" /></>}
      {status === "REDO_REQUIRED" && <><circle cx="8" cy="8" r="6" stroke={pill.color} strokeWidth="1.6" /><path d="M6 6l4 4M10 6l-4 4" stroke={pill.color} strokeWidth="1.4" strokeLinecap="round" /></>}
    </svg>
  );
}

interface AssetNode { id: string; name: string; tagId: string | null; type: string; parentId: string | null }

const DEPTH_COLORS = ["#2D7A3E", "#1F4FC4", "#0E7C77", "#6941C6", "#8A4B08"];
const DEPTH_BGS = ["#EAF5EC", "#EEF2FC", "#E9F5F4", "#F2EEFB", "#FDF3E4"];

function AssetFilterPicker({ assetSearch, setAssetSearch, assetFilter, onSelect, onClose }: { assetSearch: string; setAssetSearch: (v: string) => void; assetFilter: string; onSelect: (name: string) => void; onClose: () => void }) {
  const assetsQ = useQuery({ queryKey: ["assets-for-filter"], queryFn: () => apiFetch<AssetNode[]>("/activities/assets") });
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const all = assetsQ.data ?? [];

  const { childMap, roots } = useMemo(() => {
    const cm = new Map<string, AssetNode[]>();
    const r: AssetNode[] = [];
    for (const n of all) { if (n.parentId) { const l = cm.get(n.parentId) ?? []; l.push(n); cm.set(n.parentId, l); } else r.push(n); }
    return { childMap: cm, roots: r };
  }, [all]);

  const matchesSearch = (n: AssetNode, q: string): boolean => {
    if (n.name.toLowerCase().includes(q) || (n.tagId ?? "").toLowerCase().includes(q)) return true;
    return (childMap.get(n.id) ?? []).some((c) => matchesSearch(c, q));
  };

  const countAssets = (id: string): number => {
    let c = 0;
    for (const k of childMap.get(id) ?? []) { if (k.type === "ASSET") c++; c += countAssets(k.id); }
    return c;
  };

  const q = assetSearch.toLowerCase();
  const isSelectable = (n: AssetNode) => n.type === "ASSET" || n.type === "SUBASSET";

  const renderNode = (node: AssetNode, depth: number): React.ReactNode => {
    const kids = (childMap.get(node.id) ?? []).filter((c) => !q || matchesSearch(c, q));
    const isExp = expanded.has(node.id) || !!q;
    const toggle = () => setExpanded((prev) => { const s = new Set(prev); if (s.has(node.id)) s.delete(node.id); else s.add(node.id); return s; });
    const sel = isSelectable(node);
    const dc = DEPTH_COLORS[Math.min(depth, DEPTH_COLORS.length - 1)];
    const db = DEPTH_BGS[Math.min(depth, DEPTH_BGS.length - 1)];
    const isSel = assetFilter === node.name;

    if (!sel) {
      return (
        <div key={node.id}>
          <div onClick={toggle} style={{ display: "flex", alignItems: "center", gap: "8px", padding: `8px 12px 8px ${12 + depth * 16}px`, cursor: "pointer", borderBottom: "1px solid #F1F0EC" }}>
            {kids.length > 0 && <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#6B6F78" strokeWidth="2.5" strokeLinecap="round" style={{ flexShrink: 0, transform: isExp ? "rotate(90deg)" : "none", transition: "transform 150ms" }}><polyline points="9 18 15 12 9 6"/></svg>}
            <div style={{ width: "24px", height: "24px", borderRadius: "6px", backgroundColor: db, display: "grid", placeItems: "center", flexShrink: 0 }}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={dc} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
            </div>
            <span style={{ flex: 1, fontSize: "13px", fontWeight: 600, color: "#1A1D23" }}>{node.name}</span>
            <span style={{ fontSize: "11px", color: "#8A8E96" }}>{countAssets(node.id)} assets</span>
          </div>
          {isExp && kids.map((c) => renderNode(c, depth + 1))}
        </div>
      );
    }

    return (
      <div key={node.id} onClick={() => onSelect(node.name)} style={{
        display: "flex", alignItems: "center", gap: "10px", padding: `8px 12px 8px ${12 + depth * 16}px`, cursor: "pointer",
        backgroundColor: isSel ? "#EEF2FC" : "transparent", borderLeft: isSel ? "3px solid #1F4FC4" : "3px solid transparent", borderBottom: "1px solid #F4F3F0", transition: "background-color 150ms",
      }}
        onMouseEnter={(e) => { if (!isSel) (e.currentTarget as HTMLDivElement).style.backgroundColor = "#FAFAF8"; }}
        onMouseLeave={(e) => { (e.currentTarget as HTMLDivElement).style.backgroundColor = isSel ? "#EEF2FC" : "transparent"; }}>
        <div style={{ width: "24px", height: "24px", borderRadius: "6px", backgroundColor: "#FEF3F2", display: "grid", placeItems: "center", flexShrink: 0 }}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#C4391F" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="M3.27 6.96L12 12.01l8.73-5.05"/><path d="M12 22.08V12"/></svg>
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: "13px", fontWeight: 500, color: "#1A1D23", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{node.name}</div>
          {node.tagId && <div style={{ fontSize: "11px", color: "#8A8E96" }}>{node.tagId}</div>}
        </div>
      </div>
    );
  };

  return (
    <div style={{ marginBottom: "12px", border: `1px solid ${T.border}`, borderRadius: "10px", backgroundColor: "#fff", overflow: "hidden", animation: "slideDown 200ms ease-out" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 14px", borderBottom: `1px solid ${T.divider}` }}>
        <span style={{ fontSize: "14px", fontWeight: 600, color: T.text, fontFamily: T.font }}>Asset</span>
        <button onClick={onClose} style={{ border: "none", backgroundColor: "transparent", cursor: "pointer", padding: "2px" }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.muted} strokeWidth="2" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
      <div style={{ padding: "8px 14px", borderBottom: `1px solid ${T.divider}` }}>
        <input placeholder="Search by name or tag ID" value={assetSearch} onChange={(e) => setAssetSearch(e.target.value)} style={{ width: "100%", height: "36px", border: `1px solid ${T.inputBorder}`, borderRadius: "8px", padding: "0 10px", fontSize: "13px", color: T.text, fontFamily: T.font, boxSizing: "border-box" }} />
      </div>
      <div onClick={() => onSelect("")} style={{ padding: "10px 14px", cursor: "pointer", color: T.blue, fontSize: "14px", fontWeight: 500, fontFamily: T.font, borderBottom: `1px solid ${T.divider}` }}>Any asset</div>
      <div style={{ maxHeight: "320px", overflowY: "auto" }}>
        {assetsQ.isPending ? <div style={{ padding: "16px", textAlign: "center", color: T.muted, fontSize: "13px" }}>Loading assets...</div> :
          roots.filter((r) => !q || matchesSearch(r, q)).map((r) => renderNode(r, 0))}
      </div>
    </div>
  );
}

export function TasksListPage({ items, isLoading, orgName, hasMore, isFetchingMore, onLoadMore, missingIds }: { items: TaskItem[]; isLoading: boolean; orgName?: string; title?: string; hasMore?: boolean; isFetchingMore?: boolean; onLoadMore?: () => void; missingIds?: Set<string> }) {
  const s = useStyles();
  const navigate = useNavigate();
  const [tab, setTab] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [assigneeFilter, setAssigneeFilter] = useState("");
  const [assetFilter, setAssetFilter] = useState("");
  const [dueFilter, setDueFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [showOperatorPicker, setShowOperatorPicker] = useState(false);
  const [showAssetPicker, setShowAssetPicker] = useState(false);
  const [operatorSearch, setOperatorSearch] = useState("");
  const [assetSearch, setAssetSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [showCreate, setShowCreate] = useState(false);
  const [sortField, setSortField] = useState<"title" | "dueDate" | "createdAt">("dueDate");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const { data: serverCounts } = useActivityCounts();

  const counts = useMemo(() => {
    if (serverCounts) {
      const total = serverCounts.assigned + serverCounts.inReview + serverCounts.completed + serverCounts.drafts + (serverCounts.cancelled ?? 0);
      return {
        ALL: total,
        ASSIGNED: serverCounts.assigned,
        NEEDS_REVIEW: serverCounts.inReview,
        COMPLETE: serverCounts.completed,
        DRAFT: serverCounts.drafts,
        CANCELED: serverCounts.cancelled ?? 0,
      };
    }
    const byStatus: Record<string, number> = {};
    items.forEach((t) => { byStatus[t.status] = (byStatus[t.status] ?? 0) + 1; });
    const c: Record<string, number> = {};
    for (const key of TAB_ORDER) {
      const statuses = TAB_STATUSES[key];
      if (!statuses || statuses.length === 0) {
        c[key] = items.filter((t) => t.status !== "CANCELLED").length;
      } else {
        c[key] = statuses.reduce((sum, s) => sum + (byStatus[s] ?? 0), 0);
      }
    }
    return c;
  }, [items, serverCounts]);

  const assignees = useMemo(() => {
    const set = new Set<string>();
    items.forEach((t) => { if (t.assignedToName) set.add(t.assignedToName); });
    return Array.from(set).sort();
  }, [items]);


  const nonCancelledItems = useMemo(() => items.filter((t) => t.status !== "CANCELLED"), [items]);
  const assignedCount = serverCounts?.assigned ?? counts.ASSIGNED ?? 0;
  const inReviewCount = serverCounts?.inReview ?? (counts as Record<string, number>).NEEDS_REVIEW ?? 0;
  const completeCount = serverCounts?.completed ?? counts.COMPLETE ?? 0;
  const [now] = useState(() => Date.now());
  const overdueCount = items.filter((t) => ["OPEN", "IN_PROGRESS", "REDO_REQUIRED"].includes(t.status) && t.dueDate && new Date(t.dueDate).getTime() < now).length;
  const dueThisWeek = items.filter((t) => t.status === "OPEN" && t.dueDate && (() => { const d = Math.floor((new Date(t.dueDate!).getTime() - now) / 86400000); return d >= 0 && d <= 7; })()).length;
  const oldestOverdue = items.reduce((max, t) => {
    if (!["OPEN", "IN_PROGRESS"].includes(t.status) || !t.dueDate) return max;
    const d = Math.floor((now - new Date(t.dueDate).getTime()) / 86400000);
    return d > max ? d : max;
  }, 0);

  const filtered = useMemo(() => {
    let list = nonCancelledItems;
    const tabStatuses = TAB_STATUSES[tab];
    if (tabStatuses && tabStatuses.length > 0) list = list.filter((t) => tabStatuses.includes(t.status));
    if (statusFilter) list = list.filter((t) => t.status === statusFilter);
    if (typeFilter) list = list.filter((t) => (t.type ?? "PROCEDURE") === typeFilter);
    if (assigneeFilter) list = list.filter((t) => t.assignedToName === assigneeFilter);
    if (assetFilter) list = list.filter((t) => (t.assetFullPath ?? "") === assetFilter);
    if (dueFilter === "today") list = list.filter((t) => t.dueDate && new Date(t.dueDate).toDateString() === new Date().toDateString());
    if (dueFilter === "week") list = list.filter((t) => t.dueDate && (() => { const d = Math.floor((new Date(t.dueDate!).getTime() - Date.now()) / 86400000); return d >= 0 && d <= 7; })());
    if (dueFilter === "overdue") list = list.filter((t) => ["OPEN", "IN_PROGRESS", "REDO_REQUIRED"].includes(t.status) && t.dueDate && new Date(t.dueDate) < new Date());
    if (overdueOnly) list = list.filter((t) => ["OPEN", "IN_PROGRESS", "REDO_REQUIRED"].includes(t.status) && t.dueDate && new Date(t.dueDate) < new Date());
    if (search) {
      const q = search.toLowerCase();
      list = list.filter((t) => t.title.toLowerCase().includes(q) || (t.assetFullPath ?? "").toLowerCase().includes(q) || t.id.toLowerCase().includes(q));
    }
    list = [...list].sort((a, b) => {
      const dir = sortDir === "asc" ? 1 : -1;
      if (sortField === "title") return dir * a.title.localeCompare(b.title);
      if (sortField === "dueDate") return dir * ((a.dueDate ?? "").localeCompare(b.dueDate ?? ""));
      return dir * ((a.createdAt ?? "").localeCompare(b.createdAt ?? ""));
    });
    return list;
  }, [items, tab, search, assigneeFilter, assetFilter, dueFilter, overdueOnly, sortField, sortDir]);

  const allChecked = filtered.length > 0 && filtered.every((t) => selected.has(t.id));
  const toggleAll = () => {
    if (allChecked) setSelected(new Set());
    else setSelected(new Set(filtered.map((t) => t.id)));
  };

  return (
    <div className={s.page}>
      {/* Header */}
      <div className={s.headerRow}>
        <div className={s.headerLeft}>
          <Text className={s.breadcrumb}>{orgName ?? "AiQMate Test Org"} &middot; Work</Text>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div style={{ width: "36px", height: "36px", borderRadius: "10px", backgroundColor: "#FDF3E4", display: "grid", placeItems: "center", flexShrink: 0 }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#8A4B08" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 12l2 2 4-4"/><line x1="3" y1="9" x2="21" y2="9"/></svg>
            </div>
            <h1 className={s.h1} style={{ fontFamily: T.font }}>Activities</h1>
          </div>
          <Text className={s.desc}>Activities of your organisation. Open one to see its details and attributes.</Text>
        </div>
        <div className={s.headerRight}>
          <Button appearance="primary" size="medium" icon={<Add24Regular />} style={{ height: 40, backgroundColor: T.blue, fontWeight: 600 }} onClick={() => setShowCreate(true)}>
            Create Activity
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className={s.summaryGrid}>
        {[
          { label: "Assigned", val: assignedCount, sub: `${dueThisWeek} due this week`, iconBg: T.blueTint, iconColor: T.blue, icon: <><circle cx="10" cy="10" r="7" stroke="currentColor" strokeWidth="1.6" fill="none" /><path d="M10 3a7 7 0 0 1 0 14" fill="currentColor" /></> },
          { label: "Needs Review", val: inReviewCount, sub: inReviewCount > 0 ? `${inReviewCount} awaiting approval` : "none pending", iconBg: T.amberTint, iconColor: T.amber, icon: <><circle cx="10" cy="10" r="7" stroke="currentColor" strokeWidth="1.6" fill="none" /><polyline points="10 6 10 10 13 12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" fill="none" /></> },
          { label: "Overdue", val: overdueCount, sub: oldestOverdue > 0 ? `oldest ${oldestOverdue} days` : "", iconBg: T.redTint, iconColor: T.red, icon: <><circle cx="10" cy="10" r="7" stroke="currentColor" strokeWidth="1.6" fill="none" /><path d="M5.5 5.5l9 9M14.5 5.5l-9 9" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" fill="none" /></> },
          { label: "Completed", val: completeCount, sub: nonCancelledItems.length > 0 ? `of ${nonCancelledItems.length} · ${Math.round((completeCount / nonCancelledItems.length) * 100)}%` : "", iconBg: T.greenTint, iconColor: T.green, icon: <><circle cx="10" cy="10" r="7" stroke="currentColor" strokeWidth="1.6" fill="none" /><path d="M7 10l2 2 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none" /></> },
        ].map(({ label, val, sub, iconBg, iconColor, icon }) => (
          <div key={label} className={s.summaryCard}>
            <span className={s.summaryIcon} style={{ backgroundColor: iconBg, color: iconColor }}>
              <svg width="20" height="20" viewBox="0 0 20 20">{icon}</svg>
            </span>
            <div>
              <Text className={s.summaryLabel}>{label}</Text>
              <div style={{ display: "flex", alignItems: "baseline" }}>
                <Text className={s.summaryVal}>{val}</Text>
                {sub && <Text className={s.summarySub}>{sub}</Text>}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Table Card */}
      <div className={s.tableCard}>
        {/* Search + Filter + Category pills — single row */}
        <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 20px", overflowX: "auto" }}>
          <div style={{ position: "relative", minWidth: "200px", flex: "0 0 220px" }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.muted} strokeWidth="1.8" strokeLinecap="round" style={{ position: "absolute", left: "12px", top: "11px", pointerEvents: "none" }}><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by title, asset or description" style={{ width: "100%", height: "38px", border: `1px solid ${T.inputBorder}`, borderRadius: "99px", padding: "0 14px 0 36px", fontSize: "13px", color: T.text, fontFamily: T.font, boxSizing: "border-box", backgroundColor: "#fff", transition: "border-color 150ms, box-shadow 150ms", outline: "none" }}
              onFocus={(e) => { e.currentTarget.style.borderColor = T.blue; e.currentTarget.style.boxShadow = `0 0 0 2px ${T.blue}20`; }}
              onBlur={(e) => { e.currentTarget.style.borderColor = T.inputBorder; e.currentTarget.style.boxShadow = "none"; }}
            />
          </div>
          {(() => {
            const activeCount = [statusFilter, typeFilter, assigneeFilter, assetFilter, dueFilter, overdueOnly ? "y" : ""].filter(Boolean).length;
            return (
              <button className={s.filterBtn} onClick={() => setShowFilters(!showFilters)} style={{ ...(activeCount > 0 ? { borderColor: T.blue, color: T.blue } : {}), height: "38px", borderRadius: "99px", display: "inline-flex", alignItems: "center", gap: "6px" }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><line x1="4" y1="6" x2="20" y2="6"/><line x1="6" y1="12" x2="18" y2="12"/><line x1="8" y1="18" x2="16" y2="18"/></svg>
                Filters{activeCount > 0 ? ` (${activeCount})` : ""}
              </button>
            );
          })()}
          <div style={{ width: "1px", height: "24px", backgroundColor: T.divider, flexShrink: 0 }} />
          {[
            { key: "", label: "All", count: counts.ALL ?? 0, color: T.blue, bg: T.blueTint, iconPaths: ["M4 6h16", "M4 12h16", "M4 18h16"] },
            { key: "ASSIGNED", label: "Assigned", count: counts.ASSIGNED ?? 0, color: "#1F4FC4", bg: "#EEF2FC", iconPaths: ["M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z", "M12 2a10 10 0 0 1 0 20"] },
            { key: "NEEDS_REVIEW", label: "Needs review", count: counts.NEEDS_REVIEW ?? 0, color: "#8A4B08", bg: "#FDF3E4", iconPaths: ["M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z", "M12 6v6l4 2"] },
            { key: "COMPLETE", label: "Completed", count: counts.COMPLETE ?? 0, color: "#2D7A3E", bg: "#EAF5EC", iconPaths: ["M22 11.08V12a10 10 0 1 1-5.93-9.14", "M22 4L12 14.01l-3-3"] },
            { key: "DRAFT", label: "Drafts", count: counts.DRAFT ?? 0, color: "#6B6F78", bg: "#F4F3F0", iconPaths: ["M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z", "M14 2v6h6"] },
            { key: "CANCELED", label: "Canceled", count: counts.CANCELED ?? 0, color: "#6B6F78", bg: "#F4F3F0", iconPaths: ["M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z", "M18 6L6 18M6 6l12 12"] },
          ].map((c) => {
            const sel = tab === (c.key || "ALL");
            return (
              <button key={c.key || "ALL"} onClick={() => setTab(c.key || "ALL")} style={{
                height: "36px", padding: "0 14px", borderRadius: "99px", fontSize: "13px", fontWeight: sel ? 600 : 500, cursor: "pointer", fontFamily: T.font,
                border: sel ? `1.5px solid ${c.color}` : `1px solid ${T.border}`, backgroundColor: sel ? c.bg : "#fff", color: sel ? c.color : T.textSec,
                display: "inline-flex", alignItems: "center", gap: "6px", transition: "all 200ms", whiteSpace: "nowrap", flexShrink: 0,
              }}>
                <div style={{ width: "20px", height: "20px", borderRadius: "5px", backgroundColor: sel ? `${c.color}20` : T.greyTint, display: "grid", placeItems: "center", flexShrink: 0, transition: "background-color 200ms" }}>
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke={sel ? c.color : T.muted} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ transition: "stroke 200ms" }}>
                    {c.iconPaths.map((d, i) => <path key={i} d={d}/>)}
                  </svg>
                </div>
                {c.label} <span style={{ fontSize: "12px", fontWeight: 700, color: sel ? c.color : T.muted, transition: "color 200ms" }}>{c.count}</span>
              </button>
            );
          })}
        </div>

        {/* Filter Panel */}
        {showFilters && (
          <div style={{ padding: "16px 20px", borderBottom: `1px solid ${T.divider}`, animation: "slideDown 200ms ease-out" }}>
            <style>{`@keyframes slideDown { from { opacity: 0; max-height: 0; } to { opacity: 1; max-height: 500px; } }`}</style>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
              <span style={{ fontSize: "15px", fontWeight: 600, color: T.text, fontFamily: T.font }}>Filters</span>
              <button onClick={() => setShowFilters(false)} style={{ border: "none", backgroundColor: "transparent", cursor: "pointer", padding: "4px" }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={T.muted} strokeWidth="2" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>

            {/* STATUS */}
            <div style={{ marginBottom: "16px" }}>
              <div style={{ fontSize: "11px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: T.muted, marginBottom: "8px", fontFamily: T.font }}>Status</div>
              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                {[
                  { key: "", label: "Any", icon: "" },
                  { key: "OPEN", label: "Not Started", icon: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z" },
                  { key: "IN_PROGRESS", label: "In Progress", icon: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM12 6v6l4 2" },
                  { key: "REDO_REQUIRED", label: "Redo Requested", icon: "M1 4v6h6M23 20v-6h-6M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15" },
                  { key: "SUBMITTED_FOR_REVIEW", label: "In Review", icon: "M22 11.08V12a10 10 0 1 1-5.93-9.14" },
                ].map((opt) => {
                  const sel = statusFilter === opt.key;
                  return (
                    <button key={opt.key} onClick={() => setStatusFilter(opt.key)} style={{
                      height: "32px", padding: "0 14px", borderRadius: "99px", fontSize: "12px", fontWeight: 500, cursor: "pointer", fontFamily: T.font,
                      border: sel ? `1.5px solid ${T.blue}` : `1px solid ${T.border}`, backgroundColor: sel ? T.blueTint : "#fff", color: sel ? T.blue : T.textSec,
                      display: "inline-flex", alignItems: "center", gap: "5px", transition: "all 200ms",
                    }}>
                      {opt.icon && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={opt.icon}/></svg>}
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* TYPE */}
            <div style={{ marginBottom: "16px" }}>
              <div style={{ fontSize: "11px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: T.muted, marginBottom: "8px", fontFamily: T.font }}>Type</div>
              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                {[
                  { key: "", label: "Any", color: T.blue },
                  { key: "PROCEDURE", label: "Procedure", color: "#1F4FC4" },
                  { key: "ROUTINE", label: "Routine", color: "#6941C6" },
                  { key: "INSPECTION", label: "Inspection", color: "#0E7C77" },
                  { key: "BDA", label: "BDA", color: "#B42335" },
                  { key: "AUDIT", label: "Audit", color: "#8A4B08" },
                ].map((opt) => {
                  const sel = typeFilter === opt.key;
                  return (
                    <button key={opt.key} onClick={() => setTypeFilter(opt.key)} style={{
                      height: "32px", padding: "0 14px", borderRadius: "99px", fontSize: "12px", fontWeight: 500, cursor: "pointer", fontFamily: T.font,
                      border: sel ? `1.5px solid ${opt.color}` : `1px solid ${T.border}`, backgroundColor: sel ? `${opt.color}10` : "#fff", color: sel ? opt.color : T.textSec,
                      display: "inline-flex", alignItems: "center", gap: "5px", transition: "all 200ms",
                    }}>
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* DUE */}
            <div style={{ marginBottom: "16px" }}>
              <div style={{ fontSize: "11px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: T.muted, marginBottom: "8px", fontFamily: T.font }}>Due</div>
              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                {[
                  { key: "", label: "Any" },
                  { key: "today", label: "Today" },
                  { key: "week", label: "This week" },
                  { key: "overdue", label: "Overdue" },
                ].map((opt) => {
                  const sel = dueFilter === opt.key;
                  return (
                    <button key={opt.key} onClick={() => { setDueFilter(opt.key); if (opt.key === "overdue") setOverdueOnly(true); else setOverdueOnly(false); }} style={{
                      height: "32px", padding: "0 14px", borderRadius: "99px", fontSize: "12px", fontWeight: 500, cursor: "pointer", fontFamily: T.font,
                      border: sel ? `1.5px solid ${T.blue}` : `1px solid ${T.border}`, backgroundColor: sel ? T.blueTint : "#fff", color: sel ? T.blue : T.textSec,
                      display: "inline-flex", alignItems: "center", gap: "5px", transition: "all 200ms",
                    }}>
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* SORT */}
            <div style={{ marginBottom: "16px" }}>
              <div style={{ fontSize: "11px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: T.muted, marginBottom: "8px", fontFamily: T.font }}>Sort by</div>
              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                {[
                  { key: "dueDate-asc", label: "Scheduled soonest" },
                  { key: "dueDate-desc", label: "Scheduled latest" },
                  { key: "createdAt-desc", label: "Newest" },
                  { key: "createdAt-asc", label: "Oldest" },
                ].map((opt) => {
                  const sel = `${sortField}-${sortDir}` === opt.key;
                  return (
                    <button key={opt.key} onClick={() => { const [f, d] = opt.key.split("-") as ["createdAt" | "title" | "dueDate", "asc" | "desc"]; setSortField(f); setSortDir(d); }} style={{
                      height: "32px", padding: "0 14px", borderRadius: "99px", fontSize: "12px", fontWeight: 500, cursor: "pointer", fontFamily: T.font,
                      border: sel ? `1.5px solid ${T.blue}` : `1px solid ${T.border}`, backgroundColor: sel ? T.blueTint : "#fff", color: sel ? T.blue : T.textSec,
                      display: "inline-flex", alignItems: "center", gap: "5px", transition: "all 200ms",
                    }}>{opt.label}</button>
                  );
                })}
              </div>
            </div>

            {/* MORE - Operator & Asset as clickable rows that open sub-panels */}
            <div style={{ marginBottom: "12px" }}>
              <div style={{ fontSize: "11px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: T.muted, marginBottom: "8px", fontFamily: T.font }}>More</div>
              <div style={{ border: `1px solid ${T.border}`, borderRadius: "10px", backgroundColor: "#fff", overflow: "hidden" }}>
                <div onClick={() => setShowOperatorPicker(!showOperatorPicker)} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 14px", cursor: "pointer", transition: "background-color 150ms" }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLDivElement).style.backgroundColor = T.greyTint; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLDivElement).style.backgroundColor = "transparent"; }}>
                  <span style={{ fontSize: "14px", fontWeight: 500, color: T.text, fontFamily: T.font }}>Assignee</span>
                  <span style={{ fontSize: "13px", color: T.blue, fontFamily: T.font }}>{assigneeFilter || "Any operator"} <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke={T.blue} strokeWidth="2.5" strokeLinecap="round" style={{ verticalAlign: "middle" }}><polyline points="9 18 15 12 9 6"/></svg></span>
                </div>
                <div style={{ borderTop: `1px solid ${T.divider}` }} />
                <div onClick={() => setShowAssetPicker(!showAssetPicker)} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 14px", cursor: "pointer", transition: "background-color 150ms" }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLDivElement).style.backgroundColor = T.greyTint; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLDivElement).style.backgroundColor = "transparent"; }}>
                  <span style={{ fontSize: "14px", fontWeight: 500, color: T.text, fontFamily: T.font }}>Asset</span>
                  <span style={{ fontSize: "13px", color: T.blue, fontFamily: T.font }}>{assetFilter || "Any asset"} <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke={T.blue} strokeWidth="2.5" strokeLinecap="round" style={{ verticalAlign: "middle" }}><polyline points="9 18 15 12 9 6"/></svg></span>
                </div>
              </div>
            </div>

            {/* Operator picker sub-panel */}
            {showOperatorPicker && (
              <div style={{ marginBottom: "12px", border: `1px solid ${T.border}`, borderRadius: "10px", backgroundColor: "#fff", overflow: "hidden", animation: "slideDown 200ms ease-out" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 14px", borderBottom: `1px solid ${T.divider}` }}>
                  <span style={{ fontSize: "14px", fontWeight: 600, color: T.text, fontFamily: T.font }}>Filter by Operator</span>
                  <button onClick={() => setShowOperatorPicker(false)} style={{ border: "none", backgroundColor: "transparent", cursor: "pointer", padding: "2px" }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.muted} strokeWidth="2" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                  </button>
                </div>
                <div style={{ padding: "8px 14px", borderBottom: `1px solid ${T.divider}` }}>
                  <input placeholder="Search by name or email" value={operatorSearch} onChange={(e) => setOperatorSearch(e.target.value)} style={{ width: "100%", height: "36px", border: `1px solid ${T.inputBorder}`, borderRadius: "8px", padding: "0 10px", fontSize: "13px", color: T.text, fontFamily: T.font, boxSizing: "border-box" }} />
                </div>
                <div style={{ fontSize: "12px", color: T.muted, padding: "6px 14px", fontFamily: T.font }}>{assignees.length} people</div>
                <div onClick={() => { setAssigneeFilter(""); setShowOperatorPicker(false); }} style={{ padding: "10px 14px", cursor: "pointer", color: T.blue, fontSize: "14px", fontWeight: 500, fontFamily: T.font, borderBottom: `1px solid ${T.divider}` }}>Any operator</div>
                <div style={{ maxHeight: "240px", overflowY: "auto" }}>
                  {assignees.filter((a) => !operatorSearch || a.toLowerCase().includes(operatorSearch.toLowerCase())).map((a) => {
                    const initials = a.split(" ").map((w) => w[0]).join("").substring(0, 2).toUpperCase();
                    return (
                      <div key={a} onClick={() => { setAssigneeFilter(a); setShowOperatorPicker(false); setOperatorSearch(""); }} style={{
                        display: "flex", alignItems: "center", gap: "12px", padding: "10px 14px", cursor: "pointer", borderTop: `1px solid ${T.divider}`,
                        backgroundColor: assigneeFilter === a ? T.blueTint : "transparent", transition: "background-color 150ms",
                      }}
                        onMouseEnter={(e) => { if (assigneeFilter !== a) (e.currentTarget as HTMLDivElement).style.backgroundColor = T.greyTint; }}
                        onMouseLeave={(e) => { (e.currentTarget as HTMLDivElement).style.backgroundColor = assigneeFilter === a ? T.blueTint : "transparent"; }}>
                        <div style={{ width: "32px", height: "32px", borderRadius: "50%", backgroundColor: T.greyTint, display: "grid", placeItems: "center", fontSize: "11px", fontWeight: 600, color: T.textSec, fontFamily: T.font, flexShrink: 0 }}>{initials}</div>
                        <div>
                          <div style={{ fontSize: "14px", fontWeight: 500, color: T.text, fontFamily: T.font }}>{a}</div>
                          <div style={{ fontSize: "12px", color: T.muted, fontFamily: T.font }}>Operator</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Asset picker sub-panel — full hierarchy tree from DB */}
            {showAssetPicker && <AssetFilterPicker assetSearch={assetSearch} setAssetSearch={setAssetSearch} assetFilter={assetFilter} onSelect={(name) => { setAssetFilter(name); setShowAssetPicker(false); setAssetSearch(""); }} onClose={() => setShowAssetPicker(false)} />}

            {/* Reset + Apply */}
            <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end", paddingTop: "8px", borderTop: `1px solid ${T.divider}` }}>
              <button onClick={() => { setStatusFilter(""); setTypeFilter(""); setAssigneeFilter(""); setAssetFilter(""); setDueFilter(""); setOverdueOnly(false); }} style={{
                height: "40px", padding: "0 24px", borderRadius: "8px", fontSize: "14px", fontWeight: 500, cursor: "pointer", fontFamily: T.font,
                border: `1px solid ${T.border}`, backgroundColor: "#fff", color: T.textSec, transition: "all 150ms", flex: 1,
              }}>Reset</button>
              <button onClick={() => setShowFilters(false)} style={{
                height: "40px", padding: "0 24px", borderRadius: "8px", fontSize: "14px", fontWeight: 600, cursor: "pointer", fontFamily: T.font,
                border: "none", backgroundColor: T.blue, color: "#fff", transition: "all 150ms", flex: 1,
              }}>Apply</button>
            </div>
          </div>
        )}

        {/* Table */}
        {isLoading ? (
          <div className={s.empty}>Loading activities...</div>
        ) : filtered.length === 0 ? (
          <div className={s.empty}>
            {search || overdueOnly || tab !== "ALL" ? "No tasks match your filters." : "Nothing dispatched here yet."}
            {(search || overdueOnly || tab !== "ALL") && (
              <div style={{ marginTop: 8 }}>
                <Button size="small" appearance="outline" onClick={() => { setSearch(""); setAssigneeFilter(""); setAssetFilter(""); setDueFilter(""); setOverdueOnly(false); setTab("ALL"); }}>Clear filters</Button>
              </div>
            )}
          </div>
        ) : (
          <div className={s.scroll}>
            <table className={s.table}>
              <thead>
                <tr>
                  <th className={`${s.th} ${s.thCheck}`}><Checkbox checked={allChecked} onChange={toggleAll} /></th>
                  <th className={`${s.th} ${s.thSort} ${sortField === "title" ? s.thActive : ""}`} onClick={() => { if (sortField === "title") setSortDir((d) => d === "asc" ? "desc" : "asc"); else { setSortField("title"); setSortDir("asc"); } }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>Title <svg width="10" height="10" viewBox="0 0 10 10"><path d="M5 2L8 5H2z" fill={sortField === "title" && sortDir === "asc" ? T.text : T.faint}/><path d="M5 8L2 5h6z" fill={sortField === "title" && sortDir === "desc" ? T.text : T.faint}/></svg></span>
                  </th>
                  <th className={s.th}>Status</th>
                  <th className={s.th}>Assigned to</th>
                  <th className={`${s.th} ${s.thSort} ${sortField === "dueDate" ? s.thActive : ""}`} onClick={() => { if (sortField === "dueDate") setSortDir((d) => d === "asc" ? "desc" : "asc"); else { setSortField("dueDate"); setSortDir("desc"); } }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>Scheduled <svg width="10" height="10" viewBox="0 0 10 10"><path d="M5 2L8 5H2z" fill={sortField === "dueDate" && sortDir === "asc" ? T.text : T.faint}/><path d="M5 8L2 5h6z" fill={sortField === "dueDate" && sortDir === "desc" ? T.text : T.faint}/></svg></span>
                  </th>
                  <th className={s.th}>Asset</th>
                  <th className={`${s.th} ${s.thAction}`}></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((t, idx) => {
                  const pill = STATUS_PILL[t.status] ?? STATUS_PILL.OPEN;
                  const ini = getInitials(t.assignedToName ?? "");
                  const due = dueInfo(t.dueDate, t.status);
                  const isCancelled = t.status === "CANCELLED";
                  const parts = t.title.split(" · ");
                  const titleName = parts[0];
                  const hasAsset = !!t.assetFullPath;

                  return (
                    <tr key={t.id} className={s.tr}>
                      <td className={s.tdCheck}>
                        <Checkbox checked={selected.has(t.id)} onChange={() => { const n = new Set(selected); if (n.has(t.id)) n.delete(t.id); else n.add(t.id); setSelected(n); }} />
                      </td>
                      <td className={s.td}>
                        <div className={s.titleCell}>
                          <span className={`${s.titleText} ${isCancelled ? s.titleCancelled : ""}`} onClick={() => void navigate({ to: `/work/activities/${t.id}` })}>{titleName}</span>
                          <span className={s.titleSub}>#T-{1240 - idx}</span>
                          {missingIds?.has(t.id) && <Badge appearance="tint" color="warning" size="small">Missing required attributes</Badge>}
                        </div>
                      </td>
                      <td className={s.td}>
                        <span className={s.statusPill} style={{ backgroundColor: pill.bg, color: pill.color }}>
                          <StatusDot status={t.status} />
                          {pill.label}
                        </span>
                      </td>
                      <td className={s.td}>
                        <div className={s.assigneeCell}>
                          <span className={s.avatar} style={{ backgroundColor: ini.bg, color: ini.color }}>{ini.text}</span>
                          <span style={{ fontSize: "13px" }}>{t.assignedToName ?? "Unassigned"}</span>
                        </div>
                      </td>
                      <td className={s.td}>
                        <div className={s.dueCell}>
                          <span className={s.dueDate}>{due.date || "-"}</span>
                          {due.note && <span className={s.dueSub} style={{ color: due.noteColor, fontWeight: due.noteColor === T.red ? 500 : 400 }}>{due.note}</span>}
                        </div>
                      </td>
                      <td className={s.td}>
                        <div className={s.assetCell}>
                          <span className={`${s.assetIcon} ${!hasAsset ? s.assetNone : ""}`}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={hasAsset ? T.muted : T.faint} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                              {hasAsset ? <><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M9 9h6M9 13h4"/></> : <><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></>}
                            </svg>
                          </span>
                          <span style={{ fontSize: "13px", color: hasAsset ? T.text : T.faint }}>{t.assetFullPath || "No asset"}</span>
                        </div>
                      </td>
                      <td className={s.tdAction} onClick={(e) => e.stopPropagation()}>
                        <Menu>
                          <MenuTrigger>
                            <button className={s.moreBtn} aria-label={`Actions for ${titleName}`}>
                              <MoreHorizontal24Regular style={{ width: 18, height: 18, color: T.muted }} />
                            </button>
                          </MenuTrigger>
                          <MenuPopover>
                            <MenuList>
                              <MenuItem onClick={() => void navigate({ to: `/work/activities/${t.id}` })}>View details</MenuItem>
                              {["OPEN", "IN_PROGRESS", "REDO_REQUIRED"].includes(t.status) && (
                                <MenuItem onClick={() => void navigate({ to: `/work/activities/${t.id}` })}>Reassign</MenuItem>
                              )}
                              {t.status === "OPEN" && (
                                <MenuItem onClick={() => void navigate({ to: `/work/activities/${t.id}` })}>Start activity</MenuItem>
                              )}
                              {t.status === "SUBMITTED_FOR_REVIEW" && (
                                <>
                                  <MenuItem onClick={() => void navigate({ to: `/work/activities/${t.id}` })}>Approve</MenuItem>
                                  <MenuItem onClick={() => void navigate({ to: `/work/activities/${t.id}` })}>Send back</MenuItem>
                                </>
                              )}
                              {!["COMPLETE", "CANCELLED", "DRAFT"].includes(t.status) && (
                                <MenuItem onClick={() => void navigate({ to: `/work/activities/${t.id}` })} style={{ color: T.red }}>Cancel activity</MenuItem>
                              )}
                            </MenuList>
                          </MenuPopover>
                        </Menu>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Footer */}
        {filtered.length > 0 && (
          <div className={s.footer}>
            <span>Showing 1&ndash;{filtered.length} of {filtered.length} Activities</span>
            <div className={s.footerBtns}>
              <Button appearance="outline" size="small" className={s.footerBtn} disabled>Previous</Button>
              <Button appearance="outline" size="small" className={s.footerBtn} disabled>Next</Button>
            </div>
          </div>
        )}
      </div>

      {hasMore && onLoadMore && (
        <div style={{ display: "flex", justifyContent: "center", padding: "16px 0" }}>
          <Button onClick={onLoadMore} disabled={isFetchingMore}>{isFetchingMore ? "Loading" : "Load more"}</Button>
        </div>
      )}

      <CreateTaskDialog open={showCreate} onClose={() => setShowCreate(false)} />
    </div>
  );
}
