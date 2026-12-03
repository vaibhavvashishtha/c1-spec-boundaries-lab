// T-202: POST /v2/orders with a required Idempotency-Key per purchase, and v1's deprecation headers.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type ServerHandle, startServer, V1_SUNSET } from '../../src/orders/server.js';

const purchase = {
  partnerOrderRef: 'SN-2001',
  items: [{ sku: 'SKU-MUG', quantity: 2 }],
  deliveryAddress: { line1: '14 Lake View Road', city: 'Pune', pincode: '411001' },
  paymentToken: 'tok_sn_2001',
};

let server: ServerHandle;
beforeEach(async () => { server = await startServer(0); });
afterEach(async () => { await server.settled(); await server.close(); });

const post = (path: string, body: unknown, key?: string) =>
  fetch(server.url + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(key ? { 'Idempotency-Key': key } : {}) },
    body: JSON.stringify(body),
  });
const json = (res: Response) => res.json() as Promise<{ data?: { id: string }; code?: string }>;

describe('POST /v2/orders idempotency', () => {
  it('replays the original order for the same key and body', async () => {
    const first = await json(await post('/v2/orders', purchase, 'sn-purchase-2001'));
    const again = await post('/v2/orders', purchase, 'sn-purchase-2001');
    expect(again.status).toBe(201);
    expect(again.headers.get('idempotent-replayed')).toBe('true');
    expect((await json(again)).data?.id).toBe(first.data?.id);
    expect(server.counters()).toMatchObject({ orders: 1, shipments: 1, captures: 1 });
  });

  it('tells a retry to wait while the first request is running', async () => {
    const slow = { ...purchase, partnerOrderRef: 'QB-88412' }; // the first request for QB-88412 takes 3.4 s
    const first = post('/v2/orders', slow, 'qb-purchase-88412');
    await new Promise((r) => setTimeout(r, 100));
    const retry = await post('/v2/orders', slow, 'qb-purchase-88412');
    expect(retry.status).toBe(409);
    expect(retry.headers.get('retry-after')).toBe('1');
    expect((await json(retry)).code).toBe('REQUEST_IN_PROGRESS');
    expect((await first).status).toBe(201);
    expect(server.counters().orders).toBe(1);
  });

  it('rejects the same key with a different body', async () => {
    await post('/v2/orders', purchase, 'sn-purchase-2001');
    const changed = await post('/v2/orders', { ...purchase, items: [{ sku: 'SKU-MUG', quantity: 5 }] }, 'sn-purchase-2001');
    expect(changed.status).toBe(422);
    expect((await json(changed)).code).toBe('IDEMPOTENCY_KEY_REUSED');
    expect(server.counters().orders).toBe(1);
  });

  it('rejects a v2 request with no Idempotency-Key', async () => {
    const res = await post('/v2/orders', purchase);
    expect(res.status).toBe(422);
    expect((await json(res)).code).toBe('VALIDATION_FAILED');
    expect(server.counters().orders).toBe(0);
  });
});

describe('v1 POST /orders', () => {
  it('marks v1 as deprecated', async () => {
    const res = await post('/orders', purchase);
    expect(res.status).toBe(201);
    expect(res.headers.get('deprecation')).toBe('true');
    expect(res.headers.get('sunset')).toBe(V1_SUNSET);
    expect(res.headers.get('link')).toContain('</v2/orders>');
  });
});
