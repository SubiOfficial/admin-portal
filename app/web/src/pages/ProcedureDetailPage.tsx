import {
  Avatar,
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
  Checkmark24Regular,
  Clock24Regular,
  ClipboardTaskListLtr24Regular,
  Edit24Regular,
  Eye24Regular,
  Open24Regular,
  PersonAvailable24Regular,
  Shield24Regular,
  Signature24Regular,
  Tag24Regular,
  Warning24Regular,
} from "@fluentui/react-icons";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { apiFetch } from "@/lib/api/client";
import { D, activityStatusType, statusStyle, moduleColor, relativeTime } from "@/lib/design";
import { formatMoment, humanizeEnum } from "@/lib/format";

import type { ReactNode } from "react";

interface ProcStep { id: string; order: number; type: string; title: string; description?: string; mediaUrl?: string; isSafetyStep?: boolean; warningText?: string; isCounted?: boolean; checklistItems?: string[]; aiGenerated?: boolean; sectionTitle?: string; sectionOrder?: number; requiresEvidence?: boolean; referenceImageUrls?: string[] }
interface ProcAssignment { id: string; assetId?: string; assignedBy?: string; assignedAt?: string }
interface LinkedTask { id: string; title: string; status: string; assignedTo?: string; createdAt?: string; completedAt?: string }
interface ExecRun { id: string; status: string; occurrence?: number; startedAt?: string; completedAt?: string; startedBy?: string; holder?: string; currentStepIndex?: number; signatureBase64?: string; signatureMethod?: string; hasBeforePhoto?: boolean; hasAfterPhoto?: boolean; reviewStatus?: string; reviewedBy?: string; reviewedAt?: string; rejectionReason?: string }
interface ProcedureData {
  id: string; title: string; description?: string; category?: string; status: string;
  tags?: string[]; version?: string; frequency?: string; templateMode?: string;
  arEnabled?: boolean; assignedAssetId?: string; imageUrl?: string[];
  signatureRequired?: boolean; beforeAfterRequired?: boolean; stepsNumbered?: boolean; aiAssisted?: boolean;
  createdBy?: string; createdAt?: string; updatedBy?: string; updatedAt?: string;
  publishedBy?: string; publishedAt?: string; reviewedBy?: string; reviewedAt?: string;
  submittedAt?: string; rejectionReason?: string; archivedAt?: string; duplicatedFromId?: string;
  customFields?: Record<string, unknown>;
  steps?: ProcStep[]; assignments?: ProcAssignment[]; linkedTasks?: LinkedTask[]; executionRuns?: ExecRun[];
  statusCode?: number;
  signedImages?: { links?: Record<string, string>; expiresAt?: string };
}

const PROC_COLOR = moduleColor("PROCEDURE");

const useStyles = makeStyles({
  page: { display: "flex", flexDirection: "column", gap: "20px" },
  backBtn: { alignSelf: "flex-start", color: D.textSecondary, fontWeight: 500, fontSize: "13px" },
  heroCard: {
    padding: "28px 28px 24px", border: `1px solid ${D.cardBorder}`, borderRadius: D.cardRadius,
    boxShadow: D.cardShadow, backgroundColor: D.cardBg, display: "flex", flexDirection: "column", gap: "16px",
    borderTop: `3px solid ${PROC_COLOR}`,
  },
  heroTop: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "16px", flexWrap: "wrap" },
  heroLeft: { flex: 1, minWidth: "280px", display: "flex", flexDirection: "column", gap: "8px" },
  heroRight: { display: "flex", flexDirection: "column", gap: "10px", minWidth: "200px", alignItems: "flex-end", "@media (max-width: 768px)": { alignItems: "flex-start" } },
  title: { fontSize: "24px", fontWeight: 700, color: D.text, lineHeight: 1.3, letterSpacing: "-0.01em" },
  desc: { fontSize: "14px", color: D.textSecondary, lineHeight: 1.6, maxWidth: "640px" },
  badges: { display: "flex", flexWrap: "wrap", gap: "6px", alignItems: "center" },
  chip: { display: "inline-flex", alignItems: "center", padding: "3px 10px", borderRadius: "6px", fontSize: "12px", fontWeight: 600, letterSpacing: "0.01em" },
  statBox: { display: "flex", flexDirection: "column", alignItems: "center", padding: "10px 16px", backgroundColor: "#F8F9FB", borderRadius: "8px", minWidth: "80px" },
  statNum: { fontSize: "20px", fontWeight: 700, color: D.text, fontVariantNumeric: "tabular-nums" },
  statLabel: { fontSize: "10px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: D.textMuted },
  card: { padding: "24px", border: `1px solid ${D.cardBorder}`, borderRadius: D.cardRadius, boxShadow: D.cardShadow, backgroundColor: D.cardBg, display: "flex", flexDirection: "column", gap: "16px" },
  cardHead: { display: "flex", justifyContent: "space-between", alignItems: "center" },
  sectionTitle: { fontSize: "15px", fontWeight: 600, color: D.text, display: "flex", alignItems: "center", gap: "8px" },
  sectionIcon: { width: "20px", height: "20px", color: PROC_COLOR },
  twoCol: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px", "@media (max-width: 768px)": { gridTemplateColumns: "1fr" } },
  threeCol: { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "12px", "@media (max-width: 768px)": { gridTemplateColumns: "1fr" } },
  detailItem: { display: "flex", flexDirection: "column", gap: "3px", padding: "12px 16px", backgroundColor: "#F8F9FB", borderRadius: "8px" },
  detailLabel: { fontSize: "10px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: D.textMuted },
  detailValue: { fontSize: "14px", fontWeight: 500, color: D.text },
  stepCard: {
    display: "flex", gap: "14px", padding: "16px 18px", border: `1px solid #EEF0F4`, borderRadius: "10px",
    backgroundColor: "#FAFBFC", transitionProperty: "border-color, box-shadow", transitionDuration: "150ms",
    ":hover": { borderColor: `${PROC_COLOR}40` as never, boxShadow: `0 2px 8px ${PROC_COLOR}10` as never },
  },
  stepNum: { width: "34px", height: "34px", borderRadius: "10px", display: "grid", placeItems: "center", fontSize: "13px", fontWeight: 700, flexShrink: 0 },
  stepContent: { flex: 1, display: "flex", flexDirection: "column", gap: "5px", minWidth: 0 },
  stepTitle: { fontSize: "14px", fontWeight: 600, color: D.text },
  stepDesc: { fontSize: "13px", color: D.textSecondary, lineHeight: 1.5 },
  stepBadges: { display: "flex", flexWrap: "wrap", gap: "6px", marginTop: "2px" },
  checklist: { margin: "6px 0 0", paddingLeft: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: "4px" },
  checkItem: { display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", color: D.textSecondary },
  checkIcon: { width: "14px", height: "14px", color: D.success, flexShrink: 0 },
  timeline: { display: "flex", flexDirection: "column", gap: 0 },
  timelineItem: { display: "flex", gap: "14px", position: "relative", paddingBottom: "16px" },
  timelineDot: { width: "10px", height: "10px", borderRadius: "50%", border: `2px solid ${PROC_COLOR}`, backgroundColor: D.cardBg, flexShrink: 0, marginTop: "5px", zIndex: 1 },
  timelineDotFilled: { width: "10px", height: "10px", borderRadius: "50%", backgroundColor: D.success, flexShrink: 0, marginTop: "5px", zIndex: 1 },
  timelineLine: { position: "absolute", left: "4px", top: "18px", bottom: 0, width: "2px", backgroundColor: "#E2E5EA" },
  timelineContent: { flex: 1, display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px" },
  timelineText: { fontSize: "13px", color: D.text, lineHeight: 1.4 },
  timelineDate: { fontSize: "12px", color: D.textMuted, whiteSpace: "nowrap", flexShrink: 0 },
  runCard: {
    display: "flex", gap: "16px", padding: "16px 18px", border: `1px solid ${D.cardBorder}`, borderRadius: "10px",
    backgroundColor: D.cardBg, transitionProperty: "box-shadow", transitionDuration: "150ms",
    ":hover": { boxShadow: D.cardShadow },
  },
  runNum: { width: "36px", height: "36px", borderRadius: "10px", display: "grid", placeItems: "center", fontSize: "14px", fontWeight: 700, flexShrink: 0 },
  runContent: { flex: 1, display: "flex", flexDirection: "column", gap: "6px", minWidth: 0 },
  runMeta: { display: "flex", gap: "16px", flexWrap: "wrap", fontSize: "12px", color: D.textSecondary },
  runBadges: { display: "flex", gap: "6px", flexWrap: "wrap", alignItems: "center" },
  sigBox: { marginTop: "6px", padding: "8px 12px", backgroundColor: "#F8F9FB", border: `1px solid #EEF0F4`, borderRadius: "8px", display: "inline-flex", flexDirection: "column", gap: "4px" },
  table: { width: "100%", borderCollapse: "collapse", fontSize: "13px" },
  th: { textAlign: "left", padding: "10px 14px", color: D.textMuted, fontWeight: 600, fontSize: "10px", textTransform: "uppercase", letterSpacing: "0.05em", backgroundColor: "#F8F9FB", borderBottom: `1px solid ${D.cardBorder}` },
  td: { padding: "12px 14px", borderBottom: "1px solid #F1F3F6", verticalAlign: "middle" },
  tableRow: { ":hover": { backgroundColor: "#FAFBFC" } },
  link: { color: D.info, fontSize: "13px", textDecoration: "none", fontWeight: 500 },
  empty: { color: D.textMuted, fontSize: "13px", padding: "12px 0", fontStyle: "italic" },
});

const STEP_COLORS: Record<string, { bg: string; color: string; label: string }> = {
  instruction: { bg: "#EFF6FF", color: "#1F5FBF", label: "Instruction" },
  pass_fail_na: { bg: "#ECFDF3", color: "#1E7A46", label: "Pass / Fail" },
  number_input: { bg: "#FFF8EB", color: "#B26A00", label: "Number input" },
  text_input: { bg: "#F3F4F6", color: "#5A6270", label: "Text input" },
  photo: { bg: "#FEF3F2", color: "#B42318", label: "Photo" },
  image_upload: { bg: "#FEF3F2", color: "#B42318", label: "Image upload" },
  checklist: { bg: "#F0FDFA", color: "#0D9488", label: "Checklist" },
};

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

export function ProcedureDetailPage({ id }: { id: string }) {
  const s = useStyles();
  const navigate = useNavigate();
  const { data, isLoading, isError } = useQuery({
    queryKey: ["procedure", id],
    queryFn: () => apiFetch<ProcedureData>(`/procedures/${id}`),
  });
  const imageUrls = data?.imageUrl?.filter(Boolean) ?? [];
  const { data: signedData } = useQuery({
    queryKey: ["sign-media", ...imageUrls],
    queryFn: () => apiFetch<{ urls: string[] }>("/web-api/media/sign-urls", { method: "POST", json: { urls: imageUrls } }),
    enabled: imageUrls.length > 0,
  });

  if (isLoading) return <InlineLoader message="Loading procedure…" />;
  if (isError || !data) return <Text>Could not load procedure.</Text>;

  const p = data;
  const signedImageMap = new Map<string, string>();
  if (signedData?.urls) imageUrls.forEach((u, i) => { if (signedData.urls[i]) signedImageMap.set(u, signedData.urls[i]); });
  const sections = new Map<string, ProcStep[]>();
  for (const step of p.steps ?? []) {
    const sec = step.sectionTitle || "Steps";
    if (!sections.has(sec)) sections.set(sec, []);
    sections.get(sec)!.push(step);
  }

  return (
    <div className={s.page}>
      <Button appearance="subtle" size="small" icon={<ArrowLeft24Regular />} className={s.backBtn} onClick={() => navigate({ to: "/work/procedures" as never })}>
        Back to Procedures
      </Button>

      {/* Hero Card */}
      <div className={s.heroCard}>
        {(p.imageUrl?.length ?? 0) > 0 && (() => {
          const raw = p.imageUrl![0];
          const src = signedImageMap.get(raw) ?? p.signedImages?.links?.[raw] ?? raw;
          return (
            <div style={{ margin: "-28px -28px 16px", borderRadius: "0 0 0 0", overflow: "hidden", maxHeight: "220px" }}>
              <img src={src} alt={p.title} style={{ width: "100%", height: "220px", objectFit: "cover", display: "block" }} />
            </div>
          );
        })()}
        <div className={s.heroTop}>
          <div className={s.heroLeft}>
            <Text className={s.title}>{p.title}</Text>
            {p.description && <Text className={s.desc}>{p.description}</Text>}
            <div className={s.badges}>
              <StatusChip status={p.status} />
              {p.category && <Badge appearance="outline" size="small" style={{ borderColor: `${PROC_COLOR}60`, color: PROC_COLOR }}>{p.category}</Badge>}
              {p.signatureRequired && <Badge appearance="tint" color="brand" size="small" icon={<Signature24Regular />}>Signature</Badge>}
              {p.beforeAfterRequired && <Badge appearance="tint" color="informative" size="small">Before/After</Badge>}
              {p.arEnabled && <Badge appearance="tint" color="severe" size="small">AR</Badge>}
              {p.aiAssisted && <Badge appearance="tint" color="subtle" size="small">AI assisted</Badge>}
            </div>
          </div>
          <div style={{ display: "flex", gap: "10px" }}>
            <div className={s.statBox}>
              <Text className={s.statNum}>{p.steps?.length ?? 0}</Text>
              <Text className={s.statLabel}>Steps</Text>
            </div>
            <div className={s.statBox}>
              <Text className={s.statNum}>{p.executionRuns?.length ?? 0}</Text>
              <Text className={s.statLabel}>Runs</Text>
            </div>
            <div className={s.statBox}>
              <Text className={s.statNum}>{p.linkedTasks?.length ?? 0}</Text>
              <Text className={s.statLabel}>Tasks</Text>
            </div>
          </div>
        </div>

        <Divider />

        <div className={s.threeCol}>
          <DetailItem label="Category" value={p.category} />
          <DetailItem label="Version" value={p.version} />
          <DetailItem label="Frequency" value={p.frequency} />
          <DetailItem label="Created" value={p.createdAt ? `${p.createdBy ?? "Unknown"} · ${relativeTime(p.createdAt)}` : null} />
          <DetailItem label="Last updated" value={p.updatedAt ? `${p.updatedBy ?? "Unknown"} · ${relativeTime(p.updatedAt)}` : null} />
          <DetailItem label="Published" value={p.publishedAt ? `${p.publishedBy ?? "Unknown"} · ${relativeTime(p.publishedAt)}` : null} />
        </div>
      </div>

      {/* Steps */}
      <Card className={s.card}>
        <Text className={s.sectionTitle}><ClipboardTaskListLtr24Regular className={s.sectionIcon} /> Steps ({p.steps?.length ?? 0})</Text>
        {[...sections.entries()].map(([section, steps]) => (
          <div key={section} style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {sections.size > 1 && (
              <Text weight="semibold" size={200} style={{ color: PROC_COLOR, textTransform: "uppercase", letterSpacing: "0.06em", paddingLeft: "4px", marginTop: "4px" }}>{section}</Text>
            )}
            {steps.map((step) => {
              const sc = STEP_COLORS[step.type] ?? STEP_COLORS.instruction;
              return (
                <div key={step.id} className={s.stepCard}>
                  <span className={s.stepNum} style={{ background: `linear-gradient(135deg, ${sc.bg}, ${sc.color}10)`, color: sc.color, border: `1px solid ${sc.color}30` }}>
                    {step.isCounted ? step.order : "·"}
                  </span>
                  <div className={s.stepContent}>
                    <Text className={s.stepTitle}>{step.title}</Text>
                    {step.description && <Text className={s.stepDesc}>{step.description}</Text>}
                    <div className={s.stepBadges}>
                      <Badge appearance="outline" size="small" style={{ borderColor: `${sc.color}50`, color: sc.color }}>{sc.label}</Badge>
                      {step.isSafetyStep && <Badge appearance="tint" color="danger" size="small" icon={<Shield24Regular />}>Safety</Badge>}
                      {step.requiresEvidence && <Badge appearance="tint" color="warning" size="small" icon={<Eye24Regular />}>Evidence</Badge>}
                      {step.warningText && (
                        <Tooltip content={step.warningText} relationship="description">
                          <Badge appearance="tint" color="warning" size="small" icon={<Warning24Regular />}>Warning</Badge>
                        </Tooltip>
                      )}
                    </div>
                    {(step.checklistItems?.length ?? 0) > 0 && (
                      <ul className={s.checklist}>
                        {step.checklistItems!.map((item, idx) => (
                          <li key={idx} className={s.checkItem}>
                            <Checkmark24Regular className={s.checkIcon} />
                            {item}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
        {(!p.steps || p.steps.length === 0) && <Text className={s.empty}>No steps defined yet.</Text>}
      </Card>

      <div className={s.twoCol}>
        {/* History */}
        <Card className={s.card}>
          <Text className={s.sectionTitle}><Clock24Regular className={s.sectionIcon} /> History</Text>
          <div className={s.timeline}>
            {[
              p.createdAt && { icon: "dot", text: <>Created by <strong>{p.createdBy ?? "Unknown"}</strong></>, date: p.createdAt },
              p.submittedAt && { icon: "dot", text: <>Submitted for approval</>, date: p.submittedAt },
              p.reviewedAt && { icon: "dot", text: <>Reviewed by <strong>{p.reviewedBy ?? "Unknown"}</strong>{p.rejectionReason ? <> - <span style={{ color: D.danger }}>Rejected: {p.rejectionReason}</span></> : ""}</>, date: p.reviewedAt },
              p.publishedAt && { icon: "filled", text: <>Published by <strong>{p.publishedBy ?? "Unknown"}</strong></>, date: p.publishedAt },
              p.updatedAt && p.updatedAt !== p.createdAt && { icon: "dot", text: <>Updated by <strong>{p.updatedBy ?? "Unknown"}</strong></>, date: p.updatedAt },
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

        {/* Assignments */}
        <Card className={s.card}>
          <Text className={s.sectionTitle}><PersonAvailable24Regular className={s.sectionIcon} /> Assignments</Text>
          {p.assignments?.length ? p.assignments.map((a) => (
            <div key={a.id} style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <Avatar name={a.assignedBy ?? "?"} size={32} color="colorful" />
              <div style={{ flex: 1 }}>
                <Text size={200} weight="medium">Assigned by {a.assignedBy ?? "Unknown"}</Text>
                <Text size={100} style={{ color: D.textMuted, display: "block" }}>{formatMoment(a.assignedAt ?? "")}</Text>
              </div>
            </div>
          )) : <Text className={s.empty}>No assignments.</Text>}
        </Card>
      </div>

      {/* Linked Tasks */}
      {(p.linkedTasks?.length ?? 0) > 0 && (
        <Card className={s.card}>
          <Text className={s.sectionTitle}><Open24Regular className={s.sectionIcon} /> Linked tasks ({p.linkedTasks!.length})</Text>
          <table className={s.table}>
            <thead>
              <tr><th className={s.th}>Task</th><th className={s.th}>Assigned to</th><th className={s.th}>Status</th><th className={s.th}>Created</th></tr>
            </thead>
            <tbody>
              {p.linkedTasks!.map((t) => (
                <tr key={t.id} className={s.tableRow}>
                  <td className={s.td}><Tooltip content={t.title} relationship="description"><Text size={200} weight="medium" style={{ maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", display: "block" }}>{t.title}</Text></Tooltip></td>
                  <td className={s.td}><Text size={200}>{t.assignedTo ?? "Unassigned"}</Text></td>
                  <td className={s.td}><StatusChip status={t.status} /></td>
                  <td className={s.td}><Text size={200} style={{ color: D.textSecondary }}>{relativeTime(t.createdAt ?? "")}</Text></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {/* Execution Runs */}
      {(p.executionRuns?.length ?? 0) > 0 && (
        <Card className={s.card}>
          <Text className={s.sectionTitle}><Edit24Regular className={s.sectionIcon} /> Execution history ({p.executionRuns!.length})</Text>
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {p.executionRuns!.map((r) => (
              <div key={r.id} className={s.runCard}>
                <span className={s.runNum} style={{
                  background: r.status === "COMPLETED" ? `linear-gradient(135deg, #ECFDF3, ${D.success}10)` : `linear-gradient(135deg, #EFF6FF, ${D.info}10)`,
                  color: r.status === "COMPLETED" ? D.success : D.info,
                  border: `1px solid ${r.status === "COMPLETED" ? `${D.success}30` : `${D.info}30`}`,
                }}>
                  {r.occurrence ?? "#"}
                </span>
                <div className={s.runContent}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <StatusChip status={r.status} />
                    {r.startedBy && <Text size={200}>by <strong>{r.startedBy}</strong></Text>}
                    {r.reviewStatus && r.reviewStatus !== "NOT_REQUIRED" && (
                      <Badge appearance="outline" size="small">{humanizeEnum(r.reviewStatus)}</Badge>
                    )}
                  </div>
                  <div className={s.runMeta}>
                    {r.startedAt && <span>Started {relativeTime(r.startedAt)}</span>}
                    {r.startedAt && r.completedAt && (
                      <span style={{ fontWeight: 600, color: D.text }}>
                        {Math.round((new Date(r.completedAt).getTime() - new Date(r.startedAt).getTime()) / 60000)} min
                      </span>
                    )}
                  </div>
                  <div className={s.runBadges}>
                    {r.signatureBase64 && <Badge appearance="tint" color="success" size="small" icon={<Signature24Regular />}>Signed</Badge>}
                    {r.hasBeforePhoto && <Badge appearance="tint" color="informative" size="small">Before</Badge>}
                    {r.hasAfterPhoto && <Badge appearance="tint" color="informative" size="small">After</Badge>}
                    {r.rejectionReason && <Badge appearance="tint" color="danger" size="small">Rejected</Badge>}
                  </div>
                  {r.signatureBase64 && (
                    <div className={s.sigBox}>
                      <Text size={100} style={{ color: D.textMuted }}>Operator signature</Text>
                      <img
                        src={r.signatureBase64.startsWith("data:") ? r.signatureBase64 : `data:image/png;base64,${r.signatureBase64}`}
                        alt="Signature"
                        style={{ maxWidth: "180px", maxHeight: "50px" }}
                      />
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Tags */}
      {(p.tags?.length ?? 0) > 0 && (
        <Card className={s.card}>
          <Text className={s.sectionTitle}><Tag24Regular className={s.sectionIcon} /> Tags</Text>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
            {p.tags!.map((tag) => <Badge key={tag} appearance="outline" size="medium" style={{ borderColor: `${PROC_COLOR}40`, color: PROC_COLOR }}>{tag}</Badge>)}
          </div>
        </Card>
      )}

      {/* Custom fields */}
      {p.customFields && Object.keys(p.customFields).length > 0 && (
        <Card className={s.card}>
          <Text className={s.sectionTitle}>Custom fields</Text>
          <div className={s.threeCol}>
            {Object.entries(p.customFields).map(([key, value]) => (
              <DetailItem key={key} label={key} value={String(value)} />
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
