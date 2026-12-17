import { Avatar, Badge, Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Divider, Field, Select, Text, Textarea, Tooltip, makeStyles } from "@fluentui/react-components";
import { ArrowLeft24Regular } from "@fluentui/react-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useCallback, useState } from "react";
import { apiFetch } from "@/lib/api/client";
import { useSession } from "@/lib/auth/session";
import { humanizeEnum } from "@/lib/format";
import type { QueryClient } from "@tanstack/react-query";

function invalidateAll(qc: QueryClient) {
  qc.invalidateQueries({ queryKey: ["work"] });
  qc.invalidateQueries({ queryKey: ["task-detail"] });
  qc.invalidateQueries({ queryKey: ["item-run"] });
  qc.invalidateQueries({ queryKey: ["dashboard"] });
  qc.invalidateQueries({ queryKey: ["approvals"] });
}

interface ProcStep { id: string; title: string; stepType: string; checklistItems: string[]; description: string | null; sortOrder: number }

interface RunStep { stepId: string; stepTitle: string | null; value: string | null; failReason: string | null; completed: boolean; recordedBy: string | null; recordedAt: string | null; result: string | null; checkedItems: number[]; checklistItems: string[]; criterionKind: string | null; criterionExpected: string | null; criterionMin: number | null; criterionMax: number | null; criterionUnit: string | null }
interface RunDetail { id: string; status: string; startedAt: string; completedAt: string | null; signatureBase64: string | null; signatureMethod: string | null; holderName: string | null; startedByName: string | null; totalSteps: number; completedSteps: number }
interface ItemRunData { run: RunDetail | null; steps: RunStep[] }
interface AssignableUser { id: string; name: string; role: string; email: string }
interface TaskItem { id: string; templateId?: string; templateType?: string; sortOrder: number; status: string; completedAt?: string; completedBy?: string; reviewStatus?: string; assignedTo?: string; procedureTitle?: string; procedureCategory?: string; inspectionOutcome?: string; failedStepCount?: number }
interface AssignmentTurn { userName: string; source: string; assignedBy?: string; startedAt?: string; endedAt?: string | null }
interface TaskEvent { type: string; fromStatus?: string; toStatus?: string; note?: string; actorName?: string; occurredAt?: string }
interface CoverEntry { coverName: string; startDate?: string; endDate?: string; cancelled?: boolean }
interface TaskDetail { id: string; title: string; description?: string; status: string; type?: string; dispatchKind?: string; assignedTo?: string; assignedToName?: string; linkedAssetId?: string; assetFullPath?: string; dueDate?: string; createdBy?: string; createdAt?: string; updatedAt?: string; completedAt?: string; submittedAt?: string; submissionIntent?: string; validationStatus?: string; validatorName?: string; validatedAt?: string; validationComment?: string; redoCount?: number; startDate?: string; endDate?: string; customFields?: Record<string, unknown>; items?: TaskItem[]; assignments?: AssignmentTurn[]; events?: TaskEvent[]; covers?: CoverEntry[]; statusCode?: number }

const T = {
  bg: "#F7F7F5", cardBg: "#FFFFFF", border: "#E6E5E1", divider: "#EFEEEA",
  text: "#1A1D23", textSec: "#3A3F4A", muted: "#6B6F78", faint: "#8A8E96",
  blue: "#1F4FC4", blueTint: "#EEF2FC", red: "#B42335", redTint: "#FCEDEE",
  green: "#2D7A3E", greenTint: "#EAF5EC", amber: "#8A4B08", amberTint: "#FDF3E4",
  greyTint: "#F4F3F0", font: "'IBM Plex Sans', -apple-system, sans-serif",
} as const;

const STATUS_STYLE: Record<string, { bg: string; color: string }> = {
  OPEN: { bg: T.greyTint, color: T.textSec }, IN_PROGRESS: { bg: T.blueTint, color: T.blue },
  SUBMITTED_FOR_REVIEW: { bg: T.amberTint, color: T.amber }, COMPLETE: { bg: T.greenTint, color: T.green },
  CANCELLED: { bg: T.greyTint, color: T.muted }, REDO_REQUIRED: { bg: T.redTint, color: T.red },
  PENDING: { bg: T.greyTint, color: T.muted }, APPROVED: { bg: T.greenTint, color: T.green },
  REJECTED: { bg: T.redTint, color: T.red },
};

const CANCEL_MIN_CHARS = 10;

const useStyles = makeStyles({
  page: { display: "flex", flexDirection: "column", gap: "20px", fontFamily: T.font },
  backBtn: { alignSelf: "flex-start", color: T.muted, fontWeight: 500, fontSize: "13px", fontFamily: T.font },
  heroCard: {
    padding: "24px 28px", border: `1px solid ${T.border}`, borderRadius: "14px", backgroundColor: T.cardBg,
    display: "flex", flexDirection: "column", gap: "16px", borderTop: `3px solid ${T.blue}`,
    boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
  },
  heroTop: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "16px", flexWrap: "wrap" },
  heroLeft: { flex: 1, minWidth: "280px", display: "flex", flexDirection: "column", gap: "8px" },
  title: { fontSize: "24px", fontWeight: 700, color: T.text, lineHeight: 1.3, letterSpacing: "-0.01em", fontFamily: T.font },
  desc: { fontSize: "14px", color: T.muted, lineHeight: 1.6, fontFamily: T.font },
  badges: { display: "flex", flexWrap: "wrap", gap: "6px", alignItems: "center" },
  chip: { display: "inline-flex", alignItems: "center", gap: "5px", padding: "4px 12px", borderRadius: "99px", fontSize: "12px", fontWeight: 500, fontFamily: T.font },
  stats: { display: "flex", gap: "10px" },
  statBox: { display: "flex", flexDirection: "column", alignItems: "center", padding: "10px 16px", backgroundColor: "#FFFFFF", borderRadius: "10px", border: `1px solid ${T.border}`, minWidth: "80px" },
  statNum: { fontSize: "20px", fontWeight: 700, color: T.text, fontVariantNumeric: "tabular-nums", fontFamily: T.font },
  statLabel: { fontSize: "10px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: T.muted, fontFamily: T.font },
  grid3: { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "12px", "@media (max-width: 768px)": { gridTemplateColumns: "1fr" } },
  grid2: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px", "@media (max-width: 768px)": { gridTemplateColumns: "1fr" } },
  detailItem: { display: "flex", flexDirection: "column", gap: "4px", padding: "14px 16px", backgroundColor: "#FFFFFF", borderRadius: "10px", border: `1px solid ${T.border}`, transition: "box-shadow 150ms", ":hover": { boxShadow: "0 1px 4px rgba(0,0,0,0.06)" } as Record<string, string> },
  detailLabel: { fontSize: "10px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: T.muted, fontFamily: T.font },
  detailValue: { fontSize: "14px", fontWeight: 500, color: T.text, fontFamily: T.font },
  card: { padding: "20px 24px", border: `1px solid ${T.border}`, borderRadius: "14px", backgroundColor: T.cardBg, display: "flex", flexDirection: "column", gap: "14px", boxShadow: "0 1px 3px rgba(0,0,0,0.04)" },
  cardTitle: { fontSize: "15px", fontWeight: 600, color: T.text, display: "flex", alignItems: "center", gap: "8px", fontFamily: T.font },
  itemCard: {
    display: "flex", gap: "14px", padding: "14px 16px", border: `1px solid ${T.border}`, borderRadius: "10px",
    backgroundColor: "#FFFFFF", cursor: "pointer",
    transitionProperty: "border-color, box-shadow", transitionDuration: "150ms",
    ":hover": { borderColor: `${T.blue}60`, boxShadow: "0 2px 8px rgba(31,79,196,0.08)" } as never,
  },
  itemNum: { width: "34px", height: "34px", borderRadius: "10px", display: "grid", placeItems: "center", fontSize: "13px", fontWeight: 700, flexShrink: 0, fontFamily: T.font },
  itemContent: { flex: 1, display: "flex", flexDirection: "column", gap: "4px" },
  itemTitle: { fontSize: "14px", fontWeight: 500, color: T.text, fontFamily: T.font },
  timeline: { display: "flex", flexDirection: "column", gap: 0 },
  timelineItem: { display: "flex", gap: "14px", position: "relative", paddingBottom: "14px" },
  timelineDot: { width: "10px", height: "10px", borderRadius: "50%", border: `2px solid ${T.blue}`, backgroundColor: T.cardBg, flexShrink: 0, marginTop: "5px", zIndex: 1 },
  timelineDotFilled: { width: "10px", height: "10px", borderRadius: "50%", backgroundColor: T.green, flexShrink: 0, marginTop: "5px", zIndex: 1 },
  timelineDotRed: { width: "10px", height: "10px", borderRadius: "50%", backgroundColor: T.red, flexShrink: 0, marginTop: "5px", zIndex: 1 },
  timelineDotAmber: { width: "10px", height: "10px", borderRadius: "50%", backgroundColor: T.amber, flexShrink: 0, marginTop: "5px", zIndex: 1 },
  timelineLine: { position: "absolute", left: "4px", top: "18px", bottom: 0, width: "2px", backgroundColor: T.divider },
  timelineContent: { flex: 1, display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px" },
  timelineText: { fontSize: "13px", color: T.text, lineHeight: 1.4, fontFamily: T.font },
  timelineDate: { fontSize: "12px", color: T.faint, whiteSpace: "nowrap", flexShrink: 0, fontFamily: T.font },
  assigneeRow: { display: "flex", alignItems: "center", gap: "12px", padding: "10px 14px", backgroundColor: "#FFFFFF", borderRadius: "10px", border: `1px solid ${T.border}` },
  avatar: { width: "32px", height: "32px", borderRadius: "50%", display: "grid", placeItems: "center", fontSize: "11px", fontWeight: 600, flexShrink: 0, fontFamily: T.font },
  empty: { color: T.faint, fontSize: "13px", fontStyle: "italic", fontFamily: T.font },
  tabBar: { display: "flex", gap: 0, borderBottom: `1px solid ${T.divider}` },
  tabBtn: {
    padding: "12px 20px", fontSize: "14px", fontWeight: 500, color: T.muted, cursor: "pointer",
    border: "none", backgroundColor: "transparent", borderBottom: "2px solid transparent", fontFamily: T.font,
    ":hover": { color: T.text } as Record<string, string>,
  },
  tabActive: { color: T.text, fontWeight: 600, borderBottomColor: T.blue },
  actionRow: { display: "flex", gap: "12px", paddingTop: "4px" },
});

function relTime(iso: string | undefined | null): string {
  if (!iso) return "";
  const diff = Date.now() - new Date(iso).getTime();
  const d = Math.floor(diff / 86400000);
  if (d < 1) return "Today";
  if (d === 1) return "Yesterday";
  if (d < 7) return `${d} days ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "Not set";
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function fmtTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

function dueInfo(due: string | null | undefined, status: string): { text: string; color: string } {
  if (!due) return { text: "No scheduled date", color: T.muted };
  if (status === "COMPLETE") return { text: `${fmtDate(due)} - Done`, color: T.green };
  if (status === "CANCELLED") return { text: fmtDate(due), color: T.muted };
  const diff = Math.floor((new Date(due).getTime() - Date.now()) / 86400000);
  if (diff < 0) return { text: `${fmtDate(due)} - Late`, color: T.red };
  if (diff === 0) return { text: `${fmtDate(due)} - Today`, color: T.amber };
  if (diff === 1) return { text: `${fmtDate(due)} - Tomorrow`, color: T.muted };
  return { text: `${fmtDate(due)} - In ${diff} days`, color: T.muted };
}

function StatusChip({ status }: { status: string }) {
  const s = useStyles();
  const st = STATUS_STYLE[status] ?? STATUS_STYLE.OPEN;
  return <span className={s.chip} style={{ backgroundColor: st.bg, color: st.color }}>{humanizeEnum(status)}</span>;
}

const DETAIL_ICONS: Record<string, { path: string; color: string; bg: string }> = {
  "Assigned to": { path: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z", color: "#1F4FC4", bg: "#EEF2FC" },
  "Asset": { path: "M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z", color: "#0E7C77", bg: "#E9F5F4" },
  "Scheduled date": { path: "M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6zM16 2v4M8 2v4M3 10h18", color: "#8A4B08", bg: "#FDF3E4" },
  "Activity type": { path: "M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M8 2h8v4H8V2zM9 14l2 2 4-4", color: "#6941C6", bg: "#F2EEFB" },
  "Created by": { path: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM16 21v-2a4 4 0 0 0-4-4 4 4 0 0 0-4 4v2", color: "#2D7A3E", bg: "#EAF5EC" },
  "Created on": { path: "M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6zM3 10h18", color: "#2D7A3E", bg: "#EAF5EC" },
  "Last updated": { path: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM12 6v6l4 2", color: "#6B6F78", bg: "#F4F3F0" },
  "Completed": { path: "M22 11.08V12a10 10 0 1 1-5.93-9.14M22 4L12 14.01l-3-3", color: "#2D7A3E", bg: "#EAF5EC" },
  "Review": { path: "M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11", color: "#1F4FC4", bg: "#EEF2FC" },
  "Review comment": { path: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z", color: "#8A4B08", bg: "#FDF3E4" },
};

function DetailItem({ label, value, color }: { label: string; value: string | null | undefined; color?: string }) {
  const s = useStyles();
  const icon = DETAIL_ICONS[label];
  return (
    <div className={s.detailItem}>
      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
        {icon && (
          <div style={{ width: "26px", height: "26px", borderRadius: "7px", backgroundColor: icon.bg, display: "grid", placeItems: "center", flexShrink: 0 }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={icon.color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={icon.path}/></svg>
          </div>
        )}
        <Text className={s.detailLabel}>{label}</Text>
      </div>
      <Text className={s.detailValue} style={{ ...(color ? { color } : {}), ...(icon ? { paddingLeft: "34px" } : {}) }}>{value || "Not set"}</Text>
    </div>
  );
}

function ReassignDialog({ task, open, onClose, onReassigned }: { task: TaskDetail; open: boolean; onClose: () => void; onReassigned?: () => void }) {
  const qc = useQueryClient();
  const [assignTo, setAssignTo] = useState("");
  const [searchQ, setSearchQ] = useState("");
  const [error, setError] = useState<string | null>(null);

  const users = useQuery({
    queryKey: ["assignable-users"],
    queryFn: () => apiFetch<AssignableUser[]>("/activities/assignable-users"),
    enabled: open,
  });

  const mut = useMutation({
    mutationFn: (body: Record<string, unknown>) => {
      if (task.status === "SUBMITTED_FOR_REVIEW") {
        return apiFetch(`/activities/${task.id}/verdict`, { method: "POST", json: { action: "REASSIGN", assignedTo: body.assignedTo } });
      }
      return apiFetch(`/activities/${task.id}`, { method: "PATCH", json: body });
    },
    onSuccess: () => { invalidateAll(qc); onClose(); setAssignTo(""); setSearchQ(""); onReassigned?.(); },
    onError: (e: Error) => setError(e?.message ?? "Reassignment failed."),
  });

  const filtered = (users.data ?? []).filter((u) => u.id !== task.assignedTo && (!searchQ || u.name.toLowerCase().includes(searchQ.toLowerCase()) || u.email.toLowerCase().includes(searchQ.toLowerCase())));

  return (
    <Dialog open={open} onOpenChange={(_, d) => { if (!d.open) { onClose(); setAssignTo(""); setSearchQ(""); setError(null); } }}>
      <DialogSurface>
        <DialogBody>
          <DialogTitle>Reassign Operator</DialogTitle>
          <DialogContent style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            {error && <Text style={{ color: T.red, fontSize: "13px" }}>{error}</Text>}
            <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "10px 14px", backgroundColor: T.greyTint, borderRadius: "8px" }}>
              <Avatar name={task.assignedToName ?? "?"} size={32} color="colorful" />
              <div>
                <Text style={{ fontSize: "13px", fontWeight: 600, display: "block" }}>Currently assigned to</Text>
                <Text style={{ fontSize: "13px", color: T.muted }}>{task.assignedToName ?? "Unassigned"}</Text>
              </div>
            </div>
            <Field label="Reassign to" required>
              <Select value={assignTo} onChange={(_, d) => setAssignTo(d.value)}>
                <option value="">Select a person...</option>
                {filtered.map((u) => <option key={u.id} value={u.id}>{u.name} ({u.role})</option>)}
              </Select>
            </Field>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => { onClose(); setAssignTo(""); setError(null); }}>Cancel</Button>
            <Button appearance="primary" style={{ backgroundColor: T.blue }} disabled={!assignTo || mut.isPending}
              onClick={() => mut.mutate({ assignedTo: assignTo })}>
              {mut.isPending ? "Reassigning..." : "Reassign"}
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
}

function CancelDialog({ task, open, onClose, onCancelled }: { task: TaskDetail; open: boolean; onClose: () => void; onCancelled?: () => void }) {
  const qc = useQueryClient();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const mut = useMutation({
    mutationFn: () => apiFetch(`/activities/${task.id}/status`, { method: "POST", json: { status: "CANCELLED", validationComment: reason } }),
    onSuccess: () => { invalidateAll(qc); onClose(); setReason(""); onCancelled?.(); },
    onError: (e: Error) => setError(e?.message ?? "Cancellation failed."),
  });

  const charCount = reason.trim().length;
  const canSubmit = charCount >= CANCEL_MIN_CHARS;

  return (
    <Dialog open={open} onOpenChange={(_, d) => { if (!d.open) { onClose(); setReason(""); setError(null); } }}>
      <DialogSurface>
        <DialogBody>
          <DialogTitle>Cancel Activity</DialogTitle>
          <DialogContent style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            {error && <Text style={{ color: T.red, fontSize: "13px" }}>{error}</Text>}
            <div style={{ padding: "12px 14px", backgroundColor: T.greyTint, borderRadius: "8px" }}>
              <Text style={{ fontSize: "14px", fontWeight: 600, display: "block" }}>{task.title}</Text>
              {task.assetFullPath && <Text style={{ fontSize: "13px", color: T.muted }}>{task.assetFullPath}</Text>}
            </div>
            <Text style={{ fontSize: "13px", color: T.muted }}>Say why this work is being called off. Cancelling cannot be undone.</Text>
            <Field label="Reason for cancellation" required>
              <Textarea value={reason} onChange={(_, d) => setReason(d.value)} placeholder="Why this work is no longer needed" rows={3} style={{ resize: "none" }} />
            </Field>
            <Text style={{ fontSize: "12px", color: charCount >= CANCEL_MIN_CHARS ? T.green : T.muted }}>
              {charCount} of {CANCEL_MIN_CHARS} characters minimum
            </Text>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => { onClose(); setReason(""); setError(null); }}>Cancel</Button>
            <Button appearance="primary" style={{ backgroundColor: T.red, opacity: canSubmit ? 1 : 0.5 }} disabled={!canSubmit || mut.isPending}
              onClick={() => mut.mutate()}>
              {mut.isPending ? "Canceling..." : "Cancel Activity"}
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
}

const SENDBACK_MIN_CHARS = 10;

function SendBackDialog({ task, open, onClose }: { task: TaskDetail; open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const mut = useMutation({
    mutationFn: () => apiFetch(`/activities/${task.id}/verdict`, { method: "POST", json: { action: "REJECT", reason } }),
    onSuccess: () => { invalidateAll(qc); onClose(); setReason(""); },
    onError: (e: Error) => setError(e?.message ?? "Send back failed."),
  });

  const charCount = reason.trim().length;
  const canSubmit = charCount >= SENDBACK_MIN_CHARS;

  return (
    <Dialog open={open} onOpenChange={(_, d) => { if (!d.open) { onClose(); setReason(""); setError(null); } }}>
      <DialogSurface>
        <DialogBody>
          <DialogTitle>Send Back for Redo</DialogTitle>
          <DialogContent style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            {error && <Text style={{ color: T.red, fontSize: "13px" }}>{error}</Text>}
            <div style={{ padding: "12px 14px", backgroundColor: T.greyTint, borderRadius: "8px" }}>
              <Text style={{ fontSize: "14px", fontWeight: 600, display: "block" }}>{task.title}</Text>
              {task.assignedToName && <Text style={{ fontSize: "13px", color: T.muted }}>Assigned to {task.assignedToName}</Text>}
              {(task.redoCount ?? 0) > 0 && <Text style={{ fontSize: "12px", color: T.red, display: "block", marginTop: "4px" }}>Previously sent back {task.redoCount} time{task.redoCount === 1 ? "" : "s"}</Text>}
            </div>
            <Text style={{ fontSize: "13px", color: T.muted }}>Explain what needs to be corrected. The operator will see this reason and redo the work.</Text>
            <Field label="Reason for sending back" required>
              <Textarea value={reason} onChange={(_, d) => setReason(d.value)} placeholder="Describe what needs to be fixed or redone" rows={3} style={{ resize: "none" }} />
            </Field>
            <Text style={{ fontSize: "12px", color: charCount >= SENDBACK_MIN_CHARS ? T.green : T.muted }}>
              {charCount} of {SENDBACK_MIN_CHARS} characters minimum
            </Text>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => { onClose(); setReason(""); setError(null); }}>Cancel</Button>
            <Button appearance="primary" style={{ backgroundColor: T.amber, opacity: canSubmit ? 1 : 0.5 }} disabled={!canSubmit || mut.isPending}
              onClick={() => mut.mutate()}>
              {mut.isPending ? "Sending back..." : "Send Back"}
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
}

function TaskActions({ task, onRefresh }: { task: TaskDetail; onRefresh: () => void }) {
  const session = useSession();
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [showSendBack, setShowSendBack] = useState(false);

  const navigate = useNavigate();
  const [toast, setToast] = useState<string | null>(null);

  const statusMut = useMutation({
    mutationFn: (body: Record<string, unknown>) => apiFetch(`/activities/${task.id}/status`, { method: "POST", json: body }),
    onSuccess: () => { invalidateAll(qc); setToast("Status updated"); onRefresh(); },
    onError: (e: Error) => setError(e?.message ?? "Action failed."),
  });

  const verdictMut = useMutation({
    mutationFn: (body: Record<string, unknown>) => apiFetch(`/activities/${task.id}/verdict`, { method: "POST", json: body }),
    onSuccess: (_, vars) => {
      invalidateAll(qc);
      const action = vars.action as string;
      if (action === "APPROVE") { setToast("Activity approved"); setTimeout(() => navigate({ to: "/work/activities" as never }), 2000); }
      else if (action === "REJECT") { setToast("Sent back for redo"); onRefresh(); }
      else if (action === "REASSIGN") { setToast("Activity reassigned"); onRefresh(); }
      else { onRefresh(); }
    },
    onError: (e: Error) => setError(e?.message ?? "Action failed."),
  });

  const isHolder = task.assignedTo === session.user.id;
  const isDispatch = (["ORG_ADMIN", "MANAGER", "SUPERVISOR"] as const).some((r) => session.roles.includes(r as never));
  const st = task.status;

  return (
    <>
    {toast && (
      <div style={{
        position: "fixed", top: "24px", left: "50%", transform: "translateX(-50%)", zIndex: 2000,
        display: "flex", alignItems: "center", gap: "10px", padding: "12px 20px",
        backgroundColor: "#fff", borderRadius: "12px", border: "1px solid #E0E0E0",
        boxShadow: "0 8px 32px rgba(0,0,0,0.12)", fontSize: "14px", fontWeight: 500,
        color: T.text, fontFamily: T.font, animation: "toast-in 300ms ease-out",
      }}>
        <div style={{ width: "24px", height: "24px", borderRadius: "50%", backgroundColor: toast.includes("redo") || toast.includes("Cancel") ? T.amberTint : T.greenTint, display: "grid", placeItems: "center" }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={toast.includes("redo") || toast.includes("Cancel") ? T.amber : T.green} strokeWidth="2.5" strokeLinecap="round"><path d="M20 6L9 17l-5-5"/></svg>
        </div>
        {toast}
        <style>{`@keyframes toast-in { from { opacity: 0; transform: translateX(-50%) translateY(-12px); } to { opacity: 1; transform: translateX(-50%) translateY(0); } }`}</style>
      </div>
    )}
    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
      {error && <Text style={{ color: T.red, fontSize: "13px" }}>{error}</Text>}
      {st === "OPEN" && isHolder && (
        <div style={{ display: "flex", gap: "12px" }}>
          <Button appearance="primary" style={{ backgroundColor: T.blue, flex: 1, height: "42px", fontWeight: 600 }} onClick={() => statusMut.mutate({ status: "IN_PROGRESS" })} disabled={statusMut.isPending}>Start Task</Button>
        </div>
      )}
      {st === "REDO_REQUIRED" && isHolder && (
        <div style={{ display: "flex", gap: "12px" }}>
          <Button appearance="primary" style={{ backgroundColor: T.blue, flex: 1, height: "42px", fontWeight: 600 }} onClick={() => statusMut.mutate({ status: "IN_PROGRESS" })} disabled={statusMut.isPending}>Restart Activity</Button>
        </div>
      )}
      {st === "IN_PROGRESS" && isHolder && (
        <div style={{ display: "flex", gap: "12px" }}>
          <Button appearance="primary" style={{ backgroundColor: T.green, flex: 1, height: "42px", fontWeight: 600 }} onClick={() => statusMut.mutate({ status: "SUBMITTED_FOR_REVIEW", submissionIntent: "APPROVAL" })} disabled={statusMut.isPending}>Submit for Review</Button>
        </div>
      )}
      {st === "SUBMITTED_FOR_REVIEW" && isDispatch && !isHolder && (
        <div style={{ display: "flex", gap: "12px" }}>
          <Button appearance="primary" style={{ backgroundColor: T.green, flex: 1, height: "42px", fontWeight: 600 }} onClick={() => verdictMut.mutate({ action: "APPROVE", submittedAt: task.submittedAt })} disabled={verdictMut.isPending}>
            {verdictMut.isPending ? "Approving..." : "Approve"}
          </Button>
          <Button appearance="primary" style={{ backgroundColor: T.amber, flex: 1, height: "42px", fontWeight: 600 }} onClick={() => setShowSendBack(true)} disabled={verdictMut.isPending}>Send Back</Button>
        </div>
      )}
      {st === "REDO_REQUIRED" && (task.redoCount ?? 0) > 0 && (
        <div style={{ display: "flex", alignItems: "center", gap: "6px", padding: "6px 14px", backgroundColor: T.redTint, borderRadius: "8px", fontSize: "13px", color: T.red, fontWeight: 500 }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={T.red} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 4v6h6M23 20v-6h-6"/><path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15"/></svg>
          Sent back {task.redoCount} time{task.redoCount === 1 ? "" : "s"}
        </div>
      )}
    </div>

    <SendBackDialog task={task} open={showSendBack} onClose={() => setShowSendBack(false)} />
    </>
  );
}

function buildTrackingEntries(task: TaskDetail): Array<{ icon: string; text: string; actor: string; time: string }> {
  const entries: Array<{ icon: string; text: string; actor: string; time: string; ts: number }> = [];

  if (task.createdAt) {
    entries.push({ icon: "create", text: "Activity created", actor: task.createdBy ?? "", time: task.createdAt, ts: new Date(task.createdAt).getTime() });
  }

  for (const a of task.assignments ?? []) {
    entries.push({
      icon: a.source === "REASSIGNED" ? "reassign" : "assign",
      text: a.source === "REASSIGNED" ? `Reassigned to ${a.userName}` : `Assigned to ${a.userName}`,
      actor: a.assignedBy ?? "",
      time: a.startedAt ?? "",
      ts: a.startedAt ? new Date(a.startedAt).getTime() : 0,
    });
  }

  for (const e of task.events ?? []) {
    if (e.type === "STATUS_CHANGED") {
      const from = humanizeEnum(e.fromStatus ?? "");
      const to = humanizeEnum(e.toStatus ?? "");
      let text = `Status changed: ${from} to ${to}`;
      if (e.toStatus === "IN_PROGRESS" && e.fromStatus === "REDO_REQUIRED") text = "Restarted";
      else if (e.toStatus === "IN_PROGRESS") text = "Started";
      if (e.toStatus === "COMPLETE") text = "Approved";
      if (e.toStatus === "CANCELLED") text = `Canceled${e.note ? `: ${e.note}` : ""}`;
      if (e.toStatus === "SUBMITTED_FOR_REVIEW") text = "Submitted for review";
      if (e.toStatus === "REDO_REQUIRED") text = `Redo Requested${e.note ? `: ${e.note}` : ""}`;
      entries.push({ icon: e.toStatus ?? "default", text, actor: e.actorName ?? "", time: e.occurredAt ?? "", ts: e.occurredAt ? new Date(e.occurredAt).getTime() : 0 });
    } else if (e.type === "REASSIGNED") {
      entries.push({ icon: "reassign", text: `Reassigned${e.note ? ` to ${e.note}` : ""}`, actor: e.actorName ?? "", time: e.occurredAt ?? "", ts: e.occurredAt ? new Date(e.occurredAt).getTime() : 0 });
    }
  }

  entries.sort((a, b) => a.ts - b.ts);
  return entries.map(({ icon, text, actor, time }) => ({ icon, text, actor, time }));
}

function StepValueDisplay({ step }: { step: RunStep }) {
  const val = step.value;
  if (!val && step.checkedItems.length > 0 && step.checklistItems.length > 0) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
        {step.checklistItems.map((item, i) => {
          const checked = step.checkedItems.includes(i);
          return (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "13px" }}>
              {checked
                ? <svg width="14" height="14" viewBox="0 0 24 24" fill={T.green} stroke="white" strokeWidth="3"><rect width="24" height="24" rx="4"/><path d="M20 6L9 17l-5-5"/></svg>
                : <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={T.muted} strokeWidth="1.5"><rect x="1" y="1" width="22" height="22" rx="4"/></svg>}
              <span style={{ color: checked ? T.text : T.muted }}>{item}</span>
            </div>
          );
        })}
      </div>
    );
  }
  if (val === "PASS") return <span style={{ color: T.green, fontWeight: 600, fontSize: "13px" }}>PASS</span>;
  if (val === "FAIL") return <span style={{ color: T.red, fontWeight: 600, fontSize: "13px" }}>FAIL{step.failReason ? `: ${step.failReason}` : ""}</span>;
  if (val === "NA" || val === "NOT_APPLICABLE") return <span style={{ color: T.muted, fontWeight: 500, fontSize: "13px" }}>N/A</span>;
  if (val === "true") return <span style={{ color: T.green, fontWeight: 600, fontSize: "13px" }}>Yes</span>;
  if (val === "false") return <span style={{ color: T.red, fontWeight: 600, fontSize: "13px" }}>No</span>;
  if (val) return <span style={{ color: T.blue, fontWeight: 500, fontSize: "13px" }}>{val}{step.criterionUnit ? ` ${step.criterionUnit}` : ""}</span>;
  return <span style={{ color: T.muted, fontSize: "13px" }}>-</span>;
}

function ProcedureExecutionDialog({ open, onClose, item, activityId, assetId }: { open: boolean; onClose: () => void; item: TaskItem; activityId: string; assetId: string | null }) {
  const qc = useQueryClient();
  const [runId, setRunId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, { value: string | null; failReason: string; checkedItems: number[]; saved: boolean }>>({});
  const [signatureName, setSignatureName] = useState("");
  const [showSignature, setShowSignature] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stepsQuery = useQuery({
    queryKey: ["proc-steps", item.templateId],
    queryFn: () => apiFetch<ProcStep[]>(`/activities/procedures/${item.templateId}/steps`),
    enabled: open && !!item.templateId,
  });
  const steps = stepsQuery.data ?? [];

  const startRunMut = useMutation({
    mutationFn: () => apiFetch<{ id: string }>(`/activities/${activityId}/items/${item.id}/start-run`, { method: "POST", json: { assetId } }),
    onSuccess: (data) => setRunId(data.id),
    onError: (e: Error) => setError(e.message),
  });

  const completeMut = useMutation({
    mutationFn: (body: Record<string, unknown>) => apiFetch(`/activities/runs/${runId}/complete`, { method: "POST", json: body }),
    onSuccess: () => {
      invalidateAll(qc);
      onClose();
      setRunId(null); setAnswers({}); setSignatureName(""); setShowSignature(false);
    },
    onError: (e: Error) => setError(e.message),
  });

  const saveAnswer = useCallback(async (stepId: string, value: string | null, failReason: string, checkedItems: number[]) => {
    if (!runId) return;
    const mutationId = crypto.randomUUID();
    setAnswers((prev) => ({ ...prev, [stepId]: { value, failReason, checkedItems, saved: false } }));
    try {
      await apiFetch(`/activities/runs/${runId}/steps/${stepId}`, { method: "PUT", json: { value, failReason: failReason || undefined, checkedItems, completed: true, mutationId } });
      setAnswers((prev) => ({ ...prev, [stepId]: { value, failReason, checkedItems, saved: true } }));
    } catch (e: unknown) { setError((e as Error).message); }
  }, [runId]);

  const answeredCount = Object.values(answers).filter((a) => a.saved).length;
  const allAnswered = steps.length > 0 && answeredCount === steps.length;

  const handleComplete = () => {
    if (!signatureName.trim()) return;
    const canvas = document.createElement("canvas");
    canvas.width = 400; canvas.height = 100;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, 400, 100);
    ctx.font = "italic 36px 'Brush Script MT', 'Dancing Script', cursive";
    ctx.fillStyle = "#1A1D23"; ctx.fillText(signatureName, 20, 65);
    const base64 = canvas.toDataURL("image/png").split(",")[1];
    completeMut.mutate({ signatureBase64: base64, signatureMethod: "TYPED" });
  };

  if (!open) return null;

  return (
    <Dialog open={open} onOpenChange={(_, d) => { if (!d.open) onClose(); }}>
      <DialogSurface style={{ maxWidth: "680px", maxHeight: "90vh" }}>
        <DialogBody>
          <DialogTitle>Execute: {item.procedureTitle ?? "Procedure"}</DialogTitle>
          <DialogContent style={{ display: "flex", flexDirection: "column", gap: "14px", maxHeight: "65vh", overflowY: "auto" }}>
            {error && <div style={{ padding: "8px 12px", backgroundColor: T.redTint, borderRadius: "6px", fontSize: "13px", color: T.red }}>{error}</div>}

            {!runId && (
              <div style={{ textAlign: "center", padding: "20px" }}>
                <Text style={{ fontSize: "14px", color: T.muted, display: "block", marginBottom: "12px" }}>Start a run to begin answering the steps.</Text>
                <Button appearance="primary" style={{ backgroundColor: T.blue }} onClick={() => startRunMut.mutate()} disabled={startRunMut.isPending}>
                  {startRunMut.isPending ? "Starting..." : "Start Run"}
                </Button>
              </div>
            )}

            {runId && (
              <>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0" }}>
                  <Text style={{ fontSize: "13px", color: T.muted }}>{answeredCount} of {steps.length} steps completed</Text>
                  <div style={{ flex: 1, maxWidth: "200px", height: "6px", backgroundColor: T.greyTint, borderRadius: "3px", marginLeft: "12px" }}>
                    <div style={{ width: `${steps.length > 0 ? (answeredCount / steps.length) * 100 : 0}%`, height: "100%", backgroundColor: T.green, borderRadius: "3px", transition: "width 300ms" }} />
                  </div>
                </div>

                {steps.map((step, i) => {
                  const ans = answers[step.id];
                  const isSaved = ans?.saved;
                  return (
                    <div key={step.id} style={{ border: `1px solid ${isSaved ? T.green + "40" : T.border}`, borderRadius: "10px", padding: "14px", backgroundColor: isSaved ? T.greenTint : T.cardBg }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "10px" }}>
                        <span style={{ width: "24px", height: "24px", borderRadius: "50%", display: "grid", placeItems: "center", fontSize: "11px", fontWeight: 700, backgroundColor: isSaved ? T.green : T.greyTint, color: isSaved ? "#fff" : T.muted }}>{i + 1}</span>
                        <Text style={{ fontSize: "14px", fontWeight: 500, color: T.text, flex: 1 }}>{step.title}</Text>
                        {isSaved && <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={T.green} strokeWidth="2.5" strokeLinecap="round"><path d="M20 6L9 17l-5-5"/></svg>}
                      </div>

                      {step.stepType === "pass_fail_na" && (
                        <div style={{ display: "flex", gap: "8px" }}>
                          {[{ v: "PASS", c: T.green, bg: T.greenTint }, { v: "FAIL", c: T.red, bg: T.redTint }, { v: "NA", c: T.muted, bg: T.greyTint }].map(({ v, c, bg }) => (
                            <Button key={v} size="small" onClick={() => { if (v === "FAIL") { setAnswers((p) => ({ ...p, [step.id]: { value: "FAIL", failReason: "", checkedItems: [], saved: false } })); } else { void saveAnswer(step.id, v, "", []); } }}
                              style={{ backgroundColor: ans?.value === v ? bg : "transparent", color: ans?.value === v ? c : T.muted, border: `1px solid ${ans?.value === v ? c : T.border}`, fontWeight: ans?.value === v ? 600 : 400 }}>
                              {v === "NA" ? "N/A" : v}
                            </Button>
                          ))}
                        </div>
                      )}

                      {step.stepType === "pass_fail_na" && ans?.value === "FAIL" && !ans.saved && (
                        <div style={{ marginTop: "8px", display: "flex", gap: "8px" }}>
                          <Textarea placeholder="Reason for failure" value={ans.failReason} onChange={(_, d) => setAnswers((p) => ({ ...p, [step.id]: { ...p[step.id], failReason: d.value } }))} rows={2} style={{ flex: 1, resize: "none" }} />
                          <Button appearance="primary" size="small" style={{ backgroundColor: T.red, alignSelf: "flex-end" }} onClick={() => void saveAnswer(step.id, "FAIL", ans.failReason, [])}>Save</Button>
                        </div>
                      )}

                      {step.stepType === "text" && !isSaved && (
                        <div style={{ display: "flex", gap: "8px" }}>
                          <Textarea placeholder="Enter your answer" value={ans?.value ?? ""} onChange={(_, d) => setAnswers((p) => ({ ...p, [step.id]: { value: d.value, failReason: "", checkedItems: [], saved: false } }))} rows={2} style={{ flex: 1, resize: "none" }} />
                          <Button appearance="primary" size="small" style={{ backgroundColor: T.blue, alignSelf: "flex-end" }} onClick={() => void saveAnswer(step.id, ans?.value ?? "", "", [])} disabled={!ans?.value}>Save</Button>
                        </div>
                      )}

                      {step.stepType === "number_input" && !isSaved && (
                        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                          <input type="number" placeholder="Enter value" value={ans?.value ?? ""} onChange={(e) => setAnswers((p) => ({ ...p, [step.id]: { value: e.target.value, failReason: "", checkedItems: [], saved: false } }))}
                            style={{ flex: 1, padding: "6px 10px", border: `1px solid ${T.border}`, borderRadius: "6px", fontSize: "14px" }} />
                          <Button appearance="primary" size="small" style={{ backgroundColor: T.blue }} onClick={() => void saveAnswer(step.id, ans?.value ?? "", "", [])} disabled={!ans?.value}>Save</Button>
                        </div>
                      )}

                      {step.stepType === "checkbox" && (
                        <Button size="small" onClick={() => void saveAnswer(step.id, isSaved ? ans.value! : "true", "", [])}
                          style={{ backgroundColor: ans?.value === "true" ? T.greenTint : "transparent", color: ans?.value === "true" ? T.green : T.muted, border: `1px solid ${ans?.value === "true" ? T.green : T.border}` }}>
                          {ans?.value === "true" ? "Checked" : "Check"}
                        </Button>
                      )}

                      {step.stepType === "checkbox_list" && (
                        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                          {step.checklistItems.map((ci, idx) => {
                            const checked = ans?.checkedItems?.includes(idx) ?? false;
                            return (
                              <label key={idx} style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", fontSize: "13px" }}>
                                <input type="checkbox" checked={checked} onChange={() => {
                                  const prev = ans?.checkedItems ?? [];
                                  const next = checked ? prev.filter((x) => x !== idx) : [...prev, idx];
                                  setAnswers((p) => ({ ...p, [step.id]: { value: null, failReason: "", checkedItems: next, saved: false } }));
                                }} style={{ accentColor: T.blue }} />
                                {ci}
                              </label>
                            );
                          })}
                          {!isSaved && <Button appearance="primary" size="small" style={{ backgroundColor: T.blue, alignSelf: "flex-start", marginTop: "4px" }} onClick={() => void saveAnswer(step.id, null, "", ans?.checkedItems ?? [])}>Save</Button>}
                        </div>
                      )}

                      {step.stepType === "instruction" && !isSaved && (
                        <Button size="small" onClick={() => void saveAnswer(step.id, "true", "", [])} style={{ backgroundColor: T.blueTint, color: T.blue, border: `1px solid ${T.blue}30` }}>Mark as read</Button>
                      )}

                      {isSaved && ans.value && step.stepType !== "pass_fail_na" && step.stepType !== "checkbox" && step.stepType !== "instruction" && (
                        <Text style={{ fontSize: "13px", color: T.textSec, marginTop: "4px" }}>Answer: {ans.value}</Text>
                      )}
                    </div>
                  );
                })}

                {allAnswered && !showSignature && (
                  <Button appearance="primary" style={{ backgroundColor: T.green, fontWeight: 600 }} onClick={() => setShowSignature(true)}>All steps complete. Sign and finish</Button>
                )}

                {showSignature && (
                  <div style={{ border: `1px solid ${T.border}`, borderRadius: "10px", padding: "14px", backgroundColor: T.cardBg }}>
                    <Text style={{ fontSize: "13px", fontWeight: 600, color: T.text, display: "block", marginBottom: "8px" }}>Completion Signature</Text>
                    <Field label="Type your name to sign">
                      <input type="text" value={signatureName} onChange={(e) => setSignatureName(e.target.value)} placeholder="Your full name" style={{ width: "100%", padding: "8px 12px", border: `1px solid ${T.border}`, borderRadius: "6px", fontSize: "14px" }} />
                    </Field>
                    {signatureName && (
                      <div style={{ marginTop: "8px", padding: "12px 20px", backgroundColor: T.greyTint, borderRadius: "8px", border: `1px solid ${T.border}` }}>
                        <span style={{ fontFamily: "'Brush Script MT', 'Dancing Script', cursive", fontSize: "32px", fontStyle: "italic", color: T.text }}>{signatureName}</span>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => { onClose(); setRunId(null); setAnswers({}); setSignatureName(""); setShowSignature(false); setError(null); }}>Cancel</Button>
            {showSignature && (
              <Button appearance="primary" style={{ backgroundColor: T.green }} disabled={!signatureName.trim() || completeMut.isPending} onClick={handleComplete}>
                {completeMut.isPending ? "Completing..." : "Complete Run"}
              </Button>
            )}
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
}

function ExpandableItem({ item, activityId, task, autoExpand }: { item: TaskItem; activityId: string; task?: TaskDetail; autoExpand?: boolean }) {
  const s = useStyles();
  const session = useSession();
  const [expanded, setExpanded] = useState(!!autoExpand);
  const [showExecution, setShowExecution] = useState(false);
  const handleExpand = () => setExpanded(!expanded);
  const st = STATUS_STYLE[item.status] ?? STATUS_STYLE.PENDING;
  const isHolder = task?.assignedTo === session.user.id;
  const canExecute = isHolder && (item.status === "PENDING" || item.status === "IN_PROGRESS") && ["OPEN", "IN_PROGRESS", "REDO_REQUIRED"].includes(task?.status ?? "");

  const { data: runData } = useQuery({
    queryKey: ["item-run", activityId, item.id],
    queryFn: () => apiFetch<ItemRunData>(`/activities/${activityId}/items/${item.id}/run`),
    enabled: expanded,
  });

  const run = runData?.run;
  const steps = runData?.steps ?? [];

  return (
    <div style={{ border: `1px solid ${expanded ? `${T.blue}40` : T.divider}`, borderRadius: "10px", backgroundColor: T.greyTint, overflow: "hidden", transition: "border-color 150ms" }}>
      {/* Header row */}
      <div style={{ display: "flex", gap: "14px", padding: "14px 16px", cursor: "pointer", alignItems: "center" }} onClick={handleExpand}>
        <span className={s.itemNum} style={{ background: st.bg, color: st.color, border: `1px solid ${st.color}30` }}>{item.sortOrder + 1}</span>
        <div className={s.itemContent}>
          <Text className={s.itemTitle}>{item.procedureTitle ?? `${humanizeEnum(item.templateType ?? "")} item`}</Text>
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", alignItems: "center" }}>
            <StatusChip status={item.status} />
            {item.templateType && <Badge appearance="outline" size="small">{humanizeEnum(item.templateType)}</Badge>}
            {item.procedureCategory && <Badge appearance="outline" size="small">{item.procedureCategory}</Badge>}
            {item.completedBy && <Text style={{ fontSize: "12px", color: T.muted }}>by {item.completedBy} - {relTime(item.completedAt)}</Text>}
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
          {item.status === "COMPLETE" && <span style={{ fontSize: "12px", fontWeight: 600, color: T.green }}>
            {item.failedStepCount != null && item.failedStepCount > 0 ? `${item.failedStepCount} failed` : "All passed"}
          </span>}
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.muted} strokeWidth="2" strokeLinecap="round" style={{ transform: expanded ? "rotate(180deg)" : "none", transition: "transform 200ms" }}><path d="M6 9l6 6 6-6"/></svg>
        </div>
      </div>

      {/* Execute button for assignee */}
      {canExecute && (
        <div style={{ padding: "8px 16px", borderTop: `1px solid ${T.divider}`, display: "flex", justifyContent: "flex-end" }}>
          <Button appearance="primary" size="small" style={{ backgroundColor: T.blue }} onClick={(e) => { e.stopPropagation(); setShowExecution(true); }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" style={{ marginRight: "6px" }}><polygon points="5 3 19 12 5 21 5 3"/></svg>
            Execute
          </Button>
        </div>
      )}

      <ProcedureExecutionDialog open={showExecution} onClose={() => setShowExecution(false)} item={item} activityId={activityId} assetId={task?.linkedAssetId ?? null} />

      {/* Expanded: step details + signature */}
      {expanded && (
        <div style={{ borderTop: `1px solid ${T.divider}`, backgroundColor: T.cardBg }}>
          {/* Run summary */}
          {run && (
            <div style={{ display: "flex", gap: "16px", padding: "12px 16px", backgroundColor: T.blueTint, fontSize: "12px", color: T.textSec, flexWrap: "wrap" }}>
              {run.completedAt && <span>Completed {fmtDateTime(run.completedAt)}</span>}
              {run.holderName && <span>by {run.holderName}</span>}
              <span>{run.completedSteps}/{run.totalSteps} steps</span>
            </div>
          )}

          {/* Steps */}
          {steps.length === 0 && !runData ? (
            <div style={{ padding: "20px 16px", textAlign: "center", color: T.muted, fontSize: "13px" }}>Loading steps...</div>
          ) : steps.length === 0 ? (
            <div style={{ padding: "20px 16px", textAlign: "center", color: T.muted, fontSize: "13px" }}>No execution data available yet.</div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
              {steps.map((step, i) => {
                const isFailed = step.value === "FAIL" || step.result === "FAIL";
                return (
                  <div key={step.stepId} style={{ display: "flex", gap: "12px", padding: "12px 16px", borderTop: i > 0 ? `1px solid ${T.divider}` : "none", alignItems: "flex-start" }}>
                    {/* Status icon */}
                    <div style={{ width: "24px", height: "24px", borderRadius: "50%", display: "grid", placeItems: "center", flexShrink: 0, marginTop: "1px",
                      backgroundColor: step.completed ? (isFailed ? T.redTint : T.greenTint) : T.greyTint }}>
                      {step.completed ? (
                        isFailed
                          ? <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={T.red} strokeWidth="3" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                          : <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={T.green} strokeWidth="3" strokeLinecap="round"><path d="M20 6L9 17l-5-5"/></svg>
                      ) : (
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke={T.muted} strokeWidth="2"><circle cx="12" cy="12" r="10"/></svg>
                      )}
                    </div>

                    {/* Step content */}
                    <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "4px" }}>
                      <Text style={{ fontSize: "14px", fontWeight: 500, color: T.text, fontFamily: T.font }}>{step.stepTitle ?? `Step ${i + 1}`}</Text>
                      <StepValueDisplay step={step} />
                      {step.failReason && step.value === "FAIL" && (
                        <div style={{ padding: "6px 10px", backgroundColor: T.redTint, borderRadius: "6px", fontSize: "12px", color: T.red }}>
                          Reason: {step.failReason}
                        </div>
                      )}
                      {step.criterionKind && step.criterionKind !== "EXPECTED_BOOLEAN" && (
                        <Text style={{ fontSize: "11px", color: T.faint }}>
                          {step.criterionKind === "NUMBER_RANGE" ? `Range: ${step.criterionMin ?? "-"} to ${step.criterionMax ?? "-"}${step.criterionUnit ? ` ${step.criterionUnit}` : ""}` :
                           step.criterionKind === "EXPECTED_RESULT" ? `Expected: ${step.criterionExpected ?? "-"}` : ""}
                        </Text>
                      )}
                    </div>

                    {/* Recorder info */}
                    <div style={{ textAlign: "right", flexShrink: 0, minWidth: "120px" }}>
                      {step.recordedBy && <Text style={{ fontSize: "12px", color: T.muted, display: "block" }}>{step.recordedBy}</Text>}
                      {step.recordedAt && <Text style={{ fontSize: "11px", color: T.faint }}>{fmtDateTime(step.recordedAt)}</Text>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Completion signature */}
          {run?.signatureBase64 && (
            <div style={{ borderTop: `1px solid ${T.divider}`, padding: "16px" }}>
              <Text style={{ fontSize: "12px", fontWeight: 600, color: T.muted, textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: "8px" }}>Completion signature</Text>
              <div style={{ display: "inline-block", padding: "12px 20px", backgroundColor: T.greyTint, borderRadius: "8px", border: `1px solid ${T.border}` }}>
                {run.signatureBase64.startsWith("iVBOR") || run.signatureBase64.startsWith("/9j/") ? (
                  <img src={`data:image/png;base64,${run.signatureBase64}`} alt="Completion signature" style={{ maxWidth: "240px", maxHeight: "80px", display: "block" }} />
                ) : (
                  <Text style={{ fontSize: "22px", fontFamily: "'Brush Script MT', 'Segoe Script', cursive", color: T.text, fontStyle: "italic" }}>
                    {(() => { try { return atob(run.signatureBase64); } catch { return run.holderName ?? "Signed"; } })()}
                  </Text>
                )}
              </div>
              {run.holderName && <Text style={{ fontSize: "12px", color: T.muted, display: "block", marginTop: "6px", fontStyle: "italic" }}>{run.holderName}{run.signatureMethod === "TYPED" ? " (typed)" : ""}</Text>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

async function exportTaskPdf(task: TaskDetail) {
  const orgName = "AiQMate Test Org";
  const completedDate = task.completedAt ? new Date(task.completedAt).toUTCString().replace("GMT", "UTC") : "N/A";
  const startedDate = task.createdAt ? new Date(task.createdAt).toUTCString().replace("GMT", "UTC") : "N/A";
  const items = task.items ?? [];
  const doneSteps = items.filter((i) => i.status === "COMPLETE").length;

  // Fetch step details for each item
  const itemDetails: Array<{ title: string; steps: Array<{ title: string; value: string }> }> = [];
  for (const item of items) {
    try {
      const data = await apiFetch<ItemRunData>(`/activities/${task.id}/items/${item.id}/run`);
      itemDetails.push({
        title: item.procedureTitle ?? `Item ${item.sortOrder + 1}`,
        steps: (data.steps ?? []).map((s) => ({
          title: s.stepTitle ?? "Step",
          value: s.value === "PASS" ? "PASS" : s.value === "FAIL" ? `FAIL${s.failReason ? `: ${s.failReason}` : ""}` : s.value ?? (s.completed ? "Done" : "Not answered"),
        })),
      });
    } catch {
      itemDetails.push({ title: item.procedureTitle ?? `Item ${item.sortOrder + 1}`, steps: [] });
    }
  }

  const stepsHtml = itemDetails.map((item) => `
    <h2 style="font-size:16px;margin:24px 0 12px;border-bottom:2px solid #1A1D23;padding-bottom:8px;">${item.title}</h2>
    <table style="width:100%;border-collapse:collapse;font-size:13px;">
      ${item.steps.map((s, i) => `
        <tr style="border-bottom:1px solid #E6E5E1;">
          <td style="padding:10px 8px;width:30px;color:#6B6F78;font-weight:600;">${i + 1}</td>
          <td style="padding:10px 8px;font-weight:500;">${s.title}</td>
          <td style="padding:10px 8px;text-align:right;color:${s.value === "PASS" ? "#2D7A3E" : s.value.startsWith("FAIL") ? "#B42335" : s.value === "Not answered" ? "#8A8E96" : "#1A1D23"};font-weight:500;white-space:nowrap;">${s.value}</td>
        </tr>
      `).join("")}
    </table>
  `).join("");

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    body{font-family:'IBM Plex Sans',-apple-system,sans-serif;margin:0;padding:40px;color:#1A1D23;font-size:14px;line-height:1.5;}
    .header{margin-bottom:24px;}
    .label{font-size:10px;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;color:#6B6F78;margin-bottom:2px;}
    .badge{display:inline-block;padding:4px 12px;border-radius:99px;font-size:12px;font-weight:500;background:#EAF5EC;color:#2D7A3E;}
    .meta{display:grid;grid-template-columns:1fr 1fr 1fr;gap:16px;margin:20px 0;padding:16px;border:1px solid #E6E5E1;border-radius:8px;}
    .footer{margin-top:40px;padding-top:12px;border-top:1px solid #E6E5E1;font-size:11px;color:#8A8E96;display:flex;justify-content:space-between;}
  </style></head><body>
    <div class="header">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;">
        <div>
          <div class="label">TASK REPORT</div>
          <h1 style="font-size:24px;font-weight:700;margin:4px 0 8px;">${task.title}</h1>
          <span class="badge">COMPLETED</span>
          <span style="margin-left:8px;font-size:13px;color:#6B6F78;">${completedDate}</span>
        </div>
        <div style="text-align:right;font-size:13px;color:#6B6F78;">${orgName}</div>
      </div>
    </div>
    <div class="meta">
      <div><div class="label">ASSET</div><div>${task.assetFullPath ?? "Not set"}</div></div>
      <div><div class="label">EXECUTED BY</div><div>${task.assignedToName ?? "Unknown"}</div></div>
      <div><div class="label">STARTED</div><div>${startedDate}</div></div>
    </div>
    <div style="margin-bottom:20px;"><div class="label">STEPS ANSWERED</div><div>${doneSteps} of ${items.length}</div></div>
    ${stepsHtml}
    <div class="footer">
      <span>${task.title}</span>
      <span>Page 1 of 1 · Generated ${new Date().toUTCString().replace("GMT", "UTC")}</span>
    </div>
  </body></html>`;

  const blob = new Blob([html], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const w = window.open(url, "_blank");
  if (w) {
    w.onload = () => { setTimeout(() => { w.print(); URL.revokeObjectURL(url); }, 500); };
  }
}

export function TaskDetailPage({ id }: { id: string }) {
  const s = useStyles();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<"items" | "history">("items");
  const [showReassign, setShowReassign] = useState(false);
  const [showCancel, setShowCancel] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["task-detail", id],
    queryFn: () => apiFetch<TaskDetail>(`/activities/${id}/detail`),
  });

  if (isLoading) return <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: "60px", gap: "10px", fontFamily: T.font, color: T.muted, fontSize: "14px" }}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={T.blue} strokeWidth="2" strokeLinecap="round" style={{ animation: "spin 1s linear infinite" }}><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg>Loading...<style>{`@keyframes spin{from{transform:rotate(0)}to{transform:rotate(360deg)}}`}</style></div>;
  if (isError || !data || data.statusCode === 404) return <Text style={{ padding: 40, color: T.muted }}>Activity not found.</Text>;

  const t = data;
  const due = dueInfo(t.dueDate, t.status);
  const totalItems = (t.items ?? []).length;
  const itemsDone = (t.items ?? []).filter((i) => i.status === "COMPLETE").length;
  const isActive = !["COMPLETE", "CANCELLED"].includes(t.status);
  const isOverdue = isActive && !!t.dueDate && new Date(t.dueDate).getTime() < Date.now();
  const trackingEntries = buildTrackingEntries(t);

  return (
    <>
      {toast && (
        <div style={{
          position: "fixed", top: "24px", left: "50%", transform: "translateX(-50%)", zIndex: 2000,
          display: "flex", alignItems: "center", gap: "10px", padding: "12px 20px",
          backgroundColor: "#fff", borderRadius: "12px", border: "1px solid #E0E0E0",
          boxShadow: "0 8px 32px rgba(0,0,0,0.12)", fontSize: "14px", fontWeight: 500,
          color: T.text, fontFamily: T.font, animation: "toast-in 300ms ease-out",
        }}>
          <div style={{ width: "24px", height: "24px", borderRadius: "50%", backgroundColor: toast.includes("Cancel") ? T.redTint : T.greenTint, display: "grid", placeItems: "center", flexShrink: 0 }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={toast.includes("Cancel") ? T.red : T.green} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5"/></svg>
          </div>
          {toast}
          <style>{`@keyframes toast-in { from { opacity: 0; transform: translateX(-50%) translateY(-12px); } to { opacity: 1; transform: translateX(-50%) translateY(0); } }`}</style>
        </div>
      )}
    <div className={s.page}>
      <Button appearance="subtle" size="small" icon={<ArrowLeft24Regular />} className={s.backBtn} onClick={() => navigate({ to: "/work/activities" as never })}>
        Back to Activities
      </Button>

      {/* Overdue banner */}
      {isOverdue && (
        <div style={{ display: "flex", alignItems: "center", gap: "12px", padding: "14px 18px", backgroundColor: T.redTint, border: `1px solid ${T.red}20`, borderRadius: "12px" }}>
          <div style={{ width: "36px", height: "36px", borderRadius: "10px", backgroundColor: "#fff", display: "grid", placeItems: "center", flexShrink: 0 }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={T.red} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          </div>
          <div>
            <div style={{ fontSize: "14px", fontWeight: 600, color: T.red }}>Overdue</div>
            <div style={{ fontSize: "13px", color: "#7F1D1D" }}>This task was scheduled for {new Date(t.dueDate!).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} and is past its scheduled date.</div>
          </div>
        </div>
      )}

      {/* ── Hero Card: Activity Details ── */}
      <div className={s.heroCard}>
        <div className={s.heroTop}>
          <div className={s.heroLeft}>
            <Text className={s.title}>{t.title}</Text>
            {t.description && <Text className={s.desc}>{t.description}</Text>}
            <div className={s.badges}>
              <StatusChip status={t.status} />
              {isOverdue && <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", padding: "3px 10px", borderRadius: "99px", fontSize: "12px", fontWeight: 600, backgroundColor: T.redTint, color: T.red }}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={T.red} strokeWidth="2.5" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                Late
              </span>}
              {t.type && <Badge appearance="outline" size="small" style={{ borderColor: `${T.blue}50`, color: T.blue }}>{humanizeEnum(t.type)}</Badge>}
              {t.submissionIntent && <Badge appearance="tint" color="informative" size="small">{humanizeEnum(t.submissionIntent)}</Badge>}
            </div>
          </div>
          <div className={s.stats}>
            <div className={s.statBox}><Text className={s.statNum}>{totalItems}</Text><Text className={s.statLabel}>Items</Text></div>
            <div className={s.statBox}><Text className={s.statNum}>{itemsDone}</Text><Text className={s.statLabel}>Done</Text></div>
            <div className={s.statBox} style={t.status === "SUBMITTED_FOR_REVIEW" ? { backgroundColor: T.amberTint, border: `1px solid #F2E1CB` } : undefined}>
              <Text className={s.statNum} style={t.status === "SUBMITTED_FOR_REVIEW" ? { color: T.amber } : undefined}>
                {t.status === "COMPLETE" ? "Approved" : t.status === "SUBMITTED_FOR_REVIEW" ? "Pending" : t.validationStatus === "APPROVED" ? "Approved" : itemsDone === totalItems && totalItems > 0 ? "Ready" : "-"}
              </Text>
              <Text className={s.statLabel}>Approval</Text>
            </div>
            {(t.redoCount ?? 0) > 0 && <div className={s.statBox} style={{ backgroundColor: T.redTint }}><Text className={s.statNum} style={{ color: T.red }}>{t.redoCount}</Text><Text className={s.statLabel} style={{ color: T.red }}>Redos</Text></div>}
          </div>
        </div>

        <Divider />

        {/* Detail fields */}
        <div className={s.grid3}>
          <DetailItem label="Assigned to" value={t.assignedToName} />
          <DetailItem label="Asset" value={t.assetFullPath} />
          <DetailItem label="Scheduled date" value={due.text} color={due.color} />
          <DetailItem label="Activity type" value={t.type ? humanizeEnum(t.type) : null} />
          <DetailItem label="Created by" value={t.createdBy ? `${t.createdBy}` : null} />
          <DetailItem label="Created on" value={fmtDate(t.createdAt)} />
          <DetailItem label="Last updated" value={t.updatedAt ? fmtDateTime(t.updatedAt) : null} />
          <DetailItem label="Completed" value={t.completedAt ? fmtDateTime(t.completedAt) : "Not yet"} />
          {t.validationStatus && t.validationStatus !== "PENDING" && <DetailItem label="Review" value={`${humanizeEnum(t.validationStatus)} by ${t.validatorName ?? "Unknown"}`} />}
          {t.validationComment && <DetailItem label="Review comment" value={t.validationComment} />}
        </div>

        {/* Redo reason banner */}
        {t.status === "REDO_REQUIRED" && t.validationComment && (
          <>
            <Divider />
            <div style={{ display: "flex", gap: "12px", padding: "14px 16px", backgroundColor: T.redTint, borderRadius: "10px", border: `1px solid ${T.red}20` }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={T.red} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: "1px" }}><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
              <div>
                <Text style={{ fontSize: "13px", fontWeight: 600, color: T.red, display: "block" }}>Sent back for redo{t.validatorName ? ` by ${t.validatorName}` : ""}</Text>
                <Text style={{ fontSize: "13px", color: T.text, lineHeight: 1.5 }}>{t.validationComment}</Text>
              </div>
            </div>
          </>
        )}

      </div>

      {/* ── Tabs: Items / History ── */}
      <div className={s.card} style={{ padding: 0, overflow: "hidden" }}>
        <div className={s.tabBar}>
          <button className={`${s.tabBtn} ${activeTab === "items" ? s.tabActive : ""}`} onClick={() => setActiveTab("items")}>
            Items ({totalItems})
          </button>
          <button className={`${s.tabBtn} ${activeTab === "history" ? s.tabActive : ""}`} onClick={() => setActiveTab("history")}>
            History ({(t.events ?? []).length})
          </button>
        </div>

        <div style={{ padding: "20px 24px" }}>
          {activeTab === "items" && (
            totalItems === 0 ? <Text className={s.empty}>No items attached to this activity.</Text> : (
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {(t.items ?? []).map((item) => (
                  <ExpandableItem key={item.id} item={item} activityId={t.id} task={t} autoExpand={t.status === "SUBMITTED_FOR_REVIEW"} />
                ))}
              </div>
            )
          )}

          {activeTab === "history" && (
            (t.events ?? []).length === 0 ? <Text className={s.empty}>No activity history available yet.</Text> : (
              <div className={s.timeline}>
                {(t.events ?? []).map((e, i, arr) => (
                  <div key={i} className={s.timelineItem}>
                    <span className={e.toStatus === "COMPLETE" ? s.timelineDotFilled : e.toStatus === "CANCELLED" ? s.timelineDotRed : s.timelineDot} />
                    {i < arr.length - 1 && <span className={s.timelineLine} />}
                    <div className={s.timelineContent}>
                      <Text className={s.timelineText}>
                        {e.type === "STATUS_CHANGED" ? <><strong>{humanizeEnum(e.fromStatus ?? "")}</strong> to <strong>{humanizeEnum(e.toStatus ?? "")}</strong></> :
                         e.type === "REASSIGNED" ? <>Reassigned{e.note ? ` to ${e.note}` : ""}</> :
                         e.type === "PROCEDURE_COMPLETED" ? <>Item completed</> :
                         humanizeEnum(e.type)}
                        {e.actorName && <span style={{ color: T.muted }}> by {e.actorName}</span>}
                      </Text>
                      <Tooltip content={new Date(e.occurredAt ?? "").toLocaleString("en-GB")} relationship="description">
                        <Text className={s.timelineDate}>{fmtTime(e.occurredAt)}</Text>
                      </Tooltip>
                    </div>
                  </div>
                ))}
              </div>
            )
          )}
        </div>
      </div>

      {/* ── Activity Tracking Timeline ── */}
      <div className={s.card}>
        <Text className={s.cardTitle}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={T.blue} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          Activity Tracking
        </Text>
        {trackingEntries.length === 0 ? <Text className={s.empty}>No tracking information available yet.</Text> : (
          <div className={s.timeline}>
            {trackingEntries.map((entry, i) => {
              const dotClass = entry.icon === "COMPLETE" ? s.timelineDotFilled
                : entry.icon === "CANCELLED" ? s.timelineDotRed
                : entry.icon === "reassign" || entry.icon === "REDO_REQUIRED" ? s.timelineDotAmber
                : s.timelineDot;
              return (
                <div key={i} className={s.timelineItem}>
                  <span className={dotClass} />
                  {i < trackingEntries.length - 1 && <span className={s.timelineLine} />}
                  <div className={s.timelineContent}>
                    <div>
                      <Text className={s.timelineText} style={{ display: "block" }}>{entry.text}</Text>
                      {entry.actor && <Text style={{ fontSize: "12px", color: T.muted, fontFamily: T.font }}>by {entry.actor}</Text>}
                    </div>
                    {entry.time && (
                      <Tooltip content={new Date(entry.time).toLocaleString("en-GB")} relationship="description">
                        <Text className={s.timelineDate}>{fmtDateTime(entry.time)}</Text>
                      </Tooltip>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Covers ── */}
      {(t.covers ?? []).length > 0 && (
        <div className={s.card}>
          <Text className={s.cardTitle}>Covers</Text>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {(t.covers ?? []).map((c, i) => (
              <div key={i} className={s.assigneeRow}>
                <Avatar name={c.coverName ?? "?"} size={28} color="colorful" />
                <div style={{ flex: 1 }}>
                  <Text style={{ fontSize: "13px", fontFamily: T.font }}>{c.coverName}</Text>
                  <Text style={{ fontSize: "12px", color: T.muted, fontFamily: T.font }}>{fmtDate(c.startDate)} to {fmtDate(c.endDate)}</Text>
                </div>
                {c.cancelled && <Badge appearance="outline" size="small">Canceled</Badge>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Action Buttons (bottom of page) ── */}
      <div className={s.card} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        <TaskActions task={t} onRefresh={() => void refetch()} />
        {isActive && (
          <div className={s.actionRow}>
            <Button appearance="primary" style={{ backgroundColor: T.blue, flex: 1, height: "42px", fontWeight: 600 }} onClick={() => setShowReassign(true)}>
              Reassign Operator
            </Button>
            <Button appearance="primary" style={{ backgroundColor: T.red, flex: 1, height: "42px", fontWeight: 600 }} onClick={() => setShowCancel(true)}>
              Cancel Activity
            </Button>
          </div>
        )}
        {t.status === "COMPLETE" && (
          <div className={s.actionRow}>
            <Button appearance="primary" style={{ backgroundColor: T.blue, flex: 1, height: "42px", fontWeight: 600 }} onClick={() => exportTaskPdf(t)}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: "8px" }}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              Export PDF
            </Button>
          </div>
        )}
      </div>

      {/* ── Dialogs ── */}
      <ReassignDialog task={t} open={showReassign} onClose={() => setShowReassign(false)} onReassigned={() => { setToast("Operator reassigned"); setTimeout(() => setToast(null), 3000); }} />
      <CancelDialog task={t} open={showCancel} onClose={() => setShowCancel(false)} onCancelled={() => { setToast(`"${t.title}" canceled`); setTimeout(() => { setToast(null); navigate({ to: "/work/activities" as never }); }, 2000); }} />
    </div>
    </>
  );
}
