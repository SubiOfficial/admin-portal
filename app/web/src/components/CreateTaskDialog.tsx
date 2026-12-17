import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { apiFetch } from "@/lib/api/client";
import { useSession } from "@/lib/auth/session";

function MicButton({ onResult, size = 18 }: { onResult: (text: string) => void; size?: number }) {
  const [listening, setListening] = useState(false);
  const recRef = useRef<{ stop: () => void } | null>(null);
  const supported = typeof window !== "undefined" && ("SpeechRecognition" in window || "webkitSpeechRecognition" in window);
  if (!supported) return null;
  const toggle = () => {
    if (listening) { recRef.current?.stop(); setListening(false); return; }
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const rec = new SR();
    rec.lang = "en-US"; rec.interimResults = false; rec.maxAlternatives = 1;
    rec.onresult = (e: any) => { const t = e.results[0][0].transcript; onResult(t); setListening(false); };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recRef.current = rec; rec.start(); setListening(true);
  };
  return (
    <button type="button" onClick={toggle} title={listening ? "Stop listening" : "Voice search"} style={{
      width: size + 10, height: size + 10, border: "none", backgroundColor: listening ? "#FCEDEE" : "transparent",
      borderRadius: "50%", cursor: "pointer", display: "grid", placeItems: "center", flexShrink: 0, padding: 0,
      transition: "background-color 150ms",
    }}>
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={listening ? "#DC2626" : "#9CA3AF"} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
        <path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/>
      </svg>
      {listening && <style>{`@keyframes mic-pulse { 0%,100% { opacity:1 } 50% { opacity:.4 } } button:has(svg[stroke="#DC2626"]) { animation: mic-pulse 1.2s ease-in-out infinite; }`}</style>}
    </button>
  );
}

interface AssignableUser { id: string; name: string; role: string; email: string }
interface AssetOption { id: string; name: string; tagId?: string; type: string; parentId?: string }
interface ItemOption { id: string; title: string; status: string; category?: string; assetId?: string }

const T = {
  bg: "#FFFFFF", footerBg: "#FAFAF8", divider: "#EFEEEA", rowDivider: "#F1F0EC",
  border: "#E6E5E1", inputBorder: "#DAD9D4",
  text: "#1A1D23", textSec: "#3A3F4A", muted: "#6B6F78", faint: "#8A8E96",
  blue: "#1F4FC4", blueTint: "#EEF2FC", blueSelected: "#F7F9FE",
  red: "#B42335", redTint: "#FEF3F2", purple: "#6941C6", purpleTint: "#F2EEFB",
  teal: "#0E7C77", tealTint: "#E9F5F4", green: "#2D7A3E", greenTint: "#EAF5EC",
  font: "'IBM Plex Sans', -apple-system, sans-serif",
} as const;

const ROLE_COLORS: Record<string, { bg: string; color: string }> = {
  OPERATOR: { bg: "#FDF3E4", color: "#8A4B08" },
  SUPERVISOR: { bg: "#EEF2FC", color: "#1F4FC4" },
  MANAGER: { bg: "#EAF5EC", color: "#2D7A3E" },
  ORG_ADMIN: { bg: "#FCEDEE", color: "#B42335" },
};

const TYPES = [
  { key: "PROCEDURE", label: "Procedure", color: "#1F4FC4", bg: "#EEF2FC", lookupType: null, icon: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></> },
  { key: "ROUTINE", label: "Routine", color: "#2D7A3E", bg: "#EAF5EC", lookupType: "Routine", comingSoon: true, icon: <><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="M17 14l-5-3v6l5-3"/></> },
  { key: "INSPECTION", label: "Inspection", color: "#2D7A3E", bg: "#EAF5EC", lookupType: "Inspection", comingSoon: true, icon: <><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M9 14l2 2 4-4"/></> },
  { key: "BDA", label: "BDA", color: "#D97A2B", bg: "#FDF5EC", lookupType: "BDA", comingSoon: true, icon: <><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></> },
  { key: "AUDIT", label: "Audit", color: "#6941C6", bg: "#F2EEFB", lookupType: "Audit", comingSoon: true, icon: <><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/><circle cx="12" cy="14" r="2"/><path d="M12 16v1"/></> },
];

function getInitials(name: string): { text: string; bg: string; color: string } {
  if (name.includes("Op1")) return { text: "AO", bg: "#F3DCCB", color: "#7A3410" };
  if (name.includes("Op2")) return { text: "A2", bg: "#DCE6FB", color: "#1F3F8F" };
  if (name.toLowerCase().includes("priyanka")) return { text: "PR", bg: "#E3F1E6", color: "#22603A" };
  const parts = name.split(/\s+/);
  return { text: (parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? ""), bg: "#F4F3F0", color: "#3A3F4A" };
}

function SuccessToast({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return (
    <div style={{
      position: "fixed", top: "24px", left: "50%", transform: "translateX(-50%)", zIndex: 2000,
      display: "flex", alignItems: "center", gap: "10px", padding: "12px 20px",
      backgroundColor: "#fff", borderRadius: "12px", border: "1px solid #E0E0E0",
      boxShadow: "0 8px 32px rgba(0,0,0,0.12)", fontSize: "14px", fontWeight: 500,
      color: T.text, fontFamily: T.font, animation: "toast-in 300ms ease-out",
    }}>
      <div style={{ width: "24px", height: "24px", borderRadius: "50%", backgroundColor: T.greenTint, display: "grid", placeItems: "center", flexShrink: 0 }}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={T.green} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5"/></svg>
      </div>
      Activity Dispatched
      <style>{`@keyframes toast-in { from { opacity: 0; transform: translateX(-50%) translateY(-12px); } to { opacity: 1; transform: translateX(-50%) translateY(0); } }`}</style>
    </div>
  );
}

function UnsavedDialog({ onSaveDraft, onDiscard, onKeepEditing }: { onSaveDraft: () => void; onDiscard: () => void; onKeepEditing: () => void }) {
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 15000, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: T.font }}>
      <div style={{ position: "fixed", inset: 0, backgroundColor: "rgba(22,25,32,0.5)" }} onClick={onKeepEditing} />
      <div style={{ position: "relative", width: "420px", backgroundColor: T.bg, borderRadius: "14px", padding: "28px", boxShadow: "0 24px 60px rgba(0,0,0,0.25)", zIndex: 1, display: "flex", flexDirection: "column", gap: "16px", alignItems: "center", textAlign: "center" }}>
        <div style={{ width: "48px", height: "48px", borderRadius: "50%", backgroundColor: T.redTint, display: "grid", placeItems: "center" }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={T.red} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
        </div>
        <div style={{ fontSize: "18px", fontWeight: 600, color: T.text }}>Save as a Draft?</div>
        <div style={{ fontSize: "14px", color: T.muted, lineHeight: 1.5 }}>Your work will be saved as a draft, and you can finish it later.</div>
        <div style={{ display: "flex", gap: "10px", width: "100%", marginTop: "4px" }}>
          <button type="button" onClick={onKeepEditing} style={{ flex: 1, height: "40px", border: `1px solid ${T.border}`, borderRadius: "8px", backgroundColor: T.bg, fontSize: "14px", fontWeight: 600, color: T.textSec, cursor: "pointer", fontFamily: T.font }}>Keep Editing</button>
          <button type="button" onClick={onDiscard} style={{ flex: 1, height: "40px", border: "none", borderRadius: "8px", backgroundColor: T.red, fontSize: "14px", fontWeight: 600, color: "#fff", cursor: "pointer", fontFamily: T.font }}>Discard</button>
          <button type="button" onClick={onSaveDraft} style={{ flex: 1, height: "40px", border: "none", borderRadius: "8px", backgroundColor: T.blue, fontSize: "14px", fontWeight: 600, color: "#fff", cursor: "pointer", fontFamily: T.font }}>Save Draft</button>
        </div>
      </div>
    </div>
  );
}

const SELECTABLE = new Set(["ASSET", "SUBASSET"]);
const HIERARCHY = new Set(["PLANT", "FLOOR", "AREA", "LINE", "CLASSIFICATION"]);

const DEPTH_ICONS: Array<{ color: string; bg: string; paths: string[] }> = [
  { color: "#6B7280", bg: "#F3F4F6", paths: [
    "M3 21h18", "M5 21V7l8-4v18", "M19 21V11l-6-4",
    "M9 9v.01", "M9 12v.01", "M9 15v.01", "M15 15v.01", "M15 12v.01",
  ] },
  { color: "#6B7280", bg: "#F3F4F6", paths: [
    "M12 2L2 7l10 5 10-5-10-5z", "M2 17l10 5 10-5", "M2 12l10 5 10-5",
  ] },
  { color: "#6B7280", bg: "#F3F4F6", paths: [
    "M12 2L2 7l10 5 10-5-10-5z", "M2 17l10 5 10-5", "M2 12l10 5 10-5",
  ] },
  { color: "#6B7280", bg: "#F3F4F6", paths: [
    "M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z",
  ] },
  { color: "#6B7280", bg: "#F3F4F6", paths: [
    "M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z",
  ] },
];

const CLASSIFICATION_BY_DEPTH: Array<{ color: string; bg: string; svg: React.ReactNode }> = [
  { color: "#6B7280", bg: "#F3F4F6", svg: <><path d="M3 21h18"/><path d="M5 21V7l8-4v18"/><path d="M19 21V11l-6-4"/><path d="M9 9v.01M9 12v.01M9 15v.01M15 15v.01M15 12v.01"/></> },
  { color: "#0E7C77", bg: "#E9F5F4", svg: <><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></> },
  { color: "#0E7C77", bg: "#E9F5F4", svg: <><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></> },
  { color: "#6941C6", bg: "#F2EEFB", svg: <><line x1="6" y1="3" x2="6" y2="15"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/></> },
  { color: "#6941C6", bg: "#F2EEFB", svg: <><line x1="6" y1="3" x2="6" y2="15"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/></> },
];

const ASSET_ICON = { color: "#C4391F", bg: "#FEF3F2", svg: <><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="M3.27 6.96L12 12.01l8.73-5.05"/><path d="M12 22.08V12"/></> };
const SUBASSET_ICON = { color: "#C4391F", bg: "#FEF3F2", svg: <><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></> };

function HierarchyIcon({ type, size = 16, depth = 0 }: { type: string; size?: number; depth?: number }) {
  const boxSize = size + 10;
  const icon = type === "ASSET" ? ASSET_ICON
    : type === "SUBASSET" ? SUBASSET_ICON
    : CLASSIFICATION_BY_DEPTH[Math.min(depth, CLASSIFICATION_BY_DEPTH.length - 1)];
  return (
    <div style={{ width: boxSize, height: boxSize, borderRadius: "8px", backgroundColor: icon.bg, display: "grid", placeItems: "center", flexShrink: 0 }}>
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={icon.color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        {icon.svg}
      </svg>
    </div>
  );
}

interface TreeNodeProps {
  node: AssetOption; depth: number;
  assetTree: { childMap: Map<string, AssetOption[]>; countAssets: (id: string) => number; matchesSearch: (n: AssetOption, q: string) => boolean };
  assetSearch: string; expandedNodes: Set<string>;
  setExpandedNodes: (fn: (prev: Set<string>) => Set<string>) => void;
  selectedAsset: string; onSelect: (id: string) => void;
}

function TreeNode({ node, depth, assetTree, assetSearch, expandedNodes, setExpandedNodes, selectedAsset, onSelect }: TreeNodeProps) {
  const children = (assetTree.childMap.get(node.id) ?? [])
    .filter((c) => !assetSearch || assetTree.matchesSearch(c, assetSearch.toLowerCase()))
    .sort((a, b) => {
      const aIsHierarchy = HIERARCHY.has(a.type) ? 0 : 1;
      const bIsHierarchy = HIERARCHY.has(b.type) ? 0 : 1;
      if (aIsHierarchy !== bIsHierarchy) return aIsHierarchy - bIsHierarchy;
      return a.name.localeCompare(b.name);
    });
  const isAsset = SELECTABLE.has(node.type);
  const isHierarchy = HIERARCHY.has(node.type);
  const hasChildren = children.length > 0;
  const isExpanded = expandedNodes.has(node.id) || !!assetSearch;
  const toggleExpand = () => setExpandedNodes((prev) => { const n = new Set(prev); if (n.has(node.id)) n.delete(node.id); else n.add(node.id); return n; });
  const assetCount = assetTree.countAssets(node.id);
  const subAssetCount = isAsset ? children.length : 0;
  const isSelected = selectedAsset === node.id;

  if (isHierarchy) {
    return (
      <>
        <div onClick={() => { if (hasChildren) toggleExpand(); }} style={{ display: "flex", alignItems: "center", gap: "10px", padding: `10px 14px 10px ${14 + depth * 16}px`, cursor: hasChildren ? "pointer" : "default", borderBottom: "1px solid #F1F0EC" }}>
          {hasChildren && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#6B6F78" strokeWidth="2.5" strokeLinecap="round" style={{ flexShrink: 0, transform: isExpanded ? "rotate(90deg)" : "none", transition: "transform 150ms" }}><polyline points="9 18 15 12 9 6"/></svg>}
          <HierarchyIcon type={node.type} size={16} depth={depth} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: "14px", fontWeight: 600, color: "#1A1D23" }}>{node.name}</div>
          </div>
          {assetCount > 0 && <span style={{ fontSize: "12px", color: "#8A8E96", whiteSpace: "nowrap" }}>{assetCount} assets</span>}
        </div>
        {isExpanded && children.map((child) => (
          <TreeNode key={child.id} node={child} depth={depth + 1} assetTree={assetTree} assetSearch={assetSearch} expandedNodes={expandedNodes} setExpandedNodes={setExpandedNodes} selectedAsset={selectedAsset} onSelect={onSelect} />
        ))}
      </>
    );
  }

  return (
    <>
      <div style={{
        display: "flex", alignItems: "center", gap: "12px",
        padding: `10px 14px 10px ${14 + depth * 16}px`,
        cursor: "pointer",
        backgroundColor: isSelected ? "#EEF2FC" : "#FFFFFF",
        borderLeft: isSelected ? "3px solid #1F4FC4" : "3px solid transparent",
        borderBottom: "1px solid #F4F3F0",
      }}
        onMouseEnter={(e) => { if (!isSelected) (e.currentTarget as HTMLDivElement).style.backgroundColor = "#FAFAF8"; }}
        onMouseLeave={(e) => { (e.currentTarget as HTMLDivElement).style.backgroundColor = isSelected ? "#EEF2FC" : "#FFFFFF"; }}
      >
        <div onClick={() => onSelect(node.id)} style={{ display: "flex", alignItems: "center", gap: "12px", flex: 1, minWidth: 0 }}>
          <HierarchyIcon type={node.type} size={16} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: "14px", fontWeight: 500, color: "#1A1D23", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{node.name}</div>
            <div style={{ fontSize: "12px", color: "#8A8E96" }}>
              {node.tagId ?? ""}{node.tagId && subAssetCount > 0 ? " · " : ""}{subAssetCount > 0 ? `${subAssetCount} sub-asset${subAssetCount !== 1 ? "s" : ""}` : ""}
            </div>
          </div>
        </div>
        {hasChildren && (
          <div onClick={(e) => { e.stopPropagation(); toggleExpand(); }} style={{ display: "flex", alignItems: "center", padding: "4px", cursor: "pointer", borderRadius: "4px" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLDivElement).style.backgroundColor = "#E6E5E1"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLDivElement).style.backgroundColor = "transparent"; }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6B6F78" strokeWidth="2" strokeLinecap="round" style={{ transform: isExpanded ? "rotate(90deg)" : "none", transition: "transform 150ms" }}><polyline points="9 18 15 12 9 6"/></svg>
          </div>
        )}
      </div>
      {isExpanded && (
        <div style={{ borderLeft: `2px solid #E6E5E1`, marginLeft: `${14 + depth * 16 + 18}px` }}>
          {children.map((child) => (
            <TreeNode key={child.id} node={child} depth={0} assetTree={assetTree} assetSearch={assetSearch} expandedNodes={expandedNodes} setExpandedNodes={setExpandedNodes} selectedAsset={selectedAsset} onSelect={onSelect} />
          ))}
        </div>
      )}
    </>
  );
}

export interface EditDraftData {
  id: string;
  title: string;
  description: string;
  activityType: string;
  assignedTo: string;
  selectedAsset: string;
  dueDate: string;
}

export function CreateTaskDialog({ open, onClose, editDraft }: { open: boolean; onClose: () => void; editDraft?: EditDraftData }) {
  const qc = useQueryClient();
  const session = useSession();
  const currentUserId = session.user.id;
  const isEdit = !!editDraft;
  const [title, setTitle] = useState(editDraft?.title ?? "");
  const [formId] = useState(() => editDraft?.id ?? crypto.randomUUID());
  const [description, setDescription] = useState(editDraft?.description ?? "");
  const [activityType, setActivityType] = useState(editDraft?.activityType ?? "PROCEDURE");
  const [assignedTo, setAssignedTo] = useState(editDraft?.assignedTo ?? "");
  const [selectedAsset, setSelectedAsset] = useState(editDraft?.selectedAsset ?? "");
  const [assetSearch, setAssetSearch] = useState("");
  const [assetDropdownOpen, setAssetDropdownOpen] = useState(false);
  const [dueDate, setDueDate] = useState(editDraft?.dueDate || (() => new Date().toISOString().split("T")[0]));
  const [itemsByType, setItemsByType] = useState<Record<string, string[]>>({});
  const selectedItems = itemsByType[activityType] ?? [];
  const setSelectedItems = (items: string[] | ((prev: string[]) => string[])) => {
    setItemsByType((prev) => ({
      ...prev,
      [activityType]: typeof items === "function" ? items(prev[activityType] ?? []) : items,
    }));
  };
  const [itemSearch, setItemSearch] = useState("");
  const [showItemPicker, setShowItemPicker] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [itemSort, setItemSort] = useState("newest");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [showUnsavedDialog, setShowUnsavedDialog] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [userDropOpen, setUserDropOpen] = useState(false);
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set());

  const users = useQuery({ queryKey: ["assignable-users"], queryFn: () => apiFetch<AssignableUser[]>("/activities/assignable-users"), enabled: open });
  const assets = useQuery({ queryKey: ["assets-for-task"], queryFn: () => apiFetch<AssetOption[]>("/activities/assets"), enabled: open });

  const currentType = TYPES.find((t) => t.key === activityType) ?? TYPES[0];
  const itemsQuery = useQuery({
    queryKey: ["items-for-activity", activityType],
    queryFn: () => {
      if (activityType === "PROCEDURE") return apiFetch<ItemOption[]>("/activities/procedures-for-task");
      const lt = currentType.lookupType;
      return apiFetch<{ data: ItemOption[] }>(`/activities/lookup?type=${encodeURIComponent(lt!)}`).then((r) => r.data);
    },
    enabled: open,
  });

  const assetMap = new Map((assets.data ?? []).map((a) => [a.id, a]));
  const selectedAssetObj = selectedAsset ? assetMap.get(selectedAsset) : null;

  const assetTree = useMemo(() => {
    const all = assets.data ?? [];
    const childMap = new Map<string, AssetOption[]>();
    const roots: AssetOption[] = [];
    for (const n of all) {
      if (n.parentId) {
        const list = childMap.get(n.parentId) ?? [];
        list.push(n);
        childMap.set(n.parentId, list);
      } else {
        roots.push(n);
      }
    }
    function countAssets(nodeId: string): number {
      const kids = childMap.get(nodeId) ?? [];
      let c = 0;
      for (const k of kids) {
        if (k.type === "ASSET") c++;
        c += countAssets(k.id);
      }
      return c;
    }
    function matchesSearch(node: AssetOption, q: string): boolean {
      if (node.name.toLowerCase().includes(q) || (node.tagId ?? "").toLowerCase().includes(q)) return true;
      return (childMap.get(node.id) ?? []).some((c) => matchesSearch(c, q));
    }
    return { childMap, roots, countAssets, matchesSearch };
  }, [assets.data]);

  const allItems = useMemo(() => {
    const items = itemsQuery.data ?? [];
    if (!selectedAsset) return items;
    return items.filter((i) => !i.assetId || i.assetId === selectedAsset);
  }, [itemsQuery.data, selectedAsset]);
  const itemMap = useMemo(() => new Map(allItems.map((i) => [i.id, i])), [allItems]);
  const categories = useMemo(() => {
    const cats = new Set<string>();
    allItems.forEach((p) => { if (p.category) cats.add(p.category); });
    return ["All", ...Array.from(cats).sort()];
  }, [allItems]);

  const filteredItems = useMemo(() => {
    let list = allItems;
    if (itemSearch) list = list.filter((p) => p.title.toLowerCase().includes(itemSearch.toLowerCase()));
    if (categoryFilter !== "All") list = list.filter((p) => p.category === categoryFilter);
    if (itemSort === "oldest") list = [...list].reverse();
    if (itemSort === "az") list = [...list].sort((a, b) => a.title.localeCompare(b.title));
    if (itemSort === "za") list = [...list].sort((a, b) => b.title.localeCompare(a.title));
    return list;
  }, [allItems, itemSearch, categoryFilter, itemSort]);

  const allSelectedCount = Object.values(itemsByType).reduce((sum, arr) => sum + arr.length, 0);
  const isDirty = title !== "" || description !== "" || selectedAsset !== "" || assignedTo !== "" || allSelectedCount > 0;

  const create = useMutation({
    mutationFn: (input: Record<string, unknown>) => {
      if (isEdit) {
        return apiFetch(`/activities/${editDraft!.id}`, { method: "PATCH", json: { ...input, _id: editDraft!.id } });
      }
      return apiFetch("/activities", { method: "POST", json: input });
    },
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ["work"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["approvals"] });
      const wasDraft = variables.status === "DRAFT" || variables.saveDraft;
      resetForm();
      onClose();
      if (!wasDraft) {
        setShowToast(true);
        setTimeout(() => setShowToast(false), 2500);
      }
    },
    onError: (err: Error) => setFieldErrors((prev) => ({ ...prev, _form: err?.message ?? "Could not create activity." })),
  });

  function resetForm() {
    setTitle(""); setDescription(""); setActivityType("PROCEDURE"); setAssignedTo("");
    setSelectedAsset(""); setAssetSearch(""); setAssetDropdownOpen(false);
    setSelectedItems([]); setItemSearch(""); setShowItemPicker(false);
    setFieldErrors({}); setShowUnsavedDialog(false);
    setUserSearch(""); setUserDropOpen(false);
  }

  function clearFieldError(field: string) {
    setFieldErrors((prev) => { const n = { ...prev }; delete n[field]; return n; });
  }

  function validate(draft: boolean): boolean {
    const errs: Record<string, string> = {};
    if (!title.trim()) errs.title = "Title is required";
    if (!draft) {
      if (!selectedAsset) errs.asset = "Asset is required";
      if (!dueDate) errs.dueDate = "Scheduled date is required";
      if (!assignedTo) errs.assignedTo = "Assignment is required";
      if (selectedItems.length === 0) errs.items = "Add at least one item";
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  }

  function doSubmit(draft: boolean) {
    if (!validate(draft)) return;
    const asset = selectedAsset ? assetMap.get(selectedAsset) : null;
    if (isEdit) {
      const storedTitle = asset ? `${title.trim()} · ${asset.name}` : title.trim();
      create.mutate({
        _id: editDraft!.id,
        id: formId,
        title: storedTitle,
        description: description.trim() || null,
        dispatchKind: "EXECUTION",
        activityType,
        assignedTo: assignedTo || null,
        linkedAssetId: asset?.id ?? null,
        assetFullPath: asset?.name ?? null,
        dueDate: dueDate || null,
        ...(draft ? { saveDraft: true } : { dispatch: true }),
      });
    } else {
      const storedTitle = asset ? `${title.trim()} · ${asset.name}` : title.trim();
      create.mutate({
        id: formId,
        title: storedTitle,
        description: description.trim() || null,
        dispatchKind: "EXECUTION",
        activityType,
        assignedTo: assignedTo || null,
        linkedAssetId: asset?.id ?? null,
        assetFullPath: asset?.name ?? null,
        dueDate: dueDate || null,
        procedures: Object.entries(itemsByType).flatMap(([type, ids]) => ids.map((id) => ({ sourceTemplateId: id, sourceTemplateType: type }))),
        status: draft ? "DRAFT" : "OPEN",
      });
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    doSubmit(false);
  }

  const tryClose = useCallback(() => {
    if (isDirty) { setShowUnsavedDialog(true); return; }
    resetForm(); onClose();
  }, [isDirty, onClose]);

  const changeType = useCallback((key: string) => {
    setActivityType((prev) => { if (prev !== key) { setShowItemPicker(false); } return key; });
    setItemSearch("");
  }, []);

  if (!open && !showToast) return null;

  const todayStr = new Date().toISOString().split("T")[0];
  const tomorrowStr = (() => { const d = new Date(); d.setDate(d.getDate() + 1); return d.toISOString().split("T")[0]; })();
  const nextWeekStr = (() => { const d = new Date(); d.setDate(d.getDate() + 7); return d.toISOString().split("T")[0]; })();

  const errBorder = (field: string) => fieldErrors[field] ? `1px solid ${T.red}` : `1px solid ${T.inputBorder}`;

  if (!open) return <SuccessToast visible={showToast} />;

  return (
    <>
      <SuccessToast visible={showToast} />
      <div style={{ position: "fixed", inset: 0, zIndex: 5000, display: "flex", justifyContent: "center", paddingTop: "40px", fontFamily: T.font, animation: "fadeIn 200ms ease-out" }}>
        <style>{`@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } } @keyframes slideUp { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }`}</style>
        <div style={{ position: "fixed", inset: 0, backgroundColor: "rgba(0,0,0,0.08)" }} onClick={tryClose} />
        <div onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" style={{
          position: "relative", width: "680px", maxHeight: "calc(100vh - 80px)", backgroundColor: "#FFFFFF",
          borderRadius: "16px", boxShadow: "0 8px 40px rgba(0,0,0,0.18), 0 0 0 1px rgba(0,0,0,0.06)", display: "flex", flexDirection: "column", overflow: "hidden", zIndex: 1,
          animation: "slideUp 300ms ease-out",
        }}>
          {/* Header */}
          <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "22px 26px 18px", borderBottom: `1px solid ${T.divider}` }}>
            <div style={{ width: "40px", height: "40px", borderRadius: "10px", backgroundColor: T.blueTint, display: "grid", placeItems: "center", flexShrink: 0 }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={T.blue} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/><line x1="12" y1="11" x2="12" y2="17"/><line x1="9" y1="14" x2="15" y2="14"/></svg>
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: "20px", fontWeight: 600, color: T.text }}>{isEdit ? "Edit Draft" : "Create Activity"}</div>
              <div style={{ fontSize: "13px", color: T.muted }}>{isEdit ? "Update and dispatch your draft activity." : "Give a job to an operator."}</div>
            </div>
            <button onClick={tryClose} type="button" style={{ width: "36px", height: "36px", border: `1px solid ${T.border}`, borderRadius: "8px", backgroundColor: T.bg, cursor: "pointer", display: "grid", placeItems: "center" }} aria-label="Close">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.muted} strokeWidth="2" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>

          {/* Body */}
          <form onSubmit={handleSubmit} onClick={() => setAssetDropdownOpen(false)} style={{ flex: 1, overflowY: "auto", padding: "22px 26px", display: "flex", flexDirection: "column", gap: "20px" }}>
            {fieldErrors._form && <div style={{ padding: "10px 14px", backgroundColor: T.redTint, border: "1px solid #FECACA", borderRadius: "8px", fontSize: "13px", color: T.red }}>{fieldErrors._form}</div>}

            {/* Block 1: Details */}
            <div style={{ border: `1px solid ${T.border}`, borderRadius: "12px", padding: "18px", display: "flex", flexDirection: "column", gap: "18px" }}>
              <div style={{ fontSize: "14px", fontWeight: 600, color: T.text, fontFamily: T.font }}>Details</div>

              {/* Title */}
              <div>
                <label style={{ fontSize: "13px", fontWeight: 600, color: T.text, display: "block", marginBottom: "7px" }}>Title <span style={{ color: T.red }}>*</span></label>
                <div style={{ position: "relative" }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.faint} strokeWidth="1.6" strokeLinecap="round" style={{ position: "absolute", left: "12px", top: "13px" }}><path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/></svg>
                  <input value={title} onChange={(e) => { setTitle(e.target.value); clearFieldError("title"); }} placeholder="e.g. Morning line check" autoFocus style={{ width: "100%", height: "42px", border: errBorder("title"), borderRadius: "8px", padding: "0 12px 0 36px", fontSize: "14px", color: T.text, fontFamily: T.font, boxSizing: "border-box" }} />
                </div>
                {fieldErrors.title && <div style={{ fontSize: "12px", color: T.red, marginTop: "4px" }}>{fieldErrors.title}</div>}
              </div>

              {/* Asset - hierarchical tree picker */}
              <div onClick={(e) => e.stopPropagation()}>
                <label style={{ fontSize: "13px", fontWeight: 600, color: T.text, display: "block", marginBottom: "7px" }}>Asset <span style={{ color: T.red }}>*</span></label>
                {selectedAssetObj && !assetDropdownOpen ? (
                  <div onClick={() => { setAssetDropdownOpen(true); setAssetSearch(""); }} style={{
                    width: "100%", height: "42px", border: errBorder("asset"), borderRadius: "8px",
                    padding: "0 36px 0 12px", fontSize: "14px", color: T.text, fontFamily: T.font,
                    boxSizing: "border-box", display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", backgroundColor: T.bg,
                  }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.blue} strokeWidth="1.6" strokeLinecap="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>
                    <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{selectedAssetObj.name}{selectedAssetObj.tagId ? ` (${selectedAssetObj.tagId})` : ""}</span>
                    <button type="button" onClick={(e) => { e.stopPropagation(); setSelectedAsset(""); setAssetSearch(""); }} style={{ width: "20px", height: "20px", border: "none", backgroundColor: "transparent", cursor: "pointer", display: "grid", placeItems: "center", borderRadius: "50%", color: T.muted, padding: 0 }} aria-label="Clear asset">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                    </button>
                  </div>
                ) : !assetDropdownOpen ? (
                  <div onClick={() => { setAssetDropdownOpen(true); setAssetSearch(""); }} style={{
                    width: "100%", height: "42px", border: errBorder("asset"), borderRadius: "8px",
                    padding: "0 12px", fontSize: "14px", color: T.faint, fontFamily: T.font,
                    boxSizing: "border-box", display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", backgroundColor: "#fff",
                  }}>
                    <span>Select an asset</span>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={T.muted} strokeWidth="2" strokeLinecap="round" style={{ marginLeft: "auto" }}><path d="M6 9l6 6 6-6"/></svg>
                  </div>
                ) : (
                  <>
                    <div style={{ position: "relative", marginBottom: "8px" }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={T.faint} strokeWidth="1.6" strokeLinecap="round" style={{ position: "absolute", left: "10px", top: "12px", zIndex: 1 }}><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                      <input autoFocus value={assetSearch} onChange={(e) => { setAssetSearch(e.target.value); clearFieldError("asset"); }} placeholder="Search by name or tag ID" style={{ width: "100%", height: "42px", border: `1px solid ${T.blue}`, borderRadius: "8px", padding: "0 64px 0 32px", fontSize: "14px", color: T.text, fontFamily: T.font, boxSizing: "border-box", outline: "none", boxShadow: `0 0 0 2px ${T.blue}20` }} />
                      <span style={{ position: "absolute", right: "30px", top: "8px" }}><MicButton size={16} onResult={(t) => { setAssetSearch(t); clearFieldError("asset"); }} /></span>
                      <button type="button" onClick={() => setAssetDropdownOpen(false)} style={{ position: "absolute", right: "8px", top: "10px", width: "22px", height: "22px", border: "none", backgroundColor: "transparent", cursor: "pointer", display: "grid", placeItems: "center", borderRadius: "50%", color: T.muted, padding: 0 }} aria-label="Close"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
                    </div>
                    {assetDropdownOpen && (
                      <div style={{ border: `1px solid ${T.border}`, borderRadius: "10px", maxHeight: "280px", overflowY: "auto" }}>
                        {assetTree.roots.length === 0 ? (
                          <div style={{ padding: "16px", fontSize: "13px", color: T.faint, textAlign: "center" }}>No assets found</div>
                        ) : (
                          assetTree.roots.filter((r) => !assetSearch || assetTree.matchesSearch(r, assetSearch.toLowerCase())).map((root) => (
                            <TreeNode key={root.id} node={root} depth={0} assetTree={assetTree} assetSearch={assetSearch} expandedNodes={expandedNodes} setExpandedNodes={setExpandedNodes} selectedAsset={selectedAsset} onSelect={(id) => { setSelectedAsset(id); setAssetDropdownOpen(false); setAssetSearch(""); clearFieldError("asset"); }} />
                          ))
                        )}
                      </div>
                    )}
                  </>
                )}
                {fieldErrors.asset && <div style={{ fontSize: "12px", color: T.red, marginTop: "4px" }}>{fieldErrors.asset}</div>}
              </div>

              {/* Description */}
              <div>
                <label style={{ fontSize: "13px", fontWeight: 600, color: T.text, display: "block", marginBottom: "7px" }}>Description</label>
                <textarea value={description} onChange={(e) => { setDescription(e.target.value.slice(0, 500)); clearFieldError("description"); }} placeholder="Details the assignee needs to do the work" rows={5} style={{ width: "100%", border: errBorder("description"), borderRadius: "8px", padding: "10px 12px", fontSize: "14px", color: T.text, fontFamily: T.font, resize: "none", boxSizing: "border-box" }} />
                {fieldErrors.description && <div style={{ fontSize: "12px", color: T.red, marginTop: "4px" }}>{fieldErrors.description}</div>}
              </div>
            </div>

            {/* Activity Type block */}
            <div style={{ border: `1px solid ${T.border}`, borderRadius: "12px", padding: "18px", display: "flex", flexDirection: "column", gap: "14px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontSize: "14px", fontWeight: 600, color: T.text, fontFamily: T.font }}>Category <span style={{ color: T.red }}>*</span></div>
                  <div style={{ fontSize: "12px", color: T.muted, fontFamily: T.font }}>The operator works through them in this order</div>
                </div>
                {(() => {
                  const canAdd = title.trim() !== "" && selectedAsset !== "";
                  return (
                    <button type="button" onClick={() => { if (canAdd) setShowItemPicker(true); }} disabled={!canAdd} style={{
                      display: "flex", alignItems: "center", gap: "5px", height: "32px", padding: "0 14px",
                      border: canAdd ? `1px solid ${T.blue}` : `1px solid ${T.inputBorder}`, borderRadius: "8px",
                      backgroundColor: canAdd ? T.blue : "#E8E7E3",
                      color: canAdd ? "#fff" : T.faint, fontSize: "12px", fontWeight: 600,
                      cursor: canAdd ? "pointer" : "not-allowed", fontFamily: T.font, opacity: canAdd ? 1 : 0.7,
                    }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                      {currentType.label}s
                    </button>
                  );
                })()}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: "8px" }}>
                {TYPES.map((t) => {
                  const sel = activityType === t.key;
                  const typeItemCount = (itemsByType[t.key] ?? []).length;
                  const disabled = !!("comingSoon" in t && t.comingSoon);
                  return (
                    <button key={t.key} type="button" onClick={() => { if (!disabled) { changeType(t.key); if (sel && title.trim() && selectedAsset) setShowItemPicker(true); } }} aria-pressed={sel} disabled={disabled} style={{
                      padding: "10px", border: sel ? `1.5px solid ${T.blue}` : `1px solid ${T.border}`,
                      borderRadius: "10px", backgroundColor: sel ? T.blueSelected : T.bg,
                      cursor: disabled ? "not-allowed" : "pointer",
                      opacity: disabled ? 0.5 : 1,
                      display: "flex", flexDirection: "column", gap: "6px", textAlign: "left", position: "relative",
                      transition: "border-color 150ms",
                    }}>
                      {sel && (
                        <div style={{ position: "absolute", top: "6px", right: "6px", width: "18px", height: "18px", borderRadius: "50%", backgroundColor: T.blue, display: "grid", placeItems: "center" }}>
                          <svg width="10" height="10" viewBox="0 0 12 12" fill="none"><path d="M2.5 6l3 3 5-5" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
                        </div>
                      )}
                      {typeItemCount > 0 && !sel && (
                        <div style={{ position: "absolute", top: "6px", right: "6px", width: "18px", height: "18px", borderRadius: "50%", backgroundColor: t.color, display: "grid", placeItems: "center" }}>
                          <span style={{ fontSize: "10px", fontWeight: 700, color: "#fff" }}>{typeItemCount}</span>
                        </div>
                      )}
                      <div style={{ width: "32px", height: "32px", borderRadius: "8px", backgroundColor: t.bg, display: "grid", placeItems: "center" }}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={t.color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{t.icon}</svg>
                      </div>
                      <div style={{ fontSize: "13px", fontWeight: 600, color: T.text, fontFamily: T.font }}>{t.label}</div>
                    </button>
                  );
                })}
              </div>

              {/* Selected items display */}
              {selectedItems.length > 0 && (
                <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginTop: "4px" }}>
                  <div style={{ fontSize: "12px", fontWeight: 600, color: T.muted }}>{selectedItems.length} item{selectedItems.length !== 1 ? "s" : ""} added</div>
                  {selectedItems.map((id) => {
                    const item = itemMap.get(id);
                    return (
                      <div key={id} style={{ display: "flex", alignItems: "center", gap: "12px", padding: "10px 14px", border: `1px solid ${T.border}`, borderRadius: "10px", backgroundColor: T.bg }}>
                        <div style={{ width: "32px", height: "32px", borderRadius: "8px", backgroundColor: currentType.bg, display: "grid", placeItems: "center", flexShrink: 0 }}>
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={currentType.color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{currentType.icon}</svg>
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: "14px", fontWeight: 600, color: T.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontFamily: T.font }}>{item?.title ?? id}</div>
                          <div style={{ fontSize: "12px", color: T.muted, fontFamily: T.font }}>{item?.category ? `${item.category} - ` : ""}{currentType.label}</div>
                        </div>
                        <button type="button" onClick={() => setSelectedItems((prev) => prev.filter((x) => x !== id))} style={{ width: "32px", height: "32px", border: `1.5px solid ${T.red}`, backgroundColor: T.redTint, cursor: "pointer", display: "grid", placeItems: "center", borderRadius: "8px", color: T.red, padding: 0, flexShrink: 0 }} aria-label="Remove">
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Default message when no items and picker not open */}
              {selectedItems.length === 0 && !showItemPicker && (
                <div style={{ borderTop: `1px solid ${T.divider}`, paddingTop: "16px", textAlign: "center", padding: "20px 16px" }}>
                  <div style={{ fontSize: "13px", color: fieldErrors.items ? T.red : T.faint, fontFamily: T.font }}>{fieldErrors.items ? fieldErrors.items : selectedAsset ? <>Click <strong style={{ color: T.blue }}>{currentType.label}s</strong> to browse and add {currentType.label.toLowerCase()}s to this activity.</> : `Select an asset first. Only its ${currentType.label.toLowerCase()}s can be added.`}</div>
                </div>
              )}

              {/* Item picker bottom sheet (portal) */}
              {showItemPicker && (() => {
                const available = filteredItems.filter((p) => !selectedItems.includes(p.id));
                const assetName = selectedAssetObj?.name ?? "";
                document.body.style.overflow = "hidden";
                const cleanup = () => { document.body.style.overflow = ""; };
                return createPortal(
                  <div style={{ position: "fixed", inset: 0, zIndex: 10000, display: "flex", alignItems: "flex-end", justifyContent: "center" }} onClick={() => { cleanup(); setShowItemPicker(false); }}>
                    <div style={{ position: "absolute", inset: 0, backgroundColor: "rgba(0,0,0,0.4)", backdropFilter: "blur(2px)" }} />
                    <div onClick={(e) => e.stopPropagation()} style={{
                      position: "relative", width: "100%", maxWidth: "680px", maxHeight: "85vh",
                      backgroundColor: "#fff", borderRadius: "20px 20px 0 0",
                      boxShadow: "0 -8px 40px rgba(0,0,0,0.15)",
                      display: "flex", flexDirection: "column",
                      animation: "sheetUp 300ms ease-out",
                    }}>
                      <style>{`@keyframes sheetUp { from { transform: translateY(100%); } to { transform: translateY(0); } }`}</style>
                      {/* Handle bar */}
                      <div style={{ display: "flex", justifyContent: "center", padding: "10px 0 4px" }}>
                        <div style={{ width: "36px", height: "4px", borderRadius: "2px", backgroundColor: "#D1D5DB" }} />
                      </div>
                      {/* Header */}
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", padding: "8px 20px 14px" }}>
                        <div>
                          <div style={{ fontSize: "18px", fontWeight: 700, color: T.text, fontFamily: T.font }}>{currentType.label}s</div>
                          {assetName && <div style={{ fontSize: "13px", color: T.muted, fontFamily: T.font }}>For {assetName}</div>}
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                          {selectedItems.length > 0 && (
                            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                              <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", padding: "4px 10px", borderRadius: "99px", fontSize: "12px", fontWeight: 600, backgroundColor: "#DCFCE7", color: "#16A34A" }}>
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#16A34A" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5"/></svg>
                                {selectedItems.length} selected
                              </span>
                              <button type="button" onClick={() => { document.body.style.overflow = ""; setShowItemPicker(false); }} style={{ fontSize: "12px", fontWeight: 600, color: T.blue, backgroundColor: "transparent", border: "none", cursor: "pointer", fontFamily: T.font, textDecoration: "underline" }}>
                                View all
                              </button>
                            </div>
                          )}
                          <button type="button" onClick={() => { document.body.style.overflow = ""; setShowItemPicker(false); }} style={{ width: "32px", height: "32px", border: `1px solid ${T.border}`, borderRadius: "50%", backgroundColor: "#fff", cursor: "pointer", display: "grid", placeItems: "center" }} aria-label="Close">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={T.muted} strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                          </button>
                        </div>
                      </div>
                      {/* Search */}
                      <div style={{ padding: "0 20px 10px", position: "relative" }}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.faint} strokeWidth="1.6" strokeLinecap="round" style={{ position: "absolute", left: "30px", top: "10px" }}><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                        <input value={itemSearch} onChange={(e) => setItemSearch(e.target.value)} placeholder={`Search ${currentType.label.toLowerCase()}s by name`} style={{ width: "100%", height: "40px", border: `1px solid ${T.inputBorder}`, borderRadius: "10px", padding: "0 40px 0 40px", fontSize: "14px", color: T.text, fontFamily: T.font, boxSizing: "border-box" }} />
                        <span style={{ position: "absolute", right: "24px", top: "4px" }}><MicButton size={14} onResult={(t) => setItemSearch(t)} /></span>
                      </div>
                      {/* Filters */}
                      <div style={{ display: "flex", gap: "8px", padding: "0 20px 10px", flexWrap: "wrap" }}>
                        <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} style={{ height: "32px", border: `1px solid ${T.inputBorder}`, borderRadius: "8px", padding: "0 10px", fontSize: "13px", color: T.textSec, fontFamily: T.font, backgroundColor: "#fff", cursor: "pointer" }}>
                          {categories.map((c) => <option key={c} value={c}>{c === "All" ? "Category  All" : c}</option>)}
                        </select>
                        <select value={itemSort} onChange={(e) => setItemSort(e.target.value)} style={{ height: "32px", border: `1px solid ${T.inputBorder}`, borderRadius: "8px", padding: "0 10px", fontSize: "13px", color: T.textSec, fontFamily: T.font, backgroundColor: "#fff", cursor: "pointer" }}>
                          <option value="newest">Sort  Newest</option><option value="oldest">Sort  Oldest</option><option value="az">Sort  A-Z</option>
                        </select>
                      </div>
                      {/* Asset heading */}
                      {assetName && (
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px 20px", borderTop: `1px solid ${T.divider}`, borderBottom: `1px solid ${T.divider}`, backgroundColor: "#FAFAF8" }}>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#0E7C77" strokeWidth="1.6" strokeLinecap="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>
                          <span style={{ fontSize: "13px", fontWeight: 600, color: T.textSec, fontFamily: T.font }}>{currentType.label}s on {assetName}</span>
                          <span style={{ marginLeft: "auto", width: "22px", height: "22px", borderRadius: "50%", backgroundColor: T.blue, color: "#fff", display: "grid", placeItems: "center", fontSize: "11px", fontWeight: 700 }}>{available.length}</span>
                        </div>
                      )}
                      {/* List */}
                      <div style={{ flex: 1, overflowY: "auto", padding: "0" }}>
                        {filteredItems.length === 0 && <div style={{ padding: "24px", fontSize: "14px", color: T.faint, textAlign: "center" }}>{itemsQuery.isPending ? "Loading..." : `No ${currentType.label.toLowerCase()}s found.`}</div>}
                        {filteredItems.slice(0, 50).map((p, i) => {
                          const isAdded = selectedItems.includes(p.id);
                          return (
                            <div key={p.id} style={{ display: "flex", alignItems: "flex-start", gap: "12px", padding: "14px 20px", borderTop: i > 0 ? `1px solid ${T.rowDivider}` : "none", backgroundColor: isAdded ? "#F0F7FF" : "#fff" }}>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ fontSize: "15px", fontWeight: 600, color: T.text, fontFamily: T.font }}>{p.title}</div>
                                <div style={{ fontSize: "12px", color: T.muted, fontFamily: T.font, marginTop: "3px" }}>{p.category ? `${p.category} · ` : ""}{assetName}</div>
                                <div style={{ fontSize: "11px", color: T.faint, fontFamily: T.font, marginTop: "2px" }}>Created {new Date(p.updatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</div>
                              </div>
                              {isAdded ? (
                                <button type="button" onClick={() => setSelectedItems((prev) => prev.filter((id) => id !== p.id))} style={{ width: "36px", height: "36px", border: "1.5px solid #FECACA", backgroundColor: "#FEF2F2", borderRadius: "10px", cursor: "pointer", display: "grid", placeItems: "center", flexShrink: 0, marginTop: "4px" }} aria-label="Remove">
                                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#DC2626" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                                </button>
                              ) : (
                                <button type="button" onClick={() => setSelectedItems((prev) => [...prev, p.id])} style={{ width: "36px", height: "36px", border: "none", backgroundColor: T.blue, borderRadius: "10px", cursor: "pointer", display: "grid", placeItems: "center", flexShrink: 0, marginTop: "4px" }} aria-label="Add">
                                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                      {/* Done button */}
                      <div style={{ padding: "12px 20px 20px", borderTop: `1px solid ${T.divider}` }}>
                        <button type="button" onClick={() => { document.body.style.overflow = ""; setShowItemPicker(false); }} style={{ width: "100%", height: "48px", backgroundColor: T.blue, color: "#fff", border: "none", borderRadius: "12px", fontSize: "16px", fontWeight: 600, cursor: "pointer", fontFamily: T.font }}>
                          Done
                        </button>
                      </div>
                    </div>
                  </div>,
                  document.body,
                );
              })()}
            </div>

            {/* Block 2: When */}
            <div style={{ border: `1px solid ${T.border}`, borderRadius: "12px", padding: "18px", display: "flex", flexDirection: "column", gap: "14px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ fontSize: "14px", fontWeight: 600, color: T.text, fontFamily: T.font }}>When</div>
                <div style={{ fontSize: "11px", color: T.faint, fontFamily: T.font }}>
                  Actual: {new Date().toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}, {new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
                </div>
              </div>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "10px" }}>
                  <div style={{ width: "28px", height: "28px", borderRadius: "8px", backgroundColor: "#FDF3E4", display: "grid", placeItems: "center", flexShrink: 0 }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#8A4B08" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                  </div>
                  <label style={{ fontSize: "13px", fontWeight: 600, color: T.text }}>Scheduled Date <span style={{ color: T.red }}>*</span></label>
                  {dueDate && (
                    <span style={{ marginLeft: "auto", fontSize: "12px", color: T.blue, fontWeight: 500, fontFamily: T.font }}>
                      {new Date(dueDate + "T00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}
                    </span>
                  )}
                </div>
                <div style={{ display: "flex", gap: "8px", marginBottom: "10px" }}>
                  <div style={{ flex: 1, position: "relative" }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={T.faint} strokeWidth="1.6" strokeLinecap="round" style={{ position: "absolute", left: "10px", top: "13px", pointerEvents: "none" }}><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                    <input type="date" value={dueDate} min={todayStr} onChange={(e) => { setDueDate(e.target.value); clearFieldError("dueDate"); }}
                      style={{ width: "100%", height: "42px", border: errBorder("dueDate"), borderRadius: "10px", padding: "0 12px 0 32px", fontSize: "14px", color: T.text, fontFamily: T.font, boxSizing: "border-box", cursor: "pointer", backgroundColor: "#fff" }} />
                  </div>
                  <div style={{ position: "relative" }}>
                    <input type="text" placeholder="or type: 25 Dec 2026" value={dueDate ? new Date(dueDate + "T00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : ""}
                      onChange={(e) => {
                        const v = e.target.value.trim();
                        const parsed = new Date(v);
                        if (!isNaN(parsed.getTime()) && parsed.getFullYear() > 2000) { setDueDate(parsed.toISOString().split("T")[0]); clearFieldError("dueDate"); }
                      }}
                      style={{ width: "180px", height: "42px", border: `1px solid ${T.inputBorder}`, borderRadius: "10px", padding: "0 12px", fontSize: "13px", color: T.text, fontFamily: T.font, boxSizing: "border-box", backgroundColor: "#fff" }} />
                  </div>
                </div>
                {fieldErrors.dueDate && <div style={{ fontSize: "12px", color: T.red, marginTop: "4px" }}>{fieldErrors.dueDate}</div>}
                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                  {[
                    { label: "Today", val: todayStr, icon: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM12 6v6l4 2" },
                    { label: "Tomorrow", val: tomorrowStr, icon: "M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" },
                    { label: "+3 Days", val: (() => { const dd = new Date(); dd.setDate(dd.getDate() + 3); return dd.toISOString().split("T")[0]; })(), icon: "" },
                    { label: "+1 Week", val: nextWeekStr, icon: "" },
                    { label: "+2 Weeks", val: (() => { const dd = new Date(); dd.setDate(dd.getDate() + 14); return dd.toISOString().split("T")[0]; })(), icon: "" },
                    { label: "+1 Month", val: (() => { const dd = new Date(); dd.setMonth(dd.getMonth() + 1); return dd.toISOString().split("T")[0]; })(), icon: "" },
                  ].map((q) => {
                    const sel = dueDate === q.val;
                    return (
                      <button key={q.label} type="button" onClick={() => { setDueDate(q.val); clearFieldError("dueDate"); }} style={{
                        height: "32px", padding: "0 14px", borderRadius: "99px", fontSize: "12px", fontWeight: 500, cursor: "pointer", fontFamily: T.font,
                        border: sel ? `1.5px solid ${T.blue}` : `1px solid ${T.border}`,
                        backgroundColor: sel ? T.blueTint : "#FFFFFF",
                        color: sel ? T.blue : T.textSec,
                        display: "inline-flex", alignItems: "center", gap: "5px",
                        transition: "all 200ms ease",
                        boxShadow: sel ? `0 0 0 2px ${T.blue}15` : "none",
                      }}>
                        {q.icon && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={q.icon}/></svg>}
                        {q.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Block 3: Assigned To */}
            {(() => {
              const selectedUser = (users.data ?? []).find((u) => u.id === assignedTo);
              const isDisabled = (u: AssignableUser) => u.role === "ORG_ADMIN" || u.id === currentUserId;
              const filteredUsers = (users.data ?? []).filter((u) => {
                if (!userSearch) return true;
                const q = userSearch.toLowerCase();
                return u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || u.role.toLowerCase().includes(q);
              });
              return (
                <div style={{ border: `1px solid ${T.border}`, borderRadius: "12px", padding: "18px", display: "flex", flexDirection: "column", gap: "14px" }} onClick={(e) => e.stopPropagation()}>
                  <div style={{ fontSize: "14px", fontWeight: 600, color: T.text, fontFamily: T.font }}>Assign to <span style={{ color: T.red }}>*</span></div>
                  <div>
                    <div style={{ position: "relative" }}>
                      {selectedUser && !userDropOpen ? (
                        <div onClick={() => { setUserDropOpen(true); setUserSearch(""); }} style={{ width: "100%", height: "42px", border: errBorder("assignedTo"), borderRadius: "8px", padding: "0 36px 0 12px", fontSize: "14px", color: T.text, fontFamily: T.font, boxSizing: "border-box", display: "flex", alignItems: "center", gap: "10px", cursor: "pointer", backgroundColor: T.bg }}>
                          <span style={{ width: "26px", height: "26px", borderRadius: "50%", display: "grid", placeItems: "center", fontSize: "10px", fontWeight: 600, backgroundColor: getInitials(selectedUser.name).bg, color: getInitials(selectedUser.name).color, flexShrink: 0 }}>{getInitials(selectedUser.name).text}</span>
                          <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{selectedUser.name}</span>
                          <span style={{ padding: "1px 6px", borderRadius: "99px", fontSize: "10px", fontWeight: 600, backgroundColor: (ROLE_COLORS[selectedUser.role] ?? ROLE_COLORS.OPERATOR).bg, color: (ROLE_COLORS[selectedUser.role] ?? ROLE_COLORS.OPERATOR).color }}>{selectedUser.role}</span>
                          <button type="button" onClick={(e) => { e.stopPropagation(); setAssignedTo(""); }} style={{ width: "20px", height: "20px", border: "none", backgroundColor: "transparent", cursor: "pointer", display: "grid", placeItems: "center", borderRadius: "50%", color: T.muted, padding: 0 }} aria-label="Clear"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
                        </div>
                      ) : (
                        <div onClick={() => setUserDropOpen(true)} style={{
                          width: "100%", height: "42px", border: errBorder("assignedTo"), borderRadius: "8px",
                          padding: "0 12px", fontSize: "14px", color: T.faint, fontFamily: T.font,
                          boxSizing: "border-box", display: "flex", alignItems: "center", cursor: "pointer", backgroundColor: "#fff",
                        }}>
                          <span style={{ flex: 1 }}>Select a person</span>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={T.muted} strokeWidth="2" strokeLinecap="round"><path d="M9 18l6-6-6-6"/></svg>
                        </div>
                      )}
                    </div>
                    {fieldErrors.assignedTo && <div style={{ fontSize: "12px", color: T.red, marginTop: "4px" }}>{fieldErrors.assignedTo}</div>}
                  </div>
                </div>
              );
            })()}
          </form>

          {/* User picker bottom sheet */}
          {userDropOpen && (() => {
            const q = userSearch.toLowerCase();
            const list = (users.data ?? []).filter((u: any) => !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || u.role.toLowerCase().includes(q));
            const isDisabled = (u: AssignableUser) => u.role === "ORG_ADMIN" || u.id === currentUserId;
            document.body.style.overflow = "hidden";
            return createPortal(
              <div style={{ position: "fixed", inset: 0, zIndex: 10000, display: "flex", alignItems: "flex-end", justifyContent: "center" }} onClick={() => { document.body.style.overflow = ""; setUserDropOpen(false); }}>
                <div style={{ position: "absolute", inset: 0, backgroundColor: "rgba(0,0,0,0.4)", backdropFilter: "blur(2px)" }} />
                <div onClick={(e) => e.stopPropagation()} style={{
                  position: "relative", width: "100%", maxWidth: "680px", maxHeight: "80vh",
                  backgroundColor: "#fff", borderRadius: "20px 20px 0 0",
                  boxShadow: "0 -8px 40px rgba(0,0,0,0.15)", display: "flex", flexDirection: "column",
                  animation: "sheetUp 300ms ease-out",
                }}>
                  <style>{`@keyframes sheetUp { from { transform: translateY(100%); } to { transform: translateY(0); } }`}</style>
                  <div style={{ display: "flex", justifyContent: "center", padding: "10px 0 4px" }}>
                    <div style={{ width: "36px", height: "4px", borderRadius: "2px", backgroundColor: "#D1D5DB" }} />
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 20px 14px" }}>
                    <div>
                      <div style={{ fontSize: "18px", fontWeight: 700, color: T.text, fontFamily: T.font }}>Select a person</div>
                      <div style={{ fontSize: "13px", color: T.muted, fontFamily: T.font }}>{list.length} people</div>
                    </div>
                    <button type="button" onClick={() => setUserDropOpen(false)} style={{ width: "32px", height: "32px", border: `1px solid ${T.border}`, borderRadius: "50%", backgroundColor: "#fff", cursor: "pointer", display: "grid", placeItems: "center" }} aria-label="Close">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={T.muted} strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                    </button>
                  </div>
                  <div style={{ padding: "0 20px 10px", position: "relative" }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.faint} strokeWidth="1.6" strokeLinecap="round" style={{ position: "absolute", left: "30px", top: "10px" }}><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                    <input autoFocus value={userSearch} onChange={(e) => setUserSearch(e.target.value)} placeholder="Search by name, email or role" style={{ width: "100%", height: "40px", border: `1px solid ${T.inputBorder}`, borderRadius: "10px", padding: "0 40px 0 40px", fontSize: "14px", color: T.text, fontFamily: T.font, boxSizing: "border-box" }} />
                    <span style={{ position: "absolute", right: "24px", top: "4px" }}><MicButton size={14} onResult={(t) => setUserSearch(t)} /></span>
                  </div>
                  <div style={{ flex: 1, overflowY: "auto" }}>
                    {list.length === 0 && <div style={{ padding: "24px", fontSize: "14px", color: T.faint, textAlign: "center" }}>No users found</div>}
                    {list.map((u: any, i: number) => {
                      const ini = getInitials(u.name);
                      const disabled = isDisabled(u);
                      const rc = ROLE_COLORS[u.role] ?? ROLE_COLORS.OPERATOR;
                      const isSel = assignedTo === u.id;
                      return (
                        <div key={u.id} onClick={() => { if (!disabled) { setAssignedTo(u.id); setUserDropOpen(false); setUserSearch(""); clearFieldError("assignedTo"); } }}
                          style={{ display: "flex", alignItems: "center", gap: "12px", padding: "12px 20px", cursor: disabled ? "not-allowed" : "pointer", borderTop: i > 0 ? `1px solid ${T.rowDivider}` : "none", backgroundColor: isSel ? T.blueTint : "#fff", opacity: disabled ? 0.45 : 1 }}
                          onMouseEnter={(e) => { if (!disabled && !isSel) (e.currentTarget as HTMLDivElement).style.backgroundColor = "#FAFAF8"; }}
                          onMouseLeave={(e) => { (e.currentTarget as HTMLDivElement).style.backgroundColor = isSel ? T.blueTint : "#fff"; }}
                        >
                          <span style={{ width: "36px", height: "36px", borderRadius: "50%", display: "grid", placeItems: "center", fontSize: "12px", fontWeight: 600, backgroundColor: ini.bg, color: ini.color, flexShrink: 0 }}>{ini.text}</span>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: "15px", fontWeight: 500, color: T.text, fontFamily: T.font }}>{u.name}</div>
                            <div style={{ fontSize: "12px", color: T.muted, fontFamily: T.font }}>{u.email}</div>
                          </div>
                          <span style={{ padding: "3px 10px", borderRadius: "99px", fontSize: "11px", fontWeight: 600, backgroundColor: rc.bg, color: rc.color, whiteSpace: "nowrap" }}>{u.role === "ORG_ADMIN" ? "Admin" : u.role === "SUPERVISOR" ? "Supervisor" : u.role === "OPERATOR" ? "Operator" : u.role}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>,
              document.body,
            );
          })()}

          {/* Footer */}
          <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: "12px", padding: "16px 26px", borderTop: `1px solid ${T.divider}`, backgroundColor: "#FFFFFF", flexShrink: 0 }}>
            <button type="button" onClick={() => { if (validate(true)) doSubmit(true); }} disabled={create.isPending} style={{
              height: "42px", padding: "0 24px", border: `1px solid ${T.inputBorder}`, borderRadius: "8px",
              backgroundColor: "#F5F5F3", fontSize: "14px", fontWeight: 600, color: T.textSec, cursor: "pointer",
              fontFamily: T.font, minWidth: "140px", opacity: create.isPending ? 0.7 : 1,
            }}>
              {isEdit ? "Save" : "Save Draft"}
            </button>
            <button type="submit" onClick={handleSubmit} disabled={create.isPending} style={{
              height: "42px", padding: "0 24px", border: "none", borderRadius: "8px",
              backgroundColor: T.blue, color: "#fff", fontSize: "14px", fontWeight: 600, cursor: "pointer",
              fontFamily: T.font, minWidth: "140px", opacity: create.isPending ? 0.7 : 1,
            }}>
              {create.isPending ? (isEdit ? "Dispatching..." : "Creating...") : (isEdit ? "Dispatch Activity" : "Create Activity")}
            </button>
          </div>
        </div>
      </div>
      {showUnsavedDialog && createPortal(
        <UnsavedDialog
          onSaveDraft={() => { setShowUnsavedDialog(false); doSubmit(true); }}
          onDiscard={() => { setShowUnsavedDialog(false); resetForm(); onClose(); }}
          onKeepEditing={() => setShowUnsavedDialog(false)}
        />,
        document.body,
      )}
    </>
  );
}
