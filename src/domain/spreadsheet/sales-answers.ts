import type { IsoDate } from "../calendar";
import type { DataTarget } from "../data-change";
import { deliveredDates, saleOf, type ReportedDelivery } from "../history";
import { deliveryTo } from "../leftovers";
import type { ImportContext } from "./import-context";
import type { FoundEntry } from "./merge-entries";
import type { Ask } from "./questions";
import type { Layout } from "./recognition";
import { cellText } from "./sheet";
import type { LeftOutReason } from "./stored-value";
import { askDateOrder, type DayReader } from "./table-dates";
import type { Table } from "./tables";
import { DATE_ORDERS, dateAmong, dateOrderOf, readDate, type DateOrder } from "./values";

type SaleTarget = Extract<DataTarget, { kind: "sales" }>;

type AnswerEntry = Pick<FoundEntry, "target"> & { from: number | null };

export function createDeliveryReader(
  table: Table,
  { dates }: Layout,
  { words, current, deliveredUntil }: ImportContext,
  ask: Ask,
): DayReader {
  const delivered = deliveredDates(current.history, deliveredUntil);
  const cellIn = (cells: Table["rows"][number]["cells"]) => (dates ? cells[dates.index] : undefined);
  const readings = table.rows.map(({ cells }) => readDate(cellIn(cells), words));
  const knownOrder = dateOrderOf(readings);
  const hasDelivery = (order: DateOrder) => readings.some((reading) => reading && dateAmong(reading, delivered, order));
  const orders = knownOrder ? [knownOrder] : DATE_ORDERS.filter(hasDelivery);

  return (cells) => {
    const detail = cellText(cellIn(cells));
    const reading = readDate(cellIn(cells), words);
    if (reading?.kind !== "date") return { failure: "unreadable-date", detail };
    const { dayFirst, monthFirst } = reading;
    const dayIn = (order: DateOrder): IsoDate | null => dateAmong(reading, delivered, order);
    const isDoubtful = new Set(orders.map(dayIn)).size > 1;
    let [order] = orders;
    if (isDoubtful && dayFirst && monthFirst) {
      const chosen = askDateOrder(table, dayFirst.monthAndDay, monthFirst.monthAndDay, ask);
      if (chosen === undefined) return null;
      order = DATE_ORDERS.find((one) => one === chosen);
    }
    const day = order ? dayIn(order) : null;
    return day ? { day, isWaiting: false } : { failure: "not-delivered", detail };
  };
}

export function refusalOfAnswer(
  target: SaleTarget,
  soldUnits: number,
  history: readonly ReportedDelivery[],
): LeftOutReason | null {
  const sale = saleOf(history, target);
  if (!sale) return "not-delivered";
  if (sale.soldUnits !== null) return "already-answered";
  return soldUnits > sale.dispatchedUnits ? "more-than-delivered" : null;
}

export function incompleteAnswers<Entry extends AnswerEntry>(
  entries: readonly Entry[],
  history: readonly ReportedDelivery[],
): Entry[] {
  const answers = entries.flatMap((entry) =>
    entry.target.kind === "sales" && entry.from === null ? [{ entry, target: entry.target }] : [],
  );
  const byDelivery = Map.groupBy(answers, ({ target }) => `${target.deliveryDate}/${target.customerId}`);
  return [...byDelivery.values()].flatMap((group) => {
    const [first] = group;
    const received = first ? deliveryTo(history, first.target)?.received : undefined;
    return group.length < (received?.length ?? 0) ? group.map(({ entry }) => entry) : [];
  });
}
