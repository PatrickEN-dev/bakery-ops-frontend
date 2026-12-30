export type PanelValues = Record<string, number | null>;

export type PanelDraft = { item: string; changes: PanelValues; seen: PanelValues };

type PanelChange = {
  item: string;
  key: string;
  value: number | null;
  savedValue: number | null;
  isRefused?: boolean;
};

export function withChange(
  draft: PanelDraft | null,
  { item, key, value, savedValue, isRefused = false }: PanelChange,
): PanelDraft | null {
  const { changes = {}, seen = {} } = draft ?? {};
  if (value !== savedValue || isRefused)
    return { item, changes: { ...changes, [key]: value }, seen: { [key]: savedValue, ...seen } };
  const without = (values: PanelValues) =>
    Object.fromEntries(Object.entries(values).filter(([changedKey]) => changedKey !== key));
  const otherChanges = without(changes);
  return Object.keys(otherChanges).length > 0 ? { item, changes: otherChanges, seen: without(seen) } : null;
}

export function valueSeen(draft: PanelDraft | null, key: string, savedValue: number | null): number | null {
  const seen = draft?.seen[key];
  return seen === undefined ? savedValue : seen;
}

export function withValuesSeen(draft: PanelDraft, savedValues: PanelValues): PanelDraft {
  const seen = Object.keys(draft.changes).map((key) => [key, savedValues[key] ?? null] as const);
  return { ...draft, seen: Object.fromEntries(seen) };
}
