import { useSyncExternalStore } from "react";

const MILLISECONDS_PER_MINUTE = 60_000;
const MILLISECONDS_BETWEEN_LOOKS = 5_000;

function subscribe(onChange: () => void) {
  const timer = setInterval(onChange, MILLISECONDS_BETWEEN_LOOKS);
  return () => clearInterval(timer);
}

function readMinute(): number {
  return Math.floor(Date.now() / MILLISECONDS_PER_MINUTE);
}

export function useCurrentMinute(): Date {
  return new Date(useSyncExternalStore(subscribe, readMinute) * MILLISECONDS_PER_MINUTE);
}
