import React, { useState } from 'react';
import {
  Package,
  Plus,
  DollarSign,
  Truck,
  CheckCircle2,
  Clock,
  Sparkles,
  Store,
  Camera,
  ArrowRight
} from 'lucide-react';
import type { Order, Product, Category, UserProfile, OrderStatus, ProductStatus } from '../../types';

interface ArtisanLiteDashboardProps {
  currentUser: UserProfile | null;
  orders: Order[];
  sellerProducts: Product[];
  categories: Category[];
  updateOrderStatus: (orderId: string, newStatus: OrderStatus, note?: string) => Promise<void>;
  addProduct: (productData: Partial<Product>, initialStatus?: ProductStatus) => Promise<any>;
  onSwitchToAdvanced: () => void;
  openChatWithBuyer?: (params: { buyerId: string; orderId?: string; productId?: string; initialMessage?: string }) => Promise<void>;
  addToast: (title: string, message: string, type: 'success' | 'error' | 'info' | 'warning') => void;
}

export const ArtisanLiteDashboard: React.FC<ArtisanLiteDashboardProps> = ({
  currentUser,
  orders,
  sellerProducts,
  categories,
  updateOrderStatus,
  addProduct,
  onSwitchToAdvanced,
  addToast
}) => {
  const [isAddingProduct, setIsAddingProduct] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  // Quick product form states
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || '');
  const [stockCount, setStockCount] = useState('1');
  const [imageUrl, setImageUrl] = useState('');
  const [description, setDescription] = useState('');

  const workshopName = currentUser?.seller?.brandName || currentUser?.name || 'ورشة الصعيد';
  const mySellerId = currentUser?.sellerId || currentUser?.id;

  // Filter orders related to this seller
  const myOrders = orders.filter((ord) => {
    if (!mySellerId) return false;
    return ord.items?.some((item) => item.product?.sellerId === mySellerId);
  });

  const pendingOrders = myOrders.filter((ord) => ord.status === 'pending' || ord.status === 'processing');
  const completedOrders = myOrders.filter((ord) => ord.status === 'delivered' || ord.status === 'shipped');

  // Calculate approximate earnings
  const totalEarnings = completedOrders.reduce((sum, ord) => {
    const sellerItemsTotal = ord.items
      ?.filter((i) => i.product?.sellerId === mySellerId)
      ?.reduce((s, i) => s + ((i.unitPrice || i.product?.price || 0) * i.quantity), 0) || 0;
    return sum + sellerItemsTotal;
  }, 0);

  const handleStatusAdvance = async (order: Order) => {
    try {
      setUpdatingOrderId(order.id);
      let nextStatus: OrderStatus = 'processing';
      let message = 'بدأ تجهيز المشغول اليدوي';

      if (order.status === 'pending') {
        nextStatus = 'processing';
        message = 'تم تغيير حالة الطلب إلى: جاري التجهيز بالورشة 🔨';
      } else if (order.status === 'processing') {
        nextStatus = 'shipped';
        message = 'تم تجهيز الطلب وهو الآن في طريقه لشركة الشحن 🚚';
      } else if (order.status === 'shipped') {
        nextStatus = 'delivered';
        message = 'تم تأكيد تسليم الطلب للعميل بنجاح ✅';
      }

      await updateOrderStatus(order.id, nextStatus);
      addToast('تم تحديث الطلب', message, 'success');
    } catch (err: any) {
      addToast('خطأ', err?.message || 'تعذر تحديث حالة الطلب', 'error');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleQuickAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !price || Number(price) <= 0) {
      addToast('تنبيه', 'برجاء كتابة اسم المشغول اليدوي وسعره بشكل صحيح', 'warning');
      return;
    }

    const selectedCategory = categories.find((c) => c.id === categoryId) || categories[0];
    setIsSubmitting(true);

    try {
      await addProduct({
        title: title.trim(),
        categoryId: selectedCategory?.id || 'pottery',
        categoryName: selectedCategory?.name || 'فخار وخزف',
        price: Number(price),
        stockCount: Math.max(1, Number(stockCount) || 1),
        inStock: true,
        isHandmade: true,
        isHeritage: true,
        isFeatured: true,
        sellerGovernorate: currentUser?.governorate || 'قنا',
        images: imageUrl.trim() ? [imageUrl.trim()] : ['https://res.cloudinary.com/kuana1nl/image/upload/v1789225979/38796941-1937-41aa-b0cd-3619e161219a.png'],
        description: description.trim() || `قطعة تراثية أصيلة مصنوعة يدوياً بحرفية عالية في ${workshopName}`
      });

      addToast('ألف مبروك!', 'تم نشر منتجك الجديد في سوق وه بنجاح', 'success');
      setTitle('');
      setPrice('');
      setImageUrl('');
      setDescription('');
      setIsAddingProduct(false);
    } catch (err: any) {
      addToast('خطأ', err?.message || 'تعذر إضافة المنتج', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-200" dir="rtl">
      {/* Top Banner: Artisan Welcome + Switcher */}
      <div className="rounded-3xl border border-primary/20 bg-gradient-to-r from-amber-500/10 via-[#FFF9EE] to-amber-500/5 dark:from-[#2A180E] dark:via-[#1B1009] dark:to-[#2A180E] p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-primary text-white flex items-center justify-center text-xl shadow-md shrink-0">
              🏺
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-xl font-black text-espresso dark:text-cream font-cairo">
                  يا مرحب يا أسطى {currentUser?.name || 'الصانع'}
                </h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                  وضع الصانع المبسط ⚡
                </span>
              </div>
              <p className="text-xs text-black/60 dark:text-white/60 mt-0.5">
                {workshopName} — {currentUser?.governorate || 'محافظات الصعيد'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onSwitchToAdvanced}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#1E140F] hover:bg-black/5 dark:hover:bg-white/5 text-xs font-bold text-black/70 dark:text-white/70 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs"
          >
            <span>لوحة التحكم الكاملة</span>
            <ArrowRight className="w-3.5 h-3.5 rotate-180" />
          </button>
        </div>
      </div>

      {/* Quick Numbers Bar */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-[#1A120B] border border-amber-500/20 shadow-xs flex flex-col items-center justify-center text-center">
          <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center mb-1">
            <Package className="w-4 h-4" />
          </div>
          <span className="text-xl sm:text-2xl font-black text-espresso dark:text-cream">
            {pendingOrders.length}
          </span>
          <span className="text-[11px] font-bold text-black/60 dark:text-white/60">
            طلبات قيد التجهيز
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#1A120B] border border-emerald-500/20 shadow-xs flex flex-col items-center justify-center text-center">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center mb-1">
            <DollarSign className="w-4 h-4" />
          </div>
          <span className="text-xl sm:text-2xl font-black text-emerald-700 dark:text-emerald-400">
            {totalEarnings} ج.م
          </span>
          <span className="text-[11px] font-bold text-black/60 dark:text-white/60">
            أرباح المبيعات
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#1A120B] border border-blue-500/20 shadow-xs flex flex-col items-center justify-center text-center">
          <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center mb-1">
            <Store className="w-4 h-4" />
          </div>
          <span className="text-xl sm:text-2xl font-black text-blue-700 dark:text-blue-400">
            {sellerProducts.length}
          </span>
          <span className="text-[11px] font-bold text-black/60 dark:text-white/60">
            منتجاتك في السوق
          </span>
        </div>
      </div>

      {/* Quick Action Button: Add Product */}
      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => setIsAddingProduct(true)}
          className="flex-1 py-3 px-4 rounded-2xl bg-primary hover:bg-[#8A4A28] text-white font-black text-sm shadow-md flex items-center justify-center gap-2 transition-transform active:scale-98 cursor-pointer"
        >
          <Plus className="w-5 h-5" />
          <span>إضافة منتج يدوي جديد في دقيقة 📸</span>
        </button>
      </div>

      {/* Quick Add Product Modal */}
      {isAddingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-lg bg-white dark:bg-[#1C120B] rounded-3xl border border-black/10 dark:border-white/10 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-black/10 dark:border-white/10 pb-3">
              <h3 className="font-black text-base text-espresso dark:text-cream flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>إضافة منتج يدوي جديد</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsAddingProduct(false)}
                className="text-black/40 dark:text-white/40 hover:text-black dark:hover:text-white p-1 rounded-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleQuickAddProduct} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-black/70 dark:text-white/70 mb-1">
                  اسم المشغول اليدوي أو القطعة *
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: فازة فخار قناوي منقوشة مقاس كبير"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 focus:border-primary focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-black/70 dark:text-white/70 mb-1">
                    السعر المطلوب (ج.م) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="150"
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 focus:border-primary focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-black/70 dark:text-white/70 mb-1">
                    نوع الصنعة / القسم
                  </label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 focus:border-primary focus:outline-none"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id} className="dark:bg-[#1C120B]">
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-black/70 dark:text-white/70 mb-1">
                  رابط صورة المنتج (أو Cloudinary)
                </label>
                <div className="relative">
                  <input
                    type="url"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://... أو اتركها للصورة الافتراضية"
                    className="w-full pl-3 pr-8 py-2.5 rounded-xl text-xs bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 focus:border-primary focus:outline-none"
                  />
                  <Camera className="w-3.5 h-3.5 text-black/40 dark:text-white/40 absolute right-2.5 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-black/70 dark:text-white/70 mb-1">
                  وصف مختصر للمنتج
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="صناعة يدوية أصيلة من طين أسوان الطبيعي..."
                  className="w-full px-3.5 py-2 rounded-xl text-xs bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 focus:border-primary focus:outline-none resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddingProduct(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-black/60 dark:text-white/60 hover:bg-black/5"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2 rounded-xl text-xs font-black bg-primary text-white hover:bg-[#8A4A28] disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? 'جاري النشر...' : 'نشر المنتج الآن 🚀'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Current Orders Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-black text-sm text-espresso dark:text-cream flex items-center gap-2">
            <Truck className="w-4 h-4 text-amber-600" />
            <span>طلبات الورشة الحالية وتجهيز الشحن ({myOrders.length})</span>
          </h3>
          <span className="text-[11px] text-black/50 dark:text-white/50">
            اضغط على الزر لتحديث حالة الطلب
          </span>
        </div>

        {myOrders.length === 0 ? (
          <div className="p-8 rounded-3xl border border-dashed border-black/10 dark:border-white/10 bg-white/50 dark:bg-black/20 text-center space-y-2">
            <Clock className="w-8 h-8 text-black/30 dark:text-white/30 mx-auto" />
            <p className="text-xs font-bold text-black/60 dark:text-white/60">
              لا توجد طلبات واردة حالياً
            </p>
            <p className="text-[11px] text-black/40 dark:text-white/40">
              بمجرد أن يشتري أي عميل من ورشتك، سيظهر طلبه هنا فوراً مع زر تأكيد الشحن.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {myOrders.map((order) => {
              const myItems = order.items?.filter((i) => i.product?.sellerId === mySellerId) || order.items || [];
              const orderTotal = myItems.reduce((s, i) => s + ((i.unitPrice || i.product?.price || 0) * i.quantity), 0);
              const isUpdating = updatingOrderId === order.id;

              return (
                <div
                  key={order.id}
                  className="p-4 sm:p-5 rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#1A120B] shadow-xs space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/5 dark:border-white/5 pb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black text-primary dark:text-amber-400">
                        طلب <span data-western-digits="true" dir="ltr">#{order.orderNumber || order.id.slice(-6)}</span>
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        order.status === 'delivered'
                          ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : order.status === 'shipped'
                          ? 'bg-blue-500/10 text-blue-700 dark:text-blue-300'
                          : 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
                      }`}>
                        {order.status === 'delivered'
                          ? 'تم التسليم'
                          : order.status === 'shipped'
                          ? 'في الطريق'
                          : 'قيد التجهيز'}
                      </span>
                    </div>

                    <span className="text-[10px] text-black/50 dark:text-white/50">
                      {order.createdAt ? new Date(order.createdAt).toLocaleDateString('ar-EG') : 'اليوم'}
                    </span>
                  </div>

                  {/* Customer and Items Info */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-bold text-black/80 dark:text-white/80">
                        العميل: {order.shippingAddress?.fullName || 'مشتري من وه'}
                      </p>
                      <p className="text-[11px] text-black/50 dark:text-white/50">
                        المحافظة: {order.shippingAddress?.governorate || 'مصر'} • {order.shippingAddress?.phone || ''}
                      </p>
                    </div>

                    <div className="text-left sm:text-right">
                      <span className="font-black text-sm text-emerald-700 dark:text-emerald-400">
                        {orderTotal} ج.م
                      </span>
                      <p className="text-[10px] text-black/50 dark:text-white/50">
                        {myItems.length} صنف مطلوب
                      </p>
                    </div>
                  </div>

                  {/* Action Button */}
                  {order.status !== 'delivered' && order.status !== 'cancelled' && (
                    <div className="pt-1 flex items-center justify-end">
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() => handleStatusAdvance(order)}
                        className={`w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs font-black text-white shadow-sm flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-98 disabled:opacity-50 ${
                          order.status === 'pending'
                            ? 'bg-amber-600 hover:bg-amber-700'
                            : order.status === 'processing'
                            ? 'bg-blue-600 hover:bg-blue-700'
                            : 'bg-emerald-600 hover:bg-emerald-700'
                        }`}
                      >
                        {isUpdating ? (
                          <span>جاري التحديث...</span>
                        ) : order.status === 'pending' ? (
                          <>
                            <Clock className="w-3.5 h-3.5" />
                            <span>بدء تجهيز الطلب في الورشة 🔨</span>
                          </>
                        ) : order.status === 'processing' ? (
                          <>
                            <Truck className="w-3.5 h-3.5" />
                            <span>تم التجهيز وجاهز للشحن 🚚</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>تأكيد استلام العميل ✅</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
