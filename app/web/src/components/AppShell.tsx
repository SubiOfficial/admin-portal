// SPEC-036 US-002 / FR-WEB-042. Navigation of the modules the user's roles may open, and a top bar
// with the customer, the signed-in user and Sign out. Inline navigation from 1024px; an overlay
// drawer with a menu button below that.

import {
  Avatar,
  Badge,
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  Hamburger,
  NavDrawer,
  NavDrawerBody,
  NavDrawerHeader,
  NavItem,
  NavSectionHeader,
  Popover,
  PopoverSurface,
  PopoverTrigger,
  Text,
  Tooltip,
  makeStyles,
  tokens,
} from "@fluentui/react-components";
import { SignOut24Regular } from "@fluentui/react-icons";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { Fragment, useState, type ReactNode } from "react";
import { useConfig } from "@/lib/api/config";
import { useOrgMetadata } from "@/lib/api/metadata";
import { type Role, ROLE_LABEL, primaryRole } from "@/lib/auth/roles";
import { useSession } from "@/lib/auth/session";
import { signOut } from "@/lib/auth/sign-out";
import { useMediaQuery } from "@/lib/media";
import { navSections } from "@/lib/nav";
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

const useStyles = makeStyles({
  root: { display: "flex", minHeight: "100dvh", backgroundColor: "#F5F6F8" },
  drawer: { height: "100dvh", position: "sticky", top: 0, flexShrink: 0, backgroundColor: "#FFFFFF" },
  drawerHeader: { paddingTop: "12px", paddingBottom: "8px", paddingLeft: tokens.spacingHorizontalL, display: "flex", alignItems: "center", justifyContent: "center" },
  navLabel: { display: "flex", alignItems: "center", gap: tokens.spacingHorizontalS, flexGrow: 1, minWidth: 0 },
  navText: { overflowWrap: "break-word", minWidth: 0, fontSize: "13px" },
  navItem: { backgroundColor: "transparent !important" },
  main: { flexGrow: 1, minWidth: 0, display: "flex", flexDirection: "column" },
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
  popoverEmail: { fontSize: "12px", color: "#6B6F78" },
  popoverDivider: { height: "1px", backgroundColor: "#EFEEEA", margin: "0 -12px" },
  logoutBtn: { width: "100%", justifyContent: "flex-start", color: "#B42335", fontWeight: 500 },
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
            <Button
              appearance="subtle"
              icon={<SignOut24Regular />}
              className={s.logoutBtn}
              onClick={() => setShowLogout(true)}
            >
              Sign out
            </Button>
          </div>
        </PopoverSurface>
      </Popover>

      <Dialog open={showLogout} onOpenChange={(_, d) => !d.open && setShowLogout(false)}>
        <DialogSurface>
          <DialogBody>
            <DialogTitle>Sign out?</DialogTitle>
            <DialogContent>
              <Text style={{ color: "#6B6F78" }}>You'll need to sign in again with Microsoft to access the portal.</Text>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setShowLogout(false)}>Cancel</Button>
              <Button appearance="primary" style={{ backgroundColor: "#B42335" }} onClick={() => void signOut()}>Sign out</Button>
            </DialogActions>
          </DialogBody>
        </DialogSurface>
      </Dialog>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const s = useStyles();
  const config = useConfig();
  const session = useSession();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (st) => st.location.pathname });
  const wide = useMediaQuery("(min-width: 1024px)");
  const [open, setOpen] = useState(false);

  const metadata = useOrgMetadata(session.user.id, session.roles);
  const sections = navSections(session.roles, config.showUnbuilt, metadata.data);
  const items = sections.flatMap((sec) => sec.items);
  const selected = items.find((i) => pathname === i.href || pathname.startsWith(`${i.href}/`))?.key ?? "";
  const role = primaryRole(session.roles);
  const customer = (metadata.data as Record<string, unknown> | undefined)?.orgName as string || config.branding.customerName || "AiQMate";

  return (
    <div className={s.root}>
      <NavDrawer
        className={s.drawer}
        type={wide ? "inline" : "overlay"}
        open={wide || open}
        surfaceMotion={wide ? null : undefined}
        onOpenChange={(_, data) => setOpen(data.open)}
        selectedValue={selected}
        aria-label="Portal"
      >
        <NavDrawerHeader className={s.drawerHeader}>
          <a href="https://aiqmate.com/" target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", cursor: "pointer" }}>
            <Logo size={140} withWord={false} />
          </a>
        </NavDrawerHeader>
        <NavDrawerBody>
          {sections.map((section) => (
            <Fragment key={section.id}>
              {section.title && <NavSectionHeader>{section.title}</NavSectionHeader>}
              {section.items.map((item) => {
                const Icon = NAV_ICONS[item.icon];
                const iconColor = ICON_COLORS[item.icon] ?? "#6B6F78";
                return (
                  <NavItem
                    className={s.navItem}
                    key={item.key}
                    value={item.key}
                    href={item.href}
                    icon={<Icon style={{ color: iconColor }} />}
                    onClick={(e) => {
                      e.preventDefault();
                      setOpen(false);
                      void navigate({ to: item.href });
                    }}
                  >
                    <span className={s.navLabel}>
                      <span className={s.navText}>{item.label.charAt(0).toUpperCase() + item.label.slice(1)}</span>
                      {!item.built && (
                        <Badge size="small" appearance="tint" color="informative">
                          Soon
                        </Badge>
                      )}
                    </span>
                  </NavItem>
                );
              })}
            </Fragment>
          ))}
        </NavDrawerBody>
      </NavDrawer>

      <div className={s.main}>
        <header className={s.header}>
          {!wide && (
            <Tooltip content="Menu" relationship="label">
              <Hamburger onClick={() => setOpen(true)} />
            </Tooltip>
          )}
          <Text weight="semibold" size={400} className={s.customer}>
            {customer}
          </Text>
          <UserMenu session={session} role={role} />
        </header>
        <main className={s.content}>{children}</main>
      </div>
    </div>
  );
}
