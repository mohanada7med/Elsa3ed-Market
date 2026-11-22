import React, { useRef, useEffect, useState, useMemo } from 'react';
import { PAGE_ROUTES, useApp } from '../../../context/AppContext';
import type { ActivePage } from '../../../types';
import { formatArabicBadgeCount } from '../../../utils/arabicNumbers';
import {
  ChevronDown,
  LogOut,
  LayoutDashboard,
  Package,
  Store,
  Users,
  ClipboardList,
  Layers,
  AlertTriangle,
  ShieldCheck,
  Bell,
  UserCircle,
  MessageCircle,
  Heart,
  Sparkles,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export interface HeaderUserMenuProps {
  isDark: boolean;
  mainText: string;
  secondaryText: string;
  borderColor: string;
  hoverBg: string;
  navigateFromLink: (event: React.MouseEvent<HTMLAnchorElement>, page: string) => void;
  navigate: (page: string) => void;
}

export function useProfileNavigation() {
  const {
    currentUser,
    currentRole,
    unreadNotificationsCount,
    chatUnreadCount,
    favorites,
  } = useApp();

  const isAdmin = currentRole === 'admin' || currentUser?.role === 'admin';
  const isSeller = currentRole === 'seller' || currentUser?.role === 'seller';

  const getAccountPage = (): ActivePage => {
    if (isAdmin) return 'admin-dashboard';
    if (isSeller) return 'seller-dashboard';
    return 'buyer-account';
  };

  const profileMenuItems = useMemo(() => {
    if (isAdmin) {
      return [
        {
          id: 'admin-dashboard',
          label: 'لوحة التحكم العامة',
          icon: LayoutDashboard,
          badge: null,
        },
        {
          id: 'admin-products',
          label: 'إدارة المنتجات',
          icon: Package,
          badge: null,
        },
        {
          id: 'admin-sellers',
          label: 'إدارة الورش والبائعين',
          icon: Store,
          badge: null,
        },
        {
          id: 'admin-buyers',
          label: 'إدارة المستخدمين',
          icon: Users,
          badge: null,
        },
        {
          id: 'admin-orders',
          label: 'إدارة الطلبات',
          icon: ClipboardList,
          badge: null,
        },
        {
          id: 'admin-categories',
          label: 'التصنيفات التراثية',
          icon: Layers,
          badge: null,
        },
        {
          id: 'admin-reports',
          label: 'البلاغات والشكاوى',
          icon: AlertTriangle,
          badge: null,
        },
        {
          id: 'admin-audit-logs',
          label: 'سجل النشاط',
          icon: ShieldCheck,
          badge: null,
        },
        {
          id: 'notifications',
          label: 'مركز الإشعارات',
          icon: Bell,
          badge: unreadNotificationsCount > 0 ? formatArabicBadgeCount(unreadNotificationsCount) : null,
        },
        {
          id: 'buyer-account',
          label: 'الملف الشخصي',
          icon: UserCircle,
          badge: null,
        },
      ];
    }

    if (isSeller) {
      return [
        {
          id: 'seller-dashboard',
          label: 'لوحة تحكم الورشة',
          icon: LayoutDashboard,
          badge: null,
        },
        {
          id: 'seller-products',
          label: 'منتجات الورشة',
          icon: Package,
          badge: null,
        },
        {
          id: 'seller-inventory',
          label: 'المخزون',
          icon: Store,
          badge: null,
        },
        {
          id: 'seller-analytics',
          label: 'الأرباح والإحصائيات',
          icon: Sparkles,
          badge: null,
        },
        {
          id: 'messages',
          label: 'الدعم الفنى',
          icon: MessageCircle,
          badge: chatUnreadCount > 0 ? formatArabicBadgeCount(chatUnreadCount) : null,
        },
        {
          id: 'notifications',
          label: 'الإشعارات',
          icon: Bell,
          badge: unreadNotificationsCount > 0 ? formatArabicBadgeCount(unreadNotificationsCount) : null,
        },
        {
          id: 'buyer-account',
          label: 'الملف الشخصي',
          icon: UserCircle,
          badge: null,
        },
      ];
    }

    // Buyer / Regular User
    return [
      {
        id: 'buyer-account',
        label: 'الملف الشخصي',
        icon: UserCircle,
        badge: null,
      },
      {
        id: 'orders',
        label: 'طلباتي',
        icon: ClipboardList,
        badge: null,
      },
      {
        id: 'favorites',
        label: 'المفضلة',
        icon: Heart,
        badge: favorites.length > 0 ? formatArabicBadgeCount(favorites.length) : null,
      },
      {
        id: 'messages',
        label: ' الدعم الفنى',
        icon: MessageCircle,
        badge: chatUnreadCount > 0 ? formatArabicBadgeCount(chatUnreadCount) : null,
      },
      {
        id: 'notifications',
        label: 'الإشعارات',
        icon: Bell,
        badge: unreadNotificationsCount > 0 ? formatArabicBadgeCount(unreadNotificationsCount) : null,
      },
    ];
  }, [isAdmin, isSeller, unreadNotificationsCount, chatUnreadCount, favorites.length]);

  const displayName = currentUser?.name || currentUser?.username || 'حسابي';
  const profileImage =
    currentUser?.profileImage?.secureUrl ||
    (currentUser as any)?.avatar ||
    'https://res.cloudinary.com/kuana1nl/image/upload/v1790728559/looooooooogo.png';

  return {
    isAdmin,
    isSeller,
    getAccountPage,
    profileMenuItems,
    displayName,
    profileImage,
  };
}

/**
 * Desktop User Menu Dropdown & Auth Entry Buttons
 */
export const HeaderUserMenu: React.FC<HeaderUserMenuProps> = ({
  isDark,
  mainText,
  secondaryText,
  borderColor,
  hoverBg,
  navigateFromLink,
  navigate,
}) => {
  const {
    activePage,
    isAuthenticated,
    currentRole,
    logout,
    setIsAuthModalOpen,
    setAuthModalTab,
    setPostLoginRedirect,
  } = useApp();

  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const {
    isSeller,
    getAccountPage,
    profileMenuItems,
    displayName,
    profileImage,
  } = useProfileNavigation();

  useEffect(() => {
    const handleClickOutside = (event: PointerEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setUserDropdownOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleClickOutside);
    return () => document.removeEventListener('pointerdown', handleClickOutside);
  }, []);

  if (!isAuthenticated) {
    return (
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setPostLoginRedirect(activePage !== 'home' ? activePage : null);
            setAuthModalTab('login');
            setIsAuthModalOpen(true);
          }}
          className="flex h-10 items-center justify-center rounded-full px-4 text-sm font-bold border cursor-pointer hover:opacity-80"
          style={{ color: mainText, borderColor }}
        >
          ادخل لحسابك
        </button>
        <button
          type="button"
          onClick={() => {
            setPostLoginRedirect(activePage !== 'home' ? activePage : null);
            setAuthModalTab('register');
            setIsAuthModalOpen(true);
          }}
          className="flex h-10 items-center justify-center rounded-full px-5 text-sm font-bold cursor-pointer text-white bg-primary hover:opacity-90"
        >
          اعمل حساب جديد
        </button>
      </div>
    );
  }

  return (
    <div ref={dropdownRef} className="relative flex shrink-0 items-center">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setUserDropdownOpen((prev) => !prev);
        }}
        className="flex items-center gap-2.5 rounded-full border p-1 pe-3.5 ps-1 transition-all cursor-pointer hover:shadow-md hover:scale-[1.02] active:scale-95"
        style={{
          backgroundColor: userDropdownOpen
            ? isDark
              ? 'rgba(201,148,68,0.2)'
              : 'rgba(201,148,68,0.12)'
            : hoverBg,
          borderColor: userDropdownOpen ? '#C99444' : borderColor,
          color: mainText,
        }}
      >
        <img
          src={profileImage}
          alt={displayName}
          referrerPolicy="no-referrer"
          className="h-9.5 w-9.5 rounded-full object-cover ring-2 ring-primary/40"
        />
        <div className="flex flex-col text-right leading-tight">
          <span className="max-w-[110px] truncate text-sm font-black">{displayName}</span>
          <span className="text-[10px] font-semibold opacity-70" style={{ color: secondaryText }}>
            {currentRole === 'admin' ? 'الإدارة' : isSeller ? 'صاحب ورشة' : 'حسابي'}
          </span>
        </div>
        <ChevronDown
          size={15}
          className={`text-primary dark:text-primary-hover transition-transform duration-300 ${
            userDropdownOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {/* Dropdown Menu */}
      <AnimatePresence>
        {userDropdownOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.96 }}
            className="absolute left-0 top-[calc(100%+10px)] z-[500] w-[280px] rounded-[1.75rem] border shadow-2xl backdrop-blur-3xl overflow-hidden p-2"
            style={{
              backgroundColor: isDark ? 'rgba(21, 21, 19, 0.97)' : 'rgba(255, 255, 255, 0.98)',
              borderColor,
              color: mainText,
            }}
          >
            <div
              onClick={() => {
                setUserDropdownOpen(false);
                navigate(getAccountPage());
              }}
              className="flex items-center gap-3.5 p-3.5 rounded-xl cursor-pointer hover:bg-primary/5 border-b"
              style={{ borderColor }}
            >
              <img
                src={profileImage}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="h-11 w-11 rounded-full object-cover ring-2 ring-primary/30"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-black">{displayName}</p>
                <p className="text-xs font-semibold opacity-70" style={{ color: secondaryText }}>
                  {currentRole === 'admin' ? 'إدارة وه' : isSeller ? 'شيخ صنعة / بائع' : 'ابن البلد / زبون'}
                </p>
              </div>
            </div>

            <div className="space-y-0.5 pt-2 max-h-[60vh] overflow-y-auto">
              {profileMenuItems.map((item) => {
                const Icon = item.icon;
                const isActive = activePage === item.id;
                return (
                  <a
                    key={item.id}
                    href={PAGE_ROUTES[item.id as ActivePage] || `/${item.id}`}
                    onClick={(event) => {
                      setUserDropdownOpen(false);
                      navigateFromLink(event, item.id);
                    }}
                    className="flex w-full items-center justify-between px-3.5 py-2 text-sm font-bold rounded-xl cursor-pointer transition-colors"
                    style={{
                      backgroundColor: isActive
                        ? isDark
                          ? 'rgba(201,148,68,0.2)'
                          : 'rgba(201,148,68,0.1)'
                        : 'transparent',
                      color: isActive ? (isDark ? '#C99444' : '#6B3A1F') : mainText,
                    }}
                    onMouseEnter={(e) => {
                      if (!isActive) e.currentTarget.style.backgroundColor = hoverBg;
                    }}
                    onMouseLeave={(e) => {
                      if (!isActive) e.currentTarget.style.backgroundColor = 'transparent';
                    }}
                  >
                    <div className="flex items-center gap-3">
                      <Icon size={18} className={isActive ? 'text-primary dark:text-primary-hover' : ''} />
                      <span>{item.label}</span>
                    </div>
                    {item.badge && (
                      <span className="flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-black bg-primary text-white wah-num">
                        {item.badge}
                      </span>
                    )}
                  </a>
                );
              })}

              <div className="pt-1 mt-1 border-t" style={{ borderColor }}>
                <button
                  type="button"
                  onClick={() => {
                    setUserDropdownOpen(false);
                    logout();
                  }}
                  className="flex w-full items-center gap-3 px-3.5 py-2 text-sm font-bold text-rose-500 rounded-xl cursor-pointer hover:bg-rose-500/10 transition-colors"
                >
                  <LogOut size={18} />
                  <span>اخرج من الحساب</span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

/**
 * Mobile User Menu Avatar Button & Modal Dropdown
 */
export const MobileUserMenu: React.FC<HeaderUserMenuProps> = ({
  isDark,
  mainText,
  secondaryText,
  borderColor,
  hoverBg,
  navigateFromLink,
  navigate,
}) => {
  const {
    activePage,
    isAuthenticated,
    logout,
    setIsAuthModalOpen,
    setAuthModalTab,
    setPostLoginRedirect,
  } = useApp();

  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const {
    isAdmin,
    isSeller,
    profileMenuItems,
    displayName,
    profileImage,
  } = useProfileNavigation();

  useEffect(() => {
    const handleClickOutside = (event: PointerEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setIsProfileMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleClickOutside);
    return () => document.removeEventListener('pointerdown', handleClickOutside);
  }, []);

  if (!isAuthenticated) {
    return (
      <button
        type="button"
        onClick={() => {
          setPostLoginRedirect(activePage !== 'home' ? activePage : null);
          setAuthModalTab('login');
          setIsAuthModalOpen(true);
        }}
        aria-label="دخول"
        className="flex h-8 items-center justify-center rounded-full px-3 text-xs font-bold text-white bg-primary cursor-pointer transition-transform active:scale-95"
      >
        دخول
      </button>
    );
  }

  return (
    <div ref={profileMenuRef} className="relative">
      <button
        type="button"
        onClick={() => setIsProfileMenuOpen((prev) => !prev)}
        aria-label="قائمة الحساب"
        title="قائمة الحساب"
        className="flex h-10 w-10 items-center justify-center rounded-full border border-primary/40 overflow-hidden cursor-pointer touch-manipulation transition-transform active:scale-95"
      >
        <img
          src={profileImage}
          alt={displayName}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
        />
      </button>

      {isProfileMenuOpen && (
        <div
          className="absolute ltr:right-0 rtl:left-0 top-full mt-2 w-60 sm:w-64 max-h-[75vh] flex flex-col overflow-hidden rounded-2xl border shadow-2xl backdrop-blur-md z-[999] animate-in fade-in zoom-in-95 slide-in-from-top-2 duration-200"
          style={{
            backgroundColor: isDark ? 'rgba(36, 26, 21, 0.96)' : 'rgba(255, 249, 240, 0.96)',
            borderColor: borderColor,
            color: mainText,
          }}
        >
          {/* User info */}
          <div className="px-4 py-3 border-b" style={{ borderColor }}>
            <p className="text-sm font-bold truncate">{displayName}</p>
            <p className="mt-0.5 text-[11px] truncate" style={{ color: secondaryText }}>
              {isAdmin ? 'مدير النظام' : isSeller ? 'بائع' : 'مشتري'}
            </p>
          </div>

          {/* Links list */}
          <div className="space-y-0.5 py-1.5 overflow-y-auto max-h-[55vh]">
            {profileMenuItems.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <a
                  key={item.id}
                  href={PAGE_ROUTES[item.id as ActivePage] || `/${item.id}`}
                  onClick={(event) => {
                    setIsProfileMenuOpen(false);
                    navigateFromLink(event, item.id);
                  }}
                  className="flex w-full items-center justify-between px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer"
                  style={{
                    backgroundColor: isActive
                      ? isDark
                        ? 'rgba(201,148,68,0.2)'
                        : 'rgba(201,148,68,0.1)'
                      : 'transparent',
                    color: isActive ? (isDark ? '#C99444' : '#6B3A1F') : mainText,
                  }}
                  onMouseEnter={(e) => {
                    if (!isActive) e.currentTarget.style.backgroundColor = hoverBg;
                  }}
                  onMouseLeave={(e) => {
                    if (!isActive) e.currentTarget.style.backgroundColor = 'transparent';
                  }}
                >
                  <div className="flex items-center gap-3">
                    <Icon size={17} className={isActive ? 'text-primary dark:text-primary-hover' : ''} />
                    <span>{item.label}</span>
                  </div>
                  {item.badge && (
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-black bg-primary text-white wah-num">
                      {item.badge}
                    </span>
                  )}
                </a>
              );
            })}

            {/* Logout */}
            <div className="pt-1 mt-1 border-t" style={{ borderColor }}>
              <button
                type="button"
                onClick={() => {
                  setIsProfileMenuOpen(false);
                  logout();
                }}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-sm font-semibold text-red-500 transition-colors cursor-pointer hover:bg-rose-500/10"
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = hoverBg;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'transparent';
                }}
              >
                <LogOut size={17} />
                <span>تسجيل الخروج</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default HeaderUserMenu;
