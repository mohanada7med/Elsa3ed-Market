import {
  ActivePage,
  Governorate,
  Order,
  UserProfile,
} from '../../types';

export const DEFAULT_USER_AVATAR = 'https://res.cloudinary.com/kuana1nl/image/upload/v1788710904/user.jpg';

export const GUEST_USER: UserProfile = {
  id: '',
  username: '',
  name: 'زائر وه',
  email: '',
  phone: '',
  role: 'guest',
  avatar: DEFAULT_USER_AVATAR,
  governorate: 'أخرى',
  savedAddresses: [],
  createdAt: '',
};

export const normalizeOrder = (ord: any): Order => {
  if (!ord) return ord;
  const items = Array.isArray(ord.items)
    ? ord.items
      .filter(Boolean)
      .map((it: any) => {
        const rawProduct = it.product;
        const product = rawProduct && typeof rawProduct === 'object'
          ? {
            ...rawProduct,
            id: rawProduct.id || it.productId || 'prod-item',
            images: Array.isArray(rawProduct.images) && rawProduct.images.length > 0
              ? rawProduct.images
              : [rawProduct.image || it.productImage || 'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=600&q=80'],
          }
          : {
            id: it.productId || 'prod-item',
            title: it.productTitle || it.title || 'منتج تراثي أصيل',
            price: it.unitPrice || it.price || 0,
            originalPrice: it.unitPrice || it.price || 0,
            images: [it.productImage || it.image || 'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=600&q=80'],
            sellerId: it.sellerId || '',
            sellerName: it.sellerName || 'ورشة الصعيد التراثية',
            sellerGovernorate: it.sellerGovernorate || 'قنا',
            categoryId: 'cat-pottery',
            categoryName: 'الفخار والخزف',
            inStock: true,
            stockCount: 10,
            rating: 5,
            reviewCount: 1,
            isHandmade: true,
            heritageGovernorate: it.sellerGovernorate || 'قنا',
            approvalStatus: 'approved' as const,
            description: it.productTitle || it.title || 'منتج تراثي مصنوع يدوياً في صعيد مصر',
          };

        return {
          product,
          quantity: it.quantity || 1,
          selectedColor: it.selectedColor,
          customNote: it.customNote,
        };
      })
    : [];

  return {
    ...ord,
    id: ord.id || `ord-${Date.now()}`,
    orderNumber: ord.orderNumber || `SAED-${String(ord.id || '').replace(/\D/g, '').slice(-4) || '1042'}`,
    buyerId: ord.buyerId || 'user-buyer-1',
    buyerName: ord.buyerName || ord.shippingAddress?.fullName || 'عميل وه',
    buyerPhone: ord.buyerPhone || ord.shippingAddress?.phone || '01000000000',
    shippingAddress: {
      fullName: ord.shippingAddress?.fullName || ord.shippingAddress?.buyerName || ord.buyerName || 'عميل وه',
      phone: ord.shippingAddress?.phone || ord.shippingAddress?.buyerPhone || ord.buyerPhone || '01000000000',
      governorate: (ord.shippingAddress?.governorate || 'القاهرة') as Governorate,
      city: ord.shippingAddress?.city || 'المدينة',
      streetAddress: ord.shippingAddress?.streetAddress || ord.shippingAddress?.address || 'العنوان',
      buildingNo: ord.shippingAddress?.buildingNo || '',
      notes: ord.shippingAddress?.notes || ord.notes || '',
    },
    items,
    status: ord.status || 'pending',
    paymentMethod: ord.paymentMethod || 'online_gateway',
    paymentStatus: ord.paymentStatus || 'pending',
    paymentReference: ord.paymentReference,
    paymentUrl: ord.paymentUrl,
    subtotal: ord.subtotal || 0,
    shippingFee: ord.shippingFee ?? 45,
    discountAmount: ord.discountAmount || 0,
    total: ord.total || 0,
    createdAt: ord.createdAt || new Date().toISOString(),
    updatedAt: ord.updatedAt || new Date().toISOString(),
    trackingNumber: ord.trackingNumber || `EG-SAED-${Math.floor(1000 + Math.random() * 9000)}`,
    timeline: Array.isArray(ord.timeline) && ord.timeline.length > 0 ? ord.timeline : [
      { status: ord.status || 'pending', title: 'تم استلام الطلب', description: 'تم إنشاء الطلب بنجاح', time: 'الآن', done: true },
    ],
    sellerIds: ord.sellerIds || [],
  };
};

export const PAGE_ROUTES: Record<ActivePage, string> = {
  home: '/',
  intro: '/film',
  explore: '/explore',

  'governorate-details': '/governorates/:slug',

  map: '/map',

  places: '/places',
  'place-details': '/places/:slug',

  market: '/market',
  profile: '/profile',

  people: '/people',
  'person-details': '/people/:slug',

  food: '/food',
  'food-details': '/food/:slug',

  events: '/events',
  'event-details': '/events/:slug',

  'global-search': '/global-search',

  quize: '/quiz',
  'cultural-cms': '/admin-cultural-cms',

  // Market
  'wah-market': '/market',
  products: '/products',
  'product-details': '/products/:id',
  'product-detail': '/products/:id',

  categories: '/categories',
  'category-details': '/categories/:id',

  crafts: '/crafts',

  reels: '/reels',

  sellers: '/sellers',
  'seller-details': '/sellers/:id',

  wholesale: '/wholesale',
  search: '/search',

  // Buyer
  cart: '/cart',
  checkout: '/checkout',
  orders: '/orders',
  'order-details': '/orders/:id',
  favorites: '/favorites',
  notifications: '/notifications',
  messages: '/messages',
  'buyer-account': '/profile',

  // Seller
  'seller-dashboard': '/seller-dashboard',
  'seller-products': '/seller-products',
  'seller-inventory': '/seller-inventory',
  'seller-orders': '/seller-orders',
  'seller-messages': '/seller-messages',
  'seller-payouts': '/seller-payouts',
  'seller-analytics': '/seller-analytics',
  'seller-account': '/seller-account',
  'seller-reviews': '/seller/reviews',

  // Admin
  'admin-dashboard': '/admin-dashboard',
  'admin-cultural-cms': '/admin-cultural-cms',
  'admin-map-editor': '/admin-map-editor',
  'admin-sellers': '/admin-sellers',
  'admin-products': '/admin-products',
  'admin-buyers': '/admin-buyers',
  'admin-orders': '/admin-orders',
  'admin-payouts': '/admin-payouts',
  'admin-categories': '/admin-categories',
  'admin-discounts': '/admin-discounts',
  'admin-reports': '/admin-reports',
  'admin-audit-logs': '/admin-audit-logs',
  'admin-shipping': '/admin-shipping',
  'admin-settings': '/admin-settings',

  'admin-media': '/admin-media',
  'admin-events': '/admin-events',
  'admin-events-manager': '/admin-events-manager',
  'reset-password': '/reset-password',
  help: '/help',
  contact: '/contact',
  privacy: '/privacy',
  terms: '/terms',
};

export function getInitialNavigationState(initialUrl?: string): {
  page: ActivePage;
  productId: string | null;
  categoryId: string | null;
  sellerId: string | null;
  orderId: string | null;
  searchQuery: string;
  governorateSlug?: string | null;
  placeSlug?: string | null;
  craftSlug?: string | null;
  storySlug?: string | null;
  personSlug?: string | null;
  foodSlug?: string | null;
  eventSlug?: string | null;
} {
  if (!initialUrl && typeof window === 'undefined') {
    return { page: 'home', productId: null, categoryId: null, sellerId: null, orderId: null, searchQuery: '' };
  }

  const url = initialUrl
    ? new URL(initialUrl, 'https://wah.invalid')
    : new URL(window.location.href);
  const rawPath = url.pathname.replace(/\/+$/, '') || '/';
  const search = url.search;
  const hash = url.hash;
  const readStoredValue = (key: string): string | null => {
    try {
      return typeof window === 'undefined' ? null : window.sessionStorage.getItem(key);
    } catch {
      return null;
    }
  };
  const saveStoredValue = (key: string, value: string): void => {
    try {
      if (typeof window !== 'undefined') window.sessionStorage.setItem(key, value);
    } catch {
      // Session storage is optional; the route itself remains usable.
    }
  };

  const params = new URLSearchParams(search);
  if (hash && hash.includes('?')) {
    const hashParams = new URLSearchParams(hash.split('?')[1]);
    hashParams.forEach((val, key) => {
      if (!params.has(key)) params.set(key, val);
    });
  }

  const idFromQuery = params.get('id');
  const slugFromQuery = params.get('slug');
  const queryTerm = params.get('q') || params.get('search') || '';
  const pageParam = params.get('page') as ActivePage | null;

  // 1. Direct Deep-Linking Priority via Explicit Query Parameters
  if (
    rawPath === '/film' ||
    rawPath === '/intro' ||
    params.get('intro') === 'true' ||
    params.get('intro') === '1' ||
    params.get('film') === 'true' ||
    params.get('film') === '1' ||
    hash === '#intro' ||
    hash === '#film'
  ) {
    return { page: 'intro', productId: null, categoryId: null, sellerId: null, orderId: null, searchQuery: queryTerm };
  }

  const reelId = params.get('reel') || params.get('reelId');
  if (reelId) {
    saveStoredValue('wah_selected_reel_id', reelId);
    return { page: 'reels', productId: null, categoryId: null, sellerId: null, orderId: null, searchQuery: queryTerm };
  }

  const productId = params.get('product') || params.get('productId') || (pageParam === 'product-details' ? idFromQuery : null);
  if (productId) {
    return { page: 'product-details', productId, categoryId: null, sellerId: null, orderId: null, searchQuery: queryTerm };
  }

  const sellerId = params.get('seller') || params.get('sellerId') || (pageParam === 'seller-details' ? idFromQuery : null);
  if (sellerId) {
    return { page: 'seller-details', productId: null, categoryId: null, sellerId, orderId: null, searchQuery: queryTerm };
  }

  const orderId = params.get('order') || params.get('orderId') || (pageParam === 'order-details' ? idFromQuery : null);
  if (orderId) {
    return { page: 'order-details', productId: null, categoryId: null, sellerId: null, orderId, searchQuery: queryTerm };
  }

  const categoryId = params.get('category') || params.get('categoryId') || (pageParam === 'category-details' ? idFromQuery : null);
  if (categoryId) {
    return { page: 'category-details', productId: null, categoryId, sellerId: null, orderId: null, searchQuery: queryTerm };
  }

  const placeSlug = params.get('place') || params.get('placeSlug') || (pageParam === 'place-details' ? slugFromQuery : null);
  if (placeSlug) {
    return { page: 'place-details', productId: null, categoryId: null, sellerId: null, orderId: null, searchQuery: queryTerm, placeSlug };
  }

  const craftSlug = params.get('craft') || params.get('craftSlug') || ((pageParam as any) === 'cultural-craft-details' || (pageParam as any) === 'craft-details' ? slugFromQuery : null);
  if (craftSlug) {
    return { page: 'home', productId: null, categoryId: null, sellerId: null, orderId: null, searchQuery: queryTerm };
  }

  const storySlug = params.get('story') || params.get('storySlug');
  if (storySlug || (pageParam as string) === 'stories' || (pageParam as string) === 'story-details' || rawPath === '/about' || (pageParam as string) === 'about') {
    return { page: 'home', productId: null, categoryId: null, sellerId: null, orderId: null, searchQuery: queryTerm };
  }

  const personSlug = params.get('person') || params.get('personSlug') || (pageParam === 'person-details' ? slugFromQuery : null);
  if (personSlug) {
    return { page: 'person-details', productId: null, categoryId: null, sellerId: null, orderId: null, searchQuery: queryTerm, personSlug };
  }

  const foodSlug = params.get('food') || params.get('foodSlug') || (pageParam === 'food-details' ? slugFromQuery : null);
  if (foodSlug) {
    return { page: 'food-details', productId: null, categoryId: null, sellerId: null, orderId: null, searchQuery: queryTerm, foodSlug };
  }

  const eventSlug = params.get('event') || params.get('eventSlug') || (pageParam === 'event-details' ? slugFromQuery : null);
  if (eventSlug) {
    return { page: 'event-details', productId: null, categoryId: null, sellerId: null, orderId: null, searchQuery: queryTerm, eventSlug };
  }

  const isValidRouteIdentifier = (val: string | null | undefined): boolean => {
    if (!val) return false;
    const trimmed = val.trim();
    if (!trimmed || trimmed.includes('[object') || trimmed === 'undefined' || trimmed === 'null') {
      return false;
    }
    return true;
  };

  const sanitizeStoredSlug = (val: string | null | undefined): string | null => {
    return isValidRouteIdentifier(val) ? val!.trim() : null;
  };

  // 2. Dynamic RESTful Path-based Routes with URL decoding
  if (rawPath === '/governorates' || rawPath.startsWith('/governorates/')) {
    const rawCandidate = slugFromQuery || (rawPath.startsWith('/governorates/') ? decodeURIComponent(rawPath.split('/')[2] || '') : null);
    if (isValidRouteIdentifier(rawCandidate)) {
      return { page: 'governorate-details', productId: null, categoryId: null, sellerId: null, orderId: null, searchQuery: queryTerm, governorateSlug: rawCandidate!.trim() };
    }
    return { page: 'map', productId: null, categoryId: null, sellerId: null, orderId: null, searchQuery: queryTerm };
  }

  if (rawPath === '/places' || rawPath.startsWith('/places/') || rawPath === '/heritage/places' || rawPath.startsWith('/heritage/places/')) {
    const rawCandidate = slugFromQuery || (rawPath.startsWith('/heritage/places/') ? decodeURIComponent(rawPath.split('/')[3] || '') : (rawPath.startsWith('/places/') ? decodeURIComponent(rawPath.split('/')[2] || '') : null));
    if (isValidRouteIdentifier(rawCandidate)) {
      return { page: 'place-details', productId: null, categoryId: null, sellerId: null, orderId: null, searchQuery: queryTerm, placeSlug: rawCandidate!.trim() };
    }
    return { page: 'places', productId: null, categoryId: null, sellerId: null, orderId: null, searchQuery: queryTerm };
  }

  if (rawPath === '/cultural-crafts' || rawPath.startsWith('/cultural-crafts/')) {
    return { page: 'home', productId: null, categoryId: null, sellerId: null, orderId: null, searchQuery: queryTerm };
  }

  if (rawPath === '/stories' || rawPath.startsWith('/stories/')) {
    return { page: 'home', productId: null, categoryId: null, sellerId: null, orderId: null, searchQuery: queryTerm };
  }

  if (rawPath === '/people' || rawPath.startsWith('/people/')) {
    const rawCandidate = slugFromQuery || (rawPath.startsWith('/people/') ? decodeURIComponent(rawPath.split('/')[2] || '') : null);
    if (isValidRouteIdentifier(rawCandidate)) {
      return { page: 'person-details', productId: null, categoryId: null, sellerId: null, orderId: null, searchQuery: queryTerm, personSlug: rawCandidate!.trim() };
    }
    return { page: 'people', productId: null, categoryId: null, sellerId: null, orderId: null, searchQuery: queryTerm };
  }

  if (rawPath === '/food' || rawPath.startsWith('/food/')) {
    const rawCandidate = slugFromQuery || (rawPath.startsWith('/food/') ? decodeURIComponent(rawPath.split('/')[2] || '') : null);
    if (isValidRouteIdentifier(rawCandidate)) {
      return { page: 'food-details', productId: null, categoryId: null, sellerId: null, orderId: null, searchQuery: queryTerm, foodSlug: rawCandidate!.trim() };
    }
    return { page: 'food', productId: null, categoryId: null, sellerId: null, orderId: null, searchQuery: queryTerm };
  }

  if (rawPath === '/events' || rawPath.startsWith('/events/')) {
    const rawCandidate = slugFromQuery || (rawPath.startsWith('/events/') ? decodeURIComponent(rawPath.split('/')[2] || '') : null);
    if (isValidRouteIdentifier(rawCandidate)) {
      return { page: 'event-details', productId: null, categoryId: null, sellerId: null, orderId: null, searchQuery: queryTerm, eventSlug: rawCandidate!.trim() };
    }
    return { page: 'events', productId: null, categoryId: null, sellerId: null, orderId: null, searchQuery: queryTerm };
  }

  if (rawPath === '/products' || rawPath.startsWith('/products/')) {
    const pId = idFromQuery || (rawPath.startsWith('/products/') ? decodeURIComponent(rawPath.split('/')[2] || '') : null);
    if (pId) {
      return { page: 'product-details', productId: pId, categoryId: null, sellerId: null, orderId: null, searchQuery: queryTerm };
    }
    return { page: 'products', productId: null, categoryId: null, sellerId: null, orderId: null, searchQuery: queryTerm };
  }

  if (rawPath === '/categories' || rawPath.startsWith('/categories/')) {
    const cId = idFromQuery || (rawPath.startsWith('/categories/') ? decodeURIComponent(rawPath.split('/')[2] || '') : null);
    if (cId) {
      return { page: 'category-details', productId: null, categoryId: cId, sellerId: null, orderId: null, searchQuery: queryTerm };
    }
    return { page: 'categories', productId: null, categoryId: null, sellerId: null, orderId: null, searchQuery: queryTerm };
  }

  if (rawPath === '/sellers' || rawPath.startsWith('/sellers/')) {
    const sId = idFromQuery || (rawPath.startsWith('/sellers/') ? decodeURIComponent(rawPath.split('/')[2] || '') : null);
    if (sId) {
      return { page: 'seller-details', productId: null, categoryId: null, sellerId: sId, orderId: null, searchQuery: queryTerm };
    }
    return { page: 'sellers', productId: null, categoryId: null, sellerId: null, orderId: null, searchQuery: queryTerm };
  }

  if (rawPath === '/orders' || rawPath.startsWith('/orders/')) {
    const ordId = idFromQuery || (rawPath.startsWith('/orders/') ? decodeURIComponent(rawPath.split('/')[2] || '') : null);
    if (ordId) {
      return { page: 'order-details', productId: null, categoryId: null, sellerId: null, orderId: ordId, searchQuery: queryTerm };
    }
    return { page: 'orders', productId: null, categoryId: null, sellerId: null, orderId: null, searchQuery: queryTerm };
  }

  if (rawPath === '/reels' || rawPath.startsWith('/reels/')) {
    const rId = rawPath.startsWith('/reels/') ? decodeURIComponent(rawPath.split('/')[2] || '') : null;
    if (rId) {
      saveStoredValue('wah_selected_reel_id', rId);
    }
    return { page: 'reels', productId: null, categoryId: null, sellerId: null, orderId: null, searchQuery: queryTerm };
  }

  // Explicit mappings
  if (rawPath === '/' || rawPath === '') {
    const saved = initialUrl ? null : readStoredValue('elsa3ed_active_page') as ActivePage | null;
    if (saved && PAGE_ROUTES[saved] && saved !== 'home') {
      return {
        page: saved,
        productId: sanitizeStoredSlug(readStoredValue('elsa3ed_selected_product_id')),
        categoryId: sanitizeStoredSlug(readStoredValue('elsa3ed_selected_category_id')),
        sellerId: sanitizeStoredSlug(readStoredValue('elsa3ed_selected_seller_id')),
        orderId: sanitizeStoredSlug(readStoredValue('elsa3ed_selected_order_id')),
        searchQuery: queryTerm,
        governorateSlug: sanitizeStoredSlug(readStoredValue('wah_selected_governorate_slug')),
        placeSlug: sanitizeStoredSlug(readStoredValue('wah_selected_place_slug')),
        craftSlug: sanitizeStoredSlug(readStoredValue('wah_selected_craft_slug')),
        storySlug: sanitizeStoredSlug(readStoredValue('wah_selected_story_slug')),
        personSlug: sanitizeStoredSlug(readStoredValue('wah_selected_person_slug')),
        foodSlug: sanitizeStoredSlug(readStoredValue('wah_selected_food_slug')),
        eventSlug: sanitizeStoredSlug(readStoredValue('wah_selected_event_slug')),
      };
    }
    return { page: 'home', productId: null, categoryId: null, sellerId: null, orderId: null, searchQuery: queryTerm };
  }

  if (rawPath === '/market') {
    return { page: 'market', productId: null, categoryId: null, sellerId: null, orderId: null, searchQuery: queryTerm };
  }

  if (rawPath === '/search') {
    return { page: 'search', productId: null, categoryId: null, sellerId: null, orderId: null, searchQuery: queryTerm };
  }

  if (rawPath === '/global-search') {
    return { page: 'global-search', productId: null, categoryId: null, sellerId: null, orderId: null, searchQuery: queryTerm };
  }

  if (rawPath === '/profile' || rawPath === '/buyer-account') {
    return { page: 'buyer-account', productId: null, categoryId: null, sellerId: null, orderId: null, searchQuery: queryTerm };
  }

  for (const [pageKey, routePattern] of Object.entries(PAGE_ROUTES) as [ActivePage, string][]) {
    if (routePattern === rawPath) {
      return { page: pageKey, productId: null, categoryId: null, sellerId: null, orderId: null, searchQuery: queryTerm };
    }
  }

  const saved = initialUrl ? null : readStoredValue('elsa3ed_active_page') as ActivePage | null;
  if (saved && PAGE_ROUTES[saved]) {
    return {
      page: saved,
      productId: readStoredValue('elsa3ed_selected_product_id'),
      categoryId: readStoredValue('elsa3ed_selected_category_id'),
      sellerId: readStoredValue('elsa3ed_selected_seller_id'),
      orderId: readStoredValue('elsa3ed_selected_order_id'),
      searchQuery: queryTerm,
      governorateSlug: readStoredValue('wah_selected_governorate_slug'),
      placeSlug: readStoredValue('wah_selected_place_slug'),
      craftSlug: readStoredValue('wah_selected_craft_slug'),
      storySlug: readStoredValue('wah_selected_story_slug'),
      personSlug: readStoredValue('wah_selected_person_slug'),
      foodSlug: readStoredValue('wah_selected_food_slug'),
      eventSlug: readStoredValue('wah_selected_event_slug'),
    };
  }

  return { page: 'home', productId: null, categoryId: null, sellerId: null, orderId: null, searchQuery: queryTerm };
}
