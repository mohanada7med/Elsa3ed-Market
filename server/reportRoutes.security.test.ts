import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveSubmitter, sanitizeReportForUser } from './routes/reportRoutes.ts';
import type { AuthenticatedRequest } from './middleware/auth.ts';

test('resolveSubmitter ignores spoofed x-user-id and body userId/role when unauthenticated', () => {
  const spoofedReq = {
    user: undefined,
    headers: {
      'x-user-id': 'victim-user-123',
      'x-user-role': 'admin'
    },
    body: {
      userId: 'victim-user-456',
      userRole: 'admin',
      userName: 'زائر'
    }
  } as unknown as AuthenticatedRequest;

  const submitter = resolveSubmitter(spoofedReq);
  assert.equal(submitter.id, 'guest');
  assert.equal(submitter.role, 'guest');
});

test('resolveSubmitter uses verified req.user identity when authenticated', () => {
  const authReq = {
    user: {
      id: 'buyer-99',
      name: 'أحمد',
      role: 'buyer',
      email: 'ahmed@example.com',
      phone: '01011112222',
      governorate: 'قنا'
    },
    headers: { 'x-user-id': 'other-user' },
    body: { userId: 'other-user', userRole: 'admin' }
  } as unknown as AuthenticatedRequest;

  const submitter = resolveSubmitter(authReq);
  assert.equal(submitter.id, 'buyer-99');
  assert.equal(submitter.role, 'buyer');
});

test('sanitizeReportForUser strips admin-only internalNotes from user ticket responses', () => {
  const sanitized = sanitizeReportForUser({
    id: 'report-1',
    ticketNumber: 'TKT-260101-1234',
    subject: 'استفسار',
    adminResponse: 'تم الحل',
    internalNotes: 'ملاحظة سرية للإدارة فقط'
  });

  assert.equal(sanitized.id, 'report-1');
  assert.equal(sanitized.adminResponse, 'تم الحل');
  assert.equal('internalNotes' in sanitized, false);
});
