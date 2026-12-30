"use client";

import { MutationCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { bakeryApi } from "@/api/client";
import type { Language } from "@/i18n/languages";
import { LocalizationProvider } from "@/i18n/localization-provider";
import { ErrorToastProvider, showError } from "./error-toasts";

function createQueryClient(): QueryClient {
  const queryClient: QueryClient = new QueryClient({
    mutationCache: new MutationCache({
      onSuccess: () => queryClient.invalidateQueries({ refetchType: "all" }),
      onError: async (error) => {
        showError(error);
        await queryClient.invalidateQueries({ refetchType: "all" });
      },
    }),
    defaultOptions: {
      queries: { gcTime: Infinity, networkMode: "always", retry: false },
      mutations: { networkMode: "always", scope: { id: "bakery" } },
    },
  });
  return queryClient;
}

export function AppProviders({ language, children }: { language: Language; children: ReactNode }) {
  const [queryClient] = useState(createQueryClient);
  useEffect(
    () => bakeryApi.onChangeElsewhere(() => void queryClient.invalidateQueries({ refetchType: "all" })),
    [queryClient],
  );
  return (
    <QueryClientProvider client={queryClient}>
      <LocalizationProvider language={language}>
        <ErrorToastProvider>{children}</ErrorToastProvider>
      </LocalizationProvider>
    </QueryClientProvider>
  );
}
