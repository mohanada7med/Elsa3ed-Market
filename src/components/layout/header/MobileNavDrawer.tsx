import React, { useState } from 'react';
import { PAGE_ROUTES, useApp } from '../../../context/AppContext';
import type { ActivePage } from '../../../types';
import { formatArabicNumber } from '../../../utils/arabicNumbers';
import {
  X,
  UserCircle,
  ChevronLeft,
  Sparkles,
  LogOut,
  User,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useProfileNavigation } from './HeaderUserMenu';

export interface MobileNavDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  isDark: boolean;
  mainText: string;
  secondaryText: string;
  borderColor: string;
  hoverBg: string;
  mobileNavCategories: any[];
  activePage: ActivePage;
  navigateFromLink: (event: React.MouseEvent<HTMLAnchorElement>, page: string) => void;
  navigate: (page: string) => void;
}

export const MobileNavDrawer: React.FC<MobileNavDrawerProps> = ({
  isOpen,
  onClose,
  isDark,
  mainText,
  secondaryText,
  borderColor,
  hoverBg,
  mobileNavCategories,
  activePage,
  navigateFromLink,
  navigate,
}) => {
  const {
    isAuthenticated,
    logout,
    setIsAuthModalOpen,
    setAuthModalTab,
    setPostLoginRedirect,
  } = useApp();

  const [activeMobileCategory, setActiveMobileCategory] = useState<string | null>(null);
  const { isAdmin, isSeller, getAccountPage, displayName, profileImage } = useProfileNavigation();

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Overlay */}
          <motion.div
            className="fixed inset-0 z-[700] bg-black/65 sm:backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
          />

          {/* Mobile Drawer */}
          <motion.aside
            dir="rtl"
            className="fixed bottom-0 right-0 top-0 z-[710] flex w-[90vw] max-w-[390px] flex-col overflow-hidden shadow-2xl"
            style={{
              backgroundColor: isDark ? '#1B1009' : '#FAF7F0',
              color: mainText,
              borderLeft: `1px solid ${borderColor}`,
            }}
            initial={{ x: '100%', opacity: 0.8 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0.8 }}
            transition={{ type: 'spring', stiffness: 280, damping: 30 }}
          >
            {/* Decorative Background */}
            <div
              className="pointer-events-none absolute inset-0 opacity-[0.035]"
              style={{
                backgroundImage: `
                  repeating-linear-gradient(
                    45deg,
                    #C99444 0px,
                    #C99444 1px,
                    transparent 1px,
                    transparent 14px
                  )
                `,
              }}
            />

            {/* Header */}
            <div
              className="relative shrink-0 overflow-hidden px-5 pb-5 pt-6"
              style={{
                background: isDark
                  ? 'linear-gradient(135deg, #3B1E0E 0%, #241309 60%, #1B1009 100%)'
                  : 'linear-gradient(135deg, #6B3A1F 0%, #3B1E0E 100%)',
              }}
            >
              {/* Decorative Circles */}
              <div className="pointer-events-none absolute -left-12 -top-12 h-40 w-40 rounded-full border border-[#C99444]/20" />
              <div className="pointer-events-none absolute -left-6 -top-6 h-28 w-28 rounded-full border border-[#C99444]/15" />
              <div className="pointer-events-none absolute -bottom-16 right-20 h-36 w-36 rounded-full bg-[#C99444]/10 blur-2xl" />

              <div className="relative flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#C99444]/30 bg-white/10 p-1.5 backdrop-blur-sm">
                    <img
                      src="https://res.cloudinary.com/kuana1nl/image/upload/v1790728559/looooooooogo.png"
                      alt="وه"
                      className="h-full w-full object-contain"
                    />
                  </div>

                  <div>
                    <p className="text-lg font-black tracking-wide text-[#FAF7F0]">
                      أهلاً بيك في وَه
                    </p>

                    <p className="mt-1 text-[10px] font-medium text-[#E8D6B5]/75">
                      من قلب الصعيد... حكاية بتبدأ
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="إغلاق القائمة"
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white transition-all hover:rotate-90 hover:bg-white/20 active:scale-90"
                >
                  <X size={19} />
                </button>
              </div>

              {/* Brand Bottom */}
              <div className="relative mt-5 flex items-center gap-2">
                <span className="h-px flex-1 bg-gradient-to-l from-[#C99444]/60 to-transparent" />
                <span className="text-[9px] font-bold tracking-[0.2em] text-[#C99444]">
                  العالم الرقمي لصعيد مصر
                </span>
                <span className="h-px flex-1 bg-gradient-to-r from-[#C99444]/60 to-transparent" />
              </div>
            </div>

            {/* User Card */}
            {isAuthenticated && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate(getAccountPage());
                }}
                className="relative mx-4 mt-4 flex shrink-0 items-center gap-3 overflow-hidden rounded-2xl border p-3 text-right transition-all active:scale-[0.98]"
                style={{
                  borderColor: isDark
                    ? 'rgba(201,148,68,0.3)'
                    : 'rgba(107,58,31,0.15)',
                  backgroundColor: isDark
                    ? 'rgba(201,148,68,0.08)'
                    : 'rgba(201,148,68,0.08)',
                }}
              >
                <div className="absolute bottom-0 right-0 top-0 w-1 bg-[#C99444]" />

                <img
                  src={profileImage}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 rounded-xl border-2 border-[#C99444]/50 object-cover"
                />

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-black">{displayName}</p>

                  <p
                    className="mt-1 text-[10px] font-semibold"
                    style={{ color: secondaryText }}
                  >
                    {isAdmin
                      ? 'مدير النظام'
                      : isSeller
                        ? 'صاحب ورشة'
                        : 'عضو في مجتمع وَه'}
                  </p>
                </div>

                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#C99444]/15 text-[#C99444]">
                  <UserCircle size={19} />
                </div>
              </button>
            )}

            {/* Navigation Content */}
            <div className="relative flex-1 overflow-y-auto px-4 pb-5 pt-5">
              {/* Section Title */}
              <div className="mb-4 flex items-end justify-between">
                <div>
                  <div className="mb-1 flex items-center gap-2">
                    <span className="h-5 w-1 rounded-full bg-[#C99444]" />
                    <h3 className="text-sm font-black">اكتشف وَه</h3>
                  </div>

                  <p className="mr-3 text-[10px]" style={{ color: secondaryText }}>
                    كل حكايات الصعيد في مكان واحد
                  </p>
                </div>

                <span
                  className="rounded-lg px-3 py-1.5 text-xs font-black wah-num"
                  style={{
                    backgroundColor: isDark
                      ? 'rgba(201,148,68,0.13)'
                      : 'rgba(201,148,68,0.15)',
                    color: '#C99444',
                  }}
                >
                  {formatArabicNumber(mobileNavCategories.length)} أقسام
                </span>
              </div>

              {/* Categories Grid with In-line Expansion */}
              <div className="flex flex-col gap-3">
                {mobileNavCategories.map((category, index) => {
                  const CategoryIcon = category.icon;
                  const isOpenCategory = activeMobileCategory === category.id;
                  const hasActivePage = category.links.some(
                    (link: any) => activePage === link.id
                  );

                  return (
                    <div key={category.id} className="flex flex-col gap-2">
                      {/* Category Card Button */}
                      <motion.button
                        type="button"
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: 0.25,
                          delay: index * 0.035,
                        }}
                        onClick={() => {
                          setActiveMobileCategory(isOpenCategory ? null : category.id);
                        }}
                        aria-expanded={isOpenCategory}
                        className="group relative flex min-h-[110px] w-full flex-col items-start overflow-hidden rounded-2xl border p-3.5 text-right transition-all duration-300 active:scale-[0.97]"
                        style={{
                          borderColor: hasActivePage || isOpenCategory ? '#C99444' : borderColor,
                          backgroundColor: isOpenCategory
                            ? isDark
                              ? 'rgba(201,148,68,0.14)'
                              : 'rgba(201,148,68,0.12)'
                            : isDark
                              ? 'rgba(255,255,255,0.035)'
                              : '#FFFFFF',
                        }}
                      >
                        {/* Decorative Shape */}
                        <div
                          className="pointer-events-none absolute -left-5 -top-5 h-20 w-20 rounded-full transition-transform duration-500 group-hover:scale-150"
                          style={{
                            backgroundColor: isOpenCategory
                              ? 'rgba(201,148,68,0.13)'
                              : isDark
                                ? 'rgba(201,148,68,0.045)'
                                : 'rgba(201,148,68,0.06)',
                          }}
                        />

                        {/* Icon */}
                        <div
                          className="relative mb-3 flex h-10 w-10 items-center justify-center rounded-xl transition-all duration-300"
                          style={{
                            backgroundColor:
                              hasActivePage || isOpenCategory
                                ? '#C99444'
                                : isDark
                                  ? 'rgba(201,148,68,0.12)'
                                  : 'rgba(201,148,68,0.13)',
                            color:
                              hasActivePage || isOpenCategory
                                ? '#241309'
                                : '#C99444',
                          }}
                        >
                          <CategoryIcon size={20} />
                        </div>

                        {/* Text */}
                        <div className="relative w-full">
                          <p className="text-xs font-black leading-relaxed">
                            {category.title}
                          </p>

                          <p
                            className="mt-1 text-[11px] font-bold wah-num"
                            style={{ color: secondaryText }}
                          >
                            {formatArabicNumber(category.links.length)} روابط
                          </p>
                        </div>

                        {/* Bottom Indicator */}
                        <div className="absolute bottom-3 left-3 flex items-center gap-1">
                          <motion.span
                            animate={{ rotate: isOpenCategory ? -90 : 0 }}
                            transition={{ duration: 0.2 }}
                          >
                            <ChevronLeft
                              size={15}
                              style={{
                                color:
                                  hasActivePage || isOpenCategory
                                    ? '#C99444'
                                    : secondaryText,
                              }}
                            />
                          </motion.span>
                        </div>

                        {hasActivePage && (
                          <span className="absolute left-3 top-3 h-2 w-2 rounded-full bg-[#C99444] shadow-[0_0_8px_#C99444]" />
                        )}
                      </motion.button>

                      {/* In-line Links Drawer */}
                      <AnimatePresence>
                        {isOpenCategory && (
                          <motion.div
                            initial={{ opacity: 0, height: 0, y: -8 }}
                            animate={{ opacity: 1, height: 'auto', y: 0 }}
                            exit={{ opacity: 0, height: 0, y: -8 }}
                            transition={{ duration: 0.25 }}
                            className="overflow-hidden"
                          >
                            <div
                              className="space-y-1.5 rounded-2xl border p-2 shadow-inner"
                              style={{
                                borderColor: '#C99444',
                                backgroundColor: isDark
                                  ? 'rgba(201,148,68,0.06)'
                                  : 'rgba(201,148,68,0.04)',
                              }}
                            >
                              {category.links.map((link: any, linkIndex: number) => {
                                const Icon = link.icon;
                                const isActive = activePage === link.id;

                                return (
                                  <motion.a
                                    key={link.id}
                                    href={PAGE_ROUTES[link.id as ActivePage] || `/${link.id}`}
                                    initial={{ opacity: 0, x: 8 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{
                                      duration: 0.18,
                                      delay: linkIndex * 0.03,
                                    }}
                                    onClick={(event) => {
                                      onClose();
                                      navigateFromLink(event, link.id);
                                    }}
                                    className="flex w-full items-center gap-3 rounded-xl p-2.5 text-right transition-all active:scale-[0.98]"
                                    style={{
                                      backgroundColor: isActive
                                        ? isDark
                                          ? 'rgba(201,148,68,0.2)'
                                          : 'rgba(201,148,68,0.15)'
                                        : 'transparent',
                                      color: isActive ? '#C99444' : mainText,
                                    }}
                                  >
                                    <div
                                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                                      style={{
                                        backgroundColor: isActive
                                          ? 'rgba(201,148,68,0.2)'
                                          : hoverBg,
                                        color: isActive ? '#C99444' : secondaryText,
                                      }}
                                    >
                                      {Icon ? <Icon size={16} /> : <Sparkles size={16} />}
                                    </div>

                                    <span className="flex-1 text-xs font-bold">
                                      {link.label}
                                    </span>

                                    {link.isNew && (
                                      <span className="rounded-full bg-primary px-2 py-0.5 text-[8px] font-bold text-white">
                                        جديد
                                      </span>
                                    )}

                                    {isActive && (
                                      <span className="h-2 w-2 rounded-full bg-[#C99444]" />
                                    )}
                                  </motion.a>
                                );
                              })}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>

              {/* Small Brand Note */}
              <div
                className="mt-6 flex items-center gap-3 rounded-xl border p-3"
                style={{
                  borderColor,
                  backgroundColor: isDark
                    ? 'rgba(201,148,68,0.045)'
                    : 'rgba(201,148,68,0.06)',
                }}
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#C99444]/15 text-[#C99444]">
                  <Sparkles size={18} />
                </div>

                <div>
                  <p className="text-[10px] font-black">الصعيد حكاية تستاهل تتحكي</p>
                  <p className="mt-1 text-[9px]" style={{ color: secondaryText }}>
                    اكتشف تراثنا، ناسنا، وأماكننا
                  </p>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div
              className="relative shrink-0 border-t p-4"
              style={{
                borderColor,
                backgroundColor: isDark ? '#170D07' : '#F3EBDD',
              }}
            >
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    logout();
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/20 py-3.5 text-xs font-black text-rose-500 transition-all hover:bg-rose-500/10 active:scale-[0.98]"
                >
                  <LogOut size={17} />
                  <span>تسجيل الخروج</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    setPostLoginRedirect(activePage !== 'home' ? activePage : null);
                    setAuthModalTab('login');
                    setIsAuthModalOpen(true);
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#6B3A1F] py-3.5 text-xs font-black text-white shadow-lg shadow-[#6B3A1F]/15 transition-all hover:bg-[#3B1E0E] active:scale-[0.98]"
                >
                  <User size={17} />
                  <span>تسجيل الدخول</span>
                </button>
              )}

              <p
                className="mt-3 text-center text-[9px] font-bold tracking-wide"
                style={{ color: secondaryText }}
              >
                وَه — العالم الرقمي لصعيد مصر
              </p>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
};

export default MobileNavDrawer;
