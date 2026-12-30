"use client";

import { createContext, use, useEffect, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import type { PanelDraft } from "./panel-draft";

type Departure = { leave: () => void };

type PanelState = {
  draft: PanelDraft | null;
  setDraft: Dispatch<SetStateAction<PanelDraft | null>>;
  departure: Departure | null;
  setDeparture: (departure: Departure | null) => void;
};

const PanelContext = createContext<PanelState | null>(null);

export function PanelProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<PanelDraft | null>(null);
  const [departure, setDeparture] = useState<Departure | null>(null);
  const hasUnsavedWork = draft !== null;

  useEffect(() => {
    if (!hasUnsavedWork) return;
    const askBeforeUnloading = (event: BeforeUnloadEvent) => event.preventDefault();
    addEventListener("beforeunload", askBeforeUnloading);
    return () => removeEventListener("beforeunload", askBeforeUnloading);
  }, [hasUnsavedWork]);

  return <PanelContext value={{ draft, setDraft, departure, setDeparture }}>{children}</PanelContext>;
}

export function usePanelState(): PanelState {
  const state = use(PanelContext);
  if (!state) throw new Error("PanelProvider is missing");
  return state;
}
