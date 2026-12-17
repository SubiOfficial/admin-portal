import { Text, makeStyles, tokens, Spinner, Input, Badge } from "@fluentui/react-components";
import { Search24Regular } from "@fluentui/react-icons";
import { useState } from "react";
import { useOrgUsers, useUserStats } from "@/lib/api/org-admin";
import { useSession } from "@/lib/auth/session";
import { formatMoment } from "@/lib/format";

const T = {
  text: "#1A1D23", textSec: "#3A3F4A", textMuted: "#6B6F78", textFaint: "#8A8E96",
  blue: "#1F4FC4", blueTint: "#EEF2FC", green: "#2D7A3E", greenTint: "#EAF5EC",
  red: "#B42335", redTint: "#FCEDEE", amber: "#D97A2B", amberTint: "#FDF5EC",
  purple: "#6941C6", purpleTint: "#F2EEFB", teal: "#0E7C77", tealTint: "#E9F5F4",
  grey: "#6B6F78", greyTint: "#F4F3F0", border: "#E6E5E1", divider: "#EFEEEA",
  font: "'IBM Plex Sans', -apple-system, sans-serif",
} as const;

const ROLE_COLORS: Record<string, { bg: string; color: string }> = {
  ORG_ADMIN: { bg: T.blueTint, color: T.blue },
  MANAGER: { bg: T.greenTint, color: T.green },
  SUPERVISOR: { bg: T.amberTint, color: T.amber },
  EXPERT: { bg: T.purpleTint, color: T.purple },
  OPERATOR: { bg: T.greyTint, color: T.textSec },
};

const STATUS_COLORS: Record<string, { bg: string; color: string; label: string }> = {
  ACTIVE: { bg: T.greenTint, color: T.green, label: "Active" },
  INVITED: { bg: T.blueTint, color: T.blue, label: "Invited" },
  SUSPENDED: { bg: T.redTint, color: T.red, label: "Suspended" },
  DEACTIVATED: { bg: T.greyTint, color: T.grey, label: "Deactivated" },
  OFFBOARDING: { bg: T.amberTint, color: T.amber, label: "Offboarding" },
};

function roleName(r: string) {
  return r.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

const useStyles = makeStyles({
  page: { display: "flex", flexDirection: "column", gap: "22px", fontFamily: T.font },
});

export function UsersPage() {
  const s = useStyles();
  const session = useSession();
  const users = useOrgUsers(session.user.id);
  const stats = useUserStats(session.user.id);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  const allUsers = users.data?.items ?? [];
  const filtered = allUsers.filter((u) => {
    if (statusFilter !== "ALL" && u.status !== statusFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      const name = `${u.firstName ?? ""} ${u.lastName ?? ""}`.toLowerCase();
      return name.includes(q) || u.email.toLowerCase().includes(q) || u.roles.some((r) => r.toLowerCase().includes(q));
    }
    return true;
  });

  const st = stats.data;

  if (users.isLoading || stats.isLoading) {
    return <div style={{ display: "flex", justifyContent: "center", padding: "80px 0" }}><Spinner size="large" label="Loading users..." /></div>;
  }

  return (
    <div className={s.page}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: "12px" }}>
        <div>
          <Text style={{ fontSize: "24px", fontWeight: 700, color: T.text, fontFamily: T.font, display: "block" }}>Users</Text>
          <Text style={{ fontSize: "13px", color: T.textMuted, fontFamily: T.font }}>Manage your organisation's users and roles</Text>
        </div>
      </div>

      {/* Stats cards */}
      {st && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: "12px" }}>
          {[
            { label: "Total Users", value: st.total, color: T.text, icon: "M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 7a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75", iconColor: T.textSec },
            { label: "Active", value: st.active, color: T.green, icon: "M22 11.08V12a10 10 0 1 1-5.93-9.14M22 4L12 14.01l-3-3", iconColor: T.green },
            { label: "Invited", value: st.invited, color: T.blue, icon: "M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2zM22 6l-10 7L2 6", iconColor: T.blue },
            { label: "Suspended", value: st.suspended, color: T.red, icon: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM4.93 4.93l14.14 14.14", iconColor: T.red },
            { label: "Active (30d)", value: st.activeLast30d, color: T.teal, icon: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM12 6v6l4 2", iconColor: T.teal },
          ].map((c) => (
            <div key={c.label} style={{ padding: "18px 20px", borderRadius: "12px", backgroundColor: "#fff", border: `1px solid ${T.border}`, display: "flex", flexDirection: "column", gap: "10px" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <Text style={{ fontSize: "12px", fontWeight: 500, color: T.textMuted, fontFamily: T.font }}>{c.label}</Text>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={c.iconColor} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={c.icon}/></svg>
              </div>
              <Text style={{ fontSize: "28px", fontWeight: 700, color: c.color, fontFamily: T.font, lineHeight: 1.1 }}>{c.value}</Text>
            </div>
          ))}
        </div>
      )}

      {/* Role breakdown */}
      {st && Object.keys(st.byRole).length > 0 && (
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          {Object.entries(st.byRole).sort((a, b) => b[1] - a[1]).map(([role, count]) => {
            const rc = ROLE_COLORS[role] ?? { bg: T.greyTint, color: T.grey };
            return (
              <div key={role} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px 14px", borderRadius: "8px", backgroundColor: rc.bg, border: `1px solid ${T.border}` }}>
                <span style={{ width: "8px", height: "8px", borderRadius: "50%", backgroundColor: rc.color }} />
                <Text style={{ fontSize: "13px", fontWeight: 600, color: rc.color, fontFamily: T.font }}>{roleName(role)}</Text>
                <Text style={{ fontSize: "13px", fontWeight: 700, color: T.text, fontFamily: T.font }}>{count}</Text>
              </div>
            );
          })}
        </div>
      )}

      {/* Search + Filter */}
      <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
        <div style={{ position: "relative", flex: 1, maxWidth: "360px" }}>
          <Input
            placeholder="Search by name, email or role..."
            value={search}
            onChange={(_, d) => setSearch(d.value)}
            contentBefore={<Search24Regular style={{ color: T.textMuted }} />}
            style={{ width: "100%" }}
          />
        </div>
        <div style={{ display: "flex", gap: "6px" }}>
          {["ALL", "ACTIVE", "INVITED", "SUSPENDED"].map((f) => (
            <button key={f} onClick={() => setStatusFilter(f)} style={{
              padding: "6px 14px", border: `1px solid ${statusFilter === f ? T.blue : T.border}`,
              borderRadius: "6px", backgroundColor: statusFilter === f ? T.blueTint : "#fff",
              color: statusFilter === f ? T.blue : T.textSec, fontSize: "12px", fontWeight: 500,
              cursor: "pointer", fontFamily: T.font,
            }}>
              {f === "ALL" ? "All" : STATUS_COLORS[f]?.label ?? f}
            </button>
          ))}
        </div>
      </div>

      {/* Users table */}
      <div style={{ border: `1px solid ${T.border}`, borderRadius: "12px", backgroundColor: "#fff", overflow: "hidden" }}>
        <div style={{ display: "grid", gridTemplateColumns: "2fr 2fr 1fr 1fr 1fr", gap: "8px", padding: "12px 20px", borderBottom: `1px solid ${T.divider}`, backgroundColor: "#FAFAF8" }}>
          <Text style={{ fontSize: "11px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", color: T.textFaint, fontFamily: T.font }}>Name</Text>
          <Text style={{ fontSize: "11px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", color: T.textFaint, fontFamily: T.font }}>Email</Text>
          <Text style={{ fontSize: "11px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", color: T.textFaint, fontFamily: T.font }}>Role</Text>
          <Text style={{ fontSize: "11px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", color: T.textFaint, fontFamily: T.font }}>Status</Text>
          <Text style={{ fontSize: "11px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", color: T.textFaint, fontFamily: T.font }}>Last Login</Text>
        </div>
        {filtered.length === 0 ? (
          <div style={{ padding: "40px 20px", textAlign: "center", color: T.textMuted, fontSize: "14px", fontFamily: T.font }}>
            {search ? "No users match your search." : "No users found."}
          </div>
        ) : (
          filtered.map((u, i) => {
            const name = u.firstName ? `${u.firstName} ${u.lastName ?? ""}`.trim() : u.email.split("@")[0].replace(/[._]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
            const initials = name.split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase();
            const statusInfo = STATUS_COLORS[u.status] ?? STATUS_COLORS.ACTIVE;
            return (
              <div key={u.id} style={{
                display: "grid", gridTemplateColumns: "2fr 2fr 1fr 1fr 1fr", gap: "8px", padding: "14px 20px",
                borderTop: i > 0 ? `1px solid ${T.divider}` : "none", alignItems: "center",
                transition: "background-color 150ms", cursor: "default",
              }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLDivElement).style.backgroundColor = "#FAFAF8"; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLDivElement).style.backgroundColor = "transparent"; }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
                  <div style={{ width: "32px", height: "32px", borderRadius: "50%", backgroundColor: T.blueTint, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <Text style={{ fontSize: "12px", fontWeight: 600, color: T.blue, fontFamily: T.font }}>{initials}</Text>
                  </div>
                  <Text style={{ fontSize: "14px", fontWeight: 500, color: T.text, fontFamily: T.font, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name}</Text>
                </div>
                <Text style={{ fontSize: "13px", color: T.textMuted, fontFamily: T.font, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{u.email}</Text>
                <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
                  {u.roles.map((r) => {
                    const rc = ROLE_COLORS[r] ?? { bg: T.greyTint, color: T.grey };
                    return (
                      <span key={r} style={{ padding: "2px 8px", borderRadius: "99px", backgroundColor: rc.bg, color: rc.color, fontSize: "11px", fontWeight: 600, fontFamily: T.font }}>
                        {roleName(r)}
                      </span>
                    );
                  })}
                </div>
                <span style={{ padding: "3px 10px", borderRadius: "99px", backgroundColor: statusInfo.bg, color: statusInfo.color, fontSize: "11px", fontWeight: 600, fontFamily: T.font, display: "inline-block", width: "fit-content" }}>
                  {statusInfo.label}
                </span>
                <Text style={{ fontSize: "12px", color: T.textMuted, fontFamily: T.font }}>
                  {u.lastLoginAt ? formatMoment(u.lastLoginAt) : "Never"}
                </Text>
              </div>
            );
          })
        )}
      </div>
      <Text style={{ fontSize: "12px", color: T.textFaint, fontFamily: T.font }}>{filtered.length} of {allUsers.length} users</Text>
    </div>
  );
}
