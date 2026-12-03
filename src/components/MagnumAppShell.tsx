import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BarChart3,
  Box,
  Building2,
  CheckCircle2,
  ChevronDown,
  Edit3,
  Eye,
  EyeOff,
  Globe,
  LifeBuoy,
  LogOut,
  Mail,
  MapPin,
  Menu,
  MessageSquareHeart,
  MessageSquarePlus,
  MessageSquareText,
  Minus,
  Moon,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Sun,
  Tag,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  AuthSessionUser,
  B2bActivity,
  B2bCompany,
  B2bCompanyDraft,
  B2bCompanyOrder,
  MagnumCrmDatabase,
  StoreProduct,
  ThemeTokens,
  UtmParams,
  WorkScheduleItem,
} from '../types/crm';
import {
  computeDeadlineMsFromIso,
  formatIdr,
  getCuratedWarehouseStock,
  getEffectivePrice,
  INITIAL_DB,
  loadCrmDb,
  resetCrmDb,
  saveCrmDb,
  syncClientWorkNotifications,
} from '../data/seedData';
import { apiClient, setMemoryAuthToken } from '../utils/apiClient';
import {
  calculateB2bDiscountPricing,
  evaluateEarlyWarnings,
  getB2bLoyaltyTier,
  isCompletedPaidOrder,
} from '../utils/crmKpiEngine';
import AdminDashboard, { AdminSectionKey } from './AdminDashboard';
import AnonymousFeedbackModal from './AnonymousFeedbackModal';
import CrmB2bModule, {
  InitialCompanyScheduleInput,
  InternalStaffUserOption,
  NewWorkSchedulePayload,
} from './CrmB2bModule';
import CrmEarlyWarningModule from './CrmEarlyWarningModule';
import CrmEngagementModule from './CrmEngagementModule';
import CrmKpiDashboardModule from './CrmKpiDashboardModule';
import CrmLocationTrendsModule from './CrmLocationTrendsModule';
import CrmLoyaltyModule from './CrmLoyaltyModule';
import CustomerPortalModule, { CartItem, CustomerSectionKey } from './CustomerPortalModule';
import Furniture3DStudio from './Furniture3DStudio';
import InternalAnalyticsDashboard from './InternalAnalyticsDashboard';
import {
  CrmAnalyticsIcon,
  CrmB2bIcon,
  CrmCustomersIcon,
  CrmProductsIcon,
  CrmSalesIcon,
  CrmScheduleIcon,
  CrmSettingsIcon,
  CrmWorkNotifIcon,
} from './InternalIcons';
import { GlinAvatar, GlinCard } from './GlinUiPrimitives';
import {
  GlassSlider,
  GlassToggle,
  GlinSurfaceMode,
  LiquidGlassFxConfig,
} from './LiquidGlass';
import { RuangrupaLogo } from './RuangrupaLogo';

interface MagnumAppShellProps {
  darkTheme: boolean;
  onToggleDarkTheme: () => void;
  glassConfig?: LiquidGlassFxConfig;
  onUpdateGlassConfig?: (patch: Partial<LiquidGlassFxConfig>) => void;
  onResetGlassConfig?: () => void;
}

const CART_STORAGE_KEY = 'ruangrupa_living_cart_v1';

type NavKey =
  | 'customer:catalog'
  | 'customer:studio3d'
  | 'customer:cart'
  | 'customer:orders'
  | 'customer:promos'
  | 'customer:surveys'
  | 'customer:complaints'
  | 'admin:sales'
  | 'admin:employees'
  | 'admin:performance'
  | 'admin:work_notifs'
  | 'admin:feedback'
  | 'crm:kpi_dashboard'
  | 'crm:location_trends'
  | 'crm:loyalty'
  | 'crm:engagement'
  | 'crm:early_warning'
  | 'crm:dashboard'
  | 'crm:prospects'
  | 'crm:customers'
  | 'crm:followups'
  | 'crm:analytics'
  | 'crm:packages'
  | 'crm:studio3d'
  | 'crm:settings';

const LIGHT_THEME: ThemeTokens = {
  bg: 'bg-[#F6F3EC]',
  surface: 'bg-[#FAF8F4]',
  surfaceVar: 'bg-[#EFEAE0]',
  border: 'border-[#DDD4C4]',
  text: 'text-[#24211D]',
  textSec: 'text-[#6E685F]',
  primary: 'text-[#9A6B3F]',
  primaryBg: 'bg-[#9A6B3F]',
  primaryContainer: 'bg-[#E8DACA]',
  onPrimaryContainer: 'text-[#5C3D1E]',
  inputBg: 'bg-[#FFFFFF]',
};

const DARK_THEME: ThemeTokens = {
  bg: 'bg-[#1A1714]',
  surface: 'bg-[#24201B]',
  surfaceVar: 'bg-[#2E2922]',
  border: 'border-[#3D352B]',
  text: 'text-[#F5F1E8]',
  textSec: 'text-[#B8AFA2]',
  primary: 'text-[#D6AE80]',
  primaryBg: 'bg-[#C59B6D]',
  primaryContainer: 'bg-[#3D3124]',
  onPrimaryContainer: 'text-[#F3DFC6]',
  inputBg: 'bg-[#1E1A16]',
};

const QUICK_LOGIN_IDS = ['pelanggan', 'A', 'S', 'C', 'G', 'F', 'admin'] as const;

function formatTodayIndo(): string {
  const d = new Date();
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${String(d.getDate()).padStart(2, '0')} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

function getSidebarMeta(nav: NavKey): { title: string; subtitle: string } {
  switch (nav) {
    case 'customer:catalog':
      return {
        title: 'Katalog Furnitur',
        subtitle: 'Jelajahi 7 seri furnitur pilihan Ruangrupa Living beserta stok dan promo aktif',
      };
    case 'customer:studio3d':
      return {
        title: 'Studio 3D Furnitur',
        subtitle: 'Putar 360°, ubah material kayu/kain, lihat tampilan terurai, dan tata ruang 3D interaktif',
      };
    case 'customer:cart':
      return {
        title: 'Keranjang Belanja',
        subtitle: 'Atur jumlah furnitur, terapkan kode promo, dan selesaikan checkout pengiriman',
      };
    case 'customer:orders':
      return {
        title: 'Pesanan Saya',
        subtitle: 'Pantau status pembayaran dan riwayat pengiriman pesanan furnitur Anda',
      };
    case 'customer:promos':
      return {
        title: 'Promo & Penawaran',
        subtitle: 'Daftar penawaran khusus dan kode promo aktif untuk pelanggan Ruangrupa Living',
      };
    case 'customer:surveys':
      return {
        title: 'Survei Kepuasan',
        subtitle: 'Berikan penilaian pengalaman belanja Anda bersama Ruangrupa Living',
      };
    case 'customer:complaints':
      return {
        title: 'Bantuan & Keluhan',
        subtitle: 'Sampaikan pertanyaan pengiriman atau kendala produk dan pantau statusnya',
      };
    case 'admin:sales':
      return {
        title: 'Data Penjualan',
        subtitle: 'Rekapitulasi nilai kontrak, retainer aktif, dan tren pendapatan',
      };
    case 'admin:employees':
      return {
        title: 'Akun Karyawan',
        subtitle: 'Manajemen akses konsultan internal, target bulanan, dan kata sandi tim',
      };
    case 'admin:performance':
      return {
        title: 'Performa Tim',
        subtitle: 'Monitoring produktivitas anggota tim, tingkat penyelesaian jadwal, dan aktivitas',
      };
    case 'admin:work_notifs':
      return {
        title: 'Notifikasi Pekerjaan',
        subtitle: 'Deteksi keterlambatan tenggat konsultansi & eskalasi jadwal prioritas',
      };
    case 'admin:feedback':
      return {
        title: 'Masukan Anonim',
        subtitle: 'Evaluasi internal terenkripsi dan tindak lanjut aspirasi tim',
      };
    case 'crm:dashboard':
      return {
        title: 'Dashboard CRM',
        subtitle: 'Ringkasan pipeline perusahaan prospek, klien resmi, dan jadwal aktif',
      };
    case 'crm:prospects':
      return {
        title: 'Pipeline Properti',
        subtitle: 'Kelola prospek jual beli properti (Interest, Negosiasi, Follow Up, Approve, Reject)',
      };
    case 'crm:customers':
      return {
        title: 'Customer Perusahaan B2B',
        subtitle: 'Daftar perusahaan B2B resmi, tingkatan loyalitas (Reguler–Gold), dan riwayat pembelian',
      };
    case 'crm:followups':
      return {
        title: 'Jadwal Tim',
        subtitle: 'Agenda survey lapangan, presentasi feasibility, dan follow-up tenggat',
      };
    case 'crm:analytics':
      return {
        title: 'Analitik Internal',
        subtitle: 'Visualisasi konversi pipeline, kontribusi konsultan, dan tren kontrak',
      };
    case 'crm:kpi_dashboard':
      return {
        title: 'Dashboard KPI CRM',
        subtitle: '6 KPI utama CRM dengan rumus sederhana dari data transaksi aktual',
      };
    case 'crm:location_trends':
      return {
        title: 'Tren Pembelian per Lokasi',
        subtitle: 'Perilaku pembelian pelanggan, produk terlaris, frekuensi, dan retensi antarwilayah',
      };
    case 'crm:loyalty':
      return {
        title: 'Loyalitas & Diskon B2B',
        subtitle: 'Tingkatan loyalitas B2B Reguler (0%), Copper (3%), Silver (7%), Gold (15%) & riwayat pembelian',
      };
    case 'crm:engagement':
      return {
        title: 'Engagement Email & Website',
        subtitle: 'Kampanye email tersegmentasi, promo website, interaksi pelanggan, dan pelacakan UTM',
      };
    case 'crm:early_warning':
      return {
        title: 'Customer Early Warning System',
        subtitle: 'Deteksi dini risiko churn, penurunan frekuensi belanja, dan eskalasi keluhan pelanggan',
      };
    case 'crm:packages':
      return {
        title: 'Produk Furnitur',
        subtitle: 'Katalog furnitur Ruangrupa Living beserta harga, diskon, dan stok gudang',
      };
    case 'crm:studio3d':
      return {
        title: 'Studio 3D Furnitur',
        subtitle: 'Inspeksi model 3D komponen, simulasi finishing, dan showroom tata ruang Ruangrupa Living',
      };
    case 'crm:settings':
      return {
        title: 'Pengaturan Sistem',
        subtitle: 'Identitas Ruangrupa Living, efek Liquid Glass, dan sinkronisasi database CRM',
      };
  }
}

export default function MagnumAppShell({
  darkTheme,
  onToggleDarkTheme,
  glassConfig,
  onUpdateGlassConfig,
  onResetGlassConfig,
}: MagnumAppShellProps) {
  const t = darkTheme ? DARK_THEME : LIGHT_THEME;

  // Auth State
  const [authChecking, setAuthChecking] = useState(true);
  const [authUser, setAuthUser] = useState<AuthSessionUser | null>(null);
  const [loginId, setLoginId] = useState('A');
  const [loginPassword, setLoginPassword] = useState('internal');
  const [showPwd, setShowPwd] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // CRM DB State
  const [db, setDb] = useState<MagnumCrmDatabase>(() => loadCrmDb());
  const [dbLoading, setDbLoading] = useState(false);
  const syncTimerRef = useRef<number | null>(null);
  const [capturedUtm] = useState<UtmParams | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const utmSource = params.get('utm_source') || undefined;
    const utmMedium = params.get('utm_medium') || undefined;
    const utmCampaign = params.get('utm_campaign') || undefined;
    const utmContent = params.get('utm_content') || undefined;
    const utmTerm = params.get('utm_term') || undefined;
    if (!utmSource && !utmMedium && !utmCampaign && !utmContent && !utmTerm) return null;
    return {
      utm_source: utmSource,
      utm_medium: utmMedium,
      utm_campaign: utmCampaign,
      utm_content: utmContent,
      utm_term: utmTerm,
      landingPath: window.location.pathname,
      capturedAtMs: Date.now(),
    };
  });

  // Navigation & Website Chrome State
  const [activeNav, setActiveNav] = useState<NavKey>('crm:dashboard');
  const [selected3dProductId, setSelected3dProductId] = useState<number>(
    () => db.products[0]?.id || 1
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [feedbackModalOpen, setFeedbackModalOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [logoutAllDevices, setLogoutAllDevices] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const openCustomer3D = useCallback((productId: number) => {
    setSelected3dProductId(productId);
    setActiveNav('customer:studio3d');
  }, []);

  const openInternal3D = useCallback((productId: number) => {
    setSelected3dProductId(productId);
    setActiveNav('crm:studio3d');
  }, []);

  // Shopping Cart State (Customer Storefront)
  const [cartItems, setCartItems] = useState<CartItem[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(CART_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((i) => Number(i?.productId) > 0 && Number(i?.qty) > 0)
        : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
    } catch {
      // ignore storage quota errors
    }
  }, [cartItems]);

  const totalCartQty = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.qty, 0),
    [cartItems]
  );

  // Furniture Catalog Management State
  const [pkgSearch, setPkgSearch] = useState('');
  const [pkgCategory, setPkgCategory] = useState('ALL');
  const [editingPkg, setEditingPkg] = useState<StoreProduct | null>(null);
  const [pkgModalOpen, setPkgModalOpen] = useState(false);
  const [pkgConfirmDeleteId, setPkgConfirmDeleteId] = useState<number | null>(null);
  const [pkgForm, setPkgForm] = useState({
    sku: '',
    name: '',
    category: 'Rak & Penyimpanan',
    flavor: 'Finishing Natural',
    description: '',
    price: '1490000',
    stock: '10',
    promoDiscount: '0',
    promoLabel: '',
    image: '',
    isFeatured: true,
  });

  // Settings State
  const [settingsForm, setSettingsForm] = useState(() => db.settings);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [resettingDb, setResettingDb] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  const handleAddToCart = useCallback(
    (product: StoreProduct, qty = 1) => {
      if (product.stock <= 0) {
        showToast(`Stok ${product.name} sedang habis.`);
        return;
      }
      setCartItems((prev) => {
        const existing = prev.find((i) => i.productId === product.id);
        const currentQty = existing ? existing.qty : 0;
        const nextQty = Math.min(product.stock, currentQty + Math.max(1, qty));
        if (existing) {
          return prev.map((i) => (i.productId === product.id ? { ...i, qty: nextQty } : i));
        }
        return [...prev, { productId: product.id, qty: nextQty }];
      });
      showToast(`${product.name} ditambahkan ke keranjang.`);
    },
    [showToast]
  );

  const handleUpdateCartQty = useCallback((productId: number, qty: number) => {
    if (qty <= 0) {
      setCartItems((prev) => prev.filter((i) => i.productId !== productId));
      return;
    }
    setCartItems((prev) =>
      prev.map((i) => (i.productId === productId ? { ...i, qty } : i))
    );
  }, []);

  const handleRemoveCartItem = useCallback(
    (productId: number) => {
      setCartItems((prev) => prev.filter((i) => i.productId !== productId));
      showToast('Produk dihapus dari keranjang.');
    },
    [showToast]
  );

  const handleClearCart = useCallback(() => {
    setCartItems([]);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const timer = window.setTimeout(() => setToastMsg(null), 3400);
    return () => window.clearTimeout(timer);
  }, [toastMsg]);

  useEffect(() => {
    setSettingsForm(db.settings);
  }, [db.settings]);

  const hydrateInternalCrm = useCallback(async () => {
    setDbLoading(true);
    try {
      const res = await apiClient.getInternalCrmDb();
      if (res?.db) {
        setDb(res.db);
        saveCrmDb(res.db);
      }
    } catch {
      const fallback = loadCrmDb();
      setDb(fallback);
    } finally {
      setDbLoading(false);
    }
  }, []);

  // Bootstrap session on initial mount
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const me = await apiClient.getMe();
        if (!active) return;
        setMemoryAuthToken(me.token);
        setAuthUser(me.user);
        if (me.user.role === 'customer') {
          setActiveNav('customer:catalog');
        } else if (me.user.role === 'admin') {
          setActiveNav('admin:sales');
          await hydrateInternalCrm();
        } else {
          setActiveNav('crm:dashboard');
          await hydrateInternalCrm();
        }
      } catch {
        setMemoryAuthToken(null);
      } finally {
        if (active) setAuthChecking(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [hydrateInternalCrm]);

  // Persist DB mutations both locally & to backend (debounced)
  const commitDbUpdate = useCallback(
    (updater: (prev: MagnumCrmDatabase) => MagnumCrmDatabase, immediateSync = false) => {
      setDb((prev) => {
        const next = updater(prev);
        const syncedNotifs = syncClientWorkNotifications(
          next.workSchedules,
          next.workNotifications
        );
        const finalized: MagnumCrmDatabase = {
          ...next,
          workNotifications: syncedNotifs,
        };
        saveCrmDb(finalized);

        if (syncTimerRef.current) {
          window.clearTimeout(syncTimerRef.current);
          syncTimerRef.current = null;
        }
        const push = () => {
          apiClient.syncInternalCrmDb(finalized).catch(() => {
            // Keep local cache if offline/transient error
          });
        };
        if (immediateSync) {
          push();
        } else {
          syncTimerRef.current = window.setTimeout(push, 350);
        }
        return finalized;
      });
    },
    []
  );

  // Overdue work schedules badge count
  const overdueSchedulesCount = useMemo(() => {
    const now = Date.now();
    return db.workSchedules.filter((s) => s.status !== 'Selesai' && now > s.deadlineMs).length;
  }, [db.workSchedules]);

  const internalStaffUsers = useMemo<InternalStaffUserOption[]>(() => {
    const staffFromUsers = db.users
      .filter((u) => u.role === 'staff' && u.status === 'Active')
      .map((u) => ({
        identifier: u.identifier,
        fullName: u.fullName,
        department: u.department,
      }));
    if (staffFromUsers.length > 0) return staffFromUsers;
    return INITIAL_DB.users
      .filter((u) => u.role === 'staff')
      .map((u) => ({
        identifier: u.identifier,
        fullName: u.fullName,
        department: u.department,
      }));
  }, [db.users]);

  // Auth Handlers
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!loginId.trim() || !loginPassword) {
      setAuthError('Masukkan username dan kata sandi Anda.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await apiClient.login({
        identifier: loginId.trim(),
        password: loginPassword,
      });
      setMemoryAuthToken(res.token);
      setAuthUser(res.user);
      setLoginPassword('');
      if (res.user.role === 'customer') {
        setActiveNav('customer:catalog');
      } else if (res.user.role === 'admin') {
        setActiveNav('admin:sales');
        await hydrateInternalCrm();
      } else {
        setActiveNav('crm:dashboard');
        await hydrateInternalCrm();
      }
      showToast(`Selamat datang, ${res.user.fullName}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk ke sistem.';
      setAuthError(msg);
    } finally {
      setAuthBusy(false);
    }
  };

  useEffect(() => {
    if (!accountMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAccountMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [accountMenuOpen]);

  const openLogoutModal = useCallback(() => {
    setAccountMenuOpen(false);
    setLogoutAllDevices(false);
    setLogoutModalOpen(true);
  }, []);

  const handleLogout = async (allDevices = false) => {
    setLoggingOut(true);
    if (syncTimerRef.current) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    try {
      await apiClient.logout(allDevices);
    } catch {
      // ignore logout error and clear local session state
    } finally {
      setLoggingOut(false);
    }
    setMemoryAuthToken(null);
    setAuthUser(null);
    setAccountMenuOpen(false);
    setLogoutModalOpen(false);
    setLogoutAllDevices(false);
    setMobileDrawerOpen(false);
    setLoginPassword('');
    showToast(
      allDevices
        ? 'Berhasil log out akun dan mengakhiri seluruh sesi perangkat lain.'
        : 'Anda telah berhasil log out dari akun.'
    );
  };

  // CRM Mutation Callbacks
  const handleDbSynced = useCallback((nextDb: MagnumCrmDatabase) => {
    setDb(nextDb);
    saveCrmDb(nextDb);
  }, []);

  const handleSaveDraft = useCallback(
    (draft: B2bCompanyDraft | null) => {
      commitDbUpdate((prev) => ({ ...prev, b2bDraft: draft }));
    },
    [commitDbUpdate]
  );

  const handleAddCompany = useCallback(
    (
      companyInput: Omit<B2bCompany, 'id' | 'createdAt' | 'activities'>,
      initialSchedule?: InitialCompanyScheduleInput
    ) => {
      const nowMs = Date.now();
      const todayLabel = formatTodayIndo();
      commitDbUpdate((prev) => {
        const nextCompanyId = prev.b2bCompanies.reduce((m, c) => Math.max(m, c.id), 0) + 1;
        const newCompany: B2bCompany = {
          ...companyInput,
          id: nextCompanyId,
          createdAt: todayLabel,
          createdAtMs: nowMs,
          activities: [
            {
              id: 1,
              activityType: 'Communication',
              channel: 'CRM',
              summary: 'Registrasi Prospek Perusahaan Baru',
              detail:
                companyInput.initialCommunicationNote ||
                `Prospek ${companyInput.ptName} didaftarkan oleh ${companyInput.assignedStaff}.`,
              isFollowUpDone: true,
              createdBy: authUser?.identifier || companyInput.assignedStaff || 'System',
              createdAt: todayLabel,
            },
          ],
          orders: companyInput.orders ?? [],
        };

        let nextSchedules = prev.workSchedules;
        if (initialSchedule && initialSchedule.activityTitle.trim()) {
          const nextSchedId = prev.workSchedules.reduce((m, s) => Math.max(m, s.id), 0) + 1;
          const picUser = internalStaffUsers.find(
            (u) => u.identifier === initialSchedule.picUsername
          );
          const schedItem: WorkScheduleItem = {
            id: nextSchedId,
            scheduleCode: `SCH-${String(nextSchedId).padStart(3, '0')}`,
            companyId: nextCompanyId,
            ptName: newCompany.ptName,
            brandName: newCompany.brandName,
            industry: newCompany.industry,
            city: newCompany.city,
            companyPicName: newCompany.pics[0]?.fullName || '',
            companyPicPhone: newCompany.pics[0]?.whatsappPhone || '',
            picUsername: initialSchedule.picUsername,
            picFullName: picUser?.fullName || `Karyawan ${initialSchedule.picUsername}`,
            activityTitle: initialSchedule.activityTitle.trim(),
            notes: initialSchedule.notes.trim(),
            scheduledDate: initialSchedule.scheduledDate,
            dueDate: initialSchedule.dueDate,
            dueTime: initialSchedule.dueTime,
            deadlineMs: computeDeadlineMsFromIso(
              initialSchedule.dueDate,
              initialSchedule.dueTime
            ),
            status: 'Terjadwal',
            completedAt: '',
            completedAtMs: null,
            createdBy: authUser?.identifier || 'System',
            createdAt: todayLabel,
            createdAtMs: nowMs,
          };
          nextSchedules = [schedItem, ...prev.workSchedules];
        }

        return {
          ...prev,
          b2bCompanies: [newCompany, ...prev.b2bCompanies],
          workSchedules: nextSchedules,
          b2bDraft: null,
        };
      }, true);
    },
    [authUser?.identifier, commitDbUpdate, internalStaffUsers]
  );

  const handleUpdateCompany = useCallback(
    (id: number, updated: Partial<B2bCompany>) => {
      commitDbUpdate((prev) => ({
        ...prev,
        b2bCompanies: prev.b2bCompanies.map((c) => (c.id === id ? { ...c, ...updated } : c)),
      }));
    },
    [commitDbUpdate]
  );

  const handleConvertToCustomer = useCallback(
    (id: number, approvedAtIso?: string) => {
      const nowMs = Date.now();
      const todayLabel = formatTodayIndo();
      const approvedIso = approvedAtIso || new Date(nowMs).toISOString().slice(0, 10);
      const parsedApprovedMs = Date.parse(`${approvedIso}T10:00:00+07:00`);
      const approvedMs = Number.isFinite(parsedApprovedMs) ? parsedApprovedMs : nowMs;
      const actor = authUser?.identifier || 'Admin';

      commitDbUpdate((prev) => ({
        ...prev,
        b2bCompanies: prev.b2bCompanies.map((c) => {
          if (c.id !== id) return c;
          const nextActId = c.activities.reduce((m, a) => Math.max(m, a.id), 0) + 1;
          const paidCount = (c.orders || []).filter((o) => isCompletedPaidOrder(o)).length;
          const tierInfo = getB2bLoyaltyTier(paidCount, prev.loyaltyConfig);
          return {
            ...c,
            isCustomer: true,
            prospectStatus: 'Approve',
            completedPurchaseCount: paidCount,
            loyaltyTier: tierInfo.tier,
            loyaltyDiscountPercent: tierInfo.discountPercent,
            approvedAt: approvedIso,
            approvedAtMs: approvedMs,
            convertedAt: todayLabel,
            convertedBy: actor,
            activities: [
              {
                id: nextActId,
                activityType: 'Audit',
                channel: 'CRM',
                summary: 'Approve Menjadi Customer Perusahaan B2B Resmi',
                detail: `Disetujui per tanggal ${approvedIso} oleh ${actor}.`,
                isFollowUpDone: true,
                createdBy: actor,
                createdAt: todayLabel,
              },
              ...c.activities,
            ],
          };
        }),
      }), true);
    },
    [authUser?.identifier, commitDbUpdate]
  );

  const handleAddActivity = useCallback(
    (companyId: number, activity: Omit<B2bActivity, 'id' | 'createdAt'>) => {
      const todayLabel = formatTodayIndo();
      commitDbUpdate((prev) => ({
        ...prev,
        b2bCompanies: prev.b2bCompanies.map((c) => {
          if (c.id !== companyId) return c;
          const nextId = c.activities.reduce((m, a) => Math.max(m, a.id), 0) + 1;
          return {
            ...c,
            activities: [
              {
                ...activity,
                id: nextId,
                createdAt: todayLabel,
              },
              ...c.activities,
            ],
          };
        }),
      }));
    },
    [commitDbUpdate]
  );

  const handleToggleFollowUp = useCallback(
    (companyId: number, activityId: number, done: boolean) => {
      commitDbUpdate((prev) => ({
        ...prev,
        b2bCompanies: prev.b2bCompanies.map((c) => {
          if (c.id !== companyId) return c;
          return {
            ...c,
            activities: c.activities.map((a) =>
              a.id === activityId ? { ...a, isFollowUpDone: done } : a
            ),
          };
        }),
      }));
    },
    [commitDbUpdate]
  );

  const handleAddWorkSchedule = useCallback(
    (payload: NewWorkSchedulePayload) => {
      const nowMs = Date.now();
      const todayLabel = formatTodayIndo();
      commitDbUpdate((prev) => {
        const company = prev.b2bCompanies.find((c) => c.id === payload.companyId);
        if (!company) return prev;
        const picUser = internalStaffUsers.find((u) => u.identifier === payload.picUsername);
        const nextId = prev.workSchedules.reduce((m, s) => Math.max(m, s.id), 0) + 1;
        const item: WorkScheduleItem = {
          id: nextId,
          scheduleCode: `SCH-${String(nextId).padStart(3, '0')}`,
          companyId: company.id,
          ptName: company.ptName,
          brandName: company.brandName,
          industry: company.industry,
          city: company.city,
          companyPicName: company.pics[0]?.fullName || '',
          companyPicPhone: company.pics[0]?.whatsappPhone || '',
          picUsername: payload.picUsername,
          picFullName: picUser?.fullName || `Karyawan ${payload.picUsername}`,
          activityTitle: payload.activityTitle.trim(),
          notes: payload.notes.trim(),
          scheduledDate: payload.scheduledDate,
          dueDate: payload.dueDate,
          dueTime: payload.dueTime,
          deadlineMs: computeDeadlineMsFromIso(payload.dueDate, payload.dueTime),
          status: 'Terjadwal',
          completedAt: '',
          completedAtMs: null,
          createdBy: authUser?.identifier || 'System',
          createdAt: todayLabel,
          createdAtMs: nowMs,
        };
        return {
          ...prev,
          workSchedules: [item, ...prev.workSchedules],
        };
      }, true);
    },
    [authUser?.identifier, commitDbUpdate, internalStaffUsers]
  );

  const handleToggleWorkSchedule = useCallback(
    (scheduleId: number, done: boolean) => {
      const nowMs = Date.now();
      const todayLabel = formatTodayIndo();
      commitDbUpdate((prev) => ({
        ...prev,
        workSchedules: prev.workSchedules.map((s) =>
          s.id === scheduleId
            ? {
                ...s,
                status: done ? 'Selesai' : 'Terjadwal',
                completedAt: done ? todayLabel : '',
                completedAtMs: done ? nowMs : null,
              }
            : s
        ),
      }), true);
    },
    [commitDbUpdate]
  );

  const handleAddB2bOrder = useCallback(
    (
      companyId: number,
      order: Omit<B2bCompanyOrder, 'id' | 'orderNumber' | 'createdAt' | 'orderDateMs'>
    ) => {
      const todayLabel = formatTodayIndo();
      commitDbUpdate((prev) => {
        const company = prev.b2bCompanies.find((c) => c.id === companyId);
        if (!company || !company.isCustomer) return prev;
        const existingOrders = company.orders ?? [];
        const completedBefore = existingOrders.filter((o) => isCompletedPaidOrder(o)).length;
        const tierAtOrder = getB2bLoyaltyTier(completedBefore, prev.loyaltyConfig);

        // Enforce B2B-only loyalty discount & anti-double-discount guarantee
        const gross = Math.max(0, Math.round(order.grossAmountIdr || 0));
        const requestedPct = order.loyaltyDiscountApplied
          ? tierAtOrder.discountPercent
          : Math.max(0, Math.min(100, Number(order.discountPercent) || 0));
        const effectivePct =
          tierAtOrder.discountPercent > 0
            ? tierAtOrder.discountPercent
            : requestedPct;
        const pricing = calculateB2bDiscountPricing({
          grossAmountIdr: gross,
          isCustomer: company.isCustomer,
          discountPercent: effectivePct,
          alreadyDiscounted: false,
        });

        const nextOrderId = existingOrders.reduce((m, o) => Math.max(m, o.id), 0) + 1;
        const parsedDateMs = Date.parse(`${order.orderDate}T10:00:00+07:00`);
        const orderDateMs = Number.isFinite(parsedDateMs) ? parsedDateMs : Date.now();
        const orderNumber = `ORD-2026-${String(companyId).padStart(2, '0')}${String(
          nextOrderId
        ).padStart(2, '0')}`;
        const createdOrder: B2bCompanyOrder = {
          ...order,
          id: nextOrderId,
          orderNumber,
          grossAmountIdr: pricing.grossAmountIdr,
          discountPercent: pricing.discountPercent,
          discountFixedIdr: pricing.discountAmountIdr,
          netAmountIdr: pricing.netAmountIdr,
          loyaltyTierAtOrder: tierAtOrder.tier,
          loyaltyDiscountApplied: pricing.loyaltyDiscountApplied,
          orderDateMs,
          createdAt: todayLabel,
        };
        const nextOrders = [createdOrder, ...existingOrders];
        const nextCompletedCount = nextOrders.filter((o) => isCompletedPaidOrder(o)).length;
        const nextTierInfo = getB2bLoyaltyTier(nextCompletedCount, prev.loyaltyConfig);

        const updatedProducts = prev.products.map((p) =>
          p.id === order.productId && isCompletedPaidOrder(createdOrder)
            ? { ...p, totalSold: p.totalSold + order.qty }
            : p
        );

        return {
          ...prev,
          products: updatedProducts,
          b2bCompanies: prev.b2bCompanies.map((c) =>
            c.id === companyId
              ? {
                  ...c,
                  orders: nextOrders,
                  completedPurchaseCount: nextCompletedCount,
                  loyaltyTier: nextTierInfo.tier,
                  loyaltyDiscountPercent: nextTierInfo.discountPercent,
                }
              : c
          ),
        };
      }, true);
    },
    [commitDbUpdate]
  );

  const handleApplyCompanyDiscount = useCallback(
    (
      companyId: number,
      payload: {
        discountPercent: number;
        discountFixedIdr: number;
        discountCode: string;
        discountNote: string;
        discountedValueIdr: number;
      }
    ) => {
      commitDbUpdate((prev) => ({
        ...prev,
        b2bCompanies: prev.b2bCompanies.map((c) =>
          c.id === companyId
            ? {
                ...c,
                discountPercent: payload.discountPercent,
                discountFixedIdr: payload.discountFixedIdr,
                discountCode: payload.discountCode,
                discountNote: payload.discountNote,
                discountedValueIdr: payload.discountedValueIdr,
              }
            : c
        ),
      }), true);
    },
    [commitDbUpdate]
  );

  const handleClearCompanyDiscount = useCallback(
    (companyId: number) => {
      commitDbUpdate((prev) => ({
        ...prev,
        b2bCompanies: prev.b2bCompanies.map((c) =>
          c.id === companyId
            ? {
                ...c,
                discountPercent: 0,
                discountFixedIdr: 0,
                discountCode: '',
                discountNote: '',
                discountedValueIdr: c.estimatedValueIdr,
              }
            : c
        ),
      }), true);
    },
    [commitDbUpdate]
  );

  // Package Modal Handlers
  const packageCategories = useMemo(
    () => ['ALL', ...Array.from(new Set(db.products.map((p) => p.category)))],
    [db.products]
  );

  const filteredPackages = useMemo(() => {
    const q = pkgSearch.trim().toLowerCase();
    return db.products.filter((p) => {
      if (pkgCategory !== 'ALL' && p.category !== pkgCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      );
    });
  }, [db.products, pkgCategory, pkgSearch]);

  const openNewPackageModal = () => {
    setEditingPkg(null);
    setPkgForm({
      sku: `RRL-FR-${String(db.products.length + 1).padStart(2, '0')}`,
      name: '',
      category: 'Rak & Penyimpanan',
      flavor: 'Finishing Natural',
      description: '',
      price: '1490000',
      stock: '10',
      promoDiscount: '0',
      promoLabel: '',
      image: '/assets/furniture/rak-raka.jpg',
      isFeatured: true,
    });
    setPkgModalOpen(true);
  };

  const openEditPackageModal = (pkg: StoreProduct) => {
    setEditingPkg(pkg);
    setPkgForm({
      sku: pkg.sku,
      name: pkg.name,
      category: pkg.category,
      flavor: pkg.flavor,
      description: pkg.description,
      price: String(pkg.price),
      stock: String(pkg.stock),
      promoDiscount: String(pkg.promoDiscount),
      promoLabel: pkg.promoLabel || '',
      image: pkg.image || '',
      isFeatured: pkg.isFeatured,
    });
    setPkgModalOpen(true);
  };

  const handleSavePackage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pkgForm.name.trim() || !pkgForm.sku.trim()) {
      showToast('Kode SKU dan nama produk furnitur wajib diisi.');
      return;
    }
    const price = Math.max(0, Number(pkgForm.price) || 0);
    const stock = Math.max(0, Number(pkgForm.stock) || 0);
    const promoDiscount = Math.min(80, Math.max(0, Number(pkgForm.promoDiscount) || 0));

    commitDbUpdate((prev) => {
      if (editingPkg) {
        return {
          ...prev,
          products: prev.products.map((p) =>
            p.id === editingPkg.id
              ? {
                  ...p,
                  sku: pkgForm.sku.trim().toUpperCase(),
                  name: pkgForm.name.trim(),
                  modelName: pkgForm.sku.trim().toUpperCase(),
                  officialTitle: pkgForm.name.trim(),
                  category: pkgForm.category.trim(),
                  flavor: pkgForm.flavor.trim() || 'Finishing Natural',
                  description: pkgForm.description.trim(),
                  price,
                  stock,
                  promoDiscount,
                  promoLabel: pkgForm.promoLabel.trim() || undefined,
                  image: pkgForm.image.trim() || p.image,
                  isFeatured: pkgForm.isFeatured,
                }
              : p
          ),
        };
      }
      const nextId = prev.products.reduce((m, p) => Math.max(m, p.id), 0) + 1;
      const newProduct: StoreProduct = {
        id: nextId,
        sku: pkgForm.sku.trim().toUpperCase(),
        modelName: pkgForm.sku.trim().toUpperCase(),
        officialTitle: pkgForm.name.trim(),
        name: pkgForm.name.trim(),
        category: pkgForm.category.trim(),
        flavor: pkgForm.flavor.trim() || 'Finishing Natural',
        description: pkgForm.description.trim(),
        price,
        stock,
        isFeatured: pkgForm.isFeatured,
        totalSold: 0,
        promoDiscount,
        promoLabel: pkgForm.promoLabel.trim() || undefined,
        image: pkgForm.image.trim() || '/assets/furniture/rak-raka.jpg',
      };
      return {
        ...prev,
        products: [newProduct, ...prev.products],
      };
    }, true);

    setPkgModalOpen(false);
    showToast(editingPkg ? 'Produk furnitur diperbarui.' : 'Produk furnitur baru ditambahkan.');
  };

  const handleAdjustProductStock = (productId: number, delta: number) => {
    commitDbUpdate(
      (prev) => ({
        ...prev,
        products: prev.products.map((p) =>
          p.id === productId ? { ...p, stock: Math.max(0, p.stock + delta) } : p
        ),
      }),
      true
    );
  };

  const handleDeletePackage = (id: number) => {
    commitDbUpdate((prev) => ({
      ...prev,
      products: prev.products.filter((p) => p.id !== id),
    }), true);
    setPkgConfirmDeleteId(null);
    showToast('Produk furnitur dihapus.');
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    commitDbUpdate(
      (prev) => ({
        ...prev,
        settings: { ...settingsForm },
      }),
      true
    );
    showToast('Pengaturan perusahaan berhasil disimpan.');
  };

  const handleResetDemoDatabase = async () => {
    setResettingDb(true);
    try {
      const res = await apiClient.resetInternalCrmDb();
      setDb(res.db);
      saveCrmDb(res.db);
      showToast('Database CRM Ruangrupa Living dikembalikan ke data awal.');
    } catch {
      const fresh = resetCrmDb();
      setDb(fresh);
      showToast('Database lokal dikembalikan ke data awal.');
    } finally {
      setResettingDb(false);
      setConfirmResetOpen(false);
    }
  };

  // Determine Sidebar Menu Structure
  const isAdmin = authUser?.role === 'admin';
  const isCustomer = authUser?.role === 'customer';

  const earlyWarningAlertCount = useMemo(() => {
    const res = evaluateEarlyWarnings(db);
    return res.countsBySeverity.Critical + res.countsBySeverity.Warning;
  }, [db]);

  const sidebarGroups = useMemo(() => {
    type SidebarItem = {
      key: NavKey;
      label: string;
      badge?: number;
      renderIcon: (active: boolean) => React.ReactNode;
    };

    if (isCustomer) {
      const customerItems: SidebarItem[] = [
        {
          key: 'customer:catalog',
          label: 'Katalog Furnitur',
          renderIcon: () => <Package className="w-4 h-4 shrink-0" />,
        },
        {
          key: 'customer:studio3d',
          label: 'Studio 3D Furnitur',
          renderIcon: () => <Box className="w-4 h-4 shrink-0" />,
        },
        {
          key: 'customer:cart',
          label: 'Keranjang Belanja',
          badge: totalCartQty > 0 ? totalCartQty : undefined,
          renderIcon: () => <ShoppingCart className="w-4 h-4 shrink-0" />,
        },
        {
          key: 'customer:orders',
          label: 'Pesanan Saya',
          renderIcon: () => <ShoppingBag className="w-4 h-4 shrink-0" />,
        },
        {
          key: 'customer:promos',
          label: 'Promo & Diskon',
          renderIcon: () => <Tag className="w-4 h-4 shrink-0" />,
        },
        {
          key: 'customer:surveys',
          label: 'Survei Kepuasan',
          renderIcon: () => <MessageSquareHeart className="w-4 h-4 shrink-0" />,
        },
        {
          key: 'customer:complaints',
          label: 'Bantuan & Keluhan',
          renderIcon: () => <LifeBuoy className="w-4 h-4 shrink-0" />,
        },
      ];
      return [
        {
          title: 'Toko Furnitur',
          items: customerItems,
        },
      ];
    }

    const adminGroup: SidebarItem[] = [
      {
        key: 'admin:sales',
        label: 'Data Penjualan',
        renderIcon: (active) => (
          <CrmSalesIcon className="w-4 h-4 shrink-0" active={active} variant="admin" />
        ),
      },
      {
        key: 'admin:employees',
        label: 'Akun Karyawan',
        renderIcon: (active) => (
          <CrmCustomersIcon className="w-4 h-4 shrink-0" active={active} variant="admin" />
        ),
      },
      {
        key: 'admin:performance',
        label: 'Performa Tim',
        renderIcon: () => <BarChart3 className="w-4 h-4 shrink-0" />,
      },
      {
        key: 'admin:work_notifs',
        label: 'Notif Pekerjaan',
        badge: overdueSchedulesCount > 0 ? overdueSchedulesCount : undefined,
        renderIcon: (active) => (
          <CrmWorkNotifIcon className="w-4 h-4 shrink-0" active={active} variant="admin" />
        ),
      },
      {
        key: 'admin:feedback',
        label: 'Masukan Anonim',
        renderIcon: () => <MessageSquareText className="w-4 h-4 shrink-0" />,
      },
    ];

    const crmGroup: {
      key: NavKey;
      label: string;
      badge?: number;
      renderIcon: (active: boolean) => React.ReactNode;
    }[] = [
      {
        key: 'crm:dashboard',
        label: 'Dashboard CRM',
        renderIcon: (active) => (
          <CrmB2bIcon className="w-4 h-4 shrink-0" active={active} variant={isAdmin ? 'admin' : 'staff'} />
        ),
      },
      {
        key: 'crm:prospects',
        label: 'Prospek Perusahaan',
        renderIcon: () => <Building2 className="w-4 h-4 shrink-0" />,
      },
      {
        key: 'crm:customers',
        label: 'Klien Resmi',
        renderIcon: () => <CheckCircle2 className="w-4 h-4 shrink-0" />,
      },
      {
        key: 'crm:followups',
        label: 'Jadwal Tim',
        badge: overdueSchedulesCount > 0 ? overdueSchedulesCount : undefined,
        renderIcon: (active) => (
          <CrmScheduleIcon className="w-4 h-4 shrink-0" active={active} variant={isAdmin ? 'admin' : 'staff'} />
        ),
      },
      {
        key: 'crm:analytics',
        label: 'Analitik',
        renderIcon: (active) => (
          <CrmAnalyticsIcon className="w-4 h-4 shrink-0" active={active} variant={isAdmin ? 'admin' : 'staff'} />
        ),
      },
      {
        key: 'crm:packages',
        label: 'Produk Furnitur',
        renderIcon: (active) => (
          <CrmProductsIcon className="w-4 h-4 shrink-0" active={active} variant={isAdmin ? 'admin' : 'staff'} />
        ),
      },
      {
        key: 'crm:studio3d',
        label: 'Studio 3D Furnitur',
        renderIcon: () => <Box className="w-4 h-4 shrink-0" />,
      },
      {
        key: 'crm:settings',
        label: 'Pengaturan',
        renderIcon: (active) => (
          <CrmSettingsIcon className="w-4 h-4 shrink-0" active={active} variant={isAdmin ? 'admin' : 'staff'} />
        ),
      },
    ];

    const kpiGroup: {
      key: NavKey;
      label: string;
      badge?: number;
      renderIcon: (active: boolean) => React.ReactNode;
    }[] = [
      {
        key: 'crm:kpi_dashboard',
        label: 'Dashboard KPI CRM',
        renderIcon: () => <BarChart3 className="w-4 h-4 shrink-0" />,
      },
      {
        key: 'crm:location_trends',
        label: 'Tren Lokasi',
        renderIcon: () => <MapPin className="w-4 h-4 shrink-0" />,
      },
      {
        key: 'crm:loyalty',
        label: 'Loyalitas & Diskon',
        renderIcon: () => <Award className="w-4 h-4 shrink-0" />,
      },
      {
        key: 'crm:engagement',
        label: 'Email & Website',
        renderIcon: () => (
          <div className="relative flex items-center justify-center">
            <Mail className="w-4 h-4 shrink-0" />
            <Globe className="w-2.5 h-2.5 -ml-1 mt-1.5 shrink-0 opacity-80" />
          </div>
        ),
      },
      {
        key: 'crm:early_warning',
        label: 'Early Warning',
        badge: earlyWarningAlertCount > 0 ? earlyWarningAlertCount : undefined,
        renderIcon: () => <ShieldAlert className="w-4 h-4 shrink-0" />,
      },
    ];

    if (isAdmin) {
      return [
        { title: 'Eksekutif Admin', items: adminGroup },
        { title: 'KPI & Analitik CRM', items: kpiGroup },
        { title: 'Operasional', items: crmGroup },
      ];
    }
    return [
      { title: 'KPI & Analitik CRM', items: kpiGroup },
      { title: 'Konsultan Internal', items: crmGroup },
    ];
  }, [isAdmin, isCustomer, overdueSchedulesCount, earlyWarningAlertCount, totalCartQty]);

  // Checking Session Splash
  if (authChecking) {
    return (
      <div className="min-h-dvh w-full flex items-center justify-center p-6">
        <div
          className={`rounded-2xl border ${t.border} ${t.surface} px-6 py-5 shadow-lg flex items-center gap-3`}
        >
          <RefreshCw className="w-5 h-5 animate-spin text-[#9A6B3F]" />
          <p className="text-sm font-extrabold">Memuat...</p>
        </div>
      </div>
    );
  }

  // ===========================================================================
  // 1. MINIMAL LOGIN VIEW (ONLY LOGIN MENU — ZERO EXTRA COPY OR IMAGES)
  // ===========================================================================
  if (!authUser) {
    return (
      <div className="min-h-dvh w-full flex items-center justify-center p-4">
        <GlinCard variant="liquid" t={t} className="w-full max-w-sm p-6 shadow-md space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-lg font-extrabold tracking-tight">Login</h1>
            <button
              type="button"
              onClick={onToggleDarkTheme}
              className={`p-2 rounded-xl border ${t.border} ${t.surfaceVar} hover:border-[#9A6B3F] transition-colors`}
              aria-label={darkTheme ? 'Mode Terang' : 'Mode Gelap'}
            >
              {darkTheme ? (
                <Sun className="w-4 h-4 text-[#D6AE80]" />
              ) : (
                <Moon className="w-4 h-4 text-[#6E685F]" />
              )}
            </button>
          </div>

          {authError && (
            <div className="p-3 rounded-xl border border-red-600/35 bg-red-500/10 text-red-700 dark:text-red-300 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={handleLoginSubmit} className="space-y-3.5">
            <div className="flex flex-wrap gap-1.5">
              {QUICK_LOGIN_IDS.map((idOpt) => {
                const active = loginId.toLowerCase() === idOpt.toLowerCase();
                return (
                  <button
                    key={idOpt}
                    type="button"
                    onClick={() => {
                      const presetPwd =
                        idOpt === 'pelanggan'
                          ? 'pelanggan'
                          : idOpt === 'admin'
                          ? 'admin'
                          : 'internal';
                      setLoginId(idOpt);
                      setLoginPassword(presetPwd);
                      setAuthError(null);
                    }}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#2B2620] text-[#FAF8F4] border-[#9A6B3F]'
                        : `${t.border} ${t.surfaceVar} ${t.textSec} hover:border-[#9A6B3F]`
                    }`}
                  >
                    {idOpt}
                  </button>
                );
              })}
            </div>

            <div className="space-y-1">
              <label
                htmlFor="login-identifier"
                className={`block text-[11px] font-semibold ${t.textSec}`}
              >
                Username
              </label>
              <input
                id="login-identifier"
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                autoComplete="username"
                className={`w-full px-3.5 py-2.5 rounded-xl border ${t.border} ${t.inputBg} text-sm focus:outline-none focus:border-[#9A6B3F]`}
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="login-password"
                className={`block text-[11px] font-semibold ${t.textSec}`}
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPwd ? 'text' : 'password'}
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  autoComplete="current-password"
                  className={`w-full px-3.5 py-2.5 pr-10 rounded-xl border ${t.border} ${t.inputBg} text-sm focus:outline-none focus:border-[#9A6B3F]`}
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  className={`absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg ${t.textSec}`}
                  aria-label={showPwd ? 'Sembunyikan sandi' : 'Lihat sandi'}
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={authBusy}
              className="w-full py-2.5 px-4 rounded-xl bg-[#9A6B3F] hover:bg-[#825730] text-[#FAF8F4] text-sm font-extrabold shadow-sm transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {authBusy ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <UserCheck className="w-4 h-4" />
              )}
              {authBusy ? 'Memverifikasi...' : 'Masuk'}
            </button>
          </form>
        </GlinCard>
      </div>
    );
  }

  // ===========================================================================
  // 2. AUTHENTICATED WEBSITE SHELL WITH PERSISTENT LEFT ICON SIDEBAR
  // ===========================================================================
  const currentMeta = getSidebarMeta(activeNav);

  const renderSidebarContent = (compact: boolean) => (
    <div className="h-full flex flex-col justify-between overflow-hidden">
      {/* Brand Header */}
      <div className={`px-3.5 h-16 border-b ${t.border} flex items-center justify-between gap-2 shrink-0`}>
        <RuangrupaLogo compact={compact} tone={darkTheme ? 'dark' : 'light'} />
        <button
          type="button"
          onClick={() => setSidebarCollapsed((v) => !v)}
          className={`hidden lg:inline-flex p-1.5 rounded-lg border ${t.border} ${t.surfaceVar} ${t.textSec} hover:text-[#9A6B3F] transition-colors shrink-0`}
          aria-label={compact ? 'Perluas Sidebar' : 'Ciutkan Sidebar'}
          title={compact ? 'Perluas Sidebar' : 'Ciutkan Sidebar'}
        >
          {compact ? (
            <PanelLeftOpen className="w-4 h-4" />
          ) : (
            <PanelLeftClose className="w-4 h-4" />
          )}
        </button>
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(false)}
          className={`lg:hidden p-1.5 rounded-lg border ${t.border} ${t.surfaceVar}`}
          aria-label="Tutup Menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation Links with Left Icons */}
      <nav
        aria-label="Navigasi Workspace"
        className="flex-1 min-h-0 overflow-y-auto px-2.5 py-3 space-y-4"
      >
        {sidebarGroups.map((group) => (
          <div key={group.title} className="space-y-1">
            {!compact && (
              <p className={`px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider ${t.textSec}`}>
                {group.title}
              </p>
            )}
            <div className="space-y-1">
              {group.items.map((item) => {
                const isActive = activeNav === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    title={compact ? item.label : undefined}
                    onClick={() => {
                      setActiveNav(item.key);
                      setMobileDrawerOpen(false);
                    }}
                    className={`w-full flex items-center ${
                      compact ? 'justify-center px-2 py-2.5' : 'justify-between px-3 py-2'
                    } rounded-xl text-xs font-bold transition-all border ${
                      isActive
                        ? 'liquid-glass-nav-active'
                        : `liquid-glass-nav-idle ${t.textSec} hover:text-[#24211D] dark:hover:text-[#F5F1E8]`
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      {item.renderIcon(isActive)}
                      {!compact && <span className="truncate">{item.label}</span>}
                    </span>
                    {!compact && item.badge !== undefined && (
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono tabular-nums font-extrabold shrink-0 ${
                          isActive
                            ? 'bg-[#FAF8F4]/25 text-[#FAF8F4]'
                            : 'bg-red-500/15 text-red-700 dark:text-red-300'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        {/* Staff Anonymous Feedback Trigger in Sidebar */}
        {!isAdmin && !isCustomer && (
          <div className={`pt-2 border-t ${t.border}`}>
            <button
              type="button"
              title={compact ? 'Masukan Anonim' : undefined}
              onClick={() => {
                setFeedbackModalOpen(true);
                setMobileDrawerOpen(false);
              }}
              className={`w-full flex items-center ${
                compact ? 'justify-center px-2 py-2.5' : 'gap-2.5 px-3 py-2'
              } rounded-xl text-xs font-bold ${t.textSec} hover:bg-[#EFEAE0] dark:hover:bg-[#2E2922] hover:text-[#9A6B3F] transition-colors`}
            >
              <MessageSquarePlus className="w-4 h-4 shrink-0" />
              {!compact && <span className="truncate">Masukan Anonim</span>}
            </button>
          </div>
        )}
      </nav>

      {/* User & Logout Footer */}
      <div className={`p-3 border-t ${t.border} ${t.surfaceVar}/70 space-y-2.5 shrink-0`}>
        <div className={`flex items-center ${compact ? 'justify-center' : 'gap-2.5'}`}>
          <GlinAvatar name={authUser.fullName} variant={isAdmin ? 'glow' : 'matte'} size="sm" />
          {!compact && (
            <div className="min-w-0 flex-1">
              <p className="text-xs font-extrabold truncate">{authUser.fullName}</p>
              <p className={`text-[10px] truncate ${t.textSec}`}>
                {authUser.identifier} · {authUser.department || (isAdmin ? 'Executive' : isCustomer ? 'Pelanggan' : 'Tim Internal')}
              </p>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={openLogoutModal}
          title={compact ? 'Log Out Akun' : undefined}
          className={`w-full flex items-center justify-center gap-2 py-2 px-2.5 rounded-xl border ${t.border} ${t.surface} hover:border-red-500/50 hover:text-red-700 dark:hover:text-red-300 text-xs font-bold transition-colors`}
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" />
          {!compact && <span>Log Out Akun</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="h-dvh w-full flex overflow-hidden">
      {/* Desktop Persistent Left Liquid Glass Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 border-r ${t.border} liquid-glass-sidebar transition-[width] duration-200 ${
          sidebarCollapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {renderSidebarContent(sidebarCollapsed)}
      </aside>

      {/* Mobile Slide-Over Liquid Glass Sidebar Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside className={`relative z-10 w-72 max-w-[82vw] h-full border-r ${t.border} liquid-glass-sidebar shadow-2xl`}>
            {renderSidebarContent(false)}
          </aside>
        </div>
      )}

      {/* Right Website Content Column */}
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        {/* 1-Row Liquid Glass Website Header */}
        <header
          className={`h-16 shrink-0 border-b ${t.border} liquid-glass-header px-4 lg:px-6 flex items-center justify-between gap-3`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className={`lg:hidden p-2 rounded-xl border ${t.border} ${t.surfaceVar} shrink-0`}
              aria-label="Buka Menu Sidebar"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-extrabold tracking-tight truncate">
                  {currentMeta.title}
                </h1>
                {dbLoading && (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#9A6B3F] shrink-0" />
                )}
              </div>
              <p className={`text-[11px] truncate hidden sm:block ${t.textSec}`}>
                Ruangrupa Living · {currentMeta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isCustomer && (
              <button
                type="button"
                onClick={() => setActiveNav('customer:cart')}
                className={`px-3 py-1.5 rounded-xl border text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  activeNav === 'customer:cart'
                    ? 'bg-[#9A6B3F] text-[#FAF8F4] border-[#9A6B3F]'
                    : `${t.border} ${t.surfaceVar} hover:border-[#9A6B3F]`
                }`}
              >
                <ShoppingCart className="w-3.5 h-3.5" />
                <span>Keranjang</span>
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono tabular-nums ${
                    activeNav === 'customer:cart'
                      ? 'bg-[#FAF8F4]/25 text-[#FAF8F4]'
                      : 'bg-[#9A6B3F]/15 text-[#9A6B3F] dark:text-[#D6AE80]'
                  }`}
                >
                  {totalCartQty}
                </span>
              </button>
            )}

            {isAdmin && overdueSchedulesCount > 0 && activeNav !== 'admin:work_notifs' && (
              <button
                type="button"
                onClick={() => setActiveNav('admin:work_notifs')}
                className="px-2.5 py-1.5 rounded-xl border border-red-600/35 bg-red-500/10 text-red-700 dark:text-red-300 text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <CrmWorkNotifIcon className="w-3.5 h-3.5" variant="admin" />
                <span className="font-mono tabular-nums">{overdueSchedulesCount}</span>
                <span className="hidden sm:inline">Terlambat</span>
              </button>
            )}

            {!isAdmin && !isCustomer && (
              <button
                type="button"
                onClick={() => setFeedbackModalOpen(true)}
                className={`px-3 py-1.5 rounded-xl border ${t.border} ${t.surfaceVar} hover:border-[#9A6B3F] text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0`}
              >
                <MessageSquarePlus className="w-3.5 h-3.5 text-[#9A6B3F]" />
                <span className="hidden sm:inline">Masukan Anonim</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleDarkTheme}
              className={`p-2 rounded-xl border ${t.border} ${t.surfaceVar} hover:border-[#9A6B3F] transition-colors shrink-0`}
              aria-label={darkTheme ? 'Ubah ke Tema Cream' : 'Ubah ke Tema Gelap'}
              title={darkTheme ? 'Tema Cream (Terang)' : 'Tema Espresso (Gelap)'}
            >
              {darkTheme ? (
                <Sun className="w-4 h-4 text-[#D6AE80]" />
              ) : (
                <Moon className="w-4 h-4 text-[#6E685F]" />
              )}
            </button>

            {/* Account Menu & Log Out Control */}
            <div ref={accountMenuRef} className="relative flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setAccountMenuOpen((o) => !o)}
                className={`px-2 py-1 rounded-xl border ${t.border} ${t.surfaceVar} hover:border-[#9A6B3F] transition-colors flex items-center gap-2 max-w-[180px]`}
                aria-expanded={accountMenuOpen}
                aria-haspopup="menu"
                title="Informasi Akun & Sesi"
              >
                <GlinAvatar
                  name={authUser.fullName}
                  variant={isAdmin ? 'glow' : 'matte'}
                  size="sm"
                />
                <span className="hidden md:block text-left min-w-0">
                  <span className="block text-[11px] font-extrabold leading-tight truncate">
                    {authUser.fullName}
                  </span>
                  <span className={`block text-[9px] leading-tight truncate ${t.textSec}`}>
                    {authUser.identifier} ·{' '}
                    {isAdmin ? 'Admin' : isCustomer ? 'Pelanggan' : 'Staf'}
                  </span>
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                    accountMenuOpen ? 'rotate-180' : ''
                  } ${t.textSec}`}
                />
              </button>

              <button
                type="button"
                onClick={openLogoutModal}
                title="Log Out Akun"
                className={`px-2.5 py-2 rounded-xl border ${t.border} ${t.surfaceVar} hover:border-red-500/60 hover:bg-red-500/10 hover:text-red-700 dark:hover:text-red-300 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors`}
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Log Out</span>
              </button>

              {accountMenuOpen && (
                <div
                  role="menu"
                  className={`absolute right-0 top-[calc(100%+8px)] z-[75] w-64 rounded-2xl border ${t.border} ${t.surface} ${t.text} shadow-2xl p-3 space-y-2.5`}
                >
                  <div className="flex items-center gap-2.5 pb-2.5 border-b border-black/10 dark:border-white/10">
                    <GlinAvatar
                      name={authUser.fullName}
                      variant={isAdmin ? 'glow' : 'matte'}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-extrabold truncate">{authUser.fullName}</p>
                      <p className={`text-[10px] truncate ${t.textSec}`}>
                        @{authUser.identifier} · {authUser.email}
                      </p>
                      <span className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#9A6B3F]/15 text-[#9A6B3F] dark:text-[#D6AE80] text-[9px] font-bold">
                        <ShieldCheck className="w-2.5 h-2.5" />
                        {isAdmin
                          ? 'Administrator'
                          : isCustomer
                          ? 'Akun Pelanggan'
                          : authUser.department || 'Konsultan Internal'}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1 text-xs">
                    {isCustomer ? (
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          setActiveNav('customer:orders');
                        }}
                        className={`w-full px-2.5 py-2 rounded-xl text-left font-bold flex items-center gap-2 hover:bg-[#EFEAE0] dark:hover:bg-[#2E2922] transition-colors`}
                      >
                        <ShoppingBag className="w-3.5 h-3.5 text-[#9A6B3F]" />
                        Pesanan Saya
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          setActiveNav('crm:settings');
                        }}
                        className={`w-full px-2.5 py-2 rounded-xl text-left font-bold flex items-center gap-2 hover:bg-[#EFEAE0] dark:hover:bg-[#2E2922] transition-colors`}
                      >
                        <UserCheck className="w-3.5 h-3.5 text-[#9A6B3F]" />
                        Pengaturan Sistem
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={openLogoutModal}
                      className="w-full px-2.5 py-2 rounded-xl text-left font-extrabold text-red-700 dark:text-red-300 bg-red-500/10 hover:bg-red-500/20 flex items-center gap-2 transition-colors"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Log Out Akun
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Scrollable Workspace Area */}
        <main className="flex-1 min-w-0 overflow-y-auto p-4 lg:p-6">
          <div className="max-w-7xl mx-auto space-y-4">
            {/* CUSTOMER PORTAL MENU */}
            {isCustomer && (
              <CustomerPortalModule
                t={t}
                darkTheme={darkTheme}
                activeSection={
                  (activeNav.startsWith('customer:')
                    ? activeNav.replace('customer:', '')
                    : 'catalog') as CustomerSectionKey
                }
                selected3dProductId={selected3dProductId}
                onSelect3dProductId={setSelected3dProductId}
                onOpen3D={openCustomer3D}
                capturedUtm={capturedUtm}
                currentUser={authUser}
                cartItems={cartItems}
                onAddToCart={handleAddToCart}
                onUpdateCartQty={handleUpdateCartQty}
                onRemoveCartItem={handleRemoveCartItem}
                onClearCart={handleClearCart}
                onNavigateSection={(sec) => setActiveNav(`customer:${sec}` as NavKey)}
                onShowToast={showToast}
              />
            )}

            {/* ADMIN EXECUTIVE MODULES */}
            {!isCustomer && isAdmin && activeNav.startsWith('admin:') && (
              <AdminDashboard
                t={t}
                adminIdentifier={authUser.identifier}
                onShowToast={showToast}
                activeSection={activeNav.replace('admin:', '') as AdminSectionKey}
                onChangeSection={(sec) => setActiveNav(`admin:${sec}` as NavKey)}
                hideInternalTabs
              />
            )}

            {/* 5 CRM KPI & ANALYTICAL MODULES */}
            {!isCustomer && activeNav === 'crm:kpi_dashboard' && (
              <CrmKpiDashboardModule
                t={t}
                db={db}
                isAdmin={isAdmin}
                onDbUpdated={handleDbSynced}
                onShowToast={showToast}
              />
            )}
            {!isCustomer && activeNav === 'crm:location_trends' && (
              <CrmLocationTrendsModule t={t} db={db} />
            )}
            {!isCustomer && activeNav === 'crm:loyalty' && (
              <CrmLoyaltyModule
                t={t}
                db={db}
                isAdmin={isAdmin}
                onDbUpdated={handleDbSynced}
                onShowToast={showToast}
              />
            )}
            {!isCustomer && activeNav === 'crm:engagement' && (
              <CrmEngagementModule
                t={t}
                db={db}
                isAdmin={isAdmin}
                onDbUpdated={handleDbSynced}
                onShowToast={showToast}
              />
            )}
            {!isCustomer && activeNav === 'crm:early_warning' && (
              <CrmEarlyWarningModule
                t={t}
                db={db}
                isAdmin={isAdmin}
                onDbUpdated={handleDbSynced}
                onShowToast={showToast}
              />
            )}

            {/* CRM MODULES */}
            {!isCustomer &&
              (activeNav === 'crm:dashboard' ||
                activeNav === 'crm:prospects' ||
                activeNav === 'crm:customers' ||
                activeNav === 'crm:followups') && (
              <CrmB2bModule
                t={t}
                isAdmin={isAdmin}
                currentStaffId={authUser.identifier}
                internalStaffUsers={internalStaffUsers}
                companies={db.b2bCompanies}
                workSchedules={db.workSchedules}
                products={db.products}
                loyaltyConfig={db.loyaltyConfig}
                b2bDraft={db.b2bDraft}
                capturedUtm={capturedUtm}
                onDbUpdated={handleDbSynced}
                activeSubTab={
                  activeNav === 'crm:prospects'
                    ? 'prospects'
                    : activeNav === 'crm:customers'
                    ? 'customers'
                    : activeNav === 'crm:followups'
                    ? 'followups'
                    : 'dashboard'
                }
                onSaveDraft={handleSaveDraft}
                onAddCompany={handleAddCompany}
                onUpdateCompany={handleUpdateCompany}
                onConvertToCustomer={handleConvertToCustomer}
                onAddActivity={handleAddActivity}
                onToggleFollowUp={handleToggleFollowUp}
                onAddWorkSchedule={handleAddWorkSchedule}
                onToggleWorkSchedule={handleToggleWorkSchedule}
                onAddB2bOrder={handleAddB2bOrder}
                onApplyCompanyDiscount={handleApplyCompanyDiscount}
                onClearCompanyDiscount={handleClearCompanyDiscount}
                onShowToast={showToast}
              />
            )}

            {/* INTERNAL ANALYTICS */}
            {!isCustomer && activeNav === 'crm:analytics' && (
              <InternalAnalyticsDashboard
                t={t}
                userRole={authUser.role === 'admin' ? 'admin' : 'staff'}
                currentStaffId={authUser.identifier}
                db={db}
                onShowToast={showToast}
              />
            )}

            {/* FURNITURE PRODUCTS CATALOG */}
            {!isCustomer && activeNav === 'crm:packages' && (
              <div className="space-y-4">
                <GlinCard
                  variant="glass"
                  t={t}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex flex-wrap items-center gap-2 flex-1">
                    <div className="relative flex-1 min-w-[200px] max-w-sm">
                      <Search
                        className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${t.textSec}`}
                      />
                      <input
                        value={pkgSearch}
                        onChange={(e) => setPkgSearch(e.target.value)}
                        placeholder="Cari kode SKU atau nama furnitur..."
                        className={`w-full pl-9 pr-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs focus:outline-none focus:border-[#9A6B3F]`}
                      />
                    </div>
                    <select
                      value={pkgCategory}
                      onChange={(e) => setPkgCategory(e.target.value)}
                      className={`px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs focus:outline-none focus:border-[#9A6B3F]`}
                    >
                      {packageCategories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat === 'ALL' ? 'Semua Kategori Furnitur' : cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={openNewPackageModal}
                    className="px-3.5 py-2 rounded-xl bg-[#9A6B3F] hover:bg-[#825730] text-[#FAF8F4] text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    Tambah Produk Furnitur
                  </button>
                </GlinCard>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {filteredPackages.map((pkg) => {
                    const effectivePrice = getEffectivePrice(pkg);
                    const currentStock =
                      typeof pkg.stock === 'number'
                        ? pkg.stock
                        : getCuratedWarehouseStock(pkg.id);
                    const isDeleting = pkgConfirmDeleteId === pkg.id;
                    return (
                      <GlinCard
                        key={pkg.id}
                        variant="liquid"
                        spotlight
                        t={t}
                        className="overflow-hidden flex flex-col justify-between gap-3"
                      >
                        <div>
                          {pkg.image && (
                            <div className="aspect-[16/10] w-full overflow-hidden bg-[#EFEAE0] dark:bg-[#2E2922]">
                              <img
                                src={pkg.image}
                                alt={pkg.name}
                                loading="lazy"
                                className="w-full h-full object-cover"
                              />
                            </div>
                          )}
                          <div className="p-4 pb-0 space-y-2.5">
                            <div className="flex items-start justify-between gap-2">
                              <span
                                className={`px-2 py-0.5 rounded-lg border ${t.border} ${t.surfaceVar} text-[10px] font-mono font-bold ${t.primary}`}
                              >
                                {pkg.sku}
                              </span>
                              <div className="flex items-center gap-1.5">
                                {pkg.promoDiscount > 0 && (
                                  <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-600/35 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                                    -{pkg.promoDiscount}%
                                  </span>
                                )}
                                <span
                                  className={`px-2 py-0.5 rounded-lg border ${t.border} ${t.surfaceVar} text-[10px] font-semibold ${t.textSec}`}
                                >
                                  {pkg.category}
                                </span>
                              </div>
                            </div>

                            <div>
                              <h3 className="text-sm font-extrabold leading-snug">{pkg.name}</h3>
                              <p className={`text-[11px] font-medium mt-0.5 ${t.primary}`}>
                                {pkg.flavor}
                              </p>
                            </div>

                            <p className={`text-xs leading-relaxed ${t.textSec}`}>
                              {pkg.description}
                            </p>
                          </div>
                        </div>

                        <div className={`px-4 pb-4 pt-3 border-t ${t.border} space-y-2.5`}>
                          <div className="flex items-end justify-between gap-2">
                            <div>
                              <p className={`text-[10px] ${t.textSec}`}>Harga Produk</p>
                              <p className="text-sm font-extrabold font-mono tabular-nums">
                                {formatIdr(effectivePrice)}
                              </p>
                              {pkg.promoDiscount > 0 && (
                                <p className={`text-[10px] line-through font-mono ${t.textSec}`}>
                                  {formatIdr(pkg.price)}
                                </p>
                              )}
                            </div>
                            <div className="text-right space-y-1">
                              <p className={`text-[10px] ${t.textSec}`}>
                                Terjual {pkg.totalSold} unit
                              </p>
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleAdjustProductStock(pkg.id, -1)}
                                  className={`p-1 rounded-lg border ${t.border} ${t.surfaceVar} hover:border-[#9A6B3F]`}
                                  title="Kurangi Stok"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="px-1.5 text-xs font-bold font-mono tabular-nums">
                                  Stok {currentStock}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleAdjustProductStock(pkg.id, 1)}
                                  className={`p-1 rounded-lg border ${t.border} ${t.surfaceVar} hover:border-[#9A6B3F]`}
                                  title="Tambah Stok"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          </div>

                          {isDeleting ? (
                            <div className="flex items-center justify-between gap-2 p-2 rounded-xl border border-red-500/35 bg-red-500/10 text-[11px]">
                              <span className="font-bold text-red-700 dark:text-red-300">
                                Hapus produk ini?
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setPkgConfirmDeleteId(null)}
                                  className={`px-2 py-1 rounded-lg border ${t.border} ${t.surface} font-semibold`}
                                >
                                  Batal
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeletePackage(pkg.id)}
                                  className="px-2 py-1 rounded-lg bg-red-600 text-white font-bold"
                                >
                                  Hapus
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openInternal3D(pkg.id)}
                                className={`py-1.5 px-2.5 rounded-xl border ${t.border} ${t.surfaceVar} hover:border-[#9A6B3F] text-xs font-bold flex items-center justify-center gap-1`}
                                title="Inspeksi 3D Produk"
                              >
                                <Box className="w-3.5 h-3.5 text-[#9A6B3F]" />
                                3D
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditPackageModal(pkg)}
                                className={`flex-1 py-1.5 px-2.5 rounded-xl border ${t.border} ${t.surfaceVar} hover:border-[#9A6B3F] text-xs font-bold flex items-center justify-center gap-1.5`}
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => setPkgConfirmDeleteId(pkg.id)}
                                className={`py-1.5 px-2.5 rounded-xl border ${t.border} hover:border-red-500/50 hover:text-red-600 text-xs font-bold`}
                                aria-label="Hapus Produk"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </GlinCard>
                    );
                  })}
                </div>
              </div>
            )}

            {/* STUDIO 3D FURNITUR (INTERNAL) */}
            {!isCustomer && activeNav === 'crm:studio3d' && (
              <Furniture3DStudio
                t={t}
                darkTheme={darkTheme}
                products={db.products}
                initialProductId={selected3dProductId}
                onSelectProductId={setSelected3dProductId}
                showToast={showToast}
              />
            )}

            {/* SETTINGS */}
            {!isCustomer && activeNav === 'crm:settings' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <GlinCard variant="liquid" t={t} className="lg:col-span-7 p-5 space-y-4">
                  <div>
                    <h2 className="text-sm font-extrabold">Profil Perusahaan Ruangrupa Living</h2>
                    <p className={`text-xs mt-0.5 ${t.textSec}`}>
                      Informasi kontak resmi yang tampil pada katalog, resi pesanan, dan dokumen.
                    </p>
                  </div>

                  <form onSubmit={handleSaveSettings} className="space-y-3 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className={`block text-[11px] font-semibold ${t.textSec}`}>
                          Nama Perusahaan
                        </label>
                        <input
                          value={settingsForm.companyName}
                          onChange={(e) =>
                            setSettingsForm((s) => ({ ...s, companyName: e.target.value }))
                          }
                          className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs focus:outline-none focus:border-[#9A6B3F]`}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className={`block text-[11px] font-semibold ${t.textSec}`}>
                          Email Resmi
                        </label>
                        <input
                          value={settingsForm.email}
                          onChange={(e) =>
                            setSettingsForm((s) => ({ ...s, email: e.target.value }))
                          }
                          className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs focus:outline-none focus:border-[#9A6B3F]`}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className={`block text-[11px] font-semibold ${t.textSec}`}>
                          WhatsApp Hotline
                        </label>
                        <input
                          value={settingsForm.whatsapp}
                          onChange={(e) =>
                            setSettingsForm((s) => ({ ...s, whatsapp: e.target.value }))
                          }
                          className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs focus:outline-none focus:border-[#9A6B3F]`}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className={`block text-[11px] font-semibold ${t.textSec}`}>
                          Alamat Showroom &amp; Kantor
                        </label>
                        <input
                          value={settingsForm.address}
                          onChange={(e) =>
                            setSettingsForm((s) => ({ ...s, address: e.target.value }))
                          }
                          className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs focus:outline-none focus:border-[#9A6B3F]`}
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className={`block text-[11px] font-semibold ${t.textSec}`}>
                        Pengumuman Internal CRM
                      </label>
                      <textarea
                        rows={3}
                        value={settingsForm.announcement}
                        onChange={(e) =>
                          setSettingsForm((s) => ({ ...s, announcement: e.target.value }))
                        }
                        className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs focus:outline-none focus:border-[#9A6B3F]`}
                      />
                    </div>

                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-[#9A6B3F] hover:bg-[#825730] text-[#FAF8F4] text-xs font-extrabold inline-flex items-center gap-1.5"
                    >
                      <Save className="w-3.5 h-3.5" />
                      Simpan Pengaturan
                    </button>
                  </form>
                </GlinCard>

                <GlinCard variant="liquid" t={t} className="lg:col-span-5 p-5 space-y-4">
                  <div>
                    <h2 className="text-sm font-extrabold">Tampilan Liquid Glass &amp; Database</h2>
                    <p className={`text-xs mt-0.5 ${t.textSec}`}>
                      Atur efek kaca Liquid Glass pada menu kiri, tema palet, atau reset data demo.
                    </p>
                  </div>

                  <div className={`p-3.5 rounded-xl border ${t.border} ${t.surfaceVar} flex items-center justify-between gap-3`}>
                    <div>
                      <p className="text-xs font-bold">Palet Warna Workspace</p>
                      <p className={`text-[11px] ${t.textSec}`}>
                        {darkTheme ? 'Mode Espresso & Oak (Gelap)' : 'Mode Cream & Travertine (Terang)'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onToggleDarkTheme}
                      className={`px-3 py-1.5 rounded-xl border ${t.border} ${t.surface} text-xs font-bold flex items-center gap-1.5`}
                    >
                      {darkTheme ? <Sun className="w-3.5 h-3.5 text-[#D6AE80]" /> : <Moon className="w-3.5 h-3.5" />}
                      {darkTheme ? 'Tema Cream' : 'Tema Gelap'}
                    </button>
                  </div>

                  {glassConfig && onUpdateGlassConfig && (
                    <div className={`p-3.5 rounded-xl border ${t.border} ${t.surfaceVar} space-y-3`}>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-[#9A6B3F]" />
                          <p className="text-xs font-extrabold">Efek Liquid Glass Sidebar &amp; Kartu</p>
                        </div>
                        {onResetGlassConfig && (
                          <button
                            type="button"
                            onClick={onResetGlassConfig}
                            className={`text-[10px] font-bold ${t.primary} hover:underline`}
                          >
                            Reset Efek
                          </button>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-[11px] font-semibold ${t.textSec}`}>
                          Refraksi Cahaya Aktif
                        </span>
                        <GlassToggle
                          label="Aktifkan Refraksi Liquid Glass"
                          checked={glassConfig.refractionEnabled}
                          onChange={(next) => onUpdateGlassConfig({ refractionEnabled: next })}
                        />
                      </div>

                      <div className="grid grid-cols-4 gap-1.5">
                        {(['liquid', 'glass', 'glow', 'matte'] as GlinSurfaceMode[]).map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => onUpdateGlassConfig({ surfaceMode: mode })}
                            className={`py-1.5 rounded-lg border text-[10px] font-bold capitalize transition-colors ${
                              glassConfig.surfaceMode === mode
                                ? 'bg-[#9A6B3F] text-[#FAF8F4] border-[#9A6B3F]'
                                : `${t.border} ${t.surface} ${t.textSec}`
                            }`}
                          >
                            {mode}
                          </button>
                        ))}
                      </div>

                      <GlassSlider
                        id="glass-blur-slider"
                        label="Intensitas Blur Kaca"
                        value={glassConfig.blurPx}
                        min={4}
                        max={28}
                        suffix="px"
                        onChange={(val) => onUpdateGlassConfig({ blurPx: val })}
                      />

                      <GlassSlider
                        id="glass-refract-slider"
                        label="Kedalaman Refraksi"
                        value={glassConfig.refractionStrength}
                        min={0}
                        max={80}
                        suffix="%"
                        onChange={(val) => onUpdateGlassConfig({ refractionStrength: val })}
                      />
                    </div>
                  )}

                  <div className="p-3.5 rounded-xl border border-amber-600/35 bg-amber-500/10 space-y-2.5">
                    <div>
                      <p className="text-xs font-extrabold text-amber-800 dark:text-amber-300">
                        Reset Data CRM
                      </p>
                      <p className={`text-[11px] mt-0.5 ${t.textSec}`}>
                        Mengembalikan daftar prospek, customer B2B, jadwal tim, dan 7 produk furnitur
                        ke kondisi awal Ruangrupa Living.
                      </p>
                    </div>

                    {confirmResetOpen ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleResetDemoDatabase}
                          disabled={resettingDb}
                          className="px-3 py-1.5 rounded-xl bg-red-600 text-white text-xs font-bold disabled:opacity-60"
                        >
                          {resettingDb ? 'Mereset...' : 'Ya, Reset Sekarang'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmResetOpen(false)}
                          className={`px-3 py-1.5 rounded-xl border ${t.border} ${t.surface} text-xs font-semibold`}
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmResetOpen(true)}
                        className={`px-3 py-1.5 rounded-xl border ${t.border} ${t.surface} hover:border-red-500/50 text-xs font-bold inline-flex items-center gap-1.5`}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Reset Data Awal
                      </button>
                    )}
                  </div>
                </GlinCard>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Add/Edit Furniture Product Modal */}
      {pkgModalOpen && (
        <div
          className="fixed inset-0 z-[85] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            className={`w-full max-w-lg rounded-2xl border ${t.border} ${t.surface} ${t.text} shadow-2xl overflow-hidden flex flex-col max-h-[88dvh]`}
          >
            <div className="px-4 py-3 bg-[#2B2620] text-[#FAF8F4] flex items-center justify-between">
              <h3 className="text-sm font-extrabold">
                {editingPkg ? 'Edit Produk Furnitur' : 'Tambah Produk Furnitur'}
              </h3>
              <button
                type="button"
                onClick={() => setPkgModalOpen(false)}
                className="p-1 rounded-lg hover:bg-white/15"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSavePackage} className="p-4 space-y-3 overflow-y-auto text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className={`block text-[11px] font-semibold ${t.textSec}`}>Kode SKU *</label>
                  <input
                    value={pkgForm.sku}
                    onChange={(e) => setPkgForm((f) => ({ ...f, sku: e.target.value }))}
                    className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs font-mono`}
                  />
                </div>
                <div className="space-y-1">
                  <label className={`block text-[11px] font-semibold ${t.textSec}`}>Kategori</label>
                  <input
                    list="furniture-category-presets"
                    value={pkgForm.category}
                    onChange={(e) => setPkgForm((f) => ({ ...f, category: e.target.value }))}
                    className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs`}
                  />
                  <datalist id="furniture-category-presets">
                    <option value="Rak & Penyimpanan" />
                    <option value="Meja Tamu" />
                    <option value="Kamar Tidur" />
                    <option value="Kursi & Lounge" />
                    <option value="Meja Kerja" />
                    <option value="Laci & Kabinet" />
                    <option value="Pencahayaan" />
                  </datalist>
                </div>
              </div>
              <div className="space-y-1">
                <label className={`block text-[11px] font-semibold ${t.textSec}`}>
                  Nama Produk Furnitur *
                </label>
                <input
                  value={pkgForm.name}
                  onChange={(e) => setPkgForm((f) => ({ ...f, name: e.target.value }))}
                  className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs`}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className={`block text-[11px] font-semibold ${t.textSec}`}>Harga (IDR)</label>
                  <input
                    type="number"
                    min={0}
                    value={pkgForm.price}
                    onChange={(e) => setPkgForm((f) => ({ ...f, price: e.target.value }))}
                    className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs font-mono`}
                  />
                </div>
                <div className="space-y-1">
                  <label className={`block text-[11px] font-semibold ${t.textSec}`}>Stok Gudang</label>
                  <input
                    type="number"
                    min={0}
                    value={pkgForm.stock}
                    onChange={(e) => setPkgForm((f) => ({ ...f, stock: e.target.value }))}
                    className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs font-mono`}
                  />
                </div>
                <div className="space-y-1">
                  <label className={`block text-[11px] font-semibold ${t.textSec}`}>Diskon (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={80}
                    value={pkgForm.promoDiscount}
                    onChange={(e) => setPkgForm((f) => ({ ...f, promoDiscount: e.target.value }))}
                    className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs font-mono`}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className={`block text-[11px] font-semibold ${t.textSec}`}>
                    Varian / Finishing
                  </label>
                  <input
                    value={pkgForm.flavor}
                    onChange={(e) => setPkgForm((f) => ({ ...f, flavor: e.target.value }))}
                    className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs`}
                  />
                </div>
                <div className="space-y-1">
                  <label className={`block text-[11px] font-semibold ${t.textSec}`}>
                    URL Gambar Produk
                  </label>
                  <input
                    value={pkgForm.image}
                    onChange={(e) => setPkgForm((f) => ({ ...f, image: e.target.value }))}
                    placeholder="/assets/furniture/rak-raka.jpg"
                    className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs font-mono`}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className={`block text-[11px] font-semibold ${t.textSec}`}>Deskripsi Produk</label>
                <textarea
                  rows={3}
                  value={pkgForm.description}
                  onChange={(e) => setPkgForm((f) => ({ ...f, description: e.target.value }))}
                  className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs`}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPkgModalOpen(false)}
                  className={`px-3.5 py-2 rounded-xl border ${t.border} font-semibold`}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#9A6B3F] hover:bg-[#825730] text-[#FAF8F4] font-extrabold"
                >
                  Simpan Produk
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Log Out Confirmation Modal */}
      {logoutModalOpen && (
        <div
          className="fixed inset-0 z-[90] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="logout-modal-title"
        >
          <div
            className={`w-full max-w-sm rounded-2xl border ${t.border} ${t.surface} ${t.text} shadow-2xl overflow-hidden`}
          >
            <div className="px-4 py-3 bg-[#2B2620] text-[#FAF8F4] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <LogOut className="w-4 h-4 text-[#D6AE80]" />
                <h3 id="logout-modal-title" className="text-sm font-extrabold">
                  Log Out Akun
                </h3>
              </div>
              <button
                type="button"
                onClick={() => !loggingOut && setLogoutModalOpen(false)}
                className="p-1 rounded-lg hover:bg-white/15"
                aria-label="Tutup Dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3.5 text-xs">
              <div className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar} flex items-center gap-3`}>
                <GlinAvatar
                  name={authUser.fullName}
                  variant={isAdmin ? 'glow' : 'matte'}
                  size="sm"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-extrabold truncate">{authUser.fullName}</p>
                  <p className={`text-[11px] truncate ${t.textSec}`}>
                    @{authUser.identifier} ·{' '}
                    {isAdmin ? 'Administrator' : isCustomer ? 'Pelanggan' : 'Staf Internal'}
                  </p>
                </div>
              </div>

              <p className={t.textSec}>
                Anda akan keluar dari sesi akun ini dan diarahkan kembali ke halaman login.
              </p>

              <label
                className={`flex items-start gap-2.5 p-2.5 rounded-xl border ${t.border} cursor-pointer select-none`}
              >
                <input
                  type="checkbox"
                  checked={logoutAllDevices}
                  onChange={(e) => setLogoutAllDevices(e.target.checked)}
                  className="mt-0.5 accent-[#9A6B3F]"
                />
                <span className="leading-snug">
                  <strong className="block text-[11px]">Keluar dari semua perangkat aktif</strong>
                  <span className={`text-[10px] ${t.textSec}`}>
                    Mencabut token sesi di browser atau perangkat lain yang masih login.
                  </span>
                </span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={loggingOut}
                  onClick={() => setLogoutModalOpen(false)}
                  className={`px-3.5 py-2 rounded-xl border ${t.border} font-bold disabled:opacity-50`}
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={loggingOut}
                  onClick={() => handleLogout(logoutAllDevices)}
                  className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  {loggingOut ? 'Mengakhiri Sesi...' : 'Ya, Log Out'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Anonymous Feedback Modal */}
      <AnonymousFeedbackModal
        t={t}
        isOpen={feedbackModalOpen}
        onClose={() => setFeedbackModalOpen(false)}
        onSubmitted={() => showToast('Masukan anonim berhasil dikirim ke Admin.')}
      />

      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-4 right-4 z-[95] max-w-sm rounded-xl border border-[#9A6B3F]/45 bg-[#2B2620] text-[#FAF8F4] px-4 py-2.5 shadow-xl text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#C59B6D] shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}
