export type PanelChanges = Record<string, number | null>;

export type PanelDraft = { item: string; changes: PanelChanges };

export function withChange(
  draft: PanelDraft | null,
  { item, key, value, savedValue }: { item: string; key: string; value: number | null; savedValue: number | null },
): PanelDraft | null {
  const otherChanges = Object.entries(draft?.changes ?? {}).filter(([changedKey]) => changedKey !== key);
  const changes = value === savedValue ? otherChanges : [...otherChanges, [key, value] as const];
  return changes.length > 0 ? { item, changes: Object.fromEntries(changes) } : null;
}
