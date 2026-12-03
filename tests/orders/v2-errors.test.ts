// T-203: each v2 failure has its own status and code, in one shape: { code, message, retryable }.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type ServerHandle, startServer } from '../../src/orders/server.js';

const purchase = {
  partnerOrderRef: 'BZ-3001',
  items: [{ sku: 'SKU-TEA', quantity: 1 }],
  deliveryAddress: { line1: '14 Lake View Road', city: 'Pune', pincode: '411001' },
  paymentToken: 'tok_bz_3001',
};

let server: ServerHandle;
beforeEach(async () => { server = await startServer(0); });
afterEach(async () => { await server.settled(); await server.close(); });

let n = 0;
const post = (body: unknown, path = '/v2/orders', key = `bz-purchase-${++n}`) =>
  fetch(server.url + path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key }, body: JSON.stringify(body) });
const json = (res: Response) => res.json() as Promise<{ code?: string; message?: string; retryable?: boolean; error?: string }>;

describe('v2 errors', () => {
  it('gives each failure its own status and code', async () => {
    const cases: [unknown, string, number, string][] = [
      [{ ...purchase, items: [{ sku: 'SKU-TEA', quantity: 0 }] }, '/v2/orders', 422, 'VALIDATION_FAILED'],
      [{ ...purchase, items: [{ sku: 'SKU-SOLD-OUT', quantity: 1 }] }, '/v2/orders', 409, 'OUT_OF_STOCK'],
      [{ ...purchase, paymentToken: 'tok_declined' }, '/v2/orders', 402, 'PAYMENT_DECLINED'],
      [{ ...purchase, deliveryAddress: { line1: 'Plot 9', city: 'Nowhere', pincode: '000000' } }, '/v2/orders', 422, 'ADDRESS_UNDELIVERABLE'],
      [purchase, '/v3/orders', 400, 'UNSUPPORTED_VERSION'],
    ];
    for (const [body, path, status, code] of cases) {
      const res = await post(body, path);
      expect([res.status, (await json(res)).code]).toEqual([status, code]);
    }
    expect(server.counters()).toMatchObject({ orders: 0, captures: 0 });
  });

  it('uses one error shape with retryable', async () => {
    await post(purchase, '/v2/orders', 'bz-purchase-shape');
    const reused = await json(await post({ ...purchase, paymentToken: 'tok_other' }, '/v2/orders', 'bz-purchase-shape'));
    const declined = await json(await post({ ...purchase, paymentToken: 'tok_declined' }));
    for (const body of [reused, declined]) {
      expect(Object.keys(body).sort()).toEqual(['code', 'message', 'retryable']);
      expect(body.retryable).toBe(false);
    }
    expect(reused.code).toBe('IDEMPOTENCY_KEY_REUSED');
  });

  it('only REQUEST_IN_PROGRESS is retryable', async () => {
    const slow = { ...purchase, partnerOrderRef: 'QB-88412' };
    const first = post(slow, '/v2/orders', 'qb-purchase-88412');
    await new Promise((r) => setTimeout(r, 100));
    const busy = await json(await post(slow, '/v2/orders', 'qb-purchase-88412'));
    expect(busy).toMatchObject({ code: 'REQUEST_IN_PROGRESS', retryable: true });
    await first;
  });

  it('leaves v1 errors as they were', async () => {
    const res = await post({ ...purchase, paymentToken: 'tok_declined' }, '/orders');
    expect(res.status).toBe(400);
    expect((await json(res)).error).toBe('Bad request');
  });
});
