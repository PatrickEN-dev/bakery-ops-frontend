"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { movementEnd } from "./movement-end";

export function Arrival({ children }: { children: ReactNode }) {
  const area = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = area.current;
    if (!element) return;
    let isShown = true;
    void movementEnd(element).then(() => {
      if (isShown) element.setAttribute("data-seen", "");
    });
    return () => {
      isShown = false;
      element.removeAttribute("data-seen");
    };
  }, []);
  return (
    <div ref={area} className="arrival">
      {children}
    </div>
  );
}
