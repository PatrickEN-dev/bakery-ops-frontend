import type { ComponentProps } from "react";
import { cn } from "./cn";

export function RowList({ className, ...props }: ComponentProps<"ul">) {
  return <ul className={cn("item-cards slides-rows", className)} {...props} />;
}
