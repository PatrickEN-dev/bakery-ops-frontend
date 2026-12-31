import type { Resource } from "@/domain/night-capacity";
import type { UpkeepTask } from "@/domain/upkeep";

const workInTime = (needed: string, available: string) => `${needed} of work in ${available}`;
const outOf = (needed: string, available: string) => `${needed}\u00a0of\u00a0${available}`;

export const plantCareEn = {
  numbers: {
    ovens: { name: "Ovens", note: "how many racks bake at the same time" },
    changeMinutes: { name: "Minutes to change racks", note: "time between one rack and the next" },
    heatingMinutes: { name: "Minutes to heat the oven", note: "sets when to turn it on" },
    mixerGrams: { name: "Mixer, in kilograms of dough", note: "splits a large dough into equal ones" },
    mixingMinutes: { name: "Minutes for each dough in the mixer", note: "sets when each dough starts" },
    mixerFriction: { name: "Degrees the dough heats up in the mixer", note: "changes the temperature of the water" },
    shapedPerHour: { name: "Breads shaped per hour", note: "tells if there is time to shape them all" },
    carts: { name: "Racks", note: "each batch in the oven takes one" },
    coldRoomCarts: { name: "Racks that fit in the cold room", note: "beyond this, the dough does not rest" },
    coolingRacks: { name: "Racks for cooling", note: "each one is busy until its bread is packed" },
    packingMinutes: { name: "Minutes to pack", note: "the bread leaves the oven this much earlier" },
    packedPerHour: { name: "Breads packed per hour", note: "tells if there is time to pack them all" },
    loadingMinutes: { name: "Minutes to load", note: "the bread is packed this much before the route" },
  },
  ovenHours: "The whole night has to bake between these two times.",
  doughTeam: {
    label: "The dough team arrives at",
    note: "Sets how much time there is to mix and shape.",
    firstDough: (time: string) => `Tonight the first dough starts at ${time}.`,
    beforeTheTeam: (time: string) => `Tonight the first dough should start at ${time}, before the team arrives.`,
  },
  turnOnAt: (time: string) => `turn it on at ${time}`,
  ofBread: (product: string, field: string) => `${product}: ${field}`,
  bread: {
    unitsPerCart: { name: "Units per rack", note: "sets how many racks the night uses" },
    coldRestHours: { name: "Hours in the cold", note: "sets when to make the dough" },
    warmUpMinutes: { name: "Minutes out of the cold before the oven", note: "sets when to take the rack out" },
    minutes: { name: "Minutes in the oven", note: "sets how much fits in the oven" },
    celsius: { name: "Oven, in °C", note: "breads with the same heat bake together" },
    steamSeconds: { name: "Seconds of steam", note: "0 when it takes no steam" },
    coolingMinutes: { name: "Minutes to cool", note: "sets when to pack" },
  },
  restsInTheCold: { name: "Rests in the cold", note: "made earlier, it waits in the cold room" },
  program: {
    units: (units: string) => `${units} per\u00a0rack`,
    cold: (rest: string, out: string) => `${rest} in the cold and ${out} out`,
    oven: (minutes: number, celsius: string, steamSeconds: number) =>
      `${minutes}\u00a0min at ${celsius}${steamSeconds > 0 ? ` with ${steamSeconds}\u00a0s of steam` : ""}`,
    cooling: (duration: string) => `cools\u00a0for\u00a0${duration}`,
  },
  realCooling: {
    took: (minutes: number) => `In the last nights it took ${minutes} minutes.`,
    use: (minutes: number) => `Use ${minutes}`,
  },
  capacity: {
    title: "Room for tonight",
    description: "What the night needs and what the bakery has.",
    parts: {
      mixer: "Mixer",
      shaping: "Shaping",
      carts: "Racks",
      "cold-room": "Cold room",
      oven: "Oven",
      racks: "Cooling racks",
      packing: "Packing",
    } satisfies Record<Resource, string>,
    uses: {
      mixer: workInTime,
      shaping: workInTime,
      carts: outOf,
      "cold-room": (needed, available) => `${needed} of ${available} racks`,
      oven: workInTime,
      racks: outOf,
      packing: workInTime,
    } satisfies Record<Resource, (needed: string, available: string) => string>,
    fullest: (part: string, use: string) => `${part}: ${use}`,
    allFits: (part: string, use: string) => `It all fits. Closest to the limit: ${part.toLowerCase()}, ${use}`,
    tight: "almost full",
    beyond: "does not fit",
    piecesPerHour: (pieces: string) => `about ${pieces} breads per hour`,
    nextNights: "Next nights that do not fit",
    needs: (missing: string) => `needs ${missing}`,
    moreCarts: (carts: number) => `${carts} more ${carts === 1 ? "rack" : "racks"}`,
    moreOven: (duration: string) => `${duration} more of oven`,
  },
  upkeep: {
    tasks: {
      "oven-service": "Oven service",
      "cold-room-cleaning": "Cold room cleaning",
    } satisfies Record<UpkeepTask, string>,
    next: "Next one",
    last: "Last time",
    wasDue: "It was due on",
    never: "not written yet",
    nextOn: (date: string) => `Next one: ${date}`,
    isToday: "it is today",
    lateSince: (date: string) => `late since ${date}`,
    doneToday: "Done today",
    marked: "Written down as done today.",
    everyDays: "Repeat every how many days",
    everyDaysNote: "sets the date of the next one",
    save: "Save",
    lightestNight: (date: string) => `The cold room is emptiest on the night of ${date}.`,
  },
};

export type PlantCareMessages = typeof plantCareEn;
