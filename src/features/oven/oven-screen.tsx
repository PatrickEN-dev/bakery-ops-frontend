"use client";

import { useSuspenseQueries } from "@tanstack/react-query";
import { catalogQuery, nightFloorQuery, plantQuery, productionRunQuery } from "@/api/queries";
import { Answer } from "@/components/answer";
import { usePanel } from "@/components/side-panel/use-panel";
import { WorkArea } from "@/components/work-area";
import { stoppedMinutes } from "@/domain/night-floor";
import { ovenProgram } from "@/domain/oven-program";
import { catalogOfNight } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import { PlantCard } from "./plant-card";
import { PlantEditor } from "./plant-editor";

export function OvenScreen() {
  const { language, messages, format } = useLocalization();
  const text = messages.shopFloor.oven;
  const { item } = usePanel();
  const [{ data: catalog }, { data: run }, { data: plant }, { data: floor }] = useSuspenseQueries({
    queries: [catalogQuery(language), productionRunQuery, plantQuery, nightFloorQuery],
  });
  const { carts, startsAt, endsAt } = ovenProgram(
    run,
    catalogOfNight(run, catalog).products,
    plant,
    stoppedMinutes(floor),
  );
  const hasBread = carts.length > 0;

  return (
    <WorkArea
      answer={
        <Answer period={hasBread && text.period(carts.length, format.time(endsAt))}>
          {hasBread ? text.startsAt(format.time(startsAt)) : text.empty}
        </Answer>
      }
      cards={<PlantCard />}
      panel={item === "plant" && <PlantEditor />}
    />
  );
}
