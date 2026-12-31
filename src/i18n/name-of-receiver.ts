import type { Customer } from "@/domain/catalog";
import type { PastNight } from "@/domain/past-night";
import type { Localization } from "./localization";

export function nameOfReceiver(
  { messages }: Pick<Localization, "messages">,
  customerId: string,
  customers: readonly Customer[],
  specialOrders: PastNight["specialOrders"],
): string {
  const booked = specialOrders.find(({ id }) => id === customerId);
  const customer = customers.find(({ id }) => id === customerId);
  return booked?.customerName ?? customer?.name ?? messages.segments["special-order"];
}
