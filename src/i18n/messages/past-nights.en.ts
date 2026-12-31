import type { CartStep, Signature } from "@/domain/night-floor";

export const pastNightsEn = {
  shortNights: (count: number, nights: number) =>
    count === 0
      ? `Nobody got less bread in the last ${nights} nights`
      : `Someone got less bread in ${count} of the last ${nights} nights`,
  list: "Closed nights",
  short: (_count: number, customers: string) => `${customers} got less`,
  lost: "Lost",
  picked: "Picked",
  made: "Made",
  shipped: "Shipped",
  sold: "Sold",
  withoutAnswer: (count: number, customers: string) =>
    `${customers} ${count === 1 ? "has" : "have"} not said yet what was left.`,
  gotLess: "Who got less",
  racks: (count: number) => `${count} ${count === 1 ? "rack" : "racks"}`,
  racksOnTime: (onTime: number, written: number, notWritten: number) =>
    `${onTime} of ${written} ${written === 1 ? "rack" : "racks"} on time${notWritten > 0 ? `, ${notWritten} without an oven time` : ""}`,
  late: (duration: string) => `${duration} late`,
  rackLost: "all lost",
  readings: { dough: "Dough", baked: "Oven", packed: "Packed" } satisfies Record<CartStep, string>,
  records: "Signatures, routes and cleaning",
  signed: { picking: "Picking", production: "Production", dispatch: "Dispatch" } satisfies Record<
    Signature["step"],
    string
  >,
  seeNotes: "See the delivery notes",
  findLot: "Find a lot",
  lotHint: "Of a bread or of an ingredient, as printed on the label. Example: 1108-05",
  lotOfBread: (bread: string, lot: string) => `${bread}, lot ${lot}`,
  madeOn: (weekday: string, date: string) => `Made on ${weekday} night, ${date}`,
  receivedBy: "Who received it",
  noIngredientLots: "The ingredient lots of this night are not on record.",
  atMost: (units: string) => `up to ${units}`,
  nobodyReceived: "The whole rack was lost. Nobody received it.",
  rackNumberMissing: (first: string, last: string) => `Type the rack number too, from ${first} to ${last}.`,
  noSuchRack: (lot: string, first: string, last: string) =>
    `There is no lot ${lot}. That night goes from ${first} to ${last}.`,
  noSuchLot: (lot: string, date: string) => `There is no lot ${lot} since ${date}. Check the number on the label.`,
  copyList: "Copy the list",
  listCopied: "List copied",
};

export type PastNightsMessages = typeof pastNightsEn;
