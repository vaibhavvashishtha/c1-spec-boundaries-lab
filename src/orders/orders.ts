// Order logic for Kartly's order API: an in-memory store, plus counters the replay scripts read.
import { OrderError } from './errors.js';

export interface OrderItem {
  sku: string;
  quantity: number;
}
export interface OrderRequest {
  partnerOrderRef: string;
  items: OrderItem[];
  deliveryAddress: { line1: string; city: string; pincode: string };
  paymentToken: string;
}
export interface Order {
  id: string;
  partnerOrderRef: string;
  status: 'CONFIRMED' | 'CANCELLED';
  items: OrderItem[];
  totalPaise: number;
}
export interface Counters {
  orders: number;
  shipments: number;
  captures: number;
  refunds: number;
}

// Fixtures. The first request for these takes 3.4 s (a slow payment gateway), like the real incidents.
export const SLOW_FIRST_CREATE = 'QB-88412';
export const SLOW_FIRST_CANCEL = 'CC-20931';
export const SLOW_MS = 3400;

export const PRICES_PAISE: Record<string, number> = { 'SKU-TEA': 24_900, 'SKU-MUG': 39_900, 'SKU-KETTLE': 1_89_900, 'SKU-SOLD-OUT': 99_900 };
const SOLD_OUT = new Set(['SKU-SOLD-OUT']);
const DECLINED_TOKEN = 'tok_declined';
const UNDELIVERABLE_PINCODE = '000000';

export type Log = (event: string) => void;

export class OrderService {
  readonly orders = new Map<string, Order>();
  readonly counters: Counters = { orders: 0, shipments: 0, captures: 0, refunds: 0 };
  private seq = 1000;
  private slowDone = new Set<string>();

  constructor(private readonly log: Log = () => {}) {
    // CartCo's order from the cancel incident already exists.
    this.orders.set(SLOW_FIRST_CANCEL, {
      id: SLOW_FIRST_CANCEL, partnerOrderRef: 'CARTCO-5531', status: 'CONFIRMED', items: [{ sku: 'SKU-KETTLE', quantity: 1 }], totalPaise: 1_89_900,
    });
  }

  async create(input: unknown): Promise<Order> {
    const req = validate(input);
    if (req.items.some((i) => SOLD_OUT.has(i.sku))) throw new OrderError('OUT_OF_STOCK', 'An item is out of stock');
    if (req.deliveryAddress.pincode === UNDELIVERABLE_PINCODE) throw new OrderError('ADDRESS_UNDELIVERABLE', 'We do not deliver to this pincode');
    if (req.paymentToken === DECLINED_TOKEN) throw new OrderError('PAYMENT_DECLINED', 'The payment was declined');
    await this.slowOnce(`create:${req.partnerOrderRef}`, req.partnerOrderRef === SLOW_FIRST_CREATE);

    const order: Order = {
      id: `KRT-${++this.seq}`, partnerOrderRef: req.partnerOrderRef, status: 'CONFIRMED', items: req.items,
      totalPaise: req.items.reduce((sum, i) => sum + (PRICES_PAISE[i.sku] ?? 0) * i.quantity, 0),
    };
    this.orders.set(order.id, order);
    this.counters.orders++;
    this.counters.shipments++;
    this.counters.captures++;
    this.log(`order ${order.id} created for ${order.partnerOrderRef} · shipment requested · payment captured`);
    return order;
  }

  async cancel(id: string): Promise<Order> {
    const order = this.orders.get(id);
    if (!order) throw new OrderError('ORDER_NOT_FOUND', `No order ${id}`);
    if (order.status === 'CANCELLED') throw new OrderError('ALREADY_CANCELLED', `Order ${id} is already cancelled`);
    await this.slowOnce(`cancel:${id}`, id === SLOW_FIRST_CANCEL);

    order.status = 'CANCELLED';
    this.counters.refunds++;
    this.log(`order ${id} cancelled · refund sent`);
    return order;
  }

  // v2 cancel: the Idempotency-Key identifies the cancellation, not the attempt. Kept 24 hours. While the first
  // attempt is still running, `order` is empty and a retry is told to wait.
  private cancelKeys = new Map<string, { orderId: string; at: number; order?: Order }>();
  async cancelOnce(key: string, id: string): Promise<{ order: Order; replayed: boolean }> {
    const seen = this.cancelKeys.get(key);
    if (seen && Date.now() - seen.at < 24 * 60 * 60 * 1000) {
      if (seen.orderId !== id) throw new OrderError('IDEMPOTENCY_KEY_REUSED', 'This Idempotency-Key was already used to cancel a different order');
      if (!seen.order) throw new OrderError('REQUEST_IN_PROGRESS', 'An earlier cancel with this Idempotency-Key is still being worked on');
      this.log(`replayed cancel of ${id} for Idempotency-Key ${key}: no new refund`);
      return { order: seen.order, replayed: true };
    }
    const entry: { orderId: string; at: number; order?: Order } = { orderId: id, at: Date.now() };
    this.cancelKeys.set(key, entry);
    try {
      entry.order = await this.cancel(id);
      return { order: entry.order, replayed: false };
    } catch (err) {
      this.cancelKeys.delete(key); // nothing was refunded, so the cancel can be tried again
      throw err;
    }
  }

  private async slowOnce(key: string, slow: boolean): Promise<void> {
    if (!slow || this.slowDone.has(key)) return;
    this.slowDone.add(key);
    await new Promise((r) => setTimeout(r, SLOW_MS));
  }
}

function validate(input: unknown): OrderRequest {
  const bad = (why: string): never => { throw new OrderError('VALIDATION_FAILED', why); };
  const body = (typeof input === 'object' && input !== null ? input : bad('The body must be a JSON object')) as Record<string, unknown>;
  if (typeof body.partnerOrderRef !== 'string' || !body.partnerOrderRef) bad('partnerOrderRef is required');
  if (!Array.isArray(body.items) || body.items.length === 0) bad('items must list at least one item');
  for (const item of body.items as Record<string, unknown>[]) {
    if (typeof item?.sku !== 'string' || !(item.sku in PRICES_PAISE)) bad(`Unknown sku ${String(item?.sku)}`);
    if (!Number.isInteger(item.quantity) || (item.quantity as number) < 1) bad('quantity must be a whole number, 1 or more');
  }
  const address = body.deliveryAddress as Record<string, unknown> | undefined;
  if (typeof address?.pincode !== 'string' || !/^\d{6}$/.test(address.pincode)) bad('deliveryAddress.pincode must be 6 digits');
  if (typeof body.paymentToken !== 'string' || !body.paymentToken) bad('paymentToken is required');
  return body as unknown as OrderRequest;
}
