import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import type { OrderDocument, PaymentMethod, PaymentStatus } from '../models/types.ts';
import type { AuthenticatedUser } from '../middleware/auth.ts';
import { memoryDb } from '../db/mongodb.ts';
import {
  adminVerifyOrderPayment,
  getSellerOrders,
  updateAdminOrderStatus,
  updateSellerOrderStatus
} from './orderService.ts';

const databaseEnvironmentKeys = [
  'MONGODB_URI',
  'MONGODB_CONNECTION_URL',
  'MONGO_URI',
  'DATABASE_URL'
] as const;
const originalEnvironment = new Map<string, string | undefined>();
let originalOrders: OrderDocument[];

const seller: AuthenticatedUser = {
  id: 'seller-payment-gate-test',
  sellerId: 'seller-payment-gate-test',
  name: 'Test Seller',
  email: 'seller@example.test',
  role: 'seller'
};
const admin: AuthenticatedUser = {
  id: 'admin-payment-gate-test',
  name: 'Test Admin',
  email: 'admin@example.test',
  role: 'admin'
};

function makeOrder(
  id: string,
  paymentMethod: PaymentMethod,
  paymentStatus: PaymentStatus
): OrderDocument {
  return {
    id,
    orderNumber: id,
    buyerId: 'buyer-payment-gate-test',
    buyerName: 'Test Buyer',
    buyerPhone: '01000000000',
    shippingAddress: {
      fullName: 'Test Buyer',
      phone: '01000000000',
      governorate: 'قنا',
      city: 'قنا',
      streetAddress: 'Test Street'
    },
    items: [{
      productId: 'product-payment-gate-test',
      productTitle: 'Test Product',
      productImage: '',
      sellerId: seller.id,
      sellerName: seller.name,
      sellerGovernorate: 'قنا',
      quantity: 1,
      unitPrice: 100,
      subtotal: 100
    }],
    status: 'pending',
    paymentMethod,
    paymentStatus,
    subtotal: 100,
    discountAmount: 0,
    total: 100,
    createdAt: new Date(0).toISOString(),
    updatedAt: new Date(0).toISOString(),
    timeline: [{ status: 'pending', title: 'Order received', description: '', time: 'now', done: true }],
    sellerIds: [seller.id]
  };
}

beforeEach(() => {
  for (const key of databaseEnvironmentKeys) {
    originalEnvironment.set(key, process.env[key]);
    delete process.env[key];
  }
  originalOrders = memoryDb.orders;
  memoryDb.orders = [];
});

afterEach(() => {
  memoryDb.orders = originalOrders;
  for (const key of databaseEnvironmentKeys) {
    const value = originalEnvironment.get(key);
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

test('seller order lists exclude unpaid gateway orders, including legacy gateway methods', async () => {
  memoryDb.orders = [
    makeOrder('unpaid-paymob', 'paymob_card', 'pending'),
    makeOrder('unpaid-legacy-gateway', 'online_gateway', 'pending'),
    makeOrder('paid-paymob', 'paymob_wallet', 'paid'),
    makeOrder('cash-on-delivery', 'cod', 'cash_on_delivery')
  ];

  const orders = await getSellerOrders(seller.id);

  assert.deepEqual(
    orders.map((order) => order.id).sort(),
    ['cash-on-delivery', 'paid-paymob']
  );
});

test('seller cannot advance an unpaid gateway order', async () => {
  const order = makeOrder('unpaid-seller-update', 'paymob_card', 'pending');
  memoryDb.orders = [order];

  await assert.rejects(
    updateSellerOrderStatus(seller, order.id, 'processing'),
    /قبل تأكيد استلام الدفع من بوابة الدفع/
  );
  assert.equal(order.status, 'pending');
});

test('admin cannot confirm or manually mark an unpaid gateway order as paid', async () => {
  const order = makeOrder('unpaid-admin-update', 'paymob_card', 'pending');
  memoryDb.orders = [order];

  await assert.rejects(
    updateAdminOrderStatus(admin, order.id, 'confirmed'),
    /قبل تأكيد الدفع من بوابة الدفع/
  );
  await assert.rejects(
    updateAdminOrderStatus(admin, order.id, undefined, 'paid'),
    /قبل تأكيد الدفع من بوابة الدفع/
  );
  await assert.rejects(
    adminVerifyOrderPayment(admin, order.id),
    /تأكيد دفع هذا الطلب تلقائياً من بوابة الدفع/
  );
  assert.equal(order.paymentStatus, 'pending');
  assert.equal(order.status, 'pending');
});
