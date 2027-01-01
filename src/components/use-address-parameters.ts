import { useSearchParams } from "next/navigation";
import { useIsReady } from "./use-is-ready";

const NO_PARAMETERS = new URLSearchParams();

// On the server, useSearchParams needs a Suspense boundary. React would then replace what the visitor sees when the
// page gets ready, and a press that began before that would be lost.
const useParametersInBrowser = typeof window === "undefined" ? () => NO_PARAMETERS : useSearchParams;

export function useAddressParameters(): URLSearchParams {
  const parameters = useParametersInBrowser();
  return useIsReady() ? parameters : NO_PARAMETERS;
}
