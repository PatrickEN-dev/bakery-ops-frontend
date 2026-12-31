import type { SaveBreadLoss } from "@/api/bakery-api";
import { ApiError } from "@/api/api-error";
import { findById } from "@/domain/catalog";
import { recipeCost } from "@/domain/costing";
import { destinationsFor, LOSS_CAUSES, lostUnitsOf, lostUnitsOfCart, type BreadLoss } from "@/domain/night-floor";
import { catalogOfNight, MAX_UNITS, unitsOf, type ProductionRun, type RecordedLoss } from "@/domain/production-run";
import {
  appendMovements,
  currentCatalog,
  currentRun,
  requireCurrentRun,
  requireKnown,
  requireWholeNumber,
  type DemoState,
  type NewMovement,
} from "./demo-state";
import { requireCart } from "./floor";

export function saveBreadLoss(state: DemoState, command: SaveBreadLoss, at: string): DemoState {
  const { productionDate, before, after } = command;
  requireCurrentRun(state, productionDate);
  const { run } = state;
  if (run.stage === "open") throw new ApiError("stage-out-of-order");
  if (run.stage === "dispatched") throw new ApiError("run-locked");
  const id = before?.id ?? after?.id;
  const stored = state.floor.losses.find((loss) => loss.id === id) ?? null;
  if (JSON.stringify(stored) !== JSON.stringify(before)) throw new ApiError("stale-values");
  const others = state.floor.losses.filter((loss) => loss.id !== id);
  if (after) requireLossOfTheNight(state, after, others);
  const saved = { ...state, floor: { ...state.floor, losses: after ? [...others, after] : others } };
  return run.stage === "produced" ? withoutCountedBread(saved, run, command, at) : saved;
}

export function recordedLosses(
  losses: readonly BreadLoss[],
  { products, ingredients }: ReturnType<typeof currentCatalog>,
): RecordedLoss[] {
  return losses.map(({ productId, units, cause, destination }) => {
    const { unitCostCents } = recipeCost(findById(products, productId), ingredients);
    return { productId, units, unitCostCents, cause, destination };
  });
}

function withoutCountedBread(
  state: DemoState,
  run: Extract<ProductionRun, { stage: "produced" }>,
  { before, after }: SaveBreadLoss,
  at: string,
): DemoState {
  const taken = (productId: string) =>
    unitsOf(after ? [after] : [], productId) - unitsOf(before ? [before] : [], productId);
  const produced = run.produced.map((line) => ({ ...line, units: line.units - taken(line.productId) }));
  if (produced.some(({ units }) => units < 0)) throw new ApiError("invalid-number");
  const newMovements = run.produced.map(({ productId, unitCostCents }): NewMovement => {
    const units = -taken(productId);
    return { kind: "loss", productId, units, valueCents: units * unitCostCents };
  });
  const movements = appendMovements(state, newMovements, at);
  const recordedIds = movements.slice(state.movements.length).map(({ id }) => id);
  const losses = recordedLosses(state.floor.losses, catalogOfNight(run, currentCatalog(state)));
  return {
    ...state,
    run: { ...run, produced, losses },
    movements,
    stepMovementIds: {
      ...state.stepMovementIds,
      produced: [...(state.stepMovementIds.produced ?? []), ...recordedIds],
    },
  };
}

function requireLossOfTheNight(state: DemoState, loss: BreadLoss, others: readonly BreadLoss[]): void {
  requireWholeNumber(loss.units, MAX_UNITS);
  if (loss.units === 0) throw new ApiError("incomplete-item");
  requireKnown([loss.cause], [...LOSS_CAUSES]);
  if (!destinationsFor(loss.cause).includes(loss.destination)) throw new ApiError("wrong-destination");
  const { run } = state;
  const made =
    run.stage === "produced"
      ? unitsOf([...run.produced, ...(run.losses ?? [])], loss.productId)
      : unitsOf(currentRun(state).orders, loss.productId);
  if (loss.units + lostUnitsOf(others, loss.productId) > made) throw new ApiError("invalid-number");
  if (loss.cartNumber === null) return;
  const { productId, units } = requireCart(state, loss.cartNumber);
  if (productId !== loss.productId) throw new ApiError("unknown-item");
  if (loss.units + lostUnitsOfCart(others, loss.cartNumber) > units) throw new ApiError("invalid-number");
}
