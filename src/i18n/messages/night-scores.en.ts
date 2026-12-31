import type { Score } from "@/domain/night-results";
import type { StopArea } from "@/domain/night-floor";

type ScoreText = { name: string; target: (limit: string) => string };

const orMore = (limit: string) => `${limit} or more`;

export const nightScoresEn = {
  title: (reached: number, measured: number) => `${reached} of ${measured} targets reached`,
  reachedOf: (reached: number, measured: number) => `${reached} of ${measured}`,
  targetsReached: "targets reached",
  noNights: "No night was closed in this period.",
  counting: (counted: number, total: number) =>
    counted === total ? `Counting all ${total} nights.` : `Counting ${counted} of ${total} nights.`,
  countingDays: (counted: number, total: number) =>
    `Counting ${counted} of ${total} days. The others have no answer yet.`,
  onTarget: (target: string) => `On target: ${target}`,
  offTarget: (target: string) => `Off target: ${target}`,
  target: (target: string) => `Target: ${target}`,
  notWritten: "Not written down",
  scores: {
    "oven-use": { name: "Use of the oven", target: orMore },
    "racks-on-time": { name: "Racks baked on time", target: orMore },
    "oven-stopped": { name: "Oven stopped, per night", target: (limit) => `less than ${limit}` },
    "cold-rest": { name: "Difference in the cold rest", target: (limit) => `up to ${limit}` },
    "orders-on-time": { name: "Complete orders on time", target: orMore },
    made: { name: "How much of the plan was made", target: orMore },
  } satisfies Record<Score["name"], ScoreText>,
  ovenUse: (running: string, pace: string, goodBread: string) =>
    `It ran ${running} of the time, at ${pace} of the planned pace, with ${goodBread} good bread.`,
  racks: (onTime: string, total: string) => `${onTime} of ${total} racks.`,
  coldRest: "How much more or less a rack rests than the others.",
  areas: { oven: "Oven", dough: "Dough", packing: "Packing" } satisfies Record<StopArea, string>,
  mostStopped: {
    oven: (cause: string) => `What stopped the oven the most: ${cause.toLowerCase()}`,
    dough: (cause: string) => `What stopped the dough the most: ${cause.toLowerCase()}`,
    packing: (cause: string) => `What stopped the packing the most: ${cause.toLowerCase()}`,
  } satisfies Record<StopArea, (cause: string) => string>,
  causeIn: (area: string, cause: string) => `${area}: ${cause.toLowerCase()}`,
  timeIn: (area: string, duration: string) => `${area.toLowerCase()} ${duration}`,
  timeStopped: (times: string, count: number) =>
    `Time stopped: ${times}, on ${count} ${count === 1 ? "night" : "nights"}.`,
  completeMeans: "Complete means that nothing was missing.",
  departuresNotWritten: (count: number) =>
    count === 1
      ? "1 departure was not written down and stays out."
      : `${count} departures were not written down and stay out.`,
  worstDayCauses: (causes: string) => `What weighed the most in the bakery: ${causes}.`,
  whyInTheBakery: (causes: string) => `Why bread was lost in the bakery: ${causes}.`,
  withValue: (name: string, value: string) => `${name.toLowerCase()} (${value})`,
  seeNight: (weekday: string, date: string) => `See ${weekday} night, ${date}`,
  whereItWent: (destinations: string) => `Where it went: ${destinations}.`,
  returnedWithDefect: (quantities: string, customers: string) =>
    `Returned with a defect: ${quantities}, from ${customers}.`,
};

export type NightScoresMessages = typeof nightScoresEn;
