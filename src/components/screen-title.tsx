"use client";

import { cn } from "cn";
import { useEffect, useRef } from "react";

let hasShownAScreen = false;

export function ScreenTitle({ children, className }: { children: string; className?: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (hasShownAScreen && !document.activeElement?.closest("nav")) heading.current?.focus();
    hasShownAScreen = true;
  }, []);
  return (
    <h1
      ref={heading}
      tabIndex={-1}
      className={cn("text-title-compact font-bold outline-none sheet:text-title", className)}
    >
      {children}
    </h1>
  );
}
