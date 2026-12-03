import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Box,
  CheckCircle2,
  CreditCard,
  Eye,
  Heart,
  LifeBuoy,
  MapPin,
  MessageSquareHeart,
  Minus,
  Package,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Star,
  Tag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import {
  AuthSessionUser,
  CustomerPortalResponse,
  StoreProduct,
  ThemeTokens,
  UtmParams,
} from '../types/crm';
import { formatIdr, getEffectivePrice } from '../data/seedData';
import { apiClient } from '../utils/apiClient';
import Furniture3DStudio from './Furniture3DStudio';
import { GlinCard } from './GlinUiPrimitives';

export type CustomerSectionKey =
  | 'catalog'
  | 'studio3d'
  | 'cart'
  | 'orders'
  | 'promos'
  | 'surveys'
  | 'complaints';

export interface CartItem {
  productId: number;
  qty: number;
}

type SortOption = 'unggulan' | 'terlaris' | 'harga_asc' | 'harga_desc';

interface CustomerPortalModuleProps {
  t: ThemeTokens;
  darkTheme: boolean;
  activeSection: CustomerSectionKey;
  selected3dProductId: number;
  onSelect3dProductId: (productId: number) => void;
  onOpen3D: (productId: number) => void;
  capturedUtm: UtmParams | null;
  currentUser?: AuthSessionUser | null;
  cartItems: CartItem[];
  onAddToCart: (product: StoreProduct, qty?: number) => void;
  onUpdateCartQty: (productId: number, qty: number) => void;
  onRemoveCartItem: (productId: number) => void;
  onClearCart: () => void;
  onNavigateSection: (sec: CustomerSectionKey) => void;
  onShowToast: (msg: string) => void;
}

const PAYMENT_METHODS = [
  'Transfer Bank BCA / Mandiri',
  'QRIS Instan',
  'Kartu Kredit / Debit',
  'Bayar di Showroom / COD',
] as const;

export default function CustomerPortalModule({
  t,
  darkTheme,
  activeSection,
  selected3dProductId,
  onSelect3dProductId,
  onOpen3D,
  capturedUtm,
  currentUser,
  cartItems,
  onAddToCart,
  onUpdateCartQty,
  onRemoveCartItem,
  onClearCart,
  onNavigateSection,
  onShowToast,
}: CustomerPortalModuleProps) {
  const [portal, setPortal] = useState<CustomerPortalResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Catalog filters, sorting & modal
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [sortBy, setSortBy] = useState<SortOption>('unggulan');
  const [wishlistIds, setWishlistIds] = useState<number[]>([]);
  const [viewedProduct, setViewedProduct] = useState<StoreProduct | null>(null);
  const [detailQty, setDetailQty] = useState(1);
  const [copiedPromoCode, setCopiedPromoCode] = useState<string | null>(null);

  // Cart & Checkout state
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromoCode, setAppliedPromoCode] = useState('');
  const [checkoutName, setCheckoutName] = useState(currentUser?.fullName || '');
  const [checkoutEmail, setCheckoutEmail] = useState(currentUser?.email || '');
  const [checkoutPhone, setCheckoutPhone] = useState(currentUser?.phone || '');
  const [checkoutAddress, setCheckoutAddress] = useState('');
  const [checkoutCity, setCheckoutCity] = useState('Jakarta Selatan');
  const [checkoutMethod, setCheckoutMethod] = useState<string>(PAYMENT_METHODS[0]);
  const [checkoutNotes, setCheckoutNotes] = useState('');
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [payingOrderNum, setPayingOrderNum] = useState<string | null>(null);

  // Survey state
  const [csatScore, setCsatScore] = useState(5);
  const [npsScore, setNpsScore] = useState(9);
  const [cesScore, setCesScore] = useState(5);
  const [surveyComment, setSurveyComment] = useState('');
  const [submittingSurvey, setSubmittingSurvey] = useState(false);

  // Complaint state
  const [complaintCategory, setComplaintCategory] = useState('Kualitas & Kondisi Furnitur');
  const [complaintDescription, setComplaintDescription] = useState('');
  const [submittingComplaint, setSubmittingComplaint] = useState(false);

  useEffect(() => {
    if (currentUser) {
      setCheckoutName((prev) => prev || currentUser.fullName || '');
      setCheckoutEmail((prev) => prev || currentUser.email || '');
      setCheckoutPhone((prev) => prev || currentUser.phone || '');
    }
  }, [currentUser]);

  const loadPortal = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await apiClient.getCustomerPortal();
      setPortal(data);
      setWishlistIds(data.myWishlistProductIds || []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat menu pelanggan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPortal();
  }, [loadPortal]);

  const categories = useMemo(() => {
    const products = portal?.products || [];
    const set = new Set(products.map((p) => p.category).filter(Boolean));
    return ['ALL', ...Array.from(set)];
  }, [portal?.products]);

  const filteredProducts = useMemo(() => {
    const products = portal?.products || [];
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (selectedCategory !== 'ALL' && p.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.modelName || '').toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.flavor.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      );
    });

    const sorted = list.slice();
    if (sortBy === 'terlaris') {
      sorted.sort((a, b) => (b.totalSold || 0) - (a.totalSold || 0));
    } else if (sortBy === 'harga_asc') {
      sorted.sort((a, b) => getEffectivePrice(a) - getEffectivePrice(b));
    } else if (sortBy === 'harga_desc') {
      sorted.sort((a, b) => getEffectivePrice(b) - getEffectivePrice(a));
    } else {
      sorted.sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured) || a.id - b.id);
    }
    return sorted;
  }, [portal?.products, searchQuery, selectedCategory, sortBy]);

  const totalCartUnits = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.qty, 0),
    [cartItems]
  );

  const enrichedCart = useMemo(() => {
    const products = portal?.products || [];
    return cartItems
      .map((line) => {
        const product = products.find((p) => p.id === line.productId);
        if (!product) return null;
        return {
          ...line,
          product,
          catalogUnitPrice: getEffectivePrice(product),
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [cartItems, portal?.products]);

  const activeAppliedPromo = useMemo(() => {
    if (!appliedPromoCode) return null;
    return (
      (portal?.promos || []).find(
        (p) => p.isActive && p.code.toUpperCase() === appliedPromoCode.toUpperCase()
      ) || null
    );
  }, [appliedPromoCode, portal?.promos]);

  const cartSummary = useMemo(() => {
    const promoCodePct = activeAppliedPromo
      ? Math.min(80, Math.max(0, Number(activeAppliedPromo.discountPercent) || 0))
      : 0;

    let grossBeforeDiscount = 0;
    let catalogSubtotal = 0;
    let finalItemsSubtotal = 0;

    for (const line of enrichedCart) {
      const itemCatalogPct = Math.min(
        80,
        Math.max(0, Number(line.product.promoDiscount) || 0)
      );
      const catalogUnit =
        itemCatalogPct > 0
          ? Math.round(line.product.price * (1 - itemCatalogPct / 100))
          : line.product.price;
      const effectivePct = Math.max(itemCatalogPct, promoCodePct);
      const finalUnit =
        effectivePct > 0
          ? Math.round(line.product.price * (1 - effectivePct / 100))
          : line.product.price;

      grossBeforeDiscount += line.product.price * line.qty;
      catalogSubtotal += catalogUnit * line.qty;
      finalItemsSubtotal += finalUnit * line.qty;
    }

    const extraPromoDiscount = Math.max(0, catalogSubtotal - finalItemsSubtotal);
    const totalDiscountSaved = Math.max(0, grossBeforeDiscount - finalItemsSubtotal);
    const isFreeShipping =
      enrichedCart.length === 0 ||
      finalItemsSubtotal >= 3000000 ||
      checkoutCity.toLowerCase().includes('ambil') ||
      checkoutMethod.toLowerCase().includes('showroom');
    const shippingFee = isFreeShipping ? 0 : 75000;
    const totalAmount = enrichedCart.length > 0 ? finalItemsSubtotal + shippingFee : 0;

    return {
      grossBeforeDiscount,
      catalogSubtotal,
      finalItemsSubtotal,
      extraPromoDiscount,
      totalDiscountSaved,
      shippingFee,
      totalAmount,
      freeShippingThresholdRemaining: Math.max(0, 3000000 - finalItemsSubtotal),
    };
  }, [enrichedCart, activeAppliedPromo, checkoutCity, checkoutMethod]);

  const handleViewProduct = async (product: StoreProduct) => {
    setViewedProduct(product);
    setDetailQty(1);
    try {
      await apiClient.recordCustomerEvent({
        eventType: 'product_view',
        productId: product.id,
        utm_source: capturedUtm?.utm_source,
        utm_medium: capturedUtm?.utm_medium,
        utm_campaign: capturedUtm?.utm_campaign,
      });
    } catch {
      // Non-blocking analytics capture
    }
  };

  const handleAddProductToCart = async (product: StoreProduct, qty = 1, goToCart = false) => {
    if (product.stock <= 0) {
      onShowToast(`Stok ${product.name} sedang habis.`);
      return;
    }
    onAddToCart(product, qty);
    if (goToCart) {
      setViewedProduct(null);
      onNavigateSection('cart');
    }
    try {
      await apiClient.recordCustomerEvent({
        eventType: 'cart_add',
        productId: product.id,
        utm_source: capturedUtm?.utm_source,
        utm_medium: capturedUtm?.utm_medium,
        utm_campaign: capturedUtm?.utm_campaign,
      });
    } catch {
      // Non-blocking analytics capture
    }
  };

  const handleToggleWishlist = async (product: StoreProduct) => {
    const alreadySaved = wishlistIds.includes(product.id);
    if (alreadySaved) {
      setWishlistIds((prev) => prev.filter((id) => id !== product.id));
      onShowToast(`${product.name} dihapus dari daftar simpan.`);
      return;
    }
    setWishlistIds((prev) => [...prev, product.id]);
    onShowToast(`${product.name} disimpan ke wishlist Anda.`);
    try {
      await apiClient.recordCustomerEvent({
        eventType: 'wishlist_add',
        productId: product.id,
        utm_source: capturedUtm?.utm_source,
        utm_medium: capturedUtm?.utm_medium,
        utm_campaign: capturedUtm?.utm_campaign,
      });
    } catch {
      // Non-blocking
    }
  };

  const handlePromoClick = async (promoId: number, code: string) => {
    setCopiedPromoCode(code);
    setPromoInput(code);
    setAppliedPromoCode(code);
    onShowToast(`Kode promo ${code} diterapkan ke keranjang belanja.`);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
      }
    } catch {
      // Clipboard fallback ignored
    }
    try {
      await apiClient.recordCustomerEvent({
        eventType: 'promo_click',
        promoId,
        utm_source: capturedUtm?.utm_source,
        utm_medium: capturedUtm?.utm_medium,
        utm_campaign: capturedUtm?.utm_campaign,
      });
    } catch {
      // Non-blocking
    }
  };

  const handleApplyPromoInput = () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) {
      setAppliedPromoCode('');
      return;
    }
    const found = (portal?.promos || []).find(
      (p) => p.isActive && p.code.toUpperCase() === code
    );
    if (!found) {
      onShowToast(`Kode promo "${code}" tidak ditemukan atau sudah tidak aktif.`);
      return;
    }
    setAppliedPromoCode(found.code);
    onShowToast(`Kode promo ${found.code} (-${found.discountPercent}%) aktif.`);
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (enrichedCart.length === 0) {
      onShowToast('Keranjang belanja masih kosong.');
      return;
    }
    if (!checkoutName.trim() || !checkoutPhone.trim() || checkoutAddress.trim().length < 5) {
      onShowToast('Lengkapi nama penerima, nomor WhatsApp, dan alamat pengiriman.');
      return;
    }

    setSubmittingOrder(true);
    try {
      const res = await apiClient.createCustomerOrder({
        items: enrichedCart.map((line) => ({
          productId: line.productId,
          qty: line.qty,
        })),
        customerName: checkoutName.trim(),
        customerEmail: checkoutEmail.trim() || currentUser?.email || 'pelanggan@ruangrupaliving.id',
        customerPhone: checkoutPhone.trim(),
        address: checkoutAddress.trim(),
        city: checkoutCity.trim() || 'Jakarta',
        notes: checkoutNotes.trim(),
        paymentMethod: checkoutMethod,
        promoCode: activeAppliedPromo?.code || undefined,
      });

      setPortal((prev) =>
        prev
          ? {
              ...prev,
              products: res.products || prev.products,
              myOrders: [res.order, ...(prev.myOrders || [])],
            }
          : prev
      );
      onClearCart();
      setAppliedPromoCode('');
      setPromoInput('');
      setCheckoutNotes('');
      onShowToast(`Pesanan ${res.order.orderNumber} berhasil dibuat!`);
      onNavigateSection('orders');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal membuat pesanan.');
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handlePayOrder = async (orderNumber: string) => {
    setPayingOrderNum(orderNumber);
    try {
      const res = await apiClient.payCustomerOrder(orderNumber);
      setPortal((prev) =>
        prev
          ? {
              ...prev,
              myOrders: (prev.myOrders || []).map((o) =>
                o.orderNumber === orderNumber ? res.order : o
              ),
            }
          : prev
      );
      onShowToast(`Pembayaran pesanan ${orderNumber} berhasil dikonfirmasi Lunas.`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal mengonfirmasi pembayaran.');
    } finally {
      setPayingOrderNum(null);
    }
  };

  const handleSubmitSurvey = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingSurvey(true);
    try {
      const res = await apiClient.submitCustomerSurvey({
        csatScore,
        npsScore,
        cesScore,
        comment: surveyComment.trim(),
      });
      setPortal((prev) =>
        prev ? { ...prev, mySurveys: [res.record, ...prev.mySurveys] } : prev
      );
      setSurveyComment('');
      onShowToast('Terima kasih! Penilaian kepuasan Anda telah tersimpan.');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal mengirim survei.');
    } finally {
      setSubmittingSurvey(false);
    }
  };

  const handleSubmitComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (complaintDescription.trim().length < 5) {
      onShowToast('Tuliskan detail pertanyaan atau keluhan minimal 5 karakter.');
      return;
    }
    setSubmittingComplaint(true);
    try {
      const res = await apiClient.submitCustomerComplaint({
        category: complaintCategory,
        description: complaintDescription.trim(),
      });
      setPortal((prev) =>
        prev ? { ...prev, myComplaints: [res.record, ...prev.myComplaints] } : prev
      );
      setComplaintDescription('');
      onShowToast(`Tiket layanan ${res.record.ticketCode} berhasil dikirim.`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal mengirim tiket keluhan.');
    } finally {
      setSubmittingComplaint(false);
    }
  };

  if (loading && !portal) {
    return (
      <div className="py-12 flex items-center justify-center gap-2 text-xs">
        <RefreshCw className="w-4 h-4 animate-spin text-[#9A6B3F]" />
        <span className={t.textSec}>Memuat katalog furnitur Ruangrupa Living...</span>
      </div>
    );
  }

  if (errorMsg && !portal) {
    return (
      <GlinCard variant="liquid" t={t} className="p-6 text-center space-y-3">
        <p className="text-sm font-bold text-red-700 dark:text-red-300">{errorMsg}</p>
        <button
          type="button"
          onClick={loadPortal}
          className="px-4 py-2 rounded-xl bg-[#9A6B3F] text-[#FAF8F4] text-xs font-bold"
        >
          Coba Lagi
        </button>
      </GlinCard>
    );
  }

  return (
    <div className="space-y-4">
      {/* 1. FURNITURE CATALOG */}
      {activeSection === 'catalog' && (
        <div className="space-y-4">
          {/* Curated Living Room Hero Banner */}
          <GlinCard
            variant="liquid"
            spotlight
            t={t}
            className="overflow-hidden grid grid-cols-1 lg:grid-cols-12"
          >
            <div className="lg:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border ${t.border} ${t.surfaceVar} text-[10px] font-bold uppercase tracking-wider ${t.primary}`}
                >
                  <Sparkles className="w-3 h-3" />
                  Koleksi Signature Ruangrupa Living
                </span>
                <h2 className="text-lg sm:text-xl font-extrabold tracking-tight">
                  Desain Furnitur Hangat, Modular, &amp; Siap Kirim
                </h2>
                <p className={`text-xs leading-relaxed ${t.textSec} max-w-xl`}>
                  Pilih 7 seri furnitur pilihan untuk ruang tamu, ruang kerja, hingga kamar tidur.
                  Nikmati gratis ongkir Jabodetabek untuk pembelanjaan mulai Rp 3.000.000.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpen3D(portal?.products?.[0]?.id || 1)}
                  className="px-4 py-2 rounded-xl bg-[#2B2620] hover:bg-[#3A332B] text-[#FAF8F4] text-xs font-extrabold inline-flex items-center gap-2 shadow-sm"
                >
                  <Box className="w-3.5 h-3.5 text-[#D6AE80]" />
                  Studio 3D Interaktif
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateSection('cart')}
                  className="px-4 py-2 rounded-xl bg-[#9A6B3F] hover:bg-[#825730] text-[#FAF8F4] text-xs font-extrabold inline-flex items-center gap-2 shadow-sm"
                >
                  <ShoppingCart className="w-3.5 h-3.5" />
                  Buka Keranjang ({totalCartUnits})
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateSection('promos')}
                  className={`px-3.5 py-2 rounded-xl border ${t.border} ${t.surfaceVar} hover:border-[#9A6B3F] text-xs font-bold inline-flex items-center gap-1.5`}
                >
                  <Tag className="w-3.5 h-3.5 text-[#9A6B3F]" />
                  {portal?.promos?.length || 0} Promo Aktif
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateSection('orders')}
                  className={`px-3.5 py-2 rounded-xl border ${t.border} ${t.surfaceVar} hover:border-[#9A6B3F] text-xs font-bold inline-flex items-center gap-1.5`}
                >
                  <ShoppingBag className="w-3.5 h-3.5 text-[#9A6B3F]" />
                  Pesanan ({portal?.myOrders?.length || 0})
                </button>
              </div>
            </div>
            <div className="lg:col-span-5 relative min-h-[180px] sm:min-h-[210px] overflow-hidden border-t lg:border-t-0 lg:border-l border-[#DDD4C4]/60 dark:border-[#3D352B]/70">
              <img
                src="/assets/furniture/living-hero.webp"
                alt="Inspirasi Interior Ruangrupa Living"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent flex items-end p-4">
                <div className="text-[#FAF8F4]">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#E8DACA]">
                    Kurasi Showroom Jakarta &amp; BSD
                  </p>
                  <p className="text-xs font-extrabold">
                    7 Seri Furnitur Utama · Stok Realtime
                  </p>
                </div>
              </div>
            </div>
          </GlinCard>

          {/* Search, Category Filter, Sort & Wishlist */}
          <GlinCard
            variant="glass"
            t={t}
            className="p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-2.5"
          >
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search
                  className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${t.textSec}`}
                />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama seri, SKU, atau kategori..."
                  className={`w-full pl-9 pr-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs focus:outline-none focus:border-[#9A6B3F]`}
                />
              </div>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className={`px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs focus:outline-none focus:border-[#9A6B3F]`}
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === 'ALL' ? 'Semua Kategori' : cat}
                  </option>
                ))}
              </select>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className={`px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs focus:outline-none focus:border-[#9A6B3F]`}
              >
                <option value="unggulan">Urutan: Unggulan</option>
                <option value="terlaris">Terlaris</option>
                <option value="harga_asc">Harga Terendah</option>
                <option value="harga_desc">Harga Tertinggi</option>
              </select>
            </div>
            <div className="flex items-center gap-2 text-xs shrink-0">
              <span
                className={`px-3 py-1.5 rounded-xl border ${t.border} ${t.surfaceVar} font-semibold flex items-center gap-1.5`}
              >
                <Heart className="w-3.5 h-3.5 text-[#9A6B3F]" />
                <span className="font-mono tabular-nums">{wishlistIds.length}</span> Disimpan
              </span>
            </div>
          </GlinCard>

          {filteredProducts.length === 0 ? (
            <GlinCard variant="liquid" t={t} className="p-8 text-center">
              <Package className={`w-8 h-8 mx-auto mb-2 ${t.textSec}`} />
              <p className="text-xs font-bold">Belum ada produk furnitur yang sesuai filter.</p>
            </GlinCard>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredProducts.map((product) => {
                const effectivePrice = getEffectivePrice(product);
                const isWishlisted = wishlistIds.includes(product.id);
                const inCartQty =
                  cartItems.find((item) => item.productId === product.id)?.qty || 0;
                const outOfStock = product.stock <= 0;

                return (
                  <GlinCard
                    key={product.id}
                    variant="liquid"
                    spotlight
                    interactive
                    t={t}
                    className="overflow-hidden flex flex-col justify-between group"
                  >
                    <div>
                      {/* Product Photo */}
                      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#EFEAE0] dark:bg-[#2E2922]">
                        {product.image ? (
                          <img
                            src={product.image}
                            alt={product.name}
                            loading="lazy"
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <Package className={`w-10 h-10 ${t.textSec}`} />
                          </div>
                        )}
                        <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-1.5">
                          <span className="px-2 py-0.5 rounded-lg bg-[#24211D]/80 text-[#FAF8F4] backdrop-blur-xs text-[10px] font-bold">
                            {product.category}
                          </span>
                          <div className="flex items-center gap-1">
                            {product.promoDiscount > 0 && (
                              <span className="px-2 py-0.5 rounded-lg bg-emerald-600 text-white text-[10px] font-extrabold font-mono">
                                -{product.promoDiscount}%
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => handleToggleWishlist(product)}
                              aria-label="Simpan ke Wishlist"
                              className={`p-1.5 rounded-lg backdrop-blur-xs border transition-colors ${
                                isWishlisted
                                  ? 'bg-[#9A6B3F] border-[#FAF8F4]/40 text-white'
                                  : 'bg-[#FAF8F4]/85 dark:bg-[#24201B]/85 border-black/10 text-[#6E685F] dark:text-[#D6AE80]'
                              }`}
                            >
                              <Heart
                                className={`w-3.5 h-3.5 ${isWishlisted ? 'fill-current' : ''}`}
                              />
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Product Info */}
                      <div className="p-4 space-y-2">
                        <div className="flex items-center justify-between gap-2 text-[10px]">
                          <span className={`font-mono font-bold ${t.primary}`}>
                            {product.modelName || product.sku} · {product.sku}
                          </span>
                          <span className={t.textSec}>Terjual {product.totalSold || 0}</span>
                        </div>

                        <div>
                          <h3 className="text-sm font-extrabold leading-snug">{product.name}</h3>
                          <p className={`text-[11px] font-semibold mt-0.5 ${t.primary}`}>
                            {product.flavor}
                          </p>
                        </div>

                        <p className={`text-xs leading-relaxed line-clamp-2 ${t.textSec}`}>
                          {product.description}
                        </p>
                      </div>
                    </div>

                    <div className={`px-4 pb-4 pt-3 border-t ${t.border} space-y-2.5`}>
                      <div className="flex items-end justify-between gap-2">
                        <div>
                          <p className={`text-[10px] ${t.textSec}`}>Harga Satuan</p>
                          <p className="text-sm font-extrabold font-mono tabular-nums">
                            {formatIdr(effectivePrice)}
                          </p>
                          {product.promoDiscount > 0 && (
                            <p className={`text-[10px] line-through font-mono ${t.textSec}`}>
                              {formatIdr(product.price)}
                            </p>
                          )}
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-lg text-[10px] font-bold font-mono tabular-nums ${
                            outOfStock
                              ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                              : `${t.surfaceVar} ${t.textSec}`
                          }`}
                        >
                          {outOfStock ? 'Stok Habis' : `Stok ${product.stock}`}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={outOfStock}
                          onClick={() => handleAddProductToCart(product, 1)}
                          className="flex-1 py-2 px-3 rounded-xl bg-[#9A6B3F] hover:bg-[#825730] text-[#FAF8F4] text-xs font-extrabold flex items-center justify-center gap-1.5 disabled:opacity-50"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          {inCartQty > 0 ? `+ Keranjang (${inCartQty})` : '+ Keranjang'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpen3D(product.id)}
                          title="Lihat Model 3D Interaktif"
                          className={`py-2 px-2.5 rounded-xl border ${t.border} ${t.surfaceVar} hover:border-[#9A6B3F] text-xs font-bold flex items-center justify-center gap-1`}
                        >
                          <Box className="w-3.5 h-3.5 text-[#9A6B3F]" />
                          3D
                        </button>
                        <button
                          type="button"
                          onClick={() => handleViewProduct(product)}
                          className={`py-2 px-2.5 rounded-xl border ${t.border} ${t.surfaceVar} hover:border-[#9A6B3F] text-xs font-bold flex items-center justify-center gap-1`}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Detail
                        </button>
                      </div>
                    </div>
                  </GlinCard>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 1B. STUDIO 3D FURNITUR INTERAKTIF */}
      {activeSection === 'studio3d' && (
        <Furniture3DStudio
          t={t}
          darkTheme={darkTheme}
          products={portal?.products || []}
          initialProductId={selected3dProductId}
          onSelectProductId={onSelect3dProductId}
          onAddToCart={(prod, qty) => handleAddProductToCart(prod, qty, false)}
          onOpenCart={() => onNavigateSection('cart')}
          showToast={onShowToast}
        />
      )}

      {/* 2. KERANJANG BELANJA & CHECKOUT */}
      {activeSection === 'cart' && (
        <div className="space-y-4">
          {enrichedCart.length === 0 ? (
            <GlinCard variant="liquid" t={t} className="p-8 text-center space-y-3">
              <ShoppingCart className={`w-10 h-10 mx-auto ${t.textSec}`} />
              <div className="space-y-1">
                <h2 className="text-sm font-extrabold">Keranjang Belanja Masih Kosong</h2>
                <p className={`text-xs ${t.textSec}`}>
                  Jelajahi 7 koleksi furnitur pilihan Ruangrupa Living dan tambahkan ke keranjang.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateSection('catalog')}
                className="px-4 py-2 rounded-xl bg-[#9A6B3F] hover:bg-[#825730] text-[#FAF8F4] text-xs font-extrabold inline-flex items-center gap-1.5"
              >
                Lihat Katalog Furnitur
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </GlinCard>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Cart Line Items + Promo Code */}
              <div className="lg:col-span-7 space-y-3">
                <GlinCard variant="liquid" t={t} className="p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ShoppingCart className="w-4 h-4 text-[#9A6B3F]" />
                      <h2 className="text-sm font-extrabold">
                        Keranjang Belanja ({totalCartUnits} unit)
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={onClearCart}
                      className={`px-2.5 py-1 rounded-lg border ${t.border} text-[11px] font-semibold ${t.textSec} hover:text-red-600`}
                    >
                      Kosongkan
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {enrichedCart.map(({ product, qty, catalogUnitPrice }) => (
                      <div
                        key={product.id}
                        className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar} flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={product.image || '/assets/furniture/rak-raka.jpg'}
                            alt={product.name}
                            className="w-16 h-16 rounded-xl object-cover border border-black/10 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className={`text-[10px] font-mono font-bold ${t.primary}`}>
                              {product.sku} · {product.category}
                            </p>
                            <h3 className="text-xs font-extrabold truncate">{product.name}</h3>
                            <p className="text-xs font-mono font-bold mt-0.5">
                              {formatIdr(catalogUnitPrice)}
                              {product.promoDiscount > 0 && (
                                <span className={`ml-1.5 text-[10px] line-through ${t.textSec}`}>
                                  {formatIdr(product.price)}
                                </span>
                              )}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                          <div className={`inline-flex items-center rounded-xl border ${t.border} ${t.surface}`}>
                            <button
                              type="button"
                              onClick={() => onUpdateCartQty(product.id, qty - 1)}
                              className="p-1.5 hover:text-[#9A6B3F]"
                              aria-label="Kurangi jumlah"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-2.5 text-xs font-mono font-bold tabular-nums">
                              {qty}
                            </span>
                            <button
                              type="button"
                              disabled={qty >= product.stock}
                              onClick={() => onUpdateCartQty(product.id, qty + 1)}
                              className="p-1.5 hover:text-[#9A6B3F] disabled:opacity-40"
                              aria-label="Tambah jumlah"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="text-right min-w-[96px]">
                            <p className={`text-[10px] ${t.textSec}`}>Subtotal</p>
                            <p className="text-xs font-extrabold font-mono tabular-nums">
                              {formatIdr(catalogUnitPrice * qty)}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => onRemoveCartItem(product.id)}
                            className={`p-1.5 rounded-lg border ${t.border} hover:border-red-500/50 hover:text-red-600`}
                            aria-label="Hapus item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </GlinCard>

                {/* Promo Code Card */}
                <GlinCard variant="glass" t={t} className="p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-extrabold flex items-center gap-1.5">
                      <Tag className="w-3.5 h-3.5 text-[#9A6B3F]" />
                      Kode Promo Pelanggan
                    </p>
                    {activeAppliedPromo && (
                      <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold font-mono">
                        {activeAppliedPromo.code} (-{activeAppliedPromo.discountPercent}%)
                      </span>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value)}
                      placeholder="Masukkan kode promo (misal dari menu Promo)"
                      className={`flex-1 px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs uppercase font-mono focus:outline-none focus:border-[#9A6B3F]`}
                    />
                    <button
                      type="button"
                      onClick={handleApplyPromoInput}
                      className="px-3.5 py-2 rounded-xl bg-[#9A6B3F] hover:bg-[#825730] text-[#FAF8F4] text-xs font-bold shrink-0"
                    >
                      Terapkan
                    </button>
                  </div>
                  <p className={`text-[10px] ${t.textSec}`}>
                    Kebijakan anti-diskon ganda: sistem otomatis memilih persentase potongan
                    tertinggi antara diskon katalog item atau kode promo Anda.
                  </p>
                </GlinCard>
              </div>

              {/* Checkout Form & Summary */}
              <GlinCard variant="liquid" t={t} className="lg:col-span-5 p-4 space-y-4">
                <div className="flex items-center gap-2">
                  <Truck className="w-4 h-4 text-[#9A6B3F]" />
                  <div>
                    <h2 className="text-sm font-extrabold">Pengiriman &amp; Pembayaran</h2>
                    <p className={`text-[11px] ${t.textSec}`}>
                      {cartSummary.shippingFee === 0
                        ? 'Gratis ongkir aktif untuk pesanan ini.'
                        : `Tambah ${formatIdr(cartSummary.freeShippingThresholdRemaining)} lagi untuk gratis ongkir.`}
                    </p>
                  </div>
                </div>

                <form onSubmit={handlePlaceOrder} className="space-y-3 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label className={`block text-[11px] font-semibold ${t.textSec}`}>
                        Nama Penerima *
                      </label>
                      <input
                        value={checkoutName}
                        onChange={(e) => setCheckoutName(e.target.value)}
                        className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs focus:outline-none focus:border-[#9A6B3F]`}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className={`block text-[11px] font-semibold ${t.textSec}`}>
                        No. WhatsApp *
                      </label>
                      <input
                        value={checkoutPhone}
                        onChange={(e) => setCheckoutPhone(e.target.value)}
                        placeholder="08xxxxxxxxxx"
                        className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs focus:outline-none focus:border-[#9A6B3F]`}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label className={`block text-[11px] font-semibold ${t.textSec}`}>
                        Email Resi
                      </label>
                      <input
                        type="email"
                        value={checkoutEmail}
                        onChange={(e) => setCheckoutEmail(e.target.value)}
                        className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs focus:outline-none focus:border-[#9A6B3F]`}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className={`block text-[11px] font-semibold ${t.textSec}`}>
                        Kota / Area Pengiriman *
                      </label>
                      <input
                        value={checkoutCity}
                        onChange={(e) => setCheckoutCity(e.target.value)}
                        placeholder="Jakarta Selatan / BSD / Bandung"
                        className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs focus:outline-none focus:border-[#9A6B3F]`}
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className={`block text-[11px] font-semibold ${t.textSec}`}>
                      Alamat Pengiriman Lengkap *
                    </label>
                    <textarea
                      rows={2}
                      value={checkoutAddress}
                      onChange={(e) => setCheckoutAddress(e.target.value)}
                      placeholder="Nama jalan, nomor rumah/gedung, patokan..."
                      className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs focus:outline-none focus:border-[#9A6B3F]`}
                    />
                  </div>

                  <div className="space-y-1">
                    <label className={`block text-[11px] font-semibold ${t.textSec}`}>
                      Metode Pembayaran
                    </label>
                    <select
                      value={checkoutMethod}
                      onChange={(e) => setCheckoutMethod(e.target.value)}
                      className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs focus:outline-none focus:border-[#9A6B3F]`}
                    >
                      {PAYMENT_METHODS.map((method) => (
                        <option key={method} value={method}>
                          {method}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className={`block text-[11px] font-semibold ${t.textSec}`}>
                      Catatan Pengiriman / Perakitan (Opsional)
                    </label>
                    <input
                      value={checkoutNotes}
                      onChange={(e) => setCheckoutNotes(e.target.value)}
                      placeholder="Misal: kirim akhir pekan atau butuh tim perakitan"
                      className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs focus:outline-none focus:border-[#9A6B3F]`}
                    />
                  </div>

                  {/* Pricing Summary */}
                  <div className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar} space-y-1.5`}>
                    <div className="flex justify-between text-[11px]">
                      <span className={t.textSec}>Subtotal Katalog</span>
                      <span className="font-mono font-semibold tabular-nums">
                        {formatIdr(cartSummary.catalogSubtotal)}
                      </span>
                    </div>
                    {cartSummary.extraPromoDiscount > 0 && (
                      <div className="flex justify-between text-[11px] text-emerald-700 dark:text-emerald-300">
                        <span>Potongan Kode Promo ({activeAppliedPromo?.code})</span>
                        <span className="font-mono font-bold tabular-nums">
                          -{formatIdr(cartSummary.extraPromoDiscount)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between text-[11px]">
                      <span className={t.textSec}>Ongkos Kirim</span>
                      <span className="font-mono font-semibold tabular-nums">
                        {cartSummary.shippingFee === 0 ? 'GRATIS' : formatIdr(cartSummary.shippingFee)}
                      </span>
                    </div>
                    <div className={`pt-2 border-t ${t.border} flex justify-between items-center`}>
                      <span className="text-xs font-extrabold">Total Pembayaran</span>
                      <span className="text-base font-extrabold font-mono tabular-nums text-[#9A6B3F] dark:text-[#D6AE80]">
                        {formatIdr(cartSummary.totalAmount)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submittingOrder}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#9A6B3F] hover:bg-[#825730] text-[#FAF8F4] text-xs font-extrabold flex items-center justify-center gap-2 disabled:opacity-60 shadow-sm"
                  >
                    <CreditCard className="w-4 h-4" />
                    {submittingOrder ? 'Memproses Pesanan...' : 'Buat Pesanan Sekarang'}
                  </button>
                </form>
              </GlinCard>
            </div>
          )}
        </div>
      )}

      {/* 3. PESANAN SAYA */}
      {activeSection === 'orders' && (
        <div className="space-y-4">
          {!portal?.myOrders || portal.myOrders.length === 0 ? (
            <GlinCard variant="liquid" t={t} className="p-8 text-center space-y-3">
              <ShoppingBag className={`w-10 h-10 mx-auto ${t.textSec}`} />
              <div className="space-y-1">
                <h2 className="text-sm font-extrabold">Belum Ada Pesanan Furnitur</h2>
                <p className={`text-xs ${t.textSec}`}>
                  Pesanan yang Anda buat melalui keranjang belanja akan muncul di halaman ini.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateSection('catalog')}
                className="px-4 py-2 rounded-xl bg-[#9A6B3F] hover:bg-[#825730] text-[#FAF8F4] text-xs font-extrabold inline-flex items-center gap-1.5"
              >
                Mulai Belanja Furnitur
              </button>
            </GlinCard>
          ) : (
            <div className="space-y-3">
              {portal.myOrders.map((order) => {
                const isPaid = order.paymentStatus === 'Lunas';
                const isPending = order.paymentStatus === 'Menunggu Pembayaran';
                return (
                  <GlinCard key={order.orderNumber} variant="liquid" t={t} className="p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-mono font-extrabold">{order.orderNumber}</p>
                        <p className={`text-[11px] ${t.textSec}`}>
                          {order.createdAt} · {order.paymentMethod}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-2.5 py-0.5 rounded-lg text-[10px] font-bold ${
                            isPaid
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : isPending
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              : 'bg-red-500/15 text-red-700 dark:text-red-300'
                          }`}
                        >
                          {order.paymentStatus}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-lg border ${t.border} ${t.surfaceVar} text-[10px] font-bold`}
                        >
                          {order.orderStatus}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {order.items.map((item, idx) => (
                        <div
                          key={`${order.orderNumber}-${item.productId}-${idx}`}
                          className={`p-2.5 rounded-xl border ${t.border} ${t.surfaceVar} flex items-center justify-between gap-3 text-xs`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {item.image && (
                              <img
                                src={item.image}
                                alt={item.name}
                                className="w-10 h-10 rounded-lg object-cover border border-black/10 shrink-0"
                              />
                            )}
                            <div className="min-w-0">
                              <p className="font-bold truncate">{item.name}</p>
                              <p className={`text-[11px] font-mono ${t.textSec}`}>
                                {item.qty} × {formatIdr(item.unitPrice)}
                              </p>
                            </div>
                          </div>
                          <span className="font-mono font-bold tabular-nums shrink-0">
                            {formatIdr(item.qty * item.unitPrice)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div
                      className={`pt-2.5 border-t ${t.border} flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs`}
                    >
                      <div className={`space-y-0.5 text-[11px] ${t.textSec}`}>
                        <p className="flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-[#9A6B3F] shrink-0" />
                          <span>
                            {order.customerName} ({order.customerPhone}) — {order.address},{' '}
                            {order.city}
                          </span>
                        </p>
                        {order.discountAmount ? (
                          <p className="text-emerald-700 dark:text-emerald-300 font-semibold">
                            Total Hemat Diskon: {formatIdr(order.discountAmount)}
                            {order.discountCode ? ` (${order.discountCode})` : ''}
                          </p>
                        ) : null}
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                        <div className="text-right">
                          <p className={`text-[10px] ${t.textSec}`}>
                            Ongkir:{' '}
                            {order.shippingFee ? formatIdr(order.shippingFee) : 'GRATIS'}
                          </p>
                          <p className="text-sm font-extrabold font-mono tabular-nums">
                            {formatIdr(order.totalAmount)}
                          </p>
                        </div>
                        {isPending && (
                          <button
                            type="button"
                            disabled={payingOrderNum === order.orderNumber}
                            onClick={() => handlePayOrder(order.orderNumber)}
                            className="px-3.5 py-2 rounded-xl bg-[#9A6B3F] hover:bg-[#825730] text-[#FAF8F4] text-xs font-extrabold whitespace-nowrap disabled:opacity-60"
                          >
                            {payingOrderNum === order.orderNumber
                              ? 'Memproses...'
                              : 'Konfirmasi Pembayaran'}
                          </button>
                        )}
                      </div>
                    </div>
                  </GlinCard>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 4. PROMOS */}
      {activeSection === 'promos' && (
        <div className="space-y-4">
          {!portal?.promos || portal.promos.length === 0 ? (
            <GlinCard variant="liquid" t={t} className="p-8 text-center space-y-2">
              <Tag className={`w-8 h-8 mx-auto ${t.textSec}`} />
              <p className="text-sm font-bold">Belum ada promo aktif saat ini</p>
              <p className={`text-xs ${t.textSec}`}>
                Penawaran khusus dan kupon diskon akan tampil di halaman ini ketika diterbitkan oleh tim Ruangrupa Living.
              </p>
            </GlinCard>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {portal.promos.map((promo) => (
                <GlinCard key={promo.id} variant="liquid" spotlight t={t} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border ${t.border} ${t.surfaceVar} text-[10px] font-mono font-bold ${t.primary}`}
                      >
                        <Sparkles className="w-3 h-3" />
                        {promo.code}
                      </span>
                      <h3 className="text-sm font-extrabold mt-2">{promo.title}</h3>
                    </div>
                    <span className="px-2.5 py-1 rounded-xl bg-emerald-500/15 border border-emerald-600/35 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold font-mono tabular-nums">
                      -{promo.discountPercent}%
                    </span>
                  </div>
                  <p className={`text-xs ${t.textSec}`}>
                    {promo.description || 'Promo khusus pelanggan furnitur Ruangrupa Living.'}
                  </p>
                  <div className={`pt-2.5 border-t ${t.border} flex items-center justify-between gap-2`}>
                    <span className={`text-[11px] ${t.textSec}`}>
                      Segmen: <strong className={t.text}>{promo.targetTier}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => handlePromoClick(promo.id, promo.code)}
                      className="px-3 py-1.5 rounded-xl bg-[#9A6B3F] hover:bg-[#825730] text-[#FAF8F4] text-xs font-bold"
                    >
                      {copiedPromoCode === promo.code ? 'Kode Diterapkan' : 'Gunakan Kode'}
                    </button>
                  </div>
                </GlinCard>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 5. SATISFACTION SURVEY */}
      {activeSection === 'surveys' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <GlinCard variant="liquid" t={t} className="lg:col-span-6 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <MessageSquareHeart className="w-4 h-4 text-[#9A6B3F]" />
              <div>
                <h2 className="text-sm font-extrabold">Penilaian Kepuasan Pelanggan</h2>
                <p className={`text-xs ${t.textSec}`}>
                  Masukan Anda membantu kami meningkatkan kualitas produk furnitur dan pengiriman.
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmitSurvey} className="space-y-4 text-xs">
              <div className="space-y-1.5">
                <label className={`block text-[11px] font-semibold ${t.textSec}`}>
                  Kepuasan Layanan (CSAT 1–5): <strong className={t.text}>{csatScore}/5</strong>
                </label>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setCsatScore(val)}
                      className={`flex-1 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 transition-colors ${
                        csatScore === val
                          ? 'bg-[#9A6B3F] text-[#FAF8F4] border-[#9A6B3F]'
                          : `${t.border} ${t.surfaceVar} ${t.textSec}`
                      }`}
                    >
                      <Star className="w-3.5 h-3.5" />
                      {val}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className={`block text-[11px] font-semibold ${t.textSec}`}>
                  Kesediaan Merekomendasikan (NPS 0–10):{' '}
                  <strong className={t.text}>{npsScore}/10</strong>
                </label>
                <div className="grid grid-cols-6 sm:grid-cols-11 gap-1">
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setNpsScore(val)}
                      className={`py-1.5 rounded-lg border text-[11px] font-mono font-bold transition-colors ${
                        npsScore === val
                          ? 'bg-[#9A6B3F] text-[#FAF8F4] border-[#9A6B3F]'
                          : `${t.border} ${t.surfaceVar} ${t.textSec}`
                      }`}
                    >
                      {val}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className={`block text-[11px] font-semibold ${t.textSec}`}>
                  Kemudahan Proses (CES 1–5): <strong className={t.text}>{cesScore}/5</strong>
                </label>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setCesScore(val)}
                      className={`flex-1 py-2 rounded-xl border text-xs font-bold transition-colors ${
                        cesScore === val
                          ? 'bg-[#9A6B3F] text-[#FAF8F4] border-[#9A6B3F]'
                          : `${t.border} ${t.surfaceVar} ${t.textSec}`
                      }`}
                    >
                      {val}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <label className={`block text-[11px] font-semibold ${t.textSec}`}>
                  Komentar &amp; Saran (Opsional)
                </label>
                <textarea
                  rows={3}
                  value={surveyComment}
                  onChange={(e) => setSurveyComment(e.target.value)}
                  placeholder="Bagikan pengalaman belanja furnitur Anda bersama Ruangrupa Living..."
                  className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs focus:outline-none focus:border-[#9A6B3F]`}
                />
              </div>

              <button
                type="submit"
                disabled={submittingSurvey}
                className="w-full py-2.5 px-4 rounded-xl bg-[#9A6B3F] hover:bg-[#825730] text-[#FAF8F4] text-xs font-extrabold flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" />
                {submittingSurvey ? 'Mengirim...' : 'Kirim Penilaian'}
              </button>
            </form>
          </GlinCard>

          <GlinCard variant="liquid" t={t} className="lg:col-span-6 p-5 space-y-3">
            <h3 className="text-sm font-extrabold">Riwayat Penilaian Anda</h3>
            {!portal?.mySurveys || portal.mySurveys.length === 0 ? (
              <p className={`text-xs ${t.textSec} py-6 text-center`}>
                Belum ada riwayat penilaian yang dikirim.
              </p>
            ) : (
              <div className="space-y-2.5">
                {portal.mySurveys.map((srv) => (
                  <div
                    key={srv.id}
                    className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar} space-y-1`}
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold font-mono">
                        CSAT {srv.csatScore}/5 · NPS {srv.npsScore}/10 · CES {srv.cesScore}/5
                      </span>
                      <span className={t.textSec}>{srv.surveyDate}</span>
                    </div>
                    {srv.comment && <p className={`text-xs ${t.textSec}`}>{srv.comment}</p>}
                  </div>
                ))}
              </div>
            )}
          </GlinCard>
        </div>
      )}

      {/* 6. COMPLAINTS & SUPPORT */}
      {activeSection === 'complaints' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <GlinCard variant="liquid" t={t} className="lg:col-span-5 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <LifeBuoy className="w-4 h-4 text-[#9A6B3F]" />
              <div>
                <h2 className="text-sm font-extrabold">Bantuan &amp; Pengajuan Keluhan</h2>
                <p className={`text-xs ${t.textSec}`}>
                  Kirim kendala pesanan, pengiriman, atau perakitan furnitur ke tim kami.
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmitComplaint} className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className={`block text-[11px] font-semibold ${t.textSec}`}>Kategori</label>
                <select
                  value={complaintCategory}
                  onChange={(e) => setComplaintCategory(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs focus:outline-none focus:border-[#9A6B3F]`}
                >
                  <option value="Kualitas & Kondisi Furnitur">Kualitas &amp; Kondisi Furnitur</option>
                  <option value="Pengiriman & Perakitan">Pengiriman &amp; Perakitan</option>
                  <option value="Pembayaran & Promo">Pembayaran &amp; Promo</option>
                  <option value="Stok & Ketersediaan">Stok &amp; Ketersediaan</option>
                  <option value="Lainnya">Lainnya</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className={`block text-[11px] font-semibold ${t.textSec}`}>
                  Deskripsi Keluhan / Permintaan *
                </label>
                <textarea
                  rows={4}
                  value={complaintDescription}
                  onChange={(e) => setComplaintDescription(e.target.value)}
                  placeholder="Jelaskan kendala atau pertanyaan Anda secara singkat..."
                  className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs focus:outline-none focus:border-[#9A6B3F]`}
                />
              </div>
              <button
                type="submit"
                disabled={submittingComplaint}
                className="w-full py-2.5 px-4 rounded-xl bg-[#9A6B3F] hover:bg-[#825730] text-[#FAF8F4] text-xs font-extrabold flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" />
                {submittingComplaint ? 'Mengirim...' : 'Kirim Tiket Bantuan'}
              </button>
            </form>
          </GlinCard>

          <GlinCard variant="liquid" t={t} className="lg:col-span-7 p-5 space-y-3">
            <h3 className="text-sm font-extrabold">Tiket Bantuan Anda</h3>
            {!portal?.myComplaints || portal.myComplaints.length === 0 ? (
              <p className={`text-xs ${t.textSec} py-6 text-center`}>
                Belum ada tiket bantuan atau keluhan yang dikirim.
              </p>
            ) : (
              <div className="space-y-2.5">
                {portal.myComplaints.map((ticket) => (
                  <div
                    key={ticket.id}
                    className={`p-3.5 rounded-xl border ${t.border} ${t.surfaceVar} space-y-1.5`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono font-bold">{ticket.ticketCode}</span>
                      <span
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                          ticket.status === 'Selesai'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : ticket.status === 'Diproses'
                            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            : 'bg-red-500/15 text-red-700 dark:text-red-300'
                        }`}
                      >
                        {ticket.status}
                      </span>
                    </div>
                    <p className="text-xs font-semibold">{ticket.category}</p>
                    <p className={`text-xs ${t.textSec}`}>{ticket.description}</p>
                    <p className={`text-[10px] ${t.textSec}`}>Dibuka: {ticket.openedAt}</p>
                  </div>
                ))}
              </div>
            )}
          </GlinCard>
        </div>
      )}

      {/* Product Detail Modal */}
      {viewedProduct && (
        <div
          className="fixed inset-0 z-[85] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            className={`w-full max-w-lg rounded-2xl border ${t.border} ${t.surface} ${t.text} shadow-2xl overflow-hidden flex flex-col max-h-[88dvh]`}
          >
            <div className="px-4 py-3 bg-[#2B2620] text-[#FAF8F4] flex items-center justify-between">
              <div className="min-w-0">
                <p className="text-[10px] font-mono text-[#D6AE80]">
                  {viewedProduct.modelName || viewedProduct.sku} · {viewedProduct.sku}
                </p>
                <h3 className="text-sm font-extrabold truncate">{viewedProduct.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setViewedProduct(null)}
                className="p-1 rounded-lg hover:bg-white/15"
                aria-label="Tutup Detail"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto p-4 space-y-3 text-xs">
              {viewedProduct.image && (
                <div className="aspect-[16/10] w-full rounded-xl overflow-hidden bg-[#EFEAE0] dark:bg-[#2E2922]">
                  <img
                    src={viewedProduct.image}
                    alt={viewedProduct.name}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div className="flex items-center justify-between">
                <span className={`font-semibold ${t.primary}`}>{viewedProduct.flavor}</span>
                <span className={`px-2 py-0.5 rounded-lg border ${t.border} ${t.surfaceVar} text-[10px] font-bold`}>
                  {viewedProduct.category}
                </span>
              </div>

              <p className={`leading-relaxed ${t.textSec}`}>{viewedProduct.description}</p>

              <div className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar} flex items-center justify-between gap-2`}>
                <div>
                  <p className={`text-[11px] ${t.textSec}`}>Harga Produk</p>
                  <p className="text-base font-extrabold font-mono tabular-nums">
                    {formatIdr(getEffectivePrice(viewedProduct))}
                  </p>
                  {viewedProduct.promoDiscount > 0 && (
                    <p className={`text-[10px] line-through font-mono ${t.textSec}`}>
                      {formatIdr(viewedProduct.price)}
                    </p>
                  )}
                </div>
                <div className="text-right space-y-1">
                  <p className={`text-[11px] ${t.textSec}`}>
                    Stok Tersedia: <strong className={t.text}>{viewedProduct.stock}</strong>
                  </p>
                  <div className={`inline-flex items-center rounded-xl border ${t.border} ${t.surface}`}>
                    <button
                      type="button"
                      onClick={() => setDetailQty((q) => Math.max(1, q - 1))}
                      className="p-1.5 hover:text-[#9A6B3F]"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-2.5 font-mono font-bold">{detailQty}</span>
                    <button
                      type="button"
                      disabled={detailQty >= viewedProduct.stock}
                      onClick={() =>
                        setDetailQty((q) => Math.min(Math.max(1, viewedProduct.stock), q + 1))
                      }
                      className="p-1.5 hover:text-[#9A6B3F] disabled:opacity-40"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {portal?.settings?.whatsapp && (
                <p className={`text-[11px] ${t.textSec}`}>
                  Konsultasi furnitur via WhatsApp:{' '}
                  <strong className={t.text}>{portal.settings.whatsapp}</strong>
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const targetId = viewedProduct.id;
                    setViewedProduct(null);
                    onOpen3D(targetId);
                  }}
                  className={`px-3 py-2 rounded-xl border ${t.border} ${t.surfaceVar} hover:border-[#9A6B3F] font-bold flex items-center gap-1.5`}
                >
                  <Box className="w-3.5 h-3.5 text-[#9A6B3F]" />
                  Lihat 3D
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleWishlist(viewedProduct)}
                  className={`px-3 py-2 rounded-xl border ${t.border} font-bold flex items-center gap-1.5`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#9A6B3F]" />
                  {wishlistIds.includes(viewedProduct.id) ? 'Tersimpan' : 'Simpan'}
                </button>
                <button
                  type="button"
                  disabled={viewedProduct.stock <= 0}
                  onClick={() => handleAddProductToCart(viewedProduct, detailQty, false)}
                  className={`flex-1 py-2 px-3 rounded-xl border ${t.border} ${t.surfaceVar} hover:border-[#9A6B3F] font-extrabold flex items-center justify-center gap-1.5 disabled:opacity-50`}
                >
                  <ShoppingCart className="w-3.5 h-3.5" />
                  + Keranjang
                </button>
                <button
                  type="button"
                  disabled={viewedProduct.stock <= 0}
                  onClick={() => handleAddProductToCart(viewedProduct, detailQty, true)}
                  className="flex-1 py-2 px-3 rounded-xl bg-[#9A6B3F] hover:bg-[#825730] text-[#FAF8F4] font-extrabold flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  Beli Sekarang
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
