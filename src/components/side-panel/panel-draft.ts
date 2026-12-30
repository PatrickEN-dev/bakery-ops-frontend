export type PanelValues = Record<string, number | null>;

export type PanelTexts = Record<string, string>;

export type PanelEntries = { changes: PanelValues; texts: PanelTexts };

export type PanelDraft = PanelEntries & { item: string; seen: PanelEntries };

type Entries<Value> = { now: Record<string, Value>; seen: Record<string, Value> };

type PanelEdit<Value> = {
  item: string;
  key: string;
  value: Value;
  savedValue: Value;
  isRefused?: boolean;
};

export const NO_ENTRIES: PanelEntries = { changes: {}, texts: {} };

export function withChange(draft: PanelDraft | null, edit: PanelEdit<number | null>): PanelDraft | null {
  const { changes, texts, seen } = draft ?? { ...NO_ENTRIES, seen: NO_ENTRIES };
  const edited = withEntry({ now: changes, seen: seen.changes }, edit);
  return draftOf(edit.item, { changes: edited.now, texts }, { changes: edited.seen, texts: seen.texts });
}

export function withText(draft: PanelDraft | null, edit: PanelEdit<string>): PanelDraft | null {
  const { changes, texts, seen } = draft ?? { ...NO_ENTRIES, seen: NO_ENTRIES };
  const edited = withEntry({ now: texts, seen: seen.texts }, edit);
  return draftOf(edit.item, { changes, texts: edited.now }, { changes: seen.changes, texts: edited.seen });
}

export function valueSeen(draft: PanelDraft | null, key: string, savedValue: number | null): number | null {
  const seen = draft?.seen.changes[key];
  return seen === undefined ? savedValue : seen;
}

export function withEntriesSeen(draft: PanelDraft, saved: PanelEntries): PanelDraft {
  const changes = Object.keys(draft.changes).map((key) => [key, saved.changes[key] ?? null] as const);
  const texts = Object.keys(draft.texts).map((key) => [key, saved.texts[key] ?? ""] as const);
  return { ...draft, seen: { changes: Object.fromEntries(changes), texts: Object.fromEntries(texts) } };
}

function withEntry<Value>(
  { now, seen }: Entries<Value>,
  { key, value, savedValue, isRefused = false }: PanelEdit<Value>,
): Entries<Value> {
  if (value !== savedValue || isRefused) return { now: { ...now, [key]: value }, seen: { [key]: savedValue, ...seen } };
  const without = (values: Record<string, Value>) =>
    Object.fromEntries(Object.entries(values).filter(([changedKey]) => changedKey !== key));
  return { now: without(now), seen: without(seen) };
}

function draftOf(item: string, { changes, texts }: PanelEntries, seen: PanelEntries): PanelDraft | null {
  const isEmpty = Object.keys(changes).length === 0 && Object.keys(texts).length === 0;
  return isEmpty ? null : { item, changes, texts, seen };
}
