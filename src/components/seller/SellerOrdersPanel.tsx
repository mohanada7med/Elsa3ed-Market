import React, { useState } from 'react';
import type { Order, OrderStatus } from '../../types';
import { ORDER_FULFILLMENT_STAGES } from '../../constants/orderFulfillmentStages';
import { formatArabicNumber } from '../../utils/arabicNumbers';
import { CheckCircle2, Clock, Package, Truck } from 'lucide-react';

interface SellerOrdersPanelProps {
  orders: Order[];
  sellerId?: string;
  updateOrderStatus: (orderId: string, newStatus: OrderStatus, note?: string) => Promise<void>;
  openChatWithBuyer?: (params: { buyerId: string; orderId?: string; productId?: string; initialMessage?: string }) => Promise<void>;
  addToast: (title: string, message: string, type: 'success' | 'error' | 'info' | 'warning') => void;
  maxOrders?: number;
  onViewAll?: () => void;
}

function getCurrentStageIndex(status: OrderStatus): number {
  switch (status) {
    case 'review':
    case 'pending':
      return 0;
    case 'confirmed':
      return 1;
    case 'processing':
      return 2;
    case 'shipped':
      return 3;
    case 'out_for_delivery':
      return 4;
    case 'delivered':
      return 5;
    default:
      return -1;
  }
}

export const SellerOrdersPanel: React.FC<SellerOrdersPanelProps> = ({
  orders,
  sellerId,
  updateOrderStatus,
  openChatWithBuyer,
  addToast,
  maxOrders,
  onViewAll
}) => {
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const myOrders = sellerId
    ? orders.filter((order) =>
        order.sellerIds?.includes(sellerId) ||
        order.items?.some((item) => item.product?.sellerId === sellerId)
      )
    : [];
  const visibleOrders = typeof maxOrders === 'number' ? myOrders.slice(0, maxOrders) : myOrders;

  const advanceOrder = async (order: Order) => {
    const nextStatus: OrderStatus = order.status === 'pending' || order.status === 'confirmed'
      ? 'processing'
      : order.status === 'processing'
        ? 'shipped'
        : 'delivered';
    const message = nextStatus === 'processing'
      ? 'بدأ تجهيز الطلب في الورشة'
      : nextStatus === 'shipped'
        ? 'تم تجهيز الطلب، واتفق مع المشتري على طريقة وموعد التوصيل'
        : 'تم تأكيد تسليم الطلب للعميل بنجاح';

    setUpdatingOrderId(order.id);
    try {
      await updateOrderStatus(order.id, nextStatus);
      addToast('تم تحديث الطلب', message, 'success');
    } catch (error) {
      addToast('خطأ', error instanceof Error ? error.message : 'تعذر تحديث حالة الطلب', 'error');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const openOrderChat = async (order: Order) => {
    if (!openChatWithBuyer) return;
    try {
      await openChatWithBuyer({ buyerId: order.buyerId, orderId: order.id });
    } catch (error) {
      addToast('تعذر فتح المحادثة', error instanceof Error ? error.message : 'حاول مرة أخرى', 'error');
    }
  };

  return (
    <section className="space-y-4" aria-labelledby="seller-orders-title">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 id="seller-orders-title" className="flex items-center gap-2 text-lg font-black text-espresso dark:text-cream">
            <Truck className="h-5 w-5 text-amber-700 dark:text-amber-300" aria-hidden="true" />
            طلبات الورشة ({formatArabicNumber(myOrders.length)})
          </h3>
          <p className="mt-1 text-xs text-black/55 dark:text-white/55">تابع مراحل كل طلب وحدّث حالته بعد التواصل مع المشتري.</p>
        </div>
      </div>

      {myOrders.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-black/10 bg-white/50 p-8 text-center dark:border-white/10 dark:bg-black/20">
          <Clock className="mx-auto mb-2 h-8 w-8 text-black/30 dark:text-white/30" />
          <p className="text-sm font-bold text-black/70 dark:text-white/70">لا توجد طلبات واردة حالياً</p>
          <p className="mt-1 text-xs text-black/55 dark:text-white/55">ستظهر طلبات منتجات ورشتك هنا لمتابعة مراحلها والتواصل مع العملاء.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleOrders.map((order) => {
            const myItems = order.items?.filter((item) => item.product?.sellerId === sellerId) || [];
            const items = myItems.length > 0 ? myItems : order.items || [];
            const orderTotal = items.reduce((sum, item) => sum + ((item.unitPrice || item.product?.price || 0) * item.quantity), 0);
            const currentStageIndex = getCurrentStageIndex(order.status);
            const nextStatus: OrderStatus | null = order.status === 'pending' || order.status === 'confirmed'
              ? 'processing'
              : order.status === 'processing'
                ? 'shipped'
                : order.status === 'shipped' || order.status === 'out_for_delivery'
                  ? 'delivered'
                  : null;
            const nextActionLabel = nextStatus === 'processing'
              ? 'بدء تجهيز الطلب'
              : nextStatus === 'shipped'
                ? 'تنسيق التوصيل'
                : nextStatus === 'delivered'
                  ? 'تأكيد استلام العميل'
                  : null;

            return (
              <article key={order.id} className="space-y-4 rounded-2xl border border-black/10 bg-white p-4 shadow-xs dark:border-white/10 dark:bg-[#1A120B] sm:p-5">
                <header className="flex flex-wrap items-center justify-between gap-2 border-b border-black/5 pb-3 dark:border-white/5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-black text-primary dark:text-amber-400">
                      طلب <span data-western-digits="true" dir="ltr">#{order.orderNumber || order.id.slice(-6)}</span>
                    </span>
                    <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary dark:text-amber-300">
                      {ORDER_FULFILLMENT_STAGES.find((stage) => stage.status === order.status)?.label || (
                        order.status === 'cancelled' ? 'ملغي' : order.status === 'review' ? 'قيد المراجعة' : order.status
                      )}
                    </span>
                  </div>
                  <span className="text-xs text-black/60 dark:text-white/60">
                    {order.createdAt ? new Date(order.createdAt).toLocaleDateString('ar-EG') : 'اليوم'}
                  </span>
                </header>

                <div className="flex flex-col justify-between gap-3 text-sm sm:flex-row sm:items-center">
                  <div>
                    <p className="font-bold text-black/85 dark:text-white/85">العميل: {order.shippingAddress?.fullName || order.buyerName || 'مشتري من وه'}</p>
                    <p className="mt-1 text-xs text-black/60 dark:text-white/60">
                      {order.shippingAddress?.governorate || 'مصر'} • {order.shippingAddress?.phone || order.buyerPhone || ''}
                    </p>
                  </div>
                  <div className="sm:text-left">
                    <span className="font-black text-emerald-800 dark:text-emerald-300">{formatArabicNumber(orderTotal)} ج.م</span>
                    <p className="mt-1 text-xs text-black/60 dark:text-white/60">{formatArabicNumber(items.length)} أصناف</p>
                  </div>
                </div>

                {order.status === 'cancelled' ? (
                  <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-800 dark:text-rose-300">تم إلغاء هذا الطلب.</p>
                ) : (
                  <ol className="space-y-3 border-r-2 border-black/10 pr-4 dark:border-white/10" aria-label="مراحل الطلب">
                    {ORDER_FULFILLMENT_STAGES.map((stage, index) => {
                      const completed = index <= currentStageIndex;
                      const isCurrent = index === currentStageIndex;
                      const timelineEvent = order.timeline?.find((event) => event.status === stage.status);

                      return (
                        <li key={stage.status} className="relative">
                          <span className={`absolute -right-[1.4rem] top-0.5 flex h-4 w-4 items-center justify-center rounded-full ${completed ? 'bg-primary text-white' : 'bg-stone-200 text-stone-400 dark:bg-white/10'}`}>
                            <CheckCircle2 className="h-3 w-3" />
                          </span>
                          <p className={`text-xs font-bold ${isCurrent ? 'text-primary dark:text-amber-300' : completed ? 'text-espresso dark:text-cream' : 'text-black/40 dark:text-white/35'}`}>
                            {stage.label}
                          </p>
                          <p className="mt-0.5 text-[11px] text-black/55 dark:text-white/50">{stage.desc}</p>
                          {timelineEvent?.time && (
                            <p className="mt-0.5 text-[10px] text-primary dark:text-amber-300">{timelineEvent.time}</p>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                )}

                <div className="flex flex-col gap-2 border-t border-black/5 pt-3 dark:border-white/5 sm:flex-row">
                  {nextActionLabel && (
                    <button
                      type="button"
                      disabled={updatingOrderId === order.id}
                      onClick={() => advanceOrder(order)}
                      className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-black text-white shadow-sm disabled:opacity-50 sm:w-auto"
                    >
                      {updatingOrderId === order.id ? 'جاري التحديث...' : (
                        <>
                          {nextStatus === 'processing' ? <Clock className="h-4 w-4" /> : nextStatus === 'shipped' ? <Package className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
                          {nextActionLabel}
                        </>
                      )}
                    </button>
                  )}
                  {openChatWithBuyer && (
                    <button
                      type="button"
                      onClick={() => openOrderChat(order)}
                      className="min-h-11 rounded-xl border border-primary/30 bg-primary/5 px-5 py-3 text-sm font-bold text-primary hover:bg-primary/10 sm:w-auto"
                    >
                      التواصل مع العميل
                    </button>
                  )}
                </div>
              </article>
            );
          })}
          {onViewAll && myOrders.length > visibleOrders.length && (
            <button type="button" onClick={onViewAll} className="min-h-11 w-full rounded-xl border border-black/10 bg-white px-4 py-3 text-sm font-bold text-primary hover:bg-primary/5 dark:border-white/10 dark:bg-[#1A120B] dark:text-amber-300">
              عرض باقي الطلبات
            </button>
          )}
        </div>
      )}
    </section>
  );
};
