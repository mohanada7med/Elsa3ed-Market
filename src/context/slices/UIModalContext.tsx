import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { ThemeMode, ReportCategory, ReportPriority } from '../../types';

export interface ToastNotification {
  id: string;
  title: string;
  message: string;
  type: 'success' | 'info' | 'warning' | 'error';
  timestamp: string;
}

export interface ReportModalOptions {
  isOpen: boolean;
  category?: ReportCategory;
  priority?: ReportPriority;
  orderId?: string;
  orderNumber?: string;
  relatedOrderId?: string;
  relatedOrderNumber?: string;
  productId?: string;
  productName?: string;
  relatedProductId?: string;
  relatedProductName?: string;
  sellerId?: string;
  sellerName?: string;
  relatedSellerId?: string;
  relatedSellerName?: string;
  initialSubject?: string;
  initialDescription?: string;
  initialTab?: 'new' | 'history' | 'my-reports';
}

export interface ConfirmModalOptions {
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
  onConfirm: () => Promise<void> | void;
}

export interface UIModalContextType {
  // Theme
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;

  // Toasts
  toasts: ToastNotification[];
  addToast: (title: string, message: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
  removeToast: (id: string) => void;

  // Confirm Modal
  confirmModalState: ConfirmModalOptions | null;
  confirmModal: (options: ConfirmModalOptions) => void;
  closeConfirmModal: () => void;

  // Report Modal
  reportModalState: ReportModalOptions | null;
  openReportModal: (options?: Partial<ReportModalOptions>) => void;
  closeReportModal: () => void;

  // Intro Experience & Onboarding
  showIntroVideo: boolean;
  setShowIntroVideo: (show: boolean) => void;
  dismissIntroVideo: () => void;
  showOnboarding: boolean;
  setShowOnboarding: (show: boolean) => void;
  dismissOnboarding: () => void;
}

const UIModalContext = createContext<UIModalContextType | null>(null);

export const UIModalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Theme State
  const [theme, setThemeState] = useState<ThemeMode>('light');

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem('elsa3ed_theme') as ThemeMode;
      if (savedTheme === 'dark' || savedTheme === 'light') {
        setThemeState(savedTheme);
        return;
      }
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        setThemeState('dark');
      }
    } catch { }
  }, []);

  const setTheme = useCallback((newTheme: ThemeMode) => {
    setThemeState(newTheme);
    try {
      localStorage.setItem('elsa3ed_theme', newTheme);
    } catch { }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem('elsa3ed_theme', next);
      } catch { }
      return next;
    });
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
      root.setAttribute('data-theme', 'dark');
      document.body.classList.add('dark');
    } else {
      root.classList.remove('dark');
      root.setAttribute('data-theme', 'light');
      document.body.classList.remove('dark');
    }
  }, [theme]);

  // Toasts
  const [toasts, setToasts] = useState<ToastNotification[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback((title: string, message: string, type: 'success' | 'info' | 'warning' | 'error' = 'success') => {
    const id = Date.now().toString() + Math.random().toString(36).substring(2, 5);
    const newToast: ToastNotification = {
      id,
      title,
      message,
      type,
      timestamp: new Date().toLocaleTimeString('ar-EG'),
    };
    setToasts((prev) => [newToast, ...prev.slice(0, 4)]);
    setTimeout(() => {
      removeToast(id);
    }, 6000);
  }, [removeToast]);

  // Confirm Modal
  const [confirmModalState, setConfirmModalState] = useState<ConfirmModalOptions | null>(null);

  const confirmModal = useCallback((options: ConfirmModalOptions) => {
    setConfirmModalState(options);
  }, []);

  const closeConfirmModal = useCallback(() => {
    setConfirmModalState(null);
  }, []);

  // Report Modal
  const [reportModalState, setReportModalState] = useState<ReportModalOptions | null>(null);

  const openReportModal = useCallback((options?: Partial<ReportModalOptions>) => {
    setReportModalState({
      isOpen: true,
      category: options?.category,
      priority: options?.priority,
      relatedOrderId: options?.relatedOrderId || options?.orderId,
      relatedOrderNumber: options?.relatedOrderNumber || options?.orderNumber,
      relatedProductId: options?.relatedProductId || options?.productId,
      relatedProductName: options?.relatedProductName || options?.productName,
      relatedSellerId: options?.relatedSellerId || options?.sellerId,
      relatedSellerName: options?.relatedSellerName || options?.sellerName,
      orderId: options?.orderId || options?.relatedOrderId,
      orderNumber: options?.orderNumber || options?.relatedOrderNumber,
      productId: options?.productId || options?.relatedProductId,
      productName: options?.productName || options?.relatedProductName,
      sellerId: options?.sellerId || options?.relatedSellerId,
      sellerName: options?.sellerName || options?.relatedSellerName,
      initialSubject: options?.initialSubject,
      initialDescription: options?.initialDescription,
      initialTab: options?.initialTab || 'new',
    });
  }, []);

  const closeReportModal = useCallback(() => {
    setReportModalState(null);
  }, []);

  // Intro Video
  const [showIntroVideo, setShowIntroVideo] = useState<boolean>(false);

  useEffect(() => {
    const path = window.location.pathname.replace(/\/+$/, '') || '/';
    const params = new URLSearchParams(window.location.search);
    const hash = window.location.hash;
    const shouldShow =
      path === '/film' ||
      params.get('intro') === 'true' ||
      params.get('intro') === '1' ||
      params.get('film') === 'true' ||
      params.get('film') === '1' ||
      hash === '#intro' ||
      hash === '#film';
    if (shouldShow) {
      setShowIntroVideo(true);
    }
  }, []);

  const dismissIntroVideo = useCallback(() => {
    setShowIntroVideo(false);
    try {
      localStorage.setItem('saeed_intro_seen', 'true');
      const currentPath = window.location.pathname.replace(/\/+$/, '') || '/';
      if (currentPath === '/film') {
        window.history.pushState({ page: 'home' }, '', '/');
      }
    } catch { }
  }, []);

  // Onboarding
  const [showOnboarding, setShowOnboarding] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem('wah_onboarding_seen_v1') !== 'true') {
        setShowOnboarding(true);
      }
    } catch (error) {
      console.warn('[UIModalContext] Could not read onboarding state:', error);
      setShowOnboarding(true);
    }
  }, []);

  const dismissOnboarding = useCallback(() => {
    setShowOnboarding(false);
    try {
      sessionStorage.setItem('wah_onboarding_seen_v1', 'true');
    } catch (error) {
      console.warn('[UIModalContext] Could not save onboarding state:', error);
    }
  }, []);

  const value: UIModalContextType = {
    theme,
    setTheme,
    toggleTheme,
    toasts,
    addToast,
    removeToast,
    confirmModalState,
    confirmModal,
    closeConfirmModal,
    reportModalState,
    openReportModal,
    closeReportModal,
    showIntroVideo,
    setShowIntroVideo,
    dismissIntroVideo,
    showOnboarding,
    setShowOnboarding,
    dismissOnboarding,
  };

  return <UIModalContext.Provider value={value}>{children}</UIModalContext.Provider>;
};

export const useUIModals = () => {
  const context = useContext(UIModalContext);
  if (!context) {
    throw new Error('useUIModals must be used within a UIModalProvider');
  }
  return context;
};
