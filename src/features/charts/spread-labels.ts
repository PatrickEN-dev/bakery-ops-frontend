type Label = { id: string; position: number };

export function spreadLabels(labels: readonly Label[], minimumGap: number): Map<string, number> {
  const positions = new Map<string, number>();
  let previous = -Infinity;
  for (const { id, position } of labels.toSorted((a, b) => a.position - b.position)) {
    previous = Math.max(position, previous + minimumGap);
    positions.set(id, previous);
  }
  return positions;
}
