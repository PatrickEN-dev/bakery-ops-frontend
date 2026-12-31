import { useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { productionRunQuery } from "@/api/queries";
import { addDays } from "@/domain/calendar";
import { useLocalization } from "@/i18n/localization-provider";

let wasToldInThisVisit = false;

export function SavedUntil() {
  const { messages, format } = useLocalization();
  const { data: run } = useSuspenseQuery(productionRunQuery);
  const [isFirstNotice] = useState(() => !wasToldInThisVisit);
  useEffect(() => {
    wasToldInThisVisit = true;
  }, []);
  if (!isFirstNotice || run.stage === "dispatched") return null;
  return (
    <p className="px-1 text-note text-pretty text-soft sheet:px-0">
      {messages.savedUntil(format.weekdayInSentence(addDays(run.productionDate, 1)))}
    </p>
  );
}
