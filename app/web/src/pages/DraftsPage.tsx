import { Button, Input, Text, makeStyles } from "@fluentui/react-components";
import { Search24Regular, ArrowLeft24Regular } from "@fluentui/react-icons";
import { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/lib/auth/session";
import { useDraftList, type ActivityItem } from "@/lib/api/work";
import { CreateTaskDialog } from "@/components/CreateTaskDialog";

const T = {
  bg: "#F7F7F5", cardBg: "#FFFFFF", border: "#E6E5E1", divider: "#EFEEEA", rowDivider: "#F1F0EC",
  headerBg: "#FAFAF8", text: "#1A1D23", textSec: "#3A3F4A", muted: "#6B6F78", faint: "#8A8E96",
  blue: "#1F4FC4", blueTint: "#EEF2FC", inputBorder: "#DAD9D4", greyTint: "#F4F3F0",
  amber: "#8A4B08", amberTint: "#FDF3E4",
  font: "'IBM Plex Sans', -apple-system, sans-serif",
} as const;

const useStyles = makeStyles({
  page: { display: "flex", flexDirection: "column", gap: "20px", fontFamily: T.font, paddingTop: "8px" },
  headerRow: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "12px" },
  headerLeft: { display: "flex", flexDirection: "column", gap: "4px" },
  breadcrumb: { fontSize: "13px", color: T.muted },
  h1: { fontSize: "28px", fontWeight: 600, color: T.text, letterSpacing: "-0.02em", margin: 0 },
  tableCard: { border: `1px solid ${T.border}`, borderRadius: "12px", backgroundColor: T.cardBg, overflow: "hidden" },
  toolbar: { display: "flex", alignItems: "center", gap: "8px", padding: "14px 20px", flexWrap: "wrap" },
  searchBox: { width: "280px", minWidth: "180px" },
  filterBtn: {
    display: "inline-flex", alignItems: "center", gap: "4px", padding: "7px 12px",
    border: `1px solid ${T.inputBorder}`, borderRadius: "8px", backgroundColor: T.cardBg,
    fontSize: "13px", color: T.textSec, cursor: "pointer", fontFamily: T.font,
  },
  table: { width: "100%", borderCollapse: "collapse" },
  th: {
    textAlign: "left", padding: "10px 14px", fontSize: "11px", fontWeight: 600,
    textTransform: "uppercase", letterSpacing: "0.06em", color: T.muted,
    backgroundColor: T.headerBg, borderBottom: `1px solid ${T.divider}`, whiteSpace: "nowrap", fontFamily: T.font,
  },
  tr: { borderTop: `1px solid ${T.rowDivider}`, cursor: "pointer", ":hover": { backgroundColor: "#FAFAF8" } as Record<string, string> },
  td: { padding: "12px 14px", verticalAlign: "middle", fontSize: "13px", color: T.text, fontFamily: T.font },
  titleText: { fontSize: "14px", fontWeight: 500, color: T.text, fontFamily: T.font },
  empty: { padding: "60px 20px", textAlign: "center", fontSize: "14px", color: T.muted, fontFamily: T.font },
  footer: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 20px", borderTop: `1px solid ${T.divider}`, fontSize: "13px", color: T.muted, fontFamily: T.font },
});

interface DraftItem extends ActivityItem {
  type?: string;
  assignedTo?: string;
  linkedAssetId?: string;
}

export function DraftsPage() {
  const s = useStyles();
  const navigate = useNavigate();
  const session = useSession();
  const qc = useQueryClient();
  const userId = session.user.id;
  const drafts = useDraftList(userId);
  const [search, setSearch] = useState("");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");
  const [editDraft, setEditDraft] = useState<DraftItem | null>(null);

  const handleEditClose = () => {
    setEditDraft(null);
    qc.invalidateQueries({ queryKey: ["work"] });
  };

  const items: DraftItem[] = useMemo(() => {
    let list = (drafts.data?.data ?? []) as DraftItem[];
    if (search) {
      const q = search.toLowerCase();
      list = list.filter((d) => d.title.toLowerCase().includes(q) || (d.assetFullPath ?? "").toLowerCase().includes(q));
    }
    list = [...list].sort((a, b) => {
      const dir = sortDir === "asc" ? 1 : -1;
      return dir * ((a.createdAt ?? "").localeCompare(b.createdAt ?? ""));
    });
    return list;
  }, [drafts.data, search, sortDir]);

  const fmtDate = (iso: string | null) => {
    if (!iso) return "-";
    return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  };

  return (
    <div className={s.page}>
        <div className={s.headerRow}>
          <div className={s.headerLeft}>
            <Button appearance="subtle" size="small" icon={<ArrowLeft24Regular />} style={{ alignSelf: "flex-start", color: T.muted, fontWeight: 500, fontSize: "13px" }} onClick={() => navigate({ to: "/dashboard" as never })}>
              Back to Dashboard
            </Button>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <div style={{ width: "36px", height: "36px", borderRadius: "10px", backgroundColor: T.amberTint, display: "grid", placeItems: "center", flexShrink: 0 }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={T.amber} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
              </div>
              <h1 className={s.h1} style={{ fontFamily: T.font }}>Draft Activities</h1>
            </div>
            <Text className={s.breadcrumb}>Finish and dispatch your saved drafts.</Text>
          </div>
        </div>

        <div className={s.tableCard}>
          <div className={s.toolbar}>
            <Input className={s.searchBox} size="medium" placeholder="Search drafts..." contentBefore={<Search24Regular style={{ width: 16, height: 16, color: T.muted }} />} value={search} onChange={(_, d) => setSearch(d.value)} style={{ height: 38 }} />
            <select className={s.filterBtn} value={sortDir} onChange={(e) => setSortDir(e.target.value as "asc" | "desc")} aria-label="Sort">
              <option value="desc">Newest first</option>
              <option value="asc">Oldest first</option>
            </select>
          </div>

          {drafts.isLoading ? (
            <div className={s.empty}>Loading drafts...</div>
          ) : items.length === 0 ? (
            <div className={s.empty}>{search ? "No drafts match your search." : "No draft activities. Create one from the Activities page."}</div>
          ) : (
            <table className={s.table}>
              <thead>
                <tr>
                  <th className={s.th}>Title</th>
                  <th className={s.th}>Asset</th>
                  <th className={s.th}>Type</th>
                  <th className={s.th}>Created</th>
                  <th className={s.th}>Last updated</th>
                </tr>
              </thead>
              <tbody>
                {items.map((d) => (
                  <tr key={d.id} className={s.tr} onClick={() => setEditDraft(d)}>
                    <td className={s.td}><span className={s.titleText}>{d.title}</span></td>
                    <td className={s.td}>{d.assetFullPath || <span style={{ color: T.faint }}>No asset</span>}</td>
                    <td className={s.td}><span style={{ padding: "2px 8px", borderRadius: "99px", fontSize: "11px", fontWeight: 500, backgroundColor: T.blueTint, color: T.blue }}>{(d as DraftItem).type ?? "PROCEDURE"}</span></td>
                    <td className={s.td}>{fmtDate(d.createdAt)}</td>
                    <td className={s.td}>{fmtDate(d.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {items.length > 0 && (
            <div className={s.footer}>
              <span>{items.length} draft{items.length !== 1 ? "s" : ""}</span>
            </div>
          )}
        </div>

        {editDraft && (
          <CreateTaskDialog
            key={editDraft.id}
            open={true}
            onClose={handleEditClose}
            editDraft={{
              id: editDraft.id,
              title: editDraft.title.split(" · ")[0],
              description: editDraft.description ?? "",
              activityType: (editDraft as DraftItem).type ?? "PROCEDURE",
              assignedTo: (editDraft as DraftItem).assignedTo ?? "",
              selectedAsset: (editDraft as DraftItem).linkedAssetId ?? "",
              dueDate: editDraft.dueDate ? editDraft.dueDate.split("T")[0] : "",
            }}
          />
        )}
      </div>
  );
}
