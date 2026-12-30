import { cn } from "cn";
import type { ComponentProps } from "react";

export function Panel({ className, ...props }: ComponentProps<"section">) {
  return (
    <section
      className={cn("border-y border-line bg-white sheet:rounded-panel sheet:border", className)}
      {...props}
    />
  );
}
