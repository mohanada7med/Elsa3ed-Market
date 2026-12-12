import React, { useState } from 'react';
import {
  Package,
  Plus,
  DollarSign,
  Truck,
  CheckCircle2,
  Clock,
  Store,
  Camera,
  ArrowRight,
  AlertCircle,
  Image,
  X
} from 'lucide-react';
import type { Order, Product, Category, UserProfile, OrderStatus, ProductStatus } from '../../types';
import { formatArabicNumber } from '../../utils/arabicNumbers';

interface ArtisanLiteDashboardProps {
  currentUser: UserProfile | null;
  orders: Order[];
  sellerProducts: Product[];
  categories: Category[];
  createSellerCategory: (name: string) => Promise<Category>;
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
  createSellerCategory,
  updateOrderStatus,
  addProduct,
  onSwitchToAdvanced,
  openChatWithBuyer,
  addToast
}) => {
  const [isAddingProduct, setIsAddingProduct] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  // Quick product form states
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || '');
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);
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

  const pendingOrders = myOrders.filter((ord) => !['delivered', 'cancelled'].includes(ord.status));
  const completedOrders = myOrders.filter((ord) => ord.status === 'delivered' || ord.status === 'shipped');
  const productsNeedingRestock = sellerProducts.filter((product) => product.stockCount <= 5);
  const visibleProducts = sellerProducts.slice(0, 5);
  const visibleOrders = myOrders.slice(0, 5);

  // Calculate approximate earnings
  const totalEarnings = completedOrders.reduce((sum, ord) => {
    const sellerItemsTotal = ord.items
      ?.filter((i) => i.product?.sellerId === mySellerId)
      ?.reduce((s, i) => s + ((i.unitPrice || i.product?.price || 0) * i.quantity), 0) || 0;
    return sum + sellerItemsTotal;
  }, 0);

  const getApprovalStatus = (status: ProductStatus) => {
    switch (status) {
      case 'approved':
        return { label: 'معتمد في السوق', className: 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300' };
      case 'pending':
        return { label: 'قيد المراجعة', className: 'bg-amber-500/10 text-amber-800 dark:text-amber-300' };
      case 'rejected':
        return { label: 'يحتاج إلى تعديل', className: 'bg-rose-500/10 text-rose-800 dark:text-rose-300' };
      default:
        return { label: 'مسودة', className: 'bg-slate-500/10 text-slate-700 dark:text-slate-300' };
    }
  };

  const getOrderStatus = (status: OrderStatus) => {
    switch (status) {
      case 'pending':
        return { label: 'بانتظار التجهيز', className: 'bg-amber-500/10 text-amber-800 dark:text-amber-300' };
      case 'review':
        return { label: 'قيد المراجعة', className: 'bg-violet-500/10 text-violet-800 dark:text-violet-300' };
      case 'confirmed':
        return { label: 'تم التأكيد', className: 'bg-teal-500/10 text-teal-800 dark:text-teal-300' };
      case 'processing':
        return { label: 'قيد التجهيز', className: 'bg-amber-500/10 text-amber-800 dark:text-amber-300' };
      case 'shipped':
        return { label: 'في الطريق', className: 'bg-blue-500/10 text-blue-800 dark:text-blue-300' };
      case 'out_for_delivery':
        return { label: 'خرج للتسليم', className: 'bg-blue-500/10 text-blue-800 dark:text-blue-300' };
      case 'delivered':
        return { label: 'تم التسليم', className: 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300' };
      default:
        return { label: 'ملغي', className: 'bg-slate-500/10 text-slate-700 dark:text-slate-300' };
    }
  };

  const handleStatusAdvance = async (order: Order) => {
    try {
      setUpdatingOrderId(order.id);
      let nextStatus: OrderStatus = 'processing';
      let message = 'بدأ تجهيز المشغول اليدوي';

      if (order.status === 'pending') {
        nextStatus = 'processing';
        message = 'بدأ تجهيز الطلب في الورشة';
      } else if (order.status === 'processing') {
        nextStatus = 'shipped';
        message = 'تم تجهيز الطلب، واتفق مع المشتري على طريقة وموعد التوصيل';
      } else if (order.status === 'shipped') {
        nextStatus = 'delivered';
        message = 'تم تأكيد تسليم الطلب للعميل بنجاح';
      }

      await updateOrderStatus(order.id, nextStatus);
      addToast('تم تحديث الطلب', message, 'success');
    } catch (err: any) {
      addToast('خطأ', err?.message || 'تعذر تحديث حالة الطلب', 'error');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleOpenChat = async (order: Order) => {
    if (!openChatWithBuyer) return;
    try {
      await openChatWithBuyer({ buyerId: order.buyerId, orderId: order.id });
    } catch (error: any) {
      addToast('تعذر فتح المحادثة', error?.message || 'حاول مرة أخرى', 'error');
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

      addToast('تمت إضافة المنتج', 'تم إرسال المنتج إلى سوق وه بنجاح', 'success');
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

  const handleCreateCategory = async () => {
    const name = newCategoryName.trim();
    if (!name) {
      addToast('اسم التصنيف مطلوب', 'اكتب اسم التصنيف الجديد الأول', 'warning');
      return;
    }

    setIsCreatingCategory(true);
    try {
      const created = await createSellerCategory(name);
      setCategoryId(created.id);
      setNewCategoryName('');
      setIsAddingCategory(false);
    } catch (error) {
      addToast('تعذر إضافة التصنيف', error instanceof Error ? error.message : 'حاول مرة أخرى', 'error');
    } finally {
      setIsCreatingCategory(false);
    }
  };

  const openQuickAddProduct = () => {
    setIsAddingCategory(false);
    setNewCategoryName('');
    setIsAddingProduct(true);
  };

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-200" dir="rtl">
      {/* Top Banner: Artisan Welcome + Switcher */}
      <div className="rounded-3xl border border-primary/20 bg-gradient-to-r from-amber-500/10 via-[#FFF9EE] to-amber-500/5 dark:from-[#2A180E] dark:via-[#1B1009] dark:to-[#2A180E] p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-primary text-white flex items-center justify-center shadow-md shrink-0">
              <Store className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl sm:text-2xl font-black text-espresso dark:text-cream font-cairo">
                  مرحبًا، {currentUser?.name || 'صاحب الورشة'}
                </h2>
                <span className="text-sm font-bold px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/20">
                  لوحة مبسطة
                </span>
              </div>
              <p className="text-sm text-black/70 dark:text-white/70 mt-1">
                {workshopName} — {currentUser?.governorate || 'محافظات الصعيد'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onSwitchToAdvanced}
            className="w-full min-h-12 sm:w-auto px-5 py-3 rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#1E140F] hover:bg-black/5 dark:hover:bg-white/5 text-sm font-bold text-black/80 dark:text-white/80 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs"
          >
            <span>لوحة التحكم الكاملة</span>
            <ArrowRight className="w-3.5 h-3.5 rotate-180" />
          </button>
        </div>
      </div>

      {/* Quick Numbers Bar */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <div className="min-h-32 p-4 rounded-2xl bg-white dark:bg-[#1A120B] border border-amber-500/20 shadow-xs flex flex-col items-center justify-center text-center">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-300 flex items-center justify-center mb-2">
            <Package className="w-5 h-5" />
          </div>
          <span className="text-2xl font-black text-espresso dark:text-cream">
            {formatArabicNumber(pendingOrders.length)}
          </span>
          <span className="mt-1 text-sm font-bold text-black/70 dark:text-white/70">
            طلبات تحتاج متابعة
          </span>
        </div>

        <div className="min-h-32 p-4 rounded-2xl bg-white dark:bg-[#1A120B] border border-emerald-500/20 shadow-xs flex flex-col items-center justify-center text-center">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 flex items-center justify-center mb-2">
            <DollarSign className="w-5 h-5" />
          </div>
          <span className="text-2xl font-black text-emerald-800 dark:text-emerald-300">
            {formatArabicNumber(totalEarnings)} ج.م
          </span>
          <span className="mt-1 text-sm font-bold text-black/70 dark:text-white/70">
            قيمة الطلبات المشحونة
          </span>
        </div>

        <div className="min-h-32 p-4 rounded-2xl bg-white dark:bg-[#1A120B] border border-blue-500/20 shadow-xs flex flex-col items-center justify-center text-center">
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-700 dark:text-blue-300 flex items-center justify-center mb-2">
            <Store className="w-5 h-5" />
          </div>
          <span className="text-2xl font-black text-blue-800 dark:text-blue-300">
            {formatArabicNumber(sellerProducts.length)}
          </span>
          <span className="mt-1 text-sm font-bold text-black/70 dark:text-white/70">
            إجمالي منتجات الورشة
          </span>
        </div>

        <div className="min-h-32 p-4 rounded-2xl bg-white dark:bg-[#1A120B] border border-rose-500/20 shadow-xs flex flex-col items-center justify-center text-center">
          <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-700 dark:text-rose-300 flex items-center justify-center mb-2">
            <AlertCircle className="w-5 h-5" />
          </div>
          <span className="text-2xl font-black text-rose-800 dark:text-rose-300">
            {formatArabicNumber(productsNeedingRestock.length)}
          </span>
          <span className="mt-1 text-sm font-bold text-black/70 dark:text-white/70">
            منتجات تحتاج إعادة تخزين
          </span>
        </div>
      </div>

      {/* Quick Action Button: Add Product */}
      <div className="flex gap-3">
        <button
          type="button"
          onClick={openQuickAddProduct}
          className="flex min-h-14 w-full py-3 px-5 rounded-2xl bg-primary hover:bg-[#8A4A28] text-white font-black text-base shadow-md flex items-center justify-center gap-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/30"
        >
          <Plus className="w-6 h-6" aria-hidden="true" />
          <span>إضافة منتج جديد</span>
        </button>
      </div>

      <section className="space-y-3" aria-labelledby="lite-products-title">
        <div className="flex flex-col gap-1">
          <h3 id="lite-products-title" className="text-lg font-black text-espresso dark:text-cream">
            منتجات الورشة
          </h3>
          <p className="text-sm text-black/65 dark:text-white/65">
            تابع حالة المنتجات والكمية المتبقية في المخزون.
          </p>
        </div>

        {sellerProducts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-black/15 bg-white p-6 text-center dark:border-white/15 dark:bg-[#1A120B]">
            <Package className="mx-auto h-8 w-8 text-primary" aria-hidden="true" />
            <p className="mt-3 text-base font-bold text-espresso dark:text-cream">
              لم تضف منتجات إلى الورشة بعد
            </p>
            <button
              type="button"
              onClick={openQuickAddProduct}
              className="mt-4 min-h-12 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-white hover:bg-[#8A4A28] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/30"
            >
              إضافة أول منتج
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {visibleProducts.map((product) => {
              const approvalStatus = getApprovalStatus(product.approvalStatus);
              const isOutOfStock = product.stockCount <= 0 || !product.inStock;

              return (
                <article
                  key={product.id}
                  className="flex flex-col gap-3 rounded-2xl border border-black/10 bg-white p-4 shadow-xs dark:border-white/10 dark:bg-[#1A120B] sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {product.images?.[0] ? (
                      <img
                        src={product.images[0]}
                        alt=""
                        loading="lazy"
                        className="h-16 w-16 shrink-0 rounded-xl border border-black/10 object-cover dark:border-white/10"
                      />
                    ) : (
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <Image className="h-7 w-7" aria-hidden="true" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <h4 className="truncate text-base font-black text-espresso dark:text-cream">
                        {product.title}
                      </h4>
                      <p className="mt-1 text-sm text-black/65 dark:text-white/65">
                        {product.categoryName}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:mr-auto sm:justify-end">
                    <span className="text-sm font-bold text-espresso dark:text-cream">
                      {formatArabicNumber(product.price)} ج.م
                    </span>
                    <span className={`rounded-full px-3 py-1.5 text-sm font-bold ${approvalStatus.className}`}>
                      {approvalStatus.label}
                    </span>
                    <span className={`rounded-full px-3 py-1.5 text-sm font-bold ${
                      isOutOfStock
                        ? 'bg-rose-500/10 text-rose-800 dark:text-rose-300'
                        : product.stockCount <= 5
                          ? 'bg-amber-500/10 text-amber-800 dark:text-amber-300'
                          : 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                    }`}>
                      {isOutOfStock
                        ? 'نفد المخزون'
                        : product.stockCount <= 5
                          ? `كمية قليلة: ${formatArabicNumber(product.stockCount)}`
                          : `متوفر: ${formatArabicNumber(product.stockCount)}`}
                    </span>
                  </div>
                </article>
              );
            })}

            {sellerProducts.length > visibleProducts.length && (
              <button
                type="button"
                onClick={onSwitchToAdvanced}
                className="min-h-12 w-full rounded-xl border border-black/10 bg-white px-4 py-3 text-sm font-bold text-primary hover:bg-primary/5 dark:border-white/10 dark:bg-[#1A120B] dark:text-amber-300"
              >
                عرض باقي المنتجات
              </button>
            )}
          </div>
        )}
      </section>

      {/* Quick Add Product Modal */}
      {isAddingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="quick-add-product-title"
            className="max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto bg-white dark:bg-[#1C120B] rounded-3xl border border-black/10 dark:border-white/10 p-5 sm:p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-black/10 dark:border-white/10 pb-3">
              <h3 id="quick-add-product-title" className="font-black text-lg text-espresso dark:text-cream flex items-center gap-2">
                <Package className="w-5 h-5 text-amber-600" />
                <span>إضافة منتج يدوي جديد</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsAddingProduct(false)}
                aria-label="إغلاق نافذة إضافة المنتج"
                className="flex h-11 w-11 items-center justify-center rounded-xl text-black/60 hover:bg-black/5 dark:text-white/60 dark:hover:bg-white/10"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleQuickAddProduct} className="space-y-3.5">
              <div>
                <label htmlFor="lite-product-title" className="block text-sm font-bold text-black/80 dark:text-white/80 mb-1.5">
                  اسم المشغول اليدوي أو القطعة *
                </label>
                <input
                  id="lite-product-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: فازة فخار قناوي منقوشة مقاس كبير"
                  required
                  className="min-h-12 w-full px-3.5 py-3 rounded-xl text-base bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 focus:border-primary focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="lite-product-price" className="block text-sm font-bold text-black/80 dark:text-white/80 mb-1.5">
                    السعر المطلوب (ج.م) *
                  </label>
                  <input
                    id="lite-product-price"
                    type="number"
                    min="1"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="150"
                    required
                    className="min-h-12 w-full px-3.5 py-3 rounded-xl text-base bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 focus:border-primary focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="lite-product-category" className="block text-sm font-bold text-black/80 dark:text-white/80 mb-1.5">
                    نوع الصنعة / القسم
                  </label>
                  <select
                    id="lite-product-category"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="min-h-12 w-full px-3.5 py-3 rounded-xl text-base bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 focus:border-primary focus:outline-none"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id} className="dark:bg-[#1C120B]">
                        {cat.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setIsAddingCategory((isOpen) => !isOpen)}
                    className="mt-2 text-sm font-bold text-primary hover:underline dark:text-amber-300"
                  >
                    {isAddingCategory ? 'إلغاء إضافة تصنيف' : '+ مش لاقي التصنيف؟ أضف تصنيف جديد'}
                  </button>
                  {isAddingCategory && (
                    <div className="mt-2 flex gap-2">
                      <input
                        type="text"
                        value={newCategoryName}
                        onChange={(e) => setNewCategoryName(e.target.value)}
                        placeholder="اسم التصنيف الجديد"
                        aria-label="اسم التصنيف الجديد"
                        maxLength={60}
                        className="min-h-11 min-w-0 flex-1 rounded-xl border border-black/10 bg-white px-3 py-2.5 text-right text-sm dark:border-white/10 dark:bg-[#1A120B]"
                      />
                      <button
                        type="button"
                        onClick={handleCreateCategory}
                        disabled={isCreatingCategory}
                        className="min-h-11 shrink-0 rounded-xl bg-primary px-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isCreatingCategory ? 'بيتحفظ...' : 'إضافة'}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="lite-product-image" className="block text-sm font-bold text-black/80 dark:text-white/80 mb-1.5">
                  رابط صورة المنتج (اختياري)
                </label>
                <div className="relative">
                  <input
                    id="lite-product-image"
                    type="url"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://... أو اتركها للصورة الافتراضية"
                    className="min-h-12 w-full pl-3 pr-10 py-3 rounded-xl text-base bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 focus:border-primary focus:outline-none"
                  />
                  <Camera className="w-4 h-4 text-black/50 dark:text-white/50 absolute right-3 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              <div>
                <label htmlFor="lite-product-description" className="block text-sm font-bold text-black/80 dark:text-white/80 mb-1.5">
                  وصف مختصر للمنتج
                </label>
                <textarea
                  id="lite-product-description"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="صناعة يدوية أصيلة من طين أسوان الطبيعي..."
                  className="w-full px-3.5 py-3 rounded-xl text-base bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 focus:border-primary focus:outline-none resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddingProduct(false)}
                  className="min-h-12 px-5 py-3 rounded-xl text-sm font-bold text-black/70 dark:text-white/70 hover:bg-black/5"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="min-h-12 px-6 py-3 rounded-xl text-sm font-black bg-primary text-white hover:bg-[#8A4A28] disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? 'جاري النشر...' : 'نشر المنتج'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Current Orders Section */}
      <section className="space-y-3" aria-labelledby="lite-orders-title">
        <div className="flex items-center justify-between">
          <h3 id="lite-orders-title" className="font-black text-lg text-espresso dark:text-cream flex items-center gap-2">
            <Truck className="w-5 h-5 text-amber-700 dark:text-amber-300" aria-hidden="true" />
            <span>طلبات الورشة ({formatArabicNumber(myOrders.length)})</span>
          </h3>
          <span className="hidden text-sm text-black/60 dark:text-white/60 sm:inline">
            حدّث حالة الطلب من الزر المناسب
          </span>
        </div>

        {myOrders.length === 0 ? (
          <div className="p-8 rounded-3xl border border-dashed border-black/10 dark:border-white/10 bg-white/50 dark:bg-black/20 text-center space-y-2">
            <Clock className="w-8 h-8 text-black/30 dark:text-white/30 mx-auto" />
            <p className="text-base font-bold text-black/70 dark:text-white/70">
              لا توجد طلبات واردة حالياً
            </p>
            <p className="text-sm text-black/55 dark:text-white/55">
              بمجرد أن يشتري أي عميل من ورشتك، سيظهر طلبه هنا لتحديث حالته والتنسيق معه مباشرة.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {visibleOrders.map((order) => {
              const myItems = order.items?.filter((i) => i.product?.sellerId === mySellerId) || order.items || [];
              const orderTotal = myItems.reduce((s, i) => s + ((i.unitPrice || i.product?.price || 0) * i.quantity), 0);
              const isUpdating = updatingOrderId === order.id;
              const status = getOrderStatus(order.status);
              const canAdvanceStatus = ['pending', 'processing', 'shipped'].includes(order.status);

              return (
                <div
                  key={order.id}
                  className="p-4 sm:p-5 rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#1A120B] shadow-xs space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/5 dark:border-white/5 pb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-black text-primary dark:text-amber-400">
                        طلب <span data-western-digits="true" dir="ltr">#{order.orderNumber || order.id.slice(-6)}</span>
                      </span>
                      <span className={`rounded-full px-3 py-1.5 text-sm font-bold ${status.className}`}>
                        {status.label}
                      </span>
                    </div>

                    <span className="text-sm text-black/60 dark:text-white/60">
                      {order.createdAt ? new Date(order.createdAt).toLocaleDateString('ar-EG') : 'اليوم'}
                    </span>
                  </div>

                  {/* Customer and Items Info */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
                    <div>
                      <p className="font-bold text-black/85 dark:text-white/85">
                        العميل: {order.shippingAddress?.fullName || 'مشتري من وه'}
                      </p>
                      <p className="mt-1 text-sm text-black/60 dark:text-white/60">
                        المحافظة: {order.shippingAddress?.governorate || 'مصر'} • {order.shippingAddress?.phone || ''}
                      </p>
                    </div>

                    <div className="text-left sm:text-right">
                      <span className="font-black text-base text-emerald-800 dark:text-emerald-300">
                        {formatArabicNumber(orderTotal)} ج.م
                      </span>
                      <p className="mt-1 text-sm text-black/60 dark:text-white/60">
                        {formatArabicNumber(myItems.length)} أصناف
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 border-t border-black/5 pt-3 dark:border-white/5 sm:flex-row">
                    {canAdvanceStatus && (
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() => handleStatusAdvance(order)}
                        className={`min-h-12 w-full rounded-xl px-5 py-3 text-sm font-black text-white shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 sm:w-auto ${
                          order.status === 'pending'
                            ? 'bg-amber-700 hover:bg-amber-800'
                            : order.status === 'processing'
                              ? 'bg-blue-700 hover:bg-blue-800'
                              : 'bg-emerald-700 hover:bg-emerald-800'
                        }`}
                      >
                        {isUpdating ? (
                          'جاري التحديث...'
                        ) : order.status === 'pending' ? (
                          <>
                            <Clock className="h-5 w-5" aria-hidden="true" />
                            <span>بدء تجهيز الطلب</span>
                          </>
                        ) : order.status === 'processing' ? (
                          <>
                            <Package className="h-5 w-5" aria-hidden="true" />
                            <span>تنسيق التوصيل</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                            <span>تأكيد استلام العميل</span>
                          </>
                        )}
                      </button>
                    )}
                    {openChatWithBuyer && (
                      <button
                        type="button"
                        onClick={() => handleOpenChat(order)}
                        className="min-h-12 w-full rounded-xl border border-primary/30 bg-primary/5 px-5 py-3 text-sm font-bold text-primary hover:bg-primary/10 sm:w-auto"
                      >
                        التواصل مع العميل
                      </button>
                    )}
                    {!canAdvanceStatus && !['delivered', 'cancelled'].includes(order.status) && (
                      <p className="self-center text-sm text-black/60 dark:text-white/60">
                        لمتابعة هذا الطلب، افتح لوحة التحكم الكاملة.
                      </p>
                    )}
                  </div>
                </div>
              );
            })}

            {myOrders.length > visibleOrders.length && (
              <button
                type="button"
                onClick={onSwitchToAdvanced}
                className="min-h-12 w-full rounded-xl border border-black/10 bg-white px-4 py-3 text-sm font-bold text-primary hover:bg-primary/5 dark:border-white/10 dark:bg-[#1A120B] dark:text-amber-300"
              >
                عرض باقي الطلبات
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
