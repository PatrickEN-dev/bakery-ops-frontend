import { Button as BaseButton } from "@base-ui/react/button";
import { cn } from "cn";

const variants = {
  primary:
    "h-12 rounded-control bg-ink px-4 font-semibold text-white hover:bg-ink-on-yolk disabled:bg-ink-soft sheet:h-10",
  link: "min-h-6 underline underline-offset-3 hover:decoration-2",
};

type ButtonProps = Omit<BaseButton.Props, "className"> & {
  variant?: keyof typeof variants;
  className?: string;
};

export function Button({ variant = "primary", className, ...props }: ButtonProps) {
  return (
    <BaseButton
      className={cn("inline-flex items-center justify-center whitespace-nowrap", variants[variant], className)}
      {...props}
    />
  );
}
