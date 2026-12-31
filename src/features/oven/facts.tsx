export function Facts({ facts }: { facts: [name: string, value: string][] }) {
  return (
    <dl className="item-cards *:px-3.5">
      {facts.map(([name, value]) => (
        <div key={name} className="flex min-h-11 items-center justify-between gap-4 py-2">
          <dt className="max-w-2/3 wrap-break-word">{name}</dt>
          <dd className="text-right font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
