const EASTERN_ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'] as const;

export const toWesternDigits = (value: string | number | null | undefined): string =>
  String(value ?? '')
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0));

export const formatArabicNumber = (
  value: number | string,
  options?: Intl.NumberFormatOptions
): string => {
  const numericValue =
    typeof value === 'number'
      ? value
      : Number(toWesternDigits(String(value ?? '')).replace(/[^\d.-]/g, ''));

  if (!Number.isFinite(numericValue)) {
    return toArabicDigits(value);
  }

  const westernFormatted = new Intl.NumberFormat('en-US', options).format(numericValue);
  return toArabicDigits(
    westernFormatted.replace(/,/g, '٬').replace(/\./g, '٫')
  );
};

export const toArabicDigits = (value: string | number | null | undefined): string =>
  String(value ?? '').replace(/[0-9]/g, (digit) => EASTERN_ARABIC_DIGITS[Number(digit)]);

/**
 * Protects technical identifiers, order numbers, shipment/tracking numbers,
 * user/account IDs, ticket/report numbers, transaction/payout references,
 * product codes, phone numbers, emails, handles, URLs, and alphanumeric codes
 * so they remain in Western (English 0-9) digits while normal prose numbers
 * (prices, quantities, counts, dates, percentages) convert to Eastern Arabic (٠-٩).
 *
 * IMPORTANT: Must contain ONLY ONE capturing group (the outermost one) so
 * String.prototype.split keeps matched tokens at odd indices.
 */
const PROTECTED_TOKEN_PATTERN =
  /(https?:\/\/\S+|www\.\S+|[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}|@[A-Za-z0-9._-]+|(?:رقم\s+(?:الطلب|الأوردر|الاوردر|الشحنة|الشحنه|التتبع|المستخدم|اليوزر|الحساب|التحويل|المعاملة|المعامله|الحوالة|الحواله|البلاغ|التذكرة|التذكره|الهاتف|الموبايل|الواتساب|تعريف(?:\s+\S+)?)|(?:طلب|طلبك|طلبي|أوردر|اوردر|شحنة|شحنه|شحنتك|بلاغ|بلاغك|تذكرة|تذكره)\s+رقم|مرجع\s+الشحنة|مرجع\s+الشحنه|كود\s+(?:المتابعة|المتابعه|الشحنة|الشحنه|الطلب|المنتج|الحساب|الخصم|التفعيل|التحقق)|معرّ?ف\s+(?:حساب\s+)?(?:المستخدم|الحساب|البائع|الطلب|الشحنة)|طلب\s+الصرف|Order(?:\s*#|\s+Number|\s+ID)?|Tracking(?:\s*#|\s+Number|\s+ID)?|Shipment(?:\s*#|\s+Number|\s+ID)?|User\s*ID|Account\s*ID|Transaction(?:\s+ID|\s+Ref)?|Reference|Ticket|SKU|Ref|ID)\s*[:#\-]?\s*#?[A-Za-z0-9+][A-Za-z0-9._\-/]*|#[A-Za-z0-9][A-Za-z0-9._-]*|\b[A-Za-z]{1,16}(?:[-_][A-Za-z0-9]+)+|\b(?:[A-Za-z]+[0-9][A-Za-z0-9_-]*|[0-9]+[A-Za-z][A-Za-z0-9_-]*)\b|\+\d{1,3}[\s-]?(?:\(?\d{2,4}\)?[\s-]?){2,4}\d{2,4}|\b01[0125][\s-]?\d{3,4}[\s-]?\d{4}\b|\b00\d{8,14}\b|\b\d{8,}\b)/g;

export const toArabicDigitsSafe = (text: string): string => {
  if (!text || !/[0-9]/.test(text)) return text;

  const parts = text.split(PROTECTED_TOKEN_PATTERN);
  return parts
    .map((part, index) => (index % 2 === 1 ? part : toArabicDigits(part)))
    .join('');
};

export const formatArabicCurrency = (
  value: number | string,
  suffix = 'ج.م'
): string => `${formatArabicNumber(value)} ${suffix}`.trim();

export const formatArabicBadgeCount = (count: number, max = 99): string =>
  count > max ? `+${formatArabicNumber(max)}` : formatArabicNumber(count);
