import { memoryDb, getDatabase } from '../db/mongodb.ts';
import type {
  OrderDocument,
  OrderItemSnapshot,
  OrderAddressDocument,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ProductDocument
} from '../models/types.ts';
import type { AuthenticatedUser } from '../middleware/auth.ts';
import { getCart, clearCart, syncCart } from './cartService.ts';
import { incrementCouponUsage } from './discountService.ts';
import { addAuditLog } from './auditService.ts';
import { createNotification, resolveSellerUserId } from './notificationService.ts';
import { calculatePaymobFee } from '../../src/constants/paymobFees.ts';

const PAYMENT_GATEWAY_METHODS: PaymentMethod[] = [
  'online_gateway',
  'credit_card',
  'paymob',
  'paymob_card',
  'paymob_wallet'
];

function requiresGatewayPaymentConfirmation(paymentMethod: PaymentMethod): boolean {
  return PAYMENT_GATEWAY_METHODS.includes(paymentMethod);
}

export interface CreateOrderInput {
  shippingAddress: OrderAddressDocument;
  paymentMethod: PaymentMethod;
  discountCode?: string;
  notes?: string;
  paymentReference?: string;
  sellerTipAmount?: number;
  sellerTipSellerId?: string;
  items?: Array<{
    productId: string;
    quantity: number;
    selectedColor?: string;
    customNote?: string;
  }>;
}

/**
 * Creates an order from the buyer's server-side cart with atomic stock reduction
 */
export async function createOrder(
  buyer: AuthenticatedUser,
  input: CreateOrderInput
): Promise<OrderDocument> {
  const {
    shippingAddress,
    paymentMethod,
    discountCode,
    notes,
    paymentReference,
    sellerTipAmount = 0,
    sellerTipSellerId,
    items
  } = input;

  // 1. Validate delivery address fields
  if (!shippingAddress.fullName || !shippingAddress.fullName.trim()) {
    throw new Error('اسم المستلم مطلوب');
  }
  if (!shippingAddress.phone || !shippingAddress.phone.trim()) {
    throw new Error('رقم هاتف المستلم مطلوب');
  }
  if (!shippingAddress.governorate) {
    throw new Error('المحافظة مطلوبة لإكمال عنوان التوصيل');
  }
  if (!shippingAddress.city || !shippingAddress.streetAddress) {
    throw new Error('يرجى ملء تفاصيل العنوان بدقة (المدينة والشارع)');
  }

  // 2. Fetch buyer's validated cart
  let cartSummary = await getCart(buyer.id, discountCode);

  // If server-side cart is empty but request payload provided items (e.g. client cart session), synchronize them
  if (cartSummary.items.length === 0 && items && items.length > 0) {
    await syncCart(buyer.id, items);
    cartSummary = await getCart(buyer.id, discountCode);
  }

  if (cartSummary.items.length === 0) {
    throw new Error('سلة المشتريات فارغة، لا يمكن إتمام الطلب');
  }

  if (!cartSummary.isAllAvailable) {
    const reason = cartSummary.warnings.join(' | ') || 'بعض المنتجات في السلة غير متوفرة أو نفدت كميتها';
    throw new Error(`تعذر إتمام الطلب: ${reason}`);
  }

  if (
    !Number.isInteger(sellerTipAmount) ||
    sellerTipAmount < 0 ||
    sellerTipAmount > 1000
  ) {
    throw new Error('مبلغ دعم الحرفي يجب أن يكون رقماً صحيحاً بين 0 و1000 جنيه');
  }

  const cartSellerIds = Array.from(
    new Set(cartSummary.items.map((item) => item.product.sellerId))
  );
  if (
    sellerTipAmount > 0 &&
    (!sellerTipSellerId || !cartSellerIds.includes(sellerTipSellerId))
  ) {
    throw new Error('اختار حرفياً لديه منتج في طلبك لإضافة الدعم');
  }
  if (sellerTipAmount === 0 && sellerTipSellerId) {
    throw new Error('لا يمكن تحديد مستفيد للدعم دون إضافة مبلغ');
  }

  const { db, isMongo } = await getDatabase();

  // 3. Atomically verify and reduce stock for all items
  for (const item of cartSummary.items) {
    if (isMongo && db) {
      let updateResult: any;
      try {
        updateResult = await db.collection('products').updateOne(
          {
            id: item.product.id,
            stockCount: { $gte: item.quantity },
            approvalStatus: 'approved'
          },
          {
            $inc: { stockCount: -item.quantity },
            $set: { updatedAt: new Date().toISOString() }
          }
        );
      } catch (e: any) {
        console.error('[OrderService] Mongo stock reduction error:', e);
        throw new Error(`تعذر تعديل المخزون للمنتج "${item.product.title}": ${e?.message || 'خطأ في قاعدة البيانات'}`);
      }

      if (!updateResult || updateResult.matchedCount === 0) {
        throw new Error(`نفدت الكمية من المنتج "${item.product.title}" أثناء إتمام الطلب`);
      }

      // Check if stock became 0, update inStock
      try {
        const updatedProd = await db.collection('products').findOne({ id: item.product.id });
        if (updatedProd && updatedProd.stockCount <= 0) {
          await db.collection('products').updateOne(
            { id: item.product.id },
            { $set: { inStock: false } }
          );
        }
      } catch (e) {
        console.error('[OrderService] Mongo stock status update error:', e);
      }
    }

    // Update memory store
    const memProduct = memoryDb.products.find((p) => p.id === item.product.id);
    if (memProduct) {
      if (memProduct.stockCount < item.quantity) {
        throw new Error(`الكمية المتاحة من "${memProduct.title}" غير كافية`);
      }
      memProduct.stockCount -= item.quantity;
      if (memProduct.stockCount <= 0) {
        memProduct.inStock = false;
      }
    }
  }

  // 4. Build historical OrderItemSnapshot array
  const orderItems: OrderItemSnapshot[] = cartSummary.items.map((item) => ({
    productId: item.product.id,
    productTitle: item.product.title,
    productImage: item.product.images[0] || '',
    sellerId: item.product.sellerId,
    sellerName: item.product.sellerName,
    sellerGovernorate: item.product.sellerGovernorate,
    quantity: item.quantity,
    unitPrice: item.unitPrice ?? item.product.price, // Immutable historical snapshot (reflecting wholesale tier if applicable)
    subtotal: item.itemSubtotal,
    isWholesaleApplied: item.isWholesaleApplied,
    selectedColor: item.selectedColor,
    customNote: item.customNote
  }));

  const distinctSellerIds = Array.from(new Set(orderItems.map((it) => it.sellerId)));
  const sellerTipSellerName = sellerTipSellerId
    ? orderItems.find((item) => item.sellerId === sellerTipSellerId)?.sellerName
    : undefined;
  const uniqueNum = Math.floor(100000 + Math.random() * 900000);
  const orderNumber = `SAED-${uniqueNum}`;
  const orderId = `ord-${Date.now()}`;
  const nowIso = new Date().toISOString();

  const requiresGatewayPayment = requiresGatewayPaymentConfirmation(paymentMethod);

  // Initial timeline
  const timeline = requiresGatewayPayment
    ? [
        {
          status: 'pending' as OrderStatus,
          title: 'بانتظار إتمام السداد الإلكتروني',
          description: `تم إنشاء الطلب برقم ${orderNumber}. في انتظار تأكيد السداد من بوابة الدفع لإرساله للورش الحرفية.`,
          time: 'الآن',
          done: true
        },
        {
          status: 'confirmed' as OrderStatus,
          title: 'تأكيد الدفع والطلب',
          description: 'يتم تأكيد الطلب وإرساله للورش فور تحقق بوابة الدفع من استلام المبلغ',
          time: 'بعد السداد',
          done: false
        },
        {
          status: 'processing' as OrderStatus,
          title: 'فحص الجودة والتغليف الآمن',
          description: 'تغليف خاص ومحكم لحماية الفخار والمشغولات اليدوية',
          time: 'خلال 24 ساعة من الدفع',
          done: false
        },
        {
          status: 'shipped' as OrderStatus,
          title: 'التنسيق على التوصيل',
          description: 'يتفق البائع والمشتري مباشرة على طريقة وموعد التوصيل',
          time: 'بالاتفاق بين الطرفين',
          done: false
        },
        {
          status: 'delivered' as OrderStatus,
          title: 'تم استلام الطلب',
          description: 'يؤكد المشتري استلام طلبه',
          time: 'بعد التوصيل',
          done: false
        }
      ]
    : [
        {
          status: 'pending' as OrderStatus,
          title: 'تم تسجيل الطلب بنجاح',
          description: `تم إنشاء الطلب برقم ${orderNumber} وإرساله للورش الحرفية بالصعيد`,
          time: 'الآن',
          done: true
        },
        {
          status: 'confirmed' as OrderStatus,
          title: 'تأكيد الورشة والتجهيز',
          description: 'جاري تأكيد جاهزية القطع التراثية المطلوبة',
          time: 'خلال ساعتين',
          done: false
        },
        {
          status: 'processing' as OrderStatus,
          title: 'فحص الجودة والتغليف الآمن',
          description: 'تغليف خاص ومحكم لحماية الفخار والمشغولات اليدوية',
          time: 'خلال 24 ساعة',
          done: false
        },
        {
          status: 'shipped' as OrderStatus,
          title: 'التنسيق على التوصيل',
          description: 'يتفق البائع والمشتري مباشرة على طريقة وموعد التوصيل',
          time: 'بالاتفاق بين الطرفين',
          done: false
        },
        {
          status: 'delivered' as OrderStatus,
          title: 'تم استلام الطلب',
          description: 'يؤكد المشتري استلام طلبه',
          time: 'بعد التوصيل',
          done: false
        }
      ];

  // Orders via InstaPay and Vodafone Cash are placed with 'payment_pending_verification' until manually verified by Admin
  const initialPaymentStatus: PaymentStatus =
    paymentMethod === 'instapay' || paymentMethod === 'vodafone_cash'
      ? 'payment_pending_verification'
      : paymentMethod === 'cod' || paymentMethod === 'cash_on_delivery'
        ? 'cash_on_delivery'
        : 'pending';

  const orderDocument: OrderDocument = {
    id: orderId,
    orderNumber,
    buyerId: buyer.id,
    buyerName: shippingAddress.fullName,
    buyerPhone: shippingAddress.phone,
    buyerEmail: buyer.email,
    shippingAddress: {
      ...shippingAddress,
      notes: notes || shippingAddress.notes
    },
    items: orderItems,
    status: 'pending',
    paymentMethod,
    paymentStatus: initialPaymentStatus,
    paymentReference:
      paymentReference?.trim() ||
      (paymentMethod === 'instapay' || paymentMethod === 'vodafone_cash'
        ? `REF-${Math.floor(100000 + Math.random() * 900000)}`
        : undefined),
    subtotal: cartSummary.subtotal,
    shippingFee: 0,
    discountAmount: cartSummary.discountAmount,
    discountCode: cartSummary.discountCode,
    ...(sellerTipAmount > 0
      ? { sellerTipAmount, sellerTipSellerId, sellerTipSellerName }
      : {}),
    paymentFee: ['paymob', 'paymob_card', 'paymob_wallet'].includes(paymentMethod)
      ? calculatePaymobFee(cartSummary.total + sellerTipAmount)
      : 0,
    total: cartSummary.total + sellerTipAmount,
    createdAt: nowIso,
    updatedAt: nowIso,
    timeline,
    sellerIds: distinctSellerIds
  };

  // 5. Save order in MongoDB / Memory
  if (isMongo && db) {
    try {
      await db.collection('orders').insertOne(orderDocument);
    } catch (e) {
      console.error('[OrderService] Mongo order insertion error:', e);
    }
  }

  memoryDb.orders.unshift(orderDocument);

  // 6. Clear buyer's cart
  await clearCart(buyer.id);

  // 7. Increment coupon usage if used
  if (cartSummary.discountCode) {
    await incrementCouponUsage(cartSummary.discountCode);
  }

  // 8. Audit Log
  await addAuditLog({
    actorId: buyer.id,
    userName: buyer.name,
    userRole: buyer.role,
    action: 'إنشاء طلب شراء جديد',
    resource: 'الطلبات',
    resourceId: orderDocument.id,
    status: 'نجاح',
    details: `تم إنشاء الطلب #${orderNumber} بإجمالي ${orderDocument.total} ج.م وطريقة الدفع ${paymentMethod}`
  });

  // 9. Persistent Notifications
  try {
    // Notify Buyer
    if (requiresGatewayPayment) {
      await createNotification({
        userId: buyer.id,
        recipientId: buyer.id,
        title: `طلبك #${orderNumber} بانتظار استكمال السداد`,
        message: `تم إنشاء طلبك رقم #${orderNumber} بقيمة ${orderDocument.total.toLocaleString('ar-EG')} ج.م. يرجى إتمام السداد عبر بوابة الدفع لتأكيد الطلب رسمياً وإرساله للورش الحرفية.`,
        type: 'new_order',
        link: 'orders',
        recipientRole: 'buyer',
        metadata: { orderId: orderDocument.id, orderNumber }
      });
    } else {
      await createNotification({
        userId: buyer.id,
        recipientId: buyer.id,
        title: `تم استلام طلبك التراثي #${orderNumber}`,
        message: `شكراً لتسوقك من سوق الصعيد! تم تسجيل طلبك رقم #${orderNumber} بقيمة ${orderDocument.total.toLocaleString('ar-EG')} ج.م بنجاح وجاري متابعة التجهيز.`,
        type: 'new_order',
        link: 'orders',
        recipientRole: 'buyer',
        metadata: { orderId: orderDocument.id, orderNumber }
      });
    }

    // Notify relevant sellers ONLY if order is already confirmed (e.g. COD)
    // For online Paymob, sellers are notified immediately once payment succeeds in markOrderPaidByPaymob!
    if (!requiresGatewayPayment) {
      for (const sId of distinctSellerIds) {
        let sellerUserId = await resolveSellerUserId(sId);
        if (!sellerUserId) sellerUserId = sId;
        const sellerItems = orderDocument.items
          .filter((item) => item.sellerId === sId)
          .map(({ productId, productTitle, productImage, quantity }) => ({
            productId,
            productTitle,
            productImage,
            quantity
          }));
        const productsSummary = sellerItems
          .map((item) => `${item.productTitle} (كود: ${item.productId.slice(0, 8)})`)
          .join('، ');

        await createNotification({
          userId: sellerUserId,
          recipientId: sId,
          title: `طلب شراء جديد لمنتجات ورشتك #${orderNumber}`,
          message: `${sellerTipSellerId === sId
            ? `لديك طلب شراء جديد #${orderNumber}، ويتضمن دعمًا اختياريًا لورشتك بقيمة ${sellerTipAmount.toLocaleString('ar-EG')} ج.م.`
            : `لديك طلب شراء جديد يتضمن منتجات من ورشتك بالطلب رقم #${orderNumber}.`} المنتجات: ${productsSummary}`,
          type: 'new_order',
          link: 'seller-orders',
          recipientRole: 'seller',
          metadata: { orderId: orderDocument.id, orderNumber, sellerId: sId, items: sellerItems }
        });
      }
    }

    // Notify Admins
    let adminUserIds: string[] = [];
    if (isMongo && db) {
      const adminDocs = await db.collection('users').find({ role: 'admin' }, { projection: { id: 1 } }).toArray();
      adminUserIds = adminDocs.map((a: any) => a.id);
    } else {
      adminUserIds = memoryDb.users.filter((u) => u.role === 'admin').map((u) => u.id);
    }
    for (const adminId of adminUserIds) {
      await createNotification({
        userId: adminId,
        recipientId: adminId,
        title: requiresGatewayPayment
          ? `طلب بانتظار تأكيد الدفع #${orderNumber}`
          : `طلب شراء جديد #${orderNumber}`,
        message: requiresGatewayPayment
          ? `تم إنشاء طلب #${orderNumber} بقيمة ${orderDocument.total.toLocaleString('ar-EG')} ج.م من المشتري ${buyer.name}. لن يُرسل للورشة قبل تأكيد الدفع من بوابة الدفع.`
          : `تم إنشاء طلب شراء جديد #${orderNumber} بقيمة ${orderDocument.total.toLocaleString('ar-EG')} ج.م من المشتري ${buyer.name}.`,
        type: 'new_order',
        link: 'admin-orders',
        recipientRole: 'admin',
        metadata: { orderId: orderDocument.id, orderNumber }
      });
    }
  } catch (notifErr) {
    console.error('[OrderService] Error sending order creation notifications:', notifErr);
  }

  return orderDocument;
}

/**
 * Get buyer's orders with strict user ID ownership
 */
export async function getBuyerOrders(buyerId: string): Promise<OrderDocument[]> {
  const { db, isMongo } = await getDatabase();

  if (isMongo && db) {
    try {
      const mongoOrders = (await db
        .collection('orders')
        .find({ buyerId })
        .sort({ createdAt: -1 })
        .toArray()) as unknown as OrderDocument[];
      if (mongoOrders.length > 0) return mongoOrders;
    } catch (e) {
      console.error('[OrderService] Mongo fetch buyer orders error:', e);
    }
  }

  return memoryDb.orders
    .filter((ord) => ord.buyerId === buyerId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

/**
 * Get single order for buyer (with IDOR protection)
 */
export async function getBuyerOrderById(
  buyerId: string,
  orderId: string
): Promise<OrderDocument | null> {
  const { db, isMongo } = await getDatabase();
  let order: OrderDocument | null = null;

  if (isMongo && db) {
    try {
      order = (await db.collection('orders').findOne({ id: orderId })) as unknown as OrderDocument | null;
    } catch (e) {
      console.error('[OrderService] Mongo fetch order error:', e);
    }
  }


  if (!order) {
    order = memoryDb.orders.find((ord) => ord.id === orderId) || null;
  }

  if (!order) {
    return null;
  }

  // IDOR Protection: verify order belongs to this buyer
  if (order.buyerId !== buyerId) {
    throw new Error('غير مصرح لك بالاطلاع على هذا الطلب');
  }

  return order;
}

/**
 * Restores product stock quantities and inStock status for an order
 */
export async function restoreOrderStock(order: OrderDocument): Promise<void> {
  const { db, isMongo } = await getDatabase();

  for (const item of order.items || []) {
    const qty = Number(item.quantity) || 1;
    if (isMongo && db) {
      try {
        await db.collection('products').updateOne(
          { id: item.productId },
          {
            $inc: { stockCount: qty },
            $set: { inStock: true, updatedAt: new Date().toISOString() }
          }
        );
      } catch (e) {
        console.error('[OrderService] Mongo restore stock error:', e);
      }
    }

    const memProduct = memoryDb.products.find((p) => p.id === item.productId);
    if (memProduct) {
      memProduct.stockCount = (Number(memProduct.stockCount) || 0) + qty;
      memProduct.inStock = true;
    }
  }
}

/**
 * Depletes product stock quantities if an order is reactivated from cancelled
 */
export async function depleteOrderStock(order: OrderDocument): Promise<void> {
  const { db, isMongo } = await getDatabase();

  for (const item of order.items || []) {
    const qty = Number(item.quantity) || 1;
    if (isMongo && db) {
      try {
        await db.collection('products').updateOne(
          { id: item.productId },
          {
            $inc: { stockCount: -qty },
            $set: { updatedAt: new Date().toISOString() }
          }
        );
        const updatedProd = await db.collection('products').findOne({ id: item.productId });
        if (updatedProd && updatedProd.stockCount <= 0) {
          await db.collection('products').updateOne(
            { id: item.productId },
            { $set: { inStock: false } }
          );
        }
      } catch (e) {
        console.error('[OrderService] Mongo deplete stock error:', e);
      }
    }

    const memProduct = memoryDb.products.find((p) => p.id === item.productId);
    if (memProduct) {
      memProduct.stockCount = Math.max(0, (Number(memProduct.stockCount) || 0) - qty);
      if (memProduct.stockCount <= 0) {
        memProduct.inStock = false;
      }
    }
  }
}

/**
 * Buyer can cancel pending order and restore stock
 */
export async function cancelBuyerOrder(
  buyerId: string,
  orderId: string,
  reason?: string
): Promise<OrderDocument> {
  const order = await getBuyerOrderById(buyerId, orderId);

  if (!order) {
    throw new Error('الطلب غير موجود');
  }

  if (order.status !== 'pending' && order.status !== 'review' && order.status !== 'confirmed') {
    throw new Error('لا يمكن إلغاء الطلب بعد أن بدأ الحرفي بتجهيزه أو تم التنسيق على توصيله');
  }

  const { db, isMongo } = await getDatabase();

  // Restore product stock
  await restoreOrderStock(order);

  // Update order status
  order.status = 'cancelled';
  order.cancellationReason = reason || 'تم الإلغاء بواسطة المشتري';
  order.updatedAt = new Date().toISOString();
  order.timeline.push({
    status: 'cancelled',
    title: 'تم إلغاء الطلب',
    description: order.cancellationReason,
    time: 'الآن',
    done: true
  });

  if (isMongo && db) {
    try {
      await db.collection('orders').updateOne(
        { id: orderId },
        {
          $set: {
            status: 'cancelled',
            cancellationReason: order.cancellationReason,
            updatedAt: order.updatedAt,
            timeline: order.timeline
          }
        }
      );
    } catch (e) {
      console.error('[OrderService] Mongo update cancelled order error:', e);
    }
  }

  const memIdx = memoryDb.orders.findIndex((o) => o.id === orderId);
  if (memIdx >= 0) {
    memoryDb.orders[memIdx] = order;
  }

  // Send persistent notifications to buyer and sellers
  try {
    await createNotification({
      userId: buyerId,
      recipientId: buyerId,
      title: `تم إلغاء الطلب #${order.orderNumber}`,
      message: `تم إلغاء طلبك رقم #${order.orderNumber} بنجاح واستعادة المنتجات.`,
      type: 'order_status',
      link: 'orders',
      recipientRole: 'buyer',
      metadata: { orderId: order.id, orderNumber: order.orderNumber }
    });

    for (const sId of order.sellerIds || []) {
      let sellerUserId = await resolveSellerUserId(sId);
      if (!sellerUserId) sellerUserId = sId;

      await createNotification({
        userId: sellerUserId,
        recipientId: sId,
        title: `إلغاء طلب شراء #${order.orderNumber}`,
        message: `قام العميل بإلغاء الطلب رقم #${order.orderNumber}. تم استرجاع كميات المخزون لمنتجات ورشتك تلقائياً.`,
        type: 'order_status',
        link: 'seller-orders',
        recipientRole: 'seller',
        metadata: { orderId: order.id, orderNumber: order.orderNumber, sellerId: sId }
      });
    }
  } catch (notifErr) {
    console.error('[OrderService] Error sending cancellation notifications:', notifErr);
  }

  // Audit Log
  await addAuditLog({
    actorId: buyerId,
    userName: order.buyerName || 'المشتري',
    userRole: 'buyer',
    action: 'إلغاء طلب شراء من المشتري',
    resource: 'الطلبات',
    resourceId: order.id,
    status: 'تنبيه',
    details: `قام المشتري بإلغاء الطلب #${order.orderNumber} بقيمة ${order.total} ج.م وتم استرجاع كميات المنتجات للمخزون تلقائياً`
  }).catch(() => {});

  return order;
}

/**
 * Get orders for a specific seller
 */
export async function getSellerOrders(sellerId: string): Promise<OrderDocument[]> {
  const { db, isMongo } = await getDatabase();

  const isConfirmedForSeller = (ord: OrderDocument) => {
    if (requiresGatewayPaymentConfirmation(ord.paymentMethod)) {
      return ord.paymentStatus === 'paid';
    }
    return true;
  };

  if (isMongo && db) {
    try {
      const mongoOrders = (await db
        .collection('orders')
        .find({
          sellerIds: sellerId,
          $nor: [
            {
              paymentMethod: { $in: PAYMENT_GATEWAY_METHODS },
              paymentStatus: { $ne: 'paid' }
            }
          ]
        })
        .sort({ createdAt: -1 })
        .toArray()) as unknown as OrderDocument[];
      if (mongoOrders.length > 0) return mongoOrders;
    } catch (e) {
      console.error('[OrderService] Mongo fetch seller orders error:', e);
    }
  }

  return memoryDb.orders
    .filter((ord) => ord.sellerIds && ord.sellerIds.includes(sellerId) && isConfirmedForSeller(ord))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

/**
 * Update order fulfillment status by seller
 */
export async function updateSellerOrderStatus(
  seller: AuthenticatedUser,
  orderId: string,
  newStatus: OrderStatus,
  note?: string
): Promise<OrderDocument> {
  const sellerId = seller.sellerId || seller.id;
  const { db, isMongo } = await getDatabase();

  let order: OrderDocument | null = null;
  if (isMongo && db) {
    try {
      order = (await db.collection('orders').findOne({ id: orderId })) as unknown as OrderDocument | null;
    } catch (e) {
      console.error('[OrderService] Mongo fetch order error:', e);
    }
  }


  if (!order) {
    order = memoryDb.orders.find((o) => o.id === orderId) || null;
  }

  if (!order) {
    throw new Error('الطلب غير موجود');
  }

  if (!order.sellerIds.includes(sellerId) && seller.role !== 'admin') {
    throw new Error('ليس لديك صلاحية لتحديث هذا الطلب');
  }

  if (
    requiresGatewayPaymentConfirmation(order.paymentMethod) &&
    order.paymentStatus !== 'paid' &&
    newStatus !== 'cancelled'
  ) {
    throw new Error('لا يمكن تأكيد الطلب أو بدء تجهيزه قبل تأكيد استلام الدفع من بوابة الدفع');
  }

  const previousStatus = order.status;
  order.status = newStatus;
  order.updatedAt = new Date().toISOString();

  // If status is changed to cancelled from non-cancelled, restore product stock
  if (newStatus === 'cancelled' && previousStatus !== 'cancelled') {
    await restoreOrderStock(order);
    order.cancellationReason = note || 'تم الإلغاء بواسطة الحرفي/الورشة';
  } else if (previousStatus === 'cancelled' && newStatus !== 'cancelled') {
    await depleteOrderStock(order);
    order.cancellationReason = undefined;
  }

  // Mark appropriate timeline step as done
  let stepMatched = false;
  order.timeline = order.timeline.map((step) => {
    if (step.status === newStatus) {
      stepMatched = true;
      return {
        ...step,
        done: true,
        time: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
        description: note || step.description
      };
    }
    return step;
  });

  if (!stepMatched) {
    order.timeline.push({
      status: newStatus,
      title: `تحديث الحالة إلى ${newStatus}`,
      description: note || 'تم تحديث حالة الطلب',
      time: 'الآن',
      done: true
    });
  }

  if (isMongo && db) {
    try {
      await db.collection('orders').updateOne(
        { id: orderId },
        {
          $set: {
            status: order.status,
            cancellationReason: order.cancellationReason,
            updatedAt: order.updatedAt,
            timeline: order.timeline
          }
        }
      );
    } catch (e) {
      console.error('[OrderService] Mongo update order status error:', e);
    }
  }

  const memIdx = memoryDb.orders.findIndex((o) => o.id === orderId);
  if (memIdx >= 0) {
    memoryDb.orders[memIdx] = order;
  }

  // Send persistent notification to buyer
  try {
    const statusLabels: Record<string, string> = {
      pending: 'قيد الانتظار',
      confirmed: 'تم تأكيد طلبك',
      processing: 'جاري تجهيز طلبك في الورشة',
      shipped: 'تم الاتفاق على توصيل طلبك',
      out_for_delivery: 'طلبك في طريقه إليك',
      delivered: 'تم استلام طلبك بنجاح',
      cancelled: 'تم إلغاء الطلب'
    };
    const statusLabel = statusLabels[newStatus] || newStatus;
    await createNotification({
      userId: order.buyerId,
      recipientId: order.buyerId,
      title: `تحديث حالة طلبك #${order.orderNumber}`,
      message: `حالة طلبك الآن: "${statusLabel}". ${note ? `ملاحظة الورشة: ${note}` : ''}`.trim(),
      type: 'order_status',
      link: 'orders',
      recipientRole: 'buyer',
      metadata: { orderId: order.id, orderNumber: order.orderNumber, status: newStatus }
    });
  } catch (notifErr) {
    console.error('[OrderService] Error sending order status notification to buyer:', notifErr);
  }

  await addAuditLog({
    actorId: seller.id,
    userName: seller.name,
    userRole: seller.role,
    action: 'تحديث حالة طلب من الورشة',
    resource: 'الطلبات',
    resourceId: order.id,
    status: 'نجاح',
    details: `تم تغيير حالة الطلب #${order.orderNumber} إلى "${newStatus}"`
  });

  return order;
}

/**
 * Admin: List all platform orders with filters
 */
export async function getAdminOrders(filters?: {
  status?: string;
  governorate?: string;
  search?: string;
}): Promise<OrderDocument[]> {
  const { db, isMongo } = await getDatabase();

  let orders: OrderDocument[] = [];
  if (isMongo && db) {
    try {
      const query: any = {};
      if (filters?.status && filters.status !== 'all') {
        query.status = filters.status;
      }
      if (filters?.governorate && filters.governorate !== 'all') {
        query['shippingAddress.governorate'] = filters.governorate;
      }
      if (filters?.search && filters.search.trim()) {
        const q = filters.search.trim();
        query.$or = [
          { orderNumber: { $regex: q, $options: 'i' } },
          { buyerName: { $regex: q, $options: 'i' } },
          { buyerPhone: { $regex: q, $options: 'i' } }
        ];
      }

      orders = (await db
        .collection('orders')
        .find(query)
        .sort({ createdAt: -1 })
        .toArray()) as unknown as OrderDocument[];
    } catch (e) {
      console.error('[OrderService] Mongo fetch admin orders error:', e);
    }
  }

  if (orders.length === 0 && !isMongo) {
    orders = [...memoryDb.orders];
    if (filters?.status && filters.status !== 'all') {
      orders = orders.filter((o) => o.status === filters.status);
    }
    if (filters?.governorate && filters.governorate !== 'all') {
      orders = orders.filter((o) => o.shippingAddress?.governorate === filters.governorate);
    }
    if (filters?.search && filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
      orders = orders.filter(
        (o) =>
          o.orderNumber.toLowerCase().includes(q) ||
          o.buyerName.toLowerCase().includes(q) ||
          (o.buyerPhone && o.buyerPhone.includes(q))
      );
    }
  }

  return orders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

/**
 * Admin: Update order status and payment status
 */
export async function updateAdminOrderStatus(
  admin: AuthenticatedUser,
  orderId: string,
  newStatus?: OrderStatus,
  paymentStatus?: PaymentStatus
): Promise<OrderDocument> {
  const { db, isMongo } = await getDatabase();

  let order: OrderDocument | null = null;
  if (isMongo && db) {
    try {
      order = (await db.collection('orders').findOne({ id: orderId })) as unknown as OrderDocument | null;
    } catch (e) {
      console.error('[OrderService] Mongo find order error:', e);
    }
  }


  if (!order) {
    order = memoryDb.orders.find((o) => o.id === orderId) || null;
  }

  if (!order) {
    throw new Error('الطلب غير موجود');
  }

  if (
    requiresGatewayPaymentConfirmation(order.paymentMethod) &&
    order.paymentStatus !== 'paid' &&
    ((newStatus && newStatus !== 'pending' && newStatus !== 'cancelled') || paymentStatus === 'paid')
  ) {
    throw new Error('يجب تأكيد الدفع من بوابة الدفع قبل تأكيد الطلب أو تغيير حالة الدفع');
  }

  const previousStatus = order.status;

  if (newStatus) {
    if (newStatus === 'cancelled' && previousStatus !== 'cancelled') {
      await restoreOrderStock(order);
      order.cancellationReason = 'تم الإلغاء بواسطة إدارة المنصة';
    } else if (previousStatus === 'cancelled' && newStatus !== 'cancelled') {
      await depleteOrderStock(order);
      order.cancellationReason = undefined;
    }

    order.status = newStatus;
    order.timeline = order.timeline.map((step) => {
      if (step.status === newStatus) {
        return {
          ...step,
          done: true,
          time: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })
        };
      }
      return step;
    });
  }

  if (paymentStatus) {
    order.paymentStatus = paymentStatus;
  }

  order.updatedAt = new Date().toISOString();

  if (isMongo && db) {
    try {
      await db.collection('orders').updateOne(
        { id: orderId },
        {
          $set: {
            status: order.status,
            cancellationReason: order.cancellationReason,
            paymentStatus: order.paymentStatus,
            updatedAt: order.updatedAt,
            timeline: order.timeline
          }
        }
      );
    } catch (e) {
      console.error('[OrderService] Mongo update admin order error:', e);
    }
  }

  const memIdx = memoryDb.orders.findIndex((o) => o.id === orderId);
  if (memIdx >= 0) {
    memoryDb.orders[memIdx] = order;
  }

  // Send persistent notification to buyer
  try {
    const statusLabels: Record<string, string> = {
      pending: 'قيد الانتظار',
      confirmed: 'تم تأكيد طلبك',
      processing: 'جاري تجهيز طلبك في الورشة',
      shipped: 'تم الاتفاق على توصيل طلبك',
      out_for_delivery: 'طلبك في طريقه إليك',
      delivered: 'تم استلام طلبك بنجاح',
      cancelled: 'تم إلغاء الطلب'
    };
    const notifMsg = `تم تحديث حالة طلبك #${order.orderNumber} إلى "${statusLabels[order.status] || order.status}".`;
    await createNotification({
      userId: order.buyerId,
      recipientId: order.buyerId,
      title: `تحديث على طلبك #${order.orderNumber}`,
      message: notifMsg,
      type: 'order_status',
      link: 'orders',
      recipientRole: 'buyer',
      metadata: { orderId: order.id, orderNumber: order.orderNumber, status: order.status }
    });

    if (order.status === 'cancelled') {
      for (const sId of order.sellerIds || []) {
        let sellerUserId = await resolveSellerUserId(sId);
        if (!sellerUserId) sellerUserId = sId;

        await createNotification({
          userId: sellerUserId,
          recipientId: sId,
          title: `إلغاء طلب الشراء #${order.orderNumber}`,
          message: `تم إلغاء الطلب #${order.orderNumber} بواسطة إدارة المنصة واسترجاع كميات المخزون لمنتجات ورشتك تلقائياً.`,
          type: 'order_status',
          link: 'seller-orders',
          recipientRole: 'seller',
          metadata: { orderId: order.id, orderNumber: order.orderNumber, sellerId: sId }
        });
      }
    }
  } catch (notifErr) {
    console.error('[OrderService] Error sending admin order update notification to buyer:', notifErr);
  }

  await addAuditLog({
    actorId: admin.id,
    userName: admin.name,
    userRole: 'admin',
    action: 'إدارة الطلبات من الإدارة',
    resource: 'الطلبات',
    resourceId: order.id,
    status: 'نجاح',
    details: `تم تحديث الطلب #${order.orderNumber} - الحالة: ${order.status}، الدفع: ${order.paymentStatus}`
  });

  return order;
}

/**
 * Admin: Confirms receipt of customer payment transfer (InstaPay or Vodafone Cash)
 */
export async function adminVerifyOrderPayment(
  admin: AuthenticatedUser,
  orderId: string,
  adminNote?: string
): Promise<OrderDocument> {
  const { db, isMongo } = await getDatabase();

  let order: OrderDocument | null = null;
  if (isMongo && db) {
    try {
      order = (await db.collection('orders').findOne({ id: orderId })) as unknown as OrderDocument | null;
    } catch (e) {
      console.error('[OrderService] Mongo find order error:', e);
    }
  }

  if (!order) {
    order = memoryDb.orders.find((o) => o.id === orderId) || null;
  }

  if (!order) {
    throw new Error('الطلب غير موجود');
  }

  if (order.paymentStatus === 'paid') {
    throw new Error('تم تأكيد دفع هذا الطلب بالفعل مسبقاً');
  }

  if (requiresGatewayPaymentConfirmation(order.paymentMethod)) {
    throw new Error('يتم تأكيد دفع هذا الطلب تلقائياً من بوابة الدفع، ولا يمكن تأكيده يدوياً');
  }

  const now = new Date().toISOString();
  order.paymentStatus = 'paid';
  order.updatedAt = now;

  // If order was in pending review, move to confirmed
  if (order.status === 'pending' || order.status === 'review') {
    order.status = 'confirmed';
  }

  order.timeline = order.timeline.map((step) => {
    if (step.status === 'confirmed') {
      return {
        ...step,
        done: true,
        time: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })
      };
    }
    return step;
  });

  if (isMongo && db) {
    try {
      await db.collection('orders').updateOne(
        { id: orderId },
        {
          $set: {
            status: order.status,
            paymentStatus: 'paid',
            updatedAt: now,
            timeline: order.timeline
          }
        }
      );
    } catch (e) {
      console.error('[OrderService] Mongo verify payment error:', e);
    }
  }

  const memIdx = memoryDb.orders.findIndex((o) => o.id === orderId);
  if (memIdx >= 0) {
    memoryDb.orders[memIdx] = order;
  }

  // Notify customer
  let methodLabel = order.paymentMethod === 'vodafone_cash' ? 'فودافون كاش' : order.paymentMethod === 'instapay' ? 'InstaPay' : 'التحويل';
  await createNotification({
    userId: order.buyerId,
    recipientId: order.buyerId,
    title: 'تم تأكيد استلام دفعتك بنجاح',
    message: `تم تأكيد استلام دفعتك للطلب #${order.orderNumber} بقيمة ${order.total.toLocaleString('ar-EG')} ج.م عبر ${methodLabel}، وجاري تجهيز طلبك من الورشة.`,
    type: 'system',
    link: 'buyer-orders',
    recipientRole: 'buyer',
    metadata: { orderId: order.id, orderNumber: order.orderNumber }
  });

  // Audit log
  await addAuditLog({
    actorId: admin.id,
    userName: admin.name,
    userRole: 'admin',
    action: 'تأكيد استلام دفعة الطلب',
    resource: 'الطلبات',
    resourceId: order.id,
    status: 'نجاح',
    details: `أكد المدير ${admin.name} استلام تحويل الدفع للطلب #${order.orderNumber} بقيمة ${order.total} ج.م عبر ${order.paymentMethod}${adminNote ? ` (ملاحظة: ${adminNote})` : ''}`
  });

  return order;
}

/**
 * Admin: Rejects a customer payment transfer claim (invalid transfer / not received)
 */
export async function adminRejectOrderPayment(
  admin: AuthenticatedUser,
  orderId: string,
  reason: string
): Promise<OrderDocument> {
  const { db, isMongo } = await getDatabase();

  let order: OrderDocument | null = null;
  if (isMongo && db) {
    try {
      order = (await db.collection('orders').findOne({ id: orderId })) as unknown as OrderDocument | null;
    } catch (e) {
      console.error('[OrderService] Mongo find order error:', e);
    }
  }

  if (!order) {
    order = memoryDb.orders.find((o) => o.id === orderId) || null;
  }

  if (!order) {
    throw new Error('الطلب غير موجود');
  }

  if (order.paymentStatus === 'paid') {
    throw new Error('لا يمكن رفض دفعة تم تأكيدها مسبقاً');
  }

  const now = new Date().toISOString();
  order.paymentStatus = 'payment_rejected';
  order.updatedAt = now;

  if (isMongo && db) {
    try {
      await db.collection('orders').updateOne(
        { id: orderId },
        {
          $set: {
            paymentStatus: 'payment_rejected',
            updatedAt: now
          }
        }
      );
    } catch (e) {
      console.error('[OrderService] Mongo reject payment error:', e);
    }
  }

  const memIdx = memoryDb.orders.findIndex((o) => o.id === orderId);
  if (memIdx >= 0) {
    memoryDb.orders[memIdx] = order;
  }

  const rejectReason = reason?.trim() || 'لم يتم استلام المبلغ أو بيانات التحويل غير مطابقة';

  // Notify customer
  await createNotification({
    userId: order.buyerId,
    recipientId: order.buyerId,
    title: 'تنبيه بخصوص تحويل قيمة الطلب',
    message: `تعذر تأكيد تحويل الدفع للطلب #${order.orderNumber}. السبب: ${rejectReason}. يرجى مراجعة إدارة المنصة.`,
    type: 'system',
    link: 'buyer-orders',
    recipientRole: 'buyer',
    metadata: { orderId: order.id, orderNumber: order.orderNumber }
  });

  // Audit log
  await addAuditLog({
    actorId: admin.id,
    userName: admin.name,
    userRole: 'admin',
    action: 'رفض تحويل دفعة الطلب',
    resource: 'الطلبات',
    resourceId: order.id,
    status: 'تنبيه',
    details: `رفض المدير ${admin.name} تحويل الدفع للطلب #${order.orderNumber} - السبب: ${rejectReason}`
  });

  return order;
}

/**
 * Admin: Completely delete an order from database and memory
 */
export async function deleteAdminOrder(
  admin: AuthenticatedUser,
  orderId: string
): Promise<boolean> {
  if (admin.role !== 'admin') {
    throw new Error('فقط مدير المنصة يملك صلاحية حذف الطلبات نهائياً');
  }

  const { db, isMongo } = await getDatabase();
  let order: OrderDocument | null = null;
  if (isMongo && db) {
    try {
      order = (await db.collection('orders').findOne({ id: orderId })) as unknown as OrderDocument | null;
    } catch (e) {
      console.error('[OrderService] Mongo find order error:', e);
    }
  }
  if (!order) {
    order = memoryDb.orders.find((o) => o.id === orderId) || null;
  }
  if (!order) {
    throw new Error('الطلب غير موجود');
  }

  if (isMongo && db) {
    try {
      await db.collection('orders').deleteOne({ id: orderId });
    } catch (e) {
      console.error('[OrderService] Mongo delete order error:', e);
    }
  }

  memoryDb.orders = memoryDb.orders.filter((o) => o.id !== orderId);

  await addAuditLog({
    actorId: admin.id,
    userName: admin.name,
    userRole: 'admin',
    action: 'حذف طلب من الإدارة',
    resource: 'الطلبات',
    resourceId: orderId,
    status: 'تنبيه',
    details: `قام المدير ${admin.name} بحذف الطلب #${order.orderNumber} نهائياً من قاعدة البيانات`
  });

  return true;
}
