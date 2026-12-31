import { useSyncExternalStore } from "react";

const MILLISECONDS_PER_MINUTE = 60_000;
const CHECK_EVERY_MILLISECONDS = 15_000;

const currentMinute = () => Math.floor(Date.now() / MILLISECONDS_PER_MINUTE);

function subscribe(onChange: () => void) {
  const timer = setInterval(onChange, CHECK_EVERY_MILLISECONDS);
  document.addEventListener("visibilitychange", onChange);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", onChange);
  };
}

export function useNow(): Date {
  return new Date(useSyncExternalStore(subscribe, currentMinute) * MILLISECONDS_PER_MINUTE);
}
