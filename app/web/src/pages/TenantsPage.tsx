// SPEC-038 US-001. Every customer organisation at a glance, for the Super Admin.

import {
  Badge,
  Card,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
  Text,
  makeStyles,
  mergeClasses,
  tokens,
  type BadgeProps,
} from "@fluentui/react-components";
import { ErrorPanel, LoadingTiles, PageHeader, usePanelStyles } from "@/components/Panels";
import { RequireRoles } from "@/components/RequireRoles";
import { TextLink } from "@/components/TextLink";
import { healthReasonLabel, useTenants, type SubscriptionStatus, type TenantSummary } from "@/lib/api/platform";
import { useSession } from "@/lib/auth/session";
import { formatCount, formatDay } from "@/lib/format";

const useStyles = makeStyles({
  // In a table cell, one badge per line: the column stays as wide as the longest reason.
  reasons: { display: "flex", flexWrap: "wrap", gap: tokens.spacingHorizontalXS },
  stacked: { flexDirection: "column", alignItems: "flex-start" },
  contact: { display: "flex", flexDirection: "column", minWidth: 0 },
  wrap: { overflowWrap: "anywhere" },
  muted: { color: tokens.colorNeutralForeground3 },
});

export const SUBSCRIPTION_LABEL: Record<SubscriptionStatus, string> = { TRIAL: "Trial", ACTIVE: "Active", EXPIRED: "Expired" };
const SUBSCRIPTION_COLOR: Record<SubscriptionStatus, BadgeProps["color"]> = {
  TRIAL: "warning",
  ACTIVE: "success",
  EXPIRED: "danger",
};

export function SubscriptionBadge({ status }: { status: SubscriptionStatus }) {
  const p = usePanelStyles();
  return (
    <Badge className={p.nowrap} appearance="tint" color={SUBSCRIPTION_COLOR[status] ?? "informative"}>
      {SUBSCRIPTION_LABEL[status] ?? status}
    </Badge>
  );
}

export function HealthBadges({ tenant, stacked = false }: { tenant: Pick<TenantSummary, "health" | "reasons">; stacked?: boolean }) {
  const s = useStyles();
  const p = usePanelStyles();
  if (tenant.health === "OK" || tenant.reasons.length === 0) {
    return (
      <Badge className={p.nowrap} appearance="tint" color="success">
        Healthy
      </Badge>
    );
  }
  return (
    <span className={mergeClasses(s.reasons, stacked && s.stacked)}>
      {tenant.reasons.map((r) => (
        <Badge key={r} className={p.nowrap} appearance="tint" color="warning">
          {healthReasonLabel(r)}
        </Badge>
      ))}
    </span>
  );
}

export function TenantsTable({ items }: { items: TenantSummary[] }) {
  const p = usePanelStyles();
  const s = useStyles();
  if (items.length === 0) return <Text className={p.empty}>No customer organisations yet.</Text>;
  return (
    <div className={p.scroll}>
      <Table aria-label="Tenants" size="medium" className={mergeClasses(p.table, p.tableWidest)}>
        <TableHeader>
          <TableRow>
            <TableHeaderCell>Organisation</TableHeaderCell>
            <TableHeaderCell>Subscription</TableHeaderCell>
            <TableHeaderCell>Trial ends</TableHeaderCell>
            <TableHeaderCell>Seats</TableHeaderCell>
            <TableHeaderCell>Primary contact</TableHeaderCell>
            <TableHeaderCell>Signed in, 30 days</TableHeaderCell>
            <TableHeaderCell>Last activity</TableHeaderCell>
            <TableHeaderCell>Health</TableHeaderCell>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((t) => (
            <TableRow key={t.orgId}>
              <TableCell>
                <TextLink to="/tenants/$orgId" params={{ orgId: t.orgId }} className={s.wrap}>
                  {t.name}
                </TextLink>
              </TableCell>
              <TableCell>
                <SubscriptionBadge status={t.subscription.status} />
              </TableCell>
              <TableCell>{t.subscription.trialEndsAt ? formatDay(t.subscription.trialEndsAt) : "No trial"}</TableCell>
              <TableCell className={p.num}>
                {formatCount(t.seats.used)} of {formatCount(t.seats.limit)}
              </TableCell>
              <TableCell>
                {t.primaryContact ? (
                  <span className={s.contact}>
                    <Text className={s.wrap}>{t.primaryContact.name}</Text>
                    <Text size={200} className={mergeClasses(s.wrap, s.muted)}>
                      {t.primaryContact.email}
                    </Text>
                  </span>
                ) : (
                  <Text className={s.muted}>No primary contact</Text>
                )}
              </TableCell>
              <TableCell className={p.num}>{formatCount(t.activeUsers30d)}</TableCell>
              <TableCell>{t.lastActivityAt ? formatDay(t.lastActivityAt) : "No activity yet"}</TableCell>
              <TableCell>
                <HealthBadges tenant={t} stacked />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function TenantsPageContent() {
  const p = usePanelStyles();
  const session = useSession();
  const tenants = useTenants(session.user.id);
  return (
    <div className={p.page}>
      <PageHeader title="Tenants" sub="Customer organisations: subscription, seats, contacts and usage." />
      {tenants.isError ? (
        <ErrorPanel error={tenants.error} onRetry={() => void tenants.refetch()} />
      ) : tenants.data ? (
        <Card className={p.card}>
          <TenantsTable items={tenants.data} />
        </Card>
      ) : (
        <LoadingTiles count={2} />
      )}
    </div>
  );
}

/** Gate first, so a role that may not open this page never sends its requests. */
export function TenantsPage() {
  return (
    <RequireRoles roles={["SUPER_ADMIN"]}>
      <TenantsPageContent />
    </RequireRoles>
  );
}
