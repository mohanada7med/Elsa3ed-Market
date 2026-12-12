import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isPrivilegedForSeller,
  isSellerPubliclyVisible,
  sanitizeSellerForRequester
} from './routes/commonRoutes.ts';
import type { AuthenticatedUser } from './middleware/auth.ts';

const sampleSeller = {
  id: 'seller-100',
  userId: 'user-100',
  name: 'ورشة النيل للفخار',
  brandName: 'ورشة النيل',
  governorate: 'قنا',
  phone: '01000000001',
  email: 'private-seller@example.com',
  payoutMethod: 'vodafone_cash',
  payoutAccount: '01099998888',
  approvedBy: 'admin-1',
  rejectionReason: 'ملاحظة داخلية',
  suspensionReason: 'سبب داخلي',
  status: 'approved' as const,
  productsCount: 5
};

test('sanitizeSellerForRequester strips private payout and admin fields for unauthenticated visitors', () => {
  const result = sanitizeSellerForRequester(sampleSeller, undefined);
  assert.equal(result.id, 'seller-100');
  assert.equal(result.name, 'ورشة النيل للفخار');
  assert.equal(result.phone, '01000000001');
  assert.equal(result.productsCount, 5);
  assert.equal('payoutMethod' in result, false);
  assert.equal('payoutAccount' in result, false);
  assert.equal('email' in result, false);
  assert.equal('approvedBy' in result, false);
  assert.equal('rejectionReason' in result, false);
  assert.equal('suspensionReason' in result, false);
});

test('sanitizeSellerForRequester strips private fields for non-owner buyers and other sellers', () => {
  const otherBuyer: AuthenticatedUser = {
    id: 'user-200',
    name: 'مشتري',
    email: 'buyer@example.com',
    role: 'buyer'
  };
  const otherSeller: AuthenticatedUser = {
    id: 'user-300',
    sellerId: 'seller-300',
    name: 'بائع آخر',
    email: 'other@example.com',
    role: 'seller'
  };

  for (const user of [otherBuyer, otherSeller]) {
    const result = sanitizeSellerForRequester(sampleSeller, user);
    assert.equal('payoutAccount' in result, false);
    assert.equal('payoutMethod' in result, false);
    assert.equal('email' in result, false);
    assert.equal('approvedBy' in result, false);
  }
});

test('sanitizeSellerForRequester preserves private fields for owning seller and admin', () => {
  const owner: AuthenticatedUser = {
    id: 'user-100',
    sellerId: 'seller-100',
    name: 'صاحب الورشة',
    email: 'private-seller@example.com',
    role: 'seller'
  };
  const admin: AuthenticatedUser = {
    id: 'admin-1',
    name: 'إدارة وه',
    email: 'admin@example.com',
    role: 'admin'
  };

  for (const user of [owner, admin]) {
    assert.equal(isPrivilegedForSeller(sampleSeller, user), true);
    const result = sanitizeSellerForRequester(sampleSeller, user);
    assert.equal(result.payoutAccount, '01099998888');
    assert.equal(result.payoutMethod, 'vodafone_cash');
    assert.equal(result.email, 'private-seller@example.com');
  }
});

test('isSellerPubliclyVisible hides pending, rejected, and suspended sellers from public visitors', () => {
  const pendingSeller = { ...sampleSeller, status: 'pending' };
  const rejectedSeller = { ...sampleSeller, status: 'rejected' };
  const suspendedSeller = { ...sampleSeller, status: 'suspended' };
  const legacySeller = { ...sampleSeller, status: undefined };

  assert.equal(isSellerPubliclyVisible(sampleSeller, undefined), true);
  assert.equal(isSellerPubliclyVisible(legacySeller, undefined), true);
  assert.equal(isSellerPubliclyVisible(pendingSeller, undefined), false);
  assert.equal(isSellerPubliclyVisible(rejectedSeller, undefined), false);
  assert.equal(isSellerPubliclyVisible(suspendedSeller, undefined), false);

  const owner: AuthenticatedUser = {
    id: 'user-100',
    sellerId: 'seller-100',
    name: 'صاحب الورشة',
    email: 'private-seller@example.com',
    role: 'seller'
  };
  assert.equal(isSellerPubliclyVisible(pendingSeller, owner), true);
  assert.equal(isSellerPubliclyVisible(rejectedSeller, owner), true);
  assert.equal(isSellerPubliclyVisible(suspendedSeller, owner), false);
});
