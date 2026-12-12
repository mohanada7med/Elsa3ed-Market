import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Building2,
  TrendingDown,
  Truck,
  Sparkles,
  CheckCircle2,
  PhoneCall,
  MessageCircle,
  FileText,
  ChevronRight,
  Send,
  Award
} from 'lucide-react';
import { WHATSAPP_NUMBER, getWhatsAppUrl } from '../common/WhatsAppButton';
import { Governorate } from '../../types';

export const WholesalePage: React.FC = () => {
  const { setActivePage, addToast, products, sellers, selectedProductId } = useApp();

  const currentProduct = useMemo(() => {
    let pid = selectedProductId;
    if (!pid && typeof window !== 'undefined') {
      try {
        pid = sessionStorage.getItem('elsa3ed_selected_product_id');
      } catch {}
    }
    if (!pid) return null;
    return products.find((p) => p.id === pid) || null;
  }, [products, selectedProductId]);

  const currentSeller = useMemo(() => {
    if (!currentProduct) return null;
    return (
      sellers.find(
        (s) =>
          s.id === currentProduct.sellerId ||
          s.userId === currentProduct.sellerId ||
          (currentProduct.sellerName && (s.brandName === currentProduct.sellerName || s.name === currentProduct.sellerName))
      ) || null
    );
  }, [currentProduct, sellers]);

  const sellerPhone =
    (currentProduct as any)?.sellerPhone ||
    currentSeller?.phone ||
    WHATSAPP_NUMBER;
  const sellerName =
    currentSeller?.brandName ||
    currentSeller?.name ||
    currentProduct?.sellerName ||
    'مبيعات الجملة والتوريدات';

  const [companyName, setCompanyName] = useState('');
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [businessType, setBusinessType] = useState('hotel');
  const [governorate, setGovernorate] = useState<Governorate>('القاهرة');
  const [categoryInterest, setCategoryInterest] = useState<string[]>(['فخار وخزف', 'كليم ومنسوجات']);
  const [estimatedQuantity, setEstimatedQuantity] = useState('20-50 قطعة');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const businessTypes = [
    { id: 'hotel', label: 'فندق / منتجع سياحي' },
    { id: 'bazaar', label: 'بازار سياحي / متجر تراثي' },
    { id: 'decor', label: 'شركة تصميم وديكور داخلي' },
    { id: 'restaurant', label: 'مطعم / كافيه تراثي' },
    { id: 'corporate', label: 'هدايا شركات ومؤسسات' },
    { id: 'export', label: 'تصدير وتجارة خارجية' },
    { id: 'trader', label: 'تاجر جملة وتجزئة' },
  ];

  const categoriesOptions = [
    'فخار وخزف قنا وأسوان',
    'كليم وسجاد أخميم اليدوي',
    'مشغولات خشب السرسوع والعرجون',
    'مشغولات الخوص والعرجون النوبي',
    'تطريز التلي التراثي بأسيوط',
    'عسل سدر جبلي وتمور واحات',
    'إكسسوارات وفضة نوبية أصيلة'
  ];

  const toggleCategory = (cat: string) => {
    if (categoryInterest.includes(cat)) {
      setCategoryInterest(categoryInterest.filter((c) => c !== cat));
    } else {
      setCategoryInterest([...categoryInterest, cat]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() || !phone.trim() || !contactName.trim()) {
      addToast('يرجى ملء البيانات المطلوبة: اسم المؤسسة، الاسم ورقم الهاتف', 'error');
      return;
    }

    setIsSubmitting(true);

    const message = `*طلب عرض أسعار بيع بالجملة وتوريدات - سوق وه* 🏺\n\n` +
      (currentProduct ? `🏺 *المنتج المطلوب:* ${currentProduct.title} (ورشة ${sellerName})\n` : '') +
      `🏢 *اسم المؤسسة/الشركة:* ${companyName}\n` +
      `👤 *المسؤول:* ${contactName}\n` +
      `📞 *رقم الهاتف:* ${phone}\n` +
      `🏛️ *نوع النشاط:* ${businessTypes.find(b => b.id === businessType)?.label || businessType}\n` +
      `📍 *المحافظة:* ${governorate}\n` +
      `📦 *الحرف المطلوبة:* ${categoryInterest.join(' ، ')}\n` +
      `🔢 *الكمية التقديرية:* ${estimatedQuantity}\n` +
      (notes ? `📝 *تفاصيل وملاحظات إضافية:* ${notes}\n` : '');

    setTimeout(() => {
      setIsSubmitting(false);
      setSubmitted(true);
      addToast('تم تجهيز طلب عرض السعر بالجملة بنجاح!', 'success');

      // Open WhatsApp directly with full structured request
      const url = getWhatsAppUrl(message, sellerPhone);
      window.open(url, '_blank', 'noopener,noreferrer');
    }, 600);
  };

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-cream text-espresso dark:bg-espresso-900 dark:text-cream max-w-[1600px] mx-auto px-5 sm:px-8 lg:px-12 py-8 space-y-12"
    >
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-xs font-medium text-espresso/60 dark:text-cream/60">
        <button
          type="button"
          onClick={() => setActivePage('home')}
          className="hover:text-primary dark:text-primary-hover dark:hover:text-[#C99444] transition-colors cursor-pointer"
        >
          الرئيسية
        </button>
        <ChevronRight className="w-3.5 h-3.5 rotate-180 opacity-50" />
        <span className="text-espresso dark:text-cream font-bold">البيع بالجملة وتوريدات الشركات (B2B)</span>
      </nav>

      {/* Hero Section */}
      <div className="relative rounded-[2rem] overflow-hidden bg-espresso text-cream p-6 sm:p-12 border border-black/10 dark:border-white/10 shadow-xl">
        <div className="absolute top-0 right-0 w-96 h-96 bg-primary/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-[#C99444]/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary/20 text-[#C99444] border border-primary/30 text-xs font-bold">
              <Building2 className="w-4 h-4" />
              <span>قطاع الأعمال، الفنادق، والبازارات السياحية</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-main font-black leading-tight tracking-tight text-white">
              توريدات الحرف الصعيدية الأصيلة <br />
              <span className="text-[#C99444]">بأسعار الورش المباشرة</span>
            </h1>

            <p className="text-sm sm:text-base text-cream/80 leading-relaxed max-w-2xl font-light">
              نوفر للفنادق والمنتجعات السياحية، معارض الديكور الداخلي، البازارات، والشركات حلول توريد متكاملة للكميات الكبيرة من أشهر ورش الصعيد مع إمكانية النقش والتخصيص والاتفاق المباشر على التسليم.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <a
                href="#quotation-form"
                className="px-7 py-3.5 rounded-[1.25rem] bg-primary hover:bg-primary-hover text-white font-black text-sm shadow-lg shadow-[#6B3A1F]/30 transition-all hover:scale-105 flex items-center gap-2"
              >
                <FileText className="w-4 h-4" />
                <span>طلب عرض أسعار فوري</span>
              </a>

              <a
                href={getWhatsAppUrl(
                  currentProduct
                    ? `السلام عليكم، نود الاستفسار عن تفاصيل وأسعار طلبيات الجملة والتوريدات لمنتج "${currentProduct.title}" (كود: ${currentProduct.id}) من ورشة ${sellerName}...`
                    : 'السلام عليكم، نود الاستفسار عن تفاصيل وأسعار طلبيات الجملة والتوريدات لـ (اسم المنشأة)...',
                  sellerPhone
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="px-7 py-3.5 rounded-[1.25rem] bg-[#25D366] hover:bg-[#20ba59] text-white font-black text-sm shadow-lg shadow-emerald-900/20 transition-all hover:scale-105 flex items-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                <span>محادثة واتساب: {sellerPhone}</span>
              </a>
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 gap-3.5">
            <div className="bg-white/5 backdrop-blur-md p-4 sm:p-5 rounded-2xl border border-white/10 text-center space-y-2">
              <div className="w-10 h-10 rounded-xl bg-amber-400/20 text-[#C99444] flex items-center justify-center mx-auto">
                <TrendingDown className="w-5 h-5" />
              </div>
              <p className="text-xl sm:text-2xl font-black text-white">خصم حتى 40%</p>
              <p className="text-xs text-white/70">على طلبيات الكميات الكبيرة وتوريدات المشاريع</p>
            </div>

            <div className="bg-white/5 backdrop-blur-md p-4 sm:p-5 rounded-2xl border border-white/10 text-center space-y-2">
              <div className="w-10 h-10 rounded-xl bg-emerald-400/20 text-emerald-300 flex items-center justify-center mx-auto">
                <Sparkles className="w-5 h-5" />
              </div>
              <p className="text-xl sm:text-2xl font-black text-white">تخصيص وهوية</p>
              <p className="text-xs text-white/70">حفر شعار فندقك أو مؤسستك على القطع</p>
            </div>

            <div className="bg-white/5 backdrop-blur-md p-4 sm:p-5 rounded-2xl border border-white/10 text-center space-y-2">
              <div className="w-10 h-10 rounded-xl bg-sky-400/20 text-sky-300 flex items-center justify-center mx-auto">
                <Truck className="w-5 h-5" />
              </div>
              <p className="text-xl sm:text-2xl font-black text-white">توريد بالجملة</p>
              <p className="text-xs text-white/70">تنسيق التسليم مباشرة مع الورشة</p>
            </div>

            <div className="bg-white/5 backdrop-blur-md p-4 sm:p-5 rounded-2xl border border-white/10 text-center space-y-2">
              <div className="w-10 h-10 rounded-xl bg-purple-400/20 text-purple-300 flex items-center justify-center mx-auto">
                <Award className="w-5 h-5" />
              </div>
              <p className="text-xl sm:text-2xl font-black text-white">أصالة 100%</p>
              <p className="text-xs text-white/70">شهادات منشأ وفواتير ضريبية معتمدة</p>
            </div>
          </div>
        </div>
      </div>

      {/* Wholesale Pricing Tiers */}
      <div className="space-y-6">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <h2 className="text-2xl sm:text-3xl font-main font-black text-espresso dark:text-cream">
            شرائح وتخفيضات البيع بالجملة
          </h2>
          <p className="text-sm text-espresso/70 dark:text-cream/70">
            نظام تسعير شفاف وتنافسي يتدرج بناءً على حجم الطلبية لخدمة كافة فئات التجار والمنشآت.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Tier 1 */}
          <div className="bg-white/75 dark:bg-espresso-900/90 backdrop-blur-xl p-6 rounded-[2rem] border border-black/10 dark:border-white/10 shadow-lg space-y-4 relative">
            <div className="inline-block px-3 py-1 rounded-full bg-black/5 dark:bg-cream/5 text-espresso dark:text-cream text-xs font-bold border border-black/5 dark:border-white/5">
              الشريحة الأولى: كميات صغيرة
            </div>
            <h3 className="text-xl font-cairo font-bold text-espresso dark:text-cream">من 5 إلى 15 قطعة</h3>
            <p className="text-3xl font-black text-primary dark:text-primary-hover dark:text-primary dark:text-primary-hover">خصم 15%</p>
            <p className="text-xs text-espresso/70 dark:text-cream/70 leading-relaxed">
              مثالية للمتاجر الناشئة، البازارات الصغيرة، وهدايا الفعاليات الخاصة.
            </p>
            <ul className="space-y-2 text-xs text-espresso/80 dark:text-cream/80 pt-3 border-t border-black/10 dark:border-white/10">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>إمكانية تشكيل المنتجات من نفس الفئة</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>تغليف آمن ومحكم للنقل</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>موعد وتكلفة التوصيل بالاتفاق المباشر</span>
              </li>
            </ul>
          </div>

          {/* Tier 2 (Highlighted) */}
          <div className="bg-white/90 dark:bg-espresso-900/95 backdrop-blur-xl p-6 rounded-[2rem] border-2 border-primary shadow-xl space-y-4 relative transform md:-translate-y-2">
            <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-primary text-white text-[11px] font-black py-1 px-4 rounded-full shadow-md">
              الأكثر طلباً للفنادق والمطاعم
            </div>
            <div className="inline-block px-3 py-1 rounded-full bg-primary/15 text-primary dark:text-primary-hover dark:text-primary dark:text-primary-hover text-xs font-bold mt-2">
              الشريحة الثانية: كميات متوسطة
            </div>
            <h3 className="text-xl font-cairo font-bold text-espresso dark:text-cream">من 16 إلى 50 قطعة</h3>
            <p className="text-3xl font-black text-primary dark:text-primary-hover dark:text-primary dark:text-primary-hover">خصم 25%</p>
            <p className="text-xs text-espresso/70 dark:text-cream/70 leading-relaxed">
              تناسب تأثيث وتجهيز الفنادق التراثية، المطاعم، والمجموعات الديكورية.
            </p>
            <ul className="space-y-2 text-xs text-espresso/80 dark:text-cream/80 pt-3 border-t border-black/10 dark:border-white/10">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>إمكانية طلب عينة مدفوعة قبل الاعتماد</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>حفر شعار أو كود الفندق مجاناً</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>أولوية في جدول تصنيع الورش الحرفية</span>
              </li>
            </ul>
          </div>

          {/* Tier 3 */}
          <div className="bg-white/75 dark:bg-espresso-900/90 backdrop-blur-xl p-6 rounded-[2rem] border border-black/10 dark:border-white/10 shadow-lg space-y-4">
            <div className="inline-block px-3 py-1 rounded-full bg-black/5 dark:bg-cream/5 text-espresso dark:text-cream text-xs font-bold border border-black/5 dark:border-white/5">
              الشريحة الكبرى: توريدات وتصدير
            </div>
            <h3 className="text-xl font-cairo font-bold text-espresso dark:text-cream">أكثر من 50 قطعة</h3>
            <p className="text-3xl font-black text-primary dark:text-primary-hover dark:text-primary dark:text-primary-hover">تسعير ورش مخصص</p>
            <p className="text-xs text-espresso/70 dark:text-cream/70 leading-relaxed">
              لكبار المستوردين، الشركات الهندسية، وسلاسل القرى السياحية العالمية.
            </p>
            <ul className="space-y-2 text-xs text-espresso/80 dark:text-cream/80 pt-3 border-t border-black/10 dark:border-white/10">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>تخفيضات استثنائية تصل إلى 40%</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>مدير حساب مخصص لمتابعة مراحل الإنتاج</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>تجهيز أوراق التصدير والجمارك الكاملة</span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Interactive Quotation Form Section */}
      <div id="quotation-form" className="bg-white/75 dark:bg-espresso-900/90 backdrop-blur-xl rounded-[2rem] border border-black/10 dark:border-white/10 p-6 sm:p-10 shadow-xl">
        {currentProduct && (
          <div className="mb-8 p-4 sm:p-5 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {currentProduct.images?.[0] && (
                <img
                  src={currentProduct.images[0]}
                  alt={currentProduct.title}
                  className="w-14 h-14 rounded-xl object-cover border border-amber-500/30 shrink-0"
                />
              )}
              <div>
                <span className="text-xs font-bold text-amber-800 dark:text-amber-300 block">
                  طلب توريد مباشر لمنتج محدد:
                </span>
                <h4 className="text-base font-bold text-espresso dark:text-cream">
                  {currentProduct.title}
                </h4>
                <p className="text-xs text-espresso/70 dark:text-cream/70">
                  الورشة: <span className="font-semibold text-primary dark:text-primary-hover">{sellerName}</span> • رقم واتساب البائع: <span className="font-bold text-emerald-600 dark:text-emerald-400 dir-ltr">{sellerPhone}</span>
                </p>
              </div>
            </div>
            <a
              href={getWhatsAppUrl(
                `السلام عليكم، أود الاستفسار عن طلب كمية جملة لمنتج "${currentProduct.title}" (كود: ${currentProduct.id}) من ورشة ${sellerName}`,
                sellerPhone
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-xl bg-[#25D366] hover:bg-[#20ba59] text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-emerald-900/20 transition-all hover:scale-105"
            >
              <MessageCircle className="w-4 h-4" />
              <span>محادثة واتساب البائع: {sellerPhone}</span>
            </a>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 text-xs font-bold">
              <PhoneCall className="w-3.5 h-3.5" />
              <span>تسعير سريع وتواصل مباشر</span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-main font-black text-espresso dark:text-cream leading-tight">
              اطلب عرض سعر لطلبية الجملة الآن
            </h2>

            <p className="text-sm text-espresso/70 dark:text-cream/70 leading-relaxed">
              املأ البيانات أدناه، وسيقوم مسؤول مبيعات الجملة في سوق وه بإعداد جدول الكميات والأسعار والتواصل معك هاتفياً وعبر الواتساب خلال أقل من 3 ساعات.
            </p>

            {/* Direct Contact Card */}
            <div className="p-5 bg-black/5 dark:bg-cream/5 rounded-[1.5rem] border border-black/10 dark:border-white/10 space-y-3">
              <p className="text-xs font-bold text-primary dark:text-primary-hover">أو تواصل معنا مباشرة:</p>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <MessageCircle className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-xs text-espresso/60 dark:text-cream/60 block">
                    {currentProduct ? `واتساب ورشة ${sellerName}:` : 'واتساب مبيعات الجملة:'}
                  </span>
                  <a
                    href={getWhatsAppUrl(
                      currentProduct
                        ? `السلام عليكم، بخصوص طلب جملة وتوريدات لمنتج "${currentProduct.title}" (كود: ${currentProduct.id}) من ورشة ${sellerName}`
                        : 'السلام عليكم، أود التواصل بخصوص طلب جملة وتوريدات',
                      sellerPhone
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-base font-black text-emerald-700 dark:text-emerald-400 hover:underline"
                  >
                    {sellerPhone}
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* Form */}
          <div className="lg:col-span-7">
            {submitted ? (
              <div className="bg-emerald-500/10 border border-emerald-500/20 p-8 rounded-[2rem] text-center space-y-4">
                <div className="w-16 h-16 bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h3 className="text-xl font-cairo font-bold text-emerald-900 dark:text-emerald-200">
                  تم استلام طلبك بنجاح!
                </h3>
                <p className="text-xs sm:text-sm text-emerald-800 dark:text-emerald-300 max-w-md mx-auto">
                  شكراً لتواصلك مع سوق وه. سيقوم فريق مبيعات الجملة بالتواصل مع <span className="font-bold">{companyName}</span> عبر رقم {phone} لتقديم عرض الأسعار وتفاصيل الإنتاج.
                </p>
                <button
                  type="button"
                  onClick={() => setSubmitted(false)}
                  className="px-6 py-3 bg-[#6B3A1F] text-[#FFF9EE] hover:bg-[#3B1E0E] dark:hover:bg-[#C99444] text-xs font-black rounded-xl transition-colors cursor-pointer"
                >
                  إرسال طلب إضافي
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-espresso dark:text-cream mb-1.5">
                      اسم المنشأة / الشركة / البازار <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="مثال: فندق قصر النيل، بازار الأقصر..."
                      className="w-full text-xs bg-black/5 dark:bg-cream/5 text-espresso dark:text-cream px-4 py-3 rounded-[1rem] border border-black/10 dark:border-white/10 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-espresso dark:text-cream mb-1.5">
                      اسم المسؤول للتواصل <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="الاسم الثلاثي"
                      className="w-full text-xs bg-black/5 dark:bg-cream/5 text-espresso dark:text-cream px-4 py-3 rounded-[1rem] border border-black/10 dark:border-white/10 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-espresso dark:text-cream mb-1.5">
                      رقم الهاتف / واتساب <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="01XXXXXXXXX"
                      className="w-full text-xs bg-black/5 dark:bg-cream/5 text-espresso dark:text-cream px-4 py-3 rounded-[1rem] border border-black/10 dark:border-white/10 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 font-black"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-espresso dark:text-cream mb-1.5">
                      نوع النشاط
                    </label>
                    <select
                      value={businessType}
                      onChange={(e) => setBusinessType(e.target.value)}
                      className="w-full text-xs bg-[#FDFBF7] dark:bg-[#241E1A] text-[#241E1A] dark:text-[#FAF7F2] px-4 py-3 rounded-[1rem] border border-black/10 dark:border-white/10 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"
                    >
                      {businessTypes.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-espresso dark:text-cream mb-1.5">
                      المحافظة
                    </label>
                    <select
                      value={governorate}
                      onChange={(e) => setGovernorate(e.target.value as Governorate)}
                      className="w-full text-xs bg-[#FDFBF7] dark:bg-[#241E1A] text-[#241E1A] dark:text-[#FAF7F2] px-4 py-3 rounded-[1rem] border border-black/10 dark:border-white/10 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"                    >
                      <option value="القاهرة">القاهرة</option>
                      <option value="الجيزة">الجيزة</option>
                      <option value="الإسكندرية">الإسكندرية</option>
                      <option value="الأقصر">الأقصر</option>
                      <option value="أسوان">أسوان</option>
                      <option value="قنا">قنا</option>
                      <option value="سوهاج">سوهاج</option>
                      <option value="أسيوط">أسيوط</option>
                      <option value="المنيا">المنيا</option>
                      <option value="بني سويف">بني سويف</option>
                      <option value="الوادي الجديد">الوادي الجديد</option>
                      <option value="الفيوم">الفيوم</option>
                      <option value="أخرى">محافظة أخرى / خارج مصر</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-espresso dark:text-cream mb-1.5">
                      الكمية التقديرية المطلوبة
                    </label>
                    <select
                      value={estimatedQuantity}
                      onChange={(e) => setEstimatedQuantity(e.target.value)}
                      className="w-full text-xs bg-[#FDFBF7] dark:bg-[#241E1A] text-[#241E1A] dark:text-[#FAF7F2] px-4 py-3 rounded-[1rem] border border-black/10 dark:border-white/10 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"                    >
                      <option value="5-15 قطعة (شريحة أولى)">5 - 15 قطعة (خصم 15%)</option>
                      <option value="16-50 قطعة (شريحة ثانية)">16 - 50 قطعة (خصم 25%)</option>
                      <option value="51-100 قطعة">51 - 100 قطعة (تسعير خاص)</option>
                      <option value="أكثر من 100 قطعة (تصدير وتأثيث)">أكثر من 100 قطعة (توريد مشاريع)</option>
                    </select>
                  </div>
                </div>

                {/* Categories selector */}
                <div>
                  <label className="block text-xs font-bold text-espresso dark:text-cream mb-2">
                    الحرف والمنتجات المراد طلبها:
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {categoriesOptions.map((cat) => {
                      const isSelected = categoryInterest.includes(cat);
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => toggleCategory(cat)}
                          className={`text-xs px-3.5 py-1.5 rounded-xl border transition-all cursor-pointer ${isSelected
                            ? 'bg-primary text-white border-primary font-bold shadow-xs'
                            : 'bg-black/5 dark:bg-cream/5 text-espresso/80 dark:text-cream/80 border-black/10 dark:border-white/10 hover:border-primary'
                            }`}
                        >
                          {isSelected && '✓ '}
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-espresso dark:text-cream mb-1.5">
                    ملاحظات أو مواصفات خاصة (مقاسات، حفر شعار، موعد التسليم):
                  </label>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="اكتب أي متطلبات خاصة بالقطع أو تفضيلات الألوان..."
                    className="w-full text-xs bg-black/5 dark:bg-cream/5 text-espresso dark:text-cream px-4 py-3 rounded-[1rem] border border-black/10 dark:border-white/10 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-4 px-6 rounded-[1.25rem] bg-[#6B3A1F] text-[#FFF9EE] hover:bg-[#3B1E0E] dark:hover:bg-[#C99444] disabled:opacity-50 font-black text-sm shadow-xl transition-all flex items-center justify-center gap-2 cursor-pointer min-h-[50px]"
                >
                  <Send className="w-4 h-4" />
                  <span>{isSubmitting ? 'جاري التجهيز...' : 'إرسال طلب عرض السعر ومتابعته عبر واتساب'}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
