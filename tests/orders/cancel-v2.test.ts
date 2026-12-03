// T-200: POST /v2/orders/{orderId}/cancel, as the draft contract describes it.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type ServerHandle, startServer } from '../../src/orders/server.js';

let server: ServerHandle;
beforeEach(async () => { server = await startServer(0); });
afterEach(async () => { await server.settled(); await server.close(); });

const cancel = (id: string, headers: Record<string, string> = {}) =>
  fetch(`${server.url}/v2/orders/${id}/cancel`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: '{"reason":"CUSTOMER_REQUEST"}' });

describe('POST /v2/orders/{orderId}/cancel (draft)', () => {
  it('cancels an order and sends one refund', async () => {
    const res = await cancel('CC-20931', { 'X-Request-Id': 'req-1' });
    expect(res.status).toBe(200);
    expect(server.counters().refunds).toBe(1);
  });

  it('does not process the same X-Request-Id twice', async () => {
    await cancel('CC-20931', { 'X-Request-Id': 'req-1' });
    const again = await cancel('CC-20931', { 'X-Request-Id': 'req-1' });
    expect(again.status).toBe(200);
    expect(server.counters().refunds).toBe(1);
  });
});
