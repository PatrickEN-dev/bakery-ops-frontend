import type { Room, StopArea } from "@/domain/night-floor";
import type { UpkeepTask } from "@/domain/upkeep";

const areas: Record<Exclude<StopArea, "oven">, string> = { dough: "dough area", packing: "packing" };
const rooms: Record<Room, string> = { "cold-room": "cold room", proofing: "proofing room" };
const upkeepTasks: Record<UpkeepTask, string> = {
  "oven-service": "oven service",
  "cold-room-cleaning": "cold room cleaning",
};

function placeOfStop(area: StopArea, oven: number | null, ovens: number): string {
  if (area !== "oven") return areas[area];
  if (oven !== null) return `oven ${oven}`;
  if (ovens === 1) return "oven";
  return ovens === 2 ? "both ovens" : "all the ovens";
}

export const nightWatchEn = {
  showOthers: (count: number) => `Show ${count} more`,
  showFewer: "Show fewer",
  daysUntil: (days: number, date: string) => `${days} days until ${date}`,
  stop: {
    place: placeOfStop,
    since: (area: StopArea, oven: number | null, ovens: number, time: string) =>
      `${placeOfStop(area, oven, ovens)} stopped since ${time}`,
    several: (count: number) => `${count} stops still open`,
  },
  routes: {
    andOthers: (first: string, count: number) => `${first}, and ${count} more ${count === 1 ? "route" : "routes"}`,
    untilTheOvenIsBack: "It gets later until the oven is back.",
    breadIsLate: "Its bread comes out of the oven too late.",
    shouldHaveLeft: (route: string) => `The ${route} should have left`,
    severalShouldHaveLeft: (count: number) => `${count} routes should have left`,
    notMarked: "Nobody marked the departure.",
  },
  records: {
    nothingSince: (time: string) => `No rack written down since ${time}`,
    noneOutOfTheOven: (time: string) => `No rack written down out of the oven since ${time}`,
    why: "Without it, the site does not know if the routes leave on time.",
    doughLate: (count: number) =>
      `Late dough: ${count} ${count === 1 ? "rack" : "racks"} should already be in the cold room`,
    firstWasDue: (time: string) => `The first was due by ${time}.`,
  },
  rooms: {
    at: (room: Room, reading: string) => `${rooms[room]} at ${reading}`,
    withTime: (readings: string, time: string) => `${readings}, at ${time}`,
    advice: "Close the door, check the thermostat and measure again.",
    unread: (duration: string) => `Cold room not measured for ${duration}`,
    hasDough: "There is dough in it. Measure the temperature.",
  },
  packing: {
    tooLong: (duration: string) => `Time to pack: the oldest rack has been cooling for ${duration}`,
    noFreeRack: "No free rack for the next bread",
    cooling: (count: number) => `${count} ${count === 1 ? "rack is" : "racks are"} cooling.`,
    noneFree: "None is free for the next bread.",
    packFirst: "Pack the oldest one first.",
  },
  purchase: {
    late: (ingredients: string) => `Late purchase: ${ingredients}`,
    severalLate: (count: number) => `${count} late purchases`,
  },
  leftovers: {
    defect: (customer: string, units: string, onDay: string) => `${customer} returned ${units} with a defect ${onDay}`,
    severalDefects: (count: number, onDay: string) => `${count} customers returned bread with a defect ${onDay}`,
    high: (customer: string, units: string, onDay: string) => `${customer} had ${units} left ${onDay}`,
    usual: (units: string) => `Usually ${units}.`,
    severalHigh: (count: number, onDay: string) => `${count} customers had far more left than usual ${onDay}`,
    noAnswer: (customer: string, onDay: string) => `${customer} has not said what was left ${onDay}`,
    severalNoAnswer: (count: number, onDay: string) => `${count} customers have not said what was left ${onDay}`,
    nobody: (onDay: string) => `Nobody has said what was left ${onDay}`,
    whyAnswer: "The sales of that day only count after the answer.",
  },
  upkeep: {
    late: (task: UpkeepTask) => `${upkeepTasks[task]} overdue`,
    severalLate: (count: number) => `${count} overdue equipment tasks`,
    task: (task: UpkeepTask) => upkeepTasks[task],
    wasDue: (date: string) => `It was due on ${date}.`,
    neverDone: "It was never written down.",
  },
  margin: {
    severalLoseMoney: (count: number) => `${count} products lose money`,
    costAndPrice: (cost: string, price: string) => `The ingredients cost ${cost} and it sells for ${price}.`,
    fell: (product: string, rate: string) => `The margin of ${product} fell to ${rate}`,
    was: (rate: string, days: number) => `It was ${rate} in the ${days} days before.`,
    severalFell: (count: number) => `The margin of ${count} products fell`,
  },
};

export type NightWatchMessages = typeof nightWatchEn;
