import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { CartItem, Product, DiscountCoupon, UserProfile, UserRole } from '../../types';
import { api } from '../../services/api';
import { getEffectiveUnitPrice } from '../../utils/wholesalePricing';

export interface CartContextType {
  cart: CartItem[];
  setCart: React.Dispatch<React.SetStateAction<CartItem[]>>;
  addToCart: (product: Product, quantity?: number) => Promise<void>;
  removeFromCart: (productId: string) => Promise<void>;
  updateCartQuantity: (productId: string, quantity: number) => Promise<void>;
  clearCart: () => Promise<void>;
  cartCount: number;
  cartSubtotal: number;
  shippingFee: number;
  appliedDiscount: DiscountCoupon | null;
  applyDiscountCode: (code: string) => Promise<{ success: boolean; message: string }>;
  removeDiscountCode: () => void;
  cartDiscountAmount: number;
  cartTotal: number;
  isCartDrawerOpen: boolean;
  setIsCartDrawerOpen: (open: boolean) => void;
  favorites: string[];
  setFavorites: React.Dispatch<React.SetStateAction<string[]>>;
  toggleFavorite: (productId: string) => Promise<void>;
  addToFavorites: (productId: string) => void;
  removeFromFavorites: (productId: string) => void;
  isFavorite: (productId: string) => boolean;
  refreshCart: () => Promise<void>;
}

export interface CartProviderProps {
  children: React.ReactNode;
  currentUser: UserProfile;
  currentRole: UserRole;
  isAuthenticated: boolean;
  addToast: (title: string, message: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
  products: Product[];
  adminProducts?: Product[];
}

const CartContext = createContext<CartContextType | null>(null);

export const CartProvider: React.FC<CartProviderProps> = ({
  children,
  currentUser,
  currentRole,
  isAuthenticated,
  addToast,
  products,
  adminProducts = [],
}) => {
  // Cart Items
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartDrawerOpen, setIsCartDrawerOpen] = useState(false);
  const [appliedDiscount, setAppliedDiscount] = useState<DiscountCoupon | null>(null);

  // Favorites
  const [favorites, setFavorites] = useState<string[]>([]);
  const storageHydratedRef = useRef(false);

  // Hydrate cart and favorites from localStorage after mount to avoid SSR hydration mismatch
  useEffect(() => {
    try {
      const savedCart = localStorage.getItem('saeed_cart');
      if (savedCart) {
        const parsed = JSON.parse(savedCart);
        if (Array.isArray(parsed)) setCart(parsed);
      }
    } catch { }
    try {
      const savedFavs = localStorage.getItem('saeed_favorites');
      if (savedFavs) {
        const parsed = JSON.parse(savedFavs);
        if (Array.isArray(parsed)) setFavorites(parsed);
      }
    } catch { }
    storageHydratedRef.current = true;
  }, []);

  // Sync cart to localStorage (Buyers and guests only)
  useEffect(() => {
    if (!storageHydratedRef.current) return;
    if (currentRole === 'seller' || currentRole === 'admin') {
      try {
        localStorage.removeItem('saeed_cart');
      } catch { }
      return;
    }
    try {
      localStorage.setItem('saeed_cart', JSON.stringify(cart));
    } catch { }
  }, [cart, currentRole]);

  // Sync favorites to localStorage
  useEffect(() => {
    if (!storageHydratedRef.current) return;
    if (currentRole === 'seller' || currentRole === 'admin') {
      try {
        localStorage.removeItem('saeed_favorites');
      } catch { }
      return;
    }
    try {
      localStorage.setItem('saeed_favorites', JSON.stringify(favorites));
    } catch { }
  }, [favorites, currentRole]);

  // Cart Computations
  const cartCount = useMemo(() => cart.reduce((acc, item) => acc + item.quantity, 0), [cart]);

  const cartSubtotal = useMemo(() => {
    return cart.reduce((acc, item) => {
      const unitPrice = getEffectiveUnitPrice(item.product, item.quantity);
      return acc + unitPrice * item.quantity;
    }, 0);
  }, [cart]);

  const shippingFee = useMemo(() => {
    if (cart.length === 0) return 0;
    return cartSubtotal >= 1000 ? 0 : 45;
  }, [cart, cartSubtotal]);

  const cartDiscountAmount = useMemo(() => {
    if (!appliedDiscount) return 0;
    if (cartSubtotal < appliedDiscount.minOrderValue) return 0;
    const calc = (cartSubtotal * appliedDiscount.discountPercent) / 100;
    if (appliedDiscount.maxDiscount && calc > appliedDiscount.maxDiscount) {
      return appliedDiscount.maxDiscount;
    }
    return Math.round(calc);
  }, [cartSubtotal, appliedDiscount]);

  const cartTotal = useMemo(() => {
    return Math.max(0, cartSubtotal + shippingFee - cartDiscountAmount);
  }, [cartSubtotal, shippingFee, cartDiscountAmount]);

  // Fetch Buyer Cart from backend
  const refreshCart = useCallback(async () => {
    if (currentRole === 'buyer' && currentUser.id && currentUser.id !== 'guest-visitor') {
      try {
        const remoteCart = await api.getCart({ id: currentUser.id, role: currentRole });
        if (remoteCart && Array.isArray(remoteCart.items)) {
          const mappedItems: CartItem[] = remoteCart.items
            .filter((it: any) => it && (it.product || it.productId))
            .map((it: any) => ({
              product: it.product,
              quantity: it.quantity,
              selectedColor: it.selectedColor,
              customNote: it.customNote,
            }));
          setCart(mappedItems);
        }
      } catch (err: any) {
        console.warn('[CartContext] Could not fetch remote cart:', err?.message);
      }
    }
  }, [currentUser.id, currentRole]);

  // Cart operations
  const addToCart = async (product: Product, quantity = 1) => {
    if (currentRole === 'seller' || currentRole === 'admin') {
      addToast('غير مصرح', 'عفواً، سلة المشتريات والتسوق مخصصة لحسابات المشترين فقط', 'error');
      return;
    }

    if (!product.inStock || product.stockCount <= 0) {
      addToast('نفد المخزون', 'عفواً، نفدت الكمية المتوفرة من هذا المنتج بالورشة', 'warning');
      return;
    }

    const safeQty = Math.max(1, Math.floor(quantity));
    const existing = cart.find((item) => item.product.id === product.id);
    const existingQty = existing ? existing.quantity : 0;
    const newQty = existingQty + safeQty;

    if (newQty > product.stockCount) {
      addToast(
        'الكمية غير متاحة',
        `الكمية المتاحة بالورشة هي ${product.stockCount} قطع فقط. لديك ${existingQty} بالسلة`,
        'warning'
      );
      return;
    }

    setCart((prev) => {
      const existingItem = prev.find((item) => item.product.id === product.id);
      if (existingItem) {
        return prev.map((item) =>
          item.product.id === product.id ? { ...item, quantity: item.quantity + safeQty } : item
        );
      }
      return [...prev, { product, quantity: safeQty }];
    });

    addToast('تمت الإضافة إلى سلة المشتريات', `${product.title} (${safeQty} قطعة)`, 'success');

    if (isAuthenticated && currentRole === 'buyer') {
      try {
        await api.addToCart({ id: currentUser.id, role: currentRole }, product.id, safeQty);
      } catch (err: any) {
        console.warn('[CartContext] Could not sync addToCart to backend:', err?.message);
      }
    }
  };

  const removeFromCart = async (productId: string) => {
    if (currentRole === 'seller' || currentRole === 'admin') {
      return;
    }

    setCart((prev) => prev.filter((item) => item.product.id !== productId));
    addToast('تم الحذف', 'تم حذف المنتج من سلة المشتريات', 'info');

    if (isAuthenticated && currentRole === 'buyer') {
      try {
        await api.removeCartItem({ id: currentUser.id, role: currentRole }, productId);
      } catch (err: any) {
        console.warn('[CartContext] Could not sync removeCartItem to backend:', err?.message);
      }
    }
  };

  const updateCartQuantity = async (productId: string, quantity: number) => {
    if (currentRole === 'seller' || currentRole === 'admin') {
      return;
    }

    if (quantity <= 0) {
      removeFromCart(productId);
      return;
    }

    const safeQty = Math.floor(quantity);
    const item = cart.find((it) => it.product.id === productId);
    if (item && safeQty > item.product.stockCount) {
      addToast('الكمية غير متاحة', `الكمية المتاحة بالورشة هي ${item.product.stockCount} قطع فقط`, 'warning');
      return;
    }

    setCart((prev) =>
      prev.map((it) => (it.product.id === productId ? { ...it, quantity: safeQty } : it))
    );

    if (isAuthenticated && currentRole === 'buyer') {
      try {
        await api.updateCartItem({ id: currentUser.id, role: currentRole }, productId, safeQty);
      } catch (err: any) {
        console.warn('[CartContext] Could not sync updateCartItem to backend:', err?.message);
      }
    }
  };

  const clearCart = async () => {
    setCart([]);
    setAppliedDiscount(null);
    try {
      localStorage.removeItem('saeed_cart');
    } catch { }

    if (isAuthenticated && currentRole === 'buyer') {
      try {
        await api.clearCart({ id: currentUser.id, role: currentRole });
      } catch (err: any) {
        console.warn('[CartContext] Could not sync clearCart to backend:', err?.message);
      }
    }
  };

  const applyDiscountCode = async (code: string) => {
    const cleanCode = code.trim().toUpperCase();
    try {
      const res = await api.validateCoupon(cleanCode, cartSubtotal);
      if (res && res.valid) {
        setAppliedDiscount(res.coupon);
        addToast('تم تطبيق الخصم', res.message || 'تم تطبيق الخصم بنجاح', 'success');
        return { success: true, message: res.message || 'تم تطبيق الخصم بنجاح' };
      } else {
        addToast('كود غير صالح', res.message || 'كود الخصم غير صحيح أو منتهي الصلاحية', 'error');
        return { success: false, message: res.message || 'كود الخصم غير صحيح أو منتهي الصلاحية' };
      }
    } catch (e: any) {
      addToast('كود غير صالح', e.message || 'كود الخصم غير صحيح أو منتهي الصلاحية', 'error');
      return { success: false, message: e.message || 'كود الخصم غير صحيح أو منتهي الصلاحية' };
    }
  };

  const removeDiscountCode = () => {
    setAppliedDiscount(null);
    addToast('تم إلغاء الكوبون', 'تمت إزالة كود الخصم من السلة', 'info');
  };

  // Favorites
  const toggleFavorite = async (productId: string) => {
    if (currentRole === 'seller' || currentRole === 'admin') {
      addToast('غير مصرح', 'عفواً، قائمة المفضلة مخصصة لحسابات المشترين فقط', 'error');
      return;
    }

    const exists = favorites.includes(productId);
    const newFavorites = exists
      ? favorites.filter((id) => id !== productId)
      : [...favorites, productId];

    setFavorites(newFavorites);
    try {
      localStorage.setItem('saeed_favorites', JSON.stringify(newFavorites));
    } catch { }

    if (exists) {
      addToast('المفضلة', 'تمت إزالة المنتج من المفضلة', 'info');
    } else {
      const prod = products.find((p) => p.id === productId) || adminProducts.find((p) => p.id === productId);
      addToast('المفضلة', `تمت إضافة "${prod?.title || 'المنتج'}" إلى المفضلة ❤️`, 'success');
    }

    if (isAuthenticated && currentRole === 'buyer' && currentUser?.id && currentUser.id !== 'guest-visitor') {
      try {
        const updatedFavs = await api.toggleFavorite(
          { id: currentUser.id, role: currentRole },
          productId
        );
        if (updatedFavs && Array.isArray(updatedFavs)) {
          setFavorites(updatedFavs);
          try {
            localStorage.setItem('saeed_favorites', JSON.stringify(updatedFavs));
          } catch { }
        }
      } catch (e) {
        console.warn('[CartContext] Could not sync favorite to server:', e);
      }
    }
  };

  const isFavorite = (productId: string) => favorites.includes(productId);

  const addToFavorites = (productId: string) => {
    if (!favorites.includes(productId)) {
      toggleFavorite(productId);
    }
  };

  const removeFromFavorites = (productId: string) => {
    if (favorites.includes(productId)) {
      toggleFavorite(productId);
    }
  };

  const value: CartContextType = {
    cart,
    setCart,
    addToCart,
    removeFromCart,
    updateCartQuantity,
    clearCart,
    cartCount,
    cartSubtotal,
    shippingFee,
    appliedDiscount,
    applyDiscountCode,
    removeDiscountCode,
    cartDiscountAmount,
    cartTotal,
    isCartDrawerOpen,
    setIsCartDrawerOpen,
    favorites,
    setFavorites,
    toggleFavorite,
    addToFavorites,
    removeFromFavorites,
    isFavorite,
    refreshCart,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
