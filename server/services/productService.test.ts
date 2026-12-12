import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import type { Product } from '../../src/types.ts';
import { memoryDb } from '../db/mongodb.ts';
import { clearProductOfWeek, getPublicProductsPage } from './productService.ts';

const databaseEnvironmentKeys = [
  'MONGODB_URI',
  'MONGODB_CONNECTION_URL',
  'MONGO_URI',
  'DATABASE_URL'
] as const;

const originalProducts = memoryDb.products;
const originalAuditLogs = memoryDb.auditLogs;
const originalEnvironment = new Map(
  databaseEnvironmentKeys.map((key) => [key, process.env[key]])
);

function createProduct(id: string, handmade = true): Product {
  return {
    id,
    title: `منتج ${id}`,
    categoryId: 'pottery',
    categoryName: 'فخار',
    sellerId: 'seller-test',
    sellerName: 'ورشة تجريبية',
    sellerGovernorate: 'قنا',
    price: 100,
    rating: 5,
    reviewCount: 0,
    inStock: true,
    stockCount: 5,
    images: [],
    description: 'منتج اختباري',
    specifications: {
      material: 'فخار',
      originGovernorate: 'قنا',
      craftsmanship: 'يدوي'
    },
    tags: [],
    isHandmade: handmade,
    isHeritage: true,
    createdAt: new Date().toISOString(),
    approvalStatus: 'approved'
  };
}

afterEach(() => {
  memoryDb.products = originalProducts;
  memoryDb.auditLogs = originalAuditLogs;
  originalEnvironment.forEach((value, key) => {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  });
});

test('clearing product of the week removes the selected product', async () => {
  databaseEnvironmentKeys.forEach((key) => delete process.env[key]);
  memoryDb.products = [
    { ...createProduct('weekly'), isProductOfWeek: true },
    createProduct('regular')
  ];

  await clearProductOfWeek({
    id: 'admin-test',
    name: 'Admin test',
    email: 'admin@example.com',
    role: 'admin'
  });

  assert.equal(memoryDb.products.some((product) => product.isProductOfWeek), false);
  assert.equal(memoryDb.auditLogs[0].action, 'clear_product_of_week');
});

test('public product pagination returns the requested slice and total count', async () => {
  databaseEnvironmentKeys.forEach((key) => delete process.env[key]);
  memoryDb.products = [
    createProduct('page-1'),
    createProduct('page-2'),
    createProduct('page-3'),
    createProduct('page-4'),
    { ...createProduct('pending'), approvalStatus: 'pending' }
  ];

  const result = await getPublicProductsPage({ page: 2, limit: 2 });

  assert.deepEqual(result.products.map((product) => product.id), ['page-3', 'page-4']);
  assert.equal(result.total, 4);
  assert.equal(result.page, 2);
  assert.equal(result.totalPages, 2);
});

test('public product pagination applies filters before slicing and handles empty pages', async () => {
  databaseEnvironmentKeys.forEach((key) => delete process.env[key]);
  memoryDb.products = [
    createProduct('handmade-1'),
    createProduct('factory-made', false),
    createProduct('handmade-2')
  ];

  const filtered = await getPublicProductsPage({ handmadeOnly: true, limit: 1 });
  const emptyPage = await getPublicProductsPage({ handmadeOnly: true, page: 3, limit: 1 });

  assert.equal(filtered.total, 2);
  assert.equal(filtered.products[0].id, 'handmade-1');
  assert.equal(emptyPage.products.length, 0);
  assert.equal(emptyPage.total, 2);
  assert.equal(emptyPage.totalPages, 2);
});
