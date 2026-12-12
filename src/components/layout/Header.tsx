import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { PAGE_ROUTES, useApp } from '../../context/AppContext';
import type { ActivePage } from '../../types';
import { formatArabicBadgeCount } from '../../utils/arabicNumbers';
import {
  Menu,
  Search,
  Sun,
  Moon,
  Heart,
  ShoppingBag,
  MessageCircle,
  Package,
  ClipboardList,
  LayoutDashboard,
  Sparkles,
  Store,
  ShieldCheck,
  AlertTriangle,
  Calendar,
  Landmark,
  Users,
  UtensilsCrossed,
  Compass,
  Layers,
  Headphones,
  HomeIcon,
  Film,
  Flame,
} from 'lucide-react';

// Re-export constants & types for full backward compatibility
export type {
  NotificationItem,
  NotificationCenterProps,
  HeaderProps,
  PortalPreviewItem,
} from './header/headerConstants';
export { WAH_PORTALS_PREVIEW } from './header/headerConstants';
export { NotificationCenter } from './header/NotificationCenter';

import { NotificationCenter } from './header/NotificationCenter';
import { HeaderSearchModal } from './header/HeaderSearchModal';
import { HeaderUserMenu, MobileUserMenu } from './header/HeaderUserMenu';
import { DesktopSignatureBar } from './header/DesktopSignatureBar';
import { MobileNavDrawer } from './header/MobileNavDrawer';
import type { HeaderProps } from './header/headerConstants';

/* =========================================================
   HEADER COMPONENT
   ========================================================= */

export const Header: React.FC<HeaderProps> = ({ className = '' }) => {
  const {
    activePage,
    setActivePage,
    cartCount,
    setIsCartDrawerOpen,
    favorites,
    isAuthenticated,
    currentRole,
    currentUser,
    setShowIntroVideo,
    theme,
    toggleTheme,
    chatUnreadCount,
    isAuthModalOpen,
  } = useApp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOverlayOpen, setSearchOverlayOpen] = useState(false);
  const [hoveredPortalId, setHoveredPortalId] = useState<string | null>(null);

  const isAdmin = currentRole === 'admin' || currentUser?.role === 'admin';
  const isSeller = currentRole === 'seller' || currentUser?.role === 'seller';
  const isShopBlockedStaff = isSeller || isAdmin;

  // Lock body scroll when mobile drawer or search is active (without clobbering AuthModal lock)
  useEffect(() => {
    if (mobileMenuOpen || searchOverlayOpen) {
      document.body.style.overflow = 'hidden';
    } else if (!isAuthModalOpen) {
      document.body.style.overflow = '';
    }
    return () => {
      if (!document.getElementById('auth-modal-backdrop')) {
        document.body.style.overflow = '';
      }
    };
  }, [mobileMenuOpen, searchOverlayOpen, isAuthModalOpen]);

  // Handle escape key
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
        setSearchOverlayOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  const navigate = useCallback(
    (page: string) => {
      const cleanPage = page.startsWith('/') ? page.slice(1) : page;
      if (cleanPage === 'intro' || cleanPage === 'film') {
        setShowIntroVideo(true);
        try {
          if (window.location.pathname !== '/film') {
            window.history.pushState({ page: 'intro' }, '', '/film');
          }
        } catch { }
      } else {
        setActivePage(cleanPage as ActivePage);
      }
      setMobileMenuOpen(false);
    },
    [setActivePage, setShowIntroVideo]
  );

  const navigateFromLink = useCallback(
    (event: React.MouseEvent<HTMLAnchorElement>, page: string) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      event.preventDefault();
      navigate(page);
    },
    [navigate]
  );

  const handleFavoritesClick = useCallback(() => {
    navigate('favorites');
  }, [navigate]);

  const roleNavLinks = useMemo(() => {
    if (isSeller) {
      return [
        { id: 'seller-dashboard', label: 'لوحة التحكم', icon: LayoutDashboard },
        { id: 'seller-products', label: 'منتجاتي', icon: Package },
        { id: 'seller-inventory', label: 'المخزون', icon: Store },
        { id: 'seller-analytics', label: 'الإحصائيات', icon: Sparkles },
        { id: 'buyer-account', label: 'الملف الشخصي', icon: Users },
      ];
    }

    if (isAdmin) {
      return [
        { id: 'admin-dashboard', label: 'لوحة التحكم', icon: LayoutDashboard },
        { id: 'admin-buyers', label: 'المشترين', icon: Users },
        { id: 'admin-products', label: 'المنتجات', icon: Package },
        { id: 'admin-sellers', label: 'البائعين', icon: Store },
        { id: 'admin-orders', label: 'الطلبات', icon: ClipboardList },
        { id: 'admin-reports', label: 'البلاغات والشكاوى', icon: AlertTriangle },
        { id: 'admin-audit-logs', label: 'سجل النشاط', icon: ShieldCheck },
      ];
    }

    const links: any[] = [
      { id: 'home', label: 'الرئيسية', shortLabel: 'الرئيسية' },
      { id: 'products', label: 'المنتجات', shortLabel: 'المنتجات' },
      { id: 'map', label: 'محافظات الصعيد', shortLabel: 'خريطة الصعيد', icon: Compass, isNew: true },
      { id: 'places', label: 'المعالم والآثار', shortLabel: 'المعالم والآثار', icon: Landmark },
      { id: 'people', label: 'أعلام ورموز الصعيد', shortLabel: 'أعلام الصعيد', icon: Users },
      { id: 'food', label: 'طعم الصعيد (المطبخ الأصيل)', shortLabel: 'طعم الصعيد', icon: UtensilsCrossed },
      { id: 'events', label: 'مواسم وليالي الصعيد', shortLabel: 'ليالي ومواسم', icon: Calendar },
      { id: 'reels', label: 'ريلز وه', shortLabel: 'ريلز وه', isNew: true, icon: Film },
      { id: 'intro', label: 'فيلم وه التوثيقي', shortLabel: 'فيلم وه', icon: Film, isNew: true },
      { id: 'sellers', label: 'شيوخ الصنعة والورش', shortLabel: 'ورش الصنعة', icon: Store },
      { id: 'categories', label: 'التصنيفات التراثية', shortLabel: 'التصنيفات', icon: Layers },
      { id: 'quize', label: 'انت صعيدى ؟ (لعبة اللهجة)', shortLabel: 'انت صعيدى؟', isNew: true, icon: Flame },
      { id: 'help', label: 'مضايفة وه (المساعدة والتواصل)', shortLabel: 'المساعدة', icon: Headphones },
    ];

    if (isAuthenticated && currentRole === 'buyer') {
      links.push({ id: 'cart', label: 'السلة' });
      links.push({ id: 'orders', label: 'طلباتي' });
    }

    return links;
  }, [currentRole, isAuthenticated, isSeller, isAdmin]);

  const portalLinks = useMemo(() => {
    return roleNavLinks.filter(
      (link: any) =>
        link.id !== 'home' &&
        link.id !== 'products' &&
        link.id !== 'cart' &&
        link.id !== 'orders' &&
        link.id !== 'buyer-account' &&
        link.id !== 'intro'
    );
  }, [roleNavLinks]);

  const splitHalf = Math.ceil(portalLinks.length / 2);
  const rightPortals = portalLinks.slice(0, splitHalf);
  const leftPortals = portalLinks.slice(splitHalf);

  const mobileNavCategories = useMemo(() => {
    const categories = isSeller
      ? [
        {
          id: 'seller-main',
          title: 'إدارة الورشة',
          description: 'لوحة التحكم وإعدادات الورشة',
          icon: Store,
          items: ['seller-dashboard', 'buyer-account'],
        },
        {
          id: 'seller-products',
          title: 'المنتجات والمخزون',
          description: 'إدارة منتجاتك ومتابعة المخزون',
          icon: Package,
          items: ['seller-products', 'seller-inventory'],
        },
        {
          id: 'seller-performance',
          title: 'الأداء',
          description: 'إحصائيات الورشة',
          icon: ClipboardList,
          items: ['seller-analytics'],
        },
      ]
      : isAdmin
        ? [
          {
            id: 'admin-main',
            title: 'الإدارة الرئيسية',
            description: 'لوحة التحكم والمستخدمون',
            icon: LayoutDashboard,
            items: ['admin-dashboard', 'admin-buyers'],
          },
          {
            id: 'admin-market',
            title: 'إدارة السوق',
            description: 'المنتجات والبائعون والطلبات',
            icon: Store,
            items: ['admin-products', 'admin-sellers', 'admin-orders'],
          },
          {
            id: 'admin-system',
            title: 'إدارة النظام',
            description: 'البلاغات وسجل النشاط',
            icon: ShieldCheck,
            items: ['admin-reports', 'admin-audit-logs'],
          },
        ]
        : [
          {
            id: 'main',
            title: 'الرئيسية والسوق',
            description: 'ابدأ رحلتك في منصة وَه',
            icon: HomeIcon,
            items: ['home', 'products', 'cart', 'orders'],
          },
          {
            id: 'discover',
            title: 'اكتشف الصعيد',
            description: 'المحافظات والأماكن والشخصيات',
            icon: Compass,
            items: ['map', 'places', 'people'],
          },
          {
            id: 'heritage',
            title: 'تراث وحكايات الصعيد',
            description: 'الأكل والمواسم والحكايات والصور',
            icon: Landmark,
            items: ['food', 'events', 'reels', 'intro'],
          },
          {
            id: 'wah-market',
            title: 'سوق وَه',
            description: 'الحرفيون والمنتجات التراثية',
            icon: ShoppingBag,
            items: ['sellers', 'categories'],
          },
          {
            id: 'help',
            title: 'المساعدة والتواصل',
            description: 'تواصل معنا واطلب مساعدة في أي وقت',
            icon: Headphones,
            items: ['quize', 'help'],
          },
        ];

    return categories
      .map((category) => ({
        ...category,
        links: roleNavLinks.filter((link: any) =>
          category.items.includes(link.id)
        ),
      }))
      .filter((category) => category.links.length > 0);
  }, [roleNavLinks, isSeller, isAdmin]);

  const isDark = theme === 'dark';
  const mainText = isDark ? '#FFF9EE' : '#3B1E0E';
  const secondaryText = isDark ? '#D6C6B1' : '#8C6F53';
  const borderColor = isDark ? '#6B3A1F' : '#E0C79B';
  const hoverBg = isDark ? 'rgba(74, 39, 21, 0.45)' : 'rgba(248, 235, 215, 0.7)';

  return (
    <>
      <header
        dir="rtl"
        className={`sticky top-0 z-[100] w-full overflow-visible backdrop-blur-2xl transition-colors duration-500 shadow-sm ${className}`}
        style={{
          backgroundColor: isDark
            ? 'rgba(27, 16, 9, 0.95)'
            : 'rgba(255, 249, 238, 0.95)',
          color: mainText,
          borderBottom: `1px solid ${borderColor}`,
        }}
      >
        {/* =========================================================
            1. TOP BAR (البار العلوي الرفيع)
            ========================================================= */}
        <div className="hidden lg:block border-b" style={{ borderColor }}>
          <div className="mx-auto flex h-9 max-w-[1600px] items-center justify-between px-6 lg:px-12">
            <div
              className="flex items-center gap-2 text-xs font-bold"
              style={{ color: secondaryText }}
            >
              <Sparkles size={13} className="text-primary dark:text-primary-hover" />
              <span className="truncate">
                من قلب الصعيد... حكاية بتبدأ
              </span>
            </div>

            <div
              className="flex items-center gap-5 text-xs font-bold"
              style={{ color: secondaryText }}
            >
              <span>أصالة</span>
              <span>•</span>
              <span>حرفة</span>
              <span>•</span>
              <span>حكاية</span>
            </div>
          </div>
        </div>

        {/* =========================================================
            2. DESKTOP MAIN ROW (نظام الكمبيوتر الأصلي المتوازن)
            ========================================================= */}
        <div className="hidden lg:flex relative mx-auto max-w-[1600px] h-[78px] items-center justify-between px-8 xl:px-12">
          {/* Start Actions / Nav Links */}
          <div className="flex items-center gap-6">
            <a
              href={PAGE_ROUTES.home}
              onClick={(event) => navigateFromLink(event, 'home')}
              className="whitespace-nowrap text-sm font-black transition-colors cursor-pointer"
              style={{
                color: activePage === 'home' ? (isDark ? '#C99444' : '#6B3A1F') : mainText,
              }}
            >
              الرئيسية
            </a>

            <a
              href={PAGE_ROUTES.products}
              onClick={(event) => navigateFromLink(event, 'products')}
              className="whitespace-nowrap text-sm font-black transition-colors cursor-pointer"
              style={{
                color: activePage === 'products' ? (isDark ? '#C99444' : '#6B3A1F') : mainText,
              }}
            >
              المنتجات
            </a>

            <a
              href={PAGE_ROUTES.map}
              onClick={(event) => navigateFromLink(event, 'map')}
              className="flex items-center gap-1.5 whitespace-nowrap text-sm font-black transition-colors cursor-pointer"
              style={{
                color: activePage === 'map' ? (isDark ? '#C99444' : '#6B3A1F') : mainText,
              }}
            >
              محافظات الصعيد
            </a>
          </div>

          {/* End Actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchOverlayOpen(true)}
              aria-label="بحث"
              title="بحث"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-all hover:scale-105 active:scale-95 cursor-pointer"
              style={{ backgroundColor: hoverBg, color: mainText }}
            >
              <Search size={18} />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="المظهر"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-all hover:scale-105 active:scale-95 cursor-pointer"
              style={{ backgroundColor: hoverBg, color: mainText }}
            >
              {isDark ? <Sun size={18} className="text-primary dark:text-primary-hover" /> : <Moon size={18} />}
            </button>

            {!isShopBlockedStaff && (
              <button
                type="button"
                onClick={handleFavoritesClick}
                aria-label="المفضلة"
                title="المفضلة"
                className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-all hover:scale-105 active:scale-95 cursor-pointer"
                style={{ backgroundColor: hoverBg, color: mainText }}
              >
                <Heart size={18} />
                {favorites.length > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-black leading-none bg-primary text-white wah-num">
                    {formatArabicBadgeCount(favorites.length)}
                  </span>
                )}
              </button>
            )}

            {isAuthenticated && (
              <button
                type="button"
                onClick={() => navigate('messages')}
                aria-label="الرسائل"
                className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-all hover:scale-105 active:scale-95 cursor-pointer"
                style={{ backgroundColor: hoverBg, color: mainText }}
              >
                <MessageCircle size={18} />
                {chatUnreadCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-black leading-none bg-primary text-white wah-num">
                    {formatArabicBadgeCount(chatUnreadCount)}
                  </span>
                )}
              </button>
            )}

            {isAuthenticated && (
              <NotificationCenter
                isDark={isDark}
                mainText={mainText}
                secondaryText={secondaryText}
                borderColor={borderColor}
                hoverBg={hoverBg}
              />
            )}

            {!isShopBlockedStaff && (
              <button
                type="button"
                onClick={() => setIsCartDrawerOpen(true)}
                aria-label="السلة"
                className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-all hover:scale-105 active:scale-95 cursor-pointer"
                style={{ backgroundColor: hoverBg, color: mainText }}
              >
                <ShoppingBag size={18} />
                {cartCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-black leading-none bg-primary text-white wah-num">
                    {formatArabicBadgeCount(cartCount)}
                  </span>
                )}
              </button>
            )}

            <HeaderUserMenu
              isDark={isDark}
              mainText={mainText}
              secondaryText={secondaryText}
              borderColor={borderColor}
              hoverBg={hoverBg}
              navigateFromLink={navigateFromLink}
              navigate={navigate}
            />
          </div>
        </div>

        {/* =========================================================
            3. MOBILE MAIN ROW (يمين وشمال + اللوجو المتدلي في المنتصف)
            ========================================================= */}
        <div className="flex lg:hidden relative mx-auto max-w-[1600px] h-16 sm:h-20 items-center justify-between px-3 sm:px-6 overflow-visible">
          {/* الجانب الأيمن: القائمة والمظهر والبحث */}
          <div className="flex items-center gap-1.5 z-20">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="القائمة"
              title="القائمة"
              className="flex h-11 w-11 items-center justify-center rounded-full cursor-pointer touch-manipulation active:scale-95"
              style={{ backgroundColor: hoverBg, color: mainText }}
            >
              <Menu size={18} className="text-primary dark:text-primary-hover" />
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="تغيير المظهر"
              title="تغيير المظهر"
              className="flex h-11 w-11 items-center justify-center rounded-full cursor-pointer touch-manipulation transition-transform active:scale-95"
              style={{ backgroundColor: hoverBg, color: mainText }}
            >
              {isDark ? <Sun size={18} className="text-primary dark:text-primary-hover" /> : <Moon size={18} />}
            </button>

            <button
              type="button"
              onClick={() => setSearchOverlayOpen(true)}
              aria-label="البحث"
              title="البحث"
              className="flex h-11 w-11 items-center justify-center rounded-full cursor-pointer touch-manipulation active:scale-95"
              style={{ backgroundColor: hoverBg, color: mainText }}
            >
              <Search size={18} />
            </button>
          </div>

          {/* اللوجو في منتصف الهيدر تماماً */}
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-30 pointer-events-auto select-none">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="group flex flex-col items-center justify-center focus:outline-none cursor-pointer transition-transform active:scale-95"
            >
              <img
                src="https://res.cloudinary.com/kuana1nl/image/upload/v1790728559/looooooooogo.png"
                alt="وه"
                draggable={false}
                className="
                  block
                  h-14 w-auto max-w-[84px]
                  xs:h-16 xs:max-w-[100px]
                  sm:h-18 sm:max-w-[132px]
                  object-contain
                  transition-all duration-300
                  group-hover:scale-105
                  drop-shadow-md
                "
              />
            </button>
          </div>

          {/* الجانب الأيسر: المفضلة والإشعارات والمستخدم */}
          <div className="relative flex items-center gap-1 sm:gap-1.5 z-50">
            {!isShopBlockedStaff && (
              <button
                type="button"
                onClick={handleFavoritesClick}
                aria-label="المفضلة"
                title="المفضلة"
                className="relative flex h-10 w-10 items-center justify-center rounded-full cursor-pointer touch-manipulation transition-transform active:scale-95"
                style={{ backgroundColor: hoverBg, color: mainText }}
              >
                <Heart size={18} />
                {favorites.length > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-black leading-none bg-primary text-white wah-num">
                    {formatArabicBadgeCount(favorites.length)}
                  </span>
                )}
              </button>
            )}

            {isAuthenticated && (
              <NotificationCenter
                isDark={isDark}
                mainText={mainText}
                secondaryText={secondaryText}
                borderColor={borderColor}
                hoverBg={hoverBg}
              />
            )}

            <MobileUserMenu
              isDark={isDark}
              mainText={mainText}
              secondaryText={secondaryText}
              borderColor={borderColor}
              hoverBg={hoverBg}
              navigateFromLink={navigateFromLink}
              navigate={navigate}
            />
          </div>
        </div>

        {/* =========================================================
            4. DESKTOP SIGNATURE BAR (البار التراثي الأصلي للكمبيوتر باللوجو المتدلي القديم)
            ========================================================= */}
        <DesktopSignatureBar
          rightPortals={rightPortals}
          leftPortals={leftPortals}
          activePage={activePage}
          isDark={isDark}
          secondaryText={secondaryText}
          hoveredPortalId={hoveredPortalId}
          setHoveredPortalId={setHoveredPortalId}
          navigateFromLink={navigateFromLink}
          navigate={navigate}
        />
      </header>

      {/* =========================================================
          SEARCH OVERLAY MODAL
          ========================================================= */}
      <HeaderSearchModal
        isOpen={searchOverlayOpen}
        onClose={() => setSearchOverlayOpen(false)}
        isDark={isDark}
        mainText={mainText}
        secondaryText={secondaryText}
        borderColor={borderColor}
        hoverBg={hoverBg}
      />

      {/* =========================================================
          MOBILE SLIDE DRAWER
          ========================================================= */}
      <MobileNavDrawer
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        isDark={isDark}
        mainText={mainText}
        secondaryText={secondaryText}
        borderColor={borderColor}
        hoverBg={hoverBg}
        mobileNavCategories={mobileNavCategories}
        activePage={activePage}
        navigateFromLink={navigateFromLink}
        navigate={navigate}
      />
    </>
  );
};

export default Header;
