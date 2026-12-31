export type Fact = { label: string; value: string; note?: string };

export function FactList({ facts }: { facts: readonly Fact[] }) {
  return (
    <dl className="item-cards *:px-3.5">
      {facts.map(({ label, value, note }, index) => (
        <div key={`${label}-${index}`} className="flex min-h-11 items-center justify-between gap-4 py-1.5">
          <dt className="max-w-2/3 wrap-break-word first-letter:uppercase">
            {label}
            {note && <span className="block text-note text-soft">{note}</span>}
          </dt>
          <dd className="text-right font-medium text-balance">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
