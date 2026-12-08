import test from 'node:test';
import assert from 'node:assert/strict';
import { formatArabicNumber, toArabicDigitsSafe, toWesternDigits } from './arabicNumbers';

test('keeps normal prose numbers, prices, dates, and percentages in Eastern Arabic digits', () => {
  assert.equal(toArabicDigitsSafe('الإجمالي: 450 ج.م'), 'الإجمالي: ٤٥٠ ج.م');
  assert.equal(toArabicDigitsSafe('خصم 25% على 3 قطع'), 'خصم ٢٥% على ٣ قطع');
  assert.equal(toArabicDigitsSafe('تاريخ الطلب: 2026-04-12'), 'تاريخ الطلب: ٢٠٢٦-٠٤-١٢');
  assert.equal(toArabicDigitsSafe('تقييم 4.8 من 5 (120 تقييم)'), 'تقييم ٤.٨ من ٥ (١٢٠ تقييم)');
  assert.equal(toArabicDigitsSafe('إجمالي المبيعات 12,500 ج.م'), 'إجمالي المبيعات ١٢,٥٠٠ ج.م');
  assert.equal(formatArabicNumber(12500.5), '١٢٬٥٠٠٫٥');
});

test('preserves order numbers, tracking/shipment numbers, ticket numbers, and IDs in English digits', () => {
  assert.equal(
    toArabicDigitsSafe('تم إنشاء طلبك رقم #SAED-1042 بقيمة 450 ج.م'),
    'تم إنشاء طلبك رقم #SAED-1042 بقيمة ٤٥٠ ج.م'
  );
  assert.equal(
    toArabicDigitsSafe('طلب رقم 1042 بقيمة 350 ج.م'),
    'طلب رقم 1042 بقيمة ٣٥٠ ج.م'
  );
  assert.equal(
    toArabicDigitsSafe('مرجع الشحنة: EG-SAED-4921 (طلب #SAED-1042)'),
    'مرجع الشحنة: EG-SAED-4921 (طلب #SAED-1042)'
  );
  assert.equal(
    toArabicDigitsSafe('رقم التتبع: WAH-482910'),
    'رقم التتبع: WAH-482910'
  );
  assert.equal(
    toArabicDigitsSafe('رقم الشحنة: 987654 • التكلفة: 45 ج.م'),
    'رقم الشحنة: 987654 • التكلفة: ٤٥ ج.م'
  );
  assert.equal(
    toArabicDigitsSafe('تم استلام بلاغك #TKT-20260412-4821 بنجاح'),
    'تم استلام بلاغك #TKT-20260412-4821 بنجاح'
  );
  assert.equal(
    toArabicDigitsSafe('كود الحساب: 67a1b2c3d4e5f67890123456'),
    'كود الحساب: 67a1b2c3d4e5f67890123456'
  );
  assert.equal(
    toArabicDigitsSafe('رقم المستخدم: 42 • عدد الطلبات: 5'),
    'رقم المستخدم: 42 • عدد الطلبات: ٥'
  );
  assert.equal(
    toArabicDigitsSafe('كود المنتج: #67f1a2b3 • الكمية: 2'),
    'كود المنتج: #67f1a2b3 • الكمية: ٢'
  );
  assert.equal(
    toArabicDigitsSafe('طلب الصرف #payout_9821 بمبلغ 1500 ج.م'),
    'طلب الصرف #payout_9821 بمبلغ ١٥٠٠ ج.م'
  );
});

test('preserves phone numbers, coupons, emails, handles, URLs, and B2B codes in English digits', () => {
  assert.equal(toArabicDigitsSafe('اتصل بنا على +20 115 896 9931'), 'اتصل بنا على +20 115 896 9931');
  assert.equal(toArabicDigitsSafe('الموبايل: 01012345678'), 'الموبايل: 01012345678');
  assert.equal(toArabicDigitsSafe('الكوبون OMDA10 يمنحك خصم 10%'), 'الكوبون OMDA10 يمنحك خصم ١٠%');
  assert.equal(toArabicDigitsSafe('خدمات B2B للورش بتخفيض 15%'), 'خدمات B2B للورش بتخفيض ١٥%');
  assert.equal(toArabicDigitsSafe('الحساب @ahmed99 — user22@wah.eg'), 'الحساب @ahmed99 — user22@wah.eg');
  assert.equal(
    toArabicDigitsSafe('رابط التتبع https://waaaaah.vercel.app/orders/1042 متاح لمدة 7 أيام'),
    'رابط التتبع https://waaaaah.vercel.app/orders/1042 متاح لمدة ٧ أيام'
  );
  assert.equal(toArabicDigitsSafe('رقم المعاملة: 245678910'), 'رقم المعاملة: 245678910');
});

test('toWesternDigits converts Eastern Arabic and Persian digits to English digits', () => {
  assert.equal(toWesternDigits('SAED-١٠٤٢'), 'SAED-1042');
  assert.equal(toWesternDigits('۰۱۰۱۲۳۴۵۶۷۸'), '01012345678');
});
