import React from 'react';
import { PAGE_ROUTES } from '../../../context/AppContext';
import type { ActivePage } from '../../../types';
import { WAH_PORTALS_PREVIEW } from './headerConstants';
import { motion, AnimatePresence } from 'motion/react';

export interface DesktopSignatureBarProps {
  rightPortals: any[];
  leftPortals: any[];
  activePage: ActivePage;
  isDark: boolean;
  secondaryText: string;
  hoveredPortalId: string | null;
  setHoveredPortalId: (id: string | null) => void;
  navigateFromLink: (event: React.MouseEvent<HTMLAnchorElement>, page: string) => void;
  navigate: (page: string) => void;
}

export const DesktopSignatureBar: React.FC<DesktopSignatureBarProps> = ({
  rightPortals,
  leftPortals,
  activePage,
  isDark,
  secondaryText,
  hoveredPortalId,
  setHoveredPortalId,
  navigateFromLink,
  navigate,
}) => {
  const renderDesktopPortalItem = (link: any, isLeftSide = false) => {
    const Icon = link.icon;
    const isActive = activePage === link.id;
    const isHovered = hoveredPortalId === link.id;
    const preview = WAH_PORTALS_PREVIEW[link.id];

    return (
      <div
        key={link.id}
        className="relative shrink-0"
        onMouseEnter={() => setHoveredPortalId(link.id)}
        onMouseLeave={() => setHoveredPortalId(null)}
      >
        <motion.a
          href={PAGE_ROUTES[link.id as ActivePage] || `/${link.id}`}
          onClick={(event) => {
            navigateFromLink(event, link.id);
            setHoveredPortalId(null);
          }}
          whileHover={{ y: -1 }}
          whileTap={{ scale: 0.95 }}
          className="group relative flex items-center gap-1 xl:gap-2 rounded-full px-2 xl:px-3.5 py-1.5 xl:py-2 cursor-pointer overflow-hidden whitespace-nowrap"
          style={{
            color:
              isActive || isHovered
                ? isDark
                  ? '#C99444'
                  : '#6B3A1F'
                : secondaryText,
          }}
        >
          <motion.span
            className="absolute inset-0 rounded-full"
            initial={false}
            animate={{
              opacity: isActive || isHovered ? 1 : 0,
              scale: isActive || isHovered ? 1 : 0.8,
            }}
            transition={{ duration: 0.2 }}
            style={{
              backgroundColor: isDark
                ? 'rgba(201,148,68,0.12)'
                : 'rgba(107,58,31,0.07)',
            }}
          />

          {Icon && (
            <motion.span
              className="relative z-10"
              animate={{
                rotate: isHovered ? [0, -7, 7, 0] : 0,
                scale: isHovered ? 1.08 : 1,
              }}
              transition={{ duration: 0.4 }}
            >
              <Icon
                size={13}
                strokeWidth={isActive ? 2.4 : 1.8}
                className={`xl:size-[14px] ${isActive ? (isDark ? 'text-[#C99444]' : 'text-[#6B3A1F]') : ''}`}
              />
            </motion.span>
          )}

          <span className="relative z-10 text-[9px] xl:text-[10px] font-bold whitespace-nowrap">
            {link.shortLabel || link.label}
          </span>

          {isActive && (
            <motion.span
              layoutId={isLeftSide ? 'wah-sig-desktop-left' : 'wah-sig-desktop-right'}
              className="relative z-10 h-1 w-1 rounded-full bg-[#C99444]"
            />
          )}

          {link.isNew && (
            <motion.span
              animate={{ scale: [1, 1.35, 1] }}
              transition={{ duration: 1.5, repeat: Infinity }}
              className="relative z-10 h-1.5 w-1.5 rounded-full bg-[#C99444]"
            />
          )}
        </motion.a>

        {/* بطاقة الكراكتر التفاعلية للكمبيوتر */}
        <AnimatePresence>
          {isHovered && preview && (
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.94 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              className="pointer-events-none absolute top-[52px] right-1/2 translate-x-1/2 z-[500] w-[250px] overflow-hidden rounded-3xl border shadow-2xl backdrop-blur-2xl p-4"
              style={{
                backgroundColor: isDark
                  ? 'rgba(59, 30, 14, 0.98)'
                  : 'rgba(248, 235, 215, 0.98)',
                borderColor: isDark
                  ? 'rgba(107, 58, 31, 0.4)'
                  : 'rgba(224, 199, 155, 0.4)',
              }}
            >
              <div className="flex items-center gap-3">
                <div className="relative z-[600] shrink-0">
                  <div
                    className="h-14 w-14 rounded-full overflow-hidden border-2 p-0.5 shadow-md flex items-center justify-center"
                    style={{
                      borderColor: preview.accentColor,
                      backgroundColor: isDark ? '#1a1816' : '#f5f0e7',
                    }}
                  >
                    <img
                      src={preview.avatar}
                      alt={preview.title}
                      className="h-full w-full object-cover rounded-full"
                    />
                  </div>
                  <span
                    className="absolute -bottom-1 -right-1 h-3 w-3 rounded-full border-2"
                    style={{
                      backgroundColor: preview.accentColor,
                      borderColor: isDark ? '#1B1009' : '#FFF9EE',
                    }}
                  />
                </div>

                <div className="min-w-0 flex-1 text-right">
                  <span
                    className="inline-block rounded-full px-2 py-0.5 text-[8px] font-black text-white"
                    style={{ backgroundColor: preview.accentColor }}
                  >
                    {preview.badge}
                  </span>
                  <p
                    className="text-[10px] font-bold opacity-75 mt-1"
                    style={{ color: secondaryText }}
                  >
                    {preview.title}
                  </p>
                </div>
              </div>

              <div
                className="my-2.5 h-px w-full"
                style={{
                  background: `linear-gradient(90deg, transparent, ${preview.accentColor}40, transparent)`,
                }}
              />

              <p
                className="text-[11px] leading-relaxed text-right line-clamp-2"
                style={{ color: secondaryText }}
              >
                {preview.desc}
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  };

  return (
    <div
      className="hidden lg:block relative z-[90] select-none"
      onMouseLeave={() => setHoveredPortalId(null)}
    >
      <div
        className="relative border-t border-b overflow-visible"
        style={{
          borderColor: isDark ? 'rgba(107, 58, 31, 0.3)' : 'rgba(224, 199, 155, 0.4)',
          backgroundColor: isDark ? '#1B1009' : '#FFF9EE',
        }}
      >
        <div
          className="absolute left-1/2 top-0 h-px w-40 -translate-x-1/2"
          style={{ background: 'linear-gradient(90deg, transparent, #C99444, transparent)' }}
        />

        <div className="mx-auto flex h-[54px] max-w-[1600px] items-center px-3 xl:px-8 overflow-visible">
          {/* الجانب الأيمن من البوابات بالكمبيوتر */}
          <div className="flex flex-1 items-center justify-end gap-1">
            {rightPortals.map((link) => renderDesktopPortalItem(link, false))}
          </div>

          {/* لوجو الكمبيوتر المتدلي الأصلي بتأثيره القديم */}
          <div className="relative mx-2 xl:mx-4 shrink-0 flex items-center justify-center select-none overflow-visible">
            <motion.button
              type="button"
              onClick={() => navigate('home')}
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              className="group relative z-30 flex flex-col items-center justify-center -translate-y-6 xl:-translate-y-8 bg-transparent border-0 p-0 cursor-pointer focus:outline-none overflow-visible"
            >
              <img
                src="https://res.cloudinary.com/kuana1nl/image/upload/v1790728559/looooooooogo.png"
                alt="وه"
                draggable={false}
                className="block h-28 xl:h-36 w-auto max-w-[160px] xl:max-w-[200px] object-contain transition-transform duration-300 group-hover:scale-103"
              />
            </motion.button>
          </div>

          {/* الجانب الأيسر من البوابات بالكمبيوتر */}
          <div className="flex flex-1 items-center justify-start gap-1">
            {leftPortals.map((link) => renderDesktopPortalItem(link, true))}
          </div>
        </div>

        {/* خط الشيمر المستمر للكمبيوتر */}
        <div className="relative left-1/2 h-px w-screen -translate-x-1/2 overflow-hidden pointer-events-none">
          <div
            className="absolute inset-0"
            style={{ backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)' }}
          />
          <motion.div
            initial={{ left: '-320px' }}
            animate={{ left: '100%' }}
            transition={{ duration: 6, repeat: Infinity, repeatType: 'loop', ease: 'linear' }}
            className="absolute top-0 h-full w-80"
            style={{ background: 'linear-gradient(90deg, transparent 0%, #C99444 50%, transparent 100%)' }}
          />
        </div>
      </div>
    </div>
  );
};

export default DesktopSignatureBar;
