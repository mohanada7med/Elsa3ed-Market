import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { UserProfile, UserRole, AuthState, ActivePage } from '../../types';
import { api } from '../../services/api';
import { notificationService, AppNotification, normalizeNotification } from '../../services/notificationService';
import { browserNotificationService, BrowserNotificationSettings } from '../../services/browserNotificationService';

export interface NotificationContextType {
  // Real Persistent Database Notifications
  notifications: AppNotification[];
  unreadNotificationsCount: number;
  isNotificationsLoading: boolean;
  refreshNotifications: () => Promise<void>;
  markNotificationAsRead: (id: string) => Promise<void>;
  markAllNotificationsAsRead: () => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
  clearAllNotifications: () => Promise<void>;

  // Browser Push Notifications
  browserNotificationPermission: NotificationPermission | 'unsupported';
  browserNotificationSettings: BrowserNotificationSettings;
  requestBrowserNotificationPermission: () => Promise<NotificationPermission | 'unsupported'>;
  updateBrowserNotificationSettings: (partial: Partial<BrowserNotificationSettings>) => void;
  sendTestBrowserNotification: () => void;

  // Live Chat & Real-Time Messaging
  chatUnreadCount: number;
  refreshChatUnreadCount: () => Promise<void>;
  activeConversationId: string | null;
  setActiveConversationId: (id: string | null) => void;
  openChatWithArtisan: (params: { sellerId?: string; productId?: string; orderId?: string; initialMessage?: string }) => Promise<void>;
  openChatWithBuyer: (params: { buyerId: string; orderId?: string; productId?: string; initialMessage?: string }) => Promise<void>;
  openChatWithAdmin: (params?: { productId?: string; orderId?: string; initialMessage?: string }) => Promise<void>;
}

export interface NotificationProviderProps {
  children: React.ReactNode;
  currentUser: UserProfile;
  currentRole: UserRole;
  authState: AuthState;
  isAuthenticated: boolean;
  setActivePage: (page: ActivePage) => void;
  setIsAuthModalOpen: (open: boolean) => void;
  setAuthModalTab: (tab: 'login' | 'register') => void;
  setPostLoginRedirect: (page: ActivePage | null) => void;
  addToast: (title: string, message: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
}

const NotificationContext = createContext<NotificationContextType | null>(null);

export const NotificationProvider: React.FC<NotificationProviderProps> = ({
  children,
  currentUser,
  currentRole,
  authState,
  isAuthenticated,
  setActivePage,
  setIsAuthModalOpen,
  setAuthModalTab,
  setPostLoginRedirect,
  addToast,
}) => {
  // Browser Push State
  const [browserNotificationPermission, setBrowserNotificationPermission] = useState<NotificationPermission | 'unsupported'>('unsupported');
  const [browserNotificationSettings, setBrowserNotificationSettingsState] = useState<BrowserNotificationSettings>({
    enabled: true,
    soundEnabled: true,
    notifyOrders: true,
    notifyMessages: true,
    notifyStock: true,
    notifySystem: true,
  });

  useEffect(() => {
    setBrowserNotificationPermission(browserNotificationService.getPermission());
    setBrowserNotificationSettingsState(browserNotificationService.getSettings());
  }, []);

  const updateBrowserNotificationSettings = useCallback((partial: Partial<BrowserNotificationSettings>) => {
    const updated = browserNotificationService.updateSettings(partial);
    setBrowserNotificationSettingsState(updated);
  }, []);

  const requestBrowserNotificationPermission = useCallback(async () => {
    const res = await browserNotificationService.requestPermission();
    setBrowserNotificationPermission(res);
    setBrowserNotificationSettingsState(browserNotificationService.getSettings());
    return res;
  }, []);

  const sendTestBrowserNotification = useCallback(() => {
    browserNotificationService.sendTestNotification();
    addToast('تم إرسال إشعار تجريبي', 'تم اختبار منظومة التنبيهات الفورية والتنبيه الصوتي بنجاح', 'success');
  }, [addToast]);

  // Persistent Database Notifications State
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState<number>(0);
  const [isNotificationsLoading, setIsNotificationsLoading] = useState<boolean>(false);

  const refreshNotifications = useCallback(async () => {
    if (
      currentRole === 'guest' ||
      !currentUser?.id ||
      currentUser.id === 'guest' ||
      currentUser.id === 'guest-visitor' ||
      authState !== 'AUTHENTICATED'
    ) {
      setNotifications([]);
      setUnreadNotificationsCount(0);
      notificationService.clearMemory();
      return;
    }

    try {
      setIsNotificationsLoading(true);
      const [rawList, unreadCount] = await Promise.all([
        api.getNotifications(50),
        api.getUnreadNotificationsCount(),
      ]);

      const normalized = (rawList || []).map(normalizeNotification);
      setNotifications(normalized);
      setUnreadNotificationsCount(typeof unreadCount === 'number' ? unreadCount : 0);
      notificationService.setNotifications(normalized);
    } catch (err) {
      console.warn('[NotificationContext] Failed to refresh notifications:', err);
    } finally {
      setIsNotificationsLoading(false);
    }
  }, [currentRole, currentUser?.id, authState]);

  const markNotificationAsRead = useCallback(async (id: string) => {
    if (!id) return;
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true, isRead: true } : n))
    );
    setUnreadNotificationsCount((prev) => Math.max(0, prev - 1));
    await notificationService.markAsRead(id);
  }, []);

  const markAllNotificationsAsRead = useCallback(async () => {
    setNotifications((prev) =>
      prev.map((n) => ({ ...n, read: true, isRead: true }))
    );
    setUnreadNotificationsCount(0);
    await notificationService.markAllAsRead();
  }, []);

  const deleteNotification = useCallback(async (id: string) => {
    if (!id) return;
    const itemToDelete = notifications.find((n) => n.id === id);
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    if (itemToDelete && !itemToDelete.read) {
      setUnreadNotificationsCount((prev) => Math.max(0, prev - 1));
    }
    await notificationService.deleteNotification(id);
  }, [notifications]);

  const clearAllNotifications = useCallback(async () => {
    setNotifications([]);
    setUnreadNotificationsCount(0);
    await notificationService.clearAll();
  }, []);

  // Sync notificationService subscriber
  useEffect(() => {
    const unsubscribe = notificationService.subscribe(() => {
      const list = notificationService.getNotifications(currentRole, currentUser?.id, currentUser?.sellerId);
      setNotifications(list);
      setUnreadNotificationsCount(list.filter((n) => !n.read).length);
    });
    return unsubscribe;
  }, [currentRole, currentUser?.id, currentUser?.sellerId]);

  // Auto-refresh notifications on auth and visibility change
  useEffect(() => {
    if (authState === 'AUTHENTICATED' && currentUser?.id && currentRole !== 'guest') {
      refreshNotifications();

      const interval = setInterval(() => {
        if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
          refreshNotifications();
        }
      }, 35000);

      const onVisibilityChange = () => {
        if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
          refreshNotifications();
        }
      };
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', onVisibilityChange);
      }

      return () => {
        clearInterval(interval);
        if (typeof document !== 'undefined') {
          document.removeEventListener('visibilitychange', onVisibilityChange);
        }
      };
    } else {
      setNotifications([]);
      setUnreadNotificationsCount(0);
      notificationService.clearMemory();
    }
  }, [authState, currentUser?.id, currentRole, refreshNotifications]);

  // Live Chat State
  const [chatUnreadCount, setChatUnreadCount] = useState<number>(0);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);

  const refreshChatUnreadCount = useCallback(async () => {
    if (!isAuthenticated || !currentUser?.id || currentRole === 'guest') {
      setChatUnreadCount(0);
      return;
    }
    try {
      const res = await api.getChatUnreadCount({
        id: currentUser.id,
        role: currentRole,
        sellerId: currentUser.sellerId || currentUser.id,
      });
      if (typeof res === 'number') {
        setChatUnreadCount(res);
      }
    } catch { }
  }, [isAuthenticated, currentUser?.id, currentUser?.sellerId, currentRole]);

  useEffect(() => {
    refreshChatUnreadCount();
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        refreshChatUnreadCount();
      }
    }, 45000);
    return () => clearInterval(interval);
  }, [refreshChatUnreadCount]);

  const openChatWithAdmin = useCallback(async (params?: {
    productId?: string;
    orderId?: string;
    initialMessage?: string;
  }) => {
    if (!isAuthenticated || !currentUser?.id) {
      setPostLoginRedirect('messages');
      setAuthModalTab('login');
      setIsAuthModalOpen(true);
      addToast('تسجيل الدخول مطلوب', 'يرجى تسجيل الدخول للتواصل مع الدعم الفني وإدارة وه', 'info');
      return;
    }

    try {
      const conv = await api.getOrCreateConversation(
        {
          productId: params?.productId,
          orderId: params?.orderId,
          initialMessage: params?.initialMessage,
        },
        {
          id: currentUser.id,
          role: currentRole,
          sellerId: currentUser.sellerId || currentUser.id,
        }
      );

      setActiveConversationId(conv.id);
      if (currentRole === 'seller') {
        setActivePage('seller-messages');
      } else {
        setActivePage('messages');
      }
      refreshChatUnreadCount();
    } catch (err: any) {
      console.error('[NotificationContext] Failed to open conversation:', err);
      addToast('خطأ في المحادثة', err?.message || 'تعذر بدء المحادثة مع الإدارة، يرجى المحاولة لاحقاً', 'error');
    }
  }, [isAuthenticated, currentUser, currentRole, setActivePage, refreshChatUnreadCount, addToast, setIsAuthModalOpen, setAuthModalTab, setPostLoginRedirect]);

  const openChatWithArtisan = useCallback(async (params: {
    sellerId?: string;
    productId?: string;
    orderId?: string;
    initialMessage?: string;
  }) => {
    if (!params?.sellerId || params.sellerId === 'admin') {
      return openChatWithAdmin(params);
    }

    if (!isAuthenticated || !currentUser?.id) {
      setPostLoginRedirect('messages');
      setAuthModalTab('login');
      setIsAuthModalOpen(true);
      addToast('تسجيل الدخول مطلوب', 'يرجى تسجيل الدخول للتواصل المباشر مع الورشة أو الحرفي', 'info');
      return;
    }

    try {
      const conv = await api.getOrCreateConversation(
        {
          sellerId: params.sellerId,
          productId: params.productId,
          orderId: params.orderId,
          initialMessage: params.initialMessage,
        },
        {
          id: currentUser.id,
          role: currentRole,
          sellerId: currentUser.sellerId || currentUser.id,
        }
      );

      setActiveConversationId(conv.id);
      if (currentRole === 'seller') {
        setActivePage('seller-messages');
      } else {
        setActivePage('messages');
      }
      refreshChatUnreadCount();
    } catch (err: any) {
      console.error('[NotificationContext] Failed to open direct chat with seller:', err);
      addToast('خطأ في المحادثة', err?.message || 'تعذر فتح المحادثة مع الورشة، يرجى المحاولة لاحقاً', 'error');
    }
  }, [isAuthenticated, currentUser, currentRole, setActivePage, refreshChatUnreadCount, addToast, openChatWithAdmin, setIsAuthModalOpen, setAuthModalTab, setPostLoginRedirect]);

  const openChatWithBuyer = useCallback(async (params: {
    buyerId: string;
    orderId?: string;
    productId?: string;
    initialMessage?: string;
  }) => {
    if (!isAuthenticated || !currentUser?.id) {
      setPostLoginRedirect('seller-messages');
      setAuthModalTab('login');
      setIsAuthModalOpen(true);
      addToast('تسجيل الدخول مطلوب', 'يرجى تسجيل الدخول للتواصل مع المشتري', 'info');
      return;
    }

    if (!params?.buyerId) {
      addToast('بيانات غير مكتملة', 'تعذر تحديد حساب المشتري لبدء المحادثة', 'warning');
      return;
    }

    try {
      const conv = await api.getOrCreateConversation(
        {
          buyerId: params.buyerId,
          orderId: params.orderId,
          productId: params.productId,
          initialMessage: params.initialMessage,
        },
        {
          id: currentUser.id,
          role: currentRole,
          sellerId: currentUser.sellerId || currentUser.id,
        }
      );

      setActiveConversationId(conv.id);
      if (currentRole === 'seller') {
        setActivePage('seller-messages');
      } else {
        setActivePage('messages');
      }
      refreshChatUnreadCount();
    } catch (err: any) {
      console.error('[NotificationContext] Failed to open direct chat with buyer:', err);
      addToast('خطأ في المحادثة', err?.message || 'تعذر فتح المحادثة مع المشتري، يرجى المحاولة لاحقاً', 'error');
    }
  }, [isAuthenticated, currentUser, currentRole, setActivePage, refreshChatUnreadCount, addToast, setIsAuthModalOpen, setAuthModalTab, setPostLoginRedirect]);

  const value: NotificationContextType = {
    notifications,
    unreadNotificationsCount,
    isNotificationsLoading,
    refreshNotifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    deleteNotification,
    clearAllNotifications,
    browserNotificationPermission,
    browserNotificationSettings,
    requestBrowserNotificationPermission,
    updateBrowserNotificationSettings,
    sendTestBrowserNotification,
    chatUnreadCount,
    refreshChatUnreadCount,
    activeConversationId,
    setActiveConversationId,
    openChatWithArtisan,
    openChatWithBuyer,
    openChatWithAdmin,
  };

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
};

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
};
