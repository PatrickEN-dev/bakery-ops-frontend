"use client";

import { useEffect, useRef } from "react";

let hasShownAScreen = false;

export function ScreenTitle({ isHidden = false, children }: { isHidden?: boolean; children: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const isFocusInUse = document.activeElement?.closest("nav, dialog")?.checkVisibility();
    if (hasShownAScreen && !isFocusInUse) heading.current?.focus();
    hasShownAScreen = true;
  }, []);
  return (
    <h1
      ref={heading}
      tabIndex={-1}
      className={isHidden ? "sr-only" : "px-1 text-figure font-semibold outline-none sheet:px-0"}
    >
      {children}
    </h1>
  );
}
