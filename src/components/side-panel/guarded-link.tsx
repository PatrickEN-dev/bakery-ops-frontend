"use client";

import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ComponentProps } from "react";
import { usePanelState } from "./panel-provider";

type GuardedLinkProps<Path extends string> = Omit<ComponentProps<"a">, "href"> & {
  href: Route<Path>;
  onLeave?: () => void;
};

export function GuardedLink<Path extends string>({ href, onLeave, ...props }: GuardedLinkProps<Path>) {
  const router = useRouter();
  const { draft, setDeparture } = usePanelState();
  return (
    <Link
      href={href}
      onNavigate={(event) => {
        if (!draft) {
          onLeave?.();
          return;
        }
        event.preventDefault();
        setDeparture({
          leave: () => {
            onLeave?.();
            router.push(href);
          },
        });
      }}
      {...props}
    />
  );
}
