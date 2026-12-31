import { addDays, bakeryDateOf, type IsoDate } from "./calendar";
import type { IngredientMovement, Lot, StockMovement } from "./stock";

export type UnusedLot = { lot: Lot; grams: number; isExpired: boolean };

type LotDemand = { nights: readonly { productionDate: IsoDate; grams: number }[]; minimumGrams: number };

type Draw = { lot: Lot; grams: number };

const WARNING_DAYS = 14;
const LEAST_GRAMS_TO_WARN = 500;
const MILLISECONDS_PER_DAY = 86_400_000;
const NEVER = "9999-12-31";
const LOT_WORD = /^\s*lote?\b/i;
const LEAST_TYPED_TO_SEARCH = 4;

export function withoutLotWord(text: string): string {
  return text.replace(LOT_WORD, "").trim();
}

export function findIngredientLots(text: string, lots: readonly Lot[]): Lot[] {
  const typed = signsOf(text);
  if (typed === "") return [];
  const isFound = (code: string) => code === typed || (typed.length >= LEAST_TYPED_TO_SEARCH && code.includes(typed));
  return lots
    .filter(({ code }) => code !== null && isFound(signsOf(code)))
    .toSorted((a, b) => (b.receivedOn ?? "").localeCompare(a.receivedOn ?? ""));
}

function signsOf(code: string): string {
  return withoutLotWord(code)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
}

export function replayLots(openingLots: readonly Lot[], movements: readonly StockMovement[]): Lot[] {
  const lots = openingLots.map((lot) => ({ ...lot }));
  const draws = new Map<string, Draw[]>();
  for (const movement of movements) {
    if (!("ingredientId" in movement)) continue;
    const undone = movement.undoes === undefined ? undefined : draws.get(movement.undoes);
    if (undone) giveBack(undone, movement.undoes);
    else if (movement.grams > 0) lots.push(lotFrom(movement));
    else draws.set(movement.id, drawFrom(lots, movement));
  }
  return lots.filter(({ grams, uses }) => grams > 0 || uses.length > 0);
}

function lotFrom({ id, ingredientId, grams, occurredAt, lot }: IngredientMovement): Lot {
  const { expiresOn = null, code = null } = lot ?? {};
  const receivedOn = lot ? bakeryDateOf(new Date(occurredAt)) : null;
  return { id, ingredientId, code, receivedOn, expiresOn, grams, uses: [] };
}

function giveBack(draws: readonly Draw[], movementId: string | undefined): void {
  for (const { lot, grams } of draws) {
    lot.grams += grams;
    lot.uses = lot.uses.filter((use) => use.movementId !== movementId);
  }
}

function drawFrom(lots: readonly Lot[], movement: IngredientMovement): Draw[] {
  const { id: movementId, ingredientId, productionDate, undoes } = movement;
  const isExpired = ({ expiresOn }: Lot) =>
    expiresOn !== null && expiresOn < (productionDate ?? bakeryDateOf(new Date(movement.occurredAt)));
  const rank = (lot: Lot) => {
    if (lot.id === undoes) return 0;
    return isExpired(lot) === (productionDate === undefined) ? 1 : 2;
  };
  const inOrder = lots
    .filter((lot) => lot.ingredientId === ingredientId)
    .toSorted((a, b) => rank(a) - rank(b) || (a.expiresOn ?? NEVER).localeCompare(b.expiresOn ?? NEVER));
  let missingGrams = -movement.grams;
  const draws: Draw[] = [];
  for (const lot of inOrder) {
    const grams = Math.min(lot.grams, missingGrams);
    if (grams === 0) continue;
    lot.grams -= grams;
    missingGrams -= grams;
    if (productionDate !== undefined) lot.uses = [...lot.uses, { movementId, productionDate, grams }];
    draws.push({ lot, grams });
  }
  return draws;
}

export function unusedLots(
  lots: readonly Lot[],
  demand: LotDemand,
  today: IsoDate,
  lastPlannedDate: IsoDate,
): UnusedLot[] {
  const soon = lots
    .filter(({ grams, expiresOn }) => grams > 0 && expiresOn !== null && expiresOn <= addDays(today, WARNING_DAYS))
    .toSorted((a, b) => (a.expiresOn ?? NEVER).localeCompare(b.expiresOn ?? NEVER));
  let usedByEarlierLots = 0;
  return soon.flatMap((lot): UnusedLot[] => {
    const expiresOn = lot.expiresOn ?? NEVER;
    if (expiresOn < today) return [{ lot, grams: lot.grams, isExpired: true }];
    const usedGrams = Math.min(
      lot.grams,
      Math.max(0, gramsUsedUntil(expiresOn, demand, lastPlannedDate) - usedByEarlierLots),
    );
    usedByEarlierLots += usedGrams;
    const grams = lot.grams - usedGrams;
    return grams >= LEAST_GRAMS_TO_WARN ? [{ lot, grams, isExpired: false }] : [];
  });
}

export function gramsUsedUntil(day: IsoDate, { nights, minimumGrams }: LotDemand, lastPlannedDate: IsoDate): number {
  const planned = nights
    .filter(({ productionDate }) => productionDate <= day)
    .reduce((total, { grams }) => total + grams, 0);
  const daysAfterThePlan = (Date.parse(day) - Date.parse(lastPlannedDate)) / MILLISECONDS_PER_DAY;
  return planned + Math.max(0, daysAfterThePlan) * minimumGrams;
}
