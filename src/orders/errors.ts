// Error helpers. v1: every failure becomes the same generic 400. v2: one shape, { code, message, retryable },
// with its own status per code, so a partner can decide what to do without reading the message.
import type { ServerResponse } from 'node:http';

// The order logic knows what went wrong. v1 throws that knowledge away in sendError below.
export class OrderError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export function send(res: ServerResponse, status: number, body: unknown, headers: Record<string, string> = {}): void {
  if (res.writableEnded || res.destroyed) return; // the caller already gave up (timed out)
  res.writeHead(status, { 'Content-Type': 'application/json', ...headers });
  res.end(JSON.stringify(body));
}

// v2: every code the contract lists, with its status and whether the same request may be retried.
export const V2_ERRORS: Record<string, { status: number; retryable: boolean }> = {
  VALIDATION_FAILED: { status: 422, retryable: false },
  OUT_OF_STOCK: { status: 409, retryable: false },
  PAYMENT_DECLINED: { status: 402, retryable: false },
  ADDRESS_UNDELIVERABLE: { status: 422, retryable: false },
  UNSUPPORTED_VERSION: { status: 400, retryable: false },
  REQUEST_IN_PROGRESS: { status: 409, retryable: true },
  IDEMPOTENCY_KEY_REUSED: { status: 422, retryable: false },
};
export const RETRY_AFTER_SECONDS = 1;

export function sendV2Error(res: ServerResponse, err: unknown): void {
  const known = err instanceof OrderError ? V2_ERRORS[err.code] : undefined;
  if (!(err instanceof OrderError) || !known) {
    send(res, 500, { code: 'INTERNAL_ERROR', message: 'Something went wrong on our side', retryable: true });
    return;
  }
  const headers: Record<string, string> = err.code === 'REQUEST_IN_PROGRESS' ? { 'Retry-After': String(RETRY_AFTER_SECONDS) } : {};
  send(res, known.status, { code: err.code, message: err.message, retryable: known.retryable }, headers);
}

export function sendError(res: ServerResponse, err: unknown, headers: Record<string, string> = {}): void {
  const message = err instanceof Error ? err.message : 'Something went wrong';
  send(res, 400, { error: 'Bad request', message }, headers);
}
