import { cn } from "@/components/cn";
import { GuardedLink } from "@/components/side-panel/guarded-link";
import { ItemRow, RowIcon } from "@/components/side-panel/item-row";
import { useSheetLayout } from "@/components/use-sheet-layout";
import type { nightsBeyondTheOven } from "@/domain/attention";
import { madeBesidesTheBread, type BakeNight } from "@/domain/bake-nights";
import { isHoliday, isPayday, type IsoDate, type WorkDays } from "@/domain/calendar";
import type { Product } from "@/domain/catalog";
import { noteOf, type PlanNote } from "@/domain/planning";
import { totalUnits } from "@/domain/production-run";
import { describeQuantities } from "@/i18n/describe-quantities";
import { useLocalization } from "@/i18n/localization-provider";

type NightChartProps = {
  nights: BakeNight[];
  heaviest: BakeNight | null;
  beyondTheOven: ReturnType<typeof nightsBeyondTheOven>;
  planNotes: PlanNote[];
  products: Product[];
  workDays: WorkDays;
};

const SMALLEST_SHARE_WITH_LABEL = 0.18;
const nightLayout =
  "grid min-h-19 flex-1 max-sheet:py-3 grid-cols-[1fr_auto_auto] content-center items-baseline gap-x-3 gap-y-2 sheet:row-span-2 sheet:grid-cols-[minmax(0,1fr)_auto] sheet:grid-rows-subgrid sheet:content-stretch sheet:items-stretch sheet:gap-x-0 sheet:gap-y-3";

export function NightChart({ nights, heaviest, beyondTheOven, planNotes, products, workDays }: NightChartProps) {
  const localization = useLocalization();
  const { language, messages } = localization;
  const largest = Math.max(1, ...nights.map(({ units }) => units));
  return (
    <ul
      aria-label={messages.nextNights.nights}
      className="item-cards lands @container sheet:h-110 sheet:auto-cols-fr sheet:grid-flow-col sheet:grid-cols-none sheet:grid-rows-[1fr_auto] sheet:gap-y-0"
    >
      {nights.map((night) => {
        const besidesBread = madeBesidesTheBread(night, products);
        const full = beyondTheOven.find(({ productionDate }) => productionDate === night.productionDate);
        const content = (
          <Night
            night={night}
            holiday={night.deliveryDates.find((date) => isHoliday(date, workDays))}
            share={night.units / largest}
            isHeaviest={night === heaviest}
            missingMinutes={full?.missingMinutes}
            note={night.isAdjusted ? noteOf(planNotes, night.productionDate) : ""}
            addition={
              totalUnits(besidesBread) > 0
                ? messages.nextNights.plus(describeQuantities(localization, besidesBread, products))
                : undefined
            }
          />
        );
        return (
          <li key={night.productionDate} className="min-w-0 sheet:row-span-2 sheet:grid sheet:grid-rows-subgrid">
            {night.deliveries.length > 0 ? (
              <ItemRow item={night.productionDate} action="change" layout="column" className={nightLayout}>
                {content}
              </ItemRow>
            ) : (
              <GuardedLink
                href={`/${language}/orders`}
                className="group/row flex w-full items-center rounded-[inherit] px-4 -outline-offset-2 sheet:row-span-2 sheet:grid sheet:grid-rows-subgrid sheet:items-stretch sheet:p-4 sheet:@max-xl:px-2 wide:@min-xl:p-5"
              >
                <span className="sr-only">{messages.nextNights.seeOrders} </span>
                <span className={nightLayout}>{content}</span>
              </GuardedLink>
            )}
          </li>
        );
      })}
    </ul>
  );
}

type NightProps = {
  night: BakeNight;
  holiday?: IsoDate;
  share: number;
  isHeaviest: boolean;
  missingMinutes?: number;
  note: string;
  addition?: string;
};

function Night({ night, holiday, share, isHeaviest, missingMinutes, note, addition }: NightProps) {
  const { messages, format } = useLocalization();
  const isSheetLayout = useSheetLayout();
  const size = `${share * 100}%`;
  const parts = night.deliveries.length > 1 ? night.deliveries : [];
  const payday = night.deliveryDates.find(isPayday);
  const onDay = (date: IsoDate) => messages.onDay(format.weekdayInSentence(date));
  const flag = holiday
    ? messages.nextNights.holiday(onDay(holiday))
    : payday && messages.nextNights.payday(onDay(payday));
  return (
    <>
      <span className="sheet:order-1 sheet:whitespace-nowrap sheet:@max-md:whitespace-normal">
        <span className="font-semibold sheet:@max-xl:sr-only">{format.weekday(night.productionDate)}</span>
        <span aria-hidden="true" className="hidden font-semibold first-letter:uppercase sheet:@max-xl:inline-block">
          {format.shortWeekday(night.productionDate)}
        </span>{" "}
        <span className="block text-note text-soft">
          <span className="sheet:block">{format.shortDate(night.productionDate)}</span>{" "}
          {night.isAdjusted ? (
            <span className="rounded-field bg-butter px-1.5 py-0.5 text-ink max-sheet:ml-1 sheet:mt-1 sheet:inline-block sheet:whitespace-normal">
              {messages.nextNights.adjusted}
            </span>
          ) : (
            <span className="max-sheet:ml-1 sheet:block sheet:whitespace-normal">
              {night.deliveries.length > 0 ? messages.nextNights.fromAverage : messages.nextNights.fromOrders}
            </span>
          )}
        </span>
        {note && <span className="mt-0.5 block text-note whitespace-normal wrap-anywhere">{note}</span>}
        {missingMinutes && (
          <span className="block text-note font-medium whitespace-normal text-alert">
            {messages.shopFloor.nextNights.doesNotFit(format.duration(missingMinutes))}
          </span>
        )}
        {flag && <span className="block text-note font-medium whitespace-normal">{flag}</span>}
        {addition && <span className="block text-note font-medium whitespace-normal">{addition}</span>}
      </span>
      <span className="text-right text-result font-semibold sheet:hidden">{format.units(night.units)}</span>
      <RowIcon className="max-sheet:row-span-2 max-sheet:self-center sheet:order-2 sheet:self-start sheet:@max-3xl:hidden" />
      <span className="col-span-2 max-sheet:h-2.5 sheet:flex sheet:h-full sheet:min-h-0 sheet:flex-col sheet:justify-end">
        <span className="mb-1.5 text-figure font-semibold whitespace-nowrap max-sheet:hidden sheet:@max-xl:text-body wide:@min-xl:text-result">
          {format.units(night.units)}
        </span>
        <span
          className="flex gap-0.5 overflow-hidden rounded-mark border-accent forced-color-adjust-none max-sheet:h-full max-sheet:draws-along max-sheet:border-r-3 sheet:max-h-[calc(100%-2.5rem)] sheet:draws-up sheet:flex-col-reverse sheet:border-t-3 forced-colors:border-[CanvasText]"
          style={isSheetLayout ? { height: size } : { width: size }}
        >
          {parts.length === 0 && (
            <span className={cn("flex-1 forced-colors:bg-[CanvasText]", isHeaviest ? "bg-accent" : "bg-level")} />
          )}
          {parts.map(({ deliveryDate, quantities }) => (
            <span
              key={deliveryDate}
              className={cn(
                "flex items-end p-2 text-note font-medium forced-colors:bg-[CanvasText] forced-colors:text-[Canvas]",
                isHeaviest ? "bg-accent text-white" : "bg-level text-ink",
              )}
              style={{ flexGrow: totalUnits(quantities), flexBasis: 0 }}
            >
              <span
                className={cn(
                  "leading-tight max-sheet:hidden sheet:@max-xl:sr-only",
                  (share * totalUnits(quantities)) / night.units < SMALLEST_SHARE_WITH_LABEL && "sheet:sr-only",
                )}
              >
                {messages.nextNights.forDay(format.weekdayInSentence(deliveryDate))}{" "}
                <span className="block">{format.units(totalUnits(quantities))}</span>
              </span>
            </span>
          ))}
        </span>
      </span>
      {parts.length > 0 && (
        <span className="col-span-2 text-note text-soft sheet:hidden">
          {format.list(
            parts.map(
              ({ deliveryDate, quantities }) =>
                `${format.weekdayInSentence(deliveryDate)} ${format.units(totalUnits(quantities))}`,
            ),
          )}
        </span>
      )}
    </>
  );
}
