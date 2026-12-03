// T-200: POST /v2/orders/{orderId}/cancel with a required Idempotency-Key per cancellation.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type ServerHandle, startServer } from '../../src/orders/server.js';

let server: ServerHandle;
beforeEach(async () => { server = await startServer(0); });
afterEach(async () => { await server.settled(); await server.close(); });

const cancel = (id: string, key?: string) =>
  fetch(`${server.url}/v2/orders/${id}/cancel`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(key ? { 'Idempotency-Key': key } : {}) },
    body: '{"reason":"CUSTOMER_REQUEST"}',
  });
const json = (res: Response) => res.json() as Promise<{ code?: string; retryable?: boolean }>;

describe('POST /v2/orders/{orderId}/cancel', () => {
  it('rejects a cancel with no Idempotency-Key', async () => {
    const res = await cancel('CC-20931');
    expect(res.status).toBe(422);
    expect((await json(res)).code).toBe('VALIDATION_FAILED');
    expect(server.counters().refunds).toBe(0);
  });

  it('tells a retry to wait while the first cancel is running', async () => {
    const first = cancel('CC-20931', 'cartco-cancel-20931'); // the first cancel of CC-20931 takes 3.4 s
    await new Promise((r) => setTimeout(r, 100));
    const retry = await cancel('CC-20931', 'cartco-cancel-20931');
    expect(retry.status).toBe(409);
    expect(retry.headers.get('retry-after')).toBe('1');
    expect(await json(retry)).toMatchObject({ code: 'REQUEST_IN_PROGRESS', retryable: true });
    expect((await first).status).toBe(200);
    expect(server.counters().refunds).toBe(1);
  });

  it('replays the original result for the same key', async () => {
    await cancel('CC-20931', 'cartco-cancel-20931');
    const again = await cancel('CC-20931', 'cartco-cancel-20931');
    expect(again.status).toBe(200);
    expect(again.headers.get('idempotent-replayed')).toBe('true');
    expect(server.counters().refunds).toBe(1);
  });
});
