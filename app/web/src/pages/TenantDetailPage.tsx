// SPEC-038 US-002 / US-003 AC-1. One tenant: profile, contacts and aggregate usage, for the Super
// Admin. No user names (other than the contacts), no content titles.

import {
  Badge,
  Button,
  Card,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  Field,
  Input,
  MessageBar,
  MessageBarBody,
  Select,
  Text,
  makeStyles,
  tokens,
} from "@fluentui/react-components";
import { Edit24Regular } from "@fluentui/react-icons";
import { useState, type FormEvent } from "react";
import { ContactsEditor } from "@/components/ContactsEditor";
import { CountsCard, ErrorPanel, KpiTile, LoadingTiles, PageHeader, TrendTable, usePanelStyles } from "@/components/Panels";
import { RequireRoles } from "@/components/RequireRoles";
import { TextLink } from "@/components/TextLink";
import { ApiError } from "@/lib/api/client";
import { GENERAL_MANUFACTURING, metadataErrorMessage, useApplyPack, usePacks } from "@/lib/api/metadata";
import {
  useTenant,
  useTenantContactsApi,
  useUpdateTenantProfile,
  type TenantDetail,
  type TenantProfile,
  type UsageReport,
} from "@/lib/api/platform";
import { ROLE_LABEL, type Role } from "@/lib/auth/roles";
import { useSession } from "@/lib/auth/session";
import { formatCount, formatDay, formatMoment, formatUsd, humanizeEnum } from "@/lib/format";
import { HealthBadges, SubscriptionBadge } from "./TenantsPage";

const useStyles = makeStyles({
  form: { display: "flex", flexDirection: "column", gap: tokens.spacingVerticalM },
  actions: { display: "flex", gap: tokens.spacingHorizontalS, flexWrap: "wrap" },
  dl: { display: "grid", gridTemplateColumns: "minmax(0, 120px) minmax(0, 1fr)", gap: tokens.spacingVerticalS, margin: 0 },
  dt: { color: tokens.colorNeutralForeground2, margin: 0 },
  dd: { margin: 0, overflowWrap: "anywhere" },
  badges: { display: "flex", flexWrap: "wrap", gap: tokens.spacingHorizontalXS },
  packField: { minWidth: "200px", flex: "1 1 200px", maxWidth: "360px" },
  applyButton: { alignSelf: "flex-end" },
  headAside: { display: "flex", flexWrap: "wrap", gap: tokens.spacingHorizontalS, alignItems: "center" },
});

const ADOPTION_LABEL: Record<string, string> = {
  procedures: "Procedures",
  routines: "Routines",
  inspections: "Inspections",
  tasks: "Tasks",
  audits: "Audits",
  bda: "Breakdown analyses",
  ai: "AI features",
};

function ProfileCard({ orgId, profile }: { orgId: string; profile: TenantProfile }) {
  const p = usePanelStyles();
  const s = useStyles();
  const session = useSession();
  const save = useUpdateTenantProfile(session.user.id, orgId);
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState({ industry: "", country: "", website: "" });
  const [error, setError] = useState<string | null>(null);

  function start() {
    setValue({ industry: profile.industry ?? "", country: profile.country ?? "", website: profile.website ?? "" });
    setError(null);
    setEditing(true);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await save.mutateAsync({
        // An emptied field is sent as null so it is cleared, not silently kept.
        industry: value.industry.trim() || null,
        country: value.country.trim() || null,
        website: value.website.trim() || null,
      });
      setEditing(false);
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 400
          ? "Check the details: the website must be a full address starting with https://."
          : "The profile could not be saved. Try again.",
      );
    }
  }

  return (
    <Card className={p.card}>
      <div className={p.cardHead}>
        <Text as="h2" size={500} weight="semibold">
          Profile
        </Text>
        {!editing && (
          <Button icon={<Edit24Regular />} onClick={start}>
            Edit
          </Button>
        )}
      </div>
      {editing ? (
        <form className={s.form} onSubmit={submit} noValidate>
          {error && (
            <MessageBar intent="error" layout="multiline">
              <MessageBarBody>{error}</MessageBarBody>
            </MessageBar>
          )}
          <Field label="Industry">
            <Input value={value.industry} maxLength={120} placeholder="The company's industry" onChange={(_, d) => setValue((v) => ({ ...v, industry: d.value }))} />
          </Field>
          <Field label="Country">
            <Input value={value.country} maxLength={120} placeholder="Country of the head office" onChange={(_, d) => setValue((v) => ({ ...v, country: d.value }))} />
          </Field>
          <Field label="Website">
            <Input type="url" value={value.website} maxLength={120} placeholder="Company website address" onChange={(_, d) => setValue((v) => ({ ...v, website: d.value }))} />
          </Field>
          <div className={s.actions}>
            <Button appearance="primary" type="submit" disabled={save.isPending}>
              {save.isPending ? "Saving" : "Save"}
            </Button>
            <Button onClick={() => setEditing(false)} disabled={save.isPending}>
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <dl className={s.dl}>
          <dt className={s.dt}>Industry</dt>
          <dd className={s.dd}>{profile.industry ?? "Not set"}</dd>
          <dt className={s.dt}>Country</dt>
          <dd className={s.dd}>{profile.country ?? "Not set"}</dd>
          <dt className={s.dt}>Website</dt>
          <dd className={s.dd}>{profile.website ?? "Not set"}</dd>
        </dl>
      )}
    </Card>
  );
}

/**
 * SPEC-039 US-006. The tenant's industry pack. Product configuration, not customer data, so it stays
 * in the platform role (ADR-014 §6); the tenant's own names and fields are never shown here.
 */
function PackCard({ orgId, profile }: { orgId: string; profile: TenantProfile }) {
  const p = usePanelStyles();
  const s = useStyles();
  const session = useSession();
  const packs = usePacks(session.user.id);
  const apply = useApplyPack(session.user.id, orgId);
  const current = profile.industryPack ?? GENERAL_MANUFACTURING;
  const [choice, setChoice] = useState(current.id);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<{ intent: "error" | "success"; text: string } | null>(null);
  const chosen = packs.data?.find((x) => x.id === choice);

  async function doApply() {
    setMessage(null);
    try {
      const res = await apply.mutateAsync(choice);
      setMessage({ intent: "success", text: `${res.pack.name} is now this organisation's industry pack.` });
    } catch (err) {
      setMessage({ intent: "error", text: metadataErrorMessage(err, "The pack could not be applied. Try again.") });
    } finally {
      setConfirming(false);
    }
  }

  return (
    <Card className={p.card}>
      <Text as="h2" size={500} weight="semibold">
        Industry pack
      </Text>
      <Text className={p.sub}>
        Sets the organisation's standard module names, which modules are on and its starter custom fields. The Org Admin can tune them afterwards; their changes are kept.
      </Text>
      <dl className={s.dl}>
        <dt className={s.dt}>Current pack</dt>
        <dd className={s.dd}>{current.name}</dd>
      </dl>
      {message && (
        <MessageBar intent={message.intent} layout="multiline">
          <MessageBarBody>{message.text}</MessageBarBody>
        </MessageBar>
      )}
      {packs.isError ? (
        <ErrorPanel error={packs.error} onRetry={() => void packs.refetch()} />
      ) : (
        <div className={s.actions}>
          <Field label="Industry pack" className={s.packField}>
            <Select value={choice} disabled={!packs.data} onChange={(_, d) => setChoice(d.value)}>
              {(packs.data ?? [current]).map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </Select>
          </Field>
          <Button appearance="primary" className={s.applyButton} disabled={!packs.data || choice === current.id || apply.isPending} onClick={() => setConfirming(true)}>
            Apply
          </Button>
        </div>
      )}
      {chosen?.description && <Text size={200} className={p.sub}>{chosen.description}</Text>}

      <Dialog open={confirming} onOpenChange={(_, d) => setConfirming(d.open)}>
        <DialogSurface>
          <DialogBody>
            <DialogTitle>Apply {chosen?.name ?? "this pack"}?</DialogTitle>
            <DialogContent>
              The organisation's standard names and modules follow this pack, and its starter fields are added where missing. The Org Admin's own changes are kept.
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setConfirming(false)}>Cancel</Button>
              <Button appearance="primary" onClick={() => void doApply()} disabled={apply.isPending}>
                {apply.isPending ? "Applying" : "Apply"}
              </Button>
            </DialogActions>
          </DialogBody>
        </DialogSurface>
      </Dialog>
    </Card>
  );
}

function Usage({ usage }: { usage: UsageReport }) {
  const p = usePanelStyles();
  const s = useStyles();
  const c = usage.content;
  const roles = Object.entries(usage.users.byRole) as [Role, number][];
  return (
    <>
      <section aria-label="Usage at a glance" className={p.grid}>
        <KpiTile label="Active users" value={usage.users.active} hint={`${formatCount(usage.users.activeLast30d)} signed in within 30 days`} />
        <KpiTile label="Published procedures" value={c.procedures.published} hint={`${formatCount(c.procedures.publishedLast30d)} in the last 30 days`} />
        <KpiTile label="Tasks completed, 30 days" value={c.tasks.completedLast30d} hint={`${formatCount(c.tasks.createdLast30d)} created`} />
        <KpiTile
          label={`AI this month (${usage.ai.month})`}
          value={formatCount(usage.ai.jobs)}
          hint={`jobs, ${formatUsd(usage.ai.estCostUsd)} of ${usage.ai.capUsd === null ? "the default cap" : formatUsd(usage.ai.capUsd)}`}
        />
      </section>

      <div className={p.twoCol}>
        <CountsCard
          title="People (counts only)"
          rows={[
            { label: "Active", value: usage.users.active },
            { label: "Invited", value: usage.users.invited },
            { label: "Suspended", value: usage.users.suspended },
            { label: "Deactivated", value: usage.users.deactivated },
            ...roles.map(([r, n]) => ({ label: ROLE_LABEL[r] ?? humanizeEnum(r), value: n })),
          ]}
        />
        <CountsCard
          title="Content and work"
          rows={[
            { label: "Procedures published", value: c.procedures.published },
            { label: "Procedures pending approval", value: c.procedures.pendingApproval },
            { label: "Routines active", value: c.routines.active },
            { label: "Inspections published", value: c.routines.inspectionsPublished },
            { label: "Tasks open or in progress", value: c.tasks.open + c.tasks.inProgress },
            { label: "Tasks overdue", value: c.tasks.overdue, warn: true },
            { label: "Audits", value: c.audits.total },
            { label: "Breakdown analyses", value: c.bdas.total },
          ]}
        />
      </div>

      <Card className={p.card}>
        <Text as="h2" size={500} weight="semibold">
          Features used
        </Text>
        <div className={s.badges}>
          {Object.entries(usage.adoption).map(([feature, used]) => (
            <Badge key={feature} appearance={used ? "filled" : "outline"} color={used ? "brand" : "informative"}>
              {(ADOPTION_LABEL[feature] ?? humanizeEnum(feature)) + (used ? "" : " (not used)")}
            </Badge>
          ))}
        </div>
        <Text size={200} className={p.sub}>
          Counted {formatMoment(usage.generatedAt)}.
        </Text>
      </Card>

      <TrendTable monthly={c.monthly} caption="Last 6 months" />
    </>
  );
}

function Detail({ orgId, data }: { orgId: string; data: TenantDetail }) {
  const p = usePanelStyles();
  const s = useStyles();
  const session = useSession();
  const contactsApi = useTenantContactsApi(session.user.id, orgId);
  const t = data.tenant;
  return (
    <>
      <PageHeader
        title={t.name}
        sub={`Seats ${formatCount(t.seats.used)} of ${formatCount(t.seats.limit)}. Trial ${
          t.subscription.trialEndsAt ? `ends ${formatDay(t.subscription.trialEndsAt)}` : "not set"
        }. Last activity ${t.lastActivityAt ? formatDay(t.lastActivityAt) : "none yet"}.`}
        aside={
          <span className={s.headAside}>
            <SubscriptionBadge status={t.subscription.status} />
            <HealthBadges tenant={t} />
          </span>
        }
      />
      <div className={p.twoCol}>
        <ProfileCard orgId={orgId} profile={data.profile} />
        <ContactsEditor
          description="The people San-Tech contacts about this account. The customer's Org Admin can update them too."
          contacts={data.contacts}
          isLoading={false}
          error={null}
          onRetry={() => undefined}
          api={contactsApi}
        />
      </div>
      <PackCard orgId={orgId} profile={data.profile} />
      <Usage usage={data.usage} />
    </>
  );
}

function TenantDetailContent({ orgId }: { orgId: string }) {
  const p = usePanelStyles();
  const session = useSession();
  const tenant = useTenant(session.user.id, orgId);
  return (
    <div className={p.page}>
      <TextLink to="/tenants">Back to tenants</TextLink>
      {tenant.isError ? (
        <ErrorPanel error={tenant.error} onRetry={() => void tenant.refetch()} />
      ) : tenant.data ? (
        <Detail orgId={orgId} data={tenant.data} />
      ) : (
        <LoadingTiles />
      )}
    </div>
  );
}

/** Gate first, so a role that may not open this page never sends its requests. */
export function TenantDetailPage({ orgId }: { orgId: string }) {
  return (
    <RequireRoles roles={["SUPER_ADMIN"]}>
      <TenantDetailContent orgId={orgId} />
    </RequireRoles>
  );
}
