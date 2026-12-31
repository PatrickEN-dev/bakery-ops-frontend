import type { Room } from "@/domain/night-floor";

const rooms: Record<Room, string> = { "cold-room": "Cold room", proofing: "Proofing room" };

const readingCount = (count: number) => `${count} ${count === 1 ? "reading" : "readings"}`;

export const nightHistoryEn = {
  lateRoutes: (count: number) => `${count} ${count === 1 ? "route" : "routes"} left late`,
  lateDeparture: (departure: string, duration: string) => `${departure}, ${duration} late`,
  onWeekday: (weekday: string, time: string) => `${weekday}, ${time}`,
  lost: (price: string) => `Lost: ${price}`,
  lossTo: (cause: string, destination: string) => `${cause}, ${destination.toLowerCase()}`,
  blocked: {
    title: "Blocked bread",
    decided: (outcome: string, moment: string) => `${outcome}, ${moment}`,
    notDecided: "Not decided yet",
  },
  wrongReading: (reading: string) => `${reading}, out of range`,
  doughs: (count: number, wrong: number) =>
    `${count} ${count === 1 ? "dough" : "doughs"} written down${wrong > 0 ? `, ${wrong} out of range` : ""}`,
  dough: (bread: string, number: number) => `${bread}, dough ${number}`,
  madeBy: (time: string, name: string) => `${time}, by ${name}`,
  pieces: (dough: string, grams: string) => `${dough}, pieces of ${grams}\u00a0g`,
  roomReadings: (room: Room, count: number, wrong: number) =>
    wrong > 0
      ? `${rooms[room]}: ${wrong} of ${readingCount(count)} out of range`
      : `${rooms[room]}: ${readingCount(count)}, all right`,
  restBetween: (shortest: string, longest: string) => `Rest in the cold: from ${shortest} to ${longest}.`,
  rested: (duration: string) => `Rested ${duration} in the cold`,
  passedAhead: (rack: number) => `Went in ahead of rack ${rack}`,
  unitsLeft: (left: string, planned: string) => `${left} of ${planned}`,
  stops: (duration: string) => `Stops: ${duration}`,
  stopAt: (place: string, cause: string) => `${place}: ${cause.toLowerCase()}`,
  noRestart: "no restart time",
  ovenNumber: (number: number) => `Oven ${number}`,
  lateOrders: (count: number) => `${count} ${count === 1 ? "order" : "orders"} changed after the closing time`,
  changedAt: (bread: string, time: string) => `${bread}, at ${time}`,
  fromTo: (before: string, after: string) => `from ${before} to ${after}`,
  cleaning: (area: string) => `Cleaning, ${area.toLowerCase()}`,
  madeWith: "Made with",
  lotReceived: (date: string) => `received on ${date}`,
  wasGoodUntil: (date: string) => `Was good until ${date}`,
  lotWithoutNumber: "lot without a number",
  ingredientLots: "Ingredient lots",
  showFinished: (count: number) => `Show the ${count} finished lots`,
  hideFinished: "Show only the latest finished lots",
  breadLots: (isOne: boolean, lots: string) => `${isOne ? "lot" : "lots"} ${lots}`,
  lotSpan: (first: string, last: string) => `${first} to ${last}`,
};

export type NightHistoryMessages = typeof nightHistoryEn;
