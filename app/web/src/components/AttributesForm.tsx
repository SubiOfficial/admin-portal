// SPEC-040 US-002 / US-003 / US-005. An item's attributes, as the caller's role may see them: an input
// for each attribute it may EDIT, the value as text for each it may only READ (HIDDEN ones never
// arrive, FR-ATTR-011). Saving is a draft save: required attributes are listed, not enforced
// (they are checked on submit or publish, US-003 AC-1).

import {
  Button,
  Field,
  Input,
  MessageBar,
  MessageBarBody,
  Select,
  Switch,
  Text,
  makeStyles,
  tokens,
} from "@fluentui/react-components";
import { useState, type FormEvent } from "react";
import { attributeErrorMessage, type AttributeValue, type ItemAttributes } from "@/lib/api/attributes";
import { displayValue, toDraft, toPayload, type AttributeDraft } from "@/lib/attributeValues";

const useStyles = makeStyles({
  form: { display: "flex", flexDirection: "column", gap: tokens.spacingVerticalM },
  readOnly: { display: "flex", flexDirection: "column", gap: tokens.spacingVerticalXXS, minWidth: 0 },
  label: { color: tokens.colorNeutralForeground2, overflowWrap: "anywhere" },
  value: { overflowWrap: "anywhere" },
  muted: { color: tokens.colorNeutralForeground3, overflowWrap: "anywhere" },
  required: { color: tokens.colorPaletteRedForeground1 },
  actions: { display: "flex", flexWrap: "wrap", gap: tokens.spacingHorizontalS, alignItems: "center" },
});

export function AttributesForm({
  data,
  onSave,
}: {
  data: ItemAttributes;
  onSave: (values: Record<string, AttributeValue | null>) => Promise<unknown>;
}) {
  const s = useStyles();
  const attributes = [...data.attributes].sort((a, b) => a.order - b.order);
  const [draft, setDraft] = useState<AttributeDraft>(() => toDraft(attributes));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  if (attributes.length === 0) {
    return <Text className={s.muted}>No attributes for this item yet.</Text>;
  }

  const labelFor = (key: string) => attributes.find((a) => a.key === key)?.label ?? key;
  const editable = attributes.some((a) => a.access === "EDIT");
  const missing = data.missingRequired.map(labelFor);

  const set = (key: string, v: string | boolean) => {
    setSaved(false);
    setDraft((d) => ({ ...d, [key]: v }));
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSaved(false);
    const result = toPayload(attributes, draft);
    setErrors(result.errors);
    if (Object.keys(result.errors).length > 0) return;
    if (Object.keys(result.values).length === 0) {
      setSaved(true);
      return;
    }
    setBusy(true);
    try {
      await onSave(result.values);
      setSaved(true);
    } catch (err) {
      setFormError(attributeErrorMessage(err, "The attributes could not be saved. Try again.", labelFor));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={s.form} onSubmit={submit} noValidate aria-label="Attributes">
      {missing.length > 0 && (
        <MessageBar intent="warning" layout="multiline">
          <MessageBarBody>Required before submit or publish: {missing.join(", ")}.</MessageBarBody>
        </MessageBar>
      )}
      {formError && (
        <MessageBar intent="error" layout="multiline">
          <MessageBarBody>{formError}</MessageBarBody>
        </MessageBar>
      )}
      {attributes.map((a) => {
        if (a.access === "READ") {
          return (
            <div key={a.key} className={s.readOnly}>
              <Text className={s.label}>
                {a.label}
                {a.required && (
                  <span className={s.required} aria-label="required">
                    {" "}*
                  </span>
                )}
              </Text>
              <Text className={a.value === null || a.value === "" ? s.muted : s.value}>{displayValue(a.kind, a.value)}</Text>
            </div>
          );
        }
        const v = draft[a.key];
        const common = {
          label: a.label,
          required: a.required,
          hint: a.helpText ?? undefined,
          validationMessage: errors[a.key],
          validationState: errors[a.key] ? ("error" as const) : ("none" as const),
        };
        switch (a.kind) {
          case "BOOLEAN":
            return (
              <Field key={a.key} {...common}>
                <Switch checked={v === true} onChange={(_, d) => set(a.key, d.checked)} label={v === true ? "Yes" : "No"} />
              </Field>
            );
          case "CHOICE":
            return (
              <Field key={a.key} {...common}>
                <Select value={typeof v === "string" ? v : ""} onChange={(_, d) => set(a.key, d.value)}>
                  <option value="">Select an option</option>
                  {a.options.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </Select>
              </Field>
            );
          case "NUMBER":
            return (
              <Field key={a.key} {...common}>
                <Input type="number" inputMode="decimal" value={typeof v === "string" ? v : ""} placeholder={`${a.label}, as a number`} onChange={(_, d) => set(a.key, d.value)} />
              </Field>
            );
          case "DATE":
            return (
              <Field key={a.key} {...common}>
                <Input type="date" value={typeof v === "string" ? v : ""} onChange={(_, d) => set(a.key, d.value)} />
              </Field>
            );
          default:
            return (
              <Field key={a.key} {...common}>
                <Input value={typeof v === "string" ? v : ""} maxLength={500} placeholder={a.label} onChange={(_, d) => set(a.key, d.value)} />
              </Field>
            );
        }
      })}
      {editable && (
        <div className={s.actions}>
          <Button appearance="primary" type="submit" disabled={busy}>
            {busy ? "Saving" : "Save attributes"}
          </Button>
          {saved && <Text className={s.muted}>Saved.</Text>}
        </div>
      )}
    </form>
  );
}
