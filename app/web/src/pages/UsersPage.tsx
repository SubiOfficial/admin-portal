import { Text, makeStyles, Spinner } from "@fluentui/react-components";
import { useState, useMemo } from "react";
import { useOrgUsers, useUserStats } from "@/lib/api/org-admin";
import { useInvitations, useResendInvitation, useRevokeInvitation } from "@/lib/api/invitations";
import { useSession } from "@/lib/auth/session";
import { InviteUserModal } from "@/components/InviteUserModal";

const T = {
  text: "#1A1D23", textSec: "#3A3F4A", textMuted: "#6B6F78", textFaint: "#8A8E96",
  blue: "#1F4FC4", blueTint: "#EEF2FC", green: "#2D7A3E", greenTint: "#EAF5EC",
  red: "#B42335", redTint: "#FCEDEE", amber: "#D97A2B", amberTint: "#FDF5EC",
  teal: "#1A5C57", tealBg: "#1A5C57",
  border: "#E6E5E1", divider: "#EFEEEA", warmBg: "#F9F8F5",
  font: "'IBM Plex Sans', -apple-system, sans-serif",
} as const;

const STATUS_STYLE: Record<string, { bg: string; color: string; label: string }> = {
  ACTIVE: { bg: T.greenTint, color: T.green, label: "Active" },
  INVITED: { bg: T.blueTint, color: T.blue, label: "Invited" },
  SUSPENDED: { bg: T.redTint, color: T.red, label: "Suspended" },
  DEACTIVATED: { bg: "#F4F3F0", color: T.textMuted, label: "Deactivated" },
  OFFBOARDING: { bg: T.amberTint, color: T.amber, label: "Offboarding" },
};

const INV_STATUS_STYLE: Record<string, { bg: string; color: string; label: string }> = {
  PENDING: { bg: T.amberTint, color: T.amber, label: "Pending" },
  SENT: { bg: T.blueTint, color: T.blue, label: "Sent" },
  ACCEPTED: { bg: T.greenTint, color: T.green, label: "Accepted" },
  EXPIRED: { bg: "#F4F3F0", color: T.textMuted, label: "Expired" },
  REVOKED: { bg: T.redTint, color: T.red, label: "Revoked" },
};

function roleName(r: string) {
  return r === "ORG_ADMIN" ? "Org admin" : r.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).replace(/\B\w+/g, (m) => m.toLowerCase());
}

function formatDate(d: string | null) {
  if (!d) return "Never";
  const dt = new Date(d);
  const day = dt.getDate();
  const mon = dt.toLocaleString("en-GB", { month: "short" });
  const yr = dt.getFullYear();
  const h = dt.getHours().toString().padStart(2, "0");
  const m = dt.getMinutes().toString().padStart(2, "0");
  return `${day} ${mon} ${yr}, ${h}:${m}`;
}

function getInitials(firstName: string | null, lastName: string | null, email: string): string {
  if (firstName) return ((firstName[0] ?? "") + (lastName?.[0] ?? "")).toUpperCase();
  const parts = email.split("@")[0].replace(/[._]/g, " ").trim().split(/\s+/);
  return parts.map((p) => p[0]).join("").slice(0, 2).toUpperCase();
}

function getDisplayName(firstName: string | null, lastName: string | null, email: string): string {
  if (firstName) return `${firstName} ${lastName ?? ""}`.trim();
  return email.split("@")[0].replace(/[._]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

const useStyles = makeStyles({ page: { display: "flex", flexDirection: "column", fontFamily: T.font } });

type UserItem = { id: string; email: string; firstName: string | null; lastName: string | null; roles: string[]; status: string; lastLoginAt: string | null };

type PageTab = "users" | "invitations";

export function UsersPage() {
  const s = useStyles();
  const session = useSession();
  const users = useOrgUsers(session.user.id);
  const stats = useUserStats(session.user.id);
  const invitations = useInvitations();
  const resend = useResendInvitation();
  const revoke = useRevokeInvitation();

  const [pageTab, setPageTab] = useState<PageTab>("users");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [invStatusFilter, setInvStatusFilter] = useState<string>("ALL");
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 8;

  const allUsers: UserItem[] = users.data?.items ?? [];
  const st = stats.data;
  const allInvitations = invitations.data?.items ?? [];

  const allRoles = useMemo(() => {
    const roles = new Set<string>();
    allUsers.forEach((u) => u.roles.forEach((r) => roles.add(r)));
    return Array.from(roles).sort();
  }, [allUsers]);

  const filtered = allUsers.filter((u) => {
    if (statusFilter !== "ALL" && u.status !== statusFilter) return false;
    if (roleFilter !== "ALL" && !u.roles.includes(roleFilter)) return false;
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedUsers = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const filteredInvitations = allInvitations.filter((inv) => {
    if (invStatusFilter !== "ALL" && inv.status !== invStatusFilter) return false;
    return true;
  });

  const selectedUser = selectedId ? allUsers.find((u) => u.id === selectedId) : null;

  if (users.isLoading || stats.isLoading) {
    return <div style={{ display: "flex", justifyContent: "center", padding: "80px 0" }}><Spinner size="large" label="Loading users..." /></div>;
  }

  const userTabs = [
    { key: "ALL", label: "All", count: st?.total ?? allUsers.length },
    { key: "ACTIVE", label: "Active", count: st?.active ?? 0 },
    { key: "INVITED", label: "Invited", count: st?.invited ?? 0 },
    { key: "SUSPENDED", label: "Suspended", count: st?.suspended ?? 0 },
  ];

  const invCounts = { all: allInvitations.length, pending: 0, sent: 0, accepted: 0, expired: 0, revoked: 0 };
  allInvitations.forEach((inv) => {
    const k = inv.status.toLowerCase() as keyof typeof invCounts;
    if (k in invCounts) invCounts[k]++;
  });

  return (
    <div className={s.page}>
      {/* Summary cards */}
      {st && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: "14px", marginBottom: "20px" }}>
          {[
            { label: "Total Users", value: st.total, icon: "M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 7a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75", iconColor: T.textSec },
            { label: "Active", value: st.active, icon: "M22 11.08V12a10 10 0 1 1-5.93-9.14M22 4L12 14.01l-3-3", iconColor: T.green },
            { label: "Invited", value: st.invited, icon: "M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2zM22 6l-10 7L2 6", iconColor: T.blue },
            { label: "Suspended", value: st.suspended, icon: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM4.93 4.93l14.14 14.14", iconColor: T.red },
            { label: "Active (30d)", value: st.activeLast30d, icon: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM12 6v6l4 2", iconColor: T.teal },
          ].map((c) => (
            <div key={c.label} style={{ padding: "18px 20px", borderRadius: "12px", backgroundColor: "#fff", border: `1px solid ${T.border}`, display: "flex", flexDirection: "column", gap: "10px" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ fontSize: "12px", fontWeight: 500, color: T.textMuted, fontFamily: T.font }}>{c.label}</span>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={c.iconColor} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={c.icon}/></svg>
              </div>
              <span style={{ fontSize: "28px", fontWeight: 700, color: T.text, fontFamily: T.font, lineHeight: 1.1 }}>{c.value}</span>
            </div>
          ))}
        </div>
      )}

      {/* Page-level tabs: Users | Invitations + Invite button */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
        <div style={{ display: "flex", gap: "0", borderBottom: `2px solid ${T.divider}` }}>
          {(["users", "invitations"] as PageTab[]).map((tab) => {
            const active = pageTab === tab;
            return (
              <button key={tab} onClick={() => setPageTab(tab)} style={{
                padding: "10px 20px 8px", border: "none",
                borderBottom: active ? `2px solid ${T.teal}` : "2px solid transparent",
                backgroundColor: "transparent", cursor: "pointer", fontFamily: T.font,
                fontSize: "14px", fontWeight: active ? 700 : 500,
                color: active ? T.teal : T.textMuted, transition: "all 150ms",
              }}>
                {tab === "users" ? "Users" : `Invitations (${allInvitations.length})`}
              </button>
            );
          })}
        </div>
        <button onClick={() => setInviteOpen(true)} style={{
          padding: "10px 20px", border: "none", borderRadius: "8px",
          backgroundColor: T.tealBg, color: "#fff", fontSize: "14px", fontWeight: 600,
          cursor: "pointer", fontFamily: T.font, display: "flex", alignItems: "center", gap: "8px",
          transition: "opacity 150ms",
        }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.opacity = "0.9"; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.opacity = "1"; }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg>
          Invite User
        </button>
      </div>

      {/* ======= USERS TAB ======= */}
      {pageTab === "users" && (
        <div style={{ display: "flex", gap: "24px" }}>
          <div style={{ flex: 1, minWidth: 0, border: `1px solid ${T.border}`, borderRadius: "12px", backgroundColor: "#fff", overflow: "hidden" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 20px", borderBottom: `1px solid ${T.divider}` }}>
              <div style={{ display: "flex" }}>
                {userTabs.map((tab) => {
                  const active = statusFilter === tab.key;
                  return (
                    <button key={tab.key} onClick={() => { setStatusFilter(tab.key); setSelectedId(null); setCurrentPage(1); }} style={{
                      padding: "14px 16px 12px", border: "none",
                      borderBottom: active ? "2px solid #1A1D23" : "2px solid transparent",
                      backgroundColor: "transparent", cursor: "pointer", fontFamily: T.font,
                      fontSize: "13px", fontWeight: active ? 700 : 500,
                      color: active ? T.text : T.textMuted, display: "flex", alignItems: "center", gap: "5px",
                    }}>
                      {tab.label} <span style={{ fontWeight: 700 }}>{tab.count}</span>
                    </button>
                  );
                })}
              </div>
              <select value={roleFilter} onChange={(e) => { setRoleFilter(e.target.value); setSelectedId(null); setCurrentPage(1); }} style={{
                padding: "6px 28px 6px 12px", border: `1px solid ${T.border}`, borderRadius: "6px",
                backgroundColor: "#fff", fontFamily: T.font, fontSize: "13px", fontWeight: 500,
                color: T.text, cursor: "pointer", appearance: "none" as const,
                backgroundImage: `url("data:image/svg+xml,%3Csvg width='10' height='6' viewBox='0 0 10 6' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M1 1L5 5L9 1' stroke='%236B6F78' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")`,
                backgroundRepeat: "no-repeat", backgroundPosition: "right 10px center",
              }}>
                <option value="ALL">All roles</option>
                {allRoles.map((r) => <option key={r} value={r}>{roleName(r)}</option>)}
              </select>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "2.5fr 1.2fr 1fr 1.3fr", padding: "10px 20px", borderBottom: `1px solid ${T.divider}` }}>
              {["User", "Role", "Status", "Last sign-in"].map((h) => (
                <Text key={h} style={{ fontSize: "12px", fontWeight: 500, color: T.textFaint, fontFamily: T.font }}>{h}</Text>
              ))}
            </div>

            {paginatedUsers.length === 0 ? (
              <div style={{ padding: "40px 20px", textAlign: "center", color: T.textMuted, fontSize: "14px", fontFamily: T.font }}>No users found.</div>
            ) : paginatedUsers.map((u) => {
              const name = getDisplayName(u.firstName, u.lastName, u.email);
              const initials = getInitials(u.firstName, u.lastName, u.email);
              const statusInfo = STATUS_STYLE[u.status] ?? STATUS_STYLE.ACTIVE;
              const isSelected = u.id === selectedId;
              return (
                <div key={u.id} onClick={() => setSelectedId(u.id)} style={{
                  display: "grid", gridTemplateColumns: "2.5fr 1.2fr 1fr 1.3fr",
                  padding: "12px 20px", borderBottom: `1px solid ${T.divider}`,
                  borderLeft: isSelected ? `3px solid ${T.blue}` : "3px solid transparent",
                  alignItems: "center", cursor: "pointer",
                  backgroundColor: isSelected ? "#F5F4F0" : "transparent", transition: "background-color 120ms",
                }}
                  onMouseEnter={(e) => { if (!isSelected) (e.currentTarget as HTMLDivElement).style.backgroundColor = "#FAFAF8"; }}
                  onMouseLeave={(e) => { if (!isSelected) (e.currentTarget as HTMLDivElement).style.backgroundColor = "transparent"; }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0 }}>
                    <div style={{ width: "36px", height: "36px", borderRadius: "50%", backgroundColor: T.warmBg, border: `1px solid ${T.divider}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                      <span style={{ fontSize: "12px", fontWeight: 600, color: T.textSec, fontFamily: T.font }}>{initials}</span>
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: "14px", fontWeight: 600, color: T.text, fontFamily: T.font, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name}</div>
                      <div style={{ fontSize: "12px", color: T.textMuted, fontFamily: T.font, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{u.email}</div>
                    </div>
                  </div>
                  <div style={{ fontSize: "14px", fontWeight: 500, color: T.text, fontFamily: T.font }}>{u.roles.map(roleName).join(", ")}</div>
                  <div><span style={{ padding: "3px 10px", borderRadius: "99px", backgroundColor: statusInfo.bg, color: statusInfo.color, fontSize: "12px", fontWeight: 600, fontFamily: T.font, display: "inline-block" }}>{statusInfo.label}</span></div>
                  <div style={{ fontSize: "13px", color: T.textMuted, fontFamily: T.font }}>{formatDate(u.lastLoginAt)}</div>
                </div>
              );
            })}
            {/* Pagination footer */}
            <div style={{ padding: "12px 20px", display: "flex", alignItems: "center", justifyContent: "space-between", borderTop: `1px solid ${T.divider}` }}>
              <span style={{ fontSize: "12px", color: T.textMuted, fontFamily: T.font }}>
                {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length} users
              </span>
              {totalPages > 1 && (
                <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                  <button
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={safePage <= 1}
                    style={{
                      width: "30px", height: "30px", border: `1px solid ${T.border}`, borderRadius: "6px",
                      backgroundColor: "#fff", cursor: safePage <= 1 ? "default" : "pointer",
                      opacity: safePage <= 1 ? 0.4 : 1, display: "grid", placeItems: "center",
                      color: T.textSec, fontSize: "14px", fontFamily: T.font,
                    }}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                    <button
                      key={p}
                      onClick={() => setCurrentPage(p)}
                      style={{
                        width: "30px", height: "30px", border: p === safePage ? `1px solid ${T.teal}` : `1px solid ${T.border}`,
                        borderRadius: "6px", cursor: "pointer", fontSize: "12px", fontWeight: p === safePage ? 700 : 500,
                        fontFamily: T.font, color: p === safePage ? "#fff" : T.textSec,
                        backgroundColor: p === safePage ? T.teal : "#fff",
                      }}
                    >
                      {p}
                    </button>
                  ))}
                  <button
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={safePage >= totalPages}
                    style={{
                      width: "30px", height: "30px", border: `1px solid ${T.border}`, borderRadius: "6px",
                      backgroundColor: "#fff", cursor: safePage >= totalPages ? "default" : "pointer",
                      opacity: safePage >= totalPages ? 0.4 : 1, display: "grid", placeItems: "center",
                      color: T.textSec, fontSize: "14px", fontFamily: T.font,
                    }}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Detail panel */}
          {selectedUser && (() => {
            const name = getDisplayName(selectedUser.firstName, selectedUser.lastName, selectedUser.email);
            const initials = getInitials(selectedUser.firstName, selectedUser.lastName, selectedUser.email);
            const statusInfo = STATUS_STYLE[selectedUser.status] ?? STATUS_STYLE.ACTIVE;
            const isInvited = selectedUser.status === "INVITED";
            return (
              <div style={{ width: "280px", flexShrink: 0, border: `1px solid ${T.border}`, borderRadius: "12px", backgroundColor: "#fff", padding: "28px 24px", alignSelf: "flex-start", position: "sticky", top: "20px" }}>
                <div style={{ width: "56px", height: "56px", borderRadius: "50%", backgroundColor: T.warmBg, border: `1px solid ${T.divider}`, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "16px" }}>
                  <span style={{ fontSize: "18px", fontWeight: 700, color: T.textSec, fontFamily: T.font }}>{initials}</span>
                </div>
                <div style={{ fontSize: "18px", fontWeight: 700, color: T.text, fontFamily: T.font, marginBottom: "4px" }}>{name}</div>
                <div style={{ fontSize: "13px", color: T.teal, fontFamily: T.font, marginBottom: "20px" }}>{selectedUser.email}</div>
                <div style={{ borderTop: `1px solid ${T.divider}`, margin: "0 0 16px" }} />
                <div style={{ display: "flex", flexDirection: "column", gap: "12px", marginBottom: "24px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ fontSize: "13px", color: T.textMuted }}>Role</span><span style={{ fontSize: "13px", fontWeight: 600, color: T.text }}>{selectedUser.roles.map(roleName).join(", ")}</span></div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><span style={{ fontSize: "13px", color: T.textMuted }}>Status</span><span style={{ padding: "2px 10px", borderRadius: "99px", backgroundColor: statusInfo.bg, color: statusInfo.color, fontSize: "12px", fontWeight: 600 }}>{statusInfo.label}</span></div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ fontSize: "13px", color: T.textMuted }}>Last sign-in</span><span style={{ fontSize: "13px", fontWeight: 600, color: T.text }}>{formatDate(selectedUser.lastLoginAt)}</span></div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  {isInvited && <button style={{ padding: "10px 16px", borderRadius: "8px", border: "none", backgroundColor: T.tealBg, color: "#fff", fontSize: "14px", fontWeight: 600, fontFamily: T.font, cursor: "pointer" }}>Resend invite</button>}
                  <button style={{ padding: "10px 16px", borderRadius: "8px", border: `1px solid ${T.border}`, backgroundColor: "#fff", color: T.text, fontSize: "14px", fontWeight: 600, fontFamily: T.font, cursor: "pointer" }}>Change role</button>
                  {isInvited && <button style={{ padding: "10px", border: "none", backgroundColor: "transparent", color: T.teal, fontSize: "14px", fontWeight: 600, fontFamily: T.font, cursor: "pointer" }}>Revoke invite</button>}
                  {selectedUser.status === "ACTIVE" && <button style={{ padding: "10px", border: "none", backgroundColor: "transparent", color: T.red, fontSize: "14px", fontWeight: 600, fontFamily: T.font, cursor: "pointer" }}>Suspend user</button>}
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* ======= INVITATIONS TAB ======= */}
      {pageTab === "invitations" && (
        <div style={{ border: `1px solid ${T.border}`, borderRadius: "12px", backgroundColor: "#fff", overflow: "hidden" }}>
          {/* Invitation status tabs */}
          <div style={{ display: "flex", alignItems: "center", padding: "0 20px", borderBottom: `1px solid ${T.divider}` }}>
            {[
              { key: "ALL", label: "All", count: invCounts.all },
              { key: "SENT", label: "Sent", count: invCounts.sent + invCounts.pending },
              { key: "ACCEPTED", label: "Accepted", count: invCounts.accepted },
              { key: "EXPIRED", label: "Expired", count: invCounts.expired },
              { key: "REVOKED", label: "Revoked", count: invCounts.revoked },
            ].map((tab) => {
              const active = invStatusFilter === tab.key;
              return (
                <button key={tab.key} onClick={() => setInvStatusFilter(tab.key)} style={{
                  padding: "14px 16px 12px", border: "none",
                  borderBottom: active ? "2px solid #1A1D23" : "2px solid transparent",
                  backgroundColor: "transparent", cursor: "pointer", fontFamily: T.font,
                  fontSize: "13px", fontWeight: active ? 700 : 500,
                  color: active ? T.text : T.textMuted, display: "flex", alignItems: "center", gap: "5px",
                }}>
                  {tab.label} <span style={{ fontWeight: 700 }}>{tab.count}</span>
                </button>
              );
            })}
          </div>

          {/* Headers */}
          <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1.2fr 1.2fr 1fr 0.8fr", padding: "10px 20px", borderBottom: `1px solid ${T.divider}` }}>
            {["Email", "Role", "Menu Access", "Invited By", "Invited", "Expiry", "Status"].map((h) => (
              <Text key={h} style={{ fontSize: "12px", fontWeight: 500, color: T.textFaint, fontFamily: T.font }}>{h}</Text>
            ))}
          </div>

          {invitations.isLoading ? (
            <div style={{ padding: "40px", textAlign: "center" }}><Spinner size="small" label="Loading invitations..." /></div>
          ) : filteredInvitations.length === 0 ? (
            <div style={{ padding: "40px 20px", textAlign: "center", color: T.textMuted, fontSize: "14px", fontFamily: T.font }}>
              No invitations found. Click "Invite User" to send one.
            </div>
          ) : filteredInvitations.map((inv) => {
            const si = INV_STATUS_STYLE[inv.status] ?? INV_STATUS_STYLE.PENDING;
            const menuPerms = (inv.menuPermissions as string[]) ?? [];
            const canResend = inv.status === "SENT" || inv.status === "PENDING" || inv.status === "EXPIRED";
            const canRevoke = inv.status === "SENT" || inv.status === "PENDING";
            return (
              <div key={inv.id} style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1.2fr 1.2fr 1fr 0.8fr", padding: "12px 20px", borderBottom: `1px solid ${T.divider}`, alignItems: "center", fontSize: "13px", fontFamily: T.font }}>
                <div style={{ color: T.text, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{inv.email}</div>
                <div style={{ color: T.textSec }}>{roleName(inv.role)}</div>
                <div style={{ color: T.textMuted, fontSize: "12px" }}>{menuPerms.length} menus</div>
                <div style={{ color: T.textMuted }}>{inv.invitedByName ?? "—"}</div>
                <div style={{ color: T.textMuted }}>{formatDate(inv.createdAt)}</div>
                <div style={{ color: T.textMuted }}>{formatDate(inv.expiresAt)}</div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ padding: "3px 8px", borderRadius: "99px", backgroundColor: si.bg, color: si.color, fontSize: "11px", fontWeight: 600 }}>{si.label}</span>
                </div>
              </div>
            );
          })}

          {/* Invitation actions row for each - shown via hover */}
          <div style={{ padding: "12px 20px", color: T.textMuted, fontSize: "12px" }}>
            {filteredInvitations.length} invitation{filteredInvitations.length !== 1 ? "s" : ""}
            {filteredInvitations.some((i) => i.status === "SENT" || i.status === "PENDING") && (
              <span style={{ marginLeft: "16px", fontSize: "12px", color: T.textFaint }}>
                Click a row to resend or revoke
              </span>
            )}
          </div>
        </div>
      )}

      {/* Invite modal */}
      <InviteUserModal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        onSuccess={() => { users.refetch(); stats.refetch(); invitations.refetch(); }}
      />
    </div>
  );
}
