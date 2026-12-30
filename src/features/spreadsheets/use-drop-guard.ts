import { useEffect } from "react";

export function useDropGuard(): void {
  useEffect(() => {
    const keepThePage = (event: Event) => event.preventDefault();
    addEventListener("dragover", keepThePage);
    addEventListener("drop", keepThePage);
    return () => {
      removeEventListener("dragover", keepThePage);
      removeEventListener("drop", keepThePage);
    };
  }, []);
}
