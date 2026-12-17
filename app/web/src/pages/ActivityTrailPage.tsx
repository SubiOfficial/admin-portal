// SPEC-038 US-005. Who did what and when in the Org Admin's own organisation, newest first, merged
// from tasks, people (identity), content revisions and audits.

import { Text } from "@fluentui/react-components";
import { useState } from "react";
import { ErrorPanel, LoadingTiles } from "@/components/Panels";
import { RequireRoles } from "@/components/RequireRoles";
import {
  TRAIL_PAGE_SIZE,
  TRAIL_SOURCES,
  TRAIL_SOURCE_LABEL,
  useActivityTrail,
  type TrailEntry,
  type TrailSource,
} from "@/lib/api/orgAdmin";
import { useSession } from "@/lib/auth/session";
import { formatMoment, humanizeEnum } from "@/lib/format";

const T = {
  text: "#1A1D23", textSec: "#3A3F4A", textMuted: "#6B6F78", textFaint: "#8A8E96",
  blue: "#1F4FC4", blueTint: "#EEF2FC",
  green: "#2D7A3E", greenTint: "#EAF5EC",
  red: "#B42335", redTint: "#FCEDEE",
  amber: "#D97A2B", amberTint: "#FDF5EC",
  purple: "#6941C6", purpleTint: "#F2EEFB",
  teal: "#0E7C77", tealTint: "#E9F5F4",
  border: "#E6E5E1", divider: "#EFEEEA",
  font: "'IBM Plex Sans', -apple-system, sans-serif",
} as const;

const SOURCE_CONFIG: Record<TrailSource, { color: string; bg: string; icon: React.ReactNode }> = {
  TASK: {
    color: T.blue, bg: T.blueTint,
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.blue} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>,
  },
  PEOPLE: {
    color: T.purple, bg: T.purpleTint,
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.purple} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>,
  },
  CONTENT: {
    color: T.teal, bg: T.tealTint,
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.teal} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>,
  },
  AUDIT: {
    color: T.amber, bg: T.amberTint,
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.amber} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>,
  },
};

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return formatMoment(iso);
}

function groupByDate(items: TrailEntry[]): { label: string; entries: TrailEntry[] }[] {
  const groups: Map<string, TrailEntry[]> = new Map();
  const today = new Date().toDateString();
  const yesterday = new Date(Date.now() - 86400000).toDateString();

  for (const item of items) {
    const d = new Date(item.occurredAt).toDateString();
    let label: string;
    if (d === today) label = "Today";
    else if (d === yesterday) label = "Yesterday";
    else label = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "short", day: "numeric" }).format(new Date(item.occurredAt));
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label)!.push(item);
  }
  return Array.from(groups.entries()).map(([label, entries]) => ({ label, entries }));
}

function ActivityTrailPageContent() {
  const session = useSession();
  const [page, setPage] = useState(1);
  const [source, setSource] = useState<TrailSource | "">("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const trail = useActivityTrail(session.user.id, {
    page,
    source: source || undefined,
    from: from || undefined,
    to: to || undefined,
  });
  const total = trail.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / (trail.data?.limit ?? TRAIL_PAGE_SIZE)));
  const groups = trail.data ? groupByDate(trail.data.items) : [];

  const sourceStats = trail.data
    ? TRAIL_SOURCES.map((s) => ({ key: s, count: trail.data!.items.filter((e) => e.source === s).length })).filter((s) => s.count > 0)
    : [];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px", fontFamily: T.font }}>
      {/* Page header */}
      <div>
        <Text style={{ fontSize: "24px", fontWeight: 700, color: T.text, fontFamily: T.font, display: "block" }}>
          Activity Trail
        </Text>
        <Text style={{ fontSize: "13px", color: T.textMuted, fontFamily: T.font }}>
          Who did what and when in your organisation, newest first
        </Text>
      </div>

      {/* Stats row */}
      <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
        <div style={{
          padding: "16px 20px", borderRadius: "12px", backgroundColor: "#fff", border: `1px solid ${T.border}`,
          display: "flex", alignItems: "center", gap: "12px", minWidth: 140,
        }}>
          <div style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: T.blueTint, display: "grid", placeItems: "center" }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={T.blue} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          </div>
          <div>
            <div style={{ fontSize: "22px", fontWeight: 700, color: T.text, lineHeight: 1.1 }}>{total}</div>
            <div style={{ fontSize: "11px", color: T.textMuted, fontWeight: 500 }}>Total events</div>
          </div>
        </div>
        {sourceStats.map((s) => {
          const cfg = SOURCE_CONFIG[s.key];
          return (
            <div key={s.key} style={{
              padding: "16px 20px", borderRadius: "12px", backgroundColor: "#fff", border: `1px solid ${T.border}`,
              display: "flex", alignItems: "center", gap: "12px", minWidth: 120,
              cursor: "pointer", transition: "box-shadow 150ms, border-color 150ms",
              borderColor: source === s.key ? cfg.color : T.border,
              boxShadow: source === s.key ? `0 0 0 1px ${cfg.color}` : "none",
            }}
              onClick={() => { setSource(source === s.key ? "" : s.key); setPage(1); }}
            >
              <div style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: cfg.bg, display: "grid", placeItems: "center" }}>
                {cfg.icon}
              </div>
              <div>
                <div style={{ fontSize: "22px", fontWeight: 700, color: cfg.color, lineHeight: 1.1 }}>{s.count}</div>
                <div style={{ fontSize: "11px", color: T.textMuted, fontWeight: 500 }}>{TRAIL_SOURCE_LABEL[s.key]}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Filters row */}
      <div style={{
        display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap",
        padding: "14px 18px", borderRadius: "12px", backgroundColor: "#fff", border: `1px solid ${T.border}`,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.textMuted} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>
          <span style={{ fontSize: "13px", fontWeight: 600, color: T.textSec }}>Filter</span>
        </div>
        <select
          value={source}
          onChange={(e) => { setSource(e.target.value as TrailSource | ""); setPage(1); }}
          style={{
            padding: "7px 12px", borderRadius: "8px", border: `1px solid ${T.border}`,
            fontSize: "13px", fontFamily: T.font, color: T.text, backgroundColor: "#fff",
            cursor: "pointer", minWidth: 120,
          }}
        >
          <option value="">All sources</option>
          {TRAIL_SOURCES.map((src) => <option key={src} value={src}>{TRAIL_SOURCE_LABEL[src]}</option>)}
        </select>
        <input
          type="date"
          value={from}
          onChange={(e) => { setFrom(e.target.value); setPage(1); }}
          placeholder="From"
          style={{
            padding: "7px 12px", borderRadius: "8px", border: `1px solid ${T.border}`,
            fontSize: "13px", fontFamily: T.font, color: T.text, backgroundColor: "#fff",
            minWidth: 130,
          }}
        />
        <span style={{ fontSize: "12px", color: T.textFaint }}>to</span>
        <input
          type="date"
          value={to}
          onChange={(e) => { setTo(e.target.value); setPage(1); }}
          placeholder="To"
          style={{
            padding: "7px 12px", borderRadius: "8px", border: `1px solid ${T.border}`,
            fontSize: "13px", fontFamily: T.font, color: T.text, backgroundColor: "#fff",
            minWidth: 130,
          }}
        />
        {(source || from || to) && (
          <button
            onClick={() => { setSource(""); setFrom(""); setTo(""); setPage(1); }}
            style={{
              padding: "5px 12px", borderRadius: "6px", fontSize: "12px", fontWeight: 500,
              border: `1px solid ${T.border}`, backgroundColor: "#fff", color: T.textMuted,
              cursor: "pointer", fontFamily: T.font,
            }}
          >
            Clear
          </button>
        )}
        <div style={{ marginLeft: "auto", fontSize: "12px", color: T.textFaint }}>
          {total} event{total !== 1 ? "s" : ""}
        </div>
      </div>

      {/* Content */}
      {trail.isError ? (
        <ErrorPanel error={trail.error} onRetry={() => void trail.refetch()} />
      ) : !trail.data ? (
        <LoadingTiles count={2} />
      ) : trail.data.items.length === 0 ? (
        <div style={{
          padding: "80px 24px", textAlign: "center", borderRadius: "14px",
          backgroundColor: "#fff", border: `1px solid ${T.border}`,
        }}>
          <div style={{ fontSize: "48px", marginBottom: "12px", opacity: 0.6 }}>
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke={T.textFaint} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          </div>
          <Text style={{ fontSize: "16px", fontWeight: 600, color: T.text, display: "block", marginBottom: 4, fontFamily: T.font }}>
            Nothing happened in this period
          </Text>
          <Text style={{ fontSize: "13px", color: T.textMuted, fontFamily: T.font }}>
            Activity will appear here as people work in your organisation.
          </Text>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
          {groups.map((group) => (
            <div key={group.label}>
              {/* Date group header */}
              <div style={{
                display: "flex", alignItems: "center", gap: "12px", marginBottom: "10px",
              }}>
                <span style={{
                  fontSize: "12px", fontWeight: 700, color: T.textMuted, textTransform: "uppercase",
                  letterSpacing: "0.05em", fontFamily: T.font,
                }}>
                  {group.label}
                </span>
                <div style={{ flex: 1, height: 1, backgroundColor: T.divider }} />
                <span style={{ fontSize: "11px", color: T.textFaint, fontFamily: T.font }}>
                  {group.entries.length} event{group.entries.length !== 1 ? "s" : ""}
                </span>
              </div>

              {/* Timeline entries */}
              <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                {group.entries.map((entry, idx) => {
                  const cfg = SOURCE_CONFIG[entry.source] ?? SOURCE_CONFIG.TASK;
                  const actor = entry.actor.name ?? (entry.actor.id ? "Unknown user" : "System");
                  const isFirst = idx === 0;
                  const isLast = idx === group.entries.length - 1;

                  return (
                    <div
                      key={`${entry.source}-${entry.id}`}
                      style={{
                        display: "flex", gap: "14px", padding: "14px 18px",
                        backgroundColor: "#fff", border: `1px solid ${T.border}`,
                        borderRadius: isFirst && isLast ? "12px" : isFirst ? "12px 12px 2px 2px" : isLast ? "2px 2px 12px 12px" : "2px",
                        borderTop: !isFirst ? "none" : undefined,
                        transition: "background-color 150ms",
                      }}
                      onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = "#FAFBFC"; }}
                      onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = "#fff"; }}
                    >
                      {/* Source icon */}
                      <div style={{
                        width: 36, height: 36, borderRadius: 10, backgroundColor: cfg.bg,
                        display: "grid", placeItems: "center", flexShrink: 0,
                      }}>
                        {cfg.icon}
                      </div>

                      {/* Main content */}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "flex-start", gap: "8px", flexWrap: "wrap" }}>
                          <span style={{ fontSize: "13px", fontWeight: 600, color: T.text, fontFamily: T.font }}>
                            {entry.summary}
                          </span>
                          {entry.subject.title && (
                            <span style={{
                              fontSize: "12px", color: cfg.color, fontWeight: 500, fontFamily: T.font,
                              padding: "1px 8px", borderRadius: "6px", backgroundColor: cfg.bg,
                              maxWidth: "200px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                            }}>
                              {entry.subject.title}
                            </span>
                          )}
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "4px", flexWrap: "wrap" }}>
                          <span style={{
                            display: "inline-flex", alignItems: "center", gap: "4px",
                            fontSize: "12px", color: T.textMuted, fontFamily: T.font,
                          }}>
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                            {actor}
                          </span>
                          <span style={{ width: 3, height: 3, borderRadius: "50%", backgroundColor: T.divider }} />
                          <span style={{
                            padding: "1px 8px", borderRadius: "99px", fontSize: "10px", fontWeight: 600,
                            backgroundColor: cfg.bg, color: cfg.color, fontFamily: T.font,
                          }}>
                            {TRAIL_SOURCE_LABEL[entry.source] ?? humanizeEnum(entry.source)}
                          </span>
                        </div>
                      </div>

                      {/* Timestamp */}
                      <div style={{ flexShrink: 0, textAlign: "right" }}>
                        <div style={{ fontSize: "12px", fontWeight: 500, color: T.textMuted, fontFamily: T.font, whiteSpace: "nowrap" }}>
                          {relativeTime(entry.occurredAt)}
                        </div>
                        <div style={{ fontSize: "10px", color: T.textFaint, fontFamily: T.font, marginTop: "2px" }}>
                          {new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit" }).format(new Date(entry.occurredAt))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Pagination */}
          <div style={{
            display: "flex", alignItems: "center", justifyContent: "space-between",
            padding: "12px 18px", borderRadius: "12px", backgroundColor: "#fff", border: `1px solid ${T.border}`,
          }}>
            <button
              disabled={page <= 1 || trail.isFetching}
              onClick={() => setPage((n) => n - 1)}
              style={{
                display: "flex", alignItems: "center", gap: "6px",
                padding: "8px 16px", borderRadius: "8px", fontSize: "13px", fontWeight: 500,
                border: `1px solid ${T.border}`, backgroundColor: "#fff", color: page <= 1 ? T.textFaint : T.text,
                cursor: page <= 1 ? "not-allowed" : "pointer", fontFamily: T.font,
                opacity: page <= 1 ? 0.5 : 1,
              }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
              Previous
            </button>
            <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
              {Array.from({ length: Math.min(pages, 5) }, (_, i) => {
                let pg: number;
                if (pages <= 5) pg = i + 1;
                else if (page <= 3) pg = i + 1;
                else if (page >= pages - 2) pg = pages - 4 + i;
                else pg = page - 2 + i;
                return (
                  <button
                    key={pg}
                    onClick={() => setPage(pg)}
                    disabled={trail.isFetching}
                    style={{
                      width: 32, height: 32, borderRadius: "8px", fontSize: "13px", fontWeight: pg === page ? 700 : 400,
                      border: pg === page ? `1.5px solid ${T.blue}` : `1px solid transparent`,
                      backgroundColor: pg === page ? T.blueTint : "transparent",
                      color: pg === page ? T.blue : T.textMuted,
                      cursor: "pointer", fontFamily: T.font,
                    }}
                  >
                    {pg}
                  </button>
                );
              })}
            </div>
            <button
              disabled={page >= pages || trail.isFetching}
              onClick={() => setPage((n) => n + 1)}
              style={{
                display: "flex", alignItems: "center", gap: "6px",
                padding: "8px 16px", borderRadius: "8px", fontSize: "13px", fontWeight: 500,
                border: `1px solid ${T.border}`, backgroundColor: "#fff", color: page >= pages ? T.textFaint : T.text,
                cursor: page >= pages ? "not-allowed" : "pointer", fontFamily: T.font,
                opacity: page >= pages ? 0.5 : 1,
              }}
            >
              Next
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Gate first, so a role that may not open this page never sends its requests. */
export function ActivityTrailPage() {
  return (
    <RequireRoles roles={["ORG_ADMIN"]}>
      <ActivityTrailPageContent />
    </RequireRoles>
  );
}
