import { Button as BaseButton } from "@base-ui/react/button";
import { cn } from "cn";

const solid =
  "inline-flex h-11 items-center justify-center rounded-control border px-4.5 font-semibold whitespace-nowrap transition-colors sheet:h-9 sheet:px-3.5";
const disabled =
  "data-disabled:cursor-not-allowed data-disabled:border-transparent data-disabled:bg-disabled data-disabled:text-disabled-ink forced-colors:data-disabled:border-[GrayText] forced-colors:data-disabled:text-[GrayText]";

export const buttonStyles = {
  primary: `${solid} ${disabled} border-transparent bg-accent text-white hover:bg-accent-deep active:bg-accent-press`,
  secondary: `${solid} ${disabled} border-field bg-white hover:border-ink hover:bg-tint`,
  icon: "inline-flex size-6 items-center justify-center rounded-field text-soft hover:bg-white hover:text-ink",
  link: "inline-flex min-h-11 items-center font-medium whitespace-nowrap underline underline-offset-3 decoration-field hover:decoration-current sheet:min-h-6",
};

type ButtonProps = Omit<BaseButton.Props, "className"> & {
  variant?: keyof typeof buttonStyles;
  className?: string;
};

export function Button({ variant = "primary", className, onClick, ...props }: ButtonProps) {
  return (
    <BaseButton
      onClick={(event) => {
        const isSecondClickOfDoubleClick = event.detail > 1;
        if (isSecondClickOfDoubleClick) event.preventDefault();
        else onClick?.(event);
      }}
      className={cn(buttonStyles[variant], className)}
      {...props}
    />
  );
}
