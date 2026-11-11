// SPEC-039 US-003 / US-004, SPEC-040 US-001. The Org Admin's own organisation: its industry pack
// (read-only, set by San-Tech), its names for each module, which modules are on and in what order, and
// its attributes per feature with who may see and change each one (replaces SPEC-039 custom fields).

import {
  Badge,
  Button,
  Card,
  Checkbox,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  Field,
  Input,
  MessageBar,
  Radio,
  RadioGroup,
  MessageBarBody,
  Select,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
  Text,
  Textarea,
  makeStyles,
  mergeClasses,
  tokens,
} from "@fluentui/react-components";
import { Add24Regular, ArrowDown24Regular, ArrowUp24Regular, Edit24Regular } from "@fluentui/react-icons";
import { useMemo, useState, type FormEvent } from "react";
import { ErrorPanel, LoadingTiles, PageHeader, usePanelStyles } from "@/components/Panels";
import { RequireRoles } from "@/components/RequireRoles";
import {
  ACCESS_LABEL,
  ACCESS_LEVELS,
  ACCESS_ROLES,
  ACCESS_ROLE_LABEL,
  ATTRIBUTE_KINDS,
  ATTRIBUTE_KIND_LABEL,
  DEFAULT_ACCESS,
  FEATURE_KEYS,
  MAX_ACTIVE_ATTRIBUTES,
  accessSummary,
  attributeErrorMessage,
  useAttributeMutations,
  useOrgAttributes,
  type Access,
  type AccessMatrix,
  type AttributeDefinition,
  type AttributeKind,
  type FeatureKey,
} from "@/lib/api/attributes";
import {
  metadataErrorMessage,
  moduleName,
  useOrgMetadata,
  useResetModules,
  useSaveModules,
  type EffectiveMetadata,
  type ModuleInput,
} from "@/lib/api/metadata";
import { useSession } from "@/lib/auth/session";
import { ATTRIBUTE_KEY_RE, keyFromLabel, parseOptions } from "@/lib/attributeValues";
import { MODULE_REGISTRY } from "@/lib/modules";

const MAX_NAME = 40;

const useStyles = makeStyles({
  form: { display: "flex", flexDirection: "column", gap: tokens.spacingVerticalM },
  actions: { display: "flex", flexWrap: "wrap", gap: tokens.spacingHorizontalS, alignItems: "center" },
  orderCell: { display: "flex", gap: tokens.spacingHorizontalXXS },
  nameInput: { minWidth: "140px", width: "100%" },
  muted: { color: tokens.colorNeutralForeground3, overflowWrap: "anywhere" },
  wrap: { overflowWrap: "anywhere" },
  moduleSelect: { maxWidth: "320px" },
  badges: { display: "flex", flexWrap: "wrap", gap: tokens.spacingHorizontalXS },
});

/** The editable rows, in display order; `order` is re-numbered from the position on save. */
function rowsFrom(meta: EffectiveMetadata): ModuleInput[] {
  return [...meta.modules]
    .sort((a, b) => a.order - b.order)
    .map((m) => ({ key: m.key, enabled: m.enabled, order: m.order, singular: m.singular, plural: m.plural }));
}

/** US-003 AC-1: every row is sent, with its position as the order. */
export function modulesPayload(rows: ModuleInput[]): ModuleInput[] {
  return rows.map((r, i) => ({ ...r, singular: r.singular.trim(), plural: r.plural.trim(), order: i + 1 }));
}

/** FR-MD-007 and US-003 AC-3, checked before sending. */
export function modulesProblem(rows: ModuleInput[]): string | null {
  if (!rows.some((r) => r.enabled)) return "Keep at least one module switched on.";
  for (const r of rows) {
    const label = MODULE_REGISTRY[r.key].plural;
    if (!r.singular.trim() || !r.plural.trim()) return `${label}: both names are needed.`;
    if (r.singular.trim().length > MAX_NAME || r.plural.trim().length > MAX_NAME) return `${label}: use ${MAX_NAME} characters or fewer.`;
  }
  return null;
}

function PackCard({ meta }: { meta: EffectiveMetadata }) {
  const p = usePanelStyles();
  const s = useStyles();
  return (
    <Card className={p.card}>
      <Text as="h2" size={500} weight="semibold">
        Industry pack
      </Text>
      <Text weight="semibold" className={s.wrap}>
        {meta.pack.name}
      </Text>
      <Text className={s.muted}>Set by San-Tech when your organisation was set up. Your changes below apply on top of it.</Text>
    </Card>
  );
}

function ModulesCard({ meta }: { meta: EffectiveMetadata }) {
  const p = usePanelStyles();
  const s = useStyles();
  const session = useSession();
  const save = useSaveModules(session.user.id);
  const reset = useResetModules(session.user.id);
  const [rows, setRows] = useState<ModuleInput[]>(() => rowsFrom(meta));
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const byKey = useMemo(() => new Map(meta.modules.map((m) => [m.key, m])), [meta]);

  const update = (i: number, patch: Partial<ModuleInput>) => {
    setSaved(false);
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  };
  const move = (i: number, by: -1 | 1) => {
    setSaved(false);
    setRows((rs) => {
      const j = i + by;
      if (j < 0 || j >= rs.length) return rs;
      const next = [...rs];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    const problem = modulesProblem(rows);
    if (problem) {
      setError(problem);
      return;
    }
    try {
      const data = await save.mutateAsync(modulesPayload(rows));
      setRows(rowsFrom(data));
      setSaved(true);
    } catch (err) {
      setError(metadataErrorMessage(err));
    }
  }

  async function doReset() {
    setError(null);
    try {
      const data = await reset.mutateAsync();
      setRows(rowsFrom(data));
      setConfirmReset(false);
      setSaved(true);
    } catch (err) {
      setConfirmReset(false);
      setError(metadataErrorMessage(err, "The names could not be reset. Try again."));
    }
  }

  return (
    <Card className={p.card}>
      <Text as="h2" size={500} weight="semibold">
        Modules
      </Text>
      <Text className={s.muted}>
        The names your people see in the menu and on pages, which modules are on, and their order. Names change on the portal now and on the mobile app in a later release.
      </Text>
      <form className={s.form} onSubmit={submit} noValidate aria-label="Modules">
        {error && (
          <MessageBar intent="error" layout="multiline">
            <MessageBarBody>{error}</MessageBarBody>
          </MessageBar>
        )}
        <div className={p.scroll}>
          <Table aria-label="Modules" size="medium" className={mergeClasses(p.table, p.tableWidest)}>
            <TableHeader>
              <TableRow>
                <TableHeaderCell>Module</TableHeaderCell>
                <TableHeaderCell>On</TableHeaderCell>
                <TableHeaderCell>Order</TableHeaderCell>
                <TableHeaderCell>Name for one</TableHeaderCell>
                <TableHeaderCell>Name for many</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r, i) => {
                const std = MODULE_REGISTRY[r.key];
                return (
                  <TableRow key={r.key}>
                    <TableCell className={s.wrap}>{std.plural}</TableCell>
                    <TableCell>
                      <Switch checked={r.enabled} aria-label={`${std.plural} on`} onChange={(_, d) => update(i, { enabled: d.checked })} />
                    </TableCell>
                    <TableCell>
                      <span className={s.orderCell}>
                        <Button size="small" appearance="subtle" icon={<ArrowUp24Regular />} aria-label={`Move ${std.plural} up`} disabled={i === 0} onClick={() => move(i, -1)} />
                        <Button size="small" appearance="subtle" icon={<ArrowDown24Regular />} aria-label={`Move ${std.plural} down`} disabled={i === rows.length - 1} onClick={() => move(i, 1)} />
                      </span>
                    </TableCell>
                    <TableCell>
                      <Input className={s.nameInput} value={r.singular} maxLength={MAX_NAME} aria-label={`${std.plural}, name for one`} placeholder={std.singular} onChange={(_, d) => update(i, { singular: d.value })} />
                    </TableCell>
                    <TableCell>
                      <Input className={s.nameInput} value={r.plural} maxLength={MAX_NAME} aria-label={`${std.plural}, name for many`} placeholder={std.plural} onChange={(_, d) => update(i, { plural: d.value })} />
                    </TableCell>
                    <TableCell>
                      {byKey.get(r.key)?.customised ? (
                        <Badge className={p.nowrap} appearance="tint" color="brand">
                          Customised
                        </Badge>
                      ) : (
                        <Text className={mergeClasses(s.muted, p.nowrap)}>Pack default</Text>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        <div className={s.actions}>
          <Button appearance="primary" type="submit" disabled={save.isPending}>
            {save.isPending ? "Saving" : "Save"}
          </Button>
          <Button onClick={() => setConfirmReset(true)} disabled={reset.isPending}>
            Reset to pack defaults
          </Button>
          {saved && <Text className={s.muted}>Saved.</Text>}
        </div>
      </form>

      <Dialog open={confirmReset} onOpenChange={(_, d) => setConfirmReset(d.open)}>
        <DialogSurface>
          <DialogBody>
            <DialogTitle>Reset to pack defaults?</DialogTitle>
            <DialogContent>
              Every module goes back to the name, on or off setting and order of the {meta.pack.name} pack. Attributes are not changed.
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setConfirmReset(false)}>Cancel</Button>
              <Button appearance="primary" onClick={() => void doReset()} disabled={reset.isPending}>
                {reset.isPending ? "Resetting" : "Reset"}
              </Button>
            </DialogActions>
          </DialogBody>
        </DialogSurface>
      </Dialog>
    </Card>
  );
}

interface AttributeFormValue {
  label: string;
  key: string;
  kind: AttributeKind;
  required: boolean;
  options: string;
  helpText: string;
  access: AccessMatrix;
}

/** SPEC-040 FR-ATTR-004, checked before sending. */
export function attributeProblem(v: AttributeFormValue): string | null {
  if (!v.label.trim() || v.label.trim().length > 60) return "Enter a label of 60 characters or fewer.";
  if (!ATTRIBUTE_KEY_RE.test(v.key)) return "The key starts with a lower-case letter and uses only lower-case letters, numbers and _ (2 to 40 characters).";
  if (v.helpText.trim().length > 160) return "Keep the help text to 160 characters or fewer.";
  if (v.kind === "CHOICE") {
    const opts = parseOptions(v.options);
    if (opts.length < 2 || opts.length > 30) return "A choice needs 2 to 30 options, one per line.";
    if (opts.some((o) => o.length > 60)) return "Each option must be 60 characters or fewer.";
  }
  return null;
}

/**
 * SPEC-040 US-001 / US-005 AC-2. Who may see and change an attribute: one row per role, Hidden / Read /
 * Edit. The Org Admin row is fixed at Edit (FR-ATTR-010). It scrolls inside the dialog at 360px.
 */
export function AccessMatrixEditor({ value, onChange }: { value: AccessMatrix; onChange: (next: AccessMatrix) => void }) {
  const p = usePanelStyles();
  const s = useStyles();
  return (
    <div className={p.scroll}>
      <Table aria-label="Access by role" size="small" className={p.table}>
        <TableHeader>
          <TableRow>
            <TableHeaderCell>Role</TableHeaderCell>
            <TableHeaderCell>Access</TableHeaderCell>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell className={p.nowrap}>Org Admin</TableCell>
            <TableCell>
              <Text>Edit</Text>
              <Text size={200} block className={s.muted}>
                The Org Admin can always see and change every attribute.
              </Text>
            </TableCell>
          </TableRow>
          {ACCESS_ROLES.map((role) => (
            <TableRow key={role}>
              <TableCell className={p.nowrap} id={`access-${role}`}>
                {ACCESS_ROLE_LABEL[role]}
              </TableCell>
              <TableCell>
                <RadioGroup
                  layout="horizontal"
                  aria-labelledby={`access-${role}`}
                  value={value[role]}
                  onChange={(_, d) => onChange({ ...value, [role]: d.value as Access })}
                >
                  {ACCESS_LEVELS.map((level) => (
                    <Radio key={level} value={level} label={ACCESS_LABEL[level]} />
                  ))}
                </RadioGroup>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function AttributeDialog({
  feature,
  featureName,
  editing,
  nextOrder,
  onClose,
}: {
  feature: FeatureKey;
  featureName: string;
  editing: AttributeDefinition | null;
  nextOrder: number;
  onClose: () => void;
}) {
  const s = useStyles();
  const session = useSession();
  const api = useAttributeMutations(session.user.id);
  const [value, setValue] = useState<AttributeFormValue>(() =>
    editing
      ? {
          label: editing.label,
          key: editing.key,
          kind: editing.kind,
          required: editing.required,
          options: editing.options.join("\n"),
          helpText: editing.helpText ?? "",
          access: { ...DEFAULT_ACCESS, ...editing.access },
        }
      : { label: "", key: "", kind: "TEXT", required: false, options: "", helpText: "", access: { ...DEFAULT_ACCESS } },
  );
  const [keyTouched, setKeyTouched] = useState(editing !== null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const problem = attributeProblem(value);
    if (problem) {
      setError(problem);
      return;
    }
    const options = value.kind === "CHOICE" ? parseOptions(value.options) : [];
    const helpText = value.helpText.trim() || null;
    setBusy(true);
    try {
      if (editing) {
        await api.update(editing.id, { label: value.label.trim(), options, helpText, required: value.required, order: editing.order, access: value.access });
      } else {
        await api.create({ feature, key: value.key, label: value.label.trim(), kind: value.kind, options, helpText, required: value.required, access: value.access });
      }
      onClose();
    } catch (err) {
      setError(attributeErrorMessage(err, "The attribute could not be saved. Try again."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface>
        <form onSubmit={submit} noValidate>
          <DialogBody>
            <DialogTitle>{editing ? "Edit attribute" : `Add an attribute to ${featureName}`}</DialogTitle>
            <DialogContent className={s.form}>
              {error && (
                <MessageBar intent="error" layout="multiline">
                  <MessageBarBody>{error}</MessageBarBody>
                </MessageBar>
              )}
              <Field label="Label" required>
                <Input
                  value={value.label}
                  maxLength={60}
                  placeholder="Name of the attribute people see"
                  onChange={(_, d) => setValue((v) => ({ ...v, label: d.value, key: keyTouched ? v.key : keyFromLabel(d.value) }))}
                />
              </Field>
              <Field label="Key" required hint={editing ? "The key cannot be changed." : "Used by the API and exports. It cannot be changed later."}>
                <Input
                  value={value.key}
                  maxLength={40}
                  disabled={editing !== null}
                  placeholder="Lower-case key with letters, numbers and _"
                  onChange={(_, d) => {
                    setKeyTouched(true);
                    setValue((v) => ({ ...v, key: d.value }));
                  }}
                />
              </Field>
              <Field label="Kind" required hint={editing ? "The kind cannot be changed." : undefined}>
                <Select value={value.kind} disabled={editing !== null} onChange={(_, d) => setValue((v) => ({ ...v, kind: d.value as AttributeKind }))}>
                  {ATTRIBUTE_KINDS.map((k) => (
                    <option key={k} value={k}>
                      {ATTRIBUTE_KIND_LABEL[k]}
                    </option>
                  ))}
                </Select>
              </Field>
              {value.kind === "CHOICE" && (
                <Field label="Options" required hint="One option per line, 2 to 30 options.">
                  <Textarea value={value.options} rows={5} placeholder="Options, one per line" onChange={(_, d) => setValue((v) => ({ ...v, options: d.value }))} />
                </Field>
              )}
              <Field label="Help text">
                <Input value={value.helpText} maxLength={160} placeholder="A short hint shown under the attribute" onChange={(_, d) => setValue((v) => ({ ...v, helpText: d.value }))} />
              </Field>
              <Checkbox
                checked={value.required}
                label="Required before submit or publish"
                onChange={(_, d) => setValue((v) => ({ ...v, required: d.checked === true }))}
              />
              <Text className={s.muted}>Drafts can be saved without it; it must be filled before the item is submitted or published.</Text>
              <Text as="h3" weight="semibold">
                Who can see and change it
              </Text>
              <AccessMatrixEditor value={value.access} onChange={(access) => setValue((v) => ({ ...v, access }))} />
              {!editing && <Text className={s.muted}>It is added last, position {nextOrder}.</Text>}
            </DialogContent>
            <DialogActions>
              <Button onClick={onClose} disabled={busy}>
                Cancel
              </Button>
              <Button appearance="primary" type="submit" disabled={busy}>
                {busy ? "Saving" : editing ? "Save" : "Add attribute"}
              </Button>
            </DialogActions>
          </DialogBody>
        </form>
      </DialogSurface>
    </Dialog>
  );
}

/** SPEC-040 US-001: the Org Admin's attributes per feature, with each one's access by role. */
function AttributesCard({ meta }: { meta: EffectiveMetadata }) {
  const p = usePanelStyles();
  const s = useStyles();
  const session = useSession();
  const all = useOrgAttributes(session.user.id);
  const api = useAttributeMutations(session.user.id);
  const [feature, setFeature] = useState<FeatureKey>(FEATURE_KEYS[0]);
  const [dialog, setDialog] = useState<{ editing: AttributeDefinition | null } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const attributes = (all.data ?? []).filter((a) => a.feature === feature).sort((a, b) => a.order - b.order);
  const activeCount = attributes.filter((a) => !a.archivedAt).length;
  const featureName = moduleName(meta, feature, "plural");

  async function toggle(a: AttributeDefinition) {
    setError(null);
    try {
      if (a.archivedAt) await api.restore(a.id);
      else await api.archive(a.id);
    } catch (err) {
      setError(attributeErrorMessage(err));
    }
  }

  return (
    <Card className={p.card}>
      <div className={p.cardHead}>
        <Text as="h2" size={500} weight="semibold">
          Attributes
        </Text>
        <Button icon={<Add24Regular />} onClick={() => setDialog({ editing: null })} disabled={activeCount >= MAX_ACTIVE_ATTRIBUTES || !all.data}>
          Add attribute
        </Button>
      </div>
      <Text className={s.muted}>
        Extra details your people record on each item, and who can see or change each one. Up to {MAX_ACTIVE_ATTRIBUTES} active attributes per feature. Archived attributes keep their values.
      </Text>
      <Field label="Feature" className={s.moduleSelect}>
        <Select value={feature} onChange={(_, d) => setFeature(d.value as FeatureKey)}>
          {FEATURE_KEYS.map((k) => (
            <option key={k} value={k}>
              {moduleName(meta, k, "plural")}
            </option>
          ))}
        </Select>
      </Field>
      {error && (
        <MessageBar intent="error" layout="multiline">
          <MessageBarBody>{error}</MessageBarBody>
        </MessageBar>
      )}
      {all.isError ? (
        <ErrorPanel error={all.error} onRetry={() => void all.refetch()} />
      ) : !all.data ? (
        <LoadingTiles count={1} />
      ) : attributes.length === 0 ? (
        <Text className={p.empty}>No attributes for {featureName.toLowerCase()} yet.</Text>
      ) : (
        <div className={p.scroll}>
          <Table aria-label="Attributes" size="medium" className={mergeClasses(p.table, p.tableWidest)}>
            <TableHeader>
              <TableRow>
                <TableHeaderCell>Label</TableHeaderCell>
                <TableHeaderCell>Key</TableHeaderCell>
                <TableHeaderCell>Kind</TableHeaderCell>
                <TableHeaderCell>Required</TableHeaderCell>
                <TableHeaderCell>Access</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
                <TableHeaderCell>Actions</TableHeaderCell>
              </TableRow>
            </TableHeader>
            <TableBody>
              {attributes.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className={s.wrap}>{a.label}</TableCell>
                  <TableCell className={s.wrap}>{a.key}</TableCell>
                  <TableCell className={p.nowrap}>{ATTRIBUTE_KIND_LABEL[a.kind] ?? a.kind}</TableCell>
                  <TableCell>{a.required ? "Yes" : "No"}</TableCell>
                  <TableCell className={s.wrap}>{accessSummary(a.access)}</TableCell>
                  <TableCell>
                    <span className={s.badges}>
                      {a.archivedAt ? (
                        <Badge className={p.nowrap} appearance="outline" color="informative">
                          Archived
                        </Badge>
                      ) : (
                        <Badge className={p.nowrap} appearance="tint" color="success">
                          Active
                        </Badge>
                      )}
                      {a.source === "PACK" && (
                        <Badge className={p.nowrap} appearance="tint" color="informative">
                          From pack
                        </Badge>
                      )}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className={s.actions}>
                      <Button size="small" icon={<Edit24Regular />} onClick={() => setDialog({ editing: a })} disabled={a.archivedAt !== null}>
                        Edit
                      </Button>
                      <Button size="small" onClick={() => void toggle(a)}>
                        {a.archivedAt ? "Restore" : "Archive"}
                      </Button>
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {dialog && (
        <AttributeDialog
          feature={feature}
          featureName={featureName}
          editing={dialog.editing}
          nextOrder={attributes.length + 1}
          onClose={() => setDialog(null)}
        />
      )}
    </Card>
  );
}

function ConfigurationPageContent() {
  const p = usePanelStyles();
  const session = useSession();
  const meta = useOrgMetadata(session.user.id, session.roles);
  return (
    <div className={p.page}>
      <PageHeader title="Configuration" sub="Your organisation's names, modules and attributes." />
      {meta.isError ? (
        <ErrorPanel error={meta.error} onRetry={() => void meta.refetch()} />
      ) : meta.data ? (
        <>
          <PackCard meta={meta.data} />
          <ModulesCard meta={meta.data} />
          <AttributesCard meta={meta.data} />
        </>
      ) : (
        <LoadingTiles count={2} />
      )}
    </div>
  );
}

/** Gate first, so a role that may not open this page never sends its requests. */
export function ConfigurationPage() {
  return (
    <RequireRoles roles={["ORG_ADMIN"]}>
      <ConfigurationPageContent />
    </RequireRoles>
  );
}
