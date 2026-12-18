// SPEC-036 US-002 / FR-WEB-042. Sidebar navigation with collapsible section headers.
// Inline from 1024px; overlay drawer below that.

import {
  Avatar,
  Badge,
  Dialog,
  DialogSurface,
  Popover,
  PopoverSurface,
  PopoverTrigger,
  Text,
  makeStyles,
  tokens,
} from "@fluentui/react-components";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { Fragment, useState, type ReactNode } from "react";
import { useConfig } from "@/lib/api/config";
import { useMyMenuPermissions } from "@/lib/api/invitations";
import { useOrgMetadata } from "@/lib/api/metadata";
import { type Role, ROLE_LABEL, primaryRole } from "@/lib/auth/roles";
import { useSession } from "@/lib/auth/session";
import { signOut } from "@/lib/auth/sign-out";
import { useMediaQuery } from "@/lib/media";
import { navSections, type NavSection } from "@/lib/nav";
import { Logo } from "./Logo";
import { NAV_ICONS } from "./NavIcon";

const ICON_COLORS: Record<string, string> = {
  dashboard: "#1F4FC4", procedure: "#1F4FC4", routine: "#6941C6", inspection: "#0E7C77",
  task: "#8A4B08", guide: "#2D7A3E", bda: "#B42335", audit: "#0E7C77",
  flix: "#6941C6", areaMap: "#1F4FC4", capture: "#0E7C77",
  monitoring: "#1F4FC4", trail: "#6B6F78", contacts: "#2D7A3E",
  configuration: "#6B6F78", settings: "#6B6F78", platform: "#B42335",
  approvals: "#8A4B08", hierarchy: "#1F4FC4", users: "#2D7A3E",
  reports: "#1F4FC4", expert: "#6941C6", notifications: "#8A4B08",
  org: "#1F4FC4", subscription: "#2D7A3E",
};

const SIDEBAR_EXPANDED = 240;

const useStyles = makeStyles({
  root: { display: "flex", height: "100dvh", maxHeight: "100dvh", backgroundColor: "#F5F6F8", overflow: "hidden" },
  main: { flexGrow: 1, minWidth: 0, display: "flex", flexDirection: "column", height: "100dvh", maxHeight: "100dvh", overflow: "hidden" },
  header: {
    position: "sticky",
    top: 0,
    zIndex: 10,
    display: "flex",
    alignItems: "center",
    gap: tokens.spacingHorizontalM,
    height: "64px",
    padding: `0 28px`,
    backgroundColor: "rgba(255,255,255,0.92)",
    backdropFilter: "blur(12px)",
    borderBottom: "1px solid #E8EBF0",
    boxSizing: "border-box",
    boxShadow: "0 1px 3px rgba(0,0,0,.03)",
  },
  customer: { minWidth: 0, overflowWrap: "anywhere", flexShrink: 1, fontWeight: 600, color: "#111827" },
  user: { marginLeft: "auto", display: "flex", alignItems: "center", gap: "0", minWidth: 0 },
  userChip: {
    display: "flex", alignItems: "center", gap: "8px", padding: "5px 12px 5px 5px",
    borderRadius: "99px", cursor: "pointer", border: "1px solid #E6E5E1",
    backgroundColor: "#FFFFFF",
    transitionProperty: "background-color, border-color, box-shadow", transitionDuration: "150ms",
    ":hover": { backgroundColor: "#FAFAF8", borderColor: "#DAD9D4", boxShadow: "0 1px 3px rgba(0,0,0,.04)" } as Record<string, string>,
  },
  userText: { display: "flex", alignItems: "center", gap: "6px", minWidth: 0, "@media (max-width: 599px)": { display: "none" } },
  userName: { fontSize: "13px", fontWeight: 600, color: "#1A1D23", lineHeight: 1 },
  chevron: { width: "12px", height: "12px", color: "#8A8E96", flexShrink: 0 },
  roleBadge: {
    display: "inline-flex", alignItems: "center", gap: "4px",
    padding: "1px 8px", borderRadius: "99px", fontSize: "10px", fontWeight: 600,
    letterSpacing: "0.02em",
  },
  popoverCard: { display: "flex", flexDirection: "column", gap: "12px", padding: "4px 0", minWidth: "220px" },
  popoverUser: { display: "flex", alignItems: "center", gap: "10px", padding: "4px 8px" },
  popoverName: { fontSize: "14px", fontWeight: 600, color: "#1A1D23" },
  popoverDivider: { height: "1px", backgroundColor: "#EFEEEA", margin: "0 -12px" },
  content: {
    width: "100%",
    maxWidth: "1280px",
    margin: "0 auto",
    padding: "24px",
    boxSizing: "border-box",
    animationName: { from: { opacity: 0, transform: "translateY(8px)" }, to: { opacity: 1, transform: "translateY(0)" } },
    animationDuration: "300ms",
    animationTimingFunction: "ease-out",
    animationFillMode: "both",
  },
});

const ROLE_COLORS: Record<string, { bg: string; color: string }> = {
  SUPER_ADMIN: { bg: "#FCEDEE", color: "#B42335" },
  ORG_ADMIN: { bg: "#EEF2FC", color: "#1F4FC4" },
  MANAGER: { bg: "#EAF5EC", color: "#2D7A3E" },
  SUPERVISOR: { bg: "#FDF3E4", color: "#8A4B08" },
  EXPERT: { bg: "#F2EEFB", color: "#6941C6" },
  OPERATOR: { bg: "#F4F3F0", color: "#3A3F4A" },
};

function UserMenu({ session, role }: { session: ReturnType<typeof useSession>; role: Role | null }) {
  const s = useStyles();
  const [showLogout, setShowLogout] = useState(false);
  const rc = ROLE_COLORS[role ?? "OPERATOR"] ?? ROLE_COLORS.OPERATOR;

  return (
    <div className={s.user}>
      <Popover withArrow positioning="below-end">
        <PopoverTrigger>
          <div className={s.userChip} role="button" tabIndex={0}>
            <Avatar name={session.user.displayName} size={28} color="colorful" />
            <div className={s.userText}>
              <Text className={s.userName}>{role ? `${session.user.displayName.split(" ")[0]} ` : session.user.displayName}</Text>
              {role && (
                <span className={s.roleBadge} style={{ backgroundColor: rc.bg, color: rc.color }}>
                  {ROLE_LABEL[role]}
                </span>
              )}
            </div>
            <svg className={s.chevron} viewBox="0 0 12 12" fill="none"><path d="M3 4.5l3 3 3-3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </div>
        </PopoverTrigger>
        <PopoverSurface style={{ padding: "12px" }}>
          <div className={s.popoverCard}>
            <div className={s.popoverUser}>
              <Avatar name={session.user.displayName} size={40} color="colorful" />
              <div>
                <Text className={s.popoverName}>{session.user.displayName}</Text>
                {role && (
                  <span className={s.roleBadge} style={{ backgroundColor: rc.bg, color: rc.color, marginTop: 2, display: "inline-flex" }}>
                    {ROLE_LABEL[role]}
                  </span>
                )}
              </div>
            </div>
            <div className={s.popoverDivider} />
            <button
              onClick={() => setShowLogout(true)}
              style={{
                width: "100%", height: 44, display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                backgroundColor: "#FFFFFF", border: "1.5px solid #E5E7EB", borderRadius: 12,
                fontSize: 14, fontWeight: 600, color: "#B42335", cursor: "pointer",
                fontFamily: "inherit", transition: "background-color 150ms, border-color 150ms",
              }}
              onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = "#FEF2F2"; e.currentTarget.style.borderColor = "#FECACA"; }}
              onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = "#FFFFFF"; e.currentTarget.style.borderColor = "#E5E7EB"; }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#B42335" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
              Sign Out
            </button>
          </div>
        </PopoverSurface>
      </Popover>

      <Dialog open={showLogout} onOpenChange={(_, d) => !d.open && setShowLogout(false)}>
        <DialogSurface style={{ borderRadius: 16, width: 420, maxWidth: "calc(100vw - 32px)", padding: "28px 28px 24px" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: "#F3F4F6", display: "grid", placeItems: "center", marginBottom: 18 }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#DC2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
            </div>
            <div style={{ fontSize: 18, fontWeight: 700, color: "#111827", marginBottom: 8 }}>Are you sure you want to sign out?</div>
            <div style={{ color: "#6B7280", fontSize: 14, lineHeight: 1.5, marginBottom: 24 }}>Your drafts stay on this device for when you sign back in.</div>
            <div style={{ display: "flex", gap: 12 }}>
              <button
                onClick={() => setShowLogout(false)}
                style={{ flex: 1, height: 48, borderRadius: 10, fontSize: 15, fontWeight: 600, color: "#1F4FC4", backgroundColor: "#FFFFFF", border: "1.5px solid #E5E7EB", cursor: "pointer", fontFamily: "inherit", whiteSpace: "nowrap" }}
              >Cancel</button>
              <button
                onClick={() => void signOut()}
                style={{ flex: 1, height: 48, borderRadius: 10, fontSize: 15, fontWeight: 600, backgroundColor: "#DC2626", color: "#FFFFFF", border: "none", cursor: "pointer", fontFamily: "inherit", whiteSpace: "nowrap" }}
              >Sign Out</button>
            </div>
          </div>
        </DialogSurface>
      </Dialog>
    </div>
  );
}

interface SidebarProps {
  sections: ReturnType<typeof navSections>;
  selected: string;
  collapsedSections: Set<string>;
  onToggleSection: (id: string) => void;
  onNavigate: (href: string) => void;
  session: ReturnType<typeof useSession>;
  role: Role | null;
}

const SECTION_ICONS: Record<string, { icon: React.ReactNode; color: string; bg: string }> = {
  work: {
    color: "#4F46E5", bg: "#EEF2FF",
    icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#4F46E5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/></svg>,
  },
  insights: {
    color: "#6B7280", bg: "#F3F4F6",
    icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#6B7280" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>,
  },
  admin: {
    color: "#0E7C77", bg: "#E9F5F4",
    icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#0E7C77" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>,
  },
};

function NavItemButton({ item, selected, onNavigate }: {
  item: ReturnType<typeof navSections>[0]["items"][0]; selected: string; onNavigate: (href: string) => void;
}) {
  const Icon = NAV_ICONS[item.icon];
  const iconColor = ICON_COLORS[item.icon] ?? "#6B6F78";
  const isActive = item.key === selected;
  const label = item.label.charAt(0).toUpperCase() + item.label.slice(1);

  return (
    <button
      onClick={() => onNavigate(item.href)}
      aria-current={isActive ? "page" : undefined}
      style={{
        display: "flex", alignItems: "center", gap: "10px",
        width: "100%", padding: "8px 12px",
        borderRadius: "10px", border: "none", cursor: "pointer",
        backgroundColor: isActive ? "#EEF2FC" : "transparent",
        color: isActive ? "#1F4FC4" : "#3A3F4A",
        fontFamily: "'IBM Plex Sans', -apple-system, sans-serif",
        fontSize: "13px", fontWeight: isActive ? 600 : 400,
        transition: "background-color 120ms, color 120ms",
        whiteSpace: "nowrap", overflow: "hidden",
        position: "relative",
      }}
      onMouseEnter={(e) => { if (!isActive) e.currentTarget.style.backgroundColor = "#F5F6F8"; }}
      onMouseLeave={(e) => { if (!isActive) e.currentTarget.style.backgroundColor = "transparent"; }}
    >
      {isActive && (
        <div style={{
          position: "absolute", left: 0, top: "50%", transform: "translateY(-50%)",
          width: 3, height: 20, borderRadius: 2, backgroundColor: "#1F4FC4",
        }} />
      )}
      <Icon style={{ color: isActive ? "#1F4FC4" : iconColor, flexShrink: 0, width: 20, height: 20 }} />
      <span style={{ overflow: "hidden", textOverflow: "ellipsis", flex: 1, textAlign: "left" }}>
        {label}
      </span>
      {!item.built && (
        <Badge size="small" appearance="tint" color="informative" style={{ flexShrink: 0 }}>
          Soon
        </Badge>
      )}
    </button>
  );
}

function Sidebar({ sections, selected, collapsedSections, onToggleSection, onNavigate, session, role }: SidebarProps) {
  return (
    <nav
      aria-label="Portal"
      className="aiq-sidebar"
    >
      <style>{`
        html, body, #root { height: 100dvh !important; max-height: 100dvh !important; overflow: hidden !important; }
        .aiq-sidebar {
          width: ${SIDEBAR_EXPANDED}px !important;
          min-width: ${SIDEBAR_EXPANDED}px !important;
          height: 100dvh !important;
          display: flex !important;
          flex-direction: column !important;
          background-color: #FFFFFF !important;
          border-right: 1px solid #E8EBF0 !important;
          flex-shrink: 0 !important;
          overflow: hidden !important;
        }
        .aiq-sidebar-nav {
          flex: 1 1 0% !important;
          min-height: 0 !important;
          overflow-y: scroll !important;
          overflow-x: hidden !important;
          padding: 12px !important;
          display: flex !important;
          flex-direction: column !important;
          gap: 4px !important;
          -webkit-overflow-scrolling: touch;
        }
        .aiq-sidebar-nav::-webkit-scrollbar {
          width: 6px;
        }
        .aiq-sidebar-nav::-webkit-scrollbar-track {
          background: transparent;
        }
        .aiq-sidebar-nav::-webkit-scrollbar-thumb {
          background-color: #c4c7cc;
          border-radius: 3px;
        }
        .aiq-sidebar-nav::-webkit-scrollbar-thumb:hover {
          background-color: #9CA3AF;
        }
        .aiq-sidebar-user {
          flex-shrink: 0 !important;
          padding: 12px !important;
          border-top: 1px solid #F0F0ED !important;
        }
      `}</style>
      {/* Logo */}
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "center",
        borderBottom: "1px solid #F0F0ED", flexShrink: 0,
        padding: "8px 12px", marginTop: "8px",
      }}>
        <a href="https://aiqmate.com/" target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", cursor: "pointer" }}>
          <Logo size={120} withWord={false} />
        </a>
      </div>

      {/* Nav */}
      <div className="aiq-sidebar-nav">
        {sections.map((section) => {
          const isCollapsed = section.title ? collapsedSections.has(section.id) : false;
          const hasActiveItem = section.items.some((i) => i.key === selected);
          const si = SECTION_ICONS[section.id];

          return (
            <Fragment key={section.id}>
              {/* Section with no title = top-level items like Dashboard */}
              {!section.title && section.items.map((item) => {
                const Icon = NAV_ICONS[item.icon];
                const iconColor = ICON_COLORS[item.icon] ?? "#6B6F78";
                const isActive = item.key === selected;
                const label = item.label.charAt(0).toUpperCase() + item.label.slice(1);
                return (
                  <button
                    key={item.key}
                    onClick={() => onNavigate(item.href)}
                    aria-current={isActive ? "page" : undefined}
                    style={{
                      display: "flex", alignItems: "center", gap: "12px",
                      width: "100%", padding: "10px 12px",
                      borderRadius: "12px", border: "none", cursor: "pointer",
                      backgroundColor: isActive ? "#EEF2FC" : "transparent",
                      color: isActive ? "#1F4FC4" : "#1A1D23",
                      fontFamily: "'IBM Plex Sans', -apple-system, sans-serif",
                      fontSize: "14px", fontWeight: 600,
                      transition: "background-color 120ms",
                    }}
                    onMouseEnter={(e) => { if (!isActive) e.currentTarget.style.backgroundColor = "#F5F6F8"; }}
                    onMouseLeave={(e) => { if (!isActive) e.currentTarget.style.backgroundColor = "transparent"; }}
                  >
                    <div style={{
                      width: 38, height: 38, borderRadius: 10, flexShrink: 0,
                      backgroundColor: isActive ? "#DDE5FC" : "#F3F4F6",
                      display: "grid", placeItems: "center",
                    }}>
                      <Icon style={{ color: isActive ? "#1F4FC4" : iconColor, width: 20, height: 20 }} />
                    </div>
                    <span style={{ flex: 1, textAlign: "left" }}>{label}</span>
                  </button>
                );
              })}

              {/* Sections with title = collapsible groups */}
              {section.title && (
                <>
                  {/* Section header row */}
                  <button
                    onClick={() => onToggleSection(section.id)}
                    aria-expanded={!isCollapsed}
                    style={{
                      display: "flex", alignItems: "center", gap: "12px", width: "100%",
                      padding: "10px 12px", border: "none", cursor: "pointer",
                      backgroundColor: "transparent", borderRadius: "12px",
                      fontFamily: "'IBM Plex Sans', -apple-system, sans-serif",
                      transition: "background-color 120ms",
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = "#F9FAFB"; }}
                    onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = "transparent"; }}
                  >
                    {/* Icon square */}
                    <div style={{
                      width: 38, height: 38, borderRadius: 10, flexShrink: 0,
                      backgroundColor: si?.bg ?? "#F3F4F6",
                      display: "grid", placeItems: "center",
                    }}>
                      {si?.icon ?? null}
                    </div>

                    {/* Title */}
                    <span style={{
                      fontSize: "14px", fontWeight: 600, color: "#1A1D23",
                      flex: 1, textAlign: "left", whiteSpace: "nowrap",
                    }}>
                      {section.title}
                    </span>

                    {/* Count badge */}
                    <span style={{
                      fontSize: "11px", fontWeight: 700,
                      color: si ? si.color : "#6B6F78",
                      backgroundColor: si ? si.bg : "#F3F4F6",
                      borderRadius: "99px", minWidth: 24, height: 22, lineHeight: "22px",
                      textAlign: "center", padding: "0 7px", display: "inline-block",
                    }}>
                      {section.items.length}
                    </span>

                    {/* Active dot when collapsed */}
                    {isCollapsed && hasActiveItem && (
                      <div style={{
                        width: 7, height: 7, borderRadius: "50%", backgroundColor: "#1F4FC4", flexShrink: 0,
                      }} />
                    )}

                    {/* Chevron */}
                    <svg
                      width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#C4C7CC"
                      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                      style={{
                        flexShrink: 0, transition: "transform 200ms ease",
                        transform: isCollapsed ? "rotate(0deg)" : "rotate(90deg)",
                      }}
                    >
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                  </button>

                  {/* Collapsible child items */}
                  <div style={{
                    overflow: "hidden",
                    maxHeight: isCollapsed ? 0 : `${section.items.length * 42}px`,
                    opacity: isCollapsed ? 0 : 1,
                    transition: "max-height 250ms cubic-bezier(0.4,0,0.2,1), opacity 200ms ease",
                    paddingLeft: "12px",
                  }}>
                    {section.items.map((item) => (
                      <NavItemButton key={item.key} item={item} selected={selected} onNavigate={onNavigate} />
                    ))}
                  </div>
                </>
              )}
            </Fragment>
          );
        })}
      </div>

      {/* User chip at bottom */}
      {(() => {
        const rc = ROLE_COLORS[role ?? "OPERATOR"] ?? ROLE_COLORS.OPERATOR;
        return (
          <div className="aiq-sidebar-user">
            <Popover withArrow positioning="above-end">
              <PopoverTrigger>
                <div role="button" tabIndex={0} style={{
                  display: "flex", alignItems: "center", gap: "10px", padding: "8px 10px",
                  borderRadius: "10px", cursor: "pointer", transition: "background-color 120ms",
                  width: "100%", border: "none", backgroundColor: "transparent",
                  fontFamily: "'IBM Plex Sans', -apple-system, sans-serif",
                }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLDivElement).style.backgroundColor = "#F5F6F8"; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLDivElement).style.backgroundColor = "transparent"; }}
                >
                  <Avatar name={session.user.displayName} size={28} color="colorful" />
                  <div style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: "6px" }}>
                    <span style={{ fontSize: "13px", fontWeight: 600, color: "#1A1D23", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {session.user.displayName.split(" ")[0]}
                    </span>
                    {role && (
                      <span style={{ padding: "1px 8px", borderRadius: "99px", fontSize: "10px", fontWeight: 600, backgroundColor: rc.bg, color: rc.color, whiteSpace: "nowrap" }}>
                        {ROLE_LABEL[role]}
                      </span>
                    )}
                  </div>
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" style={{ flexShrink: 0 }}><path d="M3 4.5l3 3 3-3" stroke="#9CA3AF" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </div>
              </PopoverTrigger>
              <PopoverSurface style={{ padding: "12px" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "12px", minWidth: "200px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "4px 0" }}>
                    <Avatar name={session.user.displayName} size={36} color="colorful" />
                    <div>
                      <div style={{ fontSize: "14px", fontWeight: 600, color: "#111827" }}>{session.user.displayName}</div>
                      {role && <span style={{ padding: "1px 8px", borderRadius: "99px", fontSize: "10px", fontWeight: 600, backgroundColor: rc.bg, color: rc.color }}>{ROLE_LABEL[role]}</span>}
                    </div>
                  </div>
                  <div style={{ height: "1px", backgroundColor: "#F3F4F6" }} />
                  <button
                    onClick={() => void signOut()}
                    style={{
                      width: "100%", height: 40, display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                      backgroundColor: "#FFFFFF", border: "1.5px solid #E5E7EB", borderRadius: 10,
                      fontSize: 13, fontWeight: 600, color: "#B42335", cursor: "pointer", fontFamily: "inherit",
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = "#FEF2F2"; e.currentTarget.style.borderColor = "#FECACA"; }}
                    onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = "#FFFFFF"; e.currentTarget.style.borderColor = "#E5E7EB"; }}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#B42335" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
                    Sign Out
                  </button>
                </div>
              </PopoverSurface>
            </Popover>
          </div>
        );
      })()}
    </nav>
  );
}

function MobileDrawer({ sections, selected, open, onClose, onNavigate }: {
  sections: ReturnType<typeof navSections>; selected: string; open: boolean;
  onClose: () => void; onNavigate: (href: string) => void;
}) {
  if (!open) return null;
  return (
    <>
      <div
        onClick={onClose}
        style={{
          position: "fixed", inset: 0, backgroundColor: "rgba(0,0,0,.3)", zIndex: 40,
          animation: "fadeIn 200ms ease-out",
        }}
      />
      <nav
        aria-label="Portal"
        style={{
          position: "fixed", top: 0, left: 0, bottom: 0, width: 280, zIndex: 50,
          backgroundColor: "#FFFFFF", boxShadow: "4px 0 24px rgba(0,0,0,.08)",
          display: "flex", flexDirection: "column", overflow: "hidden",
          animation: "slideIn 200ms ease-out",
        }}
      >
        <style>{`
          @keyframes fadeIn { from { opacity: 0 } to { opacity: 1 } }
          @keyframes slideIn { from { transform: translateX(-100%) } to { transform: translateX(0) } }
        `}</style>
        <div style={{
          height: 60, display: "flex", alignItems: "center", justifyContent: "space-between",
          padding: "0 16px", borderBottom: "1px solid #F0F0ED",
        }}>
          <Logo size={100} withWord={false} />
          <button
            onClick={onClose}
            style={{
              width: 32, height: 32, borderRadius: 8, border: "none", backgroundColor: "transparent",
              cursor: "pointer", display: "grid", placeItems: "center", color: "#6B6F78",
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        <div style={{ flex: 1, overflowY: "auto", padding: "8px 10px" }}>
          {sections.map((section) => (
            <Fragment key={section.id}>
              {section.title && (
                <div style={{
                  fontSize: "10px", fontWeight: 700, color: "#9CA3AF", textTransform: "uppercase",
                  letterSpacing: "0.06em", padding: "14px 10px 4px",
                }}>
                  {section.title}
                </div>
              )}
              {section.items.map((item) => {
                const Icon = NAV_ICONS[item.icon];
                const iconColor = ICON_COLORS[item.icon] ?? "#6B6F78";
                const isActive = item.key === selected;
                return (
                  <button
                    key={item.key}
                    onClick={() => { onClose(); onNavigate(item.href); }}
                    style={{
                      display: "flex", alignItems: "center", gap: "10px", width: "100%",
                      padding: "10px 10px", borderRadius: "10px", border: "none", cursor: "pointer",
                      backgroundColor: isActive ? "#EEF2FC" : "transparent",
                      color: isActive ? "#1F4FC4" : "#3A3F4A",
                      fontFamily: "'IBM Plex Sans', -apple-system, sans-serif",
                      fontSize: "14px", fontWeight: isActive ? 600 : 400,
                    }}
                  >
                    <Icon style={{ color: isActive ? "#1F4FC4" : iconColor, width: 20, height: 20 }} />
                    <span>{item.label.charAt(0).toUpperCase() + item.label.slice(1)}</span>
                    {!item.built && <Badge size="small" appearance="tint" color="informative">Soon</Badge>}
                  </button>
                );
              })}
            </Fragment>
          ))}
        </div>
      </nav>
    </>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const s = useStyles();
  const config = useConfig();
  const session = useSession();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (st) => st.location.pathname });
  const wide = useMediaQuery("(min-width: 1024px)");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(new Set());

  const metadata = useOrgMetadata(session.user.id, session.roles);
  const perms = useMyMenuPermissions();
  const allSections = navSections(session.roles, config.showUnbuilt, metadata.data);
  const menuKeys = perms.data?.menuKeys;
  const sections: NavSection[] = menuKeys
    ? allSections.map((sec) => ({
        ...sec,
        items: sec.items.filter((item) => menuKeys.includes(item.key)),
      })).filter((sec) => sec.items.length > 0)
    : allSections;
  const items = sections.flatMap((sec) => sec.items);
  const selected = items.find((i) => pathname === i.href || pathname.startsWith(`${i.href}/`))?.key ?? "";
  const role = primaryRole(session.roles);
  const customer = (metadata.data as Record<string, unknown> | undefined)?.orgName as string || config.branding.customerName || "AiQMate";

  const handleNavigate = (href: string) => {
    void navigate({ to: href });
  };

  const handleToggleSection = (id: string) => {
    setCollapsedSections((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  return (
    <div className={s.root}>
      {wide ? (
        <Sidebar
          sections={sections}
          selected={selected}
          collapsedSections={collapsedSections}
          onToggleSection={handleToggleSection}
          onNavigate={handleNavigate}
          session={session}
          role={role}
        />
      ) : (
        <MobileDrawer
          sections={sections}
          selected={selected}
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          onNavigate={handleNavigate}
        />
      )}

      <div className={s.main}>
        <header className={s.header}>
          {!wide && (
            <button
              onClick={() => setMobileOpen(true)}
              aria-label="Menu"
              style={{
                width: 36, height: 36, borderRadius: 8, border: "1px solid #E8EBF0",
                backgroundColor: "#fff", cursor: "pointer", display: "grid", placeItems: "center", color: "#3A3F4A",
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
            </button>
          )}
          <Text weight="semibold" size={400} className={s.customer}>
            {customer}
          </Text>
          <UserMenu session={session} role={role} />
        </header>
        <div style={{ flex: 1, overflowY: "auto" }}>
          <main className={s.content}>{children}</main>
        </div>
      </div>
    </div>
  );
}
