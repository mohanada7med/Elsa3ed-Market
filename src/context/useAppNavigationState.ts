import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ActivePage } from '../types';
import { getInitialNavigationState, PAGE_ROUTES } from './slices/navigationConstants';

export function useAppNavigationState(initialUrl?: string) {
  const initialNav = useMemo(() => getInitialNavigationState(initialUrl), [initialUrl]);
  const [activePage, setActivePageState] = useState<ActivePage>(initialNav.page);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(initialNav.productId);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(initialNav.categoryId);
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string | 'all'>(initialNav.categoryId || 'all');
  const [selectedSellerId, setSelectedSellerId] = useState<string | null>(initialNav.sellerId);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(initialNav.orderId);
  const [selectedGovernorateSlug, setSelectedGovernorateSlug] = useState<string | null>(initialNav.governorateSlug || null);
  const [selectedPlaceSlug, setSelectedPlaceSlug] = useState<string | null>(initialNav.placeSlug || null);
  const [selectedCraftSlug, setSelectedCraftSlug] = useState<string | null>(initialNav.craftSlug || null);
  const [selectedStorySlug, setSelectedStorySlug] = useState<string | null>(initialNav.storySlug || null);
  const [selectedPersonSlug, setSelectedPersonSlug] = useState<string | null>(initialNav.personSlug || null);
  const [selectedFoodSlug, setSelectedFoodSlug] = useState<string | null>(initialNav.foodSlug || null);
  const [selectedEventSlug, setSelectedEventSlug] = useState<string | null>(initialNav.eventSlug || null);
  const [showIntroVideo, setShowIntroVideo] = useState(initialNav.page === 'intro');

  const setActivePage = useCallback((pageOrUpdater: ActivePage | ((prev: ActivePage) => ActivePage)) => {
    setActivePageState((prev) => {
      const nextPage = typeof pageOrUpdater === 'function' ? pageOrUpdater(prev) : pageOrUpdater;
      if (typeof nextPage === 'string') {
        const cleaned = nextPage.replace(/^\/+/, '').replace(/\/+$/, '');
        if (cleaned === 'notifications' || cleaned === 'notification') return 'notifications';
        if (cleaned === 'orders' || cleaned === 'order') return 'orders';
        if (cleaned === 'products' || cleaned === 'market') return 'products';
        if (PAGE_ROUTES[cleaned as ActivePage]) return cleaned as ActivePage;
      }
      return nextPage;
    });
  }, []);

  useEffect(() => {
    if (activePage === 'intro') setShowIntroVideo(true);
  }, [activePage]);

  useEffect(() => {
    const onPopState = () => {
      const path = window.location.pathname.replace(/\/+$/, '') || '/';
      const params = new URLSearchParams(window.location.search);
      setShowIntroVideo(
        path === '/film' ||
        params.get('intro') === 'true' ||
        params.get('intro') === '1' ||
        params.get('film') === 'true' ||
        params.get('film') === '1' ||
        window.location.hash === '#intro' ||
        window.location.hash === '#film'
      );

      const nav = getInitialNavigationState();
      setActivePage(nav.page);
      if (nav.productId !== undefined) setSelectedProductId(nav.productId);
      if (nav.categoryId !== undefined) {
        setSelectedCategoryId(nav.categoryId);
        setSelectedCategoryFilter(nav.categoryId || 'all');
      }
      if (nav.sellerId !== undefined) setSelectedSellerId(nav.sellerId);
      if (nav.orderId !== undefined) setSelectedOrderId(nav.orderId);
      if (nav.governorateSlug !== undefined) setSelectedGovernorateSlug(nav.governorateSlug);
      if (nav.placeSlug !== undefined) setSelectedPlaceSlug(nav.placeSlug);
      if (nav.craftSlug !== undefined) setSelectedCraftSlug(nav.craftSlug);
      if (nav.storySlug !== undefined) setSelectedStorySlug(nav.storySlug);
      if (nav.personSlug !== undefined) setSelectedPersonSlug(nav.personSlug);
      if (nav.foodSlug !== undefined) setSelectedFoodSlug(nav.foodSlug);
      if (nav.eventSlug !== undefined) setSelectedEventSlug(nav.eventSlug);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [
    setActivePage,
    setSelectedProductId,
    setSelectedCategoryId,
    setSelectedCategoryFilter,
    setSelectedSellerId,
    setSelectedOrderId,
    setSelectedGovernorateSlug,
    setSelectedPlaceSlug,
    setSelectedCraftSlug,
    setSelectedStorySlug,
    setSelectedPersonSlug,
    setSelectedFoodSlug,
    setSelectedEventSlug,
    setShowIntroVideo,
  ]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      sessionStorage.setItem('elsa3ed_active_page', activePage);
      const isDynamicRoute = [
        'product-details', 'product-detail', 'category-details', 'seller-details', 'order-details',
        'governorate-details', 'place-details',
        'person-details', 'food-details', 'event-details'
      ].includes(activePage);
      if (!isDynamicRoute) {
        const currentPath = window.location.pathname.replace(/\/+$/, '') || '/';
        const expectedPath = PAGE_ROUTES[activePage] || (activePage === 'home' ? '/' : `/${activePage}`);
        if (currentPath !== expectedPath) {
          window.history.pushState({ page: activePage }, '', expectedPath);
        }
      }
    } catch { }
    try {
      window.scrollTo({ top: 0, behavior: 'instant' });
    } catch { }
  }, [activePage]);

  return {
    initialNav,
    activePage,
    setActivePage,
    selectedProductId,
    setSelectedProductId,
    selectedCategoryId,
    setSelectedCategoryId,
    selectedCategoryFilter,
    setSelectedCategoryFilter,
    selectedSellerId,
    setSelectedSellerId,
    selectedOrderId,
    setSelectedOrderId,
    selectedGovernorateSlug,
    setSelectedGovernorateSlug,
    selectedPlaceSlug,
    setSelectedPlaceSlug,
    selectedCraftSlug,
    setSelectedCraftSlug,
    selectedStorySlug,
    setSelectedStorySlug,
    selectedPersonSlug,
    setSelectedPersonSlug,
    selectedFoodSlug,
    setSelectedFoodSlug,
    selectedEventSlug,
    setSelectedEventSlug,
    showIntroVideo,
    setShowIntroVideo
  };
}
