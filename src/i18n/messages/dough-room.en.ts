import type { StopArea } from "@/domain/night-floor";

const unwrittenRacks = (count: number, total: number) =>
  count === total ? "no rack was written down" : `${count} ${count === 1 ? "rack" : "racks"} not written down`;

const madeDoughs = (done: number, count: number) => `${done} of ${count} ${count === 1 ? "dough" : "doughs"} made`;

export const doughRoomEn = {
  doughs: {
    first: (count: number, time: string) =>
      count === 1 ? `1 dough, at ${time}` : `${count} doughs, the first at ${time}`,
    made: madeDoughs,
    madeWrong: (done: number, count: number, wrong: number) => `${madeDoughs(done, count)}, ${wrong} out of range`,
    each: (number: number, count: number, time: string) =>
      count === 1 ? `Dough at ${time}` : `Dough ${number}, at ${time}`,
    fills: (count: number, racks: string) => `fills ${count === 1 ? "rack" : "racks"} ${racks}`,
    isReady: "Dough is ready",
    pieceWeight: "Weight of one raw piece, in grams",
    optional: (weight: string) => `optional, ${weight}`,
    weight: (from: string, to: string) => `from ${from} to ${to}\u00a0g`,
    who: "Who made it",
    readyAt: "Ready at",
    save: "Save dough",
    saved: (number: number, count: number) => (count === 1 ? "Dough saved." : `Dough ${number} saved.`),
    remove: "Remove this record",
    removed: "Record removed.",
    measured: (reading: string, time: string, by: string) =>
      by === "" ? `${reading} at ${time}` : `${reading} at ${time}, by ${by}`,
    piece: (grams: string) => `Raw piece of ${grams}\u00a0g`,
    wrong: (fact: string, right: string) => `${fact}. It should be ${right}.`,
  },
  sheet: {
    order: "Order of the doughs",
    dough: (product: string, number: number, count: number) =>
      count === 1 ? product : `${product}, dough ${number} of ${count}`,
    racks: (count: number, racks: string) => `${count === 1 ? "rack" : "racks"} ${racks}`,
  },
  iAm: (name: string) => `I am ${name}`,
  start: (dough: string, oven: string) =>
    `By the plan, the first dough is at ${dough} and the first rack goes into the oven at ${oven}.`,
  leftOver: {
    question: "Where does the leftover bread go?",
    went: (destination: string) => `Left over: ${destination.toLowerCase()}`,
  },
  lossAfterCount: "The bread was already counted: this loss comes off what was made.",
  lossesAreOut: "What was made is already without the lost bread.",
  departuresOf: (weekday: string) => `Departure of the routes, ${weekday} night`,
  closed: {
    waits: (days: string) => `Nothing was left over. The bread for ${days} waits in the bakery.`,
    gotLess: (customers: string) => `${customers} got less.`,
    unwritten: (count: number, total: number) =>
      count === total ? "No rack was written down." : `${unwrittenRacks(count, total)}.`,
    butUnwritten: (count: number, total: number) => `Night closed, ${unwrittenRacks(count, total)}`,
  },
  stops: {
    since: {
      oven: (time) => `The oven stopped at ${time}`,
      dough: (time) => `The dough area stopped at ${time}`,
      packing: (time) => `The packing stopped at ${time}`,
    } satisfies Record<StopArea, (time: string) => string>,
    ofOven: (oven: number, time: string) => `Oven ${oven} stopped at ${time}`,
    question: (since: string) => `${since}. Is it back?`,
    advice: "Mark that it is back, so the stopped time is right.",
    markBack: "Mark that it is back",
  },
};

export type DoughRoomMessages = typeof doughRoomEn;
