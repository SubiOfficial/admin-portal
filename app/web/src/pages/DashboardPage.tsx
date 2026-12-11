import {
  Button,
  MessageBar,
  MessageBarActions,
  MessageBarBody,
  Skeleton,
  SkeletonItem,
  Text,
  makeStyles,
} from "@fluentui/react-components";
import {
  ArrowClockwise24Regular,
} from "@fluentui/react-icons";
import { Navigate, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ApiError } from "@/lib/api/client";
import { useDashboardHome, useDashboardSummary, useMyOpenTasks } from "@/lib/api/dashboard";
import { useDraftList, useActivityCounts, useTaskList, useMyAssignedTasks } from "@/lib/api/work";
import { isPlatformRole } from "@/lib/auth/roles";
import { useSession } from "@/lib/auth/session";
import { formatCount, humanizeEnum } from "@/lib/format";


const T = {
  bg: "#F7F7F5",
  cardBg: "#FFFFFF",
  cardBorder: "#E6E5E1",
  divider: "#EFEEEA",
  dividerLight: "#F4F3F0",
  text: "#1A1D23",
  textSec: "#3A3F4A",
  textMuted: "#6B6F78",
  textFaint: "#8A8E96",
  blue: "#1F4FC4",
  blueTint: "#EEF2FC",
  orange: "#B4530F",
  orangeTint: "#FDF1E7",
  purple: "#6941C6",
  purpleTint: "#F2EEFB",
  teal: "#0E7C77",
  tealTint: "#E9F5F4",
  red: "#B42335",
  redTint: "#FCEDEE",
  green: "#2D7A3E",
  greenTint: "#EAF5EC",
  grey: "#6B6F78",
  greyTint: "#F4F3F0",
  muted: "#9CA3AF",
  border: "#E6E5E1",
  warn: "#D97A2B",
  amber: "#D97A2B",
  amberBg: "#FCF6EE",
  amberTint: "#FDF5EC",
  amberBorder: "#F2E1CB",
  amberText: "#5E3A0D",
  font: "'IBM Plex Sans', -apple-system, sans-serif",
  mono: "'IBM Plex Mono', monospace",
} as const;

const MODULE_ACCENTS: Record<string, { color: string; bg: string }> = {
  tasks: { color: T.orange, bg: T.orangeTint },
  procedures: { color: T.blue, bg: T.blueTint },
  routines: { color: T.purple, bg: T.purpleTint },
  inspections: { color: T.teal, bg: T.tealTint },
  bda: { color: T.red, bg: T.redTint },
  audits: { color: T.green, bg: T.greenTint },
  areaMaps: { color: T.grey, bg: T.greyTint },
};

const useStyles = makeStyles({
  page: { display: "flex", flexDirection: "column", gap: "22px", fontFamily: T.font },
  headerRow: { display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: "12px", paddingBottom: "18px", borderBottom: `1px solid ${T.cardBorder}` },
  headerLeft: { display: "flex", flexDirection: "column", gap: "2px" },
  orgLine: { fontSize: "13px", color: T.textMuted, fontWeight: 400 },
  greeting: { fontSize: "28px", fontWeight: 600, color: T.text, letterSpacing: "-0.02em", lineHeight: 1.2 },
  headerRight: { display: "flex", gap: "8px", alignItems: "center" },
  outlineBtn: { height: "40px", backgroundColor: "#fff", fontFamily: T.font, ...{ borderColor: "#DAD9D4" } as Record<string, string> },
  dateSelect: {
    display: "inline-flex", alignItems: "center", gap: "6px", height: "40px", padding: "0 14px",
    border: `1px solid #DAD9D4`, borderRadius: "8px", backgroundColor: "#fff",
    fontSize: "13px", fontWeight: 500, color: T.text, cursor: "pointer", fontFamily: T.font,
    transitionProperty: "border-color, box-shadow", transitionDuration: "150ms",
    ":hover": { boxShadow: "0 1px 3px rgba(0,0,0,.04)", ...{ borderColor: "#c0bfba" } as Record<string, string> },
  },
  exportBtn: {
    display: "inline-flex", alignItems: "center", gap: "6px", height: "40px", padding: "0 16px",
    border: `1px solid #DAD9D4`, borderRadius: "8px", backgroundColor: "#fff",
    fontSize: "13px", fontWeight: 500, color: T.text, cursor: "pointer", fontFamily: T.font,
    transitionProperty: "border-color, background-color, box-shadow", transitionDuration: "150ms",
    ":hover": { boxShadow: `0 1px 3px ${T.blue}15`, ...{ borderColor: T.blue, color: T.blue } as Record<string, string> },
  },
  grid4: { display: "grid", gap: "14px", gridTemplateColumns: "repeat(4, 1fr)", "@media (max-width: 1024px)": { gridTemplateColumns: "repeat(2, 1fr)" }, "@media (max-width: 480px)": { gridTemplateColumns: "1fr" } },
  grid3: { display: "grid", gap: "14px", gridTemplateColumns: "2fr 1fr", "@media (max-width: 768px)": { gridTemplateColumns: "1fr" } },
  grid3b: { display: "grid", gap: "14px", gridTemplateColumns: "1fr 2fr", "@media (max-width: 768px)": { gridTemplateColumns: "1fr" } },
  card: { padding: "18px 20px", border: `1px solid ${T.cardBorder}`, borderRadius: "12px", backgroundColor: T.cardBg, display: "flex", flexDirection: "column", gap: "12px" },
  cardClickable: {
    padding: "18px 20px", border: `1px solid ${T.cardBorder}`, borderRadius: "12px", backgroundColor: T.cardBg,
    display: "flex", flexDirection: "column", gap: "12px", cursor: "pointer", textDecoration: "none",
    transitionProperty: "border-color, box-shadow, transform", transitionDuration: "200ms",
    ":hover": { boxShadow: "0 2px 8px rgba(0,0,0,.06)", transform: "translateY(-1px)", ...{ borderColor: "#c8c7c3" } as Record<string, string> },
    ":active": { transform: "translateY(0)" },
  },
  cardHead: { display: "flex", justifyContent: "space-between", alignItems: "center" },
  cardTitle: { fontSize: "15px", fontWeight: 600, color: T.text, fontFamily: T.font },
  cardSub: { fontSize: "12px", color: T.textMuted, fontFamily: T.font },
  tileHead: { display: "flex", alignItems: "center", justifyContent: "space-between" },
  tileIcon: { width: "32px", height: "32px", borderRadius: "8px", display: "grid", placeItems: "center", flexShrink: 0 },
  tileLabel: { fontSize: "14px", fontWeight: 500, color: T.textSec, fontFamily: T.font },
  tileNum: { fontSize: "32px", fontWeight: 600, color: T.text, fontVariantNumeric: "tabular-nums", lineHeight: 1.1, letterSpacing: "-0.02em", fontFamily: T.font },
  tileSub: { fontSize: "12px", color: T.textMuted, fontFamily: T.font },
  tileSparkArea: { display: "flex", justifyContent: "flex-end", alignItems: "flex-end", marginTop: "auto" },
  span2: { gridColumn: "span 2" },
  progressTrack: { height: "8px", backgroundColor: T.divider, borderRadius: "3px", overflow: "hidden", width: "100%" },
  progressFill: { height: "100%", borderRadius: "3px" },
  legend: { display: "flex", gap: "14px", fontSize: "12px", color: T.textMuted, alignItems: "center" },
  legendDot: { width: "8px", height: "8px", borderRadius: "2px", display: "inline-block", marginRight: "4px" },
  link: { color: T.blue, fontSize: "13px", textDecoration: "none", cursor: "pointer", fontWeight: 500, fontFamily: T.font },
  barRow: { display: "flex", alignItems: "center", gap: "10px", padding: "5px 0" },
  barLabel: { width: "60px", fontSize: "13px", color: T.textMuted, flexShrink: 0, fontFamily: T.font },
  barTrack: { flex: 1, height: "14px", backgroundColor: T.dividerLight, borderRadius: "3px", overflow: "hidden" },
  barFill: { height: "100%", borderRadius: "3px" },
  barVal: { width: "24px", textAlign: "right", fontSize: "14px", fontWeight: 600, color: T.text, fontVariantNumeric: "tabular-nums", fontFamily: T.font },
  callout: { padding: "12px 14px", backgroundColor: T.amberBg, border: `1px solid ${T.amberBorder}`, borderRadius: "8px", fontSize: "13px", color: T.amberText, lineHeight: 1.5, fontFamily: T.font },
  taskRow: { display: "grid", gridTemplateColumns: "1fr 150px 110px 110px", gap: "8px", alignItems: "center", padding: "10px 0", borderBottom: `1px solid ${T.dividerLight}` },
  taskTitle: { fontSize: "13px", fontWeight: 500, color: T.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontFamily: T.font },
  taskAsset: { fontSize: "12px", color: T.textMuted, fontFamily: T.font },
  taskProgress: { display: "flex", alignItems: "center", gap: "6px" },
  taskProgBar: { flex: 1, height: "5px", backgroundColor: T.divider, borderRadius: "3px", overflow: "hidden" },
  taskProgFill: { height: "100%", backgroundColor: T.blue, borderRadius: "3px" },
  taskProgLabel: { fontSize: "12px", color: T.textMuted, fontVariantNumeric: "tabular-nums", width: "32px", fontFamily: T.mono },
  statusChip: { fontSize: "12px", fontWeight: 500, fontFamily: T.font },
  dueText: { fontSize: "12px", fontWeight: 500, textAlign: "right", fontVariantNumeric: "tabular-nums", fontFamily: T.font },
  trendFooter: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "16px", paddingTop: "12px", borderTop: `1px solid ${T.divider}` },
  trendStat: { display: "flex", flexDirection: "column", gap: "2px" },
  trendStatLabel: { fontSize: "12px", color: T.textMuted, fontFamily: T.font },
  trendStatVal: { fontSize: "18px", fontWeight: 600, color: T.text, fontVariantNumeric: "tabular-nums", fontFamily: T.font },
  trendStatDelta: { fontSize: "12px", fontWeight: 500, fontFamily: T.font },
  thRow: { display: "grid", gridTemplateColumns: "1fr 150px 110px 110px", gap: "8px", padding: "8px 0", borderBottom: `1px solid ${T.divider}` },
  th: { fontSize: "11px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em", color: T.textMuted, fontFamily: T.font },
  dashed: { ...{ borderStyle: "dashed" } as Record<string, string> },
});

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

function dayOfWeek(): string {
  return new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
}

const SPARKLINE_FALLBACK = [8, 12, 6, 15, 10, 18, 9, 14];

function Sparkline({ color, data }: { color: string; data?: number[] }) {
  const pts = data ?? SPARKLINE_FALLBACK;
  const max = Math.max(...pts, 1);
  const w = 90, h = 26;
  const d = pts.map((v, i) => `${i === 0 ? "M" : "L"}${(i / (pts.length - 1)) * w},${h - (v / max) * h}`).join(" ");
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
      <path d={d} fill="none" stroke={color} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={w} cy={h - (pts[pts.length - 1] / max) * h} r={2.5} fill={color} />
    </svg>
  );
}

function StatusDotLabel({ status }: { status: string }) {
  const colors: Record<string, string> = {
    OPEN: T.textSec, IN_PROGRESS: T.blue, SUBMITTED_FOR_REVIEW: T.amber,
    REDO_REQUIRED: T.red, COMPLETE: T.green, CANCELLED: T.muted, DRAFT: T.textFaint,
  };
  const c = colors[status] ?? T.textSec;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "11px", fontWeight: 500, color: c, fontFamily: T.font }}>
      <span style={{ width: "7px", height: "7px", borderRadius: "50%", backgroundColor: c, flexShrink: 0 }} />
      {humanizeEnum(status)}
    </span>
  );
}

function MobileStyleSections({ session, navigate }: { session: ReturnType<typeof useSession>; navigate: ReturnType<typeof useNavigate> }) {
  const { data: actCounts } = useActivityCounts();
  const taskList = useTaskList(session.user.id, true);
  const allItems = taskList.data?.pages?.flatMap((p) => p.data) ?? [];
  const myActiveItems = allItems.filter((t) => ["OPEN", "IN_PROGRESS", "REDO_REQUIRED", "SUBMITTED_FOR_REVIEW"].includes(t.status));
  const myAssignedTasks = useMyAssignedTasks();
  const myTasks = myAssignedTasks.data?.data ?? [];

  return (
    <>
      {/* My Task — activities assigned to me by other supervisors */}
      <section style={{ border: `1px solid ${T.cardBorder}`, borderRadius: "14px", backgroundColor: T.cardBg, overflow: "hidden", marginBottom: "16px", boxShadow: "0 1px 3px rgba(0,0,0,0.04)" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 20px", borderBottom: `1px solid ${T.divider}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div style={{ width: "28px", height: "28px", borderRadius: "8px", backgroundColor: T.purpleTint, display: "grid", placeItems: "center" }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={T.purple} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 12l2 2 4-4"/></svg>
            </div>
            <div>
              <Text style={{ fontSize: "15px", fontWeight: 600, color: T.text, fontFamily: T.font, display: "block" }}>My Tasks</Text>
              <Text style={{ fontSize: "11px", color: T.textMuted, fontFamily: T.font }}>Assigned to me by other supervisors</Text>
            </div>
          </div>
          {myTasks.length > 0 && <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "24px", height: "24px", borderRadius: "50%", backgroundColor: T.purple, color: "#fff", fontSize: "12px", fontWeight: 700 }}>{myTasks.length}</span>}
        </div>
        {myTasks.length === 0 ? (
          <div style={{ padding: "20px", fontSize: "14px", color: T.textMuted, fontFamily: T.font }}>No tasks assigned to you. You're all caught up.</div>
        ) : (
          myTasks.slice(0, 5).map((t, i) => (
            <div key={t.id} style={{ display: "flex", alignItems: "center", gap: "12px", padding: "12px 20px", borderTop: i > 0 ? `1px solid ${T.dividerLight}` : "none", cursor: "pointer", transition: "background-color 150ms" }}
              onClick={() => navigate({ to: `/work/activities/${t.id}` as never })}
              onMouseEnter={(e) => { (e.currentTarget as HTMLDivElement).style.backgroundColor = T.greyTint; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLDivElement).style.backgroundColor = "transparent"; }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ fontSize: "14px", fontWeight: 500, color: T.text, fontFamily: T.font, display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.title}</Text>
                <Text style={{ fontSize: "12px", color: T.textMuted, fontFamily: T.font }}>{t.createdByName ? `From ${t.createdByName}` : ""}{t.assetFullPath ? ` · ${t.assetFullPath}` : ""}</Text>
              </div>
              <StatusDotLabel status={t.status} />
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.textMuted} strokeWidth="2" strokeLinecap="round" style={{ flexShrink: 0 }}><path d="M9 18l6-6-6-6"/></svg>
            </div>
          ))
        )}
      </section>

      {/* My Activity — activities I created and assigned to operators */}
      <section style={{ border: `1px solid ${T.cardBorder}`, borderRadius: "14px", backgroundColor: T.cardBg, overflow: "hidden", marginBottom: "16px", boxShadow: "0 1px 3px rgba(0,0,0,0.04)" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 20px", borderBottom: `1px solid ${T.divider}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div style={{ width: "28px", height: "28px", borderRadius: "8px", backgroundColor: T.blueTint, display: "grid", placeItems: "center" }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={T.blue} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M8 2h8v4H8V2z"/></svg>
            </div>
            <div>
              <Text style={{ fontSize: "15px", fontWeight: 600, color: T.text, fontFamily: T.font, display: "block" }}>My Activities</Text>
              <Text style={{ fontSize: "11px", color: T.textMuted, fontFamily: T.font }}>Created by me, assigned to operators</Text>
            </div>
          </div>
          <span style={{ fontSize: "13px", color: T.blue, fontWeight: 500, cursor: "pointer", fontFamily: T.font }} onClick={() => navigate({ to: "/work/activities" as never })}>See all {actCounts ? actCounts.assigned + actCounts.inReview : myActiveItems.length} &rsaquo;</span>
        </div>
        {myActiveItems.length === 0 ? (
          <div style={{ padding: "20px", fontSize: "14px", color: T.textMuted, fontFamily: T.font }}>No active activities.</div>
        ) : (
          myActiveItems.slice(0, 5).map((t, i) => (
            <div key={t.id} style={{ display: "flex", alignItems: "center", gap: "12px", padding: "12px 20px", borderTop: i > 0 ? `1px solid ${T.dividerLight}` : "none", cursor: "pointer", transition: "background-color 150ms" }}
              onClick={() => navigate({ to: `/work/activities/${t.id}` as never })}
              onMouseEnter={(e) => { (e.currentTarget as HTMLDivElement).style.backgroundColor = T.greyTint; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLDivElement).style.backgroundColor = "transparent"; }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ fontSize: "14px", fontWeight: 500, color: T.text, fontFamily: T.font, display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.title}</Text>
                <Text style={{ fontSize: "12px", color: T.textMuted, fontFamily: T.font }}>{t.assetFullPath ?? ""}{t.assignedToName ? ` · ${t.assignedToName}` : ""}</Text>
              </div>
              <StatusDotLabel status={t.status} />
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.textMuted} strokeWidth="2" strokeLinecap="round" style={{ flexShrink: 0 }}><path d="M9 18l6-6-6-6"/></svg>
            </div>
          ))
        )}
      </section>
    </>
  );
}

function KpiTile({ label, value, sub, accentKey, sparkData, wide, dashed: isDashed, href }: {
  label: string; value: number | undefined; sub?: string; accentKey: string;
  sparkData?: number[]; wide?: boolean; dashed?: boolean; href?: string;
}) {
  const s = useStyles();
  const navigate = useNavigate();
  const accent = MODULE_ACCENTS[accentKey] ?? { color: T.grey, bg: T.greyTint };
  const isZero = value === 0;
  const clickable = !!href && !isDashed;
  return (
    <div
      className={`${clickable ? s.cardClickable : s.card} ${wide ? s.span2 : ""}`}
      style={isZero && isDashed ? { borderStyle: "dashed" } : undefined}
      onClick={clickable ? () => { if (href!.startsWith("/work/")) void navigate({ to: "/work/$module", params: { module: href!.replace("/work/", "") } }); else void navigate({ to: href as never }); } : undefined}
      role={clickable ? "link" : undefined}
      tabIndex={clickable ? 0 : undefined}
      onKeyDown={clickable ? (e) => { if (e.key === "Enter") { if (href!.startsWith("/work/")) void navigate({ to: "/work/$module", params: { module: href!.replace("/work/", "") } }); else void navigate({ to: href as never }); } } : undefined}
    >
      <div className={s.tileHead}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <span className={s.tileIcon} style={{ backgroundColor: accent.bg }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={accent.color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              {accentKey === "tasks" && <><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></>}
              {accentKey === "procedures" && <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></>}
              {accentKey === "routines" && <><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></>}
              {accentKey === "inspections" && <><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1" ry="1"/><path d="M9 14l2 2 4-4"/></>}
              {accentKey === "bda" && <><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></>}
              {accentKey === "audits" && <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></>}
              {accentKey === "areaMaps" && <><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/></>}
            </svg>
          </span>
          <Text className={s.tileLabel}>{label}</Text>
        </div>
      </div>
      {value === undefined ? (
        <Skeleton aria-label="Loading"><SkeletonItem shape="rectangle" size={32} style={{ width: 60 }} /></Skeleton>
      ) : (
        <Text className={s.tileNum} style={isZero ? { color: T.textMuted } : undefined}>{formatCount(value)}</Text>
      )}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
        {sub && <Text className={s.tileSub}>{sub}</Text>}
        <span className={s.tileSparkArea}>
          {isZero ? (
            <svg width="90" height="26"><line x1="0" y1="13" x2="90" y2="13" stroke="#ccc" strokeWidth="1.5" strokeDasharray="4 3" /></svg>
          ) : (
            <Sparkline color={accent.color} data={sparkData} />
          )}
        </span>
      </div>
    </div>
  );
}

function TaskFlowChart({ data }: { data: { week: string; created: number; completed: number }[] }) {
  const s = useStyles();
  const [hover, setHover] = useState<number | null>(null);
  if (!data?.length) return <Text className={s.cardSub}>No trend data yet.</Text>;
  const all = data.flatMap((d) => [d.created, d.completed]);
  const maxVal = Math.max(...all, 1);
  const w = 500, h = 190, pL = 36, pR = 10, pT = 10, pB = 30;
  const cw = w - pL - pR, ch = h - pT - pB;
  const sx = data.length > 1 ? cw / (data.length - 1) : 0;
  const toX = (i: number) => pL + i * sx;
  const toY = (v: number) => pT + ch - (v / maxVal) * ch;

  const compPath = data.map((d, i) => `${i === 0 ? "M" : "L"}${toX(i)},${toY(d.completed)}`).join(" ");
  const crePath = data.map((d, i) => `${i === 0 ? "M" : "L"}${toX(i)},${toY(d.created)}`).join(" ");
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const lastComp = data[data.length - 1]?.completed ?? 0;
  const lastCre = data[data.length - 1]?.created ?? 0;
  const prevComp = data.length > 1 ? data[data.length - 2]?.completed ?? 0 : 0;
  const delta = lastComp - prevComp;
  const netChange = lastCre - lastComp;

  const hd = hover !== null ? data[hover] : null;
  const hNet = hd ? hd.created - hd.completed : 0;

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: "16px", marginBottom: "6px" }}>
        <span className={s.legend}><span style={{ width: 16, height: 2, backgroundColor: T.blue, display: "inline-block" }} /> Completed</span>
        <span className={s.legend}><span style={{ width: 16, height: 0, borderTop: `2px dashed ${T.orange}`, display: "inline-block" }} /> Created</span>
      </div>
      <div style={{ position: "relative" }}>
        {/* Hover tooltip */}
        {hover !== null && hd && (
          <div style={{
            position: "absolute", left: `${(toX(hover) / w) * 100}%`, top: "-4px",
            transform: "translateX(-50%)", zIndex: 10, pointerEvents: "none",
            backgroundColor: "#FFFFFF", color: T.text, borderRadius: "10px", padding: "10px 14px",
            fontSize: "12px", fontFamily: T.font, whiteSpace: "nowrap",
            boxShadow: "0 4px 16px rgba(0,0,0,.1), 0 0 0 1px rgba(0,0,0,.04)",
            border: `1px solid ${T.divider}`,
          }}>
            <div style={{ fontWeight: 600, marginBottom: "5px", color: T.text }}>Week {42 + hover} · {new Date(hd.week).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</div>
            <div style={{ display: "flex", gap: "14px" }}>
              <span><span style={{ color: T.blue }}>●</span> Completed: <strong>{hd.completed}</strong></span>
              <span><span style={{ color: T.orange }}>●</span> Created: <strong>{hd.created}</strong></span>
            </div>
            <div style={{ marginTop: "5px", paddingTop: "5px", borderTop: `1px solid ${T.divider}`, color: hNet > 0 ? T.red : hNet < 0 ? T.green : T.muted, fontSize: "11px", fontWeight: 500 }}>
              Net: {hNet > 0 ? "+" : ""}{hNet} {hNet > 0 ? "backlog growing" : hNet < 0 ? "backlog shrinking" : "balanced"}
            </div>
          </div>
        )}
        <svg viewBox={`0 0 ${w} ${h}`} style={{ width: "100%", height: "190px" }} preserveAspectRatio="xMidYMid meet" role="img" aria-label="Task flow chart" onMouseLeave={() => setHover(null)}>
          {ticks.map((f) => (
            <g key={f}>
              <line x1={pL} y1={toY(maxVal * f)} x2={w - pR} y2={toY(maxVal * f)} stroke={T.divider} strokeWidth={1} />
              <text x={pL - 8} y={toY(maxVal * f) + 4} textAnchor="end" fontSize={10} fill={T.textFaint} fontFamily={T.mono} fontWeight={500}>{Math.round(maxVal * f)}</text>
            </g>
          ))}
          {/* Hover vertical line */}
          {hover !== null && <line x1={toX(hover)} y1={pT} x2={toX(hover)} y2={pT + ch} stroke={T.divider} strokeWidth={1} strokeDasharray="3 3" />}
          <path d={compPath} fill="none" stroke={T.blue} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {data.map((d, i) => (
            <circle key={`c${i}`} cx={toX(i)} cy={toY(d.completed)} r={hover === i ? 5 : 3} fill={hover === i ? T.blue : "#fff"} stroke={T.blue} strokeWidth={1.6}
              style={{ cursor: "pointer", transition: "r 150ms" }} />
          ))}
          <path d={crePath} fill="none" stroke={T.orange} strokeWidth={1.6} strokeDasharray="5 3" strokeLinejoin="round" />
          {data.map((d, i) => (
            <circle key={`cr${i}`} cx={toX(i)} cy={toY(d.created)} r={hover === i ? 4 : 0} fill={T.orange} style={{ transition: "r 150ms" }} />
          ))}
          {/* Invisible hover zones */}
          {data.map((_, i) => (
            <rect key={`hz${i}`} x={toX(i) - sx / 2} y={pT} width={sx} height={ch} fill="transparent"
              onMouseEnter={() => setHover(i)} style={{ cursor: "pointer" }} />
          ))}
          {data.map((_, i) => (
            <text key={i} x={toX(i)} y={h - 6} textAnchor="middle" fontSize={10} fill={hover === i ? T.text : T.textFaint} fontFamily={T.mono} fontWeight={hover === i ? 600 : 500}>
              W{42 + i}
            </text>
          ))}
        </svg>
      </div>
      <div className={s.trendFooter}>
        <div className={s.trendStat}>
          <Text className={s.trendStatLabel}>Completed this week</Text>
          <div style={{ display: "flex", alignItems: "baseline", gap: "6px" }}>
            <Text className={s.trendStatVal}>{lastComp}</Text>
            {delta !== 0 && <Text className={s.trendStatDelta} style={{ color: delta > 0 ? T.green : T.red }}>{delta > 0 ? "+" : ""}{delta} vs W{41 + data.length - 1}</Text>}
          </div>
        </div>
        <div className={s.trendStat}>
          <Text className={s.trendStatLabel}>Created this week</Text>
          <Text className={s.trendStatVal}>{lastCre}</Text>
        </div>
        <div className={s.trendStat}>
          <Text className={s.trendStatLabel}>Net backlog change</Text>
          <Text className={s.trendStatVal} style={{ color: netChange <= 0 ? T.green : T.red }}>
            {netChange > 0 ? "+" : ""}{netChange} {netChange <= 0 ? "shrinking" : "growing"}
          </Text>
        </div>
      </div>
    </div>
  );
}

function OnTimeGauge({ completed, total, target }: { completed: number; total: number; target: number }) {
  const [showTip, setShowTip] = useState(false);
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
  const late = total - completed;
  const r = 80, cx = 100, cy = 95, sw = 14;
  const startAngle = Math.PI;
  const pctAngle = startAngle + (pct / 100) * Math.PI;
  const targetAngle = startAngle + (target / 100) * Math.PI;
  const arcX = (a: number) => cx + r * Math.cos(a);
  const arcY = (a: number) => cy + r * Math.sin(a);
  const describeArc = (start: number, end: number) => {
    const large = end - start > Math.PI ? 1 : 0;
    return `M ${arcX(start)} ${arcY(start)} A ${r} ${r} 0 ${large} 1 ${arcX(end)} ${arcY(end)}`;
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", position: "relative" }}
      onMouseEnter={() => setShowTip(true)} onMouseLeave={() => setShowTip(false)}>
      {showTip && (
        <div style={{
          position: "absolute", top: "-10px", left: "50%", transform: "translateX(-50%)", zIndex: 10,
          backgroundColor: "#FFFFFF", color: T.text, borderRadius: "10px", padding: "10px 14px",
          fontSize: "12px", fontFamily: T.font, whiteSpace: "nowrap",
          boxShadow: "0 4px 16px rgba(0,0,0,.1), 0 0 0 1px rgba(0,0,0,.04)",
          border: `1px solid ${T.divider}`,
        }}>
          <div style={{ fontWeight: 600, marginBottom: "5px" }}>On-time completion breakdown</div>
          <div><span style={{ color: T.blue }}>●</span> On time: <strong>{completed}</strong> tasks ({pct}%)</div>
          <div><span style={{ color: T.red }}>●</span> Late or open: <strong>{late}</strong> tasks ({100 - pct}%)</div>
          <div style={{ marginTop: "5px", paddingTop: "5px", borderTop: `1px solid ${T.divider}`, color: T.muted }}>
            Target: {target}% · Gap: {Math.max(0, target - pct)} points
          </div>
        </div>
      )}
      <svg width="200" height="120" viewBox="0 0 200 120" role="img" aria-label={`On-time completion ${pct}%`} style={{ cursor: "pointer" }}>
        <path d={describeArc(Math.PI, 2 * Math.PI)} fill="none" stroke={T.divider} strokeWidth={sw} strokeLinecap="round" />
        {pct > 0 && <path d={describeArc(Math.PI, pctAngle)} fill="none" stroke={T.blue} strokeWidth={sw} strokeLinecap="round" />}
        <line x1={arcX(targetAngle)} y1={arcY(targetAngle)} x2={cx + (r + 10) * Math.cos(targetAngle)} y2={cy + (r + 10) * Math.sin(targetAngle)} stroke={T.text} strokeWidth={3} strokeLinecap="round" />
        <text x={cx + (r + 18) * Math.cos(targetAngle)} y={cy + (r + 18) * Math.sin(targetAngle)} textAnchor="middle" fontSize="10" fill={T.textMuted} fontFamily={T.mono} fontWeight={500}>{target}</text>
        <text x={20} y={105} fontSize="10" fill={T.textFaint} fontFamily={T.mono}>0</text>
        <text x={175} y={105} fontSize="10" fill={T.textFaint} fontFamily={T.mono}>100</text>
        <text x={cx} y={cy - 5} textAnchor="middle" fontSize="36" fontWeight={600} fill={T.text} fontFamily={T.font}>{pct}%</text>
      </svg>
      <Text style={{ fontSize: "12px", color: T.textMuted, textAlign: "center", maxWidth: 200, lineHeight: 1.5, fontFamily: T.font }}>
        {pct < target ? `${target - pct} points below target. Most misses come from tasks left open rather than started late.` : "On track to meet the target."}
      </Text>
    </div>
  );
}

function dueLabel(due: string | null): { text: string; danger: boolean } {
  if (!due) return { text: "", danger: false };
  const diff = Math.floor((new Date(due).getTime() - Date.now()) / 86400000);
  if (diff < 0) return { text: `${Math.abs(diff)} d late`, danger: true };
  if (diff === 0) return { text: "Today", danger: false };
  return { text: new Date(due).toLocaleDateString("en-GB", { month: "short", day: "numeric" }), danger: false };
}

function ErrorPanel({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const forbidden = error instanceof ApiError && error.status === 403;
  return (
    <MessageBar intent="error" layout="multiline">
      <MessageBarBody>{forbidden ? "Your role cannot read this." : "The AiQMate service could not be reached."}</MessageBarBody>
      <MessageBarActions><Button icon={<ArrowClockwise24Regular />} onClick={onRetry}>Try again</Button></MessageBarActions>
    </MessageBar>
  );
}

const DATE_PRESETS = [
  { label: "Today", days: 1 },
  { label: "Yesterday", days: 2 },
  { label: "Last 7 days", days: 7 },
  { label: "Last 30 days", days: 30 },
  { label: "Last 90 days", days: 90 },
  { label: "Last 6 months", days: 180 },
  { label: "Last 12 months", days: 365 },
  { label: "All time", days: 0 },
] as const;

function DateRangeFilter({ value, onChange }: { value: number; onChange: (days: number) => void }) {
  const s = useStyles();
  const [open, setOpen] = useState(false);
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const activeLabel = DATE_PRESETS.find((p) => p.days === value)?.label ?? `Last ${value} days`;

  const applyCustom = () => {
    if (!customFrom) return;
    const from = new Date(customFrom);
    const to = customTo ? new Date(customTo) : new Date();
    const diff = Math.ceil((to.getTime() - from.getTime()) / 86400000);
    if (diff > 0) { onChange(diff); setOpen(false); }
  };

  return (
    <div style={{ position: "relative" }}>
      <button className={s.dateSelect} onClick={() => setOpen(!open)}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
        </svg>
        {activeLabel}
        <svg width="10" height="10" viewBox="0 0 12 12" style={{ marginLeft: 2 }}><path d="M3 4.5l3 3 3-3" stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" /></svg>
      </button>
      {open && (
        <>
          <div style={{ position: "fixed", inset: 0, zIndex: 99 }} onClick={() => setOpen(false)} />
          <div style={{
            position: "absolute", top: "calc(100% + 6px)", right: 0, zIndex: 100,
            backgroundColor: "#fff", border: `1px solid ${T.border}`, borderRadius: "12px",
            boxShadow: "0 4px 16px rgba(0,0,0,.1)", width: "260px", overflow: "hidden",
            fontFamily: T.font,
          }}>
            <div style={{ padding: "10px 6px", borderBottom: `1px solid ${T.divider}` }}>
              <div style={{ fontSize: "11px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", color: T.textFaint, padding: "4px 10px", fontFamily: T.font }}>Quick select</div>
              {DATE_PRESETS.map((p) => (
                <button key={p.days} onClick={() => { onChange(p.days); setOpen(false); }} style={{
                  display: "block", width: "100%", textAlign: "left", padding: "8px 12px", border: "none",
                  backgroundColor: value === p.days ? T.blueTint : "transparent", color: value === p.days ? T.blue : T.text,
                  fontSize: "13px", fontWeight: value === p.days ? 600 : 400, cursor: "pointer", borderRadius: "6px",
                  fontFamily: T.font,
                }}>
                  {p.label}
                </button>
              ))}
            </div>
            <div style={{ padding: "12px 14px", display: "flex", flexDirection: "column", gap: "8px" }}>
              <div style={{ fontSize: "11px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", color: T.textFaint, fontFamily: T.font }}>Custom range</div>
              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} style={{
                  flex: 1, padding: "6px 8px", border: `1px solid ${T.border}`, borderRadius: "6px",
                  fontSize: "12px", fontFamily: T.font, color: T.text,
                }} />
                <span style={{ fontSize: "12px", color: T.textFaint }}>to</span>
                <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} style={{
                  flex: 1, padding: "6px 8px", border: `1px solid ${T.border}`, borderRadius: "6px",
                  fontSize: "12px", fontFamily: T.font, color: T.text,
                }} />
              </div>
              <button onClick={applyCustom} disabled={!customFrom} style={{
                padding: "7px 12px", border: "none", borderRadius: "6px",
                backgroundColor: customFrom ? T.blue : T.greyTint, color: customFrom ? "#fff" : T.textFaint,
                fontSize: "12px", fontWeight: 600, cursor: customFrom ? "pointer" : "default", fontFamily: T.font,
              }}>Apply</button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export function DashboardPage() {
  const session = useSession();
  if (isPlatformRole(session.roles)) return <Navigate to="/platform" replace />;
  return <TenantDashboard />;
}

function TenantDashboard() {
  const s = useStyles();
  const navigate = useNavigate();
  const session = useSession();
  const userId = session.user.id;
  const isOrgAdmin = true;

  const [dateRange, setDateRange] = useState(0);
  const home = useDashboardHome(userId, dateRange);
  const summary = useDashboardSummary(userId, isOrgAdmin, dateRange);
  const myTasks = useMyOpenTasks(userId);
  const drafts = useDraftList(userId);
  const k = home.data?.kpis;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sumData = summary.data as any;
  const firstName = session.user.displayName.split(" ")[0] ?? "";
  const totalTasks = k?.tasks.count ?? 0;

  const [renderTime] = useState(() => Date.now());
  const { overdueAge, worstTask } = useMemo(() => {
    const now = renderTime;
    const ages = (myTasks.data ?? []).reduce((acc, t) => {
      if (!t.dueDate) return acc;
      const days = Math.floor((now - new Date(t.dueDate).getTime()) / 86400000);
      if (days <= 0) return acc;
      if (days <= 30) acc[0]++;
      else if (days <= 60) acc[1]++;
      else if (days <= 90) acc[2]++;
      else acc[3]++;
      return acc;
    }, [0, 0, 0, 0]);
    const worst = (myTasks.data ?? []).reduce((w: { title: string; days: number } | null, t) => {
      if (!t.dueDate) return w;
      const days = Math.floor((now - new Date(t.dueDate).getTime()) / 86400000);
      if (days > (w?.days ?? 0)) return { ...t, days };
      return w;
    }, null);
    return { overdueAge: ages, worstTask: worst };
  }, [myTasks.data, renderTime]);
  const maxOverdue = Math.max(...overdueAge, 1);
  const overdueColors = [T.orange, T.orange, T.warn, T.red];

  const completedTasks = sumData?.content?.tasks?.complete ?? 0;
  const totalTasksAll = sumData?.content?.tasks?.total ?? totalTasks;

  return (
    <div className={s.page}>
      {/* Header */}
      <div className={s.headerRow}>
        <div className={s.headerLeft}>
          <Text className={s.orgLine}>{sumData?.orgName ?? "AiQMate Test Org"} · {dayOfWeek()}</Text>
          <Text className={s.greeting}>{greeting()}{firstName ? `, ${firstName}` : ""}</Text>
        </div>
        <div className={s.headerRight}>
          <DateRangeFilter value={dateRange} onChange={setDateRange} />
          <button className={s.exportBtn} aria-label="Export data">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
            </svg>
            Export
          </button>
        </div>
      </div>

      {/* Pending Approvals Banner */}
      {(() => {
        const reviewCount = sumData?.content?.tasks?.submitted ?? 0;
        if (reviewCount <= 0) return null;
        return (
          <section style={{
            display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 20px",
            border: "1px solid #D1D5F0", borderRadius: "12px", backgroundColor: "#F5F6FC",
            cursor: "pointer", transition: "box-shadow 150ms",
          }} onClick={() => void navigate({ to: "/pending-approvals" as never })}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.boxShadow = "0 2px 8px rgba(31,79,196,0.12)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.boxShadow = "none"; }}>
            <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
              <div style={{ width: "40px", height: "40px", borderRadius: "10px", backgroundColor: "#E8ECF9", display: "grid", placeItems: "center" }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#4361C2" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M9 12l2 2 4-4"/></svg>
              </div>
              <div>
                <Text style={{ fontSize: "15px", fontWeight: 600, color: T.text, fontFamily: T.font, display: "block" }}>{reviewCount} submissions awaiting your approval</Text>
                <Text style={{ fontSize: "13px", color: "#4361C2", fontFamily: T.font }}>Tap to review</Text>
              </div>
            </div>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#4361C2" strokeWidth="2" strokeLinecap="round"><path d="M9 18l6-6-6-6"/></svg>
          </section>
        );
      })()}

      {/* KPI Grid */}
      {home.isError ? (
        <ErrorPanel error={home.error} onRetry={() => void home.refetch()} />
      ) : (
        <section className={s.grid4}>
          {/* Open tasks card hidden */}
          <KpiTile label="Procedures" value={k?.procedures} sub="Published" accentKey="procedures" href="/work/procedures" />
          <KpiTile label="Routines" value={k?.routines} sub="Active" accentKey="routines" href="/work/routines" />
          <KpiTile label="Inspections" value={k?.inspections} sub="Active" accentKey="inspections" href="/work/inspections" />
          <KpiTile label="Breakdown analyses" value={k?.bda} sub="Published" accentKey="bda" href="/work/bda" />
          <KpiTile label="Audits" value={k?.audits} sub="Total" accentKey="audits" href="/work/audits" />
          <KpiTile label="Area maps" value={k?.areaMaps} sub="Active · module coming soon" accentKey="areaMaps" dashed={k?.areaMaps === 0} />
          <KpiTile label="Drafts" value={drafts.data?.data?.length ?? 0} sub="Saved drafts" accentKey="tasks" href="/drafts" />
        </section>
      )}

      {/* Mobile-style sections */}
      <MobileStyleSections session={session} navigate={navigate} />

      {/* Task Flow + Gauge */}
      {sumData && (
        <section className={s.grid3}>
          <div className={s.card}>
            <div>
              <Text className={s.cardTitle}>Task flow</Text>
              <Text className={s.cardSub}>Tasks created vs completed per week</Text>
            </div>
            <TaskFlowChart data={sumData.taskTrend ?? []} />
          </div>
          <div className={s.card} style={{ alignItems: "center", justifyContent: "center" }}>
            <div style={{ textAlign: "center" }}>
              <Text className={s.cardTitle}>On-time completion</Text>
              <Text className={s.cardSub}>Last 30 days · target 90%</Text>
            </div>
            <OnTimeGauge completed={completedTasks} total={totalTasksAll} target={90} />
          </div>
        </section>
      )}

      {/* Overdue + My Tasks */}
      {myTasks.data && myTasks.data.length > 0 && (
        <section className={s.grid3b}>
          <div className={s.card}>
            <div>
              <Text className={s.cardTitle}>How late are my tasks?</Text>
              <Text className={s.cardSub}>Overdue tasks by age</Text>
            </div>
            {[{ label: "0–30 d", idx: 0 }, { label: "31–60 d", idx: 1 }, { label: "61–90 d", idx: 2 }, { label: "90+ d", idx: 3 }].map(({ label, idx }) => (
              <div key={label} className={s.barRow}>
                <Text className={s.barLabel}>{label}</Text>
                <div className={s.barTrack}>
                  <div className={s.barFill} style={{ width: `${(overdueAge[idx] / maxOverdue) * 100}%`, backgroundColor: overdueColors[idx] }} />
                </div>
                <Text className={s.barVal}>{overdueAge[idx]}</Text>
              </div>
            ))}
            {worstTask && worstTask.days > 30 && (
              <div className={s.callout}>
                {worstTask.title.split(" · ")[0]} has been open <strong>{worstTask.days} days</strong>. Worth raising with your supervisor.
              </div>
            )}
          </div>
          <div className={s.card}>
            <div className={s.cardHead}>
              <Text className={s.cardTitle}>My open tasks ({myTasks.data.length})</Text>
              <Link to="/work/$module" params={{ module: "tasks" }} className={s.link}>View all</Link>
            </div>
            <div className={s.thRow}>
              <Text className={s.th}>Task</Text>
              <Text className={s.th}>Progress</Text>
              <Text className={s.th}>Status</Text>
              <Text className={s.th} style={{ textAlign: "right" }}>Due</Text>
            </div>
            {myTasks.data.slice(0, 5).map((t) => {
              const due = dueLabel(t.dueDate);
              const progress = t.status === "COMPLETE" ? 100 : t.status === "IN_PROGRESS" ? 50 : 0;
              return (
                <div key={t.id} className={s.taskRow} style={{ cursor: "pointer" }} onClick={() => void navigate({ to: "/work/$module", params: { module: "tasks" } })} role="link">
                  <div>
                    <Text className={s.taskTitle}>{t.title.split(" · ")[0]}</Text>
                    {t.asset && <Text className={s.taskAsset}>{t.asset}</Text>}
                  </div>
                  <div className={s.taskProgress}>
                    <div className={s.taskProgBar}><div className={s.taskProgFill} style={{ width: `${progress}%` }} /></div>
                    <Text className={s.taskProgLabel}>{progress}%</Text>
                  </div>
                  <Text className={s.statusChip} style={{ color: t.status === "IN_PROGRESS" ? T.blue : t.status === "OPEN" ? T.text : T.textMuted }}>
                    {humanizeEnum(t.status)}
                  </Text>
                  <Text className={s.dueText} style={{ color: due.danger ? T.red : T.textMuted }}>
                    {due.text}
                  </Text>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Team */}
      {sumData?.people && sumData.people.length > 0 && (
        <section>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
            <Text className={s.cardTitle}>Team ({sumData.people.length})</Text>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: "12px" }}>
            {sumData.people.map((p: { id: string; name: string; email: string; role: string }) => {
              const roleColors: Record<string, { bg: string; color: string }> = {
                ORG_ADMIN: { bg: T.blueTint, color: T.blue },
                SUPERVISOR: { bg: T.amberTint, color: T.amber },
                MANAGER: { bg: T.greenTint, color: T.green },
                OPERATOR: { bg: T.greyTint, color: T.textSec },
                EXPERT: { bg: "#F2EEFB", color: "#6941C6" },
              };
              const rc = roleColors[p.role] ?? roleColors.OPERATOR;
              return (
                <div key={p.id} style={{
                  display: "flex", alignItems: "center", gap: "12px", padding: "14px 18px",
                  border: `1px solid ${T.border}`, borderRadius: "12px", backgroundColor: T.cardBg,
                  fontFamily: T.font, minWidth: 0,
                }}>
                  <div style={{
                    width: "38px", height: "38px", borderRadius: "50%", display: "grid", placeItems: "center",
                    fontSize: "12px", fontWeight: 600, backgroundColor: rc.bg, color: rc.color, flexShrink: 0,
                  }}>
                    {p.name.split(" ").map((word: string) => word[0]).join("").slice(0, 2).toUpperCase()}
                  </div>
                  <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: "2px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <Text style={{ fontSize: "13px", fontWeight: 600, color: T.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontFamily: T.font }}>{p.name}</Text>
                      <span style={{
                        padding: "2px 8px", borderRadius: "99px", fontSize: "10px", fontWeight: 600,
                        backgroundColor: rc.bg, color: rc.color, whiteSpace: "nowrap", fontFamily: T.font, flexShrink: 0,
                      }}>
                        {humanizeEnum(p.role)}
                      </span>
                    </div>
                    <Text style={{ fontSize: "12px", color: T.muted, fontFamily: T.font, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.email}</Text>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
