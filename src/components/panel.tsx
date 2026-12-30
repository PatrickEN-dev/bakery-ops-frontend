import type { ComponentProps } from "react";
import { cn } from "./cn";

export function Panel({ className, ...props }: ComponentProps<"section">) {
  return <section className={cn("rounded-panel bg-white", className)} {...props} />;
}
