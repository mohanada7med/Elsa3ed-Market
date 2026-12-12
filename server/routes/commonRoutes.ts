import express from 'express';
import type { Request, Response } from 'express';
import { memoryDb, getDatabase } from '../db/mongodb.ts';
import { validateAndCalculateDiscount } from '../services/discountService.ts';
import {
  getProductReviews,
  createProductReview,
  getSellerReviews,
  getBuyerSellerReview,
  createSellerReview
} from '../services/reviewService.ts';
import { getRecommendedProducts } from '../services/recommendationService.ts';
import { getPaymentConfig } from '../services/paymentConfigService.ts';
import { getPaymobConfig, isIntegrationVerified } from '../services/paymobService.ts';
import { requireBuyer } from '../middleware/auth.ts';
import type { AuthenticatedRequest, AuthenticatedUser } from '../middleware/auth.ts';

const router = express.Router();

const PRIVATE_SELLER_FIELDS = [
  'payoutMethod',
  'payoutAccount',
  'email',
  'approvedBy',
  'rejectionReason',
  'suspensionReason'
] as const;

export function isPrivilegedForSeller(seller: any, requester?: AuthenticatedUser): boolean {
  if (!requester || !seller) return false;
  if (requester.role === 'admin') return true;
  const requesterIds = new Set([requester.id, requester.sellerId].filter(Boolean).map(String));
  return Boolean(
    (seller.id && requesterIds.has(String(seller.id))) ||
    (seller.userId && requesterIds.has(String(seller.userId)))
  );
}

export function isSellerPubliclyVisible(seller: any, requester?: AuthenticatedUser): boolean {
  if (!seller) return false;
  const isApproved = !seller.status || seller.status === 'approved';
  if (isApproved) return true;
  if (requester?.role === 'admin') return seller.status !== 'suspended';
  return isPrivilegedForSeller(seller, requester) && seller.status !== 'suspended';
}

export function sanitizeSellerForRequester<T extends Record<string, any>>(
  seller: T,
  requester?: AuthenticatedUser
): T {
  if (!seller || isPrivilegedForSeller(seller, requester)) {
    return seller;
  }
  const sanitized: Record<string, any> = { ...seller };
  for (const field of PRIVATE_SELLER_FIELDS) {
    delete sanitized[field];
  }
  return sanitized as T;
}

// GET /api/sellers - Current public list of verified/active sellers
router.get('/sellers', async (req: AuthenticatedRequest, res: Response) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');

  const requester = req.user;
  const { db, isMongo } = await getDatabase();
  let sellers: any[] = [];

  if (isMongo && db) {
    try {
      const mongoFilter: Record<string, any> =
        requester?.role === 'admin'
          ? { status: { $ne: 'suspended' } }
          : requester?.id
            ? {
                $and: [
                  { status: { $ne: 'suspended' } },
                  {
                    $or: [
                      { status: 'approved' },
                      { status: { $exists: false } },
                      { status: null },
                      { userId: requester.id },
                      ...(requester.sellerId ? [{ id: requester.sellerId }] : [])
                    ]
                  }
                ]
              }
            : {
                $or: [
                  { status: 'approved' },
                  { status: { $exists: false } },
                  { status: null }
                ]
              };

      sellers = await db.collection('sellers').find(mongoFilter).toArray();
      if (sellers.length > 0) {
        // Count approved products for each seller
        const productCounts = await db.collection('products').aggregate([
          { $match: { approvalStatus: { $in: ['approved', undefined, null] } } },
          { $group: { _id: '$sellerId', count: { $sum: 1 } } }
        ]).toArray();

        const countMap = new Map<string, number>();
        productCounts.forEach((pc: any) => {
          if (pc._id) countMap.set(String(pc._id), pc.count);
        });

        sellers = sellers
          .filter((s) => isSellerPubliclyVisible(s, requester))
          .map((s) =>
            sanitizeSellerForRequester(
              {
                ...s,
                productsCount: countMap.get(String(s.id)) ?? countMap.get(String(s.userId)) ?? s.productsCount ?? 0
              },
              requester
            )
          );

        return res.json({ success: true, count: sellers.length, data: sellers });
      }
    } catch (e) {
      console.error('Error fetching sellers from Mongo:', e);
    }
  }

  sellers = memoryDb.sellers
    .filter((s) => isSellerPubliclyVisible(s, requester))
    .map((s) => {
      const pCount = memoryDb.products.filter(
        (p) => (p.sellerId === s.id || (p as any).userId === s.userId) &&
               (!p.approvalStatus || p.approvalStatus === 'approved')
      ).length;
      return sanitizeSellerForRequester(
        { ...s, productsCount: pCount || s.productsCount || 0 },
        requester
      );
    });

  res.json({ success: true, count: sellers.length, data: sellers });
});

// GET /api/sellers/:id - Public single seller details
router.get('/sellers/:id', async (req: AuthenticatedRequest, res: Response) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
  const sellerId = req.params.id;
  const requester = req.user;

  const { db, isMongo } = await getDatabase();
  let seller: any = null;

  if (isMongo && db) {
    try {
      seller = await db.collection('sellers').findOne({ id: sellerId });
      if (seller) {
        const canView =
          !seller.status ||
          seller.status === 'approved' ||
          isPrivilegedForSeller(seller, requester);
        if (!canView) {
          return res.status(404).json({ success: false, error: 'الورشة غير موجودة' });
        }

        const pCount = await db.collection('products').countDocuments({
          sellerId: { $in: [seller.id, seller.userId].filter(Boolean) },
          approvalStatus: { $in: ['approved', undefined, null] }
        });
        seller = sanitizeSellerForRequester({ ...seller, productsCount: pCount }, requester);
        return res.json({ success: true, data: seller });
      }
      return res.status(404).json({ success: false, error: 'الورشة غير موجودة' });
    } catch (e) {
      console.error('Error fetching seller from Mongo:', e);
    }
  }

  if (!seller) {
    seller = memoryDb.sellers.find((s) => s.id === sellerId);
    if (seller) {
      const canView =
        !seller.status ||
        seller.status === 'approved' ||
        isPrivilegedForSeller(seller, requester);
      if (!canView) {
        return res.status(404).json({ success: false, error: 'الورشة غير موجودة' });
      }

      const pCount = memoryDb.products.filter(
        (p) => (p.sellerId === seller.id || (p as any).userId === seller.userId) &&
               (!p.approvalStatus || p.approvalStatus === 'approved')
      ).length;
      seller = sanitizeSellerForRequester(
        { ...seller, productsCount: pCount || seller.productsCount || 0 },
        requester
      );
    }
  }

  if (!seller) {
    return res.status(404).json({ success: false, error: 'الورشة غير موجودة' });
  }

  res.json({ success: true, data: seller });
});

router.get('/sellers/:id/reviews', async (req: Request, res: Response) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
    const reviews = await getSellerReviews(req.params.id);
    res.json({ success: true, count: reviews.length, data: reviews });
  } catch (error) {
    console.error('Error fetching seller reviews:', error);
    res.status(500).json({ success: false, error: 'تعذر تحميل تقييمات البائع' });
  }
});

router.get('/sellers/:id/reviews/mine', requireBuyer, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const review = await getBuyerSellerReview(req.user!.id, req.params.id);
    res.json({ success: true, data: review });
  } catch (error) {
    console.error('Error fetching buyer seller review:', error);
    res.status(500).json({ success: false, error: 'تعذر تحميل تقييمك للبائع' });
  }
});

router.post('/sellers/:id/reviews', requireBuyer, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const review = await createSellerReview(req.user!, {
      sellerId: req.params.id,
      rating: Number(req.body.rating),
      comment: String(req.body.comment || '')
    });
    res.status(201).json({
      success: true,
      message: 'تم تسجيل تقييمك، وسيظهر بعد موافقة الإدارة.',
      data: review
    });
  } catch (error) {
    console.error('Error creating seller review:', error);
    res.status(400).json({
      success: false,
      error: error instanceof Error ? error.message : 'تعذر إرسال تقييم البائع'
    });
  }
});


// POST /api/discounts/validate
router.post('/discounts/validate', async (req: Request, res: Response) => {
  try {
    const { code, subtotal } = req.body;
    if (!code) {
      return res.status(400).json({ success: false, error: 'كود الخصم مطلوب' });
    }
    const result = await validateAndCalculateDiscount(code, Number(subtotal) || 0);
    if (!result.valid) {
      return res.status(400).json({ success: false, error: result.message || 'كود الخصم غير صالح' });
    }
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || 'فشل في التحقق من كود الخصم' });
  }
});

// GET /api/reviews
router.get('/reviews', async (req: Request, res: Response) => {
  try {
    const productId = req.query.productId as string;
    if (!productId) {
      return res.status(400).json({ success: false, error: 'معرف المنتج مطلوب' });
    }
    const reviews = await getProductReviews(productId);
    res.json({ success: true, data: reviews });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || 'فشل في جلب التقييمات' });
  }
});

// POST /api/reviews - Buyer only
router.post('/reviews', requireBuyer, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { productId, rating, comment } = req.body;
    const result = await createProductReview(req.user!, { productId, rating, comment });
    res.status(201).json({ success: true, data: result });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message || 'فشل في إضافة التقييم' });
  }
});

// GET /api/recommendations
router.get('/recommendations', async (req: Request, res: Response) => {
  try {
    const productId = req.query.productId as string;
    const categoryId = req.query.categoryId as string;
    const limit = Number(req.query.limit) || 4;
    const prods = await getRecommendedProducts({ productId, categoryId, limit });
    res.json({ success: true, data: prods });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || 'فشل في جلب الترشيحات' });
  }
});

// GET /api/payment-config & /api/payment/config - Public configuration for customer checkout
router.get(['/payment-config', '/payment/config'], async (_req: Request, res: Response) => {
  try {
    const config = await getPaymentConfig();
    const paymobConfig = getPaymobConfig();
    const hasCredentials = Boolean(paymobConfig.secretKey && paymobConfig.publicKey);
    const canUseSimulator = process.env.NODE_ENV !== 'production' && !hasCredentials;

    let isPaymobCardActive = false;
    let isPaymobWalletActive = false;

    if (config.isOnlinePaymentActive !== false) {
      if (canUseSimulator) {
        isPaymobCardActive = true;
        isPaymobWalletActive = true;
      } else if (hasCredentials) {
        isPaymobCardActive = await isIntegrationVerified('card');
        isPaymobWalletActive = await isIntegrationVerified('wallet');
      }
    }

    res.json({
      success: true,
      data: {
        isOnlinePaymentActive: config.isOnlinePaymentActive !== false,
        isCashOnDeliveryActive: config.isCashOnDeliveryActive !== false,
        isPaymobCardActive,
        isPaymobWalletActive,
        instaPayAccount: config.instaPayAccount,
        vodafoneCashNumber: config.vodafoneCashNumber,
        instaPayInstructions: config.instaPayInstructions,
        vodafoneCashInstructions: config.vodafoneCashInstructions,
        isInstaPayActive: Boolean(config.isInstaPayActive),
        isVodafoneCashActive: Boolean(config.isVodafoneCashActive),
        updatedAt: config.updatedAt
      }
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || 'فشل في جلب إعدادات الدفع' });
  }
});

export default router;
