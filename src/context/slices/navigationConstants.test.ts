import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getInitialNavigationState } from './navigationConstants.ts';

test('resolves direct product routes without browser storage', () => {
  const navigation = getInitialNavigationState('/products/prod-123');

  assert.equal(navigation.page, 'product-details');
  assert.equal(navigation.productId, 'prod-123');
});

test('preserves search query parameters for server-rendered routes', () => {
  const navigation = getInitialNavigationState('/global-search?q=%D9%81%D8%AE%D8%A7%D8%B1');

  assert.equal(navigation.page, 'global-search');
  assert.equal(navigation.searchQuery, 'فخار');
});
