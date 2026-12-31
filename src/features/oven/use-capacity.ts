import { useSuspenseQueries } from "@tanstack/react-query";
import { catalogQuery, plantQuery, productionRunQuery } from "@/api/queries";
import { doughPlan } from "@/domain/dough-plan";
import { nightCapacity, piecesPerHour } from "@/domain/night-capacity";
import { ovenProgram } from "@/domain/oven-program";
import { catalogOfNight } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";

export function useCapacity() {
  const { language } = useLocalization();
  const [{ data: catalog }, { data: run }, { data: plant }] = useSuspenseQueries({
    queries: [catalogQuery(language), productionRunQuery, plantQuery],
  });
  const { products } = catalogOfNight(run, catalog);
  const { carts } = ovenProgram(run, products, plant);
  return {
    run,
    uses: nightCapacity(carts, doughPlan(carts, products, plant), plant),
    pieces: piecesPerHour(carts, plant),
  };
}
