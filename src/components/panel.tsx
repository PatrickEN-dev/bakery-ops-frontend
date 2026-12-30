import { cn } from "cn";
import type { ComponentProps } from "react";

export function Panel({ className, ...props }: ComponentProps<"section">) {
  return <section className={cn("rounded-panel bg-white", className)} {...props} />;
}
