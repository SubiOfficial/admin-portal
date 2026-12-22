import {
  Button,
  Input,
  Menu,
  MenuItem,
  MenuList,
  MenuPopover,
  MenuTrigger,
  Select,
  Skeleton,
  SkeletonItem,
  Text,
  Tooltip,
  makeStyles,
} from "@fluentui/react-components";
import {
  ClipboardTaskListLtr24Regular,
  ArrowRepeatAll24Regular,
  DocumentSearch24Regular,
  TaskListLtr24Regular,
  Wrench24Regular,
  Board24Regular,
  MoreHorizontal24Regular,
  Search24Regular,
  Dismiss12Regular,
  type FluentIcon,
} from "@fluentui/react-icons";
import { useMemo, useState } from "react";
import { D, moduleColor } from "@/lib/design";
import { formatCount, humanizeEnum } from "@/lib/format";

const MODULE_ICONS: Record<string, FluentIcon> = {
  PROCEDURE: ClipboardTaskListLtr24Regular,
  ROUTINE: ArrowRepeatAll24Regular,
  INSPECTION: DocumentSearch24Regular,
  TASK: TaskListLtr24Regular,
  GUIDE: ClipboardTaskListLtr24Regular,
  BDA: Wrench24Regular,
  AUDIT: Board24Regular,
};

const STATUS_STYLES: Record<string, { bg: string; color: string; dot: string }> = {
  PUBLISHED: { bg: "#EAF5EE", color: "#1E7A46", dot: "#1E7A46" },
  DRAFT: { bg: "#F2F4F7", color: "#475467", dot: "#475467" },
  PENDING_APPROVAL: { bg: "#FDF3E3", color: "#B26A00", dot: "#B26A00" },
  PendingApproval: { bg: "#FDF3E3", color: "#B26A00", dot: "#B26A00" },
  Draft: { bg: "#F2F4F7", color: "#475467", dot: "#475467" },
  Published: { bg: "#EAF5EE", color: "#1E7A46", dot: "#1E7A46" },
  ACTIVE: { bg: "#EAF5EE", color: "#1E7A46", dot: "#1E7A46" },
  Active: { bg: "#EAF5EE", color: "#1E7A46", dot: "#1E7A46" },
  ARCHIVED: { bg: "#F3F4F6", color: "#6B7280", dot: "#6B7280" },
  Archived: { bg: "#F3F4F6", color: "#6B7280", dot: "#6B7280" },
};

type SortKey = "title" | "status" | "category" | "updatedAt";
type SortDir = "asc" | "desc";

const useStyles = makeStyles({
  page: { display: "flex", flexDirection: "column", gap: "20px" },
  header: { display: "flex", alignItems: "center", gap: "16px", justifyContent: "space-between", flexWrap: "wrap" },
  headerLeft: { display: "flex", alignItems: "center", gap: "14px" },
  iconTile: { width: "48px", height: "48px", borderRadius: "12px", display: "grid", placeItems: "center", flexShrink: 0 },
  headerText: { display: "flex", flexDirection: "column", gap: "2px" },
  headerTitle: { fontSize: "26px", fontWeight: 700, color: D.text, letterSpacing: "-0.02em" },
  headerSub: { fontSize: "13px", color: D.textSecondary },
  strip: {
    display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: "10px",
  },
  kpi: {
    padding: "14px 18px", border: `1px solid ${D.cardBorder}`, borderRadius: "10px", backgroundColor: D.cardBg,
    boxShadow: "0 1px 3px rgba(0,0,0,.03)", display: "flex", alignItems: "center", gap: "12px", cursor: "pointer",
    transitionProperty: "border-color, box-shadow, transform", transitionDuration: "180ms",
    ":hover": { borderColor: "#c0c8d4", boxShadow: D.cardShadowHover, transform: "translateY(-1px)" } as Record<string, string>,
  },
  kpiActive: { borderColor: "#2F5BEA80", boxShadow: "0 0 0 2px #2F5BEA18, 0 2px 8px rgba(47,91,234,.08)" } as Record<string, string>,
  kpiDot: { width: "8px", height: "8px", borderRadius: "50%", flexShrink: 0 },
  kpiInfo: { flex: 1, display: "flex", flexDirection: "column", gap: "1px" },
  kpiNum: { fontSize: "20px", fontWeight: 700, fontVariantNumeric: "tabular-nums", color: D.text },
  kpiLabel: { fontSize: "11px", fontWeight: 500, color: D.textMuted, textTransform: "uppercase", letterSpacing: "0.04em" },
  card: { border: `1px solid ${D.cardBorder}`, borderRadius: "12px", backgroundColor: D.cardBg, boxShadow: D.cardShadow, overflow: "hidden" },
  toolbar: {
    display: "flex", alignItems: "center", gap: "10px", padding: "12px 20px",
    borderBottom: `1px solid #EEF0F4`, flexWrap: "wrap", backgroundColor: "#FAFBFC",
  },
  searchBox: { flex: "1 1 220px", minWidth: "160px" },
  filterGroup: { display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" },
  filterSelect: { minWidth: "140px" },
  activeFilters: { display: "flex", gap: "6px", flexWrap: "wrap", padding: "0 20px 10px", borderBottom: `1px solid #F0F2F5` },
  filterChip: {
    display: "inline-flex", alignItems: "center", gap: "4px", padding: "3px 10px", borderRadius: "14px",
    fontSize: "12px", fontWeight: 500, backgroundColor: "#EEF2FF", color: "#4338CA", cursor: "pointer",
    border: "1px solid #C7D2FE",
    ":hover": { backgroundColor: "#E0E7FF" },
  },
  resultCount: { fontSize: "12px", color: D.textMuted, marginLeft: "auto", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" },
  scroll: { overflowX: "auto" },
  table: { width: "100%", borderCollapse: "collapse", minWidth: "720px" },
  th: {
    textAlign: "left", padding: "11px 16px", color: D.textMuted, fontWeight: 600, fontSize: "10px",
    textTransform: "uppercase", letterSpacing: "0.06em", backgroundColor: "#F8F9FB",
    borderBottom: `1px solid ${D.cardBorder}`, whiteSpace: "nowrap", cursor: "pointer", userSelect: "none",
    transitionProperty: "color", transitionDuration: "120ms",
    ":hover": { color: D.text },
  },
  thActive: { color: D.info },
  thInner: { display: "inline-flex", alignItems: "center", gap: "4px" },
  sortIcon: { width: "12px", height: "12px", opacity: 0.5 },
  tr: {
    height: "56px", cursor: "pointer", borderBottom: "1px solid #F3F4F6",
    transitionProperty: "background-color", transitionDuration: "120ms",
    ":hover": { backgroundColor: "#F5F7FA" },
    ":focus-visible": { outline: `2px solid ${D.primary}`, outlineOffset: "-2px" },
  },
  td: { padding: "10px 16px", verticalAlign: "middle", fontSize: "13px" },
  titleCell: { display: "flex", flexDirection: "column", gap: "2px", maxWidth: "320px" },
  titleText: { fontSize: "14px", fontWeight: 600, color: D.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  assetText: { fontSize: "12px", color: D.textMuted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  codePill: {
    display: "inline-flex", alignItems: "center", padding: "2px 8px", backgroundColor: "#F3F4F6",
    borderRadius: "4px", fontFamily: "'JetBrains Mono', monospace", fontSize: "11px", color: D.textSecondary,
    letterSpacing: "0.02em",
  },
  statusChip: {
    display: "inline-flex", alignItems: "center", gap: "5px", padding: "3px 10px",
    borderRadius: "6px", fontSize: "12px", fontWeight: 600, whiteSpace: "nowrap",
  },
  categoryTag: {
    display: "inline-flex", padding: "2px 10px", borderRadius: "12px",
    border: `1px solid ${D.cardBorder}`, fontSize: "12px", color: D.textSecondary,
    backgroundColor: "#FAFBFC",
  },
  timeCell: { display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", color: D.textSecondary },
  empty: { padding: "80px 20px", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: "12px" },
  emptyIcon: { width: "56px", height: "56px", borderRadius: "14px", display: "grid", placeItems: "center", marginBottom: "4px" },
  footer: {
    display: "flex", justifyContent: "space-between", alignItems: "center",
    padding: "12px 20px", borderTop: `1px solid #EEF0F4`, fontSize: "12px", color: D.textMuted,
    backgroundColor: "#FAFBFC",
  },
  skelRow: { display: "flex", gap: "16px", padding: "16px 20px", borderBottom: "1px solid #F3F4F6" },
});

function relTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const d = Math.floor(diff / 86400000);
  if (d < 1) return "Today";
  if (d === 1) return "Yesterday";
  if (d < 7) return `${d} days ago`;
  if (d < 30) return `${Math.floor(d / 7)} weeks ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

interface ListItem {
  id: string;
  title: string;
  templateId?: string;
  status: string;
  category?: string | null;
  assetName?: string | null;
  updatedAt: string;
  createdByName?: string;
  version?: string | null;
}

interface Props {
  moduleKey: string;
  title: string;
  subtitle: string;
  items: ListItem[] | undefined;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onOpen: (item: ListItem) => void;
}

export function ModuleListPage({ moduleKey, title, subtitle, items, isLoading, isError, onRetry, onOpen }: Props) {
  const s = useStyles();
  const color = moduleColor(moduleKey);
  const Icon = MODULE_ICONS[moduleKey] ?? ClipboardTaskListLtr24Regular;
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>("updatedAt");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 7;

  const categories = useMemo(() => {
    const cats = new Set<string>();
    (items ?? []).forEach((i) => { if (i.category) cats.add(i.category); });
    return Array.from(cats).sort();
  }, [items]);

  const filtered = useMemo(() => {
    let list = items ?? [];
    if (statusFilter) list = list.filter((i) => i.status === statusFilter);
    if (categoryFilter) list = list.filter((i) => i.category === categoryFilter);
    if (search) {
      const q = search.toLowerCase();
      list = list.filter((i) =>
        i.title.toLowerCase().includes(q) ||
        (i.templateId ?? "").toLowerCase().includes(q) ||
        (i.assetName ?? "").toLowerCase().includes(q) ||
        (i.category ?? "").toLowerCase().includes(q)
      );
    }
    const sorted = [...list].sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case "title": cmp = a.title.localeCompare(b.title); break;
        case "status": cmp = a.status.localeCompare(b.status); break;
        case "category": cmp = (a.category ?? "").localeCompare(b.category ?? ""); break;
        case "updatedAt": cmp = new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime(); break;
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
    return sorted;
  }, [items, statusFilter, categoryFilter, search, sortKey, sortDir]);

  const statusCounts = useMemo(() => {
    const acc: Record<string, number> = {};
    (items ?? []).forEach((i) => { acc[i.status] = (acc[i.status] ?? 0) + 1; });
    return Object.entries(acc).sort((a, b) => b[1] - a[1]).slice(0, 4);
  }, [items]);

  const hasActiveFilters = statusFilter !== null || categoryFilter !== null;

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir(sortDir === "asc" ? "desc" : "asc");
    else { setSortKey(key); setSortDir(key === "updatedAt" ? "desc" : "asc"); }
    setCurrentPage(1);
  };

  const clearAll = () => { setSearch(""); setStatusFilter(null); setCategoryFilter(null); setCurrentPage(1); };
  const totalPages = Math.ceil(filtered.length / pageSize);
  const paged = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const sortHeader = (label: string, col: SortKey) => (
    <th className={`${s.th} ${sortKey === col ? s.thActive : ""}`} onClick={() => toggleSort(col)}>
      <span className={s.thInner}>
        {label}
        {sortKey === col && (
          <svg className={s.sortIcon} viewBox="0 0 12 12" fill="currentColor">
            {sortDir === "asc"
              ? <path d="M6 2L10 8H2L6 2Z" />
              : <path d="M6 10L2 4H10L6 10Z" />
            }
          </svg>
        )}
      </span>
    </th>
  );

  return (
    <div className={s.page}>
      {/* Header */}
      <div className={s.header}>
        <div className={s.headerLeft}>
          <span className={s.iconTile} style={{
            background: `linear-gradient(135deg, ${color}20, ${color}08)`,
            border: `1px solid ${color}30`,
            boxShadow: `0 4px 12px -4px ${color}40`,
          }}>
            <Icon style={{ color, width: 24, height: 24 }} />
          </span>
          <div className={s.headerText}>
            <Text className={s.headerTitle}>{title}</Text>
            <Text className={s.headerSub}>{subtitle}</Text>
          </div>
        </div>
      </div>

      {/* Summary strip */}
      {items && statusCounts.length > 0 && (
        <div className={s.strip}>
          <div className={`${s.kpi} ${statusFilter === null ? s.kpiActive : ""}`} onClick={() => setStatusFilter(null)} role="button" tabIndex={0}>
            <span className={s.kpiDot} style={{ backgroundColor: color }} />
            <div className={s.kpiInfo}>
              <Text className={s.kpiNum}>{formatCount(items.length)}</Text>
              <Text className={s.kpiLabel}>Total</Text>
            </div>
          </div>
          {statusCounts.map(([status, count]) => {
            const ss = STATUS_STYLES[status] ?? { bg: "#EFF6FF", color: "#1F5FBF", dot: "#1F5FBF" };
            return (
              <div key={status} className={`${s.kpi} ${statusFilter === status ? s.kpiActive : ""}`} onClick={() => setStatusFilter(statusFilter === status ? null : status)} role="button" tabIndex={0}>
                <span className={s.kpiDot} style={{ backgroundColor: ss.dot }} />
                <div className={s.kpiInfo}>
                  <Text className={s.kpiNum}>{formatCount(count)}</Text>
                  <Text className={s.kpiLabel}>{humanizeEnum(status)}</Text>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Table card */}
      <div className={s.card}>
        {/* Toolbar */}
        <div className={s.toolbar}>
          <Input
            className={s.searchBox}
            size="medium"
            placeholder="Search by title, asset, code or category..."
            contentBefore={<Search24Regular style={{ width: 16, height: 16, color: D.textMuted }} />}
            value={search}
            onChange={(_, d) => { setSearch(d.value); setCurrentPage(1); }}
          />
          <div className={s.filterGroup}>
            {categories.length > 0 && (
              <Select
                className={s.filterSelect}
                size="medium"
                value={categoryFilter ?? ""}
                onChange={(_, d) => { setCategoryFilter(d.value || null); setCurrentPage(1); }}
              >
                <option value="">All categories</option>
                {categories.map((cat) => <option key={cat} value={cat}>{humanizeEnum(cat)}</option>)}
              </Select>
            )}
          </div>
          <Text className={s.resultCount}>
            {items ? `${formatCount(filtered.length)} of ${formatCount(items.length)}` : "Loading..."}
          </Text>
        </div>

        {/* Active filter chips */}
        {hasActiveFilters && (
          <div className={s.activeFilters}>
            {statusFilter && (
              <span className={s.filterChip} onClick={() => setStatusFilter(null)}>
                Status: {humanizeEnum(statusFilter)} <Dismiss12Regular />
              </span>
            )}
            {categoryFilter && (
              <span className={s.filterChip} onClick={() => setCategoryFilter(null)}>
                Category: {humanizeEnum(categoryFilter)} <Dismiss12Regular />
              </span>
            )}
            <span className={s.filterChip} style={{ backgroundColor: "#FEF2F2", color: "#DC2626", borderColor: "#FECACA" }} onClick={clearAll}>
              Clear all <Dismiss12Regular />
            </span>
          </div>
        )}

        {/* Table */}
        {isLoading ? (
          <div>
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className={s.skelRow}>
                <Skeleton style={{ flex: 2 }}><SkeletonItem size={16} /></Skeleton>
                <Skeleton style={{ flex: 1 }}><SkeletonItem size={16} /></Skeleton>
                <Skeleton style={{ flex: 1 }}><SkeletonItem size={16} /></Skeleton>
                <Skeleton style={{ flex: 1 }}><SkeletonItem size={16} /></Skeleton>
              </div>
            ))}
          </div>
        ) : isError ? (
          <div className={s.empty}>
            <Text size={300} style={{ color: D.danger }}>Could not load data.</Text>
            <Button appearance="primary" size="small" onClick={onRetry}>Try again</Button>
          </div>
        ) : filtered.length === 0 ? (
          <div className={s.empty}>
            <span className={s.emptyIcon} style={{ background: `linear-gradient(135deg, ${color}14, ${color}06)`, border: `1px solid ${color}25` }}>
              <Icon style={{ color, width: 26, height: 26 }} />
            </span>
            <Text weight="semibold" size={400}>{search || hasActiveFilters ? "No results match your filters" : `No ${title.toLowerCase()} yet.`}</Text>
            <Text size={200} style={{ color: D.textSecondary, maxWidth: 320 }}>{search || hasActiveFilters ? "Try adjusting your search or filters to find what you're looking for." : `${title} will appear here once created.`}</Text>
            {(search || hasActiveFilters) && <Button size="small" appearance="outline" onClick={clearAll}>Clear all filters</Button>}
          </div>
        ) : (
          <div className={s.scroll}>
            <table className={s.table}>
              <thead>
                <tr>
                  {sortHeader("Title", "title")}
                  <th className={s.th}>Code</th>
                  {sortHeader("Status", "status")}
                  {sortHeader("Category", "category")}
                  {sortHeader("Updated", "updatedAt")}
                  <th className={s.th} style={{ width: 44 }}></th>
                </tr>
              </thead>
              <tbody>
                {paged.map((item) => {
                  const ss = STATUS_STYLES[item.status] ?? { bg: "#EFF6FF", color: "#1F5FBF", dot: "#1F5FBF" };
                  const parts = item.title.split(" · ");
                  const procTitle = parts[0];
                  const asset = parts.length > 1 ? parts.slice(1).join(" · ") : item.assetName;
                  const shortCode = (item.templateId ?? item.id).slice(0, 8);

                  return (
                    <tr key={item.id} className={s.tr} tabIndex={0} onClick={() => onOpen(item)} onKeyDown={(e) => { if (e.key === "Enter") onOpen(item); }}>
                      <td className={s.td}>
                        <div className={s.titleCell}>
                          <Tooltip content={item.title} relationship="description">
                            <Text className={s.titleText}>{procTitle}</Text>
                          </Tooltip>
                          {asset && <Text className={s.assetText}>{asset}</Text>}
                        </div>
                      </td>
                      <td className={s.td}>
                        <Tooltip content={item.templateId ?? item.id} relationship="description">
                          <span className={s.codePill}>{shortCode}</span>
                        </Tooltip>
                      </td>
                      <td className={s.td}>
                        <span className={s.statusChip} style={{ backgroundColor: ss.bg, color: ss.color }}>
                          <span style={{ width: 6, height: 6, borderRadius: "50%", backgroundColor: ss.dot }} />
                          {humanizeEnum(item.status)}
                        </span>
                      </td>
                      <td className={s.td}>
                        {item.category ? <span className={s.categoryTag}>{humanizeEnum(item.category)}</span> : <Text style={{ color: D.textMuted }}>-</Text>}
                      </td>
                      <td className={s.td}>
                        <div className={s.timeCell}>
                          <Tooltip content={new Date(item.updatedAt).toLocaleString("en-GB")} relationship="description">
                            <span>{relTime(item.updatedAt)}</span>
                          </Tooltip>
                        </div>
                      </td>
                      <td className={s.td} onClick={(e) => e.stopPropagation()}>
                        <Menu>
                          <MenuTrigger>
                            <Button appearance="subtle" size="small" icon={<MoreHorizontal24Regular />} aria-label="Actions" />
                          </MenuTrigger>
                          <MenuPopover>
                            <MenuList>
                              <MenuItem onClick={() => onOpen(item)}>Open</MenuItem>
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

        {/* Footer with pagination */}
        {filtered.length > 0 && (
          <div className={s.footer}>
            <Text>Showing {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filtered.length)} of {formatCount(filtered.length)} {title.toLowerCase()}</Text>
            {totalPages > 1 && (
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <Button size="small" appearance="outline" disabled={currentPage <= 1} onClick={() => setCurrentPage((p) => p - 1)} style={{ minWidth: "32px" }}>&lt;</Button>
                <Text style={{ fontSize: "12px", color: D.textMuted, fontVariantNumeric: "tabular-nums" }}>{currentPage} / {totalPages}</Text>
                <Button size="small" appearance="outline" disabled={currentPage >= totalPages} onClick={() => setCurrentPage((p) => p + 1)} style={{ minWidth: "32px" }}>&gt;</Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
