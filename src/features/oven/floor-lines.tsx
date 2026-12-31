import { useEffect, useRef } from "react";
import { cn } from "@/components/cn";
import type { Notice } from "@/components/notice";
import { waitsForTheOven, type CartOnTheFloor } from "@/domain/carts-on-the-floor";
import { cartsToTakeOut, coolingCarts, minutesWithoutColdReading } from "@/domain/night-clock";
import { badRooms, lastReadingOf, type NightFloor } from "@/domain/night-floor";
import type { Plant } from "@/domain/plant";
import { useLocalization } from "@/i18n/localization-provider";
import { LeftColdButton } from "./left-cold-button";

const MOST_CARTS_NAMED = 5;

const warning = "font-semibold text-alert";

type FloorLinesProps = {
  carts: CartOnTheFloor[];
  floor: NightFloor;
  plant: Plant;
  now: number;
  isBaking: boolean;
  lateRoutes: string[];
  onSaved: (notice: Notice) => void;
};

export function FloorLines({ carts, floor, plant, now, isBaking, lateRoutes, onSaved }: FloorLinesProps) {
  return (
    <div className="grid gap-1 px-1 not-empty:mb-4 sheet:px-0">
      {lateRoutes.map((line) => (
        <p key={line} className={warning}>
          {line}.
        </p>
      ))}
      {isBaking && (
        <>
          <TimeToTakeOut carts={carts} floor={floor} now={now} onSaved={onSaved} />
          <CoolingLine carts={carts} plant={plant} now={now} />
        </>
      )}
      <RoomLines carts={carts} floor={floor} now={now} isBaking={isBaking} />
    </div>
  );
}

function TimeToTakeOut({ carts, floor, now, onSaved }: Pick<FloorLinesProps, "carts" | "floor" | "now" | "onSaved">) {
  const { messages, format } = useLocalization();
  const text = messages.ovenFloor.cold;
  const cartNumbers = cartsToTakeOut(carts, now);
  const [first] = cartNumbers;
  const isTime = first !== undefined;
  const line = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const answer = isTime && line.current?.closest("main")?.querySelector("h2");
    return () => {
      if (answer && document.activeElement === document.body) answer.focus({ preventScroll: true });
    };
  }, [isTime]);

  if (!isTime) return null;
  const others = cartNumbers.length - MOST_CARTS_NAMED;
  const named =
    others > 1 ? [...cartNumbers.slice(0, MOST_CARTS_NAMED).map(String), text.others(others)] : cartNumbers.map(String);
  return (
    <div ref={line} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pb-1">
      <p className="font-semibold">{text.takeOut(cartNumbers.length, format.list(named))}</p>
      <LeftColdButton
        cartNumber={first}
        productionDate={floor.productionDate}
        label={text.cartLeft(messages.shopFloor.oven.cart(first))}
        onSaved={onSaved}
      />
    </div>
  );
}

function CoolingLine({ carts, plant, now }: Pick<FloorLinesProps, "carts" | "plant" | "now">) {
  const { messages, format } = useLocalization();
  const text = messages.ovenFloor.cooling;
  const cooling = coolingCarts(carts, plant, now);
  if (!cooling) return null;
  const { count, oldestMinutes, isTooLong, freeRacks } = cooling;
  const isFull = freeRacks === 0 && carts.some(waitsForTheOven);
  const tellsFreeRacks = isFull || (freeRacks > 0 && !isTooLong);
  return (
    <p className={cn((isTooLong || isFull) && warning)}>
      {oldestMinutes === 0 ? text.now(count) : text.lasting(count, format.duration(oldestMinutes))}.
      {isTooLong && ` ${text.timeToPack}`}
      {tellsFreeRacks && ` ${text.free(freeRacks)}`}
    </p>
  );
}

function RoomLines({ carts, floor, now, isBaking }: Pick<FloorLinesProps, "carts" | "floor" | "now" | "isBaking">) {
  const { messages, format } = useLocalization();
  const text = messages.ovenFloor.rooms;
  const cold = lastReadingOf(floor, "cold-room");
  const wrong = badRooms(floor);
  const unmeasuredMinutes = isBaking ? minutesWithoutColdReading(carts, floor, now) : null;
  const tellsLast = isBaking && unmeasuredMinutes === null;
  const shown = tellsLast && cold && !wrong.includes(cold) ? [cold, ...wrong] : wrong;
  return (
    <>
      {shown.map((reading) => (
        <p key={reading.room} className={cn(wrong.includes(reading) && warning)}>
          {text.last(text.names[reading.room], format.celsius(reading.celsius), format.timeOf(reading.at))}
          {wrong.includes(reading) && ` ${text.rightRanges[reading.room]}`}
        </p>
      ))}
      {unmeasuredMinutes !== null && <p className={warning}>{text.notMeasured(format.duration(unmeasuredMinutes))}</p>}
    </>
  );
}
