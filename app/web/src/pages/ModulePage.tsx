// SPEC-039 US-001 AC-2..3, US-002; SPEC-040 US-002, US-003, US-005. One page for every Work module,
// titled with the tenant's name for it. Procedures, routines, inspections, guides and BDAs come from
// Lookup; tasks from activities; audits from GET /audits. A module the tenant switched off says so
// and sends no list request. Opening an item shows its attributes as the user's role may see them.

import {
  Badge,
  Button,
  Card,
  DrawerBody,
  DrawerHeader,
  DrawerHeaderTitle,
  OverlayDrawer,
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
} from "@fluentui/react-components";
import { Dismiss24Regular } from "@fluentui/react-icons";
import { useState, type ReactNode } from "react";
import { AttributesForm } from "@/components/AttributesForm";
import { ErrorPanel, LoadingTiles, PageHeader, usePanelStyles } from "@/components/Panels";
import { RequireRoles } from "@/components/RequireRoles";
import { TextLink } from "@/components/TextLink";
import {
  featureForModule,
  useItemAttributes,
  useMissingAttributes,
  useSaveItemAttributes,
  type FeatureKey,
} from "@/lib/api/attributes";
import { isModuleEnabled, moduleName, useOrgMetadata, type EffectiveMetadata } from "@/lib/api/metadata";
import {
  useAuditList,
  useLookupList,
  useTaskList,
  type ActivityItem,
  type AuditItem,
  type LookupItem,
} from "@/lib/api/work";
import { useSession } from "@/lib/auth/session";
import { formatDay, formatMoment, humanizeEnum } from "@/lib/format";
import { moduleBySlug, type ModuleDef } from "@/lib/modules";
import { WORK_ROLES } from "@/lib/nav";

const useStyles = makeStyles({
  card: { padding: tokens.spacingHorizontalXXL, alignItems: "center", textAlign: "center", gap: tokens.spacingVerticalS },
  row: { cursor: "pointer" },
  wrap: { overflowWrap: "anywhere" },
  muted: { color: tokens.colorNeutralForeground3 },
  title: { display: "flex", flexDirection: "column", alignItems: "flex-start", gap: tokens.spacingVerticalXXS, minWidth: 0 },
  more: { display: "flex", justifyContent: "center", paddingTop: tokens.spacingVerticalM },
  drawerBody: { display: "flex", flexDirection: "column", gap: tokens.spacingVerticalL, paddingBottom: tokens.spacingVerticalXXL },
  dl: { display: "grid", gridTemplateColumns: "minmax(0, 120px) minmax(0, 1fr)", gap: tokens.spacingVerticalS, margin: 0 },
  dt: { color: tokens.colorNeutralForeground2, margin: 0 },
  dd: { margin: 0, overflowWrap: "anywhere" },
});

/** The core details the side panel shows, already as words. */
interface Selected {
  id: string;
  title: string;
  details: [string, string][];
}

function MessageCard({ title, body }: { title: string; body: string }) {
  const s = useStyles();
  return (
    <Card className={s.card}>
      <Text as="h1" size={500} weight="semibold" className={s.wrap}>
        {title}
      </Text>
      <Text className={s.wrap}>{body}</Text>
      <TextLink to="/dashboard">Go to the dashboard</TextLink>
    </Card>
  );
}

/**
 * SPEC-040 US-003 AC-4: the ids among these rows that miss required attributes the user can see.
 * Items submitted from the phone (which does not know attributes yet) show up here.
 */
function useMissingIds(feature: FeatureKey | null, ids: readonly string[]): Set<string> {
  const session = useSession();
  const missing = useMissingAttributes(session.user.id, feature, ids);
  return new Set(Object.keys(missing.data?.items ?? {}).filter((id) => (missing.data?.items[id] ?? []).length > 0));
}

/** The title cell, with the missing-attributes badge under it. */
function TitleCell({ title, missing }: { title: string; missing: boolean }) {
  const p = usePanelStyles();
  const s = useStyles();
  return (
    <TableCell>
      <span className={s.title}>
        <span className={s.wrap}>{title}</span>
        {missing && (
          <Badge className={p.nowrap} appearance="tint" color="warning">
            Missing required attributes
          </Badge>
        )}
      </span>
    </TableCell>
  );
}

/** A clickable row: the whole row opens the item, by mouse or keyboard. */
function ItemRow({ onOpen, children }: { onOpen: () => void; children: ReactNode }) {
  const s = useStyles();
  return (
    <TableRow
      className={s.row}
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen();
        }
      }}
    >
      {children}
    </TableRow>
  );
}

function LookupTable({ def, plural, onOpen }: { def: ModuleDef; plural: string; onOpen: (sel: Selected) => void }) {
  const p = usePanelStyles();
  const s = useStyles();
  const session = useSession();
  const type = def.source?.kind === "lookup" ? def.source.type : null;
  const list = useLookupList(session.user.id, type);
  const items = list.data?.data ?? [];
  const missing = useMissingIds(featureForModule(def.key), items.map((i) => i.id));
  if (list.isError) return <ErrorPanel error={list.error} onRetry={() => void list.refetch()} />;
  if (!list.data) return <LoadingTiles count={2} />;
  const open = (i: LookupItem) =>
    onOpen({
      id: i.id,
      title: i.title,
      details: [
        ["Code", i.templateId || "No code"],
        ["Status", humanizeEnum(i.status)],
        ["Category", i.category ? humanizeEnum(i.category) : "No category"],
        ["Asset", i.assetName ?? "All assets"],
        ["Created by", i.createdByName || "Unknown"],
        ["Updated", formatMoment(i.updatedAt)],
      ],
    });
  return (
    <Card className={p.card}>
      {items.length === 0 ? (
        <Text className={p.empty}>No {plural.toLowerCase()} yet.</Text>
      ) : (
        <div className={p.scroll}>
          <Table aria-label={plural} size="medium" className={mergeClasses(p.table, p.tableWide)}>
            <TableHeader>
              <TableRow>
                <TableHeaderCell>Title</TableHeaderCell>
                <TableHeaderCell>Code</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
                <TableHeaderCell>Category</TableHeaderCell>
                <TableHeaderCell>Asset</TableHeaderCell>
                <TableHeaderCell>Updated</TableHeaderCell>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((i) => (
                <ItemRow key={i.id} onOpen={() => open(i)}>
                  <TitleCell title={i.title} missing={missing.has(i.id)} />
                  <TableCell className={p.nowrap}>{i.templateId || "No code"}</TableCell>
                  <TableCell className={p.nowrap}>{humanizeEnum(i.status)}</TableCell>
                  <TableCell>{i.category ? humanizeEnum(i.category) : <span className={s.muted}>No category</span>}</TableCell>
                  <TableCell className={s.wrap}>{i.assetName ?? <span className={s.muted}>All assets</span>}</TableCell>
                  <TableCell className={p.nowrap}>{formatDay(i.updatedAt)}</TableCell>
                </ItemRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </Card>
  );
}

function LoadMore({ show, busy, onMore }: { show: boolean; busy: boolean; onMore: () => void }) {
  const s = useStyles();
  if (!show) return null;
  return (
    <div className={s.more}>
      <Button onClick={onMore} disabled={busy}>
        {busy ? "Loading" : "Load more"}
      </Button>
    </div>
  );
}

function TaskTable({ def, plural, onOpen }: { def: ModuleDef; plural: string; onOpen: (sel: Selected) => void }) {
  const p = usePanelStyles();
  const s = useStyles();
  const session = useSession();
  const list = useTaskList(session.user.id, true);
  const items = list.data?.pages.flatMap((pg) => pg.data) ?? [];
  const missing = useMissingIds(featureForModule(def.key), items.map((t) => t.id));
  if (list.isError) return <ErrorPanel error={list.error} onRetry={() => void list.refetch()} />;
  if (!list.data) return <LoadingTiles count={2} />;
  const open = (t: ActivityItem) =>
    onOpen({
      id: t.id,
      title: t.title,
      details: [
        ["Status", humanizeEnum(t.status)],
        ["Assigned to", t.assignedToName ?? "Not assigned"],
        ["Due", t.dueDate ? formatDay(t.dueDate) : "No due date"],
        ["Asset", t.assetFullPath ?? "No asset"],
        ["Created", formatMoment(t.createdAt)],
      ],
    });
  return (
    <Card className={p.card}>
      {items.length === 0 ? (
        <Text className={p.empty}>No {plural.toLowerCase()} yet.</Text>
      ) : (
        <>
          <div className={p.scroll}>
            <Table aria-label={plural} size="medium" className={mergeClasses(p.table, p.tableWide)}>
              <TableHeader>
                <TableRow>
                  <TableHeaderCell>Title</TableHeaderCell>
                  <TableHeaderCell>Status</TableHeaderCell>
                  <TableHeaderCell>Assigned to</TableHeaderCell>
                  <TableHeaderCell>Due</TableHeaderCell>
                  <TableHeaderCell>Asset</TableHeaderCell>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((t) => (
                  <ItemRow key={t.id} onOpen={() => open(t)}>
                    <TitleCell title={t.title} missing={missing.has(t.id)} />
                    <TableCell className={p.nowrap}>{humanizeEnum(t.status)}</TableCell>
                    <TableCell className={s.wrap}>{t.assignedToName ?? <span className={s.muted}>Not assigned</span>}</TableCell>
                    <TableCell className={p.nowrap}>{t.dueDate ? formatDay(t.dueDate) : <span className={s.muted}>No due date</span>}</TableCell>
                    <TableCell className={s.wrap}>{t.assetFullPath ?? <span className={s.muted}>No asset</span>}</TableCell>
                  </ItemRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <LoadMore show={list.hasNextPage} busy={list.isFetchingNextPage} onMore={() => void list.fetchNextPage()} />
        </>
      )}
    </Card>
  );
}

/** SPEC-040: audits, newest first, so their attributes can be read and edited on the portal. */
function AuditTable({ def, plural, onOpen }: { def: ModuleDef; plural: string; onOpen: (sel: Selected) => void }) {
  const p = usePanelStyles();
  const session = useSession();
  const list = useAuditList(session.user.id, true);
  const items = list.data?.pages.flatMap((pg) => pg.data) ?? [];
  const missing = useMissingIds(featureForModule(def.key), items.map((a) => a.id));
  if (list.isError) return <ErrorPanel error={list.error} onRetry={() => void list.refetch()} />;
  if (!list.data) return <LoadingTiles count={2} />;
  const open = (a: AuditItem) =>
    onOpen({
      id: a.id,
      title: a.title,
      details: [
        ["Status", humanizeEnum(a.status)],
        ["Created", formatMoment(a.createdAt)],
        ["Updated", formatMoment(a.updatedAt)],
      ],
    });
  return (
    <Card className={p.card}>
      {items.length === 0 ? (
        <Text className={p.empty}>No {plural.toLowerCase()} yet.</Text>
      ) : (
        <>
          <div className={p.scroll}>
            <Table aria-label={plural} size="medium" className={mergeClasses(p.table, p.tableWide)}>
              <TableHeader>
                <TableRow>
                  <TableHeaderCell>Title</TableHeaderCell>
                  <TableHeaderCell>Status</TableHeaderCell>
                  <TableHeaderCell>Created</TableHeaderCell>
                  <TableHeaderCell>Updated</TableHeaderCell>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((a) => (
                  <ItemRow key={a.id} onOpen={() => open(a)}>
                    <TitleCell title={a.title} missing={missing.has(a.id)} />
                    <TableCell className={p.nowrap}>{humanizeEnum(a.status)}</TableCell>
                    <TableCell className={p.nowrap}>{formatDay(a.createdAt)}</TableCell>
                    <TableCell className={p.nowrap}>{formatDay(a.updatedAt)}</TableCell>
                  </ItemRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <LoadMore show={list.hasNextPage} busy={list.isFetchingNextPage} onMore={() => void list.fetchNextPage()} />
        </>
      )}
    </Card>
  );
}

function ItemAttributesPanel({ feature, id }: { feature: FeatureKey; id: string }) {
  const session = useSession();
  const attrs = useItemAttributes(session.user.id, feature, id);
  const save = useSaveItemAttributes(session.user.id, feature, id);
  if (attrs.isError) return <ErrorPanel error={attrs.error} onRetry={() => void attrs.refetch()} />;
  if (!attrs.data) return <LoadingTiles count={1} />;
  return (
    <AttributesForm
      // A fresh form per item and per saved version, so the draft starts from what is stored.
      key={`${id}-${JSON.stringify(attrs.data.attributes.map((a) => a.value))}`}
      data={attrs.data}
      onSave={(values) => save.mutateAsync(values)}
    />
  );
}

function ItemDrawer({ def, singular, selected, onClose }: { def: ModuleDef; singular: string; selected: Selected | null; onClose: () => void }) {
  const s = useStyles();
  const feature = featureForModule(def.key);
  return (
    <OverlayDrawer position="end" size="medium" open={selected !== null} onOpenChange={(_, d) => !d.open && onClose()}>
      <DrawerHeader>
        <DrawerHeaderTitle
          action={<Button appearance="subtle" aria-label="Close" icon={<Dismiss24Regular />} onClick={onClose} />}
        >
          <span className={s.wrap}>{selected?.title ?? singular}</span>
        </DrawerHeaderTitle>
      </DrawerHeader>
      <DrawerBody className={s.drawerBody}>
        {selected && (
          <>
            <dl className={s.dl}>
              {selected.details.map(([label, value]) => (
                <div key={label} style={{ display: "contents" }}>
                  <dt className={s.dt}>{label}</dt>
                  <dd className={s.dd}>{value}</dd>
                </div>
              ))}
            </dl>
            {feature && (
              <section aria-label="Attributes">
                <Text as="h2" size={400} weight="semibold" block>
                  Attributes
                </Text>
                <ItemAttributesPanel feature={feature} id={selected.id} />
              </section>
            )}
          </>
        )}
      </DrawerBody>
    </OverlayDrawer>
  );
}

function ModuleContent({ def, meta }: { def: ModuleDef; meta: EffectiveMetadata }) {
  const p = usePanelStyles();
  const [selected, setSelected] = useState<Selected | null>(null);
  const plural = moduleName(meta, def.key, "plural");
  const singular = moduleName(meta, def.key, "singular");

  // US-001 AC-3: switched off, the page says so and asks for nothing.
  if (!isModuleEnabled(meta, def.key)) {
    return <MessageCard title={plural} body={`${plural} is turned off for your organisation.`} />;
  }
  if (def.source === null) {
    return <MessageCard title={plural} body="This page is not built yet." />;
  }
  const sub = featureForModule(def.key)
    ? `${plural} of your organisation. Open one to see its details and attributes.`
    : `${plural} of your organisation. Open one to see its details.`;
  return (
    <div className={p.page}>
      <PageHeader title={plural} sub={sub} />
      {def.source.kind === "activities" ? (
        <TaskTable def={def} plural={plural} onOpen={setSelected} />
      ) : def.source.kind === "audits" ? (
        <AuditTable def={def} plural={plural} onOpen={setSelected} />
      ) : (
        <LookupTable def={def} plural={plural} onOpen={setSelected} />
      )}
      <ItemDrawer def={def} singular={singular} selected={selected} onClose={() => setSelected(null)} />
    </div>
  );
}

function ModulePageContent({ def }: { def: ModuleDef }) {
  const session = useSession();
  // The metadata decides whether the module is on, so the list waits for it.
  const meta = useOrgMetadata(session.user.id, session.roles);
  if (meta.isError) return <ErrorPanel error={meta.error} onRetry={() => void meta.refetch()} />;
  if (!meta.data) return <LoadingTiles />;
  return <ModuleContent def={def} meta={meta.data} />;
}

/** Gate first, so a role that may not open this page never sends its requests. */
export function ModulePage({ slug }: { slug: string }) {
  const def = moduleBySlug(slug);
  if (!def) return <MessageCard title="This page could not be found" body="There is no module at this address." />;
  return (
    <RequireRoles roles={WORK_ROLES}>
      <ModulePageContent def={def} />
    </RequireRoles>
  );
}
