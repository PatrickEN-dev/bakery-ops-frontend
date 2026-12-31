import type { CART_STAGES } from "@/domain/carts-on-the-floor";
import type { Room } from "@/domain/night-floor";

const stageNames: Record<(typeof CART_STAGES)[number], (carts: number) => string> = {
  toMake: () => "to make",
  inTheCold: () => "in the cold",
  toBake: () => "to bake",
  cooling: () => "cooling",
  packed: () => "packed",
};

export const ovenFloorEn = {
  stop: {
    places: {
      oven: (number: number) => `Oven ${number}`,
      onlyOven: "Oven",
      bothOvens: "Both ovens",
      allOvens: "All the ovens",
      dough: "Dough",
      packing: "Packing",
    },
    why: "Why?",
    noPlace: "Choose what stopped.",
    stoppedNow: (places: string) => `Stopped: ${places}`,
    now: "Stopped now",
    since: (cause: string, time: string) => `${cause}, since ${time}`,
    at: (cause: string, time: string) => `${cause}, at ${time}`,
    isBack: "It is back",
    row: (place: string, cause: string) => `${place}: ${cause.toLowerCase()}`,
  },
  onTime: "The oven is on time",
  allBaked: "All the bread is out of the oven",
  routesLate: (count: number) => `${count} routes leave late`,
  records: {
    nothingWritten: "Nothing was written down yet, so nobody can tell if the bread is on time.",
    doughLate: (carts: number, time: string) =>
      carts === 1
        ? `The dough of 1 rack should be in the cold since ${time}.`
        : `The dough of ${carts} racks should be in the cold, the first since ${time}.`,
    bakedLate: (carts: number, time: string) =>
      carts === 1
        ? `1 rack should be out of the oven since ${time}.`
        : `${carts} racks should be out of the oven, the first since ${time}.`,
  },
  stages: {
    list: "Where the racks are now",
    names: stageNames,
  },
  cooling: {
    now: (count: number) => `${count} ${count === 1 ? "rack" : "racks"} cooling`,
    lasting: (count: number, duration: string) =>
      count === 1 ? `1 rack cooling for ${duration}` : `${count} racks cooling, the oldest for ${duration}`,
    free: (count: number) => {
      if (count === 0) return "No free rack to cool bread.";
      return `${count} free ${count === 1 ? "rack" : "racks"}.`;
    },
    timeToPack: "It is past the time to pack.",
    until: (time: string) => `cooling until ${time}`,
    packBy: (time: string) => `pack by ${time}`,
  },
  cold: {
    takeOut: (count: number, carts: string) =>
      `Time to take out of the cold: ${count === 1 ? "rack" : "racks"} ${carts}.`,
    others: (count: number) => `${count} more`,
    cartLeft: (cart: string) => `${cart} is out`,
    leftNow: "Out of the cold now",
    left: "Out of the cold",
    saved: (cart: string) => `${cart} is out of the cold.`,
    outSince: (time: string) => `out of the cold since ${time}`,
    restsLong: (duration: string) => `rests ${duration} in the cold, too long`,
    fingerTest: "press the dough with a finger: when the mark comes back slowly, it can go in the oven",
  },
  rooms: {
    report: "Log the rooms",
    title: "Cold room and proofing room",
    names: { "cold-room": "Cold room", proofing: "Proofing room" } satisfies Record<Room, string>,
    fields: {
      "cold-room": "Temperature of the cold room, in °C",
      proofing: "Temperature of the proofing room, in °C",
    } satisfies Record<Room, string>,
    ranges: { "cold-room": "from 3 to 5 °C", proofing: "from 26 to 28 °C, if you want to" } satisfies Record<
      Room,
      string
    >,
    rightRanges: {
      "cold-room": "It should be from 3 to 5 °C.",
      proofing: "It should be from 26 to 28 °C.",
    } satisfies Record<Room, string>,
    tonight: (room: string) => `${room} tonight`,
    measured: (room: string, reading: string) => `${room} at ${reading}`,
    last: (room: string, reading: string, time: string) => `${room} at ${reading}, at ${time}.`,
    notMeasured: (duration: string) => `The cold room was not measured for ${duration}.`,
    question: (rooms: string) => `${rooms}: is it right?`,
    advice: "Close the door, check the thermostat and measure again.",
    keep: "Yes, save it",
    save: "Save",
    saved: "Temperature saved.",
  },
  cart: {
    fromDough: (number: number, count: number) => `from dough ${number} of ${count}`,
    doughMeasured: (time: string) => `measured in the dough at ${time}`,
    passedOver: (cart: string) => `went in front of ${cart.toLowerCase()}`,
    fewUnits: (units: string, capacity: string) => `${units}, it holds ${capacity}`,
  },
  sheet: {
    print: "Print the rack sheets",
    list: "Rack sheets",
    rack: "Rack",
    outOfTheOven: (time: string) => `out of the oven at ${time}`,
  },
};

export type OvenFloorMessages = typeof ovenFloorEn;
