import { Plus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/button";
import { usePanel } from "@/components/side-panel/use-panel";
import type { Customer } from "@/domain/catalog";
import { clockOf, PICKUP, routeOf, type Plant, type Route } from "@/domain/plant";
import { withLastStop, withNewRoute, withStopsSwapped } from "@/domain/route-stops";
import { useLocalization } from "@/i18n/localization-provider";
import { arrangedRoutes, plantFields, writeRoutes } from "./plant-draft";
import { PlantTime } from "./plant-time";
import { RouteStop, type RouteStopProps } from "./route-stop";

type PlantRoutesProps = { saved: Plant; draft: Plant; customers: Customer[]; customerToPlace: string | null };

export function PlantRoutes({ saved, draft, customers, customerToPlace }: PlantRoutesProps) {
  const { messages, format } = useLocalization();
  const text = messages.shopFloor.plant;
  const stopsText = messages.orderPlanning.stops;
  const { texts, changeText } = usePanel();
  const [lastMove, setLastMove] = useState("");
  const addButton = useRef<HTMLButtonElement>(null);
  const arranged = arrangedRoutes(saved, texts);
  const arrange = (routes: Route[]) => changeText(plantFields.stops, writeRoutes(routes), writeRoutes(saved.routes));
  const choices = [
    ...draft.routes.map(({ id, leavesAt }, index) => ({
      value: id,
      label: text.routeChoice(index + 1, format.time(leavesAt)),
    })),
    { value: PICKUP, label: text.pickup },
  ];
  const stopsOf = ({ customerIds }: Route) =>
    customerIds.flatMap((customerId) => customers.find(({ id }) => id === customerId) ?? []);
  const pickups = customers.filter(({ id }) => routeOf(draft, id).id === PICKUP);

  function add() {
    arrange([...arranged, ...withNewRoute(draft.routes).slice(-1)]);
  }

  function remove({ id, leavesAt }: Route) {
    arrange(arranged.filter((route) => route.id !== id));
    changeText(plantFields.leavesAt(id), clockOf(leavesAt), clockOf(leavesAt));
    addButton.current?.focus();
  }

  function swap(customer: Customer, other: Customer, stop: number) {
    arrange(withStopsSwapped(arranged, customer.id, other.id));
    setLastMove(stopsText.moved(customer.name, stop));
  }

  function moveToRoute(customer: Customer, routeId: string) {
    const next = withLastStop(arranged, routeId, customer.id);
    const position = next.findIndex(({ id }) => id === routeId);
    const route = next[position];
    arrange(next);
    setLastMove(
      route
        ? stopsText.movedTo(customer.name, position + 1, route.customerIds.length)
        : stopsText.picksUp(customer.name),
    );
  }

  function stopRow(customer: Customer, place?: RouteStopProps["place"]) {
    const chosen = routeOf(draft, customer.id).id;
    return (
      <RouteStop
        key={customer.id}
        customer={customer}
        choices={choices}
        chosen={chosen}
        isEdited={chosen !== routeOf(saved, customer.id).id}
        place={place}
        onChoose={(routeId) => moveToRoute(customer, routeId)}
        startsFocused={customer.id === customerToPlace}
        onSwap={(other, stop) => swap(customer, other, stop)}
      />
    );
  }

  const rows = [
    ...arranged.flatMap((route, index) => {
      const stops = stopsOf(route);
      return [
        <div key={route.id} className="flex flex-wrap items-end gap-x-4 pb-1 not-first:pt-3">
          <PlantTime field={plantFields.leavesAt(route.id)} label={text.routeTime(index + 1)} saved={route.leavesAt} />
          {stops.length === 0 && (
            <Button variant="quiet" onClick={() => remove(route)} className="text-alert hover:text-alert">
              <Trash2 aria-hidden="true" className="size-4.5 stroke-[1.75]" />
              {stopsText.remove(index + 1)}
            </Button>
          )}
        </div>,
        ...stops.map((customer, position) =>
          stopRow(customer, { stop: position + 1, earlier: stops[position - 1], later: stops[position + 1] }),
        ),
      ];
    }),
    <Button key="add" ref={addButton} variant="quiet" onClick={add} className="justify-self-start">
      <Plus aria-hidden="true" className="size-4.5" />
      {stopsText.add}
    </Button>,
    pickups.length > 0 && (
      <p key={PICKUP} className="pt-3 pb-1 font-medium">
        {text.pickup}
      </p>
    ),
    ...pickups.map((customer) => stopRow(customer)),
  ];

  return (
    <>
      <p role="status" className="sr-only">
        {lastMove}
      </p>
      <div className="grid gap-1.5">{rows}</div>
    </>
  );
}
