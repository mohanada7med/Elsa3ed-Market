import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { ProductFilters } from '../products/ProductFilters';
import { ProductGrid } from '../products/ProductGrid';
import { api } from '../../services/api';
import type { Product } from '../../types';
import { formatArabicNumber } from '../../utils/arabicNumbers';

import {
  ArrowLeft,
  ArrowUpLeft,
  Search,
  Sparkles,
  MapPin,
  ShoppingBag,
  X,
  MoveUpLeft,
  Gem,
  Loader2,
  ScrollText,
} from 'lucide-react';
import FloatingDock from '../common/FloatingDock';
import { UncleWahHeroBanner } from '../common/UncleWahHeroBanner';
import { ArchiveStatsCard } from '../common/ArchiveStatsCard';
import { BrandPatternBackground } from '../layout/BrandPatternBackground';

export const ProductsPage: React.FC = () => {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const {

    setActivePage,
    searchQuery,
    setSearchQuery,
    selectedCategoryFilter,
    selectedGovernorateFilter,
    selectedHandmadeOnly,
    selectedPriceMin,
    selectedPriceMax,
    selectedSort,
    categories,
  } = useApp();

  const [catalogProducts, setCatalogProducts] = useState<Product[]>([]);
  const [catalogTotal, setCatalogTotal] = useState(0);
  const [catalogPage, setCatalogPage] = useState(1);
  const [catalogTotalPages, setCatalogTotalPages] = useState(0);
  const [isCatalogLoading, setIsCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState('');
  const [retryCatalogRequest, setRetryCatalogRequest] = useState(0);
  const [debouncedSearch, setDebouncedSearch] = useState(searchQuery);

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedSearch(searchQuery.trim()), 300);
    return () => window.clearTimeout(timeout);
  }, [searchQuery]);

  useEffect(() => {
    setCatalogPage(1);
  }, [
    debouncedSearch,
    selectedCategoryFilter,
    selectedGovernorateFilter,
    selectedHandmadeOnly,
    selectedPriceMin,
    selectedPriceMax,
    selectedSort,
  ]);

  useEffect(() => {
    let isCurrent = true;
    setIsCatalogLoading(true);
    setCatalogError('');

    api.getPublicProductsPage({
      categoryId: selectedCategoryFilter,
      governorate: selectedGovernorateFilter,
      minPrice: selectedPriceMin ?? undefined,
      maxPrice: selectedPriceMax ?? undefined,
      search: debouncedSearch,
      handmadeOnly: selectedHandmadeOnly,
      sortBy: selectedSort === 'price-asc'
        ? 'price-low'
        : selectedSort === 'price-desc'
          ? 'price-high'
          : selectedSort,
      page: catalogPage,
      limit: 24,
    }).then((result) => {
      if (!isCurrent) return;
      setCatalogProducts(result.products);
      setCatalogTotal(result.total);
      setCatalogTotalPages(result.totalPages);
    }).catch((error: unknown) => {
      if (!isCurrent) return;
      setCatalogProducts([]);
      setCatalogTotal(0);
      setCatalogTotalPages(0);
      setCatalogError(error instanceof Error ? error.message : 'تعذر تحميل المنتجات');
    }).finally(() => {
      if (isCurrent) setIsCatalogLoading(false);
    });

    return () => {
      isCurrent = false;
    };
  }, [
    catalogPage,
    debouncedSearch,
    retryCatalogRequest,
    selectedCategoryFilter,
    selectedGovernorateFilter,
    selectedHandmadeOnly,
    selectedPriceMin,
    selectedPriceMax,
    selectedSort,
  ]);

  const approvedCount = catalogTotal;

  return (
    <>
      <BrandPatternBackground />

    <main
      dir="rtl"
      className="
        min-h-screen
        overflow-x-hidden
        bg-cream
        text-espresso
        transition-colors
        duration-500

        dark:bg-espresso-900
        dark:text-cream
      "
    >
      
      <FloatingDock count={catalogTotal} label="منتج يدوي" />

      {/* =====================================================
          DECORATIVE BACKGROUND
      ===================================================== */}

      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div
          className="
            absolute
            -right-[260px]
            top-[18%]
            h-[600px]
            w-[600px]
            rounded-full
            border
            border-primary/[0.07]

            dark:border-[#C99444]/[0.06]
          "
        />

        <div
          className="
            absolute
            -left-[300px]
            top-[55%]
            h-[700px]
            w-[700px]
            rounded-full
            border
            border-primary/[0.05]
            dark:border-[#C99444]/[0.05]
          "
        />

        <div
          className="
            absolute
            right-[15%]
            top-[42%]
            h-2
            w-2
            rounded-full
            bg-primary/30
            dark:bg-[#C99444]/30
          "
        />
      </div>

      {/* =====================================================
          HEADER
      ===================================================== */}

      {/* =====================================================
          BREADCRUMB SUB-BAR
      ===================================================== */}

      <nav
        aria-label="مسار التصفح"
        className="
          relative
          z-40
          border-b
          border-black/[0.06]
          bg-cream/70
          backdrop-blur-md
          dark:border-white/[0.06]
          dark:bg-espresso-900/70
        "
      >
        <div
          className="
            mx-auto
            flex
            h-11
            sm:h-14
            max-w-[1700px]
            items-center
            justify-between
            px-4
            sm:px-8
            lg:px-12
            xl:px-16
          "
        >
          {/* Home */}
          <button
            type="button"
            onClick={() => setActivePage('home')}
            className="
              group
              flex
              items-center
              gap-2
              text-xs
              font-bold
              transition-colors
              hover:text-primary dark:text-primary-hover
              dark:hover:text-primary dark:text-primary-hover
              cursor-pointer
              min-h-[38px]
            "
          >
            <span
              className="
                flex
                h-7
                w-7
                items-center
                justify-center
                rounded-full
                border
                border-black/10
                transition-colors
                group-hover:bg-espresso
                group-hover:text-white
                dark:border-white/10
                dark:group-hover:bg-white
                dark:group-hover:text-black
              "
            >
              <ArrowLeft
                size={13}
                className="transition-transform group-hover:-translate-x-0.5"
              />
            </span>
            <span className="text-[11px] sm:text-xs">الرئيسية</span>
          </button>



          {/* Categories */}
          <button
            type="button"
            onClick={() => setActivePage('categories')}
            className="
              group
              flex
              items-center
              gap-1.5
              rounded-full
              border
              border-black/10
              px-2.5
              py-1
              text-[10px]
              font-bold
              transition-colors
              hover:bg-espresso
              hover:text-white
              dark:border-white/10
              dark:hover:bg-white
              dark:hover:text-black
              sm:px-3.5
              sm:py-1.5
              sm:text-xs
              cursor-pointer
              min-h-[34px]
            "
          >
            <span>التصنيفات</span>
            <ArrowUpLeft
              size={12}
              className="transition-transform group-hover:-translate-x-0.5"
            />
          </button>
        </div>
      </nav>

      {/* =====================================================
          INTRO / HERO
      ===================================================== */}

      <section className="relative z-10">
        <div
          className="
            mx-auto
            max-w-[1700px]
            px-4
            pb-6
            pt-6

            sm:px-8
            sm:pb-14
            sm:pt-14

            lg:px-12
            lg:pb-16
            lg:pt-20

            xl:px-16
          "
        >
          <div
            className="
              grid
              gap-7

              lg:grid-cols-[1fr_420px]
              lg:items-end
              lg:gap-20
            "
          >
            {/* Main title */}

            <div>
              <div
                className="
                  mb-5
                  flex
                  items-center
                  gap-3
                  text-[9px]
                  font-black
                  tracking-[0.28em]
                  text-primary dark:text-primary-hover

                  dark:text-primary dark:text-primary-hover
                "
              >
              </div>

              <h1
                className="
                  max-w-6xl
                  font-black
                  text-3xl
                  sm:text-7xl
                  lg:text-[8rem]
                  xl:text-[9.5rem]
                  leading-[0.92]
                  tracking-tight
                "
              >
                من إيد
                <br />

                <span
                  className="
                    mr-3
                    sm:mr-6
                    lg:mr-16
                    text-primary dark:text-primary-hover

                    dark:text-primary dark:text-primary-hover
                  "
                >
                  الصعيد
                </span>
              </h1>

              <div
                className="
                  mt-5
                  grid
                  max-w-3xl
                  gap-7

                  sm:grid-cols-[90px_1fr]
                "
              >
                <div className="hidden sm:block"> 
                </div>

                <p
                  className="
                    max-w-2xl
                    text-sm
                    font-medium
                    leading-7
                    text-black/55
                    dark:text-white/55
                    sm:text-base
                    sm:leading-9
                  "
                >
                  حاجات أصلية بتحكي عن المكان،
                  وصنعة اتنقلت من جيل لجيل.
                  شوف الفخار والكليم والتلي
                  والخوص وكل حاجة معمولة بإيد
                  ناس من قلب الصعيد.
                </p>
              </div>
            </div>

            {/* Side information */}

            <ArchiveStatsCard
              eyebrow="THE COLLECTION"
              icon={Gem}
              stats={[
                { value: approvedCount, label: <>قطعة متاحة<br />ومعتمدة</> },
                { value: categories.length, label: <>تصنيف<br />تراثي</> },
              ]}
              footer="أصالة • حرفة • حكاية"
            />
          </div>
        </div>
      </section>

      {/* UNCLE WAH HERO BANNER - MASTER OF MARKETPLACE */}
      <div       className="relative z-20 mx-auto max-w-[1700px] px-4 sm:px-8 lg:px-12 xl:px-16 -mt-4 mb-6 sm:mb-8">
        <UncleWahHeroBanner
          doorTitle="سوق وه من إيد الصانع لبيتك على طول"
          doorBadge="باب سوق وه"
          mascotSrc="/mascot/pro.png"
          mascotRole="عم وه تاجر الصنعة والبركة"
          quote="عم وه وهو بيتمشى في أسواق وورش الصعيد.. لقى المنتجات الخطيرة دي! كلها شغل إيد أصيل 100% من إيد شيوخ الصنعة لدارك، جمعتها لكم عشان تاخدوا الأصلي بسعر أمانة وبدون وسيط."
          statsText={`${approvedCount} قطعة أصيلة معروضة`}
          actionText="تصفح التصنيفات"
          onAction={() => setActivePage('categories')}
        />
      </div>

      {/* =====================================================
          SEARCH EXPERIENCE
      ===================================================== */}

      <section
        className="
          relative
          z-30
          mx-auto
          max-w-[1700px]
          px-4

          sm:px-8

          lg:px-12

          xl:px-16
        "
      >
        <div
          className="
            relative
            overflow-hidden
            rounded-2xl sm:rounded-[2rem]
            border
            border-black/[0.08]
            bg-espresso
            p-4
            text-white

            dark:border-white/[0.08]

            sm:p-7

            lg:p-8
          "
        >
          {/* decorative circles */}

          <div
            className="
              pointer-events-none
              absolute
              -left-24
              -top-24
              h-64
              w-64
              rounded-full
              border
              border-white/[0.08]
            "
          />

          <div
            className="
              pointer-events-none
              absolute
              -bottom-32
              right-[30%]
              h-72
              w-72
              rounded-full
              border
              border-white/[0.05]
            "
          />

          <div
            className="
              relative
              grid
              grid-cols-[1fr_auto]
              gap-3
              sm:gap-5

              lg:grid-cols-[auto_1fr_auto]
              lg:items-center
            "
          >
            {/* Search label */}

            <div className="col-span-2 flex items-center gap-3 lg:col-span-1 sm:gap-4">
              <div
                className="
                  flex
                  h-10
                  w-10
                  shrink-0
                  items-center
                  justify-center
                  rounded-xl sm:rounded-2xl
                  bg-white/10
                "
              >
                <Search size={16} />
              </div>

              <div>
                <div className="text-[8px] sm:text-[9px] font-black tracking-[0.2em] text-white/40">
                  SEARCH THE ARCHIVE
                </div>

                <div className="mt-0.5 text-xs sm:text-sm font-black">
                  دور على حكايتك
                </div>
              </div>
            </div>

            {/* Search */}

            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) =>
                  setSearchQuery(e.target.value)
                }
                placeholder="فخار قنا، كليم أخميم، تلي أسيوط..."
                className="
                  h-12 sm:h-16
                  w-full
                  rounded-2xl
                  border
                  border-white/10
                  bg-white/[0.07]
                  px-3 sm:px-6
                  pl-9 sm:pl-14
                  text-xs sm:text-sm
                  font-medium
                  text-white
                  outline-none
                  transition-all

                  placeholder:text-white/30

                  focus:border-[#C99444]/50
                  focus:bg-white/[0.1]

                "
              />

              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="
                    absolute
                    left-1.5 sm:left-3
                    top-1/2
                    flex
                    -translate-y-1/2
                    items-center
                    justify-center
                    rounded-full
                    p-2
                    text-white/50
                    transition
                    hover:bg-white/10
                    hover:text-white

                    cursor-pointer
                  "
                >
                  <X size={15} />
                </button>
              ) : (
                <Search
                  size={16}
                  className="
                    absolute
                    left-3 sm:left-5
                    top-1/2
                    -translate-y-1/2
                    text-white/30
                  "
                />
              )}
            </div>

            {/* Count */}

            <div
              className="
                flex
                h-12 sm:h-16
                items-center
                justify-center
                gap-3
                rounded-2xl
                bg-[#C99444]
                px-3 sm:px-6
                text-black

                sm:h-16
              "
            >
              <ShoppingBag size={15} />

              <span className="text-xs font-black">
                {approvedCount} منتج
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================
          FILTERS
      ===================================================== */}

      <section
        className="
          relative
          z-20
          mx-auto
          max-w-[1700px]
          px-4
          pt-10

          sm:px-8
          sm:pt-12

          lg:px-12

          xl:px-16
        "
      >
        <div
          className="
            mb-6
            flex
            items-center
            justify-between
          "
        >
          <div className="flex items-center gap-3">
            <ScrollText
              size={16}
              className="
                text-primary dark:text-primary-hover

                dark:text-primary dark:text-primary-hover
              "
            />

            <span className="text-xs font-black">
              شوف المجموعة
            </span>
          </div>

          <div
            className="
              hidden
              items-center
              gap-2
              text-[9px]
              font-bold
              text-black/35

              dark:text-white/30

              sm:flex
            "
          >
            <MapPin
              size={12}
              className="
                text-primary dark:text-primary-hover

                dark:text-primary dark:text-primary-hover
              "
            />

            <span>
              من قلب الصعيد
            </span>
          </div>
        </div>

        <ProductFilters />
      </section>

      {/* =====================================================
          PRODUCTS
      ===================================================== */}

      <section
        className="
          relative
          z-10
          mx-auto
          max-w-[1700px]
          px-4
          pb-24
          pt-8

          sm:px-8
          sm:pb-28
          sm:pt-10

          lg:px-12
          lg:pb-36

          xl:px-16
        "
      >
        {/* section heading */}

        <div
          className="
            mb-7 sm:mb-10
            flex
            flex-col
            gap-5

            sm:flex-row
            sm:items-end
            sm:justify-between
          "
        >
          <div>
            <div
              className="
                mb-3
                text-[9px]
                font-black
                tracking-[0.25em]
                text-primary dark:text-primary-hover

                dark:text-primary dark:text-primary-hover
              "
            >
              HANDPICKED COLLECTION
            </div>

            <h2
              className="
                text-2xl
                font-black
                tracking-[-0.05em]

                sm:text-4xl
              "
            >
              القطع اللي بتحكي
            </h2>
          </div>

          <div
            className="
              max-w-sm
              text-xs
              font-medium
              leading-6
              text-black/40

              dark:text-white/35
            "
          >
            كل قطعة هنا ليها قصة،
            وصانع،
            ومكان يستاهل يتعرف.
          </div>
        </div>

        <div id="catalog-results">
          {catalogError ? (
            <div role="alert" className="rounded-2xl border border-red-500/20 bg-red-500/5 p-6 text-center">
              <p className="font-bold text-red-700 dark:text-red-300">{catalogError}</p>
              <button
                type="button"
                onClick={() => setRetryCatalogRequest((attempt) => attempt + 1)}
                className="mt-4 rounded-xl bg-espresso px-5 py-3 text-sm font-bold text-white dark:bg-primary"
              >
                حاول تاني
              </button>
            </div>
          ) : isCatalogLoading ? (
            <div role="status" className="flex items-center justify-center gap-3 py-16 text-sm font-bold text-espresso/70 dark:text-cream/70">
              <Loader2 className="h-5 w-5 animate-spin" />
              بنحمّل المنتجات...
            </div>
          ) : (
            <>
              <ProductGrid customProducts={catalogProducts} totalCount={catalogTotal} />
              {catalogTotalPages > 1 && (
                <nav aria-label="صفحات المنتجات" className="mt-10 flex items-center justify-center gap-4">
                  <button
                    type="button"
                    disabled={catalogPage <= 1}
                    onClick={() => setCatalogPage((page) => page - 1)}
                    className="rounded-xl border border-espresso/15 px-4 py-2 text-sm font-bold transition hover:bg-espresso/5 disabled:cursor-not-allowed disabled:opacity-40 dark:border-cream/15 dark:hover:bg-white/5"
                  >
                    السابق
                  </button>
                  <span className="text-sm font-bold" aria-live="polite">
                    صفحة {formatArabicNumber(catalogPage)} من {formatArabicNumber(catalogTotalPages)}
                  </span>
                  <button
                    type="button"
                    disabled={catalogPage >= catalogTotalPages}
                    onClick={() => setCatalogPage((page) => page + 1)}
                    className="rounded-xl border border-espresso/15 px-4 py-2 text-sm font-bold transition hover:bg-espresso/5 disabled:cursor-not-allowed disabled:opacity-40 dark:border-cream/15 dark:hover:bg-white/5"
                  >
                    التالي
                  </button>
                </nav>
              )}
            </>
          )}
        </div>
      </section>

      <div className="h-20 sm:h-12" />
    </main>
    </>);
};

export default ProductsPage;