export type ApiErrorCode =
  | "invalid-number"
  | "nothing-bought"
  | "nothing-arrived"
  | "already-expired"
  | "unknown-item"
  | "run-locked"
  | "stage-out-of-order"
  | "night-started"
  | "stale-run"
  | "stale-values"
  | "insufficient-stock"
  | "dispatch-exceeds-production"
  | "leftover-exceeds-delivery"
  | "purchase-not-found"
  | "receipt-used"
  | "pack-on-the-way"
  | "name-taken"
  | "item-in-use"
  | "incomplete-item"
  | "wrong-destination"
  | "name-too-long"
  | "storage-unavailable";

export class ApiError extends Error {
  readonly code: ApiErrorCode;

  constructor(code: ApiErrorCode) {
    super(code);
    this.name = "ApiError";
    this.code = code;
  }
}

export function errorCodeOf(error: unknown): ApiErrorCode | "unexpected" {
  return error instanceof ApiError ? error.code : "unexpected";
}
