import { Button as BaseButton } from "@base-ui/react/button";
import { cn } from "./cn";

const solid =
  "inline-flex min-h-11 items-center justify-center rounded-control border px-4.5 text-center font-semibold transition duration-120 motion-safe:active:not-data-disabled:translate-y-px";
const disabled =
  "data-disabled:cursor-not-allowed data-disabled:border-transparent data-disabled:bg-disabled data-disabled:text-disabled-ink forced-colors:data-disabled:border-[GrayText] forced-colors:data-disabled:text-[GrayText]";

export const buttonStyles = {
  primary: `${solid} ${disabled} border-transparent bg-accent text-white hover:bg-accent-deep active:bg-accent-press`,
  secondary: `${solid} ${disabled} border-field bg-white hover:border-ink hover:bg-tint`,
  onAction: `${solid} ${disabled} border-transparent bg-honey text-ink hover:bg-band focus-visible:outline-white`,
  icon: "inline-flex size-11 shrink-0 items-center justify-center rounded-control text-soft hover:bg-tint hover:text-ink",
  step: "inline-flex h-10.5 w-10.5 shrink-0 items-center justify-center rounded-control text-soft -outline-offset-2 hover:text-ink active:bg-ink/8",
  quiet:
    "inline-flex min-h-11 items-center gap-2 rounded-control font-semibold text-accent hover:text-accent-deep hover:underline hover:underline-offset-3",
  link: "inline-flex min-h-11 items-center font-medium underline underline-offset-3 decoration-field hover:decoration-current",
};

type ButtonProps = Omit<BaseButton.Props, "className"> & {
  variant?: keyof typeof buttonStyles;
  repeats?: boolean;
  className?: string;
};

export function Button({ variant = "primary", repeats = false, className, onClick, ...props }: ButtonProps) {
  return (
    <BaseButton
      onClick={(event) => {
        const isSecondClickOfDoubleClick = event.detail > 1 && !repeats;
        if (isSecondClickOfDoubleClick) event.preventDefault();
        else onClick?.(event);
      }}
      className={cn(buttonStyles[variant], className)}
      {...props}
    />
  );
}
