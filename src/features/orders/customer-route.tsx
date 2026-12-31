import { useSuspenseQuery } from "@tanstack/react-query";
import { plantQuery } from "@/api/queries";
import { buttonStyles } from "@/components/button";
import { GuardedLink } from "@/components/side-panel/guarded-link";
import { PICKUP, routeOf } from "@/domain/plant";
import { useLocalization } from "@/i18n/localization-provider";

export function CustomerRoute({ customerId }: { customerId: string }) {
  const { language, messages } = useLocalization();
  const text = messages.customerForm;
  const { data: plant } = useSuspenseQuery(plantQuery);
  if (routeOf(plant, customerId).id !== PICKUP) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-3">
      {text.noRoute}
      <GuardedLink href={`/${language}/production/oven?item=routes-${customerId}`} className={buttonStyles.link}>
        {text.chooseRoute}
      </GuardedLink>
    </p>
  );
}
