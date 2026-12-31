import { CART_STAGES, stageOf, type CartOnTheFloor } from "@/domain/carts-on-the-floor";
import { useLocalization } from "@/i18n/localization-provider";

export function StageStrip({ carts }: { carts: CartOnTheFloor[] }) {
  const { messages, format } = useLocalization();
  const text = messages.ovenFloor.stages;
  const stages = CART_STAGES.map((stage) => ({
    stage,
    count: carts.filter((entry) => stageOf(entry) === stage).length,
  })).filter(({ count }) => count > 0);
  if (stages.length === 0) return null;
  return (
    <ul
      aria-label={text.list}
      className="item-card mb-4 flex flex-wrap gap-x-4 gap-y-1 px-3 py-2 sheet:gap-x-8 sheet:px-5"
    >
      {stages.map(({ stage, count }) => (
        <li key={stage} className="whitespace-nowrap">
          <span className="block font-semibold">{format.units(count)} </span>
          <span className="block text-note text-soft">{text.names[stage](count)}</span>
        </li>
      ))}
    </ul>
  );
}
