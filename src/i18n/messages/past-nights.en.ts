import type { CartStep, Signature } from "@/domain/night-floor";

export const pastNightsEn = {
  shortNights: (count: number, nights: number) =>
    count === 0
      ? `Nobody got less bread in the last ${nights} nights`
      : `Someone got less bread in ${count} of the last ${nights} nights`,
  list: "Closed nights",
  short: (_count: number, customers: string) => `${customers} got less`,
  lostUnits: "Lost",
  picked: "Picked",
  made: "Made",
  shipped: "Shipped",
  sold: "Sold",
  withoutAnswer: (count: number, customers: string) =>
    `${customers} ${count === 1 ? "has" : "have"} not said yet what was left.`,
  gotLess: "Who got less",
  lossesByCause: "Lost, by cause",
  racks: (count: number) => `${count} ${count === 1 ? "rack" : "racks"}`,
  racksOnTime: (onTime: number, written: number) => `${onTime} of ${written} racks on time`,
  late: (duration: string) => `${duration} late`,
  rackLost: "all lost",
  readings: { dough: "Dough", baked: "Oven", packed: "Packed" } satisfies Record<CartStep, string>,
  signaturesAndRoutes: "Signatures and routes",
  signed: { picking: "Picking", production: "Production", dispatch: "Dispatch" } satisfies Record<
    Signature["step"],
    string
  >,
  left: (time: string, driver: string) => `left at ${time}, ${driver}`,
  seeNotes: "See the delivery notes",
  findLot: "Find a lot",
  lotHint: "As printed on the label, such as 1108-05",
  lotOfBread: (bread: string, lot: string) => `${bread}, lot ${lot}`,
  madeOn: (weekday: string, date: string) => `Made on ${weekday} night, ${date}`,
  receivedBy: "Who received it",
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
