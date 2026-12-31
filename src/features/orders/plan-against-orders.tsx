import { useSuspenseQuery } from "@tanstack/react-query";
import { openingPlanQuery } from "@/api/queries";
import type { Product } from "@/domain/catalog";
import { planAgainstOrders } from "@/domain/opening-plan";
import type { ProductionRun } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";

type PlanAgainstOrdersProps = { run: Pick<ProductionRun, "orders">; products: Product[] };

export function PlanAgainstOrders({ run, products }: PlanAgainstOrdersProps) {
  const { messages, format } = useLocalization();
  const { data: plan } = useSuspenseQuery(openingPlanQuery);
  const comparison = planAgainstOrders(plan, run, products);
  if (!comparison) return null;
  const { plannedUnits, orderedUnits } = comparison;
  return (
    <p className="mb-3 px-1 font-medium sheet:px-0">
      {messages.orderPlanning.planAgainstOrders(format.units(plannedUnits), format.units(orderedUnits))}
    </p>
  );
}
