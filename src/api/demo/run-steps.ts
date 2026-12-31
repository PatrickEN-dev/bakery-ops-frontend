import type { ConfirmDispatch, ConfirmPicking, ConfirmProduction, ReopenLastStep } from "@/api/bakery-api";
import { ApiError } from "@/api/api-error";
import type { IsoDate } from "@/domain/calendar";
import { findById } from "@/domain/catalog";
import { closeNight } from "@/domain/closed-night";
import { ingredientCostCents, recipeCost } from "@/domain/costing";
import { hasWorkRecorded, LEFT_OVER_DESTINATIONS, USUAL_LEFT_OVER_DESTINATION } from "@/domain/night-floor";
import { compareWithRecipes, type ClosedRun } from "@/domain/night-path";
import { withoutSignature, withSignature, type NightStep } from "@/domain/night-steps";
import {
  catalogOfNight,
  dispatchBalance,
  gramsOf,
  MAX_PRODUCED_UNITS,
  MAX_UNITS,
  orderKey,
  runLosses,
  unitsOf,
  type ProductionRun,
} from "@/domain/production-run";
import { MAX_STOCK_GRAMS } from "@/domain/stock";
import { recordedLosses } from "./bread-losses";
import {
  appendMovements,
  balancesOf,
  correctionsOf,
  currentCatalog,
  currentRun,
  idsOf,
  requireCurrentRun,
  requireEachOnce,
  requireKnown,
  requirePersonName,
  requireWholeNumber,
  withEveryOrder,
  type ConfirmedStage,
  type DemoState,
  type NewMovement,
} from "./demo-state";
import { reportedHistory } from "./leftovers";

export function confirmPicking(state: DemoState, command: ConfirmPicking, occurredAt: string): DemoState {
  requireCurrentRun(state, command.productionDate);
  if (state.run.stage !== "open") throw new ApiError("stage-out-of-order");
  const { products, ingredients } = currentCatalog(state);
  requireEachOnce(
    command.picked.map(({ ingredientId }) => ingredientId),
    idsOf(ingredients),
  );
  const picked = balancesOf(state).map(({ ingredientId, grams: balanceGrams }) => {
    const grams = gramsOf(command.picked, ingredientId);
    requireWholeNumber(grams, MAX_STOCK_GRAMS);
    if (grams > balanceGrams) throw new ApiError("insufficient-stock");
    const { packGrams, packPriceCents } = findById(ingredients, ingredientId);
    return { ingredientId, grams, packGrams, packPriceCents };
  });
  const movements = picked.map(({ ingredientId, grams }): NewMovement => ({
    kind: "picking",
    ingredientId,
    grams: -grams,
    valueCents: -ingredientCostCents(findById(ingredients, ingredientId), grams),
    productionDate: command.productionDate,
  }));
  const recipes = products.map(({ id: productId, recipe }) => ({ productId, recipe }));
  const signed = signedState(state, "open", command.signedBy);
  return confirmStep(signed, { ...state.run, stage: "picked", picked, recipes }, movements, occurredAt);
}

export function confirmProduction(state: DemoState, command: ConfirmProduction, occurredAt: string): DemoState {
  requireCurrentRun(state, command.productionDate);
  if (state.run.stage !== "picked") throw new ApiError("stage-out-of-order");
  const catalog = catalogOfNight(state.run, currentCatalog(state));
  const { products, ingredients } = catalog;
  requireEachOnce(
    command.produced.map(({ productId }) => productId),
    idsOf(products),
  );
  const produced = products.map((product) => {
    const units = unitsOf(command.produced, product.id);
    requireWholeNumber(units, MAX_PRODUCED_UNITS);
    return { productId: product.id, units, unitCostCents: recipeCost(product, ingredients).unitCostCents };
  });
  const losses = recordedLosses(state.floor.losses, catalog);
  const baked = produced.map(({ productId, units, unitCostCents }): NewMovement => {
    const bakedUnits = units + unitsOf(losses, productId);
    return { kind: "production", productId, units: bakedUnits, valueCents: bakedUnits * unitCostCents };
  });
  const lost = losses.map(({ productId, units, unitCostCents }): NewMovement => ({
    kind: "loss",
    productId,
    units: -units,
    valueCents: -units * unitCostCents,
  }));
  const comparison = compareWithRecipes(state.run.picked, [...produced, ...losses], catalog);
  return confirmStep(
    signedState(state, "picked", command.signedBy),
    { ...state.run, stage: "produced", produced, losses, ...comparison },
    [...baked, ...lost],
    occurredAt,
  );
}

export function confirmDispatch(state: DemoState, command: ConfirmDispatch, occurredAt: string): DemoState {
  requireCurrentRun(state, command.productionDate);
  if (state.run.stage !== "produced") throw new ApiError("stage-out-of-order");
  const { produced } = state.run;
  const { dispatched, leftOverDestination = USUAL_LEFT_OVER_DESTINATION } = command;
  requireKnown([leftOverDestination], [...LEFT_OVER_DESTINATIONS]);
  requireEachOnce(dispatched.map(orderKey), currentRun(state).orders.map(orderKey));
  for (const { units } of dispatched) requireWholeNumber(units, MAX_UNITS);
  const dispatches = produced.map(({ productId, unitCostCents }): NewMovement => {
    if (dispatchBalance(produced, dispatched, productId) < 0) {
      throw new ApiError("dispatch-exceeds-production");
    }
    const units = -unitsOf(dispatched, productId);
    return { kind: "dispatch", productId, units, valueCents: units * unitCostCents };
  });
  const losses = runLosses(produced, dispatched).map(({ productId, units, lossCents }): NewMovement => ({
    kind: "loss",
    productId,
    units: -units,
    valueCents: -lossCents,
  }));
  const run = { ...state.run, stage: "dispatched" as const, dispatched, leftOverDestination };
  const { deliveries, losses: closedLosses } = closeNight({
    run,
    workDays: state.workDays,
    specialOrders: state.specialOrders,
    history: reportedHistory(state),
    catalog: currentCatalog(state),
  });
  return {
    ...confirmStep(signedState(state, "produced", command.signedBy), run, [...dispatches, ...losses], occurredAt),
    closedDeliveries: [...state.closedDeliveries, ...deliveries],
    closedLosses: [...state.closedLosses, ...closedLosses],
  };
}

export function reopenLastStep(state: DemoState, command: ReopenLastStep, occurredAt: string): DemoState {
  requireCurrentRun(state, command.productionDate);
  const { stage } = state.run;
  if (stage === "open") throw new ApiError("stage-out-of-order");
  if (stage === "picked" && hasWorkRecorded(state.floor)) throw new ApiError("night-started");
  const undoneIds = state.stepMovementIds[stage] ?? [];
  const { deliveryDates } = state.run;
  const isOfAnotherNight = ({ deliveryDate }: { deliveryDate: IsoDate }) => !deliveryDates.includes(deliveryDate);
  const run = withoutLastStep(state.run);
  return {
    ...state,
    closedDeliveries: state.closedDeliveries.filter(isOfAnotherNight),
    closedLosses: state.closedLosses.filter(isOfAnotherNight),
    floor: withoutSignature(state.floor, run.stage),
    run: withEveryOrder(run, currentCatalog(state)),
    movements: appendMovements(state, correctionsOf(state, undoneIds), occurredAt),
  };
}

function withoutLastStep(run: ProductionRun): Exclude<ProductionRun, ClosedRun> {
  const { productionDate, deliveryDates, orders } = run;
  const night = { productionDate, deliveryDates, orders };
  if (run.stage === "open" || run.stage === "picked") return { ...night, stage: "open" };
  const { picked, recipes, produced, losses, pickedCostCents, extraUse } = run;
  if (run.stage === "produced") return { ...night, stage: "picked", picked, recipes };
  return { ...night, stage: "produced", picked, recipes, produced, losses, pickedCostCents, extraUse };
}

function signedState(state: DemoState, step: NightStep, signedBy = ""): DemoState {
  requirePersonName(signedBy);
  return { ...state, floor: withSignature(state.floor, step, signedBy) };
}

function confirmStep(
  state: DemoState,
  run: ProductionRun & { stage: ConfirmedStage },
  newMovements: NewMovement[],
  occurredAt: string,
): DemoState {
  const movements = appendMovements(state, newMovements, occurredAt);
  const recordedIds = movements.slice(state.movements.length).map(({ id }) => id);
  return { ...state, run, movements, stepMovementIds: { ...state.stepMovementIds, [run.stage]: recordedIds } };
}
