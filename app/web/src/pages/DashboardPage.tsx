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
import { Navigate, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { ApiError } from "@/lib/api/client";
import { useDashboardHome, useDashboardSummary } from "@/lib/api/dashboard";
import { useDraftList, useActivityCounts, useTaskList, useMyAssignedTasks } from "@/lib/api/work";
import { isPlatformRole } from "@/lib/auth/roles";
import { useSession } from "@/lib/auth/session";
import { formatCount, humanizeEnum } from "@/lib/format";

function useCountUp(target: number, duration = 800): number {
  const [val, setVal] = useState(0);
  const prev = useRef(0);
  useEffect(() => {
    const from = prev.current;
    if (from === target) { setVal(target); return; }
    const start = performance.now();
    let cancelled = false;
    const tick = (now: number) => {
      if (cancelled) return;
      const t = Math.min((now - start) / duration, 1);
      const ease = 1 - Math.pow(1 - t, 3);
      setVal(Math.round(from + (target - from) * ease));
      if (t >= 1) {
        prev.current = target;
      } else {
        requestAnimationFrame(tick);
      }
    };
    requestAnimationFrame(tick);
    return () => { cancelled = true; };
  }, [target, duration]);
  return val;
}

function AnimNum({ value, suffix = "", style }: { value: number; suffix?: string; style?: React.CSSProperties }) {
  const v = useCountUp(value);
  return <span style={style}>{formatCount(v)}{suffix}</span>;
}

const SHIMMER_CSS = `
@keyframes dashShimmer {
  0% { background-position: -200% 0 }
  100% { background-position: 200% 0 }
}
@keyframes donutDraw {
  from { stroke-dashoffset: var(--circ) }
  to { stroke-dashoffset: var(--final) }
}
@keyframes barGrow {
  from { transform: scaleY(0) }
  to { transform: scaleY(1) }
}
@keyframes fadeSlideUp {
  from { opacity: 0; transform: translateY(8px) }
  to { opacity: 1; transform: translateY(0) }
}
`;

function ShimmerBlock({ w, h, r = 6, style }: { w: string | number; h: number; r?: number; style?: React.CSSProperties }) {
  return (
    <div style={{
      width: w, height: h, borderRadius: r, backgroundColor: "#D8DEE9",
      background: "linear-gradient(90deg, #D8DEE9 25%, #E8ECF2 50%, #D8DEE9 75%)",
      backgroundSize: "200% 100%", animation: "dashShimmer 1.5s ease-in-out infinite", ...style,
    }} />
  );
}

function SkeletonCard({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div style={{ padding: "18px 20px", border: "1px solid #E6E5E1", borderRadius: "12px", backgroundColor: "#fff", display: "flex", flexDirection: "column", gap: "12px", ...style }}>
      {children}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "22px" }}>
      {/* Schedule cards skeleton */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "12px" }}>
        {[0, 1, 2].map(i => (
          <SkeletonCard key={i} style={{ backgroundColor: i === 0 ? "#EEF2FC" : i === 2 ? "#FEF2F2" : "#fff" }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <ShimmerBlock w={120} h={14} />
              <ShimmerBlock w={30} h={30} r={8} />
            </div>
            <ShimmerBlock w={80} h={32} />
            <ShimmerBlock w="100%" h={5} r={3} />
          </SkeletonCard>
        ))}
      </div>
      {/* Action centre + gauge skeleton */}
      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "14px" }}>
        <SkeletonCard>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <ShimmerBlock w={32} h={32} r={8} />
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}><ShimmerBlock w={110} h={14} /><ShimmerBlock w={140} h={10} /></div>
          </div>
          {[0, 1, 2, 3].map(i => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: "14px", padding: "12px 0", borderTop: "1px solid #F4F3F0" }}>
              <ShimmerBlock w={32} h={32} r={8} />
              <ShimmerBlock w={36} h={22} />
              <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 4 }}><ShimmerBlock w="80%" h={13} /><ShimmerBlock w="50%" h={10} /></div>
              <ShimmerBlock w={60} h={28} r={6} />
            </div>
          ))}
        </SkeletonCard>
        <SkeletonCard style={{ alignItems: "center", justifyContent: "center" }}>
          <ShimmerBlock w={130} h={14} />
          <div style={{ width: 180, height: 110, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <ShimmerBlock w={180} h={110} r={90} />
          </div>
          <div style={{ display: "flex", gap: 16 }}><ShimmerBlock w={60} h={10} /><ShimmerBlock w={80} h={10} /></div>
        </SkeletonCard>
      </div>
      {/* 3 donut cards skeleton */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "14px" }}>
        {[0, 1, 2].map(i => (
          <SkeletonCard key={i}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <ShimmerBlock w={28} h={28} r={7} />
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}><ShimmerBlock w={100} h={14} /><ShimmerBlock w={70} h={10} /></div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
              <ShimmerBlock w={130} h={130} r={65} />
              <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8 }}>
                {[0, 1, 2, 3].map(j => <div key={j} style={{ display: "flex", gap: 6, alignItems: "center" }}><ShimmerBlock w={8} h={8} r={4} /><ShimmerBlock w="60%" h={10} /><ShimmerBlock w={28} h={10} /></div>)}
              </div>
            </div>
          </SkeletonCard>
        ))}
      </div>
      {/* Trend chart skeleton */}
      <SkeletonCard>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <ShimmerBlock w={28} h={28} r={7} />
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}><ShimmerBlock w={110} h={14} /><ShimmerBlock w={220} h={10} /></div>
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 6, height: 180, paddingTop: 20 }}>
          {Array.from({ length: 22 }).map((_, i) => (
            <ShimmerBlock key={i} w="100%" h={20 + Math.random() * 140} r={3} style={{ flex: 1 }} />
          ))}
        </div>
        <div style={{ display: "flex", gap: 20, paddingTop: 10, borderTop: "1px solid #EFEEEA" }}>
          {[0, 1, 2].map(i => <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", gap: 4 }}><ShimmerBlock w={80} h={10} /><ShimmerBlock w={50} h={18} /></div>)}
        </div>
      </SkeletonCard>
    </div>
  );
}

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
  tasks: { color: "#D97A2B", bg: "#FDF5EC" },
  procedures: { color: "#1F4FC4", bg: "#EEF2FC" },
  routines: { color: "#2D7A3E", bg: "#EAF5EC" },
  inspections: { color: "#2D7A3E", bg: "#EAF5EC" },
  bda: { color: "#D97A2B", bg: "#FDF5EC" },
  audits: { color: "#6941C6", bg: "#F2EEFB" },
  guides: { color: "#D97A2B", bg: "#FDF5EC" },
  areaMaps: { color: "#B42335", bg: "#FCEDEE" },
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
  grid4: { display: "grid", gap: "12px", gridTemplateColumns: "repeat(6, 1fr)", "@media (max-width: 768px)": { gridTemplateColumns: "repeat(2, 1fr)" }, "@media (max-width: 480px)": { gridTemplateColumns: "1fr" } },
  span3: { gridColumn: "span 3", "@media (max-width: 768px)": { gridColumn: "span 1" } },
  grid2: { display: "grid", gap: "14px", gridTemplateColumns: "1fr 1fr", "@media (max-width: 768px)": { gridTemplateColumns: "1fr" } },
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

function KpiTile({ label, value, sub, accentKey, sparkData, wide, dashed: isDashed, href, extraClass }: {
  label: string; value: number | undefined; sub?: string; accentKey: string;
  sparkData?: number[]; wide?: boolean; dashed?: boolean; href?: string; extraClass?: string;
}) {
  const s = useStyles();
  const navigate = useNavigate();
  const accent = MODULE_ACCENTS[accentKey] ?? { color: T.grey, bg: T.greyTint };
  const isZero = value === 0;
  const clickable = !!href && !isDashed;
  return (
    <div
      className={`${clickable ? s.cardClickable : s.card} ${wide ? s.span2 : ""} ${extraClass ?? ""}`}
      style={{ ...(isZero && isDashed ? { borderStyle: "dashed" } : {}), padding: "16px 18px", gap: "6px" }}
      onClick={clickable ? () => { if (href!.startsWith("/work/")) void navigate({ to: "/work/$module", params: { module: href!.replace("/work/", "") } }); else void navigate({ to: href as never }); } : undefined}
      role={clickable ? "link" : undefined}
      tabIndex={clickable ? 0 : undefined}
      onKeyDown={clickable ? (e) => { if (e.key === "Enter") { if (href!.startsWith("/work/")) void navigate({ to: "/work/$module", params: { module: href!.replace("/work/", "") } }); else void navigate({ to: href as never }); } } : undefined}
    >
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke={accent.color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {accentKey === "tasks" && <><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/><path d="M14 8h4"/><path d="M14 12h4"/><path d="M14 16h4"/></>}
        {accentKey === "procedures" && <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></>}
        {accentKey === "routines" && <><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="M17 14l-5-3v6l5-3"/></>}
        {accentKey === "inspections" && <><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M9 14l2 2 4-4"/></>}
        {accentKey === "bda" && <><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></>}
        {accentKey === "audits" && <><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/><circle cx="12" cy="14" r="2"/><path d="M12 16v1"/></>}
        {accentKey === "guides" && <><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></>}
        {accentKey === "areaMaps" && <><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/><path d="M12 11c0 2.5 4 4 4 6"/></>}
      </svg>
      {value === undefined ? (
        <Skeleton aria-label="Loading"><SkeletonItem shape="rectangle" size={32} style={{ width: 60 }} /></Skeleton>
      ) : (
        <Text className={s.tileNum} style={{ ...(isZero ? { color: T.textMuted } : {}), fontSize: "28px", marginTop: "2px" }}><AnimNum value={value} /></Text>
      )}
      <Text className={s.tileLabel} style={{ fontSize: "13px", fontWeight: 400, color: T.textMuted }}>{label}</Text>
    </div>
  );
}

function DonutChart({ segments, size = 160, thickness = 28, label, sublabel }: {
  segments: { value: number; color: string; label: string }[];
  size?: number; thickness?: number; label?: string; sublabel?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const total = segments.reduce((s, seg) => s + seg.value, 0);
  if (total === 0) return <Text style={{ fontSize: "13px", color: T.textMuted, fontFamily: T.font }}>No data yet</Text>;
  const r = (size - thickness) / 2;
  const cx = size / 2, cy = size / 2;
  const circumference = 2 * Math.PI * r;
  let offset = -circumference / 4;

  return (
    <div style={{ display: "flex", alignItems: "center", gap: "24px" }}>
      <div style={{ position: "relative", flexShrink: 0 }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          {segments.filter(seg => seg.value > 0).map((seg, i) => {
            const pct = seg.value / total;
            const dash = pct * circumference;
            const gap = circumference - dash;
            const thisOffset = offset;
            offset += dash;
            return (
              <circle key={i} cx={cx} cy={cy} r={r} fill="none" stroke={seg.color}
                strokeWidth={hover === i ? thickness + 4 : thickness} strokeDasharray={`${dash} ${gap}`}
                strokeDashoffset={-thisOffset} strokeLinecap="butt"
                style={{ transition: "stroke-width 150ms, stroke-dasharray 0.8s ease-out, stroke-dashoffset 0.8s ease-out", cursor: "pointer", animationDelay: `${i * 0.1}s` } as React.CSSProperties}
                onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} />
            );
          })}
        </svg>
        <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
          <Text style={{ fontSize: "24px", fontWeight: 700, color: T.text, fontFamily: T.font, lineHeight: 1 }}>
            {hover !== null ? segments[hover].value : (label ?? total)}
          </Text>
          <Text style={{ fontSize: "11px", color: T.textMuted, fontFamily: T.font, marginTop: "2px" }}>
            {hover !== null ? segments[hover].label : (sublabel ?? "Total")}
          </Text>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "6px", minWidth: 0 }}>
        {segments.filter(seg => seg.value > 0).map((seg, i) => {
          const p = total > 0 ? Math.round((seg.value / total) * 100) : 0;
          return (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", padding: "2px 0", opacity: hover !== null && hover !== i ? 0.4 : 1, transition: "opacity 150ms" }}
              onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <span style={{ width: "8px", height: "8px", borderRadius: "50%", backgroundColor: seg.color, flexShrink: 0 }} />
              <Text style={{ fontSize: "12px", color: T.textSec, fontFamily: T.font, whiteSpace: "nowrap", flex: 1 }}>{seg.label}</Text>
              <Text style={{ fontSize: "11px", color: T.textMuted, fontFamily: T.mono, width: "30px", textAlign: "right" }}>{p}%</Text>
              <Text style={{ fontSize: "12px", fontWeight: 600, color: T.text, fontFamily: T.mono, width: "30px", textAlign: "right" }}>{seg.value}</Text>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function BarTrendChart({ data }: { data: { week: string; created: number; completed: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  if (!data?.length) return <Text style={{ fontSize: "13px", color: T.textMuted, fontFamily: T.font }}>No trend data yet</Text>;
  const maxVal = Math.max(...data.flatMap(d => [d.created, d.completed]), 1);
  const w = 600, h = 200, pL = 34, pR = 8, pT = 8, pB = 28;
  const ch = h - pT - pB;
  const n = data.length;
  const groupW = (w - pL - pR) / n;
  const barW = Math.min(groupW * 0.32, 20);
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const toY = (v: number) => pT + ch - (v / maxVal) * ch;
  const hd = hover !== null ? data[hover] : null;
  const lastComp = data[n - 1]?.completed ?? 0;
  const lastCre = data[n - 1]?.created ?? 0;
  const prevComp = n > 1 ? data[n - 2]?.completed ?? 0 : 0;
  const prevCre = n > 1 ? data[n - 2]?.created ?? 0 : 0;

  return (
    <div>
      <div style={{ position: "relative" }}>
        {hover !== null && hd && (
          <div style={{
            position: "absolute", left: `${((pL + hover * groupW + groupW / 2) / w) * 100}%`, top: "-2px",
            transform: "translateX(-50%)", zIndex: 10, pointerEvents: "none", backgroundColor: "#fff",
            borderRadius: "8px", padding: "8px 12px", fontSize: "11px", fontFamily: T.font, whiteSpace: "nowrap",
            boxShadow: "0 4px 14px rgba(0,0,0,.1)", border: `1px solid ${T.divider}`,
          }}>
            <div style={{ fontWeight: 600, marginBottom: "3px" }}>W{hover + 1}</div>
            <span><span style={{ color: T.blue }}>{"■"}</span> Completed: <strong>{hd.completed}</strong></span>
            {" · "}
            <span><span style={{ color: T.orange }}>{"■"}</span> Created: <strong>{hd.created}</strong></span>
          </div>
        )}
        <svg viewBox={`0 0 ${w} ${h}`} style={{ width: "100%", height: "200px" }} preserveAspectRatio="xMidYMid meet" onMouseLeave={() => setHover(null)}>
          {ticks.map(f => (
            <g key={f}>
              <line x1={pL} y1={toY(maxVal * f)} x2={w - pR} y2={toY(maxVal * f)} stroke={T.dividerLight} strokeWidth={1} />
              <text x={pL - 6} y={toY(maxVal * f) + 4} textAnchor="end" fontSize={9} fill={T.textFaint} fontFamily={T.mono}>{Math.round(maxVal * f)}</text>
            </g>
          ))}
          {data.map((d, i) => {
            const cx = pL + i * groupW + groupW / 2;
            const compH = (d.completed / maxVal) * ch;
            const creH = (d.created / maxVal) * ch;
            return (
              <g key={i} style={{ cursor: "pointer" }} onMouseEnter={() => setHover(i)}>
                <rect x={cx - barW - 1} y={pT + ch - compH} width={barW} height={compH} rx={3} fill={hover === i ? T.blue : `${T.blue}cc`}
                  style={{ transformOrigin: `${cx - barW / 2 - 1}px ${pT + ch}px`, animation: `barGrow 0.6s ease-out ${i * 0.04}s both` }} />
                <rect x={cx + 1} y={pT + ch - creH} width={barW} height={creH} rx={3} fill={hover === i ? T.orange : `${T.orange}cc`}
                  style={{ transformOrigin: `${cx + barW / 2 + 1}px ${pT + ch}px`, animation: `barGrow 0.6s ease-out ${i * 0.04 + 0.02}s both` }} />
                <rect x={pL + i * groupW} y={pT} width={groupW} height={ch + pB} fill="transparent" />
              </g>
            );
          })}
          {data.map((_, i) => (
            <text key={i} x={pL + i * groupW + groupW / 2} y={h - 6} textAnchor="middle" fontSize={10} fill={hover === i ? T.text : T.textFaint} fontFamily={T.mono} fontWeight={hover === i ? 600 : 400}>W{i + 1}</text>
          ))}
        </svg>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "12px", paddingTop: "10px", borderTop: `1px solid ${T.divider}` }}>
        <div>
          <Text style={{ fontSize: "11px", color: T.textMuted, fontFamily: T.font }}>Completed (W{n})</Text>
          <div style={{ display: "flex", alignItems: "baseline", gap: "4px" }}>
            <Text style={{ fontSize: "18px", fontWeight: 700, color: T.text, fontFamily: T.font }}>{lastComp}</Text>
            {lastComp - prevComp !== 0 && <Text style={{ fontSize: "11px", fontWeight: 600, color: lastComp - prevComp > 0 ? T.green : T.red, fontFamily: T.font }}>{lastComp - prevComp > 0 ? "+" : ""}{lastComp - prevComp} vs W{n - 1}</Text>}
          </div>
        </div>
        <div>
          <Text style={{ fontSize: "11px", color: T.textMuted, fontFamily: T.font }}>Created (W{n})</Text>
          <div style={{ display: "flex", alignItems: "baseline", gap: "4px" }}>
            <Text style={{ fontSize: "18px", fontWeight: 700, color: T.text, fontFamily: T.font }}>{lastCre}</Text>
            {lastCre - prevCre !== 0 && <Text style={{ fontSize: "11px", fontWeight: 600, color: lastCre - prevCre > 0 ? T.red : T.green, fontFamily: T.font }}>{lastCre - prevCre > 0 ? "+" : ""}{lastCre - prevCre} vs W{n - 1}</Text>}
          </div>
        </div>
        <div>
          <Text style={{ fontSize: "11px", color: T.textMuted, fontFamily: T.font }}>Net change</Text>
          <Text style={{ fontSize: "18px", fontWeight: 700, color: lastCre - lastComp > 0 ? T.red : T.green, fontFamily: T.font }}>
            {lastCre - lastComp > 0 ? "+" : ""}{lastCre - lastComp}{" "}<span style={{ fontSize: "12px", fontWeight: 500 }}>{lastCre - lastComp > 0 ? "backlog growing" : "backlog shrinking"}</span>
          </Text>
        </div>
      </div>
    </div>
  );
}

function GaugeText({ cx, cy, pct }: { cx: number; cy: number; pct: number }) {
  const v = useCountUp(pct);
  return <text x={cx} y={cy - 8} textAnchor="middle" fontSize="32" fontWeight={700} fill={T.text} fontFamily={T.font}>{v}%</text>;
}

function CompletionGauge({ completed, total, target = 90 }: { completed: number; total: number; target?: number }) {
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
  const gap = Math.max(0, target - pct);
  const r = 72, cx = 90, cy = 85, sw = 16;
  const startA = Math.PI, endA = 2 * Math.PI;
  const targetA = startA + (target / 100) * Math.PI;
  const ax = (a: number) => cx + r * Math.cos(a);
  const ay = (a: number) => cy + r * Math.sin(a);
  const arc = (s: number, e: number) => {
    const lg = e - s > Math.PI ? 1 : 0;
    return `M ${ax(s)} ${ay(s)} A ${r} ${r} 0 ${lg} 1 ${ax(e)} ${ay(e)}`;
  };
  const remaining = total - completed;
  const moreNeeded = gap > 0 ? Math.ceil((target / 100) * total) - completed : 0;

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "10px" }}>
      <svg width="180" height="110" viewBox="0 0 180 110">
        <defs>
          <linearGradient id="gaugeGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={T.red} />
            <stop offset="40%" stopColor={T.amber} />
            <stop offset="70%" stopColor="#E5B800" />
            <stop offset="100%" stopColor={T.green} />
          </linearGradient>
        </defs>
        <path d={arc(startA, endA)} fill="none" stroke={T.dividerLight} strokeWidth={sw} strokeLinecap="round" />
        {pct > 0 && <path d={arc(startA, startA + (pct / 100) * Math.PI)} fill="none" stroke="url(#gaugeGrad)" strokeWidth={sw} strokeLinecap="round"
          style={{ animation: "fadeSlideUp 0.8s ease-out" }} />}
        <line x1={ax(targetA)} y1={ay(targetA)} x2={cx + (r + 10) * Math.cos(targetA)} y2={cy + (r + 10) * Math.sin(targetA)} stroke={T.text} strokeWidth={2.5} strokeLinecap="round" />
        <text x={cx + (r + 17) * Math.cos(targetA)} y={cy + (r + 17) * Math.sin(targetA)} textAnchor="middle" fontSize="9" fill={T.textMuted} fontFamily={T.mono} fontWeight={500}>{target}%</text>
        <text x={18} y={97} fontSize="9" fill={T.textFaint} fontFamily={T.mono}>0</text>
        <text x={158} y={97} fontSize="9" fill={T.textFaint} fontFamily={T.mono}>100</text>
        <GaugeText cx={cx} cy={cy} pct={pct} />
        <text x={cx} y={cy + 10} textAnchor="middle" fontSize="10" fill={T.textMuted} fontFamily={T.font}>of {total} tasks</text>
      </svg>
      <div style={{ display: "flex", gap: "16px", fontSize: "11px", fontFamily: T.font }}>
        <span style={{ color: T.green }}>
          <span style={{ width: 8, height: 8, borderRadius: "50%", backgroundColor: T.green, display: "inline-block", marginRight: 4 }} />
          Done {completed}
        </span>
        <span style={{ color: T.textMuted }}>
          <span style={{ width: 8, height: 8, borderRadius: "50%", backgroundColor: T.dividerLight, display: "inline-block", marginRight: 4 }} />
          Remaining {remaining}
        </span>
      </div>
      <Text style={{ fontSize: "12px", color: T.textMuted, textAlign: "center", lineHeight: 1.5, fontFamily: T.font, maxWidth: 220 }}>
        {moreNeeded > 0 ? `${moreNeeded} more completed tasks needed to reach the target` : "On track to meet the target"}
      </Text>
    </div>
  );
}

function ModuleProgressBars({ kpis }: { kpis: { procedures: number; routines: number; inspections: number; bda: number; audits: number; guides: number } }) {
  const items = useMemo(() => {
    const raw = [
      { label: "Procedures", value: kpis.procedures, color: T.blue },
      { label: "Routines", value: kpis.routines, color: T.green },
      { label: "Inspections", value: kpis.inspections, color: T.teal },
      { label: "BDAs", value: kpis.bda, color: T.orange },
      { label: "Audits", value: kpis.audits, color: T.purple },
      { label: "Guides", value: kpis.guides, color: T.amber },
    ];
    return raw.sort((a, b) => b.value - a.value);
  }, [kpis]);
  const max = Math.max(...items.map(i => i.value), 1);
  const total = items.reduce((s, i) => s + i.value, 0);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
      {items.map(item => (
        <div key={item.label} style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <Text style={{ width: "80px", fontSize: "12px", color: T.textSec, fontFamily: T.font, flexShrink: 0 }}>{item.label}</Text>
          <div style={{ flex: 1, height: "18px", backgroundColor: T.dividerLight, borderRadius: "4px", overflow: "hidden", position: "relative" }}>
            <div style={{ height: "100%", width: `${(item.value / max) * 100}%`, backgroundColor: item.color, borderRadius: "4px", transition: "width 400ms ease-out" }} />
          </div>
          <Text style={{ width: "36px", textAlign: "right", fontSize: "13px", fontWeight: 600, color: T.text, fontFamily: T.mono }}>{item.value}</Text>
          <Text style={{ width: "36px", textAlign: "right", fontSize: "11px", color: T.textMuted, fontFamily: T.mono }}>
            {total > 0 ? `${Math.round((item.value / total) * 100)}%` : "–"}
          </Text>
        </div>
      ))}
    </div>
  );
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
  const isOrgAdmin = session.roles.includes("ORG_ADMIN") || session.roles.includes("MANAGER") || session.roles.includes("SUPERVISOR");

  const [dateRange, setDateRange] = useState(0);
  const home = useDashboardHome(userId, dateRange);
  const summary = useDashboardSummary(userId, isOrgAdmin, dateRange);
  const drafts = useDraftList(userId);
  const k = home.data?.kpis;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sumData = summary.data as any;
  const firstName = session.user.displayName.split(" ")[0] ?? "";

  const isLoading = home.isLoading || summary.isLoading;

  return (
    <div className={s.page}>
      <style>{SHIMMER_CSS}</style>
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

      {/* Skeleton while loading */}
      {isLoading && <DashboardSkeleton />}

      {/* Pending Approvals Banner */}
      {!isLoading && (() => {
        const reviewCount = sumData?.content?.tasks?.submitted ?? 0;
        if (reviewCount <= 0) return null;
        return (
          <section style={{
            display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 18px",
            border: "1px solid #E5E7EB", borderRadius: "14px", backgroundColor: "#FFFFFF",
            cursor: "pointer", transition: "box-shadow 150ms",
          }} onClick={() => void navigate({ to: "/pending-approvals" as never })}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.boxShadow = "0 2px 8px rgba(0,0,0,0.06)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.boxShadow = "none"; }}>
            <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
              <div style={{ width: "40px", height: "40px", borderRadius: "10px", backgroundColor: "#F3F4F6", display: "grid", placeItems: "center" }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#6B7280" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="6" width="16" height="14" rx="2"/><path d="M4 9h16"/><path d="M12 2v4"/></svg>
              </div>
              <div>
                <Text style={{ fontSize: "15px", fontWeight: 600, color: T.text, fontFamily: T.font, display: "block" }}>{reviewCount} submissions awaiting your approval</Text>
                <Text style={{ fontSize: "13px", color: T.muted, fontFamily: T.font }}>Tap to review</Text>
              </div>
            </div>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9CA3AF" strokeWidth="2" strokeLinecap="round"><path d="M9 18l6-6-6-6"/></svg>
          </section>
        );
      })()}

      {/* KPI Grid */}
      {!isLoading && home.isError ? (
        <ErrorPanel error={home.error} onRetry={() => void home.refetch()} />
      ) : !isLoading ? (
        <section className={s.grid4} style={{ animation: "fadeSlideUp 0.5s ease-out" }}>
          {/* Open tasks card hidden */}
          <KpiTile label="Procedures" value={k?.procedures} sub="Published" accentKey="procedures" href="/work/procedures" />
          <KpiTile label="Routines" value={k?.routines} sub="Active" accentKey="routines" href="/work/routines" />
          <KpiTile label="Inspections" value={k?.inspections} sub="Active" accentKey="inspections" href="/work/inspections" />
          <KpiTile label="BDAs" value={k?.bda} sub="Published" accentKey="bda" href="/work/bda" />
          <KpiTile label="Audits" value={k?.audits} sub="Total" accentKey="audits" href="/work/audits" />
          <KpiTile label="Guides" value={k?.guides} sub="Published" accentKey="guides" href="/work/guides" />
          <KpiTile label="Area Maps" value={k?.areaMaps} sub="Active" accentKey="areaMaps" href="/work/area-maps" extraClass={s.span3} />
          <KpiTile label="Drafts" value={drafts.data?.data?.length ?? 0} sub="Saved drafts" accentKey="tasks" href="/drafts" extraClass={s.span3} />
        </section>
      ) : null}

      {/* Schedule Summary Cards */}
      {!isLoading && home.data?.schedule && (() => {
        const sch = home.data.schedule;
        const ov = home.data.activityOverview;
        const withOutcome = ov ? ov.completedOnTime + ov.finishedAhead + ov.delayedCompletion : 0;
        const other = sch.total - withOutcome;
        const pctOfScheduled = sch.total > 0 ? Math.round((sch.pastDueOpen / sch.total) * 100) : 0;
        return (
          <section style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "12px", animation: "fadeSlideUp 0.5s ease-out" }}>
            {/* Scheduled activities */}
            <div style={{ padding: "18px 22px", borderRadius: "12px", backgroundColor: "#EEF2FC", border: `1px solid ${T.cardBorder}`, display: "flex", flexDirection: "column", gap: "6px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={{ fontSize: "13px", fontWeight: 600, color: T.textSec, fontFamily: T.font }}>Scheduled activities</Text>
                <div style={{ width: "30px", height: "30px", borderRadius: "8px", backgroundColor: T.blueTint, display: "grid", placeItems: "center" }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.blue} strokeWidth="1.8" strokeLinecap="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
                </div>
              </div>
              <Text style={{ fontSize: "32px", fontWeight: 700, color: T.blue, fontFamily: T.font, lineHeight: 1.1 }}><AnimNum value={sch.total} /></Text>
              <Text style={{ fontSize: "12px", color: T.textMuted, fontFamily: T.font }}>in selected period</Text>
              <div style={{ height: "5px", borderRadius: "3px", backgroundColor: `${T.blue}20`, marginTop: "2px" }}>
                <div style={{ height: "100%", borderRadius: "3px", backgroundColor: T.blue, width: sch.total > 0 ? "100%" : "0%" }} />
              </div>
              <Text style={{ fontSize: "11px", color: T.textFaint, fontFamily: T.font }}>{withOutcome} with an outcome · {other} other</Text>
            </div>
            {/* Worked as scheduled */}
            <div style={{ padding: "18px 22px", borderRadius: "12px", backgroundColor: "#fff", border: `1px solid ${T.cardBorder}`, display: "flex", flexDirection: "column", gap: "6px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={{ fontSize: "13px", fontWeight: 600, color: T.textSec, fontFamily: T.font }}>Worked as scheduled</Text>
                <div style={{ width: "30px", height: "30px", borderRadius: "8px", backgroundColor: T.tealTint, display: "grid", placeItems: "center" }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.teal} strokeWidth="2" strokeLinecap="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "baseline", gap: "8px" }}>
                <Text style={{ fontSize: "32px", fontWeight: 700, color: T.teal, fontFamily: T.font, lineHeight: 1.1 }}><AnimNum value={sch.onTimePct} suffix="%" /></Text>
                <Text style={{ fontSize: "13px", color: T.textMuted, fontFamily: T.font }}>{withOutcome} of {sch.total}</Text>
              </div>
              <div style={{ display: "flex", height: "5px", borderRadius: "3px", overflow: "hidden", backgroundColor: T.dividerLight, marginTop: "2px" }}>
                <div style={{ height: "100%", backgroundColor: T.teal, width: `${sch.onTimePct}%` }} />
                <div style={{ height: "100%", backgroundColor: T.text, width: "2px", flexShrink: 0 }} />
              </div>
              <Text style={{ fontSize: "11px", color: T.textFaint, fontFamily: T.font }}>Target 90% · {90 - sch.onTimePct > 0 ? `${90 - sch.onTimePct} pts below` : "on target"}</Text>
            </div>
            {/* Past schedule · still open */}
            <div style={{ padding: "18px 22px", borderRadius: "12px", backgroundColor: sch.pastDueOpen > 0 ? "#FEF2F2" : "#fff", border: `1px solid ${sch.pastDueOpen > 0 ? "#FECACA" : T.cardBorder}`, display: "flex", flexDirection: "column", gap: "6px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={{ fontSize: "13px", fontWeight: 600, color: T.textSec, fontFamily: T.font }}>Past schedule · still open</Text>
                <div style={{ width: "30px", height: "30px", borderRadius: "8px", backgroundColor: sch.pastDueOpen > 0 ? T.redTint : T.greenTint, display: "grid", placeItems: "center" }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={sch.pastDueOpen > 0 ? T.red : T.green} strokeWidth="2" strokeLinecap="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "baseline", gap: "8px" }}>
                <Text style={{ fontSize: "32px", fontWeight: 700, color: sch.pastDueOpen > 0 ? T.red : T.green, fontFamily: T.font, lineHeight: 1.1 }}><AnimNum value={sch.pastDueOpen} /></Text>
                <Text style={{ fontSize: "13px", color: T.textMuted, fontFamily: T.font }}>need action</Text>
              </div>
              <Text style={{ fontSize: "12px", color: T.textMuted, fontFamily: T.font }}>{pctOfScheduled}% of scheduled</Text>
            </div>
          </section>
        );
      })()}

      {/* Action Centre + Completion Rate */}
      {!isLoading && sumData && (
        <section className={s.grid3}>
          <div className={s.card}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "4px" }}>
              <div style={{ width: "32px", height: "32px", borderRadius: "8px", backgroundColor: T.redTint, display: "grid", placeItems: "center" }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.red} strokeWidth="2" strokeLinecap="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
              </div>
              <div>
                <Text className={s.cardTitle}>Action centre</Text>
                <Text className={s.cardSub}>What needs you today</Text>
              </div>
            </div>
            {[
              { icon: "M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0zM12 9v4M12 17h.01", color: T.red, bg: T.redTint, count: home.data?.schedule.pastDueOpen ?? 0, label: "Activities pending action", sub: "Past schedule and still open", btn: "Review", href: "/work/activities" },
              { icon: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM12 6v6l4 2", color: T.amber, bg: T.amberTint, count: sumData.content?.tasks?.submitted ?? 0, label: "Submissions awaiting approval", sub: "In review stage", btn: "Approve", href: "/pending-approvals" },
              { icon: "M1 4v6h6M23 20v-6h-6M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15", color: T.orange, bg: T.orangeTint, count: sumData.content?.tasks?.redo ?? 0, label: "Tasks need redo", sub: "Sent back by reviewers", btn: "Open", href: "/work/activities" },
              { icon: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 11c0 2.5 4 4 4 6", color: T.textMuted, bg: T.greyTint, count: k?.areaMaps ?? 0, label: "Area maps set up", sub: "Add maps to place assets", btn: "Set up", href: "/work/area-maps" },
            ].map((item) => (
              <div key={item.label} style={{ display: "flex", alignItems: "center", gap: "14px", padding: "12px 0", borderTop: `1px solid ${T.dividerLight}` }}>
                <div style={{ width: "32px", height: "32px", borderRadius: "8px", backgroundColor: item.bg, display: "grid", placeItems: "center", flexShrink: 0 }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={item.color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={item.icon}/></svg>
                </div>
                <Text style={{ fontSize: "22px", fontWeight: 700, color: item.count > 0 ? item.color : T.textFaint, fontFamily: T.font, width: "40px", fontVariantNumeric: "tabular-nums" }}><AnimNum value={item.count} /></Text>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <Text style={{ fontSize: "13px", fontWeight: 600, color: T.text, fontFamily: T.font, display: "block" }}>{item.label}</Text>
                  <Text style={{ fontSize: "11px", color: T.textMuted, fontFamily: T.font }}>{item.sub}</Text>
                </div>
                <button onClick={() => void navigate({ to: item.href as never })} style={{
                  padding: "6px 14px", border: `1px solid ${T.border}`, borderRadius: "6px",
                  backgroundColor: "#fff", fontSize: "12px", fontWeight: 500, color: T.text,
                  cursor: "pointer", fontFamily: T.font, flexShrink: 0,
                }}>{item.btn}</button>
              </div>
            ))}
          </div>
          <div className={s.card} style={{ alignItems: "center", justifyContent: "center" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <div style={{ width: "32px", height: "32px", borderRadius: "8px", backgroundColor: T.greyTint, display: "grid", placeItems: "center" }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.textSec} strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><path d="M8 12h8M12 8v8"/></svg>
                </div>
                <div>
                  <Text className={s.cardTitle}>Completion rate</Text>
                  <Text className={s.cardSub}>Target 90%</Text>
                </div>
              </div>
              {(() => {
                const tt = sumData.content?.tasks?.total ?? 0;
                const g = Math.max(0, 90 - (tt > 0 ? Math.round(((sumData.content?.tasks?.complete ?? 0) / tt) * 100) : 0));
                return g > 0 ? <Text style={{ fontSize: "12px", fontWeight: 600, color: T.red, fontFamily: T.font }}>{g} pts to target</Text> : null;
              })()}
            </div>
            <CompletionGauge
              completed={sumData.content?.tasks?.complete ?? 0}
              total={sumData.content?.tasks?.total ?? 0}
            />
          </div>
        </section>
      )}

      {/* Three donuts row: Activity Overview, Task Status, Content Mix */}
      {!isLoading && sumData && (
        <section style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "14px" }}>
          {/* Activity overview */}
          {(() => {
            const ov = home.data?.activityOverview;
            if (!ov || ov.scheduled === 0) return <div />;
            const pct = (v: number) => ov.scheduled > 0 ? Math.round((v / ov.scheduled) * 100) : 0;
            return (
              <div className={s.card}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <div style={{ width: "28px", height: "28px", borderRadius: "7px", backgroundColor: T.greyTint, display: "grid", placeItems: "center" }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={T.textSec} strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
                  </div>
                  <div>
                    <Text className={s.cardTitle}>Activity overview</Text>
                    <Text className={s.cardSub}>{ov.scheduled} scheduled</Text>
                  </div>
                </div>
                <DonutChart size={130} thickness={20} segments={[
                  { value: ov.completedOnTime, color: T.blue, label: "Completed on time" },
                  { value: ov.finishedAhead, color: T.green, label: "Finished ahead" },
                  { value: ov.delayedCompletion, color: T.amber, label: "Delayed completion" },
                  { value: ov.pendingAction, color: T.red, label: "Pending action" },
                ]} label={String(ov.scheduled)} sublabel="scheduled" />
              </div>
            );
          })()}
          {/* Task status */}
          <div className={s.card}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <div style={{ width: "28px", height: "28px", borderRadius: "7px", backgroundColor: T.greyTint, display: "grid", placeItems: "center" }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={T.textSec} strokeWidth="1.8" strokeLinecap="round"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/></svg>
              </div>
              <div>
                <Text className={s.cardTitle}>Task status</Text>
                <Text className={s.cardSub}>{sumData.content?.tasks?.total ?? 0} tasks</Text>
              </div>
            </div>
            <DonutChart size={130} thickness={20} segments={[
              { value: sumData.content?.tasks?.open ?? 0, color: "#6366F1", label: "Open" },
              { value: sumData.content?.tasks?.inProgress ?? 0, color: T.green, label: "In progress" },
              { value: sumData.content?.tasks?.submitted ?? 0, color: T.amber, label: "In review" },
              { value: sumData.content?.tasks?.redo ?? 0, color: T.red, label: "Redo required" },
              { value: sumData.content?.tasks?.complete ?? 0, color: T.teal, label: "Complete" },
            ]} sublabel="tasks" />
          </div>
          {/* Content mix */}
          <div className={s.card}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <div style={{ width: "28px", height: "28px", borderRadius: "7px", backgroundColor: T.greyTint, display: "grid", placeItems: "center" }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={T.textSec} strokeWidth="1.8" strokeLinecap="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
              </div>
              <div>
                <Text className={s.cardTitle}>Content mix</Text>
                <Text className={s.cardSub}>{(k?.procedures ?? 0) + (k?.routines ?? 0) + (k?.inspections ?? 0) + (k?.bda ?? 0) + (k?.audits ?? 0) + (k?.guides ?? 0)} published items</Text>
              </div>
            </div>
            {k && <DonutChart size={130} thickness={20} segments={[
              { value: k.procedures ?? 0, color: T.blue, label: "Procedures" },
              { value: k.routines ?? 0, color: T.green, label: "Routines" },
              { value: k.inspections ?? 0, color: T.teal, label: "Inspections" },
              { value: k.audits ?? 0, color: T.purple, label: "Audits" },
              { value: k.bda ?? 0, color: T.orange, label: "BDAs" },
              { value: k.guides ?? 0, color: T.amber, label: "Guides" },
            ]} sublabel="items" />}
          </div>
        </section>
      )}

      {/* Activity Trend Bar Chart */}
      {!isLoading && sumData && (
        <section className={s.card}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <div style={{ width: "28px", height: "28px", borderRadius: "7px", backgroundColor: T.greyTint, display: "grid", placeItems: "center" }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={T.textSec} strokeWidth="1.8" strokeLinecap="round"><path d="M18 20V10M12 20V4M6 20v-6"/></svg>
              </div>
              <div>
                <Text className={s.cardTitle}>Activity trend</Text>
                <Text className={s.cardSub}>Tasks created vs completed per week · hover a week</Text>
              </div>
            </div>
            <div style={{ display: "flex", gap: "14px" }}>
              <span style={{ display: "flex", alignItems: "center", gap: "5px", fontSize: "11px", color: T.textMuted, fontFamily: T.font }}>
                <span style={{ width: 10, height: 10, borderRadius: "2px", backgroundColor: T.blue, display: "inline-block" }} /> Completed
              </span>
              <span style={{ display: "flex", alignItems: "center", gap: "5px", fontSize: "11px", color: T.textMuted, fontFamily: T.font }}>
                <span style={{ width: 10, height: 10, borderRadius: "2px", backgroundColor: T.orange, display: "inline-block" }} /> Created
              </span>
            </div>
          </div>
          <BarTrendChart data={sumData.taskTrend ?? []} />
        </section>
      )}

      {/* Mobile-style sections */}
      {!isLoading && <MobileStyleSections session={session} navigate={navigate} />}

    </div>
  );
}
