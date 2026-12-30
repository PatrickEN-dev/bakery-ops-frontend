import { useSyncExternalStore } from "react";

type KeptValue<Value> = {
  read: () => Value;
  readInitial: () => Value;
  write: (next: Value) => void;
  subscribe: (listener: () => void) => () => void;
};

export function keptValue<Value>(initial: Value): KeptValue<Value> {
  let current = initial;
  const listeners = new Set<() => void>();
  return {
    read: () => current,
    readInitial: () => initial,
    write(next) {
      current = next;
      for (const notify of listeners) notify();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export function useKeptValue<Value>({ read, readInitial, subscribe }: KeptValue<Value>): Value {
  return useSyncExternalStore(subscribe, read, readInitial);
}
