import type { PanelTexts } from "@/components/side-panel/panel-draft";
import { REGULAR_SEGMENTS, type Customer } from "@/domain/catalog";
import { namesOfOtherCustomers } from "@/domain/catalog-problems";
import { shortNameOf } from "@/domain/short-name";
import { WORDS_OF_PLACES } from "@/i18n/words-of-places";

export const customerFields = { name: "name", segment: "segment", address: "address" } as const;

export const BLANK_CUSTOMER: Customer = { id: "new", name: "", shortName: "", segment: REGULAR_SEGMENTS[0] };

export function isCustomerEdited(texts: PanelTexts): boolean {
  return Object.values(customerFields).some((field) => field in texts);
}

export function textsOf({ name, segment, address = "" }: Customer): PanelTexts {
  return { [customerFields.name]: name, [customerFields.segment]: segment, [customerFields.address]: address };
}

export function withTexts(saved: Customer, texts: PanelTexts, customers: readonly Customer[]): Customer {
  const name = (texts[customerFields.name] ?? saved.name).trim();
  const segment = REGULAR_SEGMENTS.find((one) => one === texts[customerFields.segment]) ?? saved.segment;
  const shortName =
    name === saved.name
      ? saved.shortName
      : shortNameOf(name, WORDS_OF_PLACES, namesOfOtherCustomers(saved.id, customers));
  const { address: savedAddress = "", ...customer } = saved;
  const address = (texts[customerFields.address] ?? savedAddress).trim();
  return { ...customer, name, shortName, segment, ...(address && { address }) };
}
