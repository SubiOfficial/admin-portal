// SPEC-038 US-003 AC-2 / ADR-012 §7. The Super Admin's home: platform insights across every tenant
// in this deployment. Account details, contacts and aggregate counts only, never people's data,
// content or approvals.

import {
  Badge,
  Card,
  MessageBar,
  MessageBarBody,
  ProgressBar,
  Text,
  makeStyles,
  tokens,
} from "@fluentui/react-components";
import { ShieldKeyhole24Regular } from "@fluentui/react-icons";
import { ErrorPanel, KpiTile, LoadingTiles, PageHeader, TrendTable, usePanelStyles } from "@/components/Panels";
import { RequireRoles } from "@/components/RequireRoles";
import { TextLink } from "@/components/TextLink";
import { healthReasonLabel, usePlatformInsights, type PlatformInsights } from "@/lib/api/platform";
import { useSession } from "@/lib/auth/session";
import { formatCount, formatUsd, humanizeEnum } from "@/lib/format";

const useStyles = makeStyles({
  adoptRow: { display: "flex", flexDirection: "column", gap: tokens.spacingVerticalXXS },
  adoptHead: { display: "flex", justifyContent: "space-between", gap: tokens.spacingHorizontalM, flexWrap: "wrap" },
  list: { listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: tokens.spacingVerticalM },
  attention: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: tokens.spacingHorizontalS },
  reasons: { display: "flex", flexWrap: "wrap", gap: tokens.spacingHorizontalXS },
});

const FEATURE_LABEL: Record<string, string> = {
  procedures: "Procedures",
  routines: "Routines",
  inspections: "Inspections",
  tasks: "Tasks",
  audits: "Audits",
  bda: "Breakdown analyses",
  ai: "AI features",
};

function Insights({ data }: { data: PlatformInsights }) {
  const p = usePanelStyles();
  const s = useStyles();
  const total = data.tenants.total;
  return (
    <>
      <section aria-label="Platform counts" className={p.grid}>
        <KpiTile
          label="Tenants"
          value={total}
          hint={`${formatCount(data.tenants.active)} active, ${formatCount(data.tenants.trial)} on trial, ${formatCount(data.tenants.expired)} expired`}
        />
        <KpiTile label="Seats used" value={`${formatCount(data.seats.used)} of ${formatCount(data.seats.limit)}`} />
        <KpiTile
          label="Users signed in, 30 days"
          value={data.users.activeLast30d}
          hint={`${formatCount(data.users.active)} active users in all`}
        />
        <KpiTile
          label={`AI this month (${data.ai.month})`}
          value={formatCount(data.ai.jobs)}
          hint={`jobs, ${formatUsd(data.ai.estCostUsd)} estimated`}
        />
      </section>

      <div className={p.twoCol}>
        <Card className={p.card}>
          <Text as="h2" size={500} weight="semibold">
            Feature adoption
          </Text>
          {data.adoption.length === 0 || total === 0 ? (
            <Text className={p.empty}>No tenants yet.</Text>
          ) : (
            <ul className={s.list}>
              {data.adoption.map((a) => (
                <li key={a.feature} className={s.adoptRow}>
                  <div className={s.adoptHead}>
                    <Text>{FEATURE_LABEL[a.feature] ?? humanizeEnum(a.feature)}</Text>
                    <Text className={p.num}>
                      {formatCount(a.tenantsUsing)} of {formatCount(total)}
                    </Text>
                  </div>
                  <ProgressBar value={total ? a.tenantsUsing / total : 0} thickness="large" aria-label={`${a.feature} adoption`} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className={p.card}>
          <Text as="h2" size={500} weight="semibold">
            Needs attention
          </Text>
          {data.attention.length === 0 ? (
            <Text className={p.empty}>Every tenant is in good shape.</Text>
          ) : (
            <ul className={s.list}>
              {data.attention.map((t) => (
                <li key={t.orgId} className={s.attention}>
                  <TextLink to="/tenants/$orgId" params={{ orgId: t.orgId }}>
                    {t.name}
                  </TextLink>
                  <span className={s.reasons}>
                    {t.reasons.map((r) => (
                      <Badge key={r} appearance="tint" color="warning">
                        {healthReasonLabel(r)}
                      </Badge>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <TrendTable monthly={data.monthly} caption="Last 6 months, all tenants" />
    </>
  );
}

function PlatformPageContent() {
  const p = usePanelStyles();
  const session = useSession();
  const insights = usePlatformInsights(session.user.id);

  return (
    <div className={p.page}>
      <PageHeader
        title="Platform insights"
        sub="Every customer organisation in this deployment, for account care and product decisions."
        aside={<TextLink to="/tenants">View all tenants</TextLink>}
      />

      <MessageBar intent="info" icon={<ShieldKeyhole24Regular />} layout="multiline">
        <MessageBarBody>
          As Super Admin you see each organisation&apos;s account details, its contacts and aggregate counts. You never see
          people&apos;s data, procedures or other content, or approvals. Inside an organisation, its Org Admin manages
          all of that.
        </MessageBarBody>
      </MessageBar>

      {insights.isError ? (
        <ErrorPanel error={insights.error} onRetry={() => void insights.refetch()} />
      ) : insights.data ? (
        <Insights data={insights.data} />
      ) : (
        <LoadingTiles />
      )}
    </div>
  );
}

/** Gate first, so a role that may not open this page never sends its requests. */
export function PlatformPage() {
  return (
    <RequireRoles roles={["SUPER_ADMIN"]}>
      <PlatformPageContent />
    </RequireRoles>
  );
}
