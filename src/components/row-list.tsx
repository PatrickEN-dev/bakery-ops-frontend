import type { ComponentProps } from "react";
import { cn } from "./cn";

export function RowList({ className, ...props }: ComponentProps<"ul">) {
  return (
    <ul className={cn("card slides-rows divide-y divide-line-soft overflow-hidden bg-white", className)} {...props} />
  );
}
