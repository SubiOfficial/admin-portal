// SPEC-036 US-002 / FR-WEB-042. Navigation of the modules the user's roles may open, and a top bar
// with the customer, the signed-in user and Sign out. Inline navigation from 1024px; an overlay
// drawer with a menu button below that.

import {
  Avatar,
  Badge,
  Button,
  Hamburger,
  NavDrawer,
  NavDrawerBody,
  NavDrawerHeader,
  NavItem,
  NavSectionHeader,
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
import { ROLE_LABEL, primaryRole } from "@/lib/auth/roles";
import { useSession } from "@/lib/auth/session";
import { signOut } from "@/lib/auth/sign-out";
import { useMediaQuery } from "@/lib/media";
import { navSections } from "@/lib/nav";
import { Logo } from "./Logo";
import { NAV_ICONS } from "./NavIcon";

const useStyles = makeStyles({
  root: { display: "flex", minHeight: "100dvh", backgroundColor: tokens.colorNeutralBackground2 },
  // flexShrink 0: next to a wide table the inline sidebar was squeezed and broke labels mid-word.
  drawer: { height: "100dvh", position: "sticky", top: 0, flexShrink: 0 },
  drawerHeader: { paddingTop: tokens.spacingVerticalL, paddingLeft: tokens.spacingHorizontalL },
  navLabel: { display: "flex", alignItems: "center", gap: tokens.spacingHorizontalS, flexGrow: 1, minWidth: 0 },
  navText: { overflowWrap: "break-word", minWidth: 0 },
  main: { flexGrow: 1, minWidth: 0, display: "flex", flexDirection: "column" },
  header: {
    position: "sticky",
    top: 0,
    zIndex: 10,
    display: "flex",
    alignItems: "center",
    gap: tokens.spacingHorizontalM,
    minHeight: "56px",
    padding: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalL}`,
    backgroundColor: tokens.colorNeutralBackground1,
    borderBottom: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`,
    boxSizing: "border-box",
  },
  customer: { minWidth: 0, overflowWrap: "anywhere", flexShrink: 1 },
  user: { marginLeft: "auto", display: "flex", alignItems: "center", gap: tokens.spacingHorizontalS, minWidth: 0 },
  userText: { display: "flex", flexDirection: "column", alignItems: "flex-end", minWidth: 0, "@media (max-width: 599px)": { display: "none" } },
  role: { color: tokens.colorNeutralForeground3 },
  content: {
    width: "100%",
    maxWidth: "1280px",
    margin: "0 auto",
    padding: `${tokens.spacingVerticalXXL} ${tokens.spacingHorizontalL}`,
    boxSizing: "border-box",
  },
});

export function AppShell({ children }: { children: ReactNode }) {
  const s = useStyles();
  const config = useConfig();
  const session = useSession();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (st) => st.location.pathname });
  const wide = useMediaQuery("(min-width: 1024px)");
  const [open, setOpen] = useState(false);

  // SPEC-039 US-001: the Work section follows the tenant's metadata. A Super Admin sends no request.
  const metadata = useOrgMetadata(session.user.id, session.roles);
  const sections = navSections(session.roles, config.showUnbuilt, metadata.data);
  const items = sections.flatMap((sec) => sec.items);
  // Always a string: on a page outside the user's menu (e.g. a module their role cannot open) nothing
  // is selected, and passing undefined would flip the NavDrawer from controlled to uncontrolled.
  const selected = items.find((i) => pathname === i.href || pathname.startsWith(`${i.href}/`))?.key ?? "";
  const role = primaryRole(session.roles);
  const customer = config.branding.customerName || "AiQMate";

  return (
    <div className={s.root}>
      <NavDrawer
        className={s.drawer}
        type={wide ? "inline" : "overlay"}
        open={wide || open}
        // The permanent wide-screen sidebar must not slide in on every page load (sign-in, refresh);
        // the phone drawer keeps its slide-in.
        surfaceMotion={wide ? null : undefined}
        onOpenChange={(_, data) => setOpen(data.open)}
        selectedValue={selected}
        aria-label="Portal"
      >
        <NavDrawerHeader className={s.drawerHeader}>
          <Logo size={28} />
        </NavDrawerHeader>
        <NavDrawerBody>
          {sections.map((section) => (
            <Fragment key={section.id}>
              {section.title && <NavSectionHeader>{section.title}</NavSectionHeader>}
              {section.items.map((item) => {
                const Icon = NAV_ICONS[item.icon];
                return (
                  <NavItem
                    key={item.key}
                    value={item.key}
                    href={item.href}
                    icon={<Icon />}
                    onClick={(e) => {
                      e.preventDefault();
                      setOpen(false);
                      void navigate({ to: item.href });
                    }}
                  >
                    <span className={s.navLabel}>
                      <span className={s.navText}>{item.label}</span>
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
          <div className={s.user}>
            <div className={s.userText}>
              <Text weight="semibold">{session.user.displayName}</Text>
              {role && (
                <Text size={200} className={s.role}>
                  {ROLE_LABEL[role]}
                </Text>
              )}
            </div>
            <Avatar name={session.user.displayName} color="colorful" aria-hidden="true" />
            <Button appearance="subtle" icon={<SignOut24Regular />} onClick={() => void signOut()}>
              Sign out
            </Button>
          </div>
        </header>
        <main className={s.content}>{children}</main>
      </div>
    </div>
  );
}
