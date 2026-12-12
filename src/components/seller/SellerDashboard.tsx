import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useApp } from '../../context/AppContext.tsx';
import { Product, Governorate, OrderStatus, ProductStatus, CraftReel, Review, WholesaleTier } from '../../types.ts';
import { api } from '../../services/api.ts';
import { craftReelsService } from '../../services/craftReelsService.ts';
import { SellerPayouts } from './SellerPayouts.tsx';
import { SellerOrdersPanel } from './SellerOrdersPanel.tsx';
import { NotificationsManager } from '../common/NotificationsManager.tsx';
import { RefreshDataButton } from '../common/RefreshDataButton.tsx';
import { ReelUploadModal } from '../common/ReelUploadModal.tsx';
import { ReelEditModal } from '../common/ReelEditModal.tsx';
import { CraftReelsModal } from '../public/CraftReelsModal.tsx';
import { ChatView } from '../chat/ChatView.tsx';
import { DeleteAccountModal } from '../common/DeleteAccountModal.tsx';
import { SellerPromotionPanel } from './SellerPromotionPanel.tsx';
import { ArtisanLiteDashboard } from './ArtisanLiteDashboard.tsx';
import { formatArabicNumber, toArabicDigits, toWesternDigits } from '../../utils/arabicNumbers.ts';
import {
  Store,
  Building2,
  Package,
  DollarSign,
  Star,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  Clock,
  Truck,
  ArrowUpRight,
  TrendingUp,
  CreditCard,
  Settings,
  Bell,
  ChevronRight,
  Sparkles,
  Phone,
  Mail,
  MapPin,
  X,
  Save,
  Send,
  CornerDownLeft,
  AlertCircle,
  FileText,
  Boxes,
  History,
  AlertTriangle,
  RefreshCw,
  Sliders,
  Check,
  ShieldAlert,
  XCircle,
  Upload,
  Image as ImageIcon,
  Loader2,
  User,
  Camera,
  Palette,
  Eye,
  Link as LinkIcon,
  Layers,
  Info,
  Film,
  Play,
  Share2,
  Heart,
  Music,
  MessageSquare,
  PanelLeft,
  Columns2,
  StretchHorizontal,
  LayoutGrid,
  Search,
  Menu,
  ChevronLeft,
  SlidersHorizontal
} from 'lucide-react';

// ==========================================
// 1. مصفوفة صور غلاف الورشة المعتمدة
// ==========================================
interface WorkshopCoverPreset {
  id: string;
  title: string;
  craft: string;
  craftCategory: 'pottery' | 'tally' | 'weaving' | 'khous' | 'sculpture';
  url: string;
}

const STATIC_WORKSHOP_COVERS: WorkshopCoverPreset[] = [
  {
    id: 'cover-1',
    title: 'ورشة الفخار',
    craft: 'تشكيل الفخار اليدوي',
    craftCategory: 'pottery',
    url: 'https://res.cloudinary.com/kuana1nl/image/upload/v1789225979/38796941-1937-41aa-b0cd-3619e161219a.png',
  },
  {
    id: 'cover-2',
    title: 'ورشة التلي',
    craft: 'تطريز التلي الصعيدي',
    craftCategory: 'tally',
    url: 'https://res.cloudinary.com/kuana1nl/image/upload/v1789226376/6096106f-bff1-463f-b82d-2b999259e734.png',
  },
  {
    id: 'cover-3',
    title: 'أنوال الكليم اليدوي',
    craft: 'غزل ونسيج صوف طبيعي',
    craftCategory: 'weaving',
    url: 'https://res.cloudinary.com/kuana1nl/image/upload/v1789226417/94e7d0f5-d39a-438d-8dca-7b5f84064ac4.png',
  },
  {
    id: 'cover-4',
    title: 'ورشة الخوص وسعف النخيل',
    craft: 'جدل الخوص وسلال التمر',
    craftCategory: 'khous',
    url: 'https://res.cloudinary.com/kuana1nl/image/upload/v1789226500/54cc63f6-5896-43cb-b786-d9c28c38d045.png',
  },
];

type SellerTab =
  | 'overview'
  | 'orders'
  | 'products'
  | 'inventory'
  | 'messages'
  | 'payouts'
  | 'reels'
  | 'notifications'
  | 'settings'
  | 'reports'
  | 'promotion'
  | 'reviews';

const MAX_COMPRESSED_PRODUCT_IMAGE_BYTES = 2 * 1024 * 1024;
const MAX_PRODUCT_IMAGE_EDGE = 1600;

async function prepareProductImage(file: File): Promise<string> {
  const sourceUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('تعذر فتح الصورة المختارة'));
      image.src = sourceUrl;
    });

    const scale = Math.min(1, MAX_PRODUCT_IMAGE_EDGE / Math.max(image.naturalWidth, image.naturalHeight));
    let width = Math.max(1, Math.round(image.naturalWidth * scale));
    let height = Math.max(1, Math.round(image.naturalHeight * scale));
    let quality = 0.84;
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');

    if (!context) {
      throw new Error('تعذر تجهيز الصورة للرفع، جرب صورة تانية');
    }

    for (let attempt = 0; attempt < 10; attempt += 1) {
      canvas.width = width;
      canvas.height = height;
      context.drawImage(image, 0, 0, width, height);

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (result) => result
            ? resolve(result)
            : reject(new Error('تعذر ضغط الصورة قبل رفعها')),
          'image/webp',
          quality
        );
      });

      if (blob.size <= MAX_COMPRESSED_PRODUCT_IMAGE_BYTES) {
        return await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') {
              resolve(reader.result);
            } else {
              reject(new Error('تعذر قراءة الصورة بعد تجهيزها'));
            }
          };
          reader.onerror = () => reject(new Error('تعذر قراءة الصورة بعد تجهيزها'));
          reader.readAsDataURL(blob);
        });
      }

      if (quality > 0.62) {
        quality -= 0.1;
      } else {
        width = Math.max(1, Math.round(width * 0.85));
        height = Math.max(1, Math.round(height * 0.85));
        quality = 0.84;
      }
    }

    throw new Error('حجم الصورة كبير ومش قادرين نجهزها للرفع. اختار صورة أصغر.');
  } finally {
    URL.revokeObjectURL(sourceUrl);
  }
}

export const SellerDashboard: React.FC = () => {
  const {
    activePage,
    currentUser,
    sellerProducts,
    refreshSellerProducts,
    addProduct,
    createSellerCategory,
    submitProductForReview,
    updateProduct,
    deleteProduct,
    orders,
    refreshOrders,
    updateOrderStatus,
    categories,
    sellers,
    refreshSellers,
    setActivePage,
    addToast,
    sellerInventory,
    refreshSellerInventory,
    updateInventoryStock,
    stockMovements,
    refreshStockMovements,
    sellerStats,
    refreshSellerStats,
    updateSellerProfile,
    chatUnreadCount,
    openChatWithBuyer,
    confirmModal,
    openReportModal
  } = useApp();

  const [activeTab, setActiveTab] = useState<SellerTab>('overview');
  const [lastSellerRefreshAt, setLastSellerRefreshAt] = useState<Date | null>(null);

  // Multi-Layout Modes for Artisan Seller Dashboard
  type SellerLayoutMode = 'lite' | 'sidebar' | 'compact-rail' | 'full-hub' | 'bento';
  const [layoutMode, setLayoutMode] = useState<SellerLayoutMode>('sidebar');

  useEffect(() => {
    const saved = localStorage.getItem('wah_seller_layout_mode');
    if (saved === 'lite' || saved === 'sidebar' || saved === 'compact-rail') {
      setLayoutMode(saved as SellerLayoutMode);
      return;
    }
    if (window.innerWidth < 768) {
      setLayoutMode('lite');
    }
  }, []);

  const handleLayoutChange = (mode: SellerLayoutMode) => {
    setLayoutMode(mode);
    if (typeof window !== 'undefined') {
      localStorage.setItem('wah_seller_layout_mode', mode);
    }
  };

  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [navSearchQuery, setNavSearchQuery] = useState('');
  const [activeHubSection, setActiveHubSection] = useState<string>('all');

  const handleSelectTab = (tab: typeof activeTab) => {
    setActiveTab(tab);
    setIsMobileNavOpen(false);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', tab);
      window.history.replaceState({}, '', url);
      const pane = document.getElementById('seller-main-pane');
      if (pane) {
        pane.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  };

  // Reels Management State
  const [reels, setReels] = useState<CraftReel[]>([]);
  const [isReelUploadOpen, setIsReelUploadOpen] = useState(false);
  const [sellerEditingReel, setSellerEditingReel] = useState<CraftReel | null>(null);
  const [isSellerReelEditOpen, setIsSellerReelEditOpen] = useState(false);
  const [selectedReelPreviewId, setSelectedReelPreviewId] = useState<string | null>(null);
  const [isReelPreviewOpen, setIsReelPreviewOpen] = useState(false);

  // تصنيف وتصفية صور الغلاف المعتمدة
  const [workshopCraftFilter, setWorkshopCraftFilter] = useState<'all' | 'pottery' | 'tally' | 'weaving' | 'khous' | 'sculpture'>('all');
  const [sellerProductStatusFilter, setSellerProductStatusFilter] =
    useState<'all' | 'draft' | 'pending' | 'approved' | 'rejected' | 'low-stock' | 'out-of-stock'>('all');
  const [sellerProductSearch, setSellerProductSearch] = useState('');
  const [lowStockThreshold, setLowStockThreshold] = useState<number>(5);
  const lowStockHydratedRef = useRef(false);

  useEffect(() => {
    const saved = Number(localStorage.getItem('wah_seller_low_stock_threshold'));
    if (Number.isFinite(saved) && saved > 0) {
      setLowStockThreshold(saved);
    }
    lowStockHydratedRef.current = true;
  }, []);

  useEffect(() => {
    if (!lowStockHydratedRef.current) return;
    localStorage.setItem('wah_seller_low_stock_threshold', String(lowStockThreshold));
  }, [lowStockThreshold]);

  const filteredWorkshopImages = useMemo(() => {
    if (workshopCraftFilter === 'all') return STATIC_WORKSHOP_COVERS;
    return STATIC_WORKSHOP_COVERS.filter((img) => img.craftCategory === workshopCraftFilter);
  }, [workshopCraftFilter]);

  const effectiveSellerId = currentUser?.sellerId || currentUser?.id;

  // احتساب التقييم الحقيقي الموثق للورشة
  const ratingStats = useMemo(() => {
    if (sellerStats?.rating && typeof sellerStats.rating === 'number' && sellerStats.rating > 0) {
      return {
        average: formatArabicNumber(sellerStats.rating, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
        count: sellerStats.reviewCount || 0
      };
    }

    const totalReviews = sellerProducts.reduce((sum, p) => sum + (p.reviewCount || 0), 0);
    const totalPoints = sellerProducts.reduce(
      (sum, p) => sum + (p.rating || 0) * (p.reviewCount || 0),
      0
    );

    return {
      average: totalReviews > 0
        ? formatArabicNumber(totalPoints / totalReviews, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
        : null,
      count: totalReviews
    };
  }, [sellerStats, sellerProducts]);

  const sellerTargetIds = useMemo(() => {
    return Array.from(
      new Set([currentUser?.sellerId, currentUser?.id, effectiveSellerId].filter(Boolean))
    ) as string[];
  }, [currentUser?.sellerId, currentUser?.id, effectiveSellerId]);

  const [isLoadingReels, setIsLoadingReels] = useState(false);

  const refreshSellerReelsFromDb = async () => {
    if (!effectiveSellerId && sellerTargetIds.length === 0) {
      setReels([]);
      return;
    }
    setIsLoadingReels(true);
    try {
      const allDbReels = await craftReelsService.fetchReelsFromDb({
        sellerId: effectiveSellerId
      });
      const myReels = (allDbReels || []).filter(
        (r) => r.sellerId && sellerTargetIds.includes(r.sellerId)
      );
      setReels(myReels);
    } catch {
      const localReels = craftReelsService.getReelsBySeller(effectiveSellerId || '', currentUser?.id);
      setReels(localReels);
    } finally {
      setIsLoadingReels(false);
    }
  };

  const sellerReels = useMemo(() => {
    return reels.filter((r) => r.sellerId && sellerTargetIds.includes(r.sellerId));
  }, [reels, sellerTargetIds]);

  const filteredSellerProducts = useMemo(() => {
    const query = sellerProductSearch.trim().toLowerCase();
    return sellerProducts.filter((product) => {
      const matchesSearch =
        !query ||
        product.title.toLowerCase().includes(query) ||
        product.categoryName?.toLowerCase().includes(query) ||
        product.id.toLowerCase().includes(query);
      const matchesStatus =
        sellerProductStatusFilter === 'all' ||
        (sellerProductStatusFilter === 'low-stock'
          ? product.stockCount > 0 && product.stockCount <= lowStockThreshold
          : sellerProductStatusFilter === 'out-of-stock'
            ? product.stockCount === 0
            : product.approvalStatus === sellerProductStatusFilter);
      return matchesSearch && matchesStatus;
    });
  }, [sellerProducts, sellerProductSearch, sellerProductStatusFilter, lowStockThreshold]);

  useEffect(() => {
    refreshSellerReelsFromDb();
  }, [effectiveSellerId]);

  const handleReelUploaded = (newReel: CraftReel) => {
    refreshSellerReelsFromDb();
    addToast('تم نشر الفيديو بنجاح', `تم حفظ مقطع "${toArabicDigits(newReel.title)}" في قاعدة البيانات وربطه بورشة عملك`, 'success');
  };

  const handleSellerReelUpdated = (updatedReel: CraftReel) => {
    refreshSellerReelsFromDb();
    addToast('تم تحديث الفيديو', `تم تحديث بيانات الفيديو "${toArabicDigits(updatedReel.title)}" وحفظها في قاعدة البيانات`, 'success');
  };

  const handleDeleteReel = (reelId: string, reelTitle: string) => {
    confirmModal({
      title: 'حذف فيديو من الورشة',
      message: `هل أنت متأكد من حذف مقطع "${toArabicDigits(reelTitle)}" من ورشتك؟`,
      confirmText: 'نعم، حذف الفيديو',
      danger: true,
      onConfirm: async () => {
        try {
          await craftReelsService.deleteReelAsync(currentUser || { role: 'seller', sellerId: effectiveSellerId }, reelId);
          await refreshSellerReelsFromDb();
          addToast('تم حذف الفيديو', `تم حذف مقطع "${toArabicDigits(reelTitle)}" بنجاح من قاعدة البيانات`, 'info');
        } catch (err: any) {
          addToast('خطأ في الحذف', err?.message || 'فشل حذف مقطع الفيديو', 'error');
        }
      }
    });
  };

  useEffect(() => {
    if (activePage === 'seller-products') setActiveTab('products');
    else if (activePage === 'seller-inventory') setActiveTab('inventory');
    else if (activePage === 'seller-orders') setActiveTab('overview');
    else if (activePage === 'seller-messages') setActiveTab('messages');
    else if (activePage === 'seller-payouts' || activePage === 'seller-analytics') setActiveTab('payouts');
    else if (activePage === 'seller-account') setActiveTab('settings');
    else if (activePage === 'seller-reviews') setActiveTab('reviews');
    else if (activePage === 'seller-dashboard') setActiveTab('overview');
  }, [activePage]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const tab = new URLSearchParams(window.location.search).get('tab');
    const validTabs: SellerTab[] = [
      'overview', 'products', 'inventory', 'messages', 'payouts',
      'reels', 'notifications', 'settings', 'reports', 'promotion', 'reviews'
    ];
    if (tab && validTabs.includes(tab as SellerTab)) {
      setActiveTab(tab as SellerTab);
    }
  }, []);

  const currentSeller = sellers.find((s) => s.id === currentUser.sellerId || s.id === currentUser.id);

  // Delete Account Modal State
  const [isDeleteAccountModalOpen, setIsDeleteAccountModalOpen] = useState(false);

  // Product Modal State
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form Fields for Product
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('cat-pottery');
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);
  const [price, setPrice] = useState<number | ''>('');
  const [originalPrice, setOriginalPrice] = useState<number | ''>('');
  const [stockCount, setStockCount] = useState<number | ''>('');
  const [governorate, setGovernorate] = useState<Governorate>('قنا');
  const [isHandmade, setIsHandmade] = useState(true);
  const [description, setDescription] = useState('');
  const [material, setMaterial] = useState('');
  const [craftsmanship, setCraftsmanship] = useState('');
  const [dimensions, setDimensions] = useState('');
  const [weight, setWeight] = useState('');
  const [careInstructions, setCareInstructions] = useState('');
  const [estimatedMakingTime, setEstimatedMakingTime] = useState('');
  const [wholesaleEnabled, setWholesaleEnabled] = useState(false);
  const [wholesaleTiers, setWholesaleTiers] = useState<WholesaleTier[]>([]);
  const [submissionIntent, setSubmissionIntent] = useState<'pending' | 'draft'>('pending');

  // Product Images Cloudinary State
  const [selectedImages, setSelectedImages] = useState<Array<{ file?: File; dataUri: string; name: string }>>([]);
  const [existingImages, setExistingImages] = useState<string[]>([]);
  const [isProcessingImages, setIsProcessingImages] = useState(false);
  const isProcessingImagesRef = useRef(false);
  const [isUploadingImages, setIsUploadingImages] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Stock Update Modal State
  const [isStockModalOpen, setIsStockModalOpen] = useState(false);
  const [stockTargetProduct, setStockTargetProduct] = useState<Product | null>(null);
  const [newStockValue, setNewStockValue] = useState<number>(0);
  const [stockAdjustmentReason, setStockAdjustmentReason] = useState<string>('إنتاج دفعة جديدة بالورشة');
  const [isUpdatingStock, setIsUpdatingStock] = useState(false);

  // Profile & Workshop Identity State
  const [brandName, setBrandName] = useState(currentSeller?.brandName || currentUser.name || 'ورشة عم سعيد الفخاري');
  const [sellerBio, setSellerBio] = useState(currentSeller?.bio || '');
  const [sellerStory, setSellerStory] = useState(currentSeller?.story || '');
  const [sellerOfferings, setSellerOfferings] = useState(currentSeller?.offerings || '');
  const [craftSinceYear, setCraftSinceYear] = useState(
    currentSeller?.craftSinceYear ? String(currentSeller.craftSinceYear) : ''
  );
  const [achievementOrdersCount, setAchievementOrdersCount] = useState(
    currentSeller?.achievementOrdersCount != null ? String(currentSeller.achievementOrdersCount) : ''
  );
  const [achievementSkills, setAchievementSkills] = useState(
    currentSeller?.achievementSkills?.join(', ') || ''
  );
  const [sellerSpecialty, setSellerSpecialty] = useState(currentSeller?.specialty || 'فخار نيلي وأواني فخارية تراثية');
  const [sellerGovernorate, setSellerGovernorate] = useState<Governorate>(currentSeller?.governorate || currentUser.governorate || 'قنا');
  const [sellerCoverImage, setSellerCoverImage] = useState<string>(
    currentSeller?.coverImage || STATIC_WORKSHOP_COVERS[0].url
  );
  const [sellerAvatar, setSellerAvatar] = useState<string>(
    currentSeller?.avatar || currentUser.profileImage?.secureUrl || currentUser.avatar || 'https://res.cloudinary.com/kuana1nl/image/upload/v1788710904/user.jpg'
  );
  const [sellerPhone, setSellerPhone] = useState(currentSeller?.phone || currentUser.phone || '');
  const [sellerPayoutMethod, setSellerPayoutMethod] = useState<'vodafone_cash' | 'instapay' | 'bank_transfer'>(
    (currentSeller?.payoutMethod as any) || 'vodafone_cash'
  );
  const [sellerPayoutAccount, setSellerPayoutAccount] = useState(currentSeller?.payoutAccount || '');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Cover Image Selection & Upload State
  const [coverPickerTab, setCoverPickerTab] = useState<'presets' | 'upload' | 'url'>('presets');
  const [customCoverUrl, setCustomCoverUrl] = useState('');
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [coverUploadError, setCoverUploadError] = useState<string | null>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  useEffect(() => {
    if (currentSeller) {
      if (currentSeller.brandName) setBrandName(currentSeller.brandName);
      setSellerBio(currentSeller.bio || '');
      setSellerStory(currentSeller.story || '');
      setSellerOfferings(currentSeller.offerings || '');
      setCraftSinceYear(currentSeller.craftSinceYear ? String(currentSeller.craftSinceYear) : '');
      setAchievementOrdersCount(
        currentSeller.achievementOrdersCount != null ? String(currentSeller.achievementOrdersCount) : ''
      );
      setAchievementSkills(currentSeller.achievementSkills?.join(', ') || '');
      if (currentSeller.specialty) setSellerSpecialty(currentSeller.specialty);
      if (currentSeller.governorate) setSellerGovernorate(currentSeller.governorate);
      if (currentSeller.coverImage) setSellerCoverImage(currentSeller.coverImage);
      if (currentSeller.avatar) setSellerAvatar(currentSeller.avatar);
      if (currentSeller.phone) setSellerPhone(currentSeller.phone);
      if (currentSeller.payoutMethod) setSellerPayoutMethod(currentSeller.payoutMethod as any);
      if (currentSeller.payoutAccount) {
        setSellerPayoutAccount(currentSeller.payoutAccount);
        setPayoutNumber(currentSeller.payoutAccount);
      }
    }
  }, [currentSeller]);

  // Payout request modal state
  const [isPayoutModalOpen, setIsPayoutModalOpen] = useState(false);
  const [payoutMethod, setPayoutMethod] = useState<'vodafone_cash' | 'instapay'>('vodafone_cash');
  const [payoutNumber, setPayoutNumber] = useState(currentSeller?.payoutAccount || '');
  const [payoutAmount, setPayoutAmount] = useState(1500);

  // Seller review status state
  const [sellerStatus, setSellerStatus] = useState<string>(currentUser.sellerStatus || 'pending');
  const [statusDetails, setStatusDetails] = useState<any>(null);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);

  const fetchSellerReviewStatus = async () => {
    setIsCheckingStatus(true);
    try {
      const data = await api.getSellerStatus({
        id: currentUser.id,
        role: 'seller',
        sellerId: currentUser.sellerId || currentUser.id
      });
      if (data) {
        setSellerStatus(data.status);
        setStatusDetails(data);
        if (data.payoutMethod) {
          setSellerPayoutMethod(data.payoutMethod as any);
        }
        if (data.payoutAccount) {
          setSellerPayoutAccount((prev) => prev || data.payoutAccount);
          setPayoutNumber((prev) => prev || data.payoutAccount);
        }
        if (data.status === 'approved') {
          currentUser.sellerStatus = 'approved';
        }
      }
    } catch (e) {
      console.warn('Could not fetch seller status:', e);
    } finally {
      setIsCheckingStatus(false);
    }
  };

  useEffect(() => {
    if (currentUser.role === 'seller') {
      fetchSellerReviewStatus();
    }
  }, [currentUser.id, currentUser.role]);

  useEffect(() => {
    if (sellerStatus === 'approved') {
      refreshSellerInventory();
      refreshStockMovements();
      refreshSellerStats();
    }
  }, [sellerStatus, refreshSellerInventory, refreshStockMovements, refreshSellerStats]);

  // Seller Reviews State
  const [sellerReviewsList, setSellerReviewsList] = useState<Review[]>([]);
  const [isSellerReviewsLoading, setIsSellerReviewsLoading] = useState(false);
  const [sellerReviewsStatusFilter, setSellerReviewsStatusFilter] = useState<'all' | 'pending' | 'published' | 'rejected'>('all');
  const [replyingReviewId, setReplyingReviewId] = useState<string | null>(null);
  const [replyInputText, setReplyInputText] = useState('');
  const [isSubmittingReply, setIsSubmittingReply] = useState(false);
  const [moderatingReviewId, setModeratingReviewId] = useState<string | null>(null);
  const [rejectModalReviewId, setRejectModalReviewId] = useState<string | null>(null);
  const [rejectReasonInput, setRejectReasonInput] = useState('');

  const fetchSellerReviews = useCallback(async () => {
    setIsSellerReviewsLoading(true);
    try {
      const data = await api.getSellerReviewsForDashboard(currentUser);
      if (Array.isArray(data)) {
        setSellerReviewsList(data);
      }
    } catch (err) {
      console.error('[SellerDashboard] Error fetching reviews:', err);
    } finally {
      setIsSellerReviewsLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    if (sellerStatus === 'approved') {
      fetchSellerReviews();
    }
  }, [sellerStatus, fetchSellerReviews]);

  useEffect(() => {
    if (activeTab === 'reviews') {
      fetchSellerReviews();
    }
  }, [activeTab, fetchSellerReviews]);

  const pendingReviewsCount = useMemo(() => {
    return sellerReviewsList.filter((r) => r.status === 'pending').length;
  }, [sellerReviewsList]);

  const publishedReviewsCount = useMemo(() => {
    return sellerReviewsList.filter((r) => r.status === 'published').length;
  }, [sellerReviewsList]);

  const rejectedReviewsCount = useMemo(() => {
    return sellerReviewsList.filter((r) => r.status === 'rejected' || r.status === 'hidden').length;
  }, [sellerReviewsList]);

  const averageSellerRating = useMemo(() => {
    const pub = sellerReviewsList.filter((r) => r.status === 'published');
    if (pub.length === 0) return null;
    const sum = pub.reduce((acc, r) => acc + (r.rating || 0), 0);
    return formatArabicNumber(Number((sum / pub.length).toFixed(1)), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  }, [sellerReviewsList]);

  const filteredSellerReviews = useMemo(() => {
    return sellerReviewsList.filter((r) => {
      if (sellerReviewsStatusFilter === 'all') return true;
      if (sellerReviewsStatusFilter === 'pending') return r.status === 'pending';
      if (sellerReviewsStatusFilter === 'published') return r.status === 'published';
      if (sellerReviewsStatusFilter === 'rejected') return r.status === 'rejected' || r.status === 'hidden';
      return true;
    });
  }, [sellerReviewsList, sellerReviewsStatusFilter]);

  const handleSellerModerateReview = async (reviewId: string, status: 'published' | 'rejected', reason?: string) => {
    setModeratingReviewId(reviewId);
    try {
      const updated = await api.moderateSellerReview(currentUser, reviewId, status, reason);
      setSellerReviewsList((prev) =>
        prev.map((r) => (r.id === reviewId ? { ...r, ...updated, status, rejectionReason: reason || r.rejectionReason } : r))
      );
      addToast(
        'إدارة التقييم',
        status === 'published' ? 'تم قبول ونشر التقييم بنجاح' : 'تم رفض التقييم',
        status === 'published' ? 'success' : 'info'
      );
      setRejectModalReviewId(null);
      setRejectReasonInput('');
      refreshSellerStats();
    } catch (err: any) {
      addToast('خطأ في العملية', err?.message || 'تعذر تعديل حالة التقييم', 'error');
    } finally {
      setModeratingReviewId(null);
    }
  };

  const handleSellerSubmitReply = async (reviewId: string) => {
    if (!replyInputText.trim()) return;
    setIsSubmittingReply(true);
    try {
      const updated = await api.replyToReview(currentUser, reviewId, replyInputText.trim());
      setSellerReviewsList((prev) =>
        prev.map((r) =>
          r.id === reviewId
            ? {
                ...r,
                reply: updated.reply || {
                  message: replyInputText.trim(),
                  authorName: currentUser.name || 'البائع',
                  authorRole: 'seller',
                  createdAt: new Date().toISOString()
                }
              }
            : r
        )
      );
      addToast('تم إرسال الرد', 'تم إرسال رد ورشتك على تقييم المشتري بنجاح', 'success');
      setReplyingReviewId(null);
      setReplyInputText('');
    } catch (err: any) {
      addToast('خطأ في إرسال الرد', err?.message || 'تعذر حفظ الرد', 'error');
    } finally {
      setIsSubmittingReply(false);
    }
  };

  // Lock background scrolling whenever ANY modal or drawer is open
  const isAnyModalOpen = Boolean(
    isProductModalOpen ||
    isStockModalOpen ||
    isPayoutModalOpen ||
    isMobileNavOpen ||
    isReelUploadOpen ||
    isSellerReelEditOpen ||
    isReelPreviewOpen ||
    Boolean(rejectModalReviewId)
  );

  useEffect(() => {
    if (isAnyModalOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = originalOverflow || '';
      };
    }
  }, [isAnyModalOpen]);

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setIsMobileNavOpen(false);
      setIsProductModalOpen(false);
      setIsStockModalOpen(false);
      setIsPayoutModalOpen(false);
      setIsReelUploadOpen(false);
      setIsSellerReelEditOpen(false);
      setIsReelPreviewOpen(false);
      setIsDeleteAccountModalOpen(false);
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, []);

  const openAddProductModal = () => {
    setEditingProduct(null);
    setTitle('');
    setCategoryId(categories[0]?.id || 'cat-pottery');
    setIsAddingCategory(false);
    setNewCategoryName('');
    setPrice('');
    setOriginalPrice('');
    setStockCount('');
    setGovernorate(currentUser.governorate || 'قنا');
    setIsHandmade(true);
    setDescription('');
    setMaterial('');
    setCraftsmanship('');
    setDimensions('');
    setWeight('');
    setCareInstructions('');
    setEstimatedMakingTime('');
    setWholesaleEnabled(false);
    setWholesaleTiers([
      { minQty: 5, price: 0, label: 'كميات صغيرة وبازارات' },
      { minQty: 15, price: 0, label: 'تجهيز فنادق ومطاعم' },
      { minQty: 50, price: 0, label: 'توريدات كبرى وتصدير' }
    ]);
    setSelectedImages([]);
    setExistingImages([]);
    setUploadError(null);
    setSubmissionIntent('pending');
    setIsProductModalOpen(true);
  };

  const openEditProductModal = (prod: Product) => {
    setEditingProduct(prod);
    setTitle(prod.title);
    setCategoryId(prod.categoryId);
    setIsAddingCategory(false);
    setNewCategoryName('');
    setPrice(prod.price);
    setOriginalPrice(
      prod.originalPrice && prod.originalPrice > prod.price ? prod.originalPrice : ''
    );
    setStockCount(prod.stockCount);
    setGovernorate(prod.specifications?.originGovernorate || currentUser.governorate || 'قنا');
    setIsHandmade(prod.isHandmade ?? true);
    setDescription(prod.description || '');
    setMaterial(prod.specifications?.material || '');
    setCraftsmanship(prod.specifications?.craftsmanship || '');
    setDimensions(prod.specifications?.dimensions || '');
    setWeight(prod.specifications?.weight || '');
    setCareInstructions(prod.specifications?.careInstructions || '');
    setEstimatedMakingTime(prod.specifications?.estimatedMakingTime || '');
    const hasWholesale = Boolean(
      prod.wholesaleEnabled ||
      (prod.wholesaleTiers && prod.wholesaleTiers.length > 0) ||
      prod.wholesalePrice
    );
    setWholesaleEnabled(hasWholesale);
    if (prod.wholesaleTiers && prod.wholesaleTiers.length > 0) {
      setWholesaleTiers(prod.wholesaleTiers);
    } else if (prod.wholesalePrice && prod.wholesaleMinQty) {
      setWholesaleTiers([
        { minQty: prod.wholesaleMinQty, price: prod.wholesalePrice, label: 'سعر الجملة' }
      ]);
    } else {
      const p = Number(prod.price) || 100;
      setWholesaleTiers([
        { minQty: 5, price: Math.round(p * 0.85), label: 'كميات صغيرة وبازارات' },
        { minQty: 15, price: Math.round(p * 0.75), label: 'تجهيز فنادق ومطاعم' },
        { minQty: 50, price: Math.round(p * 0.65), label: 'توريدات كبرى وتصدير' }
      ]);
    }
    setSelectedImages([]);
    setExistingImages(prod.images || []);
    setUploadError(null);
    setIsProductModalOpen(true);
  };

  const [isDragOverDropzone, setIsDragOverDropzone] = useState(false);

  const processImageFiles = async (files: FileList | File[]) => {
    setUploadError(null);
    if (!files || files.length === 0) return;

    if (isProcessingImagesRef.current) {
      addToast('الصور قيد التجهيز', 'استنى لحد ما تجهيز الصور المختارة يخلص', 'info');
      return;
    }

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    const maxSizeBytes = 5 * 1024 * 1024;
    const filesToProcess = Array.from(files);

    const currentTotal = selectedImages.length + existingImages.length;
    if (currentTotal + filesToProcess.length > 5) {
      const err = `الحد الأقصى لعدد صور المنتج هو ٥ صور (المتبقي لك: ${formatArabicNumber(Math.max(0, 5 - currentTotal))} صور)`;
      setUploadError(err);
      addToast('تنبيه الحد الأقصى', err, 'warning');
      return;
    }

    for (const file of filesToProcess) {
      if (!allowedTypes.includes(file.type)) {
        const err = `الملف "${toArabicDigits(file.name)}" غير مدعوم. الصيغ المدعومة هي JPG، PNG، WebP`;
        setUploadError(err);
        addToast('صيغة غير مدعومة', err, 'error');
        return;
      }
      if (file.size > maxSizeBytes) {
        const err = `حجم الصورة "${toArabicDigits(file.name)}" يتجاوز الحد الأقصى المسموح (٥ ميجابايت)`;
        setUploadError(err);
        addToast('حجم كبير', err, 'error');
        return;
      }
    }

    isProcessingImagesRef.current = true;
    setIsProcessingImages(true);
    try {
      const preparedImages: Array<{ file: File; dataUri: string; name: string }> = [];
      for (const file of filesToProcess) {
        preparedImages.push({
          file,
          dataUri: await prepareProductImage(file),
          name: file.name
        });
      }
      setSelectedImages((prev) => [...prev, ...preparedImages]);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'تعذر تجهيز الصور للرفع';
      setUploadError(message);
      addToast('تعذر تجهيز الصور', message, 'error');
    } finally {
      isProcessingImagesRef.current = false;
      setIsProcessingImages(false);
    }
  };

  const handleImageFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      processImageFiles(e.target.files);
    }
    e.target.value = '';
  };

  const handleDropzoneDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOverDropzone(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processImageFiles(e.dataTransfer.files);
    }
  };

  const handleDropzoneDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOverDropzone(true);
  };

  const handleDropzoneDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOverDropzone(false);
  };

  const handleRemoveSelectedImage = (index: number) => {
    setSelectedImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleRemoveExistingImage = (index: number) => {
    setExistingImages((prev) => prev.filter((_, i) => i !== index));
  };

  const openStockModal = (prod: Product) => {
    setStockTargetProduct(prod);
    setNewStockValue(prod.stockCount);
    setStockAdjustmentReason('إنتاج دفعة جديدة بالورشة');
    setIsStockModalOpen(true);
  };

  const handleStockUpdateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockTargetProduct) return;
    setIsUpdatingStock(true);
    try {
      await updateInventoryStock(stockTargetProduct.id, Number(newStockValue), stockAdjustmentReason);
      setIsStockModalOpen(false);
    } catch (err) {
      console.error(err);
    } finally {
      setIsUpdatingStock(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError(null);

    if (isProcessingImagesRef.current) {
      const errMsg = 'استنى لحد ما تجهيز الصور يخلص قبل حفظ المنتج';
      setUploadError(errMsg);
      addToast('الصور قيد التجهيز', errMsg, 'info');
      return;
    }

    if (!title.trim()) {
      addToast('خد بالك', 'اكتب اسم المنتج الأول', 'error');
      return;
    }
    if (price === '' || price <= 0) {
      addToast('خطأ في البيانات', 'السعر يجب أن يكون أكبر من ٠', 'error');
      return;
    }
    if (stockCount === '') {
      addToast('الكمية مطلوبة', 'اكتب عدد القطع المتاحة عندك', 'error');
      return;
    }

    if (selectedImages.length === 0 && existingImages.length === 0) {
      const errMsg = 'ارفع صورة واحدة للمنتج أو اختارها من الصور المحفوظة';
      setUploadError(errMsg);
      addToast('صورة المنتج مطلوبة', errMsg, 'error');
      return;
    }

    const cat = categories.find((c) => c.id === categoryId);
    const submittedOriginalPrice =
      originalPrice !== '' && originalPrice > price ? originalPrice : undefined;
    const discountPercent = submittedOriginalPrice
      ? Math.round(((submittedOriginalPrice - Number(price)) / submittedOriginalPrice) * 100)
      : 0;
    setIsSubmitting(true);
    setIsUploadingImages(true);

    try {
      let newlyUploadedUrls: string[] = [];
      let uploadedProductId: string | undefined;

      if (selectedImages.length > 0) {
        const dataUris = selectedImages.map((img) => img.dataUri);
        const uploadRes = await api.uploadProductImages(
          { id: currentUser.id, role: 'seller', sellerId: currentUser.sellerId || currentUser.id },
          dataUris,
          editingProduct?.id
        );
        newlyUploadedUrls = uploadRes.urls;
        uploadedProductId = uploadRes.productId;
      }

      const finalImages = [...existingImages, ...newlyUploadedUrls];

      const cleanWholesaleTiers = wholesaleEnabled
        ? wholesaleTiers
            .filter((t) => Number(t.minQty) > 1 && Number(t.price) > 0)
            .map((t) => ({
              minQty: Number(t.minQty),
              price: Number(t.price),
              label: t.label?.trim() || undefined
            }))
            .sort((a, b) => a.minQty - b.minQty)
        : [];
      const firstWholesaleTier = cleanWholesaleTiers[0];

      if (editingProduct) {
        await updateProduct(editingProduct.id, {
          title,
          categoryId,
          categoryName: cat?.name || 'فخار وخزف',
          price: Number(price),
          originalPrice: submittedOriginalPrice ?? 0,
          discountPercent,
          stockCount: Number(stockCount),
          inStock: Number(stockCount) > 0,
          isHandmade,
          description: description.trim(),
          wholesaleEnabled: wholesaleEnabled && cleanWholesaleTiers.length > 0,
          wholesaleTiers: cleanWholesaleTiers,
          wholesalePrice: firstWholesaleTier ? firstWholesaleTier.price : undefined,
          wholesaleMinQty: firstWholesaleTier ? firstWholesaleTier.minQty : undefined,
          images: finalImages,
          specifications: {
            ...(editingProduct.specifications || {}),
            material: material.trim(),
            originGovernorate: governorate,
            craftsmanship: craftsmanship.trim(),
            dimensions: dimensions.trim() || undefined,
            weight: weight.trim() || undefined,
            careInstructions: careInstructions.trim() || undefined,
            estimatedMakingTime: estimatedMakingTime.trim() || undefined
          }
        });
      } else {
        await addProduct(
          {
            id: uploadedProductId,
            title,
            categoryId,
            categoryName: cat?.name || 'فخار وخزف',
            price: Number(price),
            originalPrice: submittedOriginalPrice,
            discountPercent: discountPercent || undefined,
            stockCount: Number(stockCount),
            inStock: Number(stockCount) > 0,
            isHandmade,
            isHeritage: true,
            isFeatured: true,
            sellerGovernorate: governorate,
            wholesaleEnabled: wholesaleEnabled && cleanWholesaleTiers.length > 0,
            wholesaleTiers: cleanWholesaleTiers,
            wholesalePrice: firstWholesaleTier ? firstWholesaleTier.price : undefined,
            wholesaleMinQty: firstWholesaleTier ? firstWholesaleTier.minQty : undefined,
            images: finalImages,
            description: description.trim(),
            specifications: {
              material: material.trim(),
              originGovernorate: governorate,
              craftsmanship: craftsmanship.trim(),
              dimensions: dimensions.trim() || undefined,
              weight: weight.trim() || undefined,
              careInstructions: careInstructions.trim() || undefined,
              estimatedMakingTime: estimatedMakingTime.trim() || undefined
            },
            tags: ['صعيد', governorate, 'يدوي']
          },
          submissionIntent
        );
      }
      setIsProductModalOpen(false);
      addToast('نجاح العملية', 'تم إرسال القطعة ومزامنة الصور مع Cloudinary بنجاح', 'success');
    } catch (err: any) {
      console.error(err);
      setUploadError(err?.message || 'فشل في رفع الصور أو حفظ المنتج');
      addToast('خطأ', err?.message || 'تعذر حفظ المنتج', 'error');
    } finally {
      setIsSubmitting(false);
      setIsUploadingImages(false);
    }
  };

  const handleCreateCategory = async () => {
    const name = newCategoryName.trim();
    if (!name) {
      addToast('اسم التصنيف مطلوب', 'اكتب اسم التصنيف الجديد الأول', 'warning');
      return;
    }

    setIsCreatingCategory(true);
    try {
      const created = await createSellerCategory(name);
      setCategoryId(created.id);
      setNewCategoryName('');
      setIsAddingCategory(false);
    } catch (error) {
      addToast('تعذر إضافة التصنيف', error instanceof Error ? error.message : 'حاول مرة أخرى', 'error');
    } finally {
      setIsCreatingCategory(false);
    }
  };

  const handleSubmitForReview = async (productId: string) => {
    try {
      await submitProductForReview(productId);
    } catch (err) {
      console.error(err);
    }
  };

  const handleCoverImageFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
    if (!validTypes.includes(file.type)) {
      setCoverUploadError('اختار صورة بصيغة JPG أو PNG أو WebP');
      addToast('الصورة دي مش مناسبة', 'اختار صورة بصيغة JPG أو PNG أو WebP', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setCoverUploadError('حجم الصورة يجب ألا يتجاوز ٥ ميجابايت');
      addToast('حجم كبير', 'حجم الصورة يجب ألا يتجاوز ٥ ميجابايت', 'error');
      return;
    }

    setCoverUploadError(null);
    setIsUploadingCover(true);

    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const dataUri = reader.result as string;
        try {
          const uploadRes = await api.uploadSellerCoverImage(
            { id: currentUser.id, role: 'seller', sellerId: currentUser.sellerId || currentUser.id },
            dataUri,
            file.name
          );
          if (uploadRes?.url) {
            setSellerCoverImage(uploadRes.url);
            addToast('تم رفع الغلاف بنجاح', 'تم تحديث صورة غلاف الورشة في المعاينة', 'success');
          }
        } catch (err: any) {
          console.warn('Cover upload to server failed, applying direct preview:', err);
          setSellerCoverImage(dataUri);
          addToast('تم اختيار الغلاف', 'تم تعيين صورة الغلاف بنجاح', 'success');
        } finally {
          setIsUploadingCover(false);
        }
      };
      reader.onerror = () => {
        setCoverUploadError('تعذر قراءة ملف الصورة');
        setIsUploadingCover(false);
      };
      reader.readAsDataURL(file);
    } catch (err: any) {
      setCoverUploadError(err?.message || 'فشل في قراءة ملف الصورة');
      setIsUploadingCover(false);
    }
  };

  const handleApplyCoverUrl = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customCoverUrl.trim()) return;
    if (!customCoverUrl.startsWith('http://') && !customCoverUrl.startsWith('https://') && !customCoverUrl.startsWith('data:')) {
      setCoverUploadError('الرابط لازم يبدأ بـ https://');
      return;
    }
    setSellerCoverImage(customCoverUrl.trim());
    setCoverUploadError(null);
    addToast('تم تعيين الغلاف', 'تم تطبيق رابط صورة الغلاف بنجاح', 'success');
  };

  const handleSelectPresetCover = (url: string, title: string) => {
    setSellerCoverImage(url);
    setCoverUploadError(null);
    addToast('تم اختيار الغلاف', `تم اختيار: ${toArabicDigits(title)}`, 'success');
  };

  const handleAvatarFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingAvatar(true);
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const dataUri = reader.result as string;
        try {
          const uploadRes = await api.uploadProfileImage(
            { id: currentUser.id, role: 'seller' },
            dataUri,
            file.name
          );
          if (uploadRes?.url) {
            setSellerAvatar(uploadRes.url);
            addToast('تم تحديث الشعار', 'تم رفع شعار الورشة بنجاح', 'success');
          }
        } catch (err) {
          setSellerAvatar(dataUri);
          addToast('تم تعيين الشعار', 'تم تحديث الشعار في المعاينة', 'success');
        } finally {
          setIsUploadingAvatar(false);
        }
      };
      reader.readAsDataURL(file);
    } catch (err: any) {
      setIsUploadingAvatar(false);
    }
  };

  const handleSaveWorkshopProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingProfile(true);
    try {
      await updateSellerProfile({
        brandName,
        bio: sellerBio,
        story: sellerStory,
        offerings: sellerOfferings,
        craftSinceYear: craftSinceYear ? Number(craftSinceYear) : null,
        achievementOrdersCount: achievementOrdersCount ? Number(achievementOrdersCount) : null,
        achievementSkills: achievementSkills.split(',').map((skill) => skill.trim()).filter(Boolean),
        specialty: sellerSpecialty,
        governorate: sellerGovernorate,
        coverImage: sellerCoverImage,
        avatar: sellerAvatar,
        phone: sellerPhone,
        payoutMethod: sellerPayoutMethod,
        payoutAccount: sellerPayoutAccount
      });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handlePayoutSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsPayoutModalOpen(false);
    addToast(
      'تم طلب السحب بنجاح',
      `سيتم تحويل مبلغ ${toArabicDigits(payoutAmount)} ج.م عبر ${payoutMethod === 'vodafone_cash' ? 'فودافون كاش' : 'InstaPay'} خلال ٢٤ ساعة`,
      'success'
    );
  };

  const activeOrders = orders.filter((o) => o.status !== 'cancelled');
  const totalRevenue =
    typeof sellerStats?.totalSales === 'number'
      ? sellerStats.totalSales
      : typeof sellerStats?.financials?.totalRevenue === 'number'
        ? sellerStats.financials.totalRevenue
        : activeOrders.reduce((sum, o) => sum + o.total, 0);

  const totalOrdersCount =
    typeof sellerStats?.ordersCount === 'number'
      ? sellerStats.ordersCount
      : typeof sellerStats?.financials?.totalOrders === 'number'
        ? sellerStats.financials.totalOrders
        : activeOrders.length;

  const lowStockCount = sellerProducts.filter((p) => p.stockCount > 0 && p.stockCount <= lowStockThreshold).length;
  const outOfStockCount = sellerProducts.filter((p) => p.stockCount === 0).length;
  const totalValuation = sellerProducts.reduce((sum, p) => sum + p.price * p.stockCount, 0);
  const pendingProductsCount = sellerProducts.filter((p) => p.approvalStatus === 'pending').length;

  interface SellerNavItem {
    id: SellerTab;
    label: string;
    sublabel?: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string | number;
    elementId: string;
  }

  interface SellerNavSection {
    id: string;
    title: string;
    description: string;
    items: SellerNavItem[];
  }

  const navSections: SellerNavSection[] = [
    {
      id: 'overview',
      title: 'الرئيسية',
      description: 'ملخص سريع لشغل ورشتك',
      items: [
        {
          id: 'overview',
          label: 'ملخص الورشة',
          sublabel: 'أهم أرقام شغلك',
          icon: TrendingUp,
          elementId: 'seller-nav-overview-btn'
        }
      ]
    },
    {
      id: 'orders',
      title: 'طلبات العملاء',
      description: 'تابع مراحل الطلبات وحدّث حالتها',
      items: [
        {
          id: 'orders',
          label: 'طلبات الورشة',
          sublabel: `${formatArabicNumber(activeOrders.length)} طلب`,
          icon: Truck,
          badge: activeOrders.length > 0 ? formatArabicNumber(activeOrders.length) : undefined,
          elementId: 'seller-nav-orders-btn'
        }
      ]
    },
    {
      id: 'catalog',
      title: 'المنتجات والمخزون',
      description: 'تابع منتجاتك والكميات المتاحة',
      items: [
        {
          id: 'products',
          label: 'منتجاتي',
          sublabel: `${formatArabicNumber(sellerProducts.length)} منتج عندك`,
          icon: Package,
          badge: pendingProductsCount > 0 ? `${formatArabicNumber(pendingProductsCount)} قيد الاعتماد` : formatArabicNumber(sellerProducts.length),
          elementId: 'seller-nav-products-btn'
        },
        {
          id: 'inventory',
          label: 'المخزون',
          sublabel: `${formatArabicNumber(sellerProducts.reduce((acc, p) => acc + p.stockCount, 0))} قطعة عندك`,
          icon: Boxes,
          badge: lowStockCount > 0 ? `${formatArabicNumber(lowStockCount)} نواقص` : undefined,
          elementId: 'seller-nav-inventory-btn'
        }
      ]
    },
    {
      id: 'earnings',
      title: 'فلوسك',
      description: 'تابع مبيعاتك واطلب سحب أرباحك',
      items: [
        {
          id: 'payouts',
          label: 'الأرباح والسحب',
          sublabel: `مبيعاتك ${formatArabicNumber(totalRevenue)} ج.م`,
          icon: CreditCard,
          elementId: 'seller-nav-payouts-btn'
        }
      ]
    },
    {
      id: 'growth',
      title: 'خلّي الناس تعرف شغلك',
      description: 'شارك شغلك وعرّف الناس بورشتك',
      items: [
        {
          id: 'reels',
          label: 'فيديوهات شغلي',
          sublabel: `${formatArabicNumber(sellerReels.length)} فيديو منشور`,
          icon: Film,
          badge: sellerReels.length > 0 ? formatArabicNumber(sellerReels.length) : undefined,
          elementId: 'seller-nav-reels-btn'
        },
        ...(currentUser.role === 'seller' ? [{
          id: 'promotion' as const,
          label: 'روّج لورشتك',
          sublabel: 'خلّي ورشتك تظهر لناس أكتر',
          icon: Sparkles,
          elementId: 'seller-nav-promotion-btn'
        }] : [])
      ]
    },
    {
      id: 'reputation',
      title: 'التقييمات والسمعة',
      description: 'آراء المشترين والرد عليها',
      items: [
        {
          id: 'reviews' as const,
          label: 'التقييمات والآراء',
          sublabel: pendingReviewsCount > 0 ? `${formatArabicNumber(pendingReviewsCount)} بانتظار الموافقة` : 'آراء المشترين والردود',
          icon: Star,
          badge: pendingReviewsCount > 0 ? `${formatArabicNumber(pendingReviewsCount)} جديد` : undefined,
          elementId: 'seller-nav-reviews-btn'
        }
      ]
    },
    {
      id: 'workshop',
      title: 'بيانات ورشتك',
      description: 'عدّل اسم الورشة وصورها وحكايتها',
      items: [
        {
          id: 'settings',
          label: 'ملف الورشة',
          sublabel: 'الاسم والصور والحكاية',
          icon: Settings,
          elementId: 'seller-nav-settings-btn'
        }
      ]
    },
    {
      id: 'support',
      title: 'المساعدة والتواصل',
      description: 'تابع الجديد وكلم فريق وه',
      items: [
        {
          id: 'notifications',
          label: 'التنبيهات',
          sublabel: 'آخر حاجة حصلت في ورشتك',
          icon: Bell,
          elementId: 'seller-nav-notifications-btn'
        },
        {
          id: 'messages',
          label: 'المراسلات',
          sublabel: 'التواصل مع المشترين والدعم',
          icon: MessageSquare,
          badge: chatUnreadCount > 0 ? formatArabicNumber(chatUnreadCount) : undefined,
          elementId: 'seller-nav-messages-btn'
        },
        {
          id: 'reports',
          label: 'مشكلة أو شكوى',
          sublabel: 'ابعتلنا وهنساعدك',
          icon: AlertTriangle,
          elementId: 'seller-nav-reports-btn'
        }
      ]
    }
  ];

  const allNavItems: SellerNavItem[] = navSections.flatMap((s) => s.items);
  const currentActiveItem: SellerNavItem | undefined = allNavItems.find((i) => i.id === activeTab);
  const mobileQuickTabLabels: Partial<Record<SellerNavItem['id'], string>> = {
    overview: 'الرئيسية',
    orders: 'الطلبات',
    products: 'المنتجات',
    inventory: 'المخزون'
  };
  const mobileQuickTabs = (['overview', 'orders', 'products', 'inventory'] as const)
    .map((id) => allNavItems.find((item) => item.id === id))
    .filter((item): item is SellerNavItem => Boolean(item));

  const filteredSections: SellerNavSection[] = navSections.map((section) => ({
    ...section,
    items: section.items.filter((item) => {
      if (!navSearchQuery.trim()) return true;
      const q = navSearchQuery.toLowerCase();
      return (
        item.label.toLowerCase().includes(q) ||
        (item.sublabel && item.sublabel.toLowerCase().includes(q))
      );
    })
  })).filter((section) => section.items.length > 0);

  const getStatusBadge = (status: ProductStatus) => {
    switch (status) {
      case 'approved':
        return (
          <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-800 border border-emerald-300 text-[11px] font-bold px-2.5 py-0.5 rounded-full">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>اتوافق عليه واتنشر</span>
          </span>
        );
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-bold px-2.5 py-0.5 rounded-full">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            <span>بنراجعه</span>
          </span>
        );
      case 'rejected':
        return (
          <span className="inline-flex items-center gap-1 bg-rose-100 text-rose-900 border border-rose-300 text-[11px] font-bold px-2.5 py-0.5 rounded-full">
            <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
            <span>محتاج تعديل</span>
          </span>
        );
      case 'draft':
      default:
        return (
          <span className="inline-flex items-center gap-1 bg-gray-100 text-gray-700 border border-gray-300 text-[11px] font-bold px-2.5 py-0.5 rounded-full">
            <FileText className="w-3.5 h-3.5 text-gray-500" />
            <span>لسه مسودة</span>
          </span>
        );
    }
  };

  if (sellerStatus !== 'approved') {
    return (
      <div
        dir="rtl"
        className="min-h-screen overflow-x-hidden bg-cream text-espresso transition-colors duration-500 dark:bg-espresso-900 dark:text-cream max-w-[1600px] mx-auto px-5 sm:px-8 lg:px-12 py-12"
      >
        <div className="max-w-4xl mx-auto space-y-6">
          {sellerStatus === 'pending' && (
            <div className="bg-white/75 dark:bg-espresso-900/90 rounded-[2rem] border border-black/10 dark:border-white/10 shadow-2xl backdrop-blur-xl overflow-hidden">
              <div className="rounded-t-[2rem] bg-[#6B3A1F] text-[#FFF9EE] p-8 text-center sm:text-right relative overflow-hidden border-b border-black/10 dark:border-white/10">
                <div className="absolute top-0 left-0 w-48 h-48 bg-primary/20 rounded-full blur-3xl pointer-events-none" />
                <div className="flex flex-col sm:flex-row items-center gap-5 relative z-10">
                  <div className="w-16 h-16 rounded-2xl bg-primary/15 border border-primary/30 flex items-center justify-center text-primary dark:text-primary-hover shrink-0 shadow-inner">
                    <Clock className="w-8 h-8 animate-pulse" />
                  </div>
                  <div>
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/15 text-primary dark:text-primary-hover text-xs font-bold mb-2 border border-primary/30">
                      <span className="w-2 h-2 rounded-full bg-primary animate-ping" />
                      <span>طلبك بيتراجع</span>
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-main">
                      أهلاً بك يا أسطى {toArabicDigits(statusDetails?.name || currentUser.name || '')}!
                    </h1>
                    <p className="text-xs sm:text-sm text-white/70 dark:text-black/70 mt-1 leading-relaxed">
                      استلمنا طلب تسجيل ورشتك، وفريق وه بيراجعه دلوقتي.
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-6 sm:p-8 bg-black/[0.02] dark:bg-cream/[0.02] border-b border-black/10 dark:border-white/10">
                <h2 className="text-xs font-bold text-black/60 dark:text-white/60 uppercase tracking-wider mb-4">
                  هنمشي معاك في كام خطوة
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="flex items-start gap-3 p-3.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 rounded-2xl">
                    <div className="w-7 h-7 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0 text-xs font-bold">
                      ✓
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-emerald-900 dark:text-emerald-200">١. تسجيل الحساب والبيانات</h3>
                      <p className="text-[11px] text-emerald-700 dark:text-emerald-300 mt-0.5">تم إنشاء الحساب في قاعدة البيانات</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 p-3.5 bg-primary/10 border-2 border-primary rounded-2xl shadow-xs">
                    <div className="w-7 h-7 rounded-full bg-primary text-white flex items-center justify-center shrink-0 text-xs font-bold animate-spin">
                      ⏳
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-primary dark:text-primary-hover">٢. فحص الهوية والحرفة الصعيدية</h3>
                      <p className="text-[11px] text-black/60 dark:text-white/60 mt-0.5">جاري التحقق من الأصالة والتراث</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 p-3.5 bg-black/[0.02] dark:bg-cream/[0.02] border border-black/10 dark:border-white/10 rounded-2xl opacity-60">
                    <div className="w-7 h-7 rounded-full bg-black/10 dark:bg-cream/10 text-black/60 dark:text-white/60 flex items-center justify-center shrink-0 text-xs font-bold">
                      ٣
                    </div>
                    <div>
                      <h3 className="text-xs font-bold">٣. تفعيل لوحة التحكم ونشر المنتجات</h3>
                      <p className="text-[11px] text-black/50 dark:text-white/50 mt-0.5">سيتاح فور موافقة الإدارة</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-6 sm:p-8 space-y-6">
                <div className="bg-black/[0.035] dark:bg-cream/[0.04] border border-black/10 dark:border-white/10 rounded-2xl p-5">
                  <h3 className="text-sm font-bold mb-3 flex items-center gap-2">
                    <Store className="w-4 h-4 text-primary dark:text-primary-hover" />
                    <span>بيانات الورشة المسجلة لدينا:</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="text-black/60 dark:text-white/60">اسم الورشة:</span>
                      <span className="font-bold">{toArabicDigits(statusDetails?.brandName || currentUser.name || '')}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-black/60 dark:text-white/60">المحافظة:</span>
                      <span className="font-bold">{statusDetails?.governorate || currentUser.governorate}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-black/60 dark:text-white/60">الحرفة / التخصص:</span>
                      <span className="font-bold">{statusDetails?.specialty || 'مشغولات وحرف تراثية'}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-black/60 dark:text-white/60">رقم الهاتف:</span>
                      <span data-western-digits="true" dir="ltr" className="font-bold font-black">{statusDetails?.phone || currentUser.phone || ''}</span>
                    </div>
                  </div>
                </div>

                <div className="p-4 bg-primary/10 border border-primary/25 rounded-2xl flex items-start gap-3 text-xs text-black/70 dark:text-white/70 leading-relaxed">
                  <AlertCircle className="w-5 h-5 text-primary dark:text-primary-hover shrink-0 mt-0.5" />
                  <p>
                    حفاظاً على معايير الجودة والأصالة الصعيدية في منصتنا، تتطلب ميزات إدارة المنتجات وإضافة القطع الحرفية واستقبال الطلبات موافقة مسبقة من إدارة المنصة. سنقوم بإشعاركم فور الانتهاء من التدقيق.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-black/10 dark:border-white/10">
                  <button
                    type="button"
                    id="refresh-seller-status-btn"
                    onClick={fetchSellerReviewStatus}
                    disabled={isCheckingStatus}
                    className="w-full sm:w-auto px-6 py-3 bg-[#6B3A1F] text-[#FFF9EE] hover:bg-[#3B1E0E] dark:hover:bg-[#C99444] text-xs font-bold rounded-xl shadow-md flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw className={`w-4 h-4 ${isCheckingStatus ? 'animate-spin' : ''}`} />
                    <span>{isCheckingStatus ? 'جاري التحقق...' : 'تحديث حالة الطلب الآن'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActivePage('home')}
                    className="text-xs text-black/60 dark:text-white/60 hover:text-primary dark:text-primary-hover font-bold transition-colors cursor-pointer"
                  >
                    العودة للصفحة الرئيسية
                  </button>
                </div>
              </div>
            </div>
          )}

          {sellerStatus === 'rejected' && (
            <div className="bg-white/75 dark:bg-espresso-900/90 rounded-[2rem] border border-black/10 dark:border-white/10 shadow-2xl backdrop-blur-xl overflow-hidden">
              <div className="bg-gradient-to-r from-rose-600 to-rose-700 p-8 text-white flex items-center gap-5">
                <div className="w-16 h-16 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center text-white shrink-0 shadow-inner">
                  <XCircle className="w-8 h-8 text-rose-200" />
                </div>
                <div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/40 text-rose-100 text-xs font-bold mb-2 border border-rose-400/30">
                    <span>طلب غير معتمد</span>
                  </div>
                  <h1 className="text-2xl font-main">
                    نعتذر، لم يتم قبول طلب اعتماد ورشتكم في الوقت الحالي
                  </h1>
                  <p className="text-xs text-rose-100 mt-1">
                    راجعنا طلب ورشتك، ولسه محتاجين منك شوية تعديلات قبل الموافقة.
                  </p>
                </div>
              </div>

              <div className="p-6 sm:p-8 space-y-6">
                {statusDetails?.rejectionReason && (
                  <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-2xl p-5">
                    <h3 className="text-xs font-bold text-rose-900 dark:text-rose-200 mb-1">إيه اللي محتاج يتظبط؟</h3>
                    <p className="text-sm font-semibold text-rose-800 dark:text-rose-300">{toArabicDigits(statusDetails.rejectionReason)}</p>
                  </div>
                )}

                <p className="text-xs text-black/60 dark:text-white/60 leading-relaxed">
                  إذا كنت تعتقد أن هناك خطأ أو ترغب في تعديل بيانات الحرفة وموافاتنا بنماذج أو شهادات موثقة إضافية، يسعدنا تواصلكم المباشر مع فريق الدعم الفني لورش الصعيد.
                </p>

                <div className="flex items-center gap-4 pt-4 border-t border-black/10 dark:border-white/10">
                  <button
                    type="button"
                    onClick={fetchSellerReviewStatus}
                    className="px-6 py-3 bg-[#6B3A1F] text-[#FFF9EE] hover:bg-[#3B1E0E] dark:hover:bg-[#C99444] text-xs font-bold rounded-xl shadow-md flex items-center gap-2 cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>راجع الحالة تاني</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivePage('home')}
                    className="text-xs text-black/60 dark:text-white/60 hover:text-primary dark:text-primary-hover font-bold cursor-pointer"
                  >
                    العودة للرئيسية
                  </button>
                </div>
              </div>
            </div>
          )}

          {sellerStatus === 'suspended' && (
            <div className="bg-white/75 dark:bg-espresso-900/90 rounded-[2rem] border border-black/10 dark:border-white/10 shadow-2xl backdrop-blur-xl overflow-hidden">
              <div className="bg-gradient-to-r from-amber-600 to-orange-600 p-8 text-white flex items-center gap-5">
                <div className="w-16 h-16 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center text-white shrink-0 shadow-inner">
                  <ShieldAlert className="w-8 h-8 text-[#C99444]" />
                </div>
                <div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-500/40 text-orange-100 text-xs font-bold mb-2 border border-orange-400/30">
                    <span>الحساب معلق مؤقتاً</span>
                  </div>
                  <h1 className="text-2xl font-main">
                    ورشتك متوقفة مؤقتًا
                  </h1>
                  <p className="text-xs text-amber-100 mt-1">
                    البيع وإدارة المنتجات متوقفين مؤقتًا من إدارة المنصة.
                  </p>
                </div>
              </div>

              <div className="p-6 sm:p-8 space-y-6">
                {statusDetails?.suspensionReason && (
                  <div className="bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-900/60 rounded-2xl p-5">
                    <h3 className="text-xs font-bold text-orange-900 dark:text-orange-200 mb-1">سبب التعليق المسجل:</h3>
                    <p className="text-sm font-semibold text-orange-800 dark:text-orange-300">{toArabicDigits(statusDetails.suspensionReason)}</p>
                  </div>
                )}

                <p className="text-xs text-black/60 dark:text-white/60 leading-relaxed">
                  كلم فريق وه عشان تعرف المطلوب وترجّع ورشتك تشتغل.
                </p>

                <div className="flex items-center gap-4 pt-4 border-t border-black/10 dark:border-white/10">
                  <button
                    type="button"
                    onClick={fetchSellerReviewStatus}
                    className="px-6 py-3 bg-[#6B3A1F] text-[#FFF9EE] hover:bg-[#3B1E0E] dark:hover:bg-[#C99444] text-xs font-bold rounded-xl shadow-md flex items-center gap-2 cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>راجع الحالة تاني</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivePage('home')}
                    className="text-xs text-black/60 dark:text-white/60 hover:text-primary dark:text-primary-hover font-bold cursor-pointer"
                  >
                    العودة للرئيسية
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      dir="rtl"
      className="min-h-screen overflow-x-hidden bg-[#F4F1EB] px-2 pt-3 pb-32 text-[#29231E] transition-colors duration-300 dark:bg-[#171411] dark:text-cream sm:px-4 lg:px-6 lg:pb-6"
    >
      <div className="mx-auto max-w-[1680px] space-y-3 sm:space-y-4">
      <header className="overflow-hidden rounded-2xl border border-[#E6DFD2] bg-white shadow-[0_8px_30px_rgba(74,54,35,0.06)] dark:border-white/10 dark:bg-[#211C17]">
        <div className="flex flex-col gap-4 p-3 sm:p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <div className="relative h-14 w-14 shrink-0 rounded-2xl bg-[#F3F0E9] p-1 dark:bg-white/5 sm:h-16 sm:w-16">
              <div className="h-full w-full overflow-hidden rounded-xl bg-[#E8E0D3] dark:bg-white/10">
                {sellerAvatar || currentUser.profileImage?.secureUrl || currentUser.avatar ? (
                  <img
                    src={sellerAvatar || currentUser.profileImage?.secureUrl || currentUser.avatar}
                    alt={`شعار ${toArabicDigits(brandName)}`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="flex h-full w-full items-center justify-center text-xl font-black text-[#6B3A1F] dark:text-primary dark:text-primary-hover">
                    {brandName.slice(0, 1) || 'و'}
                  </span>
                )}
              </div>
              <span className="absolute -bottom-1 -left-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-emerald-500 text-white dark:border-[#211C17]" title="ورشة معتمدة">
                <CheckCircle2 className="h-3 w-3" />
              </span>
            </div>
            <div className="min-w-0">
              <div className="mb-1 flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold text-[#8A7865] dark:text-white/50">لوحة ورشتك</span>
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300">ورشة معتمدة</span>
              </div>
              <h1 className="truncate text-lg font-black leading-tight text-[#29231E] dark:text-cream sm:text-xl">{toArabicDigits(brandName || 'ورشتك الحرفية')}</h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#817568] dark:text-white/55">
                <span className="inline-flex items-center gap-1"><Sparkles className="h-3 w-3 text-[#B47A35]" />{toArabicDigits(sellerSpecialty || 'حرفة يدوية')}</span>
                <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3 text-[#B47A35]" />{toArabicDigits(sellerGovernorate)}</span>
                <span className="inline-flex items-center gap-1"><Package className="h-3 w-3 text-[#B47A35]" /><strong className="text-sm">{formatArabicNumber(sellerProducts.length)}</strong> منتج</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 lg:items-end">
            <div className="flex w-full flex-col gap-2 sm:flex-row lg:w-auto">
              <button
                type="button"
                id="seller-add-product-btn"
                onClick={openAddProductModal}
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#704322] px-4 text-xs font-black text-white shadow-sm transition hover:bg-[#563219] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B47A35]"
              >
                <Plus className="h-4 w-4" />
                أضف منتج
              </button>
              <button
                type="button"
                id="seller-edit-cover-quick-btn"
                onClick={() => handleSelectTab('settings')}
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[#E8E1D6] bg-white px-4 text-xs font-bold text-[#51483F] transition hover:bg-[#F8F5F0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B47A35] dark:border-white/10 dark:bg-white/5 dark:text-cream dark:hover:bg-white/10"
              >
                <Settings className="h-4 w-4 text-[#A36A2F]" />
                بيانات ورشتك
              </button>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between lg:justify-end">
              <span className="text-[10px] font-medium text-[#968A7C] dark:text-white/40">شكل اللوحة</span>
              <div
                id="seller-layout-switcher"
                role="group"
                aria-label="طريقة عرض لوحة تحكم الورشة"
                className="grid w-full grid-cols-3 gap-1 rounded-xl bg-[#F3F0E9] p-1 dark:bg-black/20 sm:flex sm:w-auto sm:justify-start"
              >
                <button
                  type="button"
                  id="seller-layout-lite-btn"
                  onClick={() => handleLayoutChange('lite')}
                  aria-pressed={layoutMode === 'lite'}
                  className={`flex min-h-10 min-w-0 items-center justify-center gap-1 rounded-lg px-2 text-[10px] font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B47A35] sm:min-w-0 sm:flex-none sm:px-2.5 ${layoutMode === 'lite' ? 'bg-primary text-white shadow-sm dark:bg-amber-600' : 'text-[#817568] hover:text-[#704322] dark:text-white/50 dark:hover:text-white'}`}
                  title="وضع الصانع المبسط (سريع للموبايل)"
                >
                  <Sparkles className="h-3.5 w-3.5 text-amber-300" /><span>مبسط</span>
                </button>
                <button
                  type="button"
                  id="seller-layout-sidebar-btn"
                  onClick={() => handleLayoutChange('sidebar')}
                  aria-pressed={layoutMode === 'sidebar'}
                  className={`flex min-h-10 min-w-0 items-center justify-center gap-1 rounded-lg px-2 text-[10px] font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B47A35] sm:min-w-0 sm:flex-none sm:px-2.5 ${layoutMode === 'sidebar' ? 'bg-white text-[#704322] shadow-sm dark:bg-white/10 dark:text-primary dark:text-primary-hover' : 'text-[#817568] hover:text-[#704322] dark:text-white/50 dark:hover:text-white'}`}
                  title="قائمة جانبية"
                >
                  <PanelLeft className="h-3.5 w-3.5" /><span>قائمة</span>
                </button>
                <button
                  type="button"
                  id="seller-layout-rail-btn"
                  onClick={() => handleLayoutChange('compact-rail')}
                  aria-pressed={layoutMode === 'compact-rail'}
                  className={`flex min-h-10 min-w-0 items-center justify-center gap-1 rounded-lg px-2 text-[10px] font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B47A35] sm:min-w-0 sm:flex-none sm:px-2.5 ${layoutMode === 'compact-rail' ? 'bg-white text-[#704322] shadow-sm dark:bg-white/10 dark:text-primary dark:text-primary-hover' : 'text-[#817568] hover:text-[#704322] dark:text-white/50 dark:hover:text-white'}`}
                  title="أزرار عايمة"
                >
                  <Columns2 className="h-3.5 w-3.5" /><span>عايم</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Workplace Layout */}
      {layoutMode === 'lite' ? (
        <ArtisanLiteDashboard
          currentUser={currentUser}
          orders={orders}
          sellerProducts={sellerProducts}
          categories={categories}
          createSellerCategory={createSellerCategory}
          updateOrderStatus={updateOrderStatus}
          addProduct={addProduct}
          onSwitchToAdvanced={() => {
            handleSelectTab('orders');
            handleLayoutChange('sidebar');
          }}
          openChatWithBuyer={openChatWithBuyer}
          addToast={addToast}
        />
      ) : (
      <div className={(layoutMode === 'sidebar' || layoutMode === 'compact-rail') ? "flex flex-col lg:flex-row gap-5 items-start" : "w-full space-y-6"}>
        {/* LAYOUT 1: SIDEBAR */}
        {layoutMode === 'sidebar' && (
          <aside className="hidden w-full shrink-0 space-y-3 rounded-2xl border border-[#E6DFD2] bg-white p-2.5 shadow-[0_10px_35px_rgba(74,54,35,0.05)] dark:border-white/10 dark:bg-[#211C17] lg:sticky lg:top-3 lg:z-20 lg:block lg:max-h-[calc(100vh-1.5rem)] lg:w-60 lg:overflow-y-auto xl:w-64">
            <div className="flex items-center justify-between rounded-xl bg-[#F7F4EF] p-2 dark:bg-white/[0.04]">
              <div className="flex items-center gap-2 text-xs font-bold">
                <Store className="h-4 w-4 text-[#9A6735] dark:text-primary dark:text-primary-hover" />
                <span className="text-[#51483F] dark:text-cream">{currentActiveItem?.label || 'لوحة الورشة'}</span>
              </div>
              
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9A6735]" />
              <input
                type="text"
                value={toArabicDigits(navSearchQuery)}
                onChange={(e) => setNavSearchQuery(toWesternDigits(e.target.value))}
                placeholder="دوّر على قسم..."
                className="w-full rounded-xl border border-[#E9E3D9] bg-[#FBFAF8] py-2 pl-8 pr-8 text-xs text-[#51483F] outline-none transition placeholder:text-[#AA9E90] focus:border-[#B47A35] dark:border-white/10 dark:bg-black/15 dark:text-cream dark:placeholder:text-white/30"
              />
              {navSearchQuery && (
                <button
                  type="button"
                  onClick={() => setNavSearchQuery('')}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-gray-400 hover:text-gray-600"
                >
                  ×
                </button>
              )}
            </div>

            <div className="space-y-4 max-h-[calc(100vh-14rem)] overflow-y-auto pr-1">
              {filteredSections.map((sec) => (
                <div key={sec.id} className="space-y-1.5">
                  <div className="flex items-center justify-between px-2 py-1">
                    <span className="text-[10px] font-black uppercase tracking-[0.12em] text-[#A08D77] dark:text-white/40">
                      {sec.title}
                    </span>
                    <span className="text-xs font-black text-[#B5A999] dark:text-white/30">
                      {formatArabicNumber(sec.items.length)}
                    </span>
                  </div>

                  <div className="space-y-1">
                    {sec.items.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          id={item.elementId}
                          onClick={() => handleSelectTab(item.id)}
                          className={`flex w-full cursor-pointer items-center justify-between rounded-xl p-2.5 text-right text-xs font-bold transition-all ${isActive
                            ? 'bg-[#704322] text-white shadow-sm'
                            : 'text-[#62584D] hover:bg-[#F6F1E9] hover:text-[#704322] dark:text-cream/75 dark:hover:bg-white/[0.06] dark:hover:text-primary dark:text-primary-hover'
                            }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-white' : 'text-[#A47749] dark:text-primary dark:text-primary-hover'}`} />
                            <div className="truncate text-right">
                              <span className="block truncate">{item.label}</span>
                              {item.sublabel && (
                                <span className={`block truncate text-xs font-medium ${isActive ? 'text-white/75' : 'text-[#9A8D7E] dark:text-white/40'
                                  }`}>
                                  {item.sublabel}
                                </span>
                              )}
                            </div>
                          </div>

                          {item.badge !== undefined && (
                            <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-black ${isActive
                              ? 'bg-white/20 text-white'
                              : 'bg-[#F5EBDD] text-[#8B5D2F] dark:bg-amber-950/50 dark:text-amber-300'
                              }`}>
                              {item.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-[#EEE8DF] pt-3 dark:border-white/10">
              <button
                type="button"
                onClick={openAddProductModal}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#F1E7D9] py-2.5 text-xs font-bold text-[#704322] transition-all hover:bg-[#E9D8C1] dark:bg-white/[0.06] dark:text-primary dark:text-primary-hover dark:hover:bg-white/10"
              >
                <Plus className="h-4 w-4" />
                <span>أضف منتج</span>
              </button>
            </div>
          </aside>
        )}

        {/* LAYOUT 2: COMPACT RAIL */}
        {layoutMode === 'compact-rail' && (
          <aside className="hidden lg:flex flex-col items-center w-20 shrink-0 bg-white/85 dark:bg-espresso-900/90 backdrop-blur-xl rounded-3xl border border-black/10 dark:border-white/10 py-5 px-2 gap-3 shadow-xl sticky top-4 z-20">
            <div className="w-11 h-11 rounded-2xl bg-primary/15 text-primary dark:text-primary-hover dark:text-primary dark:text-primary-hover flex items-center justify-center font-black text-base font-main shadow-xs mb-1">
              {sellerAvatar ? (
                <img src={sellerAvatar} alt="ص" className="w-full h-full object-cover rounded-2xl" />
              ) : (
                'ص'
              )}
            </div>

            <div className="w-8 h-[1px] bg-black/10 dark:border-white/10 my-1" />

            <div className="flex flex-col items-center gap-1.5 w-full">
              {allNavItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <div key={item.id} className="relative group/rail flex items-center justify-center w-full">
                    <button
                      type="button"
                      id={`rail-${item.elementId}`}
                      onClick={() => handleSelectTab(item.id)}
                      className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all cursor-pointer relative ${isActive
                        ? 'bg-primary text-white shadow-md scale-105'
                        : 'text-espresso dark:text-cream hover:bg-primary/15 hover:text-primary dark:text-primary-hover'
                        }`}
                      aria-label={item.label}
                    >
                      <Icon className="w-5 h-5" />
                      {item.badge !== undefined && (
                        <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-amber-500 ring-2 ring-white dark:ring-[#151513]" />
                      )}
                    </button>

                    <div className="absolute right-full top-1/2 -translate-y-1/2 mr-3 px-3 py-2 bg-espresso dark:bg-cream text-white dark:text-black rounded-xl text-xs font-bold whitespace-nowrap shadow-xl opacity-0 translate-x-2 group-hover/rail:opacity-100 group-hover/rail:translate-x-0 transition-all pointer-events-none z-50 flex items-center gap-2">
                      <span>{item.label}</span>
                      {item.badge !== undefined && (
                        <span className="bg-primary text-white text-xs px-1.5 py-0.5 rounded-full font-black">
                          {item.badge}
                        </span>
                      )}
                      <div className="absolute top-1/2 -translate-y-1/2 -right-1.5 border-solid border-l-[#3B1E0E] dark:border-l-white border-l-4 border-y-transparent border-y-4 border-r-0" />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="w-8 h-[1px] bg-black/10 dark:border-white/10 mt-auto my-1" />

            <button
              type="button"
              onClick={() => handleLayoutChange('sidebar')}
              className="w-10 h-10 rounded-xl bg-black/5 dark:bg-cream/5 hover:bg-primary/15 text-black/60 dark:text-white/60 hover:text-primary dark:text-primary-hover flex items-center justify-center text-xs transition-colors cursor-pointer"
              title="توسيع إلى شريط جانبي كامل"
            >
              <PanelLeft className="w-4 h-4" />
            </button>
          </aside>
        )}

        {/* LAYOUT 3: FULL HUB */}
        {layoutMode === 'full-hub' && (
          <div className="w-full min-w-0 bg-white/80 dark:bg-espresso-900/90 backdrop-blur-xl rounded-[2rem] border border-black/10 dark:border-white/10 p-4 sm:p-6 space-y-5 shadow-xl">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-black/10 dark:border-white/10 pb-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <StretchHorizontal className="w-5 h-5 text-primary dark:text-primary-hover dark:text-primary dark:text-primary-hover" />
                  <h3 className="font-black text-base text-espresso dark:text-cream">
                    كل أقسام ورشتك
                  </h3>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-primary/15 text-primary dark:text-primary-hover dark:text-primary dark:text-primary-hover">
                    اختار القسم اللي محتاجه
                  </span>
                </div>
                <p className="text-xs text-black/60 dark:text-white/60">
                  كل شغل ورشتك قدامك، اختار اللي عايز تتابعه
                </p>
              </div>

              <div className="relative w-full md:w-72">
                <Search className="w-3.5 h-3.5 text-primary dark:text-primary-hover absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={toArabicDigits(navSearchQuery)}
                  onChange={(e) => setNavSearchQuery(toWesternDigits(e.target.value))}
                  placeholder="دوّر على قسم..."
                  className="w-full pr-8 pl-3 py-2 bg-black/5 dark:bg-cream/5 border border-black/10 dark:border-white/10 rounded-xl text-xs outline-none focus:border-primary text-espresso dark:text-cream"
                />
                {navSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setNavSearchQuery('')}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs"
                  >
                    ×
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
              <button
                type="button"
                onClick={() => setActiveHubSection('all')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${activeHubSection === 'all'
                  ? 'bg-primary text-white shadow-xs'
                  : 'bg-black/5 dark:bg-cream/5 text-black/70 dark:text-white/70 hover:bg-primary/10 hover:text-primary dark:text-primary-hover'
                  }`}
              >
                كل الأقسام ({formatArabicNumber(allNavItems.length)})
              </button>
              {navSections.map((sec) => {
                const isSelected = activeHubSection === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setActiveHubSection(sec.id)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer flex items-center gap-1.5 ${isSelected
                      ? 'bg-primary text-white shadow-xs'
                      : 'bg-black/5 dark:bg-cream/5 text-black/70 dark:text-white/70 hover:bg-primary/10 hover:text-primary dark:text-primary-hover'
                      }`}
                  >
                    <span>{sec.title}</span>
                    <span className={`rounded-full px-1.5 py-0.2 text-xs font-black ${isSelected ? 'bg-white/20' : 'bg-black/10 dark:bg-cream/10'}`}>
                      {formatArabicNumber(sec.items.length)}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {(activeHubSection === 'all'
                ? filteredSections.flatMap((s) => s.items)
                : (filteredSections.find((s) => s.id === activeHubSection)?.items || [])
              ).map((item) => {
                const isActive = activeTab === item.id;
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    id={`hub-${item.elementId}`}
                    onClick={() => handleSelectTab(item.id)}
                    className={`p-4 rounded-2xl border transition-all text-right flex items-start justify-between cursor-pointer group shadow-2xs ${isActive
                      ? 'bg-primary text-white border-primary shadow-md ring-2 ring-primary/30'
                      : 'bg-white dark:bg-[#26160D] hover:bg-black/5 dark:hover:bg-white/5 border-black/10 dark:border-white/10'
                      }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform ${isActive ? 'bg-white/20 text-white' : 'bg-primary/10 text-primary dark:text-primary-hover'
                        }`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-xs truncate">{item.label}</div>
                        {item.sublabel && (
                          <div className={`text-xs font-medium truncate mt-0.5 ${isActive ? 'text-white/80' : 'text-black/50 dark:text-white/50'}`}>
                            {item.sublabel}
                          </div>
                        )}
                      </div>
                    </div>

                    {item.badge !== undefined && (
                      <span className={`text-xs px-2 py-0.5 rounded-full font-black shrink-0 ${isActive ? 'bg-white/20 text-white' : 'bg-primary/15 text-primary dark:text-primary-hover'
                        }`}>
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* LAYOUT 4: BENTO */}
        {layoutMode === 'bento' && (
          <div className="w-full min-w-0 space-y-3 rounded-[1.5rem] border border-black/10 bg-white/80 p-3 shadow-xl backdrop-blur-xl dark:border-white/10 dark:bg-espresso-900/90 sm:space-y-4 sm:rounded-[2rem] sm:p-5">
            <div className="flex items-center justify-between gap-2 border-b border-black/10 pb-3 dark:border-white/10">
              <div className="flex items-center gap-2">
                <LayoutGrid className="h-4 w-4 text-primary dark:text-primary-hover dark:text-primary dark:text-primary-hover sm:h-5 sm:w-5" />
                <h3 className="text-sm font-black text-espresso dark:text-cream sm:text-base">أقسام ورشتك</h3>
              </div>
              {currentActiveItem && (
                <div className="max-w-[48%] truncate rounded-full bg-black/5 px-2.5 py-1 text-[10px] dark:bg-cream/5 sm:text-xs">
                  <span className="text-black/50 dark:text-white/50">مفتوح: </span>
                  <span className="font-bold text-primary dark:text-primary-hover dark:text-primary dark:text-primary-hover">{currentActiveItem.label}</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
              <button
                type="button"
                onClick={() => handleSelectTab('products')}
                className={`flex aspect-square min-w-0 flex-col items-stretch justify-between overflow-hidden rounded-2xl border p-3 text-right shadow-xs transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:rounded-3xl sm:p-4 ${activeTab === 'products'
                  ? 'bg-gradient-to-br from-[#6B3A1F] to-[#3B1E0E] text-white border-primary ring-2 ring-primary/30'
                  : 'bg-white text-espresso border-black/10 hover:border-primary/50 dark:bg-[#26160D] dark:text-cream dark:border-white/10'
                  }`}
              >
                <div className="flex w-full items-start justify-between gap-1">
                  <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${activeTab === 'products' ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'}`}>
                    <Package className="h-5 w-5" />
                  </span>
                  <span className="max-w-[60%] truncate rounded-full bg-black/5 px-2 py-1 text-xs font-black dark:bg-white/10">{formatArabicNumber(sellerProducts.length)}</span>
                </div>
                <div className="w-full">
                  <h4 className="truncate text-sm font-black sm:text-base">منتجاتي</h4>
                  <p className={`mt-1 truncate text-xs font-semibold ${activeTab === 'products' ? 'text-white/75' : 'text-black/55 dark:text-white/60'}`}>
                    {pendingProductsCount > 0 ? `${formatArabicNumber(pendingProductsCount)} قيد المراجعة` : 'تابع قطع ورشتك'}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleSelectTab('inventory')}
                className={`flex aspect-square min-w-0 flex-col items-stretch justify-between overflow-hidden rounded-2xl border p-3 text-right shadow-xs transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:rounded-3xl sm:p-4 ${activeTab === 'inventory'
                  ? 'bg-primary text-white border-primary ring-2 ring-primary/30'
                  : 'bg-white text-espresso border-black/10 hover:border-primary/50 dark:bg-[#26160D] dark:text-cream dark:border-white/10'
                  }`}
              >
                <div className="flex w-full items-start justify-between gap-1">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                    <Boxes className="h-5 w-5" />
                  </span>
                  {lowStockCount > 0 && <span className="max-w-[60%] truncate rounded-full bg-rose-500 px-2 py-1 text-xs font-black text-white">{formatArabicNumber(lowStockCount)} قرب يخلص</span>}
                </div>
                <div className="w-full">
                  <h4 className="truncate text-sm font-black sm:text-base">مخزونك</h4>
                  <p className={`mt-1 truncate text-xs font-semibold ${activeTab === 'inventory' ? 'text-white/75' : 'text-black/55 dark:text-white/60'}`}>
                    {formatArabicNumber(sellerProducts.reduce((acc, p) => acc + p.stockCount, 0))} قطعة متاحة
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleSelectTab('payouts')}
                className={`flex aspect-square min-w-0 flex-col items-stretch justify-between overflow-hidden rounded-2xl border p-3 text-right shadow-xs transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:rounded-3xl sm:p-4 ${activeTab === 'payouts'
                  ? 'bg-primary text-white border-primary ring-2 ring-primary/30'
                  : 'bg-white text-espresso border-black/10 hover:border-primary/50 dark:bg-[#26160D] dark:text-cream dark:border-white/10'
                  }`}
              >
                <div className="flex w-full items-start justify-between gap-1">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                    <CreditCard className="h-5 w-5" />
                  </span>
                  <span className={`max-w-[60%] truncate text-[9px] font-bold ${activeTab === 'payouts' ? 'text-white/85' : 'text-emerald-700 dark:text-emerald-300'}`}>أرباحك</span>
                </div>
                <div className="w-full">
                  <h4 className="truncate text-lg font-black sm:text-xl">{formatArabicNumber(totalRevenue)} <span className="text-xs">ج.م</span></h4>
                  <p className={`mt-1 truncate text-xs font-semibold ${activeTab === 'payouts' ? 'text-white/75' : 'text-black/55 dark:text-white/60'}`}>مبيعاتك وطلبات السحب</p>
                </div>
              </button>
            </div>
          </div>
        )}

        {/* MAIN WORKPLACE CONTENT PANE */}
        <main id="seller-main-pane" className="w-full min-w-0 flex-1 scroll-mt-24 space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-[#E6DFD2] bg-white p-3 shadow-sm dark:border-white/10 dark:bg-[#211C17] sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F3EBDD] text-[#8C5C2D] dark:bg-white/[0.06] dark:text-primary dark:text-primary-hover">
                <Store className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-bold text-[#9A8D7E] dark:text-white/40">إنت فاتح</p>
                <h2 className="truncate text-base font-black text-[#29231E] dark:text-cream">{currentActiveItem?.label || 'لوحة الورشة'}</h2>
                <p className="mt-0.5 truncate text-[11px] text-[#817568] dark:text-white/50">{currentActiveItem?.sublabel || 'كل شغل ورشتك هتلاقيه هنا'}</p>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setIsMobileNavOpen(true)}
                aria-controls="seller-mobile-navigation"
                aria-expanded={isMobileNavOpen}
                className="flex min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-xl border border-[#E8E1D6] bg-white px-4 text-xs font-bold text-[#51483F] transition hover:bg-[#F8F5F0] dark:border-white/10 dark:bg-white/5 dark:text-cream dark:hover:bg-white/10 lg:hidden"
              >
                <Menu className="h-4 w-4" />
                <span>افتح الأقسام</span>
              </button>
            </div>
          </div>

          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-5">
              <section className="relative overflow-hidden rounded-[2rem] border border-[#8B5E3C]/25 bg-[#3B1E0E] p-5 text-[#FFF9EE] shadow-xl sm:p-6">
                <div className="pointer-events-none absolute -left-16 -top-24 h-64 w-64 rounded-full border-[34px] border-[#C99444]/10" />
                <div className="pointer-events-none absolute -bottom-28 right-1/3 h-56 w-56 rounded-full bg-[#C99444]/10 blur-2xl" />
                <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                  <div className="max-w-xl">
                    <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[10px] font-bold text-[#F2D7A7]">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      لوحة ورشتك
                    </span>
                    <h2 className="mt-2 font-main text-xl font-black sm:text-2xl">كل شغل ورشتك في مكان واحد</h2>
                    <p className="mt-1 text-xs leading-5 text-white/70 sm:text-sm">
                      تابع طلباتك ومنتجاتك وأرباحك من هنا، من غير ما تحتار.
                    </p>
                    {lastSellerRefreshAt && (
                    <p className="mt-2 text-xs font-medium text-white/65">
                        آخر مزامنة: {lastSellerRefreshAt.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={openAddProductModal}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#C99444] px-4 py-2.5 text-xs font-black text-[#26160D] shadow-lg transition hover:bg-[#E2B86F]"
                    >
                      <Plus className="h-4 w-4" />
                      أضف منتج
                    </button>
                    <RefreshDataButton
                      onRefresh={async () => {
                        await Promise.all([
                          refreshSellerStats(),
                          refreshSellerProducts(),
                          refreshOrders(),
                          refreshSellerInventory()
                        ]);
                        setLastSellerRefreshAt(new Date());
                      }}
                      label="تحديث"
                    />
                  </div>
                </div>
              </section>

              <section aria-label="مهام الورشة" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  {
                    label: 'منتجات قيد المراجعة',
                    value: formatArabicNumber(sellerProducts.filter((product) => product.approvalStatus === 'pending').length),
                    tab: 'products' as SellerTab,
                    icon: Clock,
                    tone: 'border-blue-200 bg-blue-50 text-blue-900 dark:border-blue-900/50 dark:bg-blue-950/20 dark:text-blue-200'
                  },
                  {
                    label: 'قطع مخزونها قليل',
                    value: formatArabicNumber(lowStockCount),
                    tab: 'inventory' as SellerTab,
                    icon: Boxes,
                    tone: 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900/50 dark:bg-rose-950/20 dark:text-rose-200'
                  },
                  {
                    label: 'إجمالي المبيعات',
                    value: `${formatArabicNumber(totalRevenue)} ج.م`,
                    tab: 'payouts' as SellerTab,
                    icon: CreditCard,
                    tone: 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/20 dark:text-emerald-200'
                  }
                ].map((task) => {
                  const Icon = task.icon;
                  return (
                  <button
                    key={task.label}
                    type="button"
                    onClick={() => handleSelectTab(task.tab)}
                    className={`flex min-h-24 items-center justify-between rounded-2xl border p-4 text-right transition hover:-translate-y-0.5 hover:shadow-md ${task.tone}`}
                  >
                    <div>
                      <p className="text-[11px] font-bold opacity-70">{task.label}</p>
                      <p className="mt-1 text-xl font-black sm:text-2xl">{task.value}</p>
                    </div>
                    <Icon className="h-5 w-5" />
                  </button>
                  );
                })}
              </section>

              <section aria-label="ملخص أداء الورشة" className="rounded-2xl border border-[#E6DFD2] bg-[#F8F6F1] p-3 dark:border-white/10 dark:bg-[#1D1915] sm:p-4">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#704322] text-white shadow-sm">
                      <TrendingUp className="h-5 w-5" />
                    </span>
                    <div>
                      <h3 className="font-black text-base text-espresso dark:text-cream">ملخص الورشة</h3>
                      <p className="mt-0.5 text-[11px] text-black/50 dark:text-white/50">أرقام سريعة عن أداء شغلك</p>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-0 sm:divide-x sm:divide-x-reverse sm:divide-[#E6DFD2] dark:sm:divide-white/10">
                  <div className="relative min-w-0 rounded-xl border border-[#E6DFD2] bg-white p-3 dark:border-white/10 dark:bg-[#26211B] sm:rounded-none sm:border-0 sm:bg-transparent sm:px-4 sm:py-3 sm:dark:bg-transparent">
                    <div className="absolute inset-y-3 right-0 w-1 rounded-full bg-emerald-600 sm:right-1 sm:rounded-full" />
                    <div className="flex items-center gap-2 text-[11px] font-bold text-black/55 dark:text-white/55">
                      <DollarSign className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                      <span>إجمالي المبيعات</span>
                    </div>
                    <div className="mt-3 truncate text-2xl font-black text-espresso dark:text-cream">{formatArabicNumber(totalRevenue)} <span className="text-sm font-bold text-black/45 dark:text-white/45">ج.م</span></div>
                    <p className="mt-1 text-[10px] text-black/45 dark:text-white/45">
                      {activeOrders.length > 0 ? `${formatArabicNumber(orders.filter((o) => o.status === 'delivered').length)} طلب اتسلّم` : 'لسه مفيش مبيعات'}
                    </p>
                  </div>

                  <div className="relative min-w-0 rounded-xl border border-[#E6DFD2] bg-white p-3 dark:border-white/10 dark:bg-[#26211B] sm:rounded-none sm:border-0 sm:bg-transparent sm:px-4 sm:py-3 sm:dark:bg-transparent">
                    <div className="absolute inset-y-3 right-0 w-1 rounded-full bg-blue-600 sm:right-1" />
                    <div className="flex items-center gap-2 text-[11px] font-bold text-black/55 dark:text-white/55">
                      <Truck className="h-4 w-4 text-blue-700 dark:text-blue-300" />
                      <span>إجمالي الطلبات</span>
                    </div>
                    <div className="mt-3 text-2xl font-black text-espresso dark:text-cream">{formatArabicNumber(totalOrdersCount)}</div>
                    <p className="mt-1 text-[10px] text-black/45 dark:text-white/45">من كل المحافظات</p>
                  </div>

                  <div className="relative min-w-0 rounded-xl border border-[#E6DFD2] bg-white p-3 dark:border-white/10 dark:bg-[#26211B] sm:rounded-none sm:border-0 sm:bg-transparent sm:px-4 sm:py-3 sm:dark:bg-transparent">
                    <div className="absolute inset-y-3 right-0 w-1 rounded-full bg-amber-500 sm:right-1" />
                    <div className="flex items-center gap-2 text-[11px] font-bold text-black/55 dark:text-white/55">
                      <Package className="h-4 w-4 text-amber-700 dark:text-amber-300" />
                      <span>إجمالي المنتجات</span>
                    </div>
                    <div className="mt-3 text-2xl font-black text-espresso dark:text-cream">{formatArabicNumber(sellerProducts.length)}</div>
                    <p className="mt-1 text-[10px] text-black/45 dark:text-white/45">
                      {formatArabicNumber(sellerProducts.filter((p) => p.approvalStatus === 'approved').length)} منتج ظاهر في السوق
                    </p>
                  </div>

                  <div className="relative min-w-0 rounded-xl border border-[#E6DFD2] bg-white p-3 dark:border-white/10 dark:bg-[#26211B] sm:rounded-none sm:border-0 sm:bg-transparent sm:px-4 sm:py-3 sm:dark:bg-transparent">
                    <div className="absolute inset-y-3 right-0 w-1 rounded-full bg-orange-500 sm:right-1" />
                    <div className="flex items-center gap-2 text-[11px] font-bold text-black/55 dark:text-white/55">
                      <Star className={`h-4 w-4 ${ratingStats.average ? 'fill-amber-500 text-amber-500' : 'text-stone-400'}`} />
                      <span>تقييم شغلك</span>
                    </div>
                    {ratingStats.average ? (
                      <>
                        <div className="mt-3 flex items-baseline gap-1">
                          <span className="text-2xl font-black text-espresso dark:text-cream">{formatArabicNumber(ratingStats.average)}</span>
                          <span className="text-xs font-bold text-black/40 dark:text-white/40">/ ٥</span>
                        </div>
                        <p className="mt-1 text-[10px] text-black/45 dark:text-white/45">
                          من <strong className="text-sm font-black text-espresso dark:text-cream">{formatArabicNumber(ratingStats.count)}</strong> تقييم
                        </p>
                      </>
                    ) : (
                      <>
                        <div className="mt-3 text-sm font-black text-espresso dark:text-cream">لسه مفيش تقييمات</div>
                        <p className="mt-1 text-[10px] text-black/45 dark:text-white/45">بعد استلام أول طلب</p>
                      </>
                    )}
                  </div>
                </div>
              </section>

              <section className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                <button
                  type="button"
                  onClick={() => handleSelectTab('products')}
                  className="group flex items-center justify-between gap-4 rounded-2xl border border-black/10 bg-white/75 p-4 text-right transition hover:border-primary/40 hover:shadow-md dark:border-white/10 dark:bg-espresso-900/80"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-300"><Package className="h-5 w-5" /></span>
                    <span className="min-w-0">
                      <span className="block text-xs font-black text-espresso dark:text-cream">حالة منتجاتك</span>
                      <span className="mt-1 block text-xs font-semibold text-black/60 dark:text-white/60">{pendingProductsCount > 0 ? `${formatArabicNumber(pendingProductsCount)} منتج بيتراجع` : 'منتجاتك محدثة'}</span>
                    </span>
                  </span>
                  <span className="shrink-0 text-xs font-black text-primary dark:text-primary-hover transition group-hover:-translate-x-1">شوف ←</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectTab('inventory')}
                  className="group flex items-center justify-between gap-4 rounded-2xl border border-black/10 bg-white/75 p-4 text-right transition hover:border-primary/40 hover:shadow-md dark:border-white/10 dark:bg-espresso-900/80"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"><Boxes className="h-5 w-5" /></span>
                    <span className="min-w-0">
                      <span className="block text-xs font-black text-espresso dark:text-cream">قيمة المخزون</span>
                      <span className="mt-1 block text-[11px] text-black/50 dark:text-white/50">{formatArabicNumber(totalValuation)} ج.م</span>
                    </span>
                  </span>
                  <span className="shrink-0 text-xs font-black text-primary dark:text-primary-hover transition group-hover:-translate-x-1">شوف ←</span>
                </button>
              </section>

              {(lowStockCount > 0 || outOfStockCount > 0) && (
                <div className="flex flex-col gap-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 dark:bg-amber-500/15 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3">
                    <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-primary dark:text-primary-hover shrink-0" />
                    <div className="text-xs">
                      <span className="font-bold text-espresso dark:text-cream block">تنبيهات المخزون الحرج:</span>
                      <span className="text-black/70 dark:text-white/70">
                        لديك <strong className="text-sm font-black">{formatArabicNumber(outOfStockCount)}</strong> منتجات نفذ رصيدها بالكامل، و <strong className="text-sm font-black">{formatArabicNumber(lowStockCount)}</strong> منتجات وصل مخزونها إلى <strong className="text-sm font-black">{formatArabicNumber(lowStockThreshold)}</strong> قطع أو أقل.
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectTab('inventory')}
                    className="shrink-0 self-start rounded-xl bg-[#6B3A1F] px-4 py-2 text-xs font-bold text-[#FFF9EE] shadow-sm transition-colors hover:bg-[#3B1E0E] dark:hover:bg-[#C99444] sm:self-auto"
                  >
                    تحديث الجرد والمخزون
                  </button>
                </div>
              )}
            </div>
          )}

          {activeTab === 'orders' && (
            <SellerOrdersPanel
              orders={orders}
              sellerId={currentUser.sellerId || currentUser.id}
              updateOrderStatus={updateOrderStatus}
              openChatWithBuyer={openChatWithBuyer}
              addToast={addToast}
            />
          )}

          {/* TAB 2: PRODUCTS MANAGER */}
          {activeTab === 'products' && (
            <div className="bg-white/75 dark:bg-espresso-900/90 rounded-[2rem] border border-black/10 dark:border-white/10 p-6 sm:p-8 shadow-lg backdrop-blur-xl space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="font-bold text-xl text-espresso dark:text-cream font-cairo">منتجات ورشتك</h3>
                  <p className="text-xs text-black/60 dark:text-white/60 mt-1 font-medium">
                    ابعت المنتج للمراجعة، وبعد الموافقة هيظهر في السوق.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                  <RefreshDataButton
                    onRefresh={refreshSellerProducts}
                    label="حدّث المنتجات"
                  />
                  <button
                    type="button"
                    id="seller-tab-add-product"
                    onClick={openAddProductModal}
                    className="px-5 py-2.5 bg-[#6B3A1F] text-[#FFF9EE] hover:bg-[#3B1E0E] dark:hover:bg-[#C99444] text-xs font-bold rounded-xl shadow-md flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    <span>أضف منتج</span>
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-black/40 dark:text-white/40" />
                  <input
                    type="search"
                    value={toArabicDigits(sellerProductSearch)}
                    onChange={(e) => setSellerProductSearch(toWesternDigits(e.target.value))}
                    placeholder="دور باسم المنتج أو رقم القطعة..."
                    className="w-full rounded-xl border border-black/10 bg-black/[0.03] py-2.5 pr-10 pl-3 text-xs outline-none transition focus:border-primary dark:border-white/10 dark:bg-white/[0.04] dark:text-cream"
                  />
                </div>

                <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="فلترة منتجات الورشة">
                  {[
                    ['all', 'الكل'],
                    ['draft', 'مسودة'],
                    ['pending', 'قيد المراجعة'],
                    ['approved', 'معتمد'],
                    ['rejected', 'مرفوض'],
                    ['low-stock', 'المخزون قليل'],
                    ['out-of-stock', 'نفد المخزون']
                  ].map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      role="tab"
                      aria-selected={sellerProductStatusFilter === value}
                      onClick={() => setSellerProductStatusFilter(value as typeof sellerProductStatusFilter)}
                      className={`shrink-0 rounded-xl px-3 py-2 text-[11px] font-bold transition-all ${sellerProductStatusFilter === value
                        ? 'bg-[#704322] text-white shadow-sm'
                        : 'border border-black/10 bg-black/[0.03] text-black/60 hover:bg-black/[0.06] dark:border-white/10 dark:bg-white/[0.04] dark:text-white/60'
                        }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                {filteredSellerProducts.length === 0 ? (
                  <div className="text-center py-12 border border-dashed border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-cream/[0.02] rounded-[1.5rem]">
                    <Package className="w-10 h-10 text-black/40 dark:text-white/40 mx-auto mb-2 opacity-60" />
                    {sellerProducts.length === 0 ? (
                      <>
                        <p className="text-sm font-bold text-espresso dark:text-cream">لسه مفيش منتجات</p>
                        <p className="text-xs text-black/60 dark:text-white/60 mt-1">ابدأ وأضف أول منتج من شغل ورشتك</p>
                        <button
                          type="button"
                          onClick={openAddProductModal}
                          className="mt-4 px-5 py-2.5 bg-[#6B3A1F] text-[#FFF9EE] hover:bg-[#3B1E0E] dark:hover:bg-[#C99444] text-xs font-bold rounded-xl shadow-md cursor-pointer transition-colors"
                        >
                          أضف منتج
                        </button>
                      </>
                    ) : (
                      <>
                        <p className="text-sm font-bold text-espresso dark:text-cream">مفيش منتجات مطابقة للبحث أو الفلاتر</p>
                        <p className="text-xs text-black/60 dark:text-white/60 mt-1">جرّب تغيير البحث أو امسح الفلاتر لعرض كل منتجاتك</p>
                        <button
                          type="button"
                          onClick={() => {
                            setSellerProductSearch('');
                            setSellerProductStatusFilter('all');
                          }}
                          className="mt-4 px-5 py-2.5 bg-[#6B3A1F] text-[#FFF9EE] hover:bg-[#3B1E0E] dark:hover:bg-[#C99444] text-xs font-bold rounded-xl shadow-md cursor-pointer transition-colors"
                        >
                          مسح البحث والفلاتر
                        </button>
                      </>
                    )}
                  </div>
                ) : (
                  filteredSellerProducts.map((prod) => (
                    <div
                      key={prod.id}
                      className={`p-4 sm:p-5 rounded-2xl border transition-all ${prod.approvalStatus === 'rejected'
                        ? 'bg-rose-500/10 dark:bg-rose-500/15 border-rose-500/30'
                        : prod.approvalStatus === 'pending'
                          ? 'bg-amber-500/10 dark:bg-amber-500/15 border-amber-500/30'
                          : 'bg-white/60 dark:bg-cream/[0.03] border-black/10 dark:border-white/10 hover:border-primary/40'
                        }`}
                    >
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex items-start sm:items-center gap-3.5">
                          <img
                            src={prod.images?.[0] || 'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=400&q=80'}
                            alt={toArabicDigits(prod.title)}
                            className="w-16 h-16 rounded-xl object-cover border border-black/10 dark:border-white/10 shrink-0 shadow-sm"
                          />
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="font-bold text-sm text-espresso dark:text-cream">{toArabicDigits(prod.title)}</h4>
                              {getStatusBadge(prod.approvalStatus)}
                              <span className="text-[10px] bg-primary/15 text-primary dark:text-primary-hover px-2 py-0.5 rounded font-bold">
                                {toArabicDigits(prod.categoryName)}
                              </span>
                              {(prod.wholesaleEnabled || (prod.wholesaleTiers && prod.wholesaleTiers.length > 0) || prod.wholesalePrice) && (
                                <span className="text-[10px] bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 px-2 py-0.5 rounded font-black inline-flex items-center gap-1">
                                  <Building2 className="w-3 h-3" />
                                  يدعم الجملة
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-black/60 dark:text-white/60 font-medium">
                              السعر: <strong className="text-sm text-primary dark:text-primary-hover font-black">{formatArabicNumber(prod.price)} ج.م</strong> • المخزون: <span className={`text-sm ${prod.stockCount === 0 ? 'text-rose-600 dark:text-rose-400 font-bold' : prod.stockCount <= 5 ? 'text-amber-600 dark:text-primary dark:text-primary-hover font-bold' : 'text-emerald-700 dark:text-emerald-400 font-bold'}`}>{formatArabicNumber(prod.stockCount)} قطعة</span>                               • الصنعة: {toArabicDigits(prod.specifications?.craftsmanship || 'يدوية')}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-end sm:justify-start gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-black/10 dark:border-white/10 w-full md:w-auto">
                          <button
                            type="button"
                            onClick={() => openStockModal(prod)}
                            className="px-3 py-1.5 bg-black/5 dark:bg-cream/5 hover:bg-black/10 dark:hover:bg-white/10 text-espresso dark:text-cream rounded-xl text-xs font-bold flex items-center gap-1.5 border border-black/10 dark:border-white/10 cursor-pointer transition-colors"
                          >
                            <Boxes className="w-3.5 h-3.5 text-primary dark:text-primary-hover" />
                            <span>عدّل الكمية (<strong className="text-sm">{formatArabicNumber(prod.stockCount)}</strong>)</span>
                          </button>

                          {(prod.approvalStatus === 'draft' || prod.approvalStatus === 'rejected') && (
                            <button
                              type="button"
                              onClick={() => handleSubmitForReview(prod.id)}
                              className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>ابعتها للمراجعة</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => openEditProductModal(prod)}
                            className="p-2 rounded-xl bg-black/5 dark:bg-cream/5 hover:bg-black/10 dark:hover:bg-white/10 text-espresso dark:text-cream border border-black/10 dark:border-white/10 transition-colors cursor-pointer"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              confirmModal({
                                title: 'حذف المنتج',
                                message: `هل أنت متأكد من حذف المنتج "${toArabicDigits(prod.title)}" من ورشتك نهائياً؟`,
                                confirmText: 'نعم، حذف المنتج',
                                danger: true,
                                onConfirm: async () => {
                                  await deleteProduct(prod.id);
                                }
                              });
                            }}
                            className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/20 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 3: INVENTORY */}
          {activeTab === 'inventory' && (
            <div className="space-y-6">
              <div className="flex flex-col gap-3 rounded-2xl border border-black/10 bg-white/75 p-4 shadow-sm dark:border-white/10 dark:bg-espresso-900/90 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-sm font-black text-espresso dark:text-cream">عتبة تنبيه المخزون</h3>
                  <p className="mt-1 text-[11px] text-black/55 dark:text-white/55">المنتج يظهر كمخزون قليل لما الكمية تقل عن الحد ده</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setLowStockThreshold((value) => Math.max(1, value - 1))}
                    className="h-10 w-10 rounded-xl border border-black/10 bg-black/[0.03] font-black cursor-pointer"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    lang="ar-EG"
                    min={1}
                    value={lowStockThreshold}
                    onChange={(e) => setLowStockThreshold(Math.max(1, Number(e.target.value) || 1))}
                    onBlur={() => localStorage.setItem('wah_seller_low_stock_threshold', String(lowStockThreshold))}
                    className="h-11 w-20 rounded-xl border border-black/10 bg-white text-center text-lg font-black outline-none focus:border-primary dark:border-white/10 dark:bg-black/20"
                  />
                  <button
                    type="button"
                    onClick={() => setLowStockThreshold((value) => value + 1)}
                    className="h-10 w-10 rounded-xl border border-black/10 bg-black/[0.03] font-black cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white/75 dark:bg-espresso-900/90 p-5 rounded-[1.5rem] border border-black/10 dark:border-white/10 shadow-lg backdrop-blur-xl">
                  <span className="text-xs text-black/60 dark:text-white/60 block mb-1 font-medium">كل القطع عندك</span>
                  <span className="text-3xl font-black text-espresso dark:text-cream">
                    {formatArabicNumber(sellerProducts.reduce((acc, p) => acc + p.stockCount, 0))} قطعة
                  </span>
                  <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold block mt-1">متاحة للبيع من الورشة</span>
                </div>

                <div className="bg-white/75 dark:bg-espresso-900/90 p-5 rounded-[1.5rem] border border-black/10 dark:border-white/10 shadow-lg backdrop-blur-xl">
                  <span className="text-xs text-black/60 dark:text-white/60 block mb-1 font-medium">قيمة المخزون</span>
                  <span className="text-3xl font-black text-primary dark:text-primary-hover">
                    {formatArabicNumber(totalValuation)} ج.م
                  </span>
                  <span className="text-[10px] text-black/60 dark:text-white/60 block mt-1">بسعر البيع الفعلي</span>
                </div>

                <div className="bg-white/75 dark:bg-espresso-900/90 p-5 rounded-[1.5rem] border border-black/10 dark:border-white/10 shadow-lg backdrop-blur-xl">
                  <span className="text-xs text-black/60 dark:text-white/60 block mb-1 font-medium">قطع قربت تخلص</span>
                  <span className={`text-3xl font-black ${lowStockCount > 0 ? 'text-amber-600 dark:text-primary dark:text-primary-hover' : 'text-emerald-700 dark:text-emerald-400'}`}>
                    {formatArabicNumber(lowStockCount)} منتجات
                  </span>
                  <span className="text-xs text-amber-700 dark:text-primary dark:text-primary-hover font-bold block mt-1">مخزون أقل من {formatArabicNumber(lowStockThreshold)} قطع</span>
                </div>

                <div className="bg-white/75 dark:bg-espresso-900/90 p-5 rounded-[1.5rem] border border-black/10 dark:border-white/10 shadow-lg backdrop-blur-xl">
                  <span className="text-xs text-black/60 dark:text-white/60 block mb-1 font-medium">قطع نفذت بالكامل</span>
                  <span className={`text-3xl font-black ${outOfStockCount > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-black/40 dark:text-white/40'}`}>
                    {formatArabicNumber(outOfStockCount)} منتج
                  </span>
                  <span className="text-[10px] text-rose-700 dark:text-rose-400 font-bold block mt-1">محتاجة تعمل منها كمية جديدة</span>
                </div>
              </div>

              <div className="bg-white/75 dark:bg-espresso-900/90 rounded-[2rem] border border-black/10 dark:border-white/10 p-6 sm:p-8 shadow-lg backdrop-blur-xl space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-xl text-espresso dark:text-cream font-cairo">مخزون ورشتك</h3>
                    <p className="text-xs text-black/60 dark:text-white/60 mt-1 font-medium">
                      عدّل الكمية كل ما تخلص قطعة جديدة أو تبيع من المخزون.
                    </p>
                  </div>

                  <RefreshDataButton
                    onRefresh={async () => {
                      await Promise.all([
                        refreshSellerInventory(),
                        refreshStockMovements()
                      ]);
                    }}
                    label="حدّث المخزون"
                  />
                </div>

                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-right text-xs">
                    <thead>
                      <tr className="border-b border-black/10 dark:border-white/10 text-black/60 dark:text-white/60 font-bold">
                        <th className="pb-3 pr-2">المنتج</th>
                        <th className="pb-3">القسم</th>
                        <th className="pb-3">السعر</th>
                        <th className="pb-3">الكمية</th>
                        <th className="pb-3">المتاح</th>
                        <th className="pb-3 text-left pl-2">تعديل</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/10 dark:divide-white/10">
                      {sellerProducts.map((prod) => (
                        <tr key={prod.id} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors">
                          <td className="py-3.5 pr-2">
                            <div className="flex items-center gap-3">
                              <img
                                src={prod.images?.[0] || 'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=400&q=80'}
                                alt={toArabicDigits(prod.title)}
                                className="w-10 h-10 rounded-xl object-cover border border-black/10 dark:border-white/10 shadow-xs"
                              />
                              <div>
                                <span className="font-bold text-espresso dark:text-cream block">{toArabicDigits(prod.title)}</span>
                                <span className="text-[10px] text-black/50 dark:text-white/50">{toArabicDigits(prod.specifications?.material || 'خامات طبيعية')}</span>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 text-black/60 dark:text-white/60 font-medium">{prod.categoryName}</td>
                          <td className="py-3.5 font-black font-black text-primary dark:text-primary-hover">{formatArabicNumber(prod.price)} ج.م</td>
                          <td className="py-3.5 font-black font-bold text-sm text-espresso dark:text-cream">{formatArabicNumber(prod.stockCount)} قطعة</td>
                          <td className="py-3.5">
                            {prod.stockCount === 0 ? (
                              <span className="inline-flex items-center gap-1 bg-rose-500/15 text-rose-800 dark:text-rose-300 font-bold px-2 py-0.5 rounded-full text-[10px]">
                                <AlertCircle className="w-3 h-3" />
                                <span>نفذ من المخزن</span>
                              </span>
                            ) : prod.stockCount <= 5 ? (
                              <span className="inline-flex items-center gap-1 bg-amber-500/15 text-amber-900 dark:text-primary dark:text-primary-hover font-bold px-2 py-0.5 rounded-full text-[10px]">
                                <AlertTriangle className="w-3 h-3" />
                                <span>مخزون منخفض ({formatArabicNumber(prod.stockCount)})</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 font-bold px-2 py-0.5 rounded-full text-[10px]">
                                <Check className="w-3 h-3" />
                                <span>متوفر ({formatArabicNumber(prod.stockCount)})</span>
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 text-left pl-2">
                            <button
                              type="button"
                              onClick={() => openStockModal(prod)}
                              className="px-4 py-2 bg-[#6B3A1F] text-[#FFF9EE] hover:bg-[#3B1E0E] dark:hover:bg-[#C99444] text-xs font-bold rounded-xl shadow-sm flex items-center gap-1.5 ml-auto min-h-[36px] cursor-pointer transition-colors"
                            >
                              <Boxes className="w-3.5 h-3.5" />
                              <span>تعديل الرصيد</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}


          {/* TAB 5: PAYOUTS */}
          {activeTab === 'payouts' && (
            <SellerPayouts
              user={currentUser}
              onNavigateToAccount={() => setActiveTab('settings')}
            />
          )}

          {/* TAB 6: SETTINGS */}
          {activeTab === 'settings' && (
            <div className="space-y-6">
              <div className="bg-white/75 dark:bg-espresso-900/90 rounded-[2rem] border border-black/10 dark:border-white/10 p-6 sm:p-8 shadow-lg backdrop-blur-xl">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary dark:text-primary-hover border border-primary/20 text-xs font-bold mb-2">
                      <Sparkles className="w-3.5 h-3.5 text-primary dark:text-primary-hover" />
                      <span>إزاي ورشتك هتظهر للناس</span>
                    </div>
                    <h3 className="font-bold text-xl text-espresso dark:text-cream font-cairo">
                      بيانات وصور ورشتك
                    </h3>
                    <p className="text-xs text-black/60 dark:text-white/60 mt-1 max-w-2xl leading-relaxed font-medium">
                      اختار صورة وشعار للورشة، واكتب نبذة بسيطة. دول هيظهروا للناس في صفحة ورشتك.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
                    <RefreshDataButton
                      onRefresh={refreshSellers}
                      label="حدّث بيانات ورشتك"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 space-y-6">
                  {/* صندوق اختيار صورة الغلاف */}
                  <div className="bg-white/75 dark:bg-espresso-900/90 rounded-[2rem] border border-black/10 dark:border-white/10 p-6 sm:p-8 shadow-lg backdrop-blur-xl space-y-5">
                    <div className="flex items-center justify-between border-b border-black/10 dark:border-white/10 pb-3">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary dark:text-primary-hover flex items-center justify-center">
                          <Camera className="w-4 h-4" />
                        </div>
                        <div>
                          <h4 className="font-bold text-sm text-espresso dark:text-cream">صورة غلاف ورشتك</h4>
                          <p className="text-[11px] text-black/60 dark:text-white/60">اختار صورة من المعرض أو ارفع صورة من عندك</p>
                        </div>
                      </div>
                      {sellerCoverImage && (
                        <span className="text-[11px] text-emerald-700 dark:text-emerald-300 font-bold bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20 flex items-center gap-1">
                          <Check className="w-3 h-3" />
                          <span>تم تعيين الغلاف</span>
                        </span>
                      )}
                    </div>

                    {/* أزرار التبديل */}
                    <div className="flex items-center gap-2 p-1 bg-black/5 dark:bg-cream/5 border border-black/10 dark:border-white/10 rounded-2xl">
                      <button
                        type="button"
                        onClick={() => setCoverPickerTab('presets')}
                        className={`flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${coverPickerTab === 'presets'
                          ? 'bg-[#6B3A1F] text-[#FFF9EE] shadow-md'
                          : 'text-black/60 dark:text-white/60 hover:text-espresso dark:hover:text-cream'
                          }`}
                      >
                        <Palette className="w-3.5 h-3.5" />
                        <span>معرض ورش الصنعة ({formatArabicNumber(STATIC_WORKSHOP_COVERS.length)})</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setCoverPickerTab('upload')}
                        className={`flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${coverPickerTab === 'upload'
                          ? 'bg-[#6B3A1F] text-[#FFF9EE] shadow-md'
                          : 'text-black/60 dark:text-white/60 hover:text-espresso dark:hover:text-cream'
                          }`}
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>رفع من جهازك</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setCoverPickerTab('url')}
                        className={`flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${coverPickerTab === 'url'
                          ? 'bg-[#6B3A1F] text-[#FFF9EE] shadow-md'
                          : 'text-black/60 dark:text-white/60 hover:text-espresso dark:hover:text-cream'
                          }`}
                      >
                        <LinkIcon className="w-3.5 h-3.5" />
                        <span>رابط صورة</span>
                      </button>
                    </div>

                    {/* المعرض المعتمد */}
                    {coverPickerTab === 'presets' && (
                      <div className="space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <p className="text-xs text-espresso dark:text-cream font-bold">
                            اختر صورة غلاف تمثل طابع ورشتكم وحرفتكم التراثية الأصيلة:
                          </p>
                        </div>

                        {/* فلاتر الحرفة */}
                        <div className="flex items-center gap-1.5 overflow-x-auto pb-1.5 scrollbar-thin">
                          <button
                            type="button"
                            onClick={() => setWorkshopCraftFilter('all')}
                            className={`px-3 py-1.5 rounded-xl text-[11px] font-bold shrink-0 transition-all cursor-pointer ${workshopCraftFilter === 'all'
                              ? 'bg-primary text-white shadow-xs'
                              : 'bg-black/5 dark:bg-cream/5 text-black/70 dark:text-white/70'
                              }`}
                          >
                            كل الورش ({formatArabicNumber(STATIC_WORKSHOP_COVERS.length)})
                          </button>
                          <button
                            type="button"
                            onClick={() => setWorkshopCraftFilter('pottery')}
                            className={`px-3 py-1.5 rounded-xl text-[11px] font-bold shrink-0 transition-all cursor-pointer ${workshopCraftFilter === 'pottery'
                              ? 'bg-primary text-white shadow-xs'
                              : 'bg-black/5 dark:bg-cream/5 text-black/70 dark:text-white/70'
                              }`}
                          >
                            الفخار والخزف
                          </button>
                          <button
                            type="button"
                            onClick={() => setWorkshopCraftFilter('tally')}
                            className={`px-3 py-1.5 rounded-xl text-[11px] font-bold shrink-0 transition-all cursor-pointer ${workshopCraftFilter === 'tally'
                              ? 'bg-primary text-white shadow-xs'
                              : 'bg-black/5 dark:bg-cream/5 text-black/70 dark:text-white/70'
                              }`}
                          >
                            التلي والفضة
                          </button>
                          <button
                            type="button"
                            onClick={() => setWorkshopCraftFilter('weaving')}
                            className={`px-3 py-1.5 rounded-xl text-[11px] font-bold shrink-0 transition-all cursor-pointer ${workshopCraftFilter === 'weaving'
                              ? 'bg-primary text-white shadow-xs'
                              : 'bg-black/5 dark:bg-cream/5 text-black/70 dark:text-white/70'
                              }`}
                          >
                            النول والكليم
                          </button>
                          <button
                            type="button"
                            onClick={() => setWorkshopCraftFilter('khous')}
                            className={`px-3 py-1.5 rounded-xl text-[11px] font-bold shrink-0 transition-all cursor-pointer ${workshopCraftFilter === 'khous'
                              ? 'bg-primary text-white shadow-xs'
                              : 'bg-black/5 dark:bg-cream/5 text-black/70 dark:text-white/70'
                              }`}
                          >
                            الخوص والنخيل
                          </button>
                          <button
                            type="button"
                            onClick={() => setWorkshopCraftFilter('sculpture')}
                            className={`px-3 py-1.5 rounded-xl text-[11px] font-bold shrink-0 transition-all cursor-pointer ${workshopCraftFilter === 'sculpture'
                              ? 'bg-primary text-white shadow-xs'
                              : 'bg-black/5 dark:bg-cream/5 text-black/70 dark:text-white/70'
                              }`}
                          >
                            الألاباستر والنحت
                          </button>
                        </div>

                        {/* شبكة الصور */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-80 overflow-y-auto p-1">
                          {filteredWorkshopImages.map((preset) => {
                            const isSelected = sellerCoverImage === preset.url;
                            return (
                              <button
                                type="button"
                                key={preset.id}
                                onClick={() => handleSelectPresetCover(preset.url, preset.title)}
                                className={`group relative rounded-2xl overflow-hidden border-2 text-right transition-all cursor-pointer ${isSelected
                                  ? 'border-primary ring-2 ring-primary/30 shadow-md scale-[1.02]'
                                  : 'border-black/10 dark:border-white/10 hover:border-primary/60 hover:shadow-xs'
                                  }`}
                              >
                                <div className="h-28 w-full relative overflow-hidden bg-black/10 dark:bg-cream/10">
                                  <img
                                    src={preset.url}
                                    alt={toArabicDigits(preset.title)}
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                  />
                                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent" />

                                  {isSelected && (
                                    <div className="absolute top-2 left-2 w-5 h-5 bg-primary text-white rounded-full flex items-center justify-center shadow-xs">
                                      <Check className="w-3 h-3 stroke-[3]" />
                                    </div>
                                  )}

                                  <div className="absolute bottom-2 right-2 left-2 text-white space-y-0.5">
                                    <span className="text-[11px] font-bold text-white block truncate drop-shadow-xs leading-tight">
                                      {toArabicDigits(preset.title)}
                                    </span>
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* رفع من الجهاز */}
                    {coverPickerTab === 'upload' && (
                      <div className="space-y-4">
                        <label
                          htmlFor="seller-cover-upload-input"
                          className="border-2 border-dashed rounded-3xl p-6 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-3 border-black/10 dark:border-white/10 hover:border-primary bg-black/[0.02] dark:bg-cream/[0.02]"
                        >
                          <input
                            id="seller-cover-upload-input"
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/jpg"
                            onChange={handleCoverImageFileSelect}
                            disabled={isUploadingCover}
                            className="hidden"
                          />
                          {isUploadingCover ? (
                            <Loader2 className="w-6 h-6 animate-spin text-primary dark:text-primary-hover" />
                          ) : (
                            <>
                              <Upload className="w-6 h-6 text-primary dark:text-primary-hover" />
                              <span className="text-sm font-bold">انقر لاختيار صورة من جهازك</span>
                            </>
                          )}
                        </label>
                      </div>
                    )}

                    {/* رابط مباشر */}
                    {coverPickerTab === 'url' && (
                      <form onSubmit={handleApplyCoverUrl} className="space-y-3">
                        <div className="flex gap-2">
                          <input
                            type="url"
                            value={customCoverUrl}
                            onChange={(e) => setCustomCoverUrl(e.target.value)}
                            placeholder="https://example.com/workshop-cover.jpg"
                            className="flex-1 p-2.5 bg-white/60 dark:bg-cream/5 border border-black/10 dark:border-white/10 text-espresso dark:text-cream rounded-xl text-xs outline-none focus:border-primary dir-ltr text-left"
                          />
                          <button
                            type="submit"
                            className="px-5 py-2.5 bg-[#6B3A1F] text-[#FFF9EE] hover:bg-[#3B1E0E] dark:hover:bg-[#C99444] text-xs font-bold rounded-xl transition-colors cursor-pointer"
                          >
                            تطبيق
                          </button>
                        </div>
                      </form>
                    )}
                  </div>

                  {/* بيانات المتجر */}
                  <div className="bg-white/75 dark:bg-espresso-900/90 rounded-[2rem] border border-black/10 dark:border-white/10 p-6 sm:p-8 shadow-lg backdrop-blur-xl space-y-5">
                    <form onSubmit={handleSaveWorkshopProfile} className="space-y-4">
                      <div>
                        <label className="block text-xs font-bold text-espresso dark:text-cream mb-1">
                          اسم الورشة أو البراند *
                        </label>
                        <input
                          type="text"
                          required
                          value={toArabicDigits(brandName)}
                          onChange={(e) => setBrandName(toWesternDigits(e.target.value))}
                          className="w-full p-2.5 bg-white/60 dark:bg-cream/5 border border-black/10 dark:border-white/10 text-espresso dark:text-cream rounded-xl text-xs outline-none focus:border-primary"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-espresso dark:text-cream mb-1">
                            محافظة المنشأ الحرفي *
                          </label>
                          <select
                            value={sellerGovernorate}
                            onChange={(e) => setSellerGovernorate(e.target.value as Governorate)}
                            className="w-full p-2.5 bg-white/60 dark:bg-cream/5 border border-black/10 dark:border-white/10 text-espresso dark:text-cream rounded-xl text-xs outline-none focus:border-primary cursor-pointer"
                          >
                            <option value="قنا">قنا</option>
                            <option value="سوهاج">سوهاج</option>
                            <option value="أسوان">أسوان</option>
                            <option value="الأقصر">الأقصر</option>
                            <option value="أسيوط">أسيوط</option>
                            <option value="المنيا">المنيا</option>
                            <option value="الوادي الجديد">الوادي الجديد</option>
                            <option value="بني سويف">بني سويف</option>
                            <option value="الفيوم">الفيوم</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-espresso dark:text-cream mb-1">
                            التخصص الحرفي
                          </label>
                          <input
                            type="text"
                            value={toArabicDigits(sellerSpecialty)}
                            onChange={(e) => setSellerSpecialty(toWesternDigits(e.target.value))}
                            className="w-full p-2.5 bg-white/60 dark:bg-cream/5 border border-black/10 dark:border-white/10 text-espresso dark:text-cream rounded-xl text-xs outline-none focus:border-primary"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-espresso dark:text-cream mb-1">
                          احكي لنا عن ورشتك باختصار
                        </label>
                        <textarea
                          rows={3}
                          value={toArabicDigits(sellerBio)}
                          onChange={(e) => setSellerBio(toWesternDigits(e.target.value))}
                          maxLength={500}
                          className="w-full p-2.5 bg-white/60 dark:bg-cream/5 border border-black/10 dark:border-white/10 text-espresso dark:text-cream rounded-xl text-xs outline-none focus:border-primary"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-espresso dark:text-cream mb-1">
                          سنة بداية الحرفة
                        </label>
                        <input
                          type="number"
                          lang="ar-EG"
                          min="1800"
                          max={new Date().getFullYear()}
                          value={craftSinceYear}
                          onChange={(e) => setCraftSinceYear(e.target.value)}
                          placeholder="مثال: ١٩٩٥"
                          className="w-full p-2.5 bg-white/60 dark:bg-cream/5 border border-black/10 dark:border-white/10 text-espresso dark:text-cream rounded-xl text-base font-bold outline-none focus:border-primary"
                        />
                        <p className="mt-1 text-[10px] text-espresso/60 dark:text-cream/60">
                          لو تعرف، اكتب بدأت إمتى.
                        </p>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-espresso dark:text-cream mb-1">
                          حكايتك وحكاية الورشة
                        </label>
                        <textarea
                          rows={5}
                          value={toArabicDigits(sellerStory)}
                          onChange={(e) => setSellerStory(toWesternDigits(e.target.value))}
                          maxLength={2000}
                          placeholder="احكِ للناس عن بداية الصنعة، مين علّمك، وإيه اللي بيميز شغلك..."
                          className="w-full p-2.5 bg-white/60 dark:bg-cream/5 border border-black/10 dark:border-white/10 text-espresso dark:text-cream rounded-xl text-xs outline-none focus:border-primary"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-espresso dark:text-cream mb-1">
                          إيه اللي بتقدمه الورشة؟
                        </label>
                        <textarea
                          rows={4}
                          value={toArabicDigits(sellerOfferings)}
                          onChange={(e) => setSellerOfferings(toWesternDigits(e.target.value))}
                          maxLength={1200}
                          placeholder="اكتب أنواع الشغل أو الخدمات والطلبات الخاصة اللي بتنفذها، والخامات أو الطرق اللي بتميزك..."
                          className="w-full p-2.5 bg-white/60 dark:bg-cream/5 border border-black/10 dark:border-white/10 text-espresso dark:text-cream rounded-xl text-xs outline-none focus:border-primary"
                        />
                      </div>

                      <div className="rounded-2xl border border-primary/15 bg-primary/[0.04] p-4 space-y-3">
                        <div>
                          <h3 className="text-xs font-black text-espresso dark:text-cream">إنجازاتك الحرفية</h3>
                          <p className="mt-1 text-[10px] leading-5 text-espresso/60 dark:text-cream/60">
                            البيانات دي بتضيفها بنفسك وبتظهر للزوار على إنها مقدمة من الحرفي.
                          </p>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-espresso dark:text-cream mb-1">
                            عدد الطلبات التي نفذتها
                          </label>
                          <input
                            type="number"
                            lang="ar-EG"
                            min="0"
                            max="1000000"
                            step="1"
                            value={achievementOrdersCount}
                            onChange={(e) => setAchievementOrdersCount(e.target.value)}
                            placeholder="مثال: ١٢٠"
                            className="w-full p-2.5 bg-white/60 dark:bg-cream/5 border border-black/10 dark:border-white/10 text-espresso dark:text-cream rounded-xl text-base font-bold outline-none focus:border-primary"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-espresso dark:text-cream mb-1">
                            الحرف والتقنيات التي تتقنها
                          </label>
                          <textarea
                            rows={2}
                            maxLength={800}
                            value={toArabicDigits(achievementSkills)}
                            onChange={(e) => setAchievementSkills(toWesternDigits(e.target.value))}
                            placeholder="مثال: التلي، التطريز اليدوي، صباغة الخيوط"
                            className="w-full p-2.5 bg-white/60 dark:bg-cream/5 border border-black/10 dark:border-white/10 text-espresso dark:text-cream rounded-xl text-xs outline-none focus:border-primary"
                          />
                          <p className="mt-1 text-[10px] text-espresso/60 dark:text-cream/60">
                            افصل بين كل حرفة أو تقنية بفاصلة. سنوات الخبرة تُعرض من سنة بداية الحرفة أعلاه.
                          </p>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={isSavingProfile}
                        className="px-6 py-3 bg-[#6B3A1F] text-[#FFF9EE] hover:bg-[#3B1E0E] dark:hover:bg-[#C99444] text-xs font-bold rounded-xl shadow-md flex items-center gap-2 cursor-pointer disabled:opacity-50 transition-all"
                      >
                        {isSavingProfile ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>جاري الحفظ...</span>
                          </>
                        ) : (
                          <>
                            <Save className="w-4 h-4" />
                            <span>حفظ التعديلات واعتماد الغلاف</span>
                          </>
                        )}
                      </button>
                    </form>
                  </div>
                </div>

                {/* المعاينة الحية */}
                <div className="lg:col-span-5 space-y-4">
                  <div className="sticky top-6 space-y-4">
                    <div className="bg-white/75 dark:bg-espresso-900/90 rounded-[2rem] p-6 text-espresso dark:text-cream shadow-xl border border-black/10 dark:border-white/10 backdrop-blur-xl">
                      <div className="flex items-center justify-between border-b border-black/10 dark:border-white/10 pb-3 mb-4">
                        <div className="flex items-center gap-2">
                          <Eye className="w-4 h-4 text-primary dark:text-primary-hover" />
                          <h4 className="font-bold text-sm">شكل صفحة ورشتك</h4>
                        </div>
                      </div>

                      <div className="bg-white/90 dark:bg-espresso-900 rounded-3xl border border-black/10 dark:border-white/10 overflow-hidden shadow-lg group transition-all text-espresso dark:text-cream">
                        <div className="h-44 relative overflow-hidden bg-black/10 dark:bg-cream/10">
                          <img
                            src={sellerCoverImage}
                            alt={toArabicDigits(brandName)}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                          <div className="absolute top-3 right-3 bg-white/90 dark:bg-espresso-900/90 backdrop-blur-xs text-espresso dark:text-cream text-[11px] font-bold px-3 py-1 rounded-full shadow-xs flex items-center gap-1 border border-black/10 dark:border-white/10">
                            <MapPin className="w-3 h-3 text-primary dark:text-primary-hover" />
                            <span>محافظة {toArabicDigits(sellerGovernorate)}</span>
                          </div>
                          <div className="absolute -bottom-6 right-5">
                            <div className="w-16 h-16 rounded-2xl border-3 border-white dark:border-[#151513] overflow-hidden shadow-md bg-white dark:bg-espresso-900">
                              <img
                                src={sellerAvatar}
                                alt={toArabicDigits(brandName)}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          </div>
                        </div>
                        <div className="p-5 pt-8 space-y-3">
                          <h4 className="font-bold text-base font-cairo">{toArabicDigits(brandName)}</h4>
                          <span className="inline-block text-[11px] font-bold text-primary dark:text-primary-hover bg-primary/10 px-2 py-0.5 rounded-md">
                            {toArabicDigits(sellerSpecialty || 'حرفة يدوية تراثية أصيلة')}
                          </span>
                          <p className="text-xs text-black/60 dark:text-white/60 line-clamp-2">
                            {toArabicDigits(sellerBio)}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* منطقة الخطر لحساب التاجر والورشة */}
              <div className="bg-rose-500/5 dark:bg-rose-950/20 border border-rose-500/25 rounded-[2rem] p-6 sm:p-7 space-y-4 shadow-lg backdrop-blur-xl">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-rose-500/20 pb-3">
                  <div className="flex items-center gap-2.5 text-rose-600 dark:text-rose-400 font-bold">
                    <div className="w-8 h-8 rounded-xl bg-rose-500/15 flex items-center justify-center border border-rose-500/20">
                      <ShieldAlert className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold">منطقة الخطر — إغلاق الورشة وحذف الحساب نهائياً</h4>
                      <span className="text-[10px] text-rose-700 dark:text-rose-300 font-bold">إجراء نهائي لا رجعة فيه</span>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-rose-900/80 dark:text-rose-200/80 leading-relaxed font-medium">
                  هل ترغب في إنهاء نشاط ورشتك ومغادرة منصة وه نهائياً؟ عند حذف الحساب، سيتم إزالة متجر الورشة وكافة منتجاتها المعروضة ومقاطع الريلز فوراً من قاعدة البيانات وحذف كافة بياناتك الشخصية وحق النسيان.
                </p>

                <div className="pt-1">
                  <button
                    type="button"
                    id="open-seller-delete-modal-btn"
                    onClick={() => setIsDeleteAccountModalOpen(true)}
                    className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl shadow-md flex items-center gap-2 transition-all cursor-pointer active:scale-95"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>حذف حساب الورشة نهائياً من المنصة</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 7: REELS */}
          {activeTab === 'reels' && (
            <div className="space-y-8 animate-in fade-in">
              <div className="relative rounded-[2rem] bg-gradient-to-r from-[#3B1E0E] via-[#4A2715] to-[#3B1E0E] text-white p-6 sm:p-8 overflow-hidden shadow-xl border border-black/10 dark:border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
                <div>
                  <h2 className="text-xl sm:text-3xl font-main font-black">فيديوهات ورشة الصنعة القصيرة</h2>
                  <p className="text-xs sm:text-sm text-white/80 mt-1">ارفع مقاطع فيديو عمودية (٩:١٦) تبرز كواليس الصنع والتشكيل اليدوي لورشتك فقط</p>
                </div>
                <div className="flex items-center gap-3">
                  <RefreshDataButton
                    onRefresh={refreshSellerReelsFromDb}
                    label="تحديث الفيديوهات"
                  />
                  <button
                    type="button"
                    onClick={() => setIsReelUploadOpen(true)}
                    className="px-6 py-3.5 bg-white text-black hover:bg-primary hover:text-white text-xs font-bold rounded-2xl shadow-xl flex items-center gap-2 cursor-pointer transition-all"
                  >
                    <Plus className="w-4 h-4" />
                    <span>رفع فيديو جديد</span>
                  </button>
                </div>
              </div>

              {isLoadingReels ? (
                <div className="p-12 text-center text-black/60 dark:text-white/60">
                  <Loader2 className="w-8 h-8 animate-spin mx-auto text-primary dark:text-primary-hover mb-2" />
                  <span className="text-xs font-bold">جاري جلب فيديوهات ورشتكم...</span>
                </div>
              ) : sellerReels.length === 0 ? (
                <div className="bg-white/60 dark:bg-cream/[0.02] rounded-3xl border border-dashed border-black/10 dark:border-white/10 p-12 text-center space-y-4">
                  <div className="w-16 h-16 rounded-3xl bg-primary/10 text-primary dark:text-primary-hover flex items-center justify-center mx-auto">
                    <Film className="w-8 h-8" />
                  </div>
                  <h3 className="font-black text-base text-espresso dark:text-cream">لا توجد مقاطع فيديو منشورة لورشتك بعد</h3>
                  <p className="text-xs text-black/60 dark:text-white/60 max-w-md mx-auto">
                    لم تقم بنشر أي مقاطع فيديو لورشتك حتى الآن. يمكنك تصوير كواليس الصنعة والحرفة ورفعها لتظهر في خلاصة ريلز المنصة.
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsReelUploadOpen(true)}
                    className="px-5 py-2.5 bg-primary hover:bg-[#83582c] text-white text-xs font-bold rounded-xl inline-flex items-center gap-2 cursor-pointer transition-colors shadow-xs"
                  >
                    <Plus className="w-4 h-4" />
                    <span>نشر أول فيديو للورشة</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                  {sellerReels.map((reel) => (
                    <div key={reel.id} className="bg-white/75 dark:bg-espresso-900/90 rounded-[2rem] border border-black/10 dark:border-white/10 overflow-hidden shadow-lg flex flex-col group backdrop-blur-xl">
                      <div
                        onClick={() => {
                          setSelectedReelPreviewId(reel.id);
                          setIsReelPreviewOpen(true);
                        }}
                        className="relative aspect-9/16 bg-black overflow-hidden cursor-pointer"
                      >
                        <img src={reel.posterUrl} alt={toArabicDigits(reel.title)} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex items-center justify-center">
                          <div className="w-12 h-12 rounded-full bg-white/30 backdrop-blur-md flex items-center justify-center text-white border border-white/40">
                            <Play className="w-5 h-5 fill-white mr-0.5" />
                          </div>
                        </div>
                        <div className="absolute bottom-3 inset-x-3 text-white text-xs font-bold truncate">
                          {toArabicDigits(reel.title)}
                        </div>
                      </div>
                      <div className="p-4 flex items-center justify-between gap-2 border-t border-black/5 dark:border-white/5">
                        <span className="text-[11px] text-black/60 dark:text-white/60 font-medium truncate">
                          <span className="text-sm font-bold">{formatArabicNumber(reel.viewsCount || 0)} مشاهدة • {formatArabicNumber(reel.likesCount || 0)} إعجاب</span>
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setSellerEditingReel(reel);
                              setIsSellerReelEditOpen(true);
                            }}
                            className="p-2 text-primary dark:text-primary-hover hover:bg-primary/10 rounded-xl transition-colors cursor-pointer"
                            title="تعديل بيانات الفيديو"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteReel(reel.id, reel.title)}
                            className="p-2 text-rose-600 hover:bg-rose-500/10 rounded-xl transition-colors cursor-pointer"
                            title="حذف الفيديو من ورشتك"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB: MESSAGES */}
          {activeTab === 'messages' && (
            <div className="bg-white/80 dark:bg-espresso-900/90 backdrop-blur-xl rounded-[2rem] border border-black/10 dark:border-white/10 p-2 sm:p-4 shadow-lg">
              <ChatView isSellerMode={true} />
            </div>
          )}

          {/* TAB: NOTIFICATIONS */}
          {activeTab === 'notifications' && (
            <NotificationsManager
              viewMode="seller"
              onNavigateTab={(tab) => {
                if (tab === 'orders') setActiveTab('overview');
                else if (tab === 'products') setActiveTab('products');
                else if (tab === 'inventory') setActiveTab('inventory');
                else if (tab === 'payouts') setActiveTab('payouts');
                else if (tab === 'settings') setActiveTab('settings');
              }}
            />
          )}

          {activeTab === 'promotion' && currentUser.role === 'seller' && (
            <SellerPromotionPanel
              user={currentUser}
              seller={currentSeller}
              products={sellerProducts}
              addToast={addToast}
              onNavigateToProducts={() => handleSelectTab('products')}
              onNavigateToHome={() => setActivePage('home')}
            />
          )}

          {/* TAB: REPORTS & SUPPORT */}
          {activeTab === 'reports' && (
            <div className="bg-white/80 dark:bg-espresso-900/90 backdrop-blur-xl rounded-[2rem] border border-black/10 dark:border-white/10 p-6 sm:p-8 shadow-lg space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-black/10 dark:border-white/10 pb-5">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-xl text-espresso dark:text-cream font-cairo">
                      محتاج مساعدة؟
                    </h3>
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/20">
                      مباشر مع مسؤولي وه
                    </span>
                  </div>
                  <p className="text-xs text-black/60 dark:text-white/60 mt-1 font-medium">
                    لو في مشكلة في طلب أو فلوس أو منتج، ابعتلنا وهنساعدك.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openReportModal({ initialTab: 'my-reports' })}
                    className="px-4 py-2.5 bg-black/5 dark:bg-white/10 hover:bg-black/10 text-xs font-bold rounded-xl transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>تابع رسايلي</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openReportModal({ initialTab: 'new' })}
                    className="px-5 py-2.5 bg-primary hover:bg-[#7e5527] text-white text-xs font-bold rounded-xl shadow-md transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    <span>ابعتلنا مشكلة</span>
                  </button>
                </div>
              </div>

              {/* Quick Topic Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div
                  onClick={() =>
                    openReportModal({
                      category: 'payout_issue',
                      initialTab: 'new',
                      initialSubject: 'استفسار أو مشكلة في تحويل الأرباح والمستحقات'
                    })
                  }
                  className="p-5 rounded-2xl border border-black/10 dark:border-white/10 bg-white/60 dark:bg-white/[0.02] hover:border-primary transition-all cursor-pointer space-y-2 group shadow-xs"
                >
                  <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <CreditCard className="w-5 h-5" />
                  </div>
                  <h4 className="text-xs font-bold text-espresso dark:text-cream">
                    مشكلة في تحويل الأرباح
                  </h4>
                  <p className="text-[11px] text-black/55 dark:text-white/55 leading-relaxed">
                    طلب سحب رصيد معلق، خطأ في رقم محفظة فودافون كاش أو الحساب البنكي.
                  </p>
                </div>

                <div
                  onClick={() =>
                    openReportModal({
                      category: 'buyer_dispute',
                      initialTab: 'new',
                      initialSubject: 'نزاع أو مشكلة تسليم مع مشتري'
                    })
                  }
                  className="p-5 rounded-2xl border border-black/10 dark:border-white/10 bg-white/60 dark:bg-white/[0.02] hover:border-primary transition-all cursor-pointer space-y-2 group shadow-xs"
                >
                  <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-700 dark:text-rose-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <h4 className="text-xs font-bold text-espresso dark:text-cream">
                    نزاع أو مشكلة مع مشتري
                  </h4>
                  <p className="text-[11px] text-black/55 dark:text-white/55 leading-relaxed">
                    مشتري رفض الاستلام بدون مبرر، تعذر الوصول لعنوان التسليم، أو خلاف على قطعة.
                  </p>
                </div>

                <div
                  onClick={() =>
                    openReportModal({
                      category: 'product_approval',
                      initialTab: 'new',
                      initialSubject: 'استفسار بخصوص مراجعة واعتماد المنتجات'
                    })
                  }
                  className="p-5 rounded-2xl border border-black/10 dark:border-white/10 bg-white/60 dark:bg-white/[0.02] hover:border-primary transition-all cursor-pointer space-y-2 group shadow-xs"
                >
                  <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-700 dark:text-blue-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <FileText className="w-5 h-5" />
                  </div>
                  <h4 className="text-xs font-bold text-espresso dark:text-cream">
                    اعتماد ومراجعة المنتجات
                  </h4>
                  <p className="text-[11px] text-black/55 dark:text-white/55 leading-relaxed">
                    طلب إعادة فحص منتج معلق أو مرفوض، أو استفسار عن تصنيف الحرفة التراثية.
                  </p>
                </div>

                <div
                  onClick={() =>
                    openReportModal({
                      category: 'technical_bug',
                      initialTab: 'new',
                      initialSubject: 'عطل فني في لوحة تحكم الورشة'
                    })
                  }
                  className="p-5 rounded-2xl border border-black/10 dark:border-white/10 bg-white/60 dark:bg-white/[0.02] hover:border-primary transition-all cursor-pointer space-y-2 group shadow-xs"
                >
                  <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-700 dark:text-purple-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Settings className="w-5 h-5" />
                  </div>
                  <h4 className="text-xs font-bold text-espresso dark:text-cream">
                    عطل فني أو استفسار عام
                  </h4>
                  <p className="text-[11px] text-black/55 dark:text-white/55 leading-relaxed">
                    مشكلة في المخزون أو الصور؟ أو عندك اقتراح؟ كلمنا.
                  </p>
                </div>
              </div>

              {/* Guarantees Box */}
              <div className="p-4 bg-primary/10 border border-primary/20 rounded-2xl flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-primary dark:text-primary-hover dark:text-primary dark:text-primary-hover shrink-0 mt-0.5" />
                <div className="text-xs text-espresso dark:text-cream leading-relaxed">
                  <strong>إحنا في وه بنحافظ على حقك:</strong> فريقنا بيراجع كل مشكلة بهدوء وحياد، وبيحاول يحافظ على حق الورشة والمشتري.
                </div>
              </div>
            </div>
          )}

          {/* TAB: REVIEWS MANAGEMENT */}
          {activeTab === 'reviews' && (
            <div className="bg-white/80 dark:bg-espresso-900/90 backdrop-blur-xl rounded-[2rem] border border-black/10 dark:border-white/10 p-6 sm:p-8 shadow-lg space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-black/10 dark:border-white/10 pb-5">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-xl text-espresso dark:text-cream font-cairo">
                      تقييمات وآراء المشترين
                    </h3>
                    {pendingReviewsCount > 0 && (
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/20">
                        {formatArabicNumber(pendingReviewsCount)} بانتظار الموافقة والرد
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-black/60 dark:text-white/60 mt-1 font-medium">
                    راجع تقييمات المشترين على ورشتك ومنتجاتك، واقبل التقييم أو ارفضه أو ابعت رد مباشر للمشتري.
                  </p>
                </div>
                <RefreshDataButton
                  onRefresh={fetchSellerReviews}
                  label="تحديث التقييمات"
                />
              </div>

              {/* Summary Metric Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-4 rounded-2xl border border-amber-500/20 bg-amber-500/5 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-amber-800 dark:text-amber-300">متوسط التقييم العام</span>
                    <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                  </div>
                  <div className="text-2xl font-black font-main text-espresso dark:text-cream">
                    {averageSellerRating ? `${averageSellerRating} / ٥` : '—'}
                  </div>
                  <p className="text-[10px] text-black/50 dark:text-white/50">بناءً على التقييمات المقبولة</p>
                </div>

                <div className="p-4 rounded-2xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.02] space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-black/60 dark:text-white/60">إجمالي التقييمات</span>
                    <MessageSquare className="w-4 h-4 text-primary" />
                  </div>
                  <div className="text-2xl font-black font-main text-espresso dark:text-cream">
                    {formatArabicNumber(sellerReviewsList.length)}
                  </div>
                  <p className="text-[10px] text-black/50 dark:text-white/50">كل التقييمات المسجلة</p>
                </div>

                <div className="p-4 rounded-2xl border border-blue-500/20 bg-blue-500/5 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-blue-800 dark:text-blue-300">بانتظار الإجراء</span>
                    <Clock className="w-4 h-4 text-blue-500" />
                  </div>
                  <div className="text-2xl font-black font-main text-blue-700 dark:text-blue-300">
                    {formatArabicNumber(pendingReviewsCount)}
                  </div>
                  <p className="text-[10px] text-blue-600/70 dark:text-blue-400/70">جديدة بانتظار الموافقة</p>
                </div>

                <div className="p-4 rounded-2xl border border-emerald-500/20 bg-emerald-500/5 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300">مقبولة ومنشورة</span>
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  </div>
                  <div className="text-2xl font-black font-main text-emerald-700 dark:text-emerald-300">
                    {formatArabicNumber(publishedReviewsCount)}
                  </div>
                  <p className="text-[10px] text-emerald-600/70 dark:text-emerald-400/70">تظهر للزوار في المتجر</p>
                </div>
              </div>

              {/* Status Filter Buttons */}
              <div className="flex flex-wrap items-center gap-2 border-b border-black/10 dark:border-white/10 pb-4">
                {(
                  [
                    { id: 'all', label: 'الكل', count: sellerReviewsList.length },
                    { id: 'pending', label: 'بانتظار الموافقة', count: pendingReviewsCount },
                    { id: 'published', label: 'المنشورة للعامة', count: publishedReviewsCount },
                    { id: 'rejected', label: 'المرفوضة والمخفية', count: rejectedReviewsCount }
                  ] as const
                ).map((tab) => {
                  const isSelected = sellerReviewsStatusFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setSellerReviewsStatusFilter(tab.id)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                        isSelected
                          ? 'bg-primary text-white shadow-xs'
                          : 'bg-black/5 dark:bg-white/5 text-black/70 dark:text-white/70 hover:bg-primary/10 hover:text-primary'
                      }`}
                    >
                      <span>{tab.label}</span>
                      <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${isSelected ? 'bg-white/20' : 'bg-black/10 dark:bg-white/10'}`}>
                        {formatArabicNumber(tab.count)}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Reviews List */}
              <div className="space-y-4">
                {isSellerReviewsLoading ? (
                  <div className="text-center py-12">
                    <Loader2 className="w-8 h-8 text-primary animate-spin mx-auto mb-2" />
                    <p className="text-xs text-black/60 dark:text-white/60">جاري تحميل تقييمات الورشة...</p>
                  </div>
                ) : filteredSellerReviews.length === 0 ? (
                  <div className="text-center py-12 bg-black/[0.02] dark:bg-white/[0.02] border border-dashed border-black/10 dark:border-white/10 rounded-2xl p-6">
                    <Star className="w-8 h-8 text-amber-500/40 mx-auto mb-2" />
                    <p className="text-xs font-bold text-espresso dark:text-cream">لا توجد تقييمات في هذا التصنيف حالياً</p>
                    <p className="text-[11px] text-black/50 dark:text-white/50 mt-1">
                      عندما يقوم المشترون بتقييم ورشتك أو منتجاتك بعد استلام طلباتهم ستظهر هنا فوراً.
                    </p>
                  </div>
                ) : (
                  filteredSellerReviews.map((rev) => {
                    const isReplying = replyingReviewId === rev.id;
                    const isModding = moderatingReviewId === rev.id;

                    return (
                      <div
                        key={rev.id}
                        className="p-5 rounded-2xl border border-black/10 dark:border-white/10 bg-white/60 dark:bg-white/[0.02] shadow-xs space-y-3.5"
                      >
                        {/* Header of review card */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-black text-xs">
                              {(rev.userName || 'م').charAt(0)}
                            </div>
                            <div>
                              <span className="font-bold text-xs text-espresso dark:text-cream">{rev.userName || 'مشتري موثق'}</span>
                              <span className="text-[10px] text-black/50 dark:text-white/50 mr-2">
                                {rev.userGovernorate ? `محافظة ${rev.userGovernorate}` : 'صعيد مصر'}
                              </span>
                            </div>

                            {rev.verifiedPurchase && (
                              <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-300 dark:border-emerald-800/40">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                <span>شراء موثق</span>
                              </span>
                            )}

                            <span
                              className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                                rev.status === 'published'
                                  ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300'
                                  : rev.status === 'rejected' || rev.status === 'hidden'
                                    ? 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/40 dark:text-rose-300'
                                    : 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/40 dark:text-amber-300'
                              }`}
                            >
                              {rev.status === 'published'
                                ? 'مقبول ومنشور'
                                : rev.status === 'rejected'
                                  ? 'مرفوض'
                                  : rev.status === 'hidden'
                                    ? 'مخفي'
                                    : 'بانتظار الموافقة'}
                            </span>

                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary dark:text-primary-hover">
                              {rev.reviewType === 'seller' ? 'تقييم الورشة' : `منتج: ${rev.productTitle || 'منتج يدوي'}`}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 self-start sm:self-center">
                            <div className="flex items-center text-amber-500">
                              {Array.from({ length: 5 }).map((_, i) => (
                                <Star
                                  key={i}
                                  className={`w-3.5 h-3.5 ${i < rev.rating ? 'fill-amber-500 text-amber-500' : 'text-gray-300 dark:text-white/20'}`}
                                />
                              ))}
                            </div>
                            <span className="text-[10px] text-black/50 dark:text-white/50 font-bold">
                              {rev.createdAt
                                ? new Date(rev.createdAt).toLocaleDateString('ar-EG', { timeZone: 'Africa/Cairo' })
                                : rev.date}
                            </span>
                          </div>
                        </div>

                        {/* Review comment */}
                        <div className="p-3.5 rounded-xl bg-black/[0.02] dark:bg-white/[0.02] border border-black/5 dark:border-white/5 text-xs text-espresso dark:text-cream leading-relaxed">
                          "{rev.comment}"
                        </div>

                        {/* Rejection reason if any */}
                        {rev.rejectionReason && (
                          <div className="text-[11px] p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-800 dark:text-rose-300">
                            <strong>سبب الرفض:</strong> {rev.rejectionReason}
                          </div>
                        )}

                        {/* Existing Reply */}
                        {rev.reply && (
                          <div className="p-3.5 rounded-xl bg-primary/5 border border-primary/20 space-y-1.5 text-xs">
                            <div className="flex items-center justify-between text-[11px] font-bold text-primary dark:text-primary-hover">
                              <div className="flex items-center gap-1.5">
                                <CornerDownLeft className="w-3.5 h-3.5" />
                                <span>{rev.reply.authorRole === 'seller' ? 'رد ورشتك على المشتري' : `رد ${rev.reply.authorName}`}</span>
                              </div>
                              <span className="text-[10px] text-black/40 dark:text-white/40">
                                {new Date(rev.reply.createdAt).toLocaleDateString('ar-EG')}
                              </span>
                            </div>
                            <p className="text-espresso dark:text-cream leading-relaxed pr-5">
                              {rev.reply.message}
                            </p>
                          </div>
                        )}

                        {/* Inline Reply Form */}
                        {isReplying && (
                          <div className="p-3.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-primary/30 space-y-2 animate-in fade-in">
                            <label className="text-[11px] font-bold text-espresso dark:text-cream flex items-center gap-1.5">
                              <CornerDownLeft className="w-3.5 h-3.5 text-primary" />
                              <span>اكتب ردك اللبق للمشتري:</span>
                            </label>
                            <textarea
                              value={replyInputText}
                              onChange={(e) => setReplyInputText(e.target.value)}
                              placeholder="شكراً لك على ثقتك في ورشتنا، ويسعدنا دائماً تقديم أفضل جودة لك..."
                              className="w-full p-3 rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-espresso-950 text-xs outline-none focus:border-primary resize-none h-20 text-foreground"
                            />
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setReplyingReviewId(null);
                                  setReplyInputText('');
                                }}
                                className="px-3 py-1.5 rounded-lg text-xs font-bold text-black/60 dark:text-white/60 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
                              >
                                إلغاء
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSellerSubmitReply(rev.id)}
                                disabled={isSubmittingReply || !replyInputText.trim()}
                                className="px-4 py-1.5 rounded-lg text-xs font-bold bg-primary hover:bg-[#7e5527] text-white shadow-xs transition-colors cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                              >
                                {isSubmittingReply ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                                <span>إرسال الرد للمشتري</span>
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Action Buttons Bar */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-black/5 dark:border-white/5">
                          <div className="flex items-center gap-2">
                            {rev.status !== 'published' && (
                              <button
                                type="button"
                                onClick={() => handleSellerModerateReview(rev.id, 'published')}
                                disabled={isModding}
                                className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition-all cursor-pointer disabled:opacity-50"
                                title="قبول التقييم ونشره ليظهر للجميع"
                              >
                                {isModding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                                <span>قبول ونشر</span>
                              </button>
                            )}

                            {rev.status !== 'rejected' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setRejectModalReviewId(rev.id);
                                  setRejectReasonInput('');
                                }}
                                disabled={isModding}
                                className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-800 dark:bg-rose-950/30 dark:text-rose-300 border border-rose-200 dark:border-rose-900/40 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                                title="رفض هذا التقييم"
                              >
                                <X className="w-3.5 h-3.5" />
                                <span>رفض التقييم</span>
                              </button>
                            )}
                          </div>

                          <div>
                            {!isReplying && (
                              <button
                                type="button"
                                onClick={() => {
                                  setReplyingReviewId(rev.id);
                                  setReplyInputText(rev.reply?.message || '');
                                }}
                                className="px-3.5 py-1.5 bg-black/5 dark:bg-white/10 hover:bg-primary/10 hover:text-primary dark:text-primary-hover text-espresso dark:text-cream rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                              >
                                <MessageSquare className="w-3.5 h-3.5" />
                                <span>{rev.reply ? 'تعديل الرد' : 'رد على التقييم'}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </main>
      </div>
      )}

      {/* Stock Adjustment Modal */}
      {isStockModalOpen && stockTargetProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white/95 dark:bg-espresso-900/95 rounded-[2rem] border border-black/10 dark:border-white/10 max-w-md w-full p-6 space-y-4 shadow-2xl backdrop-blur-2xl">
            <div className="flex items-center justify-between border-b border-black/10 dark:border-white/10 pb-3">
              <h3 className="font-bold text-lg text-espresso dark:text-cream font-cairo">تعديل رصيد المخزون</h3>
              <button
                type="button"
                onClick={() => setIsStockModalOpen(false)}
                className="p-1 rounded-lg text-black/40 dark:text-white/40 hover:text-black dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleStockUpdateSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-espresso dark:text-cream mb-1">
                  الكمية الجديدة (عدد القطع) *
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setNewStockValue((prev) => Math.max(0, prev - 1))}
                    className="w-10 h-10 rounded-xl bg-black/5 dark:bg-cream/5 text-lg font-bold border border-black/10 dark:border-white/10 cursor-pointer"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    lang="ar-EG"
                    required
                    min={0}
                    value={newStockValue}
                    onChange={(e) => setNewStockValue(Number(e.target.value))}
                    className="flex-1 p-2.5 bg-white/60 dark:bg-cream/5 border border-black/10 dark:border-white/10 text-center text-lg font-black outline-none focus:border-primary"
                  />
                  <button
                    type="button"
                    onClick={() => setNewStockValue((prev) => prev + 1)}
                    className="w-10 h-10 rounded-xl bg-black/5 dark:bg-cream/5 text-lg font-bold border border-black/10 dark:border-white/10 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-black/10 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setIsStockModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isUpdatingStock}
                  className="px-5 py-2.5 bg-[#6B3A1F] text-[#FFF9EE] hover:bg-[#3B1E0E] dark:hover:bg-[#C99444] text-xs font-bold rounded-xl cursor-pointer"
                >
                  {isUpdatingStock ? 'جاري التحديث...' : 'حفظ الرصيد الجديد'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Product Add / Edit Modal */}
      {isProductModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="seller-product-modal-title"
          className="fixed inset-0 z-[120] flex items-start justify-center overflow-y-auto overscroll-contain bg-black/60 p-3 backdrop-blur-sm animate-in fade-in sm:items-center sm:p-4"
        >
          <div className="w-full max-w-2xl max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-2xl border border-black/10 bg-white/95 p-4 shadow-2xl backdrop-blur-2xl dark:border-white/10 dark:bg-espresso-900/95 sm:max-h-[90vh] sm:rounded-[2rem] sm:p-8">
            <div className="flex items-center justify-between border-b border-black/10 dark:border-white/10 pb-3">
              <h2 id="seller-product-modal-title" className="font-black text-lg text-espresso dark:text-cream font-main sm:text-xl">
                {editingProduct ? 'عدّل بيانات المنتج' : 'أضف قطعة جديدة'}
              </h2>
              <button
                type="button"
                onClick={() => setIsProductModalOpen(false)}
                aria-label="اقفل نموذج المنتج"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-black/60 transition-colors hover:bg-black/5 hover:text-black dark:text-white/70 dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="mt-4 space-y-4" dir="rtl">
              <div>
                <label className="mb-1.5 block text-sm font-bold text-espresso dark:text-cream">اسم القطعة (بالعربية) *</label>
                <input
                  type="text"
                  required
                  value={toArabicDigits(title)}
                  onChange={(e) => setTitle(toWesternDigits(e.target.value))}
                  className="min-h-11 w-full rounded-xl border border-black/15 bg-white/80 px-3 py-2.5 text-right text-sm text-espresso outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/25 dark:border-white/20 dark:bg-[#2B2119] dark:text-[#FFF9EE]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* التصنيف التراثي */}
                <div>
                  <label className="mb-1.5 block text-sm font-bold text-espresso dark:text-cream">
                    التصنيف التراثي *
                  </label>
                  <select
                    required
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="min-h-11 w-full cursor-pointer rounded-xl border border-black/15 bg-white px-3 py-2.5 text-right text-sm text-espresso outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/25 dark:border-white/20 dark:bg-[#2B2119] dark:text-[#FFF9EE]"
                  >
                    {categories.map((c) => (
                      <option
                        key={c.id}
                        value={c.id}
                        className="bg-white text-espresso dark:bg-[#2B2119] dark:text-[#FFF9EE]"
                      >
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setIsAddingCategory((isOpen) => !isOpen)}
                    className="mt-2 text-sm font-bold text-primary hover:underline dark:text-amber-300"
                  >
                    {isAddingCategory ? 'إلغاء إضافة تصنيف' : '+ مش لاقي التصنيف؟ أضف تصنيف جديد'}
                  </button>
                  {isAddingCategory && (
                    <div className="mt-2 flex gap-2">
                      <input
                        type="text"
                        value={newCategoryName}
                        onChange={(e) => setNewCategoryName(e.target.value)}
                        placeholder="اسم التصنيف الجديد"
                        aria-label="اسم التصنيف الجديد"
                        maxLength={60}
                        className="min-h-11 min-w-0 flex-1 rounded-xl border border-black/15 bg-white/80 px-3 py-2.5 text-right text-sm text-espresso outline-none focus:border-primary focus:ring-2 focus:ring-primary/25 dark:border-white/20 dark:bg-[#2B2119] dark:text-[#FFF9EE]"
                      />
                      <button
                        type="button"
                        onClick={handleCreateCategory}
                        disabled={isCreatingCategory}
                        className="min-h-11 shrink-0 rounded-xl bg-primary px-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isCreatingCategory ? 'بيتحفظ...' : 'إضافة'}
                      </button>
                    </div>
                  )}
                </div>

                {/* محافظة المنشأ الأصيلة (10 محافظات صعيدية) */}
                <div>
                  <label className="mb-1.5 block text-sm font-bold text-espresso dark:text-cream">
                    محافظة المنشأ *
                  </label>
                  <select
                    required
                    value={governorate}
                    onChange={(e) => setGovernorate(e.target.value as Governorate)}
                    className="min-h-11 w-full cursor-pointer rounded-xl border border-black/15 bg-white px-3 py-2.5 text-right text-sm text-espresso outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/25 dark:border-white/20 dark:bg-[#2B2119] dark:text-[#FFF9EE]"
                  >
                    <option value="أسوان" className="bg-white text-espresso dark:bg-[#2B2119] dark:text-[#FFF9EE]">أسوان</option>
                    <option value="الأقصر" className="bg-white text-espresso dark:bg-[#2B2119] dark:text-[#FFF9EE]">الأقصر</option>
                    <option value="قنا" className="bg-white text-espresso dark:bg-[#2B2119] dark:text-[#FFF9EE]">قنا</option>
                    <option value="سوهاج" className="bg-white text-espresso dark:bg-[#2B2119] dark:text-[#FFF9EE]">سوهاج</option>
                    <option value="أسيوط" className="bg-white text-espresso dark:bg-[#2B2119] dark:text-[#FFF9EE]">أسيوط</option>
                    <option value="المنيا" className="bg-white text-espresso dark:bg-[#2B2119] dark:text-[#FFF9EE]">المنيا</option>
                    <option value="بني سويف" className="bg-white text-espresso dark:bg-[#2B2119] dark:text-[#FFF9EE]">بني سويف</option>
                    <option value="الفيوم" className="bg-white text-espresso dark:bg-[#2B2119] dark:text-[#FFF9EE]">الفيوم</option>
                    <option value="الوادي الجديد" className="bg-white text-espresso dark:bg-[#2B2119] dark:text-[#FFF9EE]">الوادي الجديد</option>
                    <option value="البحر الاحمر" className="bg-white text-espresso dark:bg-[#2B2119] dark:text-[#FFF9EE]">البحر الأحمر</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="mb-1.5 block text-sm font-bold text-espresso dark:text-cream">السعر (ج.م) *</label>
                  <input
                    type="number"
                    lang="ar-EG"
                    required
                    min={1}
                    value={price}
                    onChange={(e) => setPrice(e.target.value === '' ? '' : Number(e.target.value))}
                    className="min-h-11 w-full rounded-xl border border-black/15 bg-white/80 px-3 py-2.5 text-right text-base font-bold text-espresso outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/25 dark:border-white/20 dark:bg-[#2B2119] dark:text-[#FFF9EE]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-bold text-espresso dark:text-cream">السعر قبل الخصم <span className="font-normal text-black/50 dark:text-white/60">(اختياري)</span></label>
                  <input
                    type="number"
                    lang="ar-EG"
                    min={Number(price) + 1}
                    value={originalPrice}
                    onChange={(e) => setOriginalPrice(e.target.value === '' ? '' : Number(e.target.value))}
                    className="min-h-11 w-full rounded-xl border border-black/15 bg-white/80 px-3 py-2.5 text-right text-base font-bold text-espresso outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/25 dark:border-white/20 dark:bg-[#2B2119] dark:text-[#FFF9EE]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-bold text-espresso dark:text-cream">الكمية المتاحة *</label>
                  <input
                    type="number"
                    lang="ar-EG"
                    required
                    min={0}
                    value={stockCount}
                    onChange={(e) => setStockCount(e.target.value === '' ? '' : Number(e.target.value))}
                    className="min-h-11 w-full rounded-xl border border-black/15 bg-white/80 px-3 py-2.5 text-right text-base font-bold text-espresso outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/25 dark:border-white/20 dark:bg-[#2B2119] dark:text-[#FFF9EE]"
                  />
                </div>
              </div>

              {/* Wholesale Tiers Management */}
              <div className="rounded-2xl border border-primary/25 bg-gradient-to-br from-primary/[0.04] to-primary/[0.01] p-4 space-y-3 dark:border-primary/20 dark:bg-black/15">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary dark:text-primary-hover">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-espresso dark:text-cream">
                        شرائح أسعار الجملة للورشة (Wholesale Tiers)
                      </h4>
                      <p className="text-xs text-black/60 dark:text-white/60">
                        خصومات تلقائية للكميات لتشجيع طلبات الفنادق، البازارات، والشركات.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const next = !wholesaleEnabled;
                      setWholesaleEnabled(next);
                      if (next && wholesaleTiers.length === 0) {
                        const p = Number(price) || 100;
                        setWholesaleTiers([
                          { minQty: 5, price: Math.round(p * 0.85), label: 'كميات صغيرة وبازارات' },
                          { minQty: 15, price: Math.round(p * 0.75), label: 'تجهيز فنادق ومطاعم' },
                          { minQty: 50, price: Math.round(p * 0.65), label: 'توريدات كبرى وتصدير' }
                        ]);
                      }
                    }}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      wholesaleEnabled ? 'bg-primary' : 'bg-black/20 dark:bg-white/20'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                        wholesaleEnabled ? '-translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {wholesaleEnabled && (
                  <div className="space-y-3 pt-2 animate-in fade-in">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/10 dark:border-white/10 pt-3">
                      <span className="text-xs font-bold text-espresso/70 dark:text-cream/70">
                        الشرائح المحددة ({formatArabicNumber(wholesaleTiers.length)}):
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const p = Number(price) || 100;
                          setWholesaleTiers([
                            { minQty: 5, price: Math.round(p * 0.85), label: 'كميات صغيرة وبازارات' },
                            { minQty: 15, price: Math.round(p * 0.75), label: 'تجهيز فنادق ومطاعم' },
                            { minQty: 50, price: Math.round(p * 0.65), label: 'توريدات كبرى وتصدير' }
                          ]);
                        }}
                        className="text-xs font-black text-primary dark:text-primary-hover hover:underline cursor-pointer"
                      >
                        ⚡ تطبيق الشرائح النموذجية (15%، 25%، 35%)
                      </button>
                    </div>

                    <div className="space-y-2">
                      {wholesaleTiers.map((tier, idx) => {
                        const currentP = Number(price) || 0;
                        const tierP = Number(tier.price) || 0;
                        const discount = currentP > 0 && tierP > 0 && tierP < currentP
                          ? Math.round(((currentP - tierP) / currentP) * 100)
                          : 0;

                        return (
                          <div
                            key={idx}
                            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 rounded-xl border border-black/10 bg-white/70 p-2.5 dark:border-white/10 dark:bg-black/20"
                          >
                            <div className="flex items-center gap-1.5 flex-1">
                              <span className="text-xs font-bold text-espresso/60 dark:text-cream/60 shrink-0">
                                الحد الأدنى للكمية:
                              </span>
                              <input
                                type="number"
                                min={2}
                                value={tier.minQty || ''}
                                onChange={(e) => {
                                  const val = e.target.value === '' ? 0 : Number(e.target.value);
                                  const updated = [...wholesaleTiers];
                                  updated[idx] = { ...updated[idx], minQty: val };
                                  setWholesaleTiers(updated);
                                }}
                                placeholder="5"
                                className="w-20 rounded-lg border border-black/15 bg-white px-2 py-1.5 text-center text-xs font-bold text-espresso outline-none dark:border-white/20 dark:bg-[#2B2119] dark:text-[#FFF9EE]"
                              />
                              <span className="text-xs font-bold text-espresso/60 dark:text-cream/60">قطع</span>
                            </div>

                            <div className="flex items-center gap-1.5 flex-1">
                              <span className="text-xs font-bold text-espresso/60 dark:text-cream/60 shrink-0">
                                سعر القطعة:
                              </span>
                              <input
                                type="number"
                                min={1}
                                value={tier.price || ''}
                                onChange={(e) => {
                                  const val = e.target.value === '' ? 0 : Number(e.target.value);
                                  const updated = [...wholesaleTiers];
                                  updated[idx] = { ...updated[idx], price: val };
                                  setWholesaleTiers(updated);
                                }}
                                placeholder="ج.م"
                                className="w-24 rounded-lg border border-black/15 bg-white px-2 py-1.5 text-center text-xs font-bold text-espresso outline-none dark:border-white/20 dark:bg-[#2B2119] dark:text-[#FFF9EE]"
                              />
                              <span className="text-xs font-bold text-espresso/60 dark:text-cream/60">ج.م</span>

                              {discount > 0 && (
                                <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-black text-emerald-700 dark:text-emerald-400 shrink-0">
                                  خصم {discount}%
                                </span>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                setWholesaleTiers(wholesaleTiers.filter((_, i) => i !== idx));
                              }}
                              className="self-end sm:self-center p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition cursor-pointer"
                              title="حذف هذه الشريحة"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const last = wholesaleTiers[wholesaleTiers.length - 1];
                        const nextMin = last ? Number(last.minQty) + 10 : 5;
                        const baseP = Number(price) || 100;
                        const nextPrice = last ? Math.round(Number(last.price) * 0.9) : Math.round(baseP * 0.85);
                        setWholesaleTiers([
                          ...wholesaleTiers,
                          { minQty: nextMin, price: nextPrice, label: 'شريحة جملة إضافية' }
                        ]);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-primary/30 bg-primary/5 px-3 py-1.5 text-xs font-bold text-primary dark:text-primary-hover hover:bg-primary/10 transition cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>إضافة شريحة كميات جديدة</span>
                    </button>
                  </div>
                )}
              </div>

              <details className="rounded-2xl border border-primary/20 bg-primary/[0.04] p-3.5 dark:bg-primary/[0.06] sm:p-4">
                <summary className="cursor-pointer rounded-xl text-sm font-black text-espresso marker:text-primary dark:text-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:text-cream">
                  تفاصيل تساعد الزبون <span className="font-normal text-black/50 dark:text-white/60">(اختياري - مش لازم تملاها كلها)</span>
                  <span className="mt-1 block text-xs font-normal leading-relaxed text-black/60 dark:text-white/65">افتح لو حابب تضيف حكاية القطعة أو تفاصيلها.</span>
                </summary>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-espresso dark:text-cream">الخامة <span className="font-normal text-black/50 dark:text-white/60">(اختياري)</span></label>
                    <input
                      type="text"
                      value={toArabicDigits(material)}
                      onChange={(e) => setMaterial(toWesternDigits(e.target.value))}
                      placeholder="مثال: طمي نيلي، صوف طبيعي"
                      className="min-h-11 w-full rounded-xl border border-black/15 bg-white/80 px-3 py-2.5 text-right text-sm text-espresso outline-none transition-colors placeholder:text-black/40 focus:border-primary focus:ring-2 focus:ring-primary/25 dark:border-white/20 dark:bg-[#2B2119] dark:text-[#FFF9EE] dark:placeholder:text-white/45"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-espresso dark:text-cream">طريقة الصنعة <span className="font-normal text-black/50 dark:text-white/60">(اختياري)</span></label>
                    <input
                      type="text"
                      value={toArabicDigits(craftsmanship)}
                      onChange={(e) => setCraftsmanship(toWesternDigits(e.target.value))}
                      placeholder="مثال: تشكيل يدوي على الدولاب"
                      className="min-h-11 w-full rounded-xl border border-black/15 bg-white/80 px-3 py-2.5 text-right text-sm text-espresso outline-none transition-colors placeholder:text-black/40 focus:border-primary focus:ring-2 focus:ring-primary/25 dark:border-white/20 dark:bg-[#2B2119] dark:text-[#FFF9EE] dark:placeholder:text-white/45"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-xs font-bold text-espresso dark:text-cream">وصف القطعة وحكايتها <span className="font-normal text-black/50 dark:text-white/60">(اختياري)</span></label>
                    <textarea
                      rows={3}
                      value={toArabicDigits(description)}
                      onChange={(e) => setDescription(toWesternDigits(e.target.value))}
                      placeholder="احكي عن استخدام القطعة أو حكايتها أو أي تفصيلة تميزها..."
                      className="w-full resize-y rounded-xl border border-black/15 bg-white/80 px-3 py-2.5 text-right text-sm text-espresso outline-none transition-colors placeholder:text-black/40 focus:border-primary focus:ring-2 focus:ring-primary/25 dark:border-white/20 dark:bg-[#2B2119] dark:text-[#FFF9EE] dark:placeholder:text-white/45"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-espresso dark:text-cream">الأبعاد والمقاس <span className="font-normal text-black/50 dark:text-white/60">(اختياري)</span></label>
                    <input
                      type="text"
                      value={toArabicDigits(dimensions)}
                      onChange={(e) => setDimensions(toWesternDigits(e.target.value))}
                      placeholder="مثال: ٣٠ × ٢٠ سم"
                      className="min-h-11 w-full rounded-xl border border-black/15 bg-white/80 px-3 py-2.5 text-right text-sm text-espresso outline-none transition-colors placeholder:text-black/40 focus:border-primary focus:ring-2 focus:ring-primary/25 dark:border-white/20 dark:bg-[#2B2119] dark:text-[#FFF9EE] dark:placeholder:text-white/45"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-espresso dark:text-cream">الوزن التقريبي <span className="font-normal text-black/50 dark:text-white/60">(اختياري)</span></label>
                    <input
                      type="text"
                      value={toArabicDigits(weight)}
                      onChange={(e) => setWeight(toWesternDigits(e.target.value))}
                      placeholder="مثال: ١٫٢ كجم"
                      className="min-h-11 w-full rounded-xl border border-black/15 bg-white/80 px-3 py-2.5 text-right text-sm text-espresso outline-none transition-colors placeholder:text-black/40 focus:border-primary focus:ring-2 focus:ring-primary/25 dark:border-white/20 dark:bg-[#2B2119] dark:text-[#FFF9EE] dark:placeholder:text-white/45"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-espresso dark:text-cream">وقت التجهيز لو هتتصنع بعد الطلب <span className="font-normal text-black/50 dark:text-white/60">(اختياري)</span></label>
                    <input
                      type="text"
                      value={toArabicDigits(estimatedMakingTime)}
                      onChange={(e) => setEstimatedMakingTime(toWesternDigits(e.target.value))}
                      placeholder="مثال: ٣ أيام"
                      className="min-h-11 w-full rounded-xl border border-black/15 bg-white/80 px-3 py-2.5 text-right text-sm text-espresso outline-none transition-colors placeholder:text-black/40 focus:border-primary focus:ring-2 focus:ring-primary/25 dark:border-white/20 dark:bg-[#2B2119] dark:text-[#FFF9EE] dark:placeholder:text-white/45"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-espresso dark:text-cream">طريقة العناية بالقطعة <span className="font-normal text-black/50 dark:text-white/60">(اختياري)</span></label>
                    <input
                      type="text"
                      value={toArabicDigits(careInstructions)}
                      onChange={(e) => setCareInstructions(toWesternDigits(e.target.value))}
                      placeholder="مثال: تتغسل يدويًا من غير منظفات قوية"
                      className="min-h-11 w-full rounded-xl border border-black/15 bg-white/80 px-3 py-2.5 text-right text-sm text-espresso outline-none transition-colors placeholder:text-black/40 focus:border-primary focus:ring-2 focus:ring-primary/25 dark:border-white/20 dark:bg-[#2B2119] dark:text-[#FFF9EE] dark:placeholder:text-white/45"
                    />
                  </div>
                </div>
              </details>

              {/* Product Images Dropzone */}
              <div className="space-y-3 pt-2">
                <div className="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <label className="block text-sm font-bold text-espresso dark:text-cream">
                    صور المنتج التراثي * <span className="font-bold text-rose-600 dark:text-rose-300">(إلزامية - صورة واحدة على الأقل)</span>
                  </label>
                  <span className={`text-sm font-black ${existingImages.length + selectedImages.length === 0
                    ? 'text-rose-600 dark:text-rose-300'
                    : 'text-primary dark:text-primary-hover dark:text-primary dark:text-primary-hover'
                    }`}>
                    ({formatArabicNumber(existingImages.length + selectedImages.length)} من ٥ صور كحد أقصى)
                  </span>
                </div>

                {uploadError && (
                  <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 rounded-xl text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2 animate-in fade-in">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-300" />
                    <span>{uploadError}</span>
                  </div>
                )}

                {/* Dropzone Container */}
                {existingImages.length + selectedImages.length < 5 && (
                  <div
                    onDrop={handleDropzoneDrop}
                    onDragOver={handleDropzoneDragOver}
                    onDragLeave={handleDropzoneDragLeave}
                    className={`relative border-2 border-dashed rounded-2xl p-4 text-center transition-all sm:p-6 ${isDragOverDropzone
                      ? 'border-primary bg-primary/10 scale-[1.01]'
                      : existingImages.length + selectedImages.length === 0
                        ? 'border-black/20 dark:border-white/20 hover:border-primary bg-black/[0.02] dark:bg-cream/[0.02]'
                        : 'border-black/10 dark:border-white/10 hover:border-primary bg-black/[0.01] dark:bg-cream/[0.01]'
                      }`}
                  >
                    <input
                      id="product-images-input"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      disabled={isProcessingImages}
                      onChange={handleImageFileSelect}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                    />
                    <div className="flex flex-col items-center justify-center gap-2 pointer-events-none">
                      <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary dark:text-primary-hover flex items-center justify-center">
                        <Upload className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="text-xs sm:text-sm font-bold text-espresso dark:text-cream">
                          اسحب الصور هنا، أو <span className="text-primary dark:text-primary-hover underline font-black">اختارها من جهازك</span>
                        </p>
                        <p className="text-[11px] text-black/60 dark:text-white/70 mt-1">
                          {isProcessingImages
                            ? 'جار تجهيز الصور لتسريع الرفع، استنى لحظات...'
                            : 'صيغ مدعومة: JPG، PNG، WebP (حتى ٥ ميجابايت لكل صورة، ٥ صور كحد أقصى)'}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Thumbnails Preview Grid */}
                {(existingImages.length > 0 || selectedImages.length > 0) && (
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-3 pt-2">
                    {/* Existing Images */}
                    {existingImages.map((url, idx) => (
                      <div
                        key={`existing-${idx}`}
                        className="group relative aspect-square rounded-2xl overflow-hidden border border-black/15 dark:border-white/15 bg-black/5 shadow-xs"
                      >
                        <img
                          src={url}
                          alt={`صورة المنتج ${formatArabicNumber(idx + 1)}`}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveExistingImage(idx)}
                            className="p-1.5 rounded-full bg-rose-600 text-white hover:bg-rose-700 shadow-md cursor-pointer transition-transform hover:scale-110"
                            title="حذف الصورة"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <span className="absolute bottom-1 right-1 text-xs font-black bg-black/70 text-white px-1.5 py-0.5 rounded-md backdrop-blur-xs">
                          حالية {formatArabicNumber(idx + 1)}
                        </span>
                      </div>
                    ))}

                    {/* Newly Selected Images */}
                    {selectedImages.map((img, idx) => (
                      <div
                        key={`selected-${idx}`}
                        className="group relative aspect-square rounded-2xl overflow-hidden border-2 border-primary bg-black/5 shadow-xs"
                      >
                        <img
                          src={img.dataUri}
                          alt={toArabicDigits(img.name)}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveSelectedImage(idx)}
                            className="p-1.5 rounded-full bg-rose-600 text-white hover:bg-rose-700 shadow-md cursor-pointer transition-transform hover:scale-110"
                            title="حذف الصورة"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <span className="absolute bottom-1 right-1 text-xs font-black bg-primary text-white px-1.5 py-0.5 rounded-md">
                          جديدة {formatArabicNumber(idx + 1)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-col-reverse items-stretch justify-end gap-2 border-t border-black/10 pt-3 dark:border-white/10 sm:flex-row sm:items-center sm:gap-3">
                <button
                  type="button"
                  onClick={() => setIsProductModalOpen(false)}
                  className="min-h-11 rounded-xl px-5 py-3 text-sm font-bold text-espresso transition-colors hover:bg-black/5 dark:text-cream dark:hover:bg-white/10 cursor-pointer sm:text-xs"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || isUploadingImages || isProcessingImages}
                  className="min-h-11 rounded-xl bg-[#6B3A1F] px-7 py-3 text-sm font-bold text-[#FFF9EE] shadow-md transition-colors hover:bg-[#3B1E0E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-hover disabled:cursor-not-allowed disabled:opacity-60 dark:hover:bg-[#C99444] cursor-pointer sm:rounded-2xl sm:text-xs"
                >
                  {isSubmitting ? 'جاري الحفظ...' : editingProduct ? 'حفظ التعديلات' : 'إرسال للمراجعة'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Payout Modal */}
      {isPayoutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white/95 dark:bg-espresso-900/95 rounded-[2rem] border border-black/10 dark:border-white/10 max-w-md w-full p-6 space-y-4 shadow-2xl backdrop-blur-2xl">
            <h2 className="font-black text-xl text-espresso dark:text-cream font-main">اطلب سحب أرباحك</h2>
            <form onSubmit={handlePayoutSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-espresso dark:text-cream mb-1">المبلغ المطلوب (ج.م)</label>
                <input
                  type="number"
                  lang="ar-EG"
                  required
                  min={100}
                  value={payoutAmount}
                  onChange={(e) => setPayoutAmount(Number(e.target.value))}
                  className="w-full p-2.5 bg-white/60 dark:bg-cream/5 border border-black/10 dark:border-white/10 rounded-xl text-base font-bold outline-none focus:border-primary"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsPayoutModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-[#6B3A1F] text-[#FFF9EE] hover:bg-[#3B1E0E] dark:hover:bg-[#C99444] text-xs font-bold rounded-xl shadow-md cursor-pointer"
                >
                  تأكيد التحويل
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reel Upload Modal */}
      <ReelUploadModal
        isOpen={isReelUploadOpen}
        onClose={() => setIsReelUploadOpen(false)}
        onSuccess={handleReelUploaded}
        sellerId={currentUser?.sellerId || currentUser?.id}
        sellerName={brandName || currentUser?.name || 'ورشة الصعيد'}
        artisanName={currentUser?.name || 'أسطى الحرفة'}
        artisanAvatar={sellerAvatar || currentUser?.avatar}
        defaultGovernorate={sellerGovernorate || 'قنا'}
        sellerProducts={sellerProducts}
        currentUser={currentUser}
      />

      {/* Reel Edit Modal */}
      <ReelEditModal
        isOpen={isSellerReelEditOpen}
        onClose={() => {
          setIsSellerReelEditOpen(false);
          setSellerEditingReel(null);
        }}
        reel={sellerEditingReel}
        onSuccess={handleSellerReelUpdated}
        currentUser={currentUser}
        sellerProducts={sellerProducts}
      />

      {/* Reel Preview Modal */}
      {selectedReelPreviewId && (
        <CraftReelsModal
          reels={sellerReels}
          initialReelId={selectedReelPreviewId}
          isOpen={isReelPreviewOpen}
          onClose={() => {
            setIsReelPreviewOpen(false);
            setSelectedReelPreviewId(null);
          }}
        />
      )}

      {/* Delete Account Modal for Seller */}
      <DeleteAccountModal
        isOpen={isDeleteAccountModalOpen}
        onClose={() => setIsDeleteAccountModalOpen(false)}
        isSellerMode={true}
      />

      {/* Review Rejection Modal */}
      {rejectModalReviewId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white/95 dark:bg-espresso-900/95 rounded-[2rem] border border-black/10 dark:border-white/10 max-w-md w-full p-6 space-y-4 shadow-2xl backdrop-blur-2xl">
            <div className="flex items-center justify-between border-b border-black/10 dark:border-white/10 pb-3">
              <h3 className="font-bold text-lg text-espresso dark:text-cream font-cairo">رفض التقييم</h3>
              <button
                type="button"
                onClick={() => {
                  setRejectModalReviewId(null);
                  setRejectReasonInput('');
                }}
                className="p-1 rounded-lg text-black/40 dark:text-white/40 hover:text-black dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-black/60 dark:text-white/60">
              يمكنك كتابة سبب الرفض لتوضيحه للمشتري وإدارة المنصة:
            </p>
            <textarea
              value={rejectReasonInput}
              onChange={(e) => setRejectReasonInput(e.target.value)}
              placeholder="اكتب سبب الرفض هنا... (مثال: معلومات غير دقيقة، تم حل المشكلة مع العميل)"
              className="w-full p-3 rounded-xl border border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 text-xs outline-none focus:border-primary resize-none h-24 text-foreground"
            />
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setRejectModalReviewId(null);
                  setRejectReasonInput('');
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-black/5 dark:bg-white/10 text-black/70 dark:text-white/70 hover:bg-black/10 transition-colors cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => handleSellerModerateReview(rejectModalReviewId, 'rejected', rejectReasonInput.trim())}
                disabled={moderatingReviewId === rejectModalReviewId}
                className="px-5 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-md transition-colors cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
              >
                {moderatingReviewId === rejectModalReviewId ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <X className="w-3.5 h-3.5" />}
                <span>تأكيد الرفض</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {layoutMode === 'compact-rail' && (
        <nav
          aria-label="تنقل سريع عائم للورشة"
          className="fixed bottom-[calc(6.25rem+env(safe-area-inset-bottom))] left-1/2 z-40 flex max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center gap-1 overflow-x-auto rounded-full border border-[#B47A35]/50 bg-[#211C17]/95 px-2 py-1.5 text-white shadow-2xl backdrop-blur-xl lg:hidden"
        >
          {mobileQuickTabs.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                aria-label={mobileQuickTabLabels[item.id]}
                aria-current={isActive ? 'page' : undefined}
                title={mobileQuickTabLabels[item.id]}
                className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D7A75C] ${
                  isActive ? 'bg-[#B47A35] text-white shadow-sm' : 'text-white/75 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" />
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-amber-400 ring-2 ring-[#211C17]" />
                )}
              </button>
            );
          })}
          <span aria-hidden="true" className="mx-0.5 h-5 w-px shrink-0 bg-white/20" />
          <button
            type="button"
            onClick={() => setIsMobileNavOpen(true)}
            aria-label="كل أقسام ورشتك"
            aria-expanded={isMobileNavOpen}
            aria-controls="seller-mobile-navigation"
            title="كل الأقسام"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D7A75C]"
          >
            <Menu className="h-4 w-4" />
          </button>
        </nav>
      )}

      {/* Mobile Navigation Drawer */}
      {isMobileNavOpen && (
        <div className="fixed inset-0 z-[110] flex lg:hidden bg-black/60 backdrop-blur-sm animate-in fade-in">
          <button
            type="button"
            aria-label="اقفل قائمة الأقسام"
            onClick={() => setIsMobileNavOpen(false)}
            className="fixed inset-0 cursor-default"
          />
          <div
            id="seller-mobile-navigation"
            role="dialog"
            aria-modal="true"
            aria-label="اختار هتشتغل على إيه"
            className="relative mr-auto flex h-full w-[min(88vw,22rem)] flex-col gap-4 overflow-y-auto border-l border-black/10 bg-white/95 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl backdrop-blur-2xl dark:border-white/10 dark:bg-espresso-900/95 z-10"
          >
            <div className="flex items-center justify-between pb-3 border-b border-black/10 dark:border-white/10">
              <div className="flex items-center gap-2 font-bold text-sm text-espresso dark:text-cream">
                <Store className="w-4 h-4 text-primary dark:text-primary-hover" />
                <span>اختار هتشتغل على إيه</span>
              </div>
              <button
                type="button"
                onClick={() => setIsMobileNavOpen(false)}
                aria-label="اقفل قائمة الأقسام"
                className="flex h-11 w-11 items-center justify-center rounded-xl text-black/50 transition-colors hover:bg-black/5 hover:text-black dark:text-white/60 dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <label className="relative block">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-primary dark:text-primary-hover dark:text-primary dark:text-primary-hover" />
              <input
                type="search"
                value={toArabicDigits(navSearchQuery)}
                onChange={(e) => setNavSearchQuery(toWesternDigits(e.target.value))}
                placeholder="دوّر على القسم اللي محتاجه..."
                aria-label="دوّر على قسم"
                className="min-h-11 w-full rounded-xl border border-black/10 bg-black/[0.03] py-2 pl-3 pr-10 text-sm text-espresso outline-none placeholder:text-black/40 focus:border-primary dark:border-white/10 dark:bg-white/[0.05] dark:text-cream dark:placeholder:text-white/40"
              />
            </label>

            <div className="flex-1 space-y-5">
              {filteredSections.length === 0 ? (
                <p className="rounded-xl bg-black/[0.03] p-4 text-center text-sm text-black/60 dark:bg-white/[0.05] dark:text-white/60">
                  ملقيناش القسم ده. جرّب كلمة تانية.
                </p>
              ) : filteredSections.map((section) => (
                <section key={section.id} aria-label={section.title} className="space-y-1.5">
                  <div className="px-2 text-[11px] font-black text-[#9A8D7E] dark:text-white/50">
                    {section.title}
                  </div>
                  {section.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectTab(item.id)}
                        aria-current={isActive ? 'page' : undefined}
                        className={`flex min-h-12 w-full items-center justify-between rounded-xl p-3 text-right text-sm font-bold transition-all cursor-pointer ${
                          isActive
                            ? 'bg-primary text-white shadow-xs'
                            : 'text-espresso hover:bg-primary/10 hover:text-primary dark:text-primary-hover dark:text-cream dark:hover:text-primary dark:text-primary-hover'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-white' : 'text-primary dark:text-primary-hover dark:text-primary dark:text-primary-hover'}`} />
                          <span className="min-w-0">
                            <span className="block truncate">{item.label}</span>
                            {item.sublabel && (
                              <span className={`mt-0.5 block truncate text-[10px] font-normal ${isActive ? 'text-white/75' : 'text-black/50 dark:text-white/50'}`}>
                                {item.sublabel}
                              </span>
                            )}
                          </span>
                        </div>
                        {item.badge !== undefined && (
                          <span className={`mr-2 shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            isActive ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-900 dark:bg-amber-950/50 dark:text-amber-300'
                          }`}>
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </section>
              ))}
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
};