import type { WorkDays } from "../calendar";
import { isRegular, type Catalog } from "../catalog";
import type { CurrentData, DatedKind } from "../data-change";
import type { PlannedDelivery } from "../planning";
import { createCustomerFinder, createNameMatchers, type Vocabulary } from "./names";
import { createColumnReader, type SpreadsheetWords } from "./words";

type SiteData = { current: CurrentData; workDays: WorkDays; plannedDeliveries: readonly PlannedDelivery[] };

export type ImportSource = SiteData & { catalogs: readonly Catalog[]; words: SpreadsheetWords };

export type ImportContext = SiteData & Vocabulary;

export type ReadingContext = ImportContext & { statedKinds: ReadonlySet<DatedKind> };

export function createImportContext({ catalogs, words, ...site }: ImportSource): ImportContext {
  const known = catalogs.map((catalog) => ({ ...catalog, customers: catalog.customers.filter(isRegular) }));
  return {
    ...site,
    words,
    meaningOf: createColumnReader(words),
    names: createNameMatchers(known, words),
    customersIn: createCustomerFinder(known, words),
  };
}
