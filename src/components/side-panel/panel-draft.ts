export type PanelValues = Record<string, number | null>;

export type PanelTexts = Record<string, string>;

export type PanelDraft = { item: string; changes: PanelValues; seen: PanelValues; texts: PanelTexts };

type PanelChange = {
  item: string;
  key: string;
  value: number | null;
  savedValue: number | null;
  isRefused?: boolean;
};

type TextChange = { item: string; key: string; text: string; savedText: string };

export function withChange(
  draft: PanelDraft | null,
  { item, key, value, savedValue, isRefused = false }: PanelChange,
): PanelDraft | null {
  const { changes = {}, seen = {}, texts = {} } = draft ?? {};
  if (value !== savedValue || isRefused)
    return { item, changes: { ...changes, [key]: value }, seen: { [key]: savedValue, ...seen }, texts };
  return unlessEmpty({ item, changes: without(changes, key), seen: without(seen, key), texts });
}

export function withText(draft: PanelDraft | null, { item, key, text, savedText }: TextChange): PanelDraft | null {
  const { changes = {}, seen = {}, texts = {} } = draft ?? {};
  if (text !== savedText) return { item, changes, seen, texts: { ...texts, [key]: text } };
  return unlessEmpty({ item, changes, seen, texts: without(texts, key) });
}

function without<Value>(values: Record<string, Value>, key: string): Record<string, Value> {
  return Object.fromEntries(Object.entries(values).filter(([changedKey]) => changedKey !== key));
}

function unlessEmpty(draft: PanelDraft): PanelDraft | null {
  return Object.keys({ ...draft.changes, ...draft.texts }).length > 0 ? draft : null;
}

export function valueSeen(draft: PanelDraft | null, key: string, savedValue: number | null): number | null {
  const seen = draft?.seen[key];
  return seen === undefined ? savedValue : seen;
}

export function withValuesSeen(draft: PanelDraft, savedValues: PanelValues): PanelDraft {
  const seen = Object.keys(draft.changes).map((key) => [key, savedValues[key] ?? null] as const);
  return { ...draft, seen: Object.fromEntries(seen) };
}
