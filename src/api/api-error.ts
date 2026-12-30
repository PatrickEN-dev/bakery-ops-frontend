export type ApiErrorCode =
  | "invalid-number"
  | "run-locked"
  | "stage-out-of-order"
  | "stale-run"
  | "insufficient-stock"
  | "dispatch-exceeds-production"
  | "purchase-not-found"
  | "storage-unavailable";

export class ApiError extends Error {
  readonly code: ApiErrorCode;

  constructor(code: ApiErrorCode) {
    super(code);
    this.name = "ApiError";
    this.code = code;
  }
}
