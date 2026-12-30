"use client";

import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ComponentProps } from "react";
import { usePanelState } from "./panel-provider";

type GuardedLinkProps<Path extends string> = Omit<ComponentProps<"a">, "href"> & { href: Route<Path> };

export function GuardedLink<Path extends string>({ href, ...props }: GuardedLinkProps<Path>) {
  const router = useRouter();
  const { draft, setDeparture } = usePanelState();
  return (
    <Link
      href={href}
      onNavigate={(event) => {
        if (!draft) return;
        event.preventDefault();
        setDeparture({ leave: () => router.push(href) });
      }}
      {...props}
    />
  );
}
