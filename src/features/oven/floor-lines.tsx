import { cn } from "@/components/cn";
import type { CartOnTheFloor } from "@/domain/carts-on-the-floor";
import { coolingCarts } from "@/domain/night-clock";
import { badColdRoom, type NightFloor } from "@/domain/night-floor";
import type { Plant } from "@/domain/plant";
import { useLocalization } from "@/i18n/localization-provider";

type FloorLinesProps = { carts: CartOnTheFloor[]; floor: NightFloor; plant: Plant; now: number };

export function FloorLines({ carts, floor, plant, now }: FloorLinesProps) {
  const { messages, format } = useLocalization();
  const text = messages.shopFloor.ovenNight;
  const cooling = coolingCarts(carts, plant, now);
  const coldRoom = floor.coldRoom.at(-1);
  return (
    <div className="grid gap-1 px-1 not-empty:mb-4 sheet:px-0">
      {cooling && (
        <p className={cn(cooling.isTooLong && "font-semibold text-alert")}>
          {cooling.oldestMinutes === 0
            ? text.cooling(cooling.count)
            : text.coolingFor(cooling.count, format.duration(cooling.oldestMinutes))}
          .{cooling.isTooLong && ` ${text.timeToPack}`}
        </p>
      )}
      {coldRoom && (
        <p className={cn(badColdRoom(floor) && "font-semibold text-alert")}>
          {text.coldRoom.last(format.celsius(coldRoom.celsius), format.timeOf(coldRoom.at))}.
          {badColdRoom(floor) && ` ${text.coldRoom.rightRange}`}
        </p>
      )}
    </div>
  );
}
