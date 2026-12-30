import type { Catalog } from "../catalog";
import type { CurrentData } from "../data-change";
import type { PlannedDelivery } from "../planning";
import type { DatedKind } from "./objections";
import { createCustomerFinder, createNameMatchers, type Vocabulary } from "./names";
import { createColumnReader, type SpreadsheetWords } from "./words";

type SiteData = { current: CurrentData; plannedDeliveries: readonly PlannedDelivery[] };

export type ImportSource = SiteData & { catalogs: readonly Catalog[]; words: SpreadsheetWords };

export type ImportContext = SiteData & Vocabulary;

export type ReadingContext = ImportContext & { statedKinds: ReadonlySet<DatedKind> };

export function createImportContext({ catalogs, words, ...site }: ImportSource): ImportContext {
  return {
    ...site,
    words,
    meaningOf: createColumnReader(words),
    names: createNameMatchers(catalogs, words),
    customersIn: createCustomerFinder(catalogs, words),
  };
}
