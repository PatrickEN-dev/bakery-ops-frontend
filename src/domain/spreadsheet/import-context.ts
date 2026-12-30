import type { Catalog } from "../catalog";
import type { CurrentData } from "../data-change";
import type { PlannedDelivery } from "../planning";
import { createNameMatchers } from "./names";
import type { Vocabulary } from "./tables";
import { createColumnReader, type SpreadsheetWords } from "./words";

type SiteData = { current: CurrentData; plannedDeliveries: readonly PlannedDelivery[] };

export type ImportSource = SiteData & { catalogs: readonly Catalog[]; words: SpreadsheetWords };

export type ImportContext = SiteData & Vocabulary;

export function createImportContext({ catalogs, words, ...site }: ImportSource): ImportContext {
  return { ...site, words, meaningOf: createColumnReader(words), names: createNameMatchers(catalogs, words) };
}
