import type { ConfirmDispatch, ConfirmPicking, ConfirmProduction, ReopenLastStep } from "@/api/bakery-api";
import { ApiError } from "@/api/api-error";
import { findById } from "@/domain/catalog";
import { ingredientCostCents, recipeCost } from "@/domain/costing";
import { compareWithRecipes } from "@/domain/night-path";
import {
  dispatchBalance,
  gramsOf,
  MAX_PRODUCED_UNITS,
  MAX_UNITS,
  orderKey,
  runLosses,
  unitsOf,
  type ProductionRun,
} from "@/domain/production-run";
import { MAX_STOCK_GRAMS, type StockMovement } from "@/domain/stock";
import {
  appendMovements,
  balancesOf,
  currentCatalog,
  idsOf,
  requireCurrentRun,
  requireEachOnce,
  requireWholeNumber,
  type ConfirmedStage,
  type DemoState,
  type NewMovement,
} from "./demo-state";

export function confirmPicking(state: DemoState, command: ConfirmPicking, occurredAt: string): DemoState {
  requireCurrentRun(state, command.productionDate);
  if (state.run.stage !== "open") throw new ApiError("stage-out-of-order");
  const { ingredients } = currentCatalog(state);
  requireEachOnce(
    command.picked.map(({ ingredientId }) => ingredientId),
    idsOf(ingredients),
  );
  const picked = balancesOf(state).map(({ ingredientId, grams: balanceGrams }) => {
    const grams = gramsOf(command.picked, ingredientId);
    requireWholeNumber(grams, MAX_STOCK_GRAMS);
    if (grams > balanceGrams) throw new ApiError("insufficient-stock");
    return { ingredientId, grams };
  });
  const movements = picked.map(({ ingredientId, grams }): NewMovement => ({
    kind: "picking",
    ingredientId,
    grams: -grams,
    valueCents: -ingredientCostCents(findById(ingredients, ingredientId), grams),
  }));
  return confirmStep(state, { ...state.run, stage: "picked", picked }, movements, occurredAt);
}

export function confirmProduction(state: DemoState, command: ConfirmProduction, occurredAt: string): DemoState {
  requireCurrentRun(state, command.productionDate);
  if (state.run.stage !== "picked") throw new ApiError("stage-out-of-order");
  const catalog = currentCatalog(state);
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
  const movements = produced.map(({ productId, units, unitCostCents }): NewMovement => ({
    kind: "production",
    productId,
    units,
    valueCents: units * unitCostCents,
  }));
  const comparison = compareWithRecipes(state.run.picked, produced, catalog);
  return confirmStep(state, { ...state.run, stage: "produced", produced, ...comparison }, movements, occurredAt);
}

export function confirmDispatch(state: DemoState, command: ConfirmDispatch, occurredAt: string): DemoState {
  requireCurrentRun(state, command.productionDate);
  if (state.run.stage !== "produced") throw new ApiError("stage-out-of-order");
  const { produced } = state.run;
  const { dispatched } = command;
  requireEachOnce(dispatched.map(orderKey), state.run.orders.map(orderKey));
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
  return confirmStep(state, { ...state.run, stage: "dispatched", dispatched }, [...dispatches, ...losses], occurredAt);
}

export function reopenLastStep(state: DemoState, command: ReopenLastStep, occurredAt: string): DemoState {
  requireCurrentRun(state, command.productionDate);
  const { stage } = state.run;
  if (stage === "open") throw new ApiError("stage-out-of-order");
  const undoneIds = state.stepMovementIds[stage] ?? [];
  const corrections = state.movements.filter(({ id }) => undoneIds.includes(id)).map(reversed);
  return {
    ...state,
    run: withoutLastStep(state.run),
    movements: appendMovements(state, corrections, occurredAt),
  };
}

function withoutLastStep(run: ProductionRun): ProductionRun {
  const { productionDate, orders } = run;
  if (run.stage === "dispatched") {
    const { picked, produced, pickedCostCents, extraUse } = run;
    return { productionDate, orders, stage: "produced", picked, produced, pickedCostCents, extraUse };
  }
  if (run.stage === "produced") return { productionDate, orders, stage: "picked", picked: run.picked };
  return { productionDate, orders, stage: "open" };
}

function reversed(movement: StockMovement): NewMovement {
  const valueCents = -movement.valueCents;
  return "ingredientId" in movement
    ? { kind: "correction", ingredientId: movement.ingredientId, grams: -movement.grams, valueCents }
    : { kind: "correction", productId: movement.productId, units: -movement.units, valueCents };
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
