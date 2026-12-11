import {
  Badge,
  Button,
  Card,
  Divider,
  Text,
  Tooltip,
  makeStyles,
} from "@fluentui/react-components";
import { InlineLoader } from "@/components/InlineLoader";
import {
  ArrowLeft24Regular,
  CalendarLtr24Regular,
  Clock24Regular,
  ClipboardTaskListLtr24Regular,
  Document24Regular,
  Open24Regular,
  Signature24Regular,
  Tag24Regular,
} from "@fluentui/react-icons";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { apiFetch } from "@/lib/api/client";
import { D, activityStatusType, statusStyle, moduleColor, relativeTime } from "@/lib/design";
import { formatMoment, humanizeEnum } from "@/lib/format";
import type { ReactNode } from "react";

interface LinkedProc { id?: string; title?: string; status?: string; category?: string; type?: string; sortOrder: number }
interface LinkedTask { id: string; title: string; status: string; assignedTo?: string; createdAt?: string }
interface RoutineData {
  id: string; title: string; description?: string; status?: string; contentStatus?: string; category?: string;
  frequency?: string; customFrequencyDays?: number; icon?: string; tags?: string[]; imageUrl?: string[];
  signatureRequired?: boolean; assignedAssetId?: string; recurrenceRule?: string; customFields?: Record<string, unknown>;
  createdBy?: string; createdAt?: string; updatedBy?: string; updatedAt?: string;
  publishedAt?: string; archivedAt?: string; reviewedBy?: string; reviewedAt?: string; rejectionReason?: string;
  linkedProcedures?: LinkedProc[]; linkedTasks?: LinkedTask[];
  statusCode?: number;
}

const ROUTINE_COLOR = moduleColor("ROUTINE");

const useStyles = makeStyles({
  page: { display: "flex", flexDirection: "column", gap: "20px" },
  backBtn: { alignSelf: "flex-start", color: D.textSecondary, fontWeight: 500, fontSize: "13px" },
  heroCard: {
    padding: "28px 28px 24px", border: `1px solid ${D.cardBorder}`, borderRadius: D.cardRadius,
    boxShadow: D.cardShadow, backgroundColor: D.cardBg, display: "flex", flexDirection: "column", gap: "16px",
    borderTop: `3px solid ${ROUTINE_COLOR}`,
  },
  heroTop: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "16px", flexWrap: "wrap" },
  heroLeft: { flex: 1, minWidth: "280px", display: "flex", flexDirection: "column", gap: "8px" },
  title: { fontSize: "24px", fontWeight: 700, color: D.text, lineHeight: 1.3, letterSpacing: "-0.01em" },
  desc: { fontSize: "14px", color: D.textSecondary, lineHeight: 1.6, maxWidth: "640px" },
  badges: { display: "flex", flexWrap: "wrap", gap: "6px", alignItems: "center" },
  chip: { display: "inline-flex", alignItems: "center", padding: "3px 10px", borderRadius: "6px", fontSize: "12px", fontWeight: 600, letterSpacing: "0.01em" },
  statBox: { display: "flex", flexDirection: "column", alignItems: "center", padding: "10px 16px", backgroundColor: "#F8F9FB", borderRadius: "8px", minWidth: "80px" },
  statNum: { fontSize: "20px", fontWeight: 700, color: D.text, fontVariantNumeric: "tabular-nums" },
  statLabel: { fontSize: "10px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: D.textMuted },
  card: { padding: "24px", border: `1px solid ${D.cardBorder}`, borderRadius: D.cardRadius, boxShadow: D.cardShadow, backgroundColor: D.cardBg, display: "flex", flexDirection: "column", gap: "16px" },
  sectionTitle: { fontSize: "15px", fontWeight: 600, color: D.text, display: "flex", alignItems: "center", gap: "8px" },
  sectionIcon: { width: "20px", height: "20px", color: ROUTINE_COLOR },
  twoCol: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px", "@media (max-width: 768px)": { gridTemplateColumns: "1fr" } },
  threeCol: { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "12px", "@media (max-width: 768px)": { gridTemplateColumns: "1fr" } },
  detailItem: { display: "flex", flexDirection: "column", gap: "3px", padding: "12px 16px", backgroundColor: "#F8F9FB", borderRadius: "8px" },
  detailLabel: { fontSize: "10px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: D.textMuted },
  detailValue: { fontSize: "14px", fontWeight: 500, color: D.text },
  procCard: {
    display: "flex", gap: "14px", padding: "16px 18px", border: `1px solid #EEF0F4`, borderRadius: "10px",
    backgroundColor: "#FAFBFC", cursor: "pointer",
    transitionProperty: "border-color, box-shadow", transitionDuration: "150ms",
    ":hover": { borderColor: `${ROUTINE_COLOR}40` as never, boxShadow: `0 2px 8px ${ROUTINE_COLOR}10` as never },
  },
  procNum: { width: "34px", height: "34px", borderRadius: "10px", display: "grid", placeItems: "center", fontSize: "13px", fontWeight: 700, flexShrink: 0, background: `linear-gradient(135deg, ${ROUTINE_COLOR}15, ${ROUTINE_COLOR}05)`, color: ROUTINE_COLOR, border: `1px solid ${ROUTINE_COLOR}30` },
  procContent: { flex: 1, display: "flex", flexDirection: "column", gap: "4px", minWidth: 0 },
  procTitle: { fontSize: "14px", fontWeight: 600, color: D.text },
  timeline: { display: "flex", flexDirection: "column", gap: 0 },
  timelineItem: { display: "flex", gap: "14px", position: "relative", paddingBottom: "16px" },
  timelineDot: { width: "10px", height: "10px", borderRadius: "50%", border: `2px solid ${ROUTINE_COLOR}`, backgroundColor: D.cardBg, flexShrink: 0, marginTop: "5px", zIndex: 1 },
  timelineDotFilled: { width: "10px", height: "10px", borderRadius: "50%", backgroundColor: D.success, flexShrink: 0, marginTop: "5px", zIndex: 1 },
  timelineLine: { position: "absolute", left: "4px", top: "18px", bottom: 0, width: "2px", backgroundColor: "#E2E5EA" },
  timelineContent: { flex: 1, display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px" },
  timelineText: { fontSize: "13px", color: D.text, lineHeight: 1.4 },
  timelineDate: { fontSize: "12px", color: D.textMuted, whiteSpace: "nowrap", flexShrink: 0 },
  table: { width: "100%", borderCollapse: "collapse", fontSize: "13px" },
  th: { textAlign: "left", padding: "10px 14px", color: D.textMuted, fontWeight: 600, fontSize: "10px", textTransform: "uppercase", letterSpacing: "0.05em", backgroundColor: "#F8F9FB", borderBottom: `1px solid ${D.cardBorder}` },
  td: { padding: "12px 14px", borderBottom: "1px solid #F1F3F6", verticalAlign: "middle" },
  tableRow: { ":hover": { backgroundColor: "#FAFBFC" } },
  empty: { color: D.textMuted, fontSize: "13px", padding: "12px 0", fontStyle: "italic" },
});

function StatusChip({ status }: { status: string }) {
  const s = useStyles();
  const st = statusStyle(activityStatusType(status));
  return <span className={s.chip} style={{ backgroundColor: st.bg, color: st.color }}>{humanizeEnum(status)}</span>;
}

function DetailItem({ label, value }: { label: string; value: string | null | undefined }) {
  const s = useStyles();
  return (
    <div className={s.detailItem}>
      <Text className={s.detailLabel}>{label}</Text>
      <Text className={s.detailValue}>{value || "Not set"}</Text>
    </div>
  );
}

export function RoutineDetailPage({ id }: { id: string }) {
  const s = useStyles();
  const navigate = useNavigate();
  const { data, isLoading, isError } = useQuery({
    queryKey: ["routine", id],
    queryFn: () => apiFetch<RoutineData>(`/routines/${id}`),
  });

  if (isLoading) return <InlineLoader message="Loading routine…" />;
  if (isError || !data) return <Text>Could not load routine.</Text>;

  const r = data;

  return (
    <div className={s.page}>
      <Button appearance="subtle" size="small" icon={<ArrowLeft24Regular />} className={s.backBtn} onClick={() => navigate({ to: "/work/routines" as never })}>
        Back to Routines
      </Button>

      {/* Hero Card */}
      <div className={s.heroCard}>
        <div className={s.heroTop}>
          <div className={s.heroLeft}>
            <Text className={s.title}>{r.icon ? `${r.icon} ` : ""}{r.title}</Text>
            {r.description && <Text className={s.desc}>{r.description}</Text>}
            <div className={s.badges}>
              <StatusChip status={r.contentStatus ?? r.status ?? "UNKNOWN"} />
              {r.category && <Badge appearance="outline" size="small" style={{ borderColor: `${ROUTINE_COLOR}60`, color: ROUTINE_COLOR }}>{r.category}</Badge>}
              {r.frequency && <Badge appearance="tint" color="brand" size="small" icon={<CalendarLtr24Regular />}>{humanizeEnum(r.frequency)}</Badge>}
              {r.signatureRequired && <Badge appearance="tint" color="brand" size="small" icon={<Signature24Regular />}>Signature</Badge>}
            </div>
          </div>
          <div style={{ display: "flex", gap: "10px" }}>
            <div className={s.statBox}>
              <Text className={s.statNum}>{r.linkedProcedures?.length ?? 0}</Text>
              <Text className={s.statLabel}>Procedures</Text>
            </div>
            <div className={s.statBox}>
              <Text className={s.statNum}>{r.linkedTasks?.length ?? 0}</Text>
              <Text className={s.statLabel}>Tasks</Text>
            </div>
          </div>
        </div>

        <Divider />

        <div className={s.threeCol}>
          <DetailItem label="Category" value={r.category} />
          <DetailItem label="Frequency" value={r.frequency ? humanizeEnum(r.frequency) : null} />
          <DetailItem label="Content status" value={r.contentStatus ? humanizeEnum(r.contentStatus) : null} />
          <DetailItem label="Created" value={r.createdAt ? `${r.createdBy ?? "Unknown"} · ${relativeTime(r.createdAt)}` : null} />
          <DetailItem label="Last updated" value={r.updatedAt ? `${r.updatedBy ?? "Unknown"} · ${relativeTime(r.updatedAt)}` : null} />
          <DetailItem label="Published" value={r.publishedAt ? relativeTime(r.publishedAt) : null} />
          {r.customFrequencyDays && <DetailItem label="Custom frequency" value={`Every ${r.customFrequencyDays} days`} />}
          {r.recurrenceRule && <DetailItem label="Recurrence rule" value={r.recurrenceRule} />}
        </div>
      </div>

      {/* Linked Procedures */}
      <Card className={s.card}>
        <Text className={s.sectionTitle}><Document24Regular className={s.sectionIcon} /> Linked procedures ({r.linkedProcedures?.length ?? 0})</Text>
        {(r.linkedProcedures?.length ?? 0) > 0 ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {r.linkedProcedures!.map((p, i) => (
              <div key={p.id ?? i} className={s.procCard} onClick={() => p.id && navigate({ to: `/work/procedures/${p.id}` })}>
                <span className={s.procNum}>{p.sortOrder + 1}</span>
                <div className={s.procContent}>
                  <Text className={s.procTitle}>{p.title ?? "Untitled procedure"}</Text>
                  <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                    <StatusChip status={p.status ?? "UNKNOWN"} />
                    {p.category && <Badge appearance="outline" size="small">{p.category}</Badge>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : <Text className={s.empty}>No procedures linked to this routine.</Text>}
      </Card>

      <div className={s.twoCol}>
        {/* History */}
        <Card className={s.card}>
          <Text className={s.sectionTitle}><Clock24Regular className={s.sectionIcon} /> History</Text>
          <div className={s.timeline}>
            {[
              r.createdAt && { icon: "dot", text: <>Created by <strong>{r.createdBy ?? "Unknown"}</strong></>, date: r.createdAt },
              r.reviewedAt && { icon: "dot", text: <>Reviewed by <strong>{r.reviewedBy ?? "Unknown"}</strong>{r.rejectionReason ? <> - <span style={{ color: D.danger }}>Rejected: {r.rejectionReason}</span></> : ""}</>, date: r.reviewedAt },
              r.publishedAt && { icon: "filled", text: <>Published</>, date: r.publishedAt },
              r.archivedAt && { icon: "dot", text: <>Archived</>, date: r.archivedAt },
              r.updatedAt && r.updatedAt !== r.createdAt && { icon: "dot", text: <>Updated by <strong>{r.updatedBy ?? "Unknown"}</strong></>, date: r.updatedAt },
            ].filter(Boolean).map((e, i, arr) => {
              const entry = e as { icon: string; text: ReactNode; date: string };
              return (
              <div key={i} className={s.timelineItem}>
                <span className={entry.icon === "filled" ? s.timelineDotFilled : s.timelineDot} />
                {i < arr.length - 1 && <span className={s.timelineLine} />}
                <div className={s.timelineContent}>
                  <Text className={s.timelineText}>{entry.text}</Text>
                  <Tooltip content={formatMoment(entry.date)} relationship="description">
                    <Text className={s.timelineDate}>{relativeTime(entry.date)}</Text>
                  </Tooltip>
                </div>
              </div>
              );
            })}
          </div>
        </Card>

        {/* Details */}
        <Card className={s.card}>
          <Text className={s.sectionTitle}><ClipboardTaskListLtr24Regular className={s.sectionIcon} /> Details</Text>
          <DetailItem label="Status" value={r.status ? humanizeEnum(r.status) : null} />
          <DetailItem label="Signature required" value={r.signatureRequired ? "Yes" : "No"} />
          <DetailItem label="Asset ID" value={r.assignedAssetId} />
        </Card>
      </div>

      {/* Linked Tasks */}
      {(r.linkedTasks?.length ?? 0) > 0 && (
        <Card className={s.card}>
          <Text className={s.sectionTitle}><Open24Regular className={s.sectionIcon} /> Linked tasks ({r.linkedTasks!.length})</Text>
          <table className={s.table}>
            <thead>
              <tr><th className={s.th}>Task</th><th className={s.th}>Assigned to</th><th className={s.th}>Status</th><th className={s.th}>Created</th></tr>
            </thead>
            <tbody>
              {r.linkedTasks!.map((t) => (
                <tr key={t.id} className={s.tableRow}>
                  <td className={s.td}><Text size={200} weight="medium" style={{ maxWidth: 260, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", display: "block" }}>{t.title}</Text></td>
                  <td className={s.td}><Text size={200}>{t.assignedTo ?? "Unassigned"}</Text></td>
                  <td className={s.td}><StatusChip status={t.status} /></td>
                  <td className={s.td}><Text size={200} style={{ color: D.textSecondary }}>{relativeTime(t.createdAt ?? "")}</Text></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {/* Tags */}
      {(r.tags?.length ?? 0) > 0 && (
        <Card className={s.card}>
          <Text className={s.sectionTitle}><Tag24Regular className={s.sectionIcon} /> Tags</Text>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
            {r.tags!.map((tag) => <Badge key={tag} appearance="outline" size="medium" style={{ borderColor: `${ROUTINE_COLOR}40`, color: ROUTINE_COLOR }}>{tag}</Badge>)}
          </div>
        </Card>
      )}

      {/* Custom fields */}
      {r.customFields && Object.keys(r.customFields).length > 0 && (
        <Card className={s.card}>
          <Text className={s.sectionTitle}>Custom fields</Text>
          <div className={s.threeCol}>
            {Object.entries(r.customFields).map(([key, value]) => (
              <DetailItem key={key} label={key} value={String(value)} />
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
