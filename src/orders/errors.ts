// v1 error helper: every failure becomes the same generic 400, so partners can't tell the failures apart.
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

export function sendError(res: ServerResponse, err: unknown, headers: Record<string, string> = {}): void {
  const message = err instanceof Error ? err.message : 'Something went wrong';
  send(res, 400, { error: 'Bad request', message }, headers);
}
