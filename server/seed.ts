export interface ServerUserRecord {
  id: number;
  employeeCode: string;
  identifier: string;
  fullName: string;
  email: string;
  phone: string;
  role: 'customer' | 'staff' | 'admin';
  department: string;
  position: string;
  monthlyTaskTarget: number;
  status: 'Active' | 'Inactive';
  passwordHash: string;
  passwordSalt: string;
  tokenVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface ServerStoreProduct {
  id: number;
  sku: string;
  modelName?: string;
  officialTitle?: string;
  officialUrl?: string;
  name: string;
  category: string;
  flavor: string;
  description: string;
  price: number;
  stock: number;
  isFeatured: boolean;
  totalSold: number;
  promoDiscount: number;
  promoLabel?: string;
  image: string;
}

export interface ServerOrderItemLine {
  productId: number;
  name: string;
  qty: number;
  unitPrice: number;
  image?: string;
}

export interface ServerStoreOrder {
  orderNumber: string;
  customerId?: number;
  customerUsername?: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  address: string;
  city: string;
  notes: string;
  paymentMethod: string;
  paymentStatus: 'Lunas' | 'Termin' | 'Termin B2B' | 'Menunggu Pembayaran' | 'Dibatalkan';
  orderStatus: string;
  subtotalAmount?: number;
  discountCode?: string;
  discountAmount?: number;
  shippingFee?: number;
  totalAmount: number;
  items: OrderItemLineAlias[];
  createdAt: string;
  createdAtMs?: number;
}

type OrderItemLineAlias = ServerOrderItemLine;

export interface ServerB2bPic {
  id: number;
  fullName: string;
  jobTitle: string;
  department: string;
  whatsappPhone: string;
  email: string;
  relationshipNotes: string;
  isPrimary: boolean;
}

export interface ServerB2bActivity {
  id: number;
  activityType: 'Communication' | 'Follow-up' | 'Note' | 'Audit';
  channel: string;
  summary: string;
  detail: string;
  nextFollowUpDate?: string;
  isFollowUpDone: boolean;
  createdBy: string;
  createdAt: string;
  createdAtMs?: number;
}

export const SERVER_CUSTOMER_SOURCES = [
  'Instagram',
  'TikTok',
  'Facebook',
  'Google',
  'WhatsApp',
  'Marketplace',
  'Rekomendasi Teman/Keluarga',
  'Datang Langsung ke Toko',
  'Lainnya',
  'Belum Diketahui',
] as const;

export type ServerCustomerSource = (typeof SERVER_CUSTOMER_SOURCES)[number];

export interface ServerUtmParams {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  landingPath?: string;
  capturedAtMs?: number;
}

export interface ServerCustomerSourceHistoryEntry {
  id: number;
  previousSource: string;
  nextSource: string;
  reason: string;
  editedBy: string;
  editedAt: string;
  editedAtMs: number;
}

export interface ServerB2bCompanyOrder {
  id: number;
  orderNumber: string;
  productId?: number;
  productName: string;
  qty: number;
  grossAmountIdr: number;
  discountPercent: number;
  discountFixedIdr: number;
  netAmountIdr: number;
  paymentStatus: 'Lunas' | 'Termin' | 'Termin B2B' | 'Menunggu Pembayaran' | 'Dibatalkan';
  orderDate: string;
  orderDateMs: number;
  notes: string;
  couponCode?: string;
  rewardTitle?: string;
  loyaltyTierAtOrder?: ServerLoyaltyTier;
  loyaltyDiscountApplied?: boolean;
  createdBy: string;
  createdAt: string;
}

export interface ServerB2bCompany {
  id: number;
  ptName: string;
  brandName: string;
  industry: string;
  address: string;
  city: string;
  province?: string;
  country: string;
  website: string;
  companyPhone: string;
  companyEmail: string;
  npwp: string;
  companySize: string;
  leadSource: string;
  customerSource?: ServerCustomerSource;
  firstTouchAttribution?: string;
  lastTouchAttribution?: string;
  campaignName?: string;
  utmParams?: ServerUtmParams;
  sourceHistory?: ServerCustomerSourceHistoryEntry[];
  loyaltyTier?: ServerLoyaltyTier;
  loyaltyDiscountPercent?: number;
  completedPurchaseCount?: number;
  approvedGoldDiscount15?: boolean;
  approvedGoldDiscountBy?: string;
  approvedGoldDiscountAt?: string;
  interestedProduct: string;
  businessNeeds: string;
  estimatedValueIdr: number;
  discountPercent?: number;
  discountFixedIdr?: number;
  discountCode?: string;
  discountNote?: string;
  discountedValueIdr?: number;
  cooperationNotes: string;
  assignedStaff: string;
  prospectStatus: string;
  initialCommunicationNote: string;
  isCustomer: boolean;
  isArchived: boolean;
  approvedAt?: string;
  approvedAtMs?: number;
  convertedAt?: string;
  convertedBy?: string;
  createdAt: string;
  createdAtMs?: number;
  pics: ServerB2bPic[];
  activities: ServerB2bActivity[];
  orders?: ServerB2bCompanyOrder[];
}

export interface ServerB2bDiscountOffer {
  id: number;
  code: string;
  title: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  minOrderIdr: number;
  minQty: number;
  maxDiscountIdr?: number;
  targetScope: 'all' | 'company' | 'product';
  targetCompanyId?: number;
  targetCompanyName?: string;
  targetProductId?: number;
  targetProductName?: string;
  validUntil: string;
  notes?: string;
  isActive: boolean;
  createdBy: string;
  createdAt: string;
}

export interface ServerWorkScheduleItem {
  id: number;
  scheduleCode: string;
  companyId: number;
  ptName: string;
  brandName?: string;
  industry: string;
  city: string;
  companyPicName?: string;
  companyPicPhone?: string;
  picUsername: string;
  picFullName: string;
  activityTitle: string;
  notes: string;
  scheduledDate: string;
  dueDate: string;
  dueTime: string;
  deadlineMs: number;
  status: 'Terjadwal' | 'Selesai';
  completedAt?: string;
  completedAtMs?: number | null;
  createdBy: string;
  createdAt: string;
  createdAtMs: number;
}

export interface ServerWorkOverdueNotification {
  id: number;
  scheduleId: number;
  scheduleCode: string;
  companyId: number;
  ptName: string;
  picUsername: string;
  picFullName: string;
  activityTitle: string;
  notes: string;
  dueDate: string;
  dueTime: string;
  deadlineMs: number;
  lateDurationLabel: string;
  title: string;
  message: string;
  targetAudience: 'admin';
  isRead: boolean;
  isResolved: boolean;
  createdAt: string;
  createdAtMs: number;
}

export type ServerLoyaltyTier = 'Reguler' | 'Copper' | 'Silver' | 'Gold';

export interface ServerLoyaltyConfig {
  tierRules: Array<{
    tier: ServerLoyaltyTier;
    minPurchases: number;
    maxPurchases: number | null;
    discountPercent: number;
    benefitSummary: string;
  }>;
  updatedAt?: string;
  updatedBy?: string;
}

export interface ServerEarlyWarningThresholds {
  furnitureInactivityDays: number;
  loyalInactivityDays: number;
  frequencyDropPct: number;
  retentionDropPct: number;
  emailOpenDropPct: number;
  complaintSpikePct: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface ServerCrmDatabase {
  products: ServerStoreProduct[];
  orders: ServerStoreOrder[];
  b2bCompanies: ServerB2bCompany[];
  b2bDiscounts: ServerB2bDiscountOffer[];
  workSchedules: ServerWorkScheduleItem[];
  workNotifications: ServerWorkOverdueNotification[];
  marketingCosts: Array<Record<string, unknown>>;
  loyaltyConfig: ServerLoyaltyConfig;
  couponRedemptions: Array<Record<string, unknown>>;
  emailCampaigns: Array<Record<string, unknown>>;
  websitePromos: Array<Record<string, unknown>>;
  websiteEngagementEvents: Array<Record<string, unknown>>;
  customerSurveys: Array<Record<string, unknown>>;
  customerComplaints: Array<Record<string, unknown>>;
  earlyWarningThresholds: ServerEarlyWarningThresholds;
  earlyWarningCases: Array<Record<string, unknown>>;
  stockCuratedWarehouseApplied?: boolean;
  ruangrupaB2bRebrandApplied?: boolean;
  authPasscodesNormalizedV2?: boolean;
  loyaltyV3RegulerCopperSilverGoldApplied?: boolean;
  furnitureCatalogRestoreV4Applied?: boolean;
  users: ServerUserRecord[];
  settings: {
    companyName: string;
    email: string;
    whatsapp: string;
    address: string;
    announcement: string;
  };
  b2bDraft: unknown;
}

export function inferProvinceFromCity(city?: string): string {
  const c = (city || '').trim().toLowerCase();
  if (!c) return 'Belum Diketahui';
  if (c.includes('jakarta')) return 'DKI Jakarta';
  if (c.includes('tangerang') || c.includes('serpong') || c.includes('bsd') || c.includes('cilegon') || c.includes('serang')) return 'Banten';
  if (c.includes('bekasi') || c.includes('bandung') || c.includes('bogor') || c.includes('depok') || c.includes('karawang') || c.includes('cikarang') || c.includes('cirebon')) return 'Jawa Barat';
  if (c.includes('semarang') || c.includes('solo') || c.includes('surakarta')) return 'Jawa Tengah';
  if (c.includes('yogyakarta') || c.includes('jogja') || c.includes('sleman')) return 'DI Yogyakarta';
  if (c.includes('surabaya') || c.includes('malang') || c.includes('sidoarjo')) return 'Jawa Timur';
  if (c.includes('denpasar') || c.includes('bali') || c.includes('badung') || c.includes('uluwatu') || c.includes('seminyak')) return 'Bali';
  if (c.includes('medan')) return 'Sumatera Utara';
  if (c.includes('makassar')) return 'Sulawesi Selatan';
  if (c.includes('balikpapan') || c.includes('samarinda')) return 'Kalimantan Timur';
  return 'Lainnya';
}

export function inferCustomerSourceFromLeadSource(leadSource?: string): ServerCustomerSource {
  const s = (leadSource || '').trim().toLowerCase();
  if (!s) return 'Belum Diketahui';
  if ((SERVER_CUSTOMER_SOURCES as readonly string[]).some((src) => src.toLowerCase() === s)) {
    return (SERVER_CUSTOMER_SOURCES as readonly string[]).find((src) => src.toLowerCase() === s) as ServerCustomerSource;
  }
  if (s.includes('instagram') || s.includes('ig')) return 'Instagram';
  if (s.includes('tiktok')) return 'TikTok';
  if (s.includes('facebook') || s.includes('fb')) return 'Facebook';
  if (s.includes('google') || s.includes('portal') || s.includes('website') || s.includes('seo')) return 'Google';
  if (s.includes('whatsapp') || s.includes('wa')) return 'WhatsApp';
  if (s.includes('marketplace') || s.includes('tokopedia') || s.includes('shopee')) return 'Marketplace';
  if (s.includes('refer') || s.includes('rekomendasi') || s.includes('partner')) return 'Rekomendasi Teman/Keluarga';
  if (s.includes('showroom') || s.includes('toko') || s.includes('kunjungan') || s.includes('forum') || s.includes('pameran')) return 'Datang Langsung ke Toko';
  if (s.includes('cold') || s.includes('outreach')) return 'Lainnya';
  return 'Belum Diketahui';
}

export function normalizeServerProspectStatus(
  status?: string
): 'Interest' | 'Negosiasi' | 'Follow Up' | 'Approve' | 'Reject' {
  switch ((status || '').trim()) {
    case 'Interest':
    case 'New Lead':
    case 'Contacted':
    case 'Interested':
      return 'Interest';
    case 'Negosiasi':
    case 'Negotiation':
    case 'Quotation Sent':
      return 'Negosiasi';
    case 'Follow Up':
    case 'Follow-up':
      return 'Follow Up';
    case 'Approve':
    case 'Approved':
      return 'Approve';
    case 'Reject':
    case 'Rejected':
      return 'Reject';
    default:
      return 'Interest';
  }
}

export function normalizeServerLoyaltyTier(tier?: string): ServerLoyaltyTier {
  switch ((tier || '').trim()) {
    case 'Gold':
    case 'Platinum':
      return 'Gold';
    case 'Silver':
      return 'Silver';
    case 'Copper':
      return 'Copper';
    case 'Reguler':
    case 'Bronze':
    default:
      return 'Reguler';
  }
}

export function getServerLoyaltyTierByCount(completedPaidCount: number): {
  tier: ServerLoyaltyTier;
  discountPercent: number;
} {
  const count = Math.max(0, Math.floor(completedPaidCount || 0));
  if (count >= 15) return { tier: 'Gold', discountPercent: 15 };
  if (count >= 7) return { tier: 'Silver', discountPercent: 7 };
  if (count >= 3) return { tier: 'Copper', discountPercent: 3 };
  return { tier: 'Reguler', discountPercent: 0 };
}

export function buildDefaultLoyaltyConfig(): ServerLoyaltyConfig {
  return {
    tierRules: [
      {
        tier: 'Reguler',
        minPurchases: 0,
        maxPurchases: 2,
        discountPercent: 0,
        benefitSummary: 'Pembelian kurang dari 3 kali: akses katalog furnitur B2B, penawaran standar, dan riwayat transaksi (diskon 0%).',
      },
      {
        tier: 'Copper',
        minPurchases: 3,
        maxPurchases: 6,
        discountPercent: 3,
        benefitSummary: 'Minimal 3–6 pembelian berhasil: diskon otomatis 3% pada penawaran & checkout B2B.',
      },
      {
        tier: 'Silver',
        minPurchases: 7,
        maxPurchases: 14,
        discountPercent: 7,
        benefitSummary: 'Minimal 7–14 pembelian berhasil: diskon otomatis 7% pada penawaran & checkout B2B + prioritas pengiriman.',
      },
      {
        tier: 'Gold',
        minPurchases: 15,
        maxPurchases: null,
        discountPercent: 15,
        benefitSummary: 'Minimal 15 pembelian berhasil atau lebih: diskon otomatis tertinggi 15% khusus perusahaan B2B.',
      },
    ],
  };
}

export function buildDefaultEarlyWarningThresholds(): ServerEarlyWarningThresholds {
  return {
    furnitureInactivityDays: 180,
    loyalInactivityDays: 120,
    frequencyDropPct: 30,
    retentionDropPct: 10,
    emailOpenDropPct: 25,
    complaintSpikePct: 25,
  };
}

const CURATED_WAREHOUSE_STOCK_BY_ID: Record<number, number> = {
  1: 12,
  2: 8,
  3: 15,
  4: 10,
  5: 20,
  6: 14,
  7: 11,
};

export function getCuratedWarehouseStock(productId?: number): number {
  if (typeof productId === 'number' && CURATED_WAREHOUSE_STOCK_BY_ID[productId]) {
    return CURATED_WAREHOUSE_STOCK_BY_ID[productId];
  }
  const presets = [12, 8, 15, 10, 20, 14, 11];
  if (typeof productId === 'number' && productId > 0) {
    return presets[(productId - 1) % presets.length];
  }
  return 12;
}

export function buildRuangrupaPackages(): ServerStoreProduct[] {
  return [
    {
      id: 1,
      sku: 'RRL-RKB-01',
      modelName: 'RAKA',
      officialTitle: 'Rak Buku Modular Raka 3-Susun Beroda',
      name: 'Rak Buku Modular Raka 3-Susun',
      category: 'Rak & Penyimpanan',
      flavor: 'Putih Matte · 3 Tingkat dengan Roda Pengunci',
      description:
        'Rak buku modular 3 susun dengan roda pengunci halus dan kompartemen bertingkat, ideal untuk ruang kerja, ruang tamu, maupun perpustakaan kantor.',
      price: 1490000,
      stock: 12,
      isFeatured: true,
      totalSold: 18,
      promoDiscount: 10,
      promoLabel: 'Hemat 10%',
      image: '/assets/furniture/rak-raka.jpg',
    },
    {
      id: 2,
      sku: 'RRL-MJT-02',
      modelName: 'NALA',
      officialTitle: 'Meja Tamu Minimalis Nala dengan Rak Bawah',
      name: 'Meja Tamu Minimalis Nala',
      category: 'Meja Tamu',
      flavor: 'Putih Satin · Rak Bawah Terbuka 90x55 cm',
      description:
        'Meja tamu persegi panjang berdesain minimalis ringan dengan rak penyimpanan terbuka di bagian bawah untuk majalah, buku, dan aksesori ruang keluarga.',
      price: 699000,
      stock: 8,
      isFeatured: true,
      totalSold: 14,
      promoDiscount: 0,
      image: '/assets/furniture/meja-nala.jpg',
    },
    {
      id: 3,
      sku: 'RRL-TDR-03',
      modelName: 'KAMA',
      officialTitle: 'Rangka Tempat Tidur Kama Ukuran Queen',
      name: 'Rangka Tempat Tidur Kama Queen',
      category: 'Kamar Tidur',
      flavor: 'Putih Bersih · Ukuran Queen 160x200 cm',
      description:
        'Rangka tempat tidur minimalis berukuran queen dengan garis tegas modern, konstruksi kokoh, dan ruang lapang di bawah rangka untuk penyimpanan tambahan.',
      price: 4290000,
      stock: 15,
      isFeatured: true,
      totalSold: 26,
      promoDiscount: 5,
      promoLabel: 'Promo 5%',
      image: '/assets/furniture/ranjang-kama.jpg',
    },
    {
      id: 4,
      sku: 'RRL-KRS-04',
      modelName: 'BIRKA',
      officialTitle: 'Kursi Santai Birka Lengkung Kayu Birch & Ottoman',
      name: 'Kursi Santai Birka & Ottoman',
      category: 'Kursi & Lounge',
      flavor: 'Kuning Ochre Corduroy · Kayu Birch Lengkung',
      description:
        'Kursi santai ergonomis berlapis kain corduroy lembut hangat lengkap dengan sandaran kaki ottoman dan rangka kayu birch berlapis yang lentur menopang punggung.',
      price: 2690000,
      stock: 10,
      isFeatured: true,
      totalSold: 19,
      promoDiscount: 0,
      image: '/assets/furniture/kursi-birka.jpg',
    },
    {
      id: 5,
      sku: 'RRL-MJK-05',
      modelName: 'KARYA',
      officialTitle: 'Meja Kerja Studio Karya 105 cm dengan Laci & Kabinet',
      name: 'Meja Kerja Studio Karya 105 cm',
      category: 'Meja Kerja',
      flavor: 'Putih Clean · Laci & Kabinet Samping',
      description:
        'Meja kerja kompak dengan lubang manajemen kabel tersembunyi, dua laci alat tulis, dan kabinet samping berpartisi yang fleksibel untuk ruang kerja maupun belajar.',
      price: 1890000,
      stock: 20,
      isFeatured: true,
      totalSold: 22,
      promoDiscount: 10,
      promoLabel: 'Best Seller -10%',
      image: '/assets/furniture/meja-karya.jpg',
    },
    {
      id: 6,
      sku: 'RRL-LCI-06',
      modelName: 'ARSA',
      officialTitle: 'Kabinet Laci 6-Susun Arsa dengan Roda Mobilitas',
      name: 'Kabinet Laci 6-Susun Arsa',
      category: 'Laci & Kabinet',
      flavor: 'Putih Minimalis · 6 Laci Beroda Halus',
      description:
        'Unit penyimpanan 6 laci ramping beroda fleksibel yang mudah ditempatkan di bawah meja kerja maupun sudut studio untuk arsip dokumen dan perlengkapan kerja.',
      price: 1990000,
      stock: 14,
      isFeatured: false,
      totalSold: 16,
      promoDiscount: 0,
      image: '/assets/furniture/laci-arsa.jpg',
    },
    {
      id: 7,
      sku: 'RRL-LMP-07',
      modelName: 'SENJA',
      officialTitle: 'Lampu Kerja Arsitek Senja Lengan Artikulasi Kuningan',
      name: 'Lampu Kerja Arsitek Senja',
      category: 'Pencahayaan',
      flavor: 'Off-White & Kuningan · Lengan Artikulasi',
      description:
        'Lampu meja arsitek bergaya klasik dengan lengan pegas seimbang berlapis logam putih hangat dan aksen kuningan untuk pencahayaan fokus saat membaca atau menggambar.',
      price: 799000,
      stock: 11,
      isFeatured: true,
      totalSold: 21,
      promoDiscount: 0,
      image: '/assets/furniture/lampu-senja.jpg',
    },
  ];
}

export function buildRuangrupaDiscounts(): ServerB2bDiscountOffer[] {
  return [
    {
      id: 1,
      code: 'RRL-CORP-12',
      title: 'Paket Pengadaan Furnitur Kantor Korporat 12%',
      discountType: 'percent',
      discountValue: 12,
      minOrderIdr: 25000000,
      minQty: 10,
      targetScope: 'all',
      validUntil: '2026-12-31',
      notes: 'Berlaku untuk pengadaan paket workstation, meja kerja, dan rak penyimpanan kantor minimal 10 unit.',
      isActive: true,
      createdBy: 'A',
      createdAt: '15 Nov 2026',
    },
    {
      id: 2,
      code: 'RRL-LOUNGE-15',
      title: 'Bundling Lounge Hospitality & Resort 15%',
      discountType: 'percent',
      discountValue: 15,
      minOrderIdr: 40000000,
      minQty: 10,
      targetScope: 'product',
      targetProductId: 4,
      targetProductName: 'Kursi Santai Birka & Ottoman',
      validUntil: '2026-12-31',
      notes: 'Khusus pengadaan lounge hotel, kafe flagship, dan vila dengan minimal 10 unit kursi santai Birka.',
      isActive: true,
      createdBy: 'G',
      createdAt: '20 Nov 2026',
    },
  ];
}

export function buildInitialServerDb(nowMs: number = Date.now()): ServerCrmDatabase {
  const isoToday = new Date(nowMs).toISOString().slice(0, 10);
  const seededCompanies = buildExpandedB2bCompanies(nowMs);
  const seededSchedules = buildExpandedWorkSchedules(seededCompanies, nowMs);
  const seededWorkNotifs = syncOverdueWorkNotifications(seededSchedules, [], nowMs);

  return {
    products: buildRuangrupaPackages(),
    orders: [],
    b2bCompanies: seededCompanies,
    b2bDiscounts: buildRuangrupaDiscounts(),
    workSchedules: seededSchedules,
    workNotifications: seededWorkNotifs,
    marketingCosts: [],
    loyaltyConfig: buildDefaultLoyaltyConfig(),
    couponRedemptions: [],
    emailCampaigns: [],
    websitePromos: [],
    websiteEngagementEvents: [],
    customerSurveys: [],
    customerComplaints: [],
    earlyWarningThresholds: buildDefaultEarlyWarningThresholds(),
    earlyWarningCases: [],
    stockCuratedWarehouseApplied: true,
    ruangrupaB2bRebrandApplied: true,
    furnitureCatalogRestoreV4Applied: true,
    users: [
      {
        id: 1,
        employeeCode: 'ADM-001',
        identifier: '@admin',
        fullName: 'Administrator Ruangrupa Living',
        email: 'admin@ruangrupaliving.id',
        phone: '081199001122',
        role: 'admin',
        department: 'Executive Management',
        position: 'Managing Partner / Admin',
        monthlyTaskTarget: 10,
        status: 'Active',
        passwordHash: '',
        passwordSalt: '',
        tokenVersion: 1,
        createdAt: isoToday,
        updatedAt: isoToday,
      },
      {
        id: 2,
        employeeCode: 'EMP-A',
        identifier: 'A',
        fullName: 'Karyawan A',
        email: 'a.team@ruangrupaliving.id',
        phone: '081288990001',
        role: 'staff',
        department: 'Corporate Furniture Sales',
        position: 'Senior Furniture Consultant',
        monthlyTaskTarget: 8,
        status: 'Active',
        passwordHash: '',
        passwordSalt: '',
        tokenVersion: 1,
        createdAt: isoToday,
        updatedAt: isoToday,
      },
      {
        id: 3,
        employeeCode: 'EMP-S',
        identifier: 'S',
        fullName: 'Karyawan S',
        email: 's.team@ruangrupaliving.id',
        phone: '081288990002',
        role: 'staff',
        department: 'Client Relations',
        position: 'Client Relations Lead',
        monthlyTaskTarget: 8,
        status: 'Active',
        passwordHash: '',
        passwordSalt: '',
        tokenVersion: 1,
        createdAt: isoToday,
        updatedAt: isoToday,
      },
      {
        id: 4,
        employeeCode: 'EMP-C',
        identifier: 'C',
        fullName: 'Karyawan C',
        email: 'c.team@ruangrupaliving.id',
        phone: '081288990003',
        role: 'staff',
        department: 'Commercial Leasing & Venue',
        position: 'Commercial Accounts Advisor',
        monthlyTaskTarget: 8,
        status: 'Active',
        passwordHash: '',
        passwordSalt: '',
        tokenVersion: 1,
        createdAt: isoToday,
        updatedAt: isoToday,
      },
      {
        id: 5,
        employeeCode: 'EMP-G',
        identifier: 'G',
        fullName: 'Karyawan G',
        email: 'g.team@ruangrupaliving.id',
        phone: '081288990004',
        role: 'staff',
        department: 'Desain & Hospitality FF&E',
        position: 'Interior & FF&E Lead',
        monthlyTaskTarget: 8,
        status: 'Active',
        passwordHash: '',
        passwordSalt: '',
        tokenVersion: 1,
        createdAt: isoToday,
        updatedAt: isoToday,
      },
      {
        id: 6,
        employeeCode: 'EMP-F',
        identifier: 'F',
        fullName: 'Karyawan F',
        email: 'f.team@ruangrupaliving.id',
        phone: '081288990005',
        role: 'staff',
        department: 'Operasional & Gudang',
        position: 'Logistics & Fulfillment Specialist',
        monthlyTaskTarget: 8,
        status: 'Active',
        passwordHash: '',
        passwordSalt: '',
        tokenVersion: 1,
        createdAt: isoToday,
        updatedAt: isoToday,
      },
    ],
    settings: {
      companyName: 'Ruangrupa Living',
      email: 'halo@ruangrupaliving.id',
      whatsapp: '+62 811-9008-7766',
      address: 'Jl. Kemang Raya No. 48, Jakarta Selatan 12730',
      announcement:
        'Ruangrupa Living — Katalog furnitur modular, kursi lounge, meja kerja studio, perlengkapan kamar tidur, dan CRM akun korporat B2B terpadu.',
    },
    b2bDraft: null,
  };
}

function fmtIdDate(ms: number, withTime = false): string {
  const d = new Date(ms);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const base = `${String(d.getDate()).padStart(2, '0')} ${months[d.getMonth()]} ${d.getFullYear()}`;
  if (!withTime) return base;
  return `${base}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function buildExpandedB2bCompanies(nowMs: number = Date.now()): ServerB2bCompany[] {
  const dayMs = 86400000;
  const isoAt = (daysAgo: number) => new Date(nowMs - daysAgo * dayMs).toISOString().slice(0, 10);

  const makeOrder = (
    id: number,
    orderNumber: string,
    productId: number,
    productName: string,
    qty: number,
    unitPrice: number,
    discountPercent: number,
    daysAgo: number,
    paymentStatus: 'Lunas' | 'Termin' | 'Termin B2B' | 'Menunggu Pembayaran' | 'Dibatalkan',
    createdBy: string,
    notes: string,
    loyaltyTierAtOrder?: ServerLoyaltyTier
  ): ServerB2bCompanyOrder => {
    const grossAmountIdr = qty * unitPrice;
    const discountFixedIdr = Math.round(grossAmountIdr * (discountPercent / 100));
    const netAmountIdr = Math.max(0, grossAmountIdr - discountFixedIdr);
    return {
      id,
      orderNumber,
      productId,
      productName,
      qty,
      grossAmountIdr,
      discountPercent,
      discountFixedIdr,
      netAmountIdr,
      paymentStatus,
      orderDate: isoAt(daysAgo),
      orderDateMs: nowMs - daysAgo * dayMs,
      notes,
      loyaltyTierAtOrder,
      loyaltyDiscountApplied: discountPercent > 0,
      createdBy,
      createdAt: fmtIdDate(nowMs - daysAgo * dayMs),
    };
  };

  return [
    {
      id: 1,
      ptName: 'PT Arsitektur Ruang Nusantara',
      brandName: 'Nusantara Commercial Hub',
      industry: 'Korporasi & Perkantoran',
      address: 'Kawasan CBD Alam Sutera Kav. 14, Tangerang Selatan',
      city: 'Tangerang',
      country: 'Indonesia',
      website: 'https://ruangnusantara.co.id',
      companyPhone: '021-8998-7766',
      companyEmail: 'procurement@ruangnusantara.co.id',
      npwp: '01.234.567.8-012.000',
      companySize: '51 - 200 Karyawan',
      leadSource: 'Portal Ruangrupa Living',
      interestedProduct: 'Meja Kerja Studio Karya 105 cm, Rak Buku Modular Raka 3-Susun',
      businessNeeds: 'Pengadaan meja kerja, rak buku modular, dan lounge kantor 6 lantai Alam Sutera.',
      estimatedValueIdr: 120000000,
      cooperationNotes: 'Membutuhkan survei pengiriman dan jadwal presentasi sampel furnitur ke direksi.',
      assignedStaff: 'A',
      prospectStatus: 'Negosiasi',
      initialCommunicationNote: 'Kontak utama merespons positif penawaran paket workstation dan rak modular.',
      isCustomer: false,
      isArchived: false,
      createdAt: fmtIdDate(nowMs - 19 * dayMs),
      createdAtMs: nowMs - 19 * dayMs,
      pics: [
        {
          id: 1,
          fullName: 'Irwan Wijaya',
          jobTitle: 'Head of Real Estate & Procurement',
          department: 'Corporate Real Estate',
          whatsappPhone: '081299887766',
          email: 'irwan@ruangnusantara.co.id',
          relationshipNotes: 'Decision Maker utama persetujuan pengadaan furnitur kantor',
          isPrimary: true,
        },
      ],
      activities: [
        {
          id: 1,
          activityType: 'Follow-up',
          channel: 'WhatsApp',
          summary: 'Follow-up proposal pengadaan furnitur gedung 6 lantai Alam Sutera',
          detail: 'Kirim katalog 7 seri furnitur serta timeline pengiriman & perakitan.',
          nextFollowUpDate: '2026-12-04',
          isFollowUpDone: false,
          createdBy: 'A',
          createdAt: fmtIdDate(nowMs - 9 * dayMs),
          createdAtMs: nowMs - 9 * dayMs,
        },
      ],
    },
    {
      id: 2,
      ptName: 'CV Graha Hunian Modern',
      brandName: 'Graha Residence & Co-Living',
      industry: 'Properti & Pengembang Residensial',
      address: 'Jl. Boulevard Kelapa Gading Blok LA No. 12',
      city: 'Jakarta Utara',
      country: 'Indonesia',
      website: 'https://grahahunian.id',
      companyPhone: '021-4584-9900',
      companyEmail: 'rina@grahahunian.id',
      npwp: '02.345.678.9-034.000',
      companySize: '201 - 500 Karyawan',
      leadSource: 'Referensi / Referral',
      interestedProduct: 'Rangka Tempat Tidur Kama Queen, Rak Buku Modular Raka 3-Susun',
      businessNeeds: 'Pengadaan furnitur kamar & ruang kerja untuk unit contoh apartemen Kelapa Gading.',
      estimatedValueIdr: 195000000,
      cooperationNotes: 'Kontrak pengadaan furnitur aktif dengan pengiriman bertahap per klaster unit.',
      assignedStaff: 'A',
      prospectStatus: 'Approve',
      initialCommunicationNote: 'Sudah disetujui dan resmi berstatus Pelanggan Korporat Ruangrupa Living.',
      isCustomer: true,
      isArchived: false,
      approvedAt: isoAt(75),
      approvedAtMs: nowMs - 75 * dayMs,
      convertedAt: fmtIdDate(nowMs - 75 * dayMs),
      convertedBy: 'A',
      createdAt: fmtIdDate(nowMs - 90 * dayMs),
      createdAtMs: nowMs - 90 * dayMs,
      pics: [
        {
          id: 3,
          fullName: 'Rina Marlina',
          jobTitle: 'Direktur Pengembangan Proyek',
          department: 'Executive',
          whatsappPhone: '081388776655',
          email: 'rina@grahahunian.id',
          relationshipNotes: 'Penandatangan kontrak pengadaan furnitur utama',
          isPrimary: true,
        },
      ],
      activities: [
        {
          id: 2,
          activityType: 'Follow-up',
          channel: 'Telepon',
          summary: 'Evaluasi pengiriman unit rangka tidur Kama & meja kerja Tower B',
          detail: 'Pastikan inspeksi unit di lokasi Kelapa Gading berjalan lancar.',
          nextFollowUpDate: '2026-12-10',
          isFollowUpDone: false,
          createdBy: 'A',
          createdAt: fmtIdDate(nowMs - 4 * dayMs),
          createdAtMs: nowMs - 4 * dayMs,
        },
      ],
      orders: [
        makeOrder(1, 'B2B-2026-0001', 1, 'Rak Buku Modular Raka 3-Susun', 12, 1490000, 0, 62, 'Lunas', 'A', 'Pengadaan rak modular tower A-B.', 'Reguler'),
        makeOrder(2, 'B2B-2026-0002', 3, 'Rangka Tempat Tidur Kama Queen', 8, 4290000, 0, 28, 'Lunas', 'A', 'Furnitur unit contoh tipe studio & 2BR.', 'Reguler'),
        makeOrder(3, 'B2B-2026-0006', 5, 'Meja Kerja Studio Karya 105 cm', 10, 1890000, 3, 4, 'Termin', 'A', 'Meja kerja kantor pemasaran podium.', 'Copper'),
        makeOrder(4, 'B2B-2026-0035', 7, 'Lampu Kerja Arsitek Senja', 15, 799000, 0, 2, 'Menunggu Pembayaran', 'A', 'Tambahan lampu arsitek galeri — belum dibayar.', 'Copper'),
      ],
    },
    {
      id: 3,
      ptName: 'PT Indotama Hospitality Persada',
      brandName: 'Indotama Boutique Hotel',
      industry: 'Hotel & Hospitality',
      address: 'SCBD Equity Tower Lt. 22, Senayan',
      city: 'Jakarta Selatan',
      country: 'Indonesia',
      website: 'https://indotama.com',
      companyPhone: '021-5150-3344',
      companyEmail: 'hendra@indotama.com',
      npwp: '03.456.789.0-056.000',
      companySize: '> 500 Karyawan',
      leadSource: 'Datang Langsung ke Toko',
      interestedProduct: 'Kursi Santai Birka & Ottoman, Rangka Tempat Tidur Kama Queen',
      businessNeeds: 'Pengadaan kursi lounge Birka & perlengkapan kamar 5 properti butik hotel Jakarta dan Bali.',
      estimatedValueIdr: 210000000,
      cooperationNotes: 'Pengiriman bertahap lintas properti Jakarta & Bali.',
      assignedStaff: 'G',
      prospectStatus: 'Approve',
      initialCommunicationNote: 'Sampel kursi Birka & rangka Kama disetujui komite desain Indotama.',
      isCustomer: true,
      isArchived: false,
      approvedAt: isoAt(140),
      approvedAtMs: nowMs - 140 * dayMs,
      convertedAt: fmtIdDate(nowMs - 140 * dayMs),
      convertedBy: 'G',
      createdAt: fmtIdDate(nowMs - 150 * dayMs),
      createdAtMs: nowMs - 150 * dayMs,
      pics: [
        {
          id: 4,
          fullName: 'Hendra Kusuma',
          jobTitle: 'VP Asset & Hospitality Design',
          department: 'Design & Development',
          whatsappPhone: '081122334455',
          email: 'hendra@indotama.com',
          relationshipNotes: 'Penentu pengadaan FF&E dan furnitur properti hotel',
          isPrimary: true,
        },
      ],
      activities: [
        {
          id: 4,
          activityType: 'Follow-up',
          channel: 'Meeting',
          summary: 'Presentasi progres pengiriman kursi lounge & meja properti Seminyak',
          detail: 'Approval finishing kain corduroy kuning ochre dan aksen lampu Senja.',
          nextFollowUpDate: '2026-11-26',
          isFollowUpDone: true,
          createdBy: 'G',
          createdAt: fmtIdDate(nowMs - 3 * dayMs),
          createdAtMs: nowMs - 3 * dayMs,
        },
      ],
      orders: [
        makeOrder(1, 'B2B-2026-0003', 4, 'Kursi Santai Birka & Ottoman', 14, 2690000, 0, 130, 'Lunas', 'G', 'Kursi lounge lobby Senayan.', 'Reguler'),
        makeOrder(2, 'B2B-2026-0004', 3, 'Rangka Tempat Tidur Kama Queen', 10, 4290000, 0, 108, 'Lunas', 'G', 'Set tempat tidur sayap vila Seminyak Bali.', 'Reguler'),
        makeOrder(3, 'B2B-2026-0005', 6, 'Kabinet Laci 6-Susun Arsa', 12, 1990000, 3, 88, 'Lunas', 'G', 'Kabinet laci kamar & resepsionis.', 'Copper'),
        makeOrder(4, 'B2B-2026-0036', 4, 'Kursi Santai Birka & Ottoman', 10, 2690000, 3, 66, 'Lunas', 'G', 'Furnishing penthouse suite Senayan.', 'Copper'),
        makeOrder(5, 'B2B-2026-0037', 5, 'Meja Kerja Studio Karya 105 cm', 12, 1890000, 3, 44, 'Lunas', 'G', 'Meja kerja suite tamu bisnis Q3.', 'Copper'),
        makeOrder(6, 'B2B-2026-0038', 7, 'Lampu Kerja Arsitek Senja', 20, 799000, 3, 24, 'Lunas', 'G', 'Lampu meja suite vila Ubud fase 2.', 'Copper'),
        makeOrder(7, 'B2B-2026-0039', 1, 'Rak Buku Modular Raka 3-Susun', 15, 1490000, 7, 5, 'Lunas', 'G', 'Rak lounge butik hotel Bandung (Tier Silver 7%).', 'Silver'),
      ],
    },
    {
      id: 4,
      ptName: 'PT Kreasi Klinik & Edukasi Jatim',
      brandName: 'Kreasi Hub Surabaya',
      industry: 'Pendidikan & Fasilitas Publik',
      address: 'Jl. Raya Darmo Permai III No. 28',
      city: 'Surabaya',
      country: 'Indonesia',
      website: 'https://kreasihub.id',
      companyPhone: '031-8432-5511',
      companyEmail: 'partner@kreasihub.id',
      npwp: '04.112.223.4-605.000',
      companySize: '51 - 200 Karyawan',
      leadSource: 'Cold Outreach Advisory',
      interestedProduct: 'Rak Buku Modular Raka 3-Susun, Meja Kerja Studio Karya 105 cm',
      businessNeeds: 'Pengadaan rak buku perpustakaan kampus & meja kerja ruang staf Surabaya Barat.',
      estimatedValueIdr: 95000000,
      cooperationNotes: 'Menunggu persetujuan penawaran paket furnitur edukasi.',
      assignedStaff: 'G',
      prospectStatus: 'Negosiasi',
      initialCommunicationNote: 'Proposal resmi Ruangrupa Living telah dikirim ke Direktur Operasional.',
      isCustomer: false,
      isArchived: false,
      createdAt: fmtIdDate(nowMs - 9 * dayMs),
      createdAtMs: nowMs - 9 * dayMs,
      pics: [
        {
          id: 5,
          fullName: 'Bagas Prakoso',
          jobTitle: 'Commercial Director',
          department: 'Commercial',
          whatsappPhone: '081577889900',
          email: 'bagas@kreasihub.id',
          relationshipNotes: 'Kontak negosiasi pengadaan furnitur fasilitas kampus',
          isPrimary: true,
        },
      ],
      activities: [
        {
          id: 3,
          activityType: 'Follow-up',
          channel: 'Meeting',
          summary: 'Review penawaran QUO-RRL-2026-041 dengan Pak Bagas',
          detail: 'Konfirmasi jumlah rak Raka dan meja kerja Karya per ruangan.',
          nextFollowUpDate: '2026-12-02',
          isFollowUpDone: false,
          createdBy: 'G',
          createdAt: fmtIdDate(nowMs - 7 * dayMs),
          createdAtMs: nowMs - 7 * dayMs,
        },
      ],
    },
    {
      id: 5,
      ptName: 'PT Awan Digital Nusantara',
      brandName: 'AwanCloud HQ',
      industry: 'Teknologi & SaaS',
      address: 'Menara Karya Lt. 18, Kuningan',
      city: 'Jakarta Selatan',
      country: 'Indonesia',
      website: 'https://awandigital.id',
      companyPhone: '021-5790-2211',
      companyEmail: 'ops@awandigital.id',
      npwp: '05.221.334.1-011.000',
      companySize: '201 - 500 Karyawan',
      leadSource: 'Portal Ruangrupa Living',
      interestedProduct: 'Meja Kerja Studio Karya 105 cm, Kabinet Laci 6-Susun Arsa',
      businessNeeds: 'Ekspansi workstation 3 lantai di Kuningan dengan meja kerja Karya dan kabinet Arsa.',
      estimatedValueIdr: 155000000,
      cooperationNotes: 'Kontrak tahunan pengadaan workstation & laci penyimpanan HQ Jakarta.',
      assignedStaff: 'A',
      prospectStatus: 'Approve',
      initialCommunicationNote: 'Order rutin tiap ekspansi lantai kantor (Tier Gold 15%).',
      isCustomer: true,
      isArchived: false,
      approvedAt: isoAt(200),
      approvedAtMs: nowMs - 200 * dayMs,
      convertedAt: fmtIdDate(nowMs - 200 * dayMs),
      convertedBy: 'A',
      createdAt: fmtIdDate(nowMs - 210 * dayMs),
      createdAtMs: nowMs - 210 * dayMs,
      pics: [
        {
          id: 6,
          fullName: 'Dimas Prasetyo',
          jobTitle: 'VP Workplace Strategy',
          department: 'Workplace Ops',
          whatsappPhone: '081233445566',
          email: 'dimas@awandigital.id',
          relationshipNotes: 'Kontak ekspansi furnitur kantor Kuningan',
          isPrimary: true,
        },
      ],
      activities: [],
      orders: [
        makeOrder(1, 'B2B-2026-0007', 5, 'Meja Kerja Studio Karya 105 cm', 15, 1890000, 0, 195, 'Lunas', 'A', 'Meja kerja lantai 15 & ruang rapat.', 'Reguler'),
        makeOrder(2, 'B2B-2026-0008', 6, 'Kabinet Laci 6-Susun Arsa', 12, 1990000, 0, 180, 'Lunas', 'A', 'Kabinet arsip lantai 16.', 'Reguler'),
        makeOrder(3, 'B2B-2026-0009', 5, 'Meja Kerja Studio Karya 105 cm', 14, 1890000, 3, 165, 'Lunas', 'A', 'Workstation zona engineering lantai 17.', 'Copper'),
        makeOrder(4, 'B2B-2026-0040', 4, 'Kursi Santai Birka & Ottoman', 8, 2690000, 3, 150, 'Lunas', 'A', 'Lounge area tim kuartal 1.', 'Copper'),
        makeOrder(5, 'B2B-2026-0041', 1, 'Rak Buku Modular Raka 3-Susun', 16, 1490000, 3, 136, 'Lunas', 'A', 'Rak buku & arsip kantor satelit BSD.', 'Copper'),
        makeOrder(6, 'B2B-2026-0042', 7, 'Lampu Kerja Arsitek Senja', 25, 799000, 3, 122, 'Lunas', 'A', 'Pencahayaan meja executive briefing center.', 'Copper'),
        makeOrder(7, 'B2B-2026-0043', 5, 'Meja Kerja Studio Karya 105 cm', 18, 1890000, 7, 108, 'Lunas', 'A', 'Meja kerja lantai 18 divisi AI.', 'Silver'),
        makeOrder(8, 'B2B-2026-0044', 6, 'Kabinet Laci 6-Susun Arsa', 14, 1990000, 7, 94, 'Lunas', 'A', 'Laci modular workstation Kuningan.', 'Silver'),
        makeOrder(9, 'B2B-2026-0045', 2, 'Meja Tamu Minimalis Nala', 15, 699000, 7, 80, 'Lunas', 'A', 'Meja tamu ruang kolaborasi kuartal 2.', 'Silver'),
        makeOrder(10, 'B2B-2026-0046', 5, 'Meja Kerja Studio Karya 105 cm', 12, 1890000, 7, 66, 'Lunas', 'A', 'Meja kerja studio produk & akustik.', 'Silver'),
        makeOrder(11, 'B2B-2026-0047', 1, 'Rak Buku Modular Raka 3-Susun', 14, 1490000, 7, 52, 'Lunas', 'A', 'Rak referensi hub teknologi Bandung.', 'Silver'),
        makeOrder(12, 'B2B-2026-0048', 6, 'Kabinet Laci 6-Susun Arsa', 10, 1990000, 7, 38, 'Lunas', 'A', 'Kabinet peralatan ruang server & ops.', 'Silver'),
        makeOrder(13, 'B2B-2026-0049', 4, 'Kursi Santai Birka & Ottoman', 10, 2690000, 7, 25, 'Lunas', 'A', 'Lounge lantai kerja fleksibel.', 'Silver'),
        makeOrder(14, 'B2B-2026-0050', 5, 'Meja Kerja Studio Karya 105 cm', 20, 1890000, 7, 14, 'Lunas', 'A', 'Ekspansi meja lantai 19 divisi produk.', 'Silver'),
        makeOrder(15, 'B2B-2026-0051', 3, 'Rangka Tempat Tidur Kama Queen', 10, 4290000, 15, 3, 'Lunas', 'A', 'Furnitur mess eksekutif Tech Campus Jakarta Selatan (Tier Gold 15%).', 'Gold'),
      ],
    },
    {
      id: 6,
      ptName: 'RS Mitra Sehat Sentosa',
      brandName: 'Mitra Sehat Medical Tower',
      industry: 'Kesehatan & Rumah Sakit',
      address: 'Jl. Jenderal Ahmad Yani No. 45',
      city: 'Bekasi',
      country: 'Indonesia',
      website: 'https://mitrasehat.co.id',
      companyPhone: '021-8890-4455',
      companyEmail: 'logistik@mitrasehat.co.id',
      npwp: '06.332.445.2-407.000',
      companySize: '> 500 Karyawan',
      leadSource: 'Referensi / Referral',
      interestedProduct: 'Kabinet Laci 6-Susun Arsa, Kursi Santai Birka & Ottoman',
      businessNeeds: 'Pengadaan kabinet arsip medis Arsa dan kursi santai lounge VIP rumah sakit.',
      estimatedValueIdr: 140000000,
      cooperationNotes: 'Prioritas kebersihan permukaan finishing putih dan pengiriman terjadwal.',
      assignedStaff: 'S',
      prospectStatus: 'Approve',
      initialCommunicationNote: 'Disetujui manajemen rumah sakit untuk sayap rawat inap baru.',
      isCustomer: true,
      isArchived: false,
      approvedAt: isoAt(95),
      approvedAtMs: nowMs - 95 * dayMs,
      convertedAt: fmtIdDate(nowMs - 95 * dayMs),
      convertedBy: 'S',
      createdAt: fmtIdDate(nowMs - 110 * dayMs),
      createdAtMs: nowMs - 110 * dayMs,
      pics: [
        {
          id: 7,
          fullName: 'dr. Ratna Sari',
          jobTitle: 'Kepala Pengembangan Fasilitas',
          department: 'General Affairs',
          whatsappPhone: '081377665544',
          email: 'ratna@mitrasehat.co.id',
          relationshipNotes: 'Penanggung jawab fasilitas gedung rumah sakit',
          isPrimary: true,
        },
      ],
      activities: [],
      orders: [
        makeOrder(1, 'B2B-2026-0010', 6, 'Kabinet Laci 6-Susun Arsa', 16, 1990000, 0, 78, 'Lunas', 'S', 'Kabinet rekam medis & ruang perawat.', 'Reguler'),
        makeOrder(2, 'B2B-2026-0011', 4, 'Kursi Santai Birka & Ottoman', 12, 2690000, 0, 21, 'Lunas', 'S', 'Kursi tunggu lobby & lounge keluarga VIP.', 'Reguler'),
      ],
    },
    {
      id: 7,
      ptName: 'PT Kopi Senja Sejahtera',
      brandName: 'Kopi Senja Flagship Property',
      industry: 'Komersial F&B & Ritel',
      address: 'Jl. Senopati No. 64, Kebayoran Baru',
      city: 'Jakarta Selatan',
      country: 'Indonesia',
      website: 'https://kopisenja.id',
      companyPhone: '021-7220-8811',
      companyEmail: 'expansion@kopisenja.id',
      npwp: '07.441.556.3-013.000',
      companySize: '51 - 200 Karyawan',
      leadSource: 'Datang Langsung ke Toko',
      interestedProduct: 'Meja Tamu Minimalis Nala, Kursi Santai Birka & Ottoman, Lampu Kerja Arsitek Senja',
      businessNeeds: 'Pengadaan set meja tamu, kursi santai corduroy, dan lampu baca flagship store.',
      estimatedValueIdr: 115000000,
      cooperationNotes: 'Repeat order setiap pembukaan gerai flagship di Jakarta & Tangerang.',
      assignedStaff: 'S',
      prospectStatus: 'Approve',
      initialCommunicationNote: 'Desain warna hangat dan kayu birch menyatu dengan konsep kedai.',
      isCustomer: true,
      isArchived: false,
      approvedAt: isoAt(105),
      approvedAtMs: nowMs - 105 * dayMs,
      convertedAt: fmtIdDate(nowMs - 105 * dayMs),
      convertedBy: 'S',
      createdAt: fmtIdDate(nowMs - 115 * dayMs),
      createdAtMs: nowMs - 115 * dayMs,
      pics: [
        {
          id: 8,
          fullName: 'Kevin Tanoto',
          jobTitle: 'Founder & Expansion Director',
          department: 'Real Estate & Store Ops',
          whatsappPhone: '081199882233',
          email: 'kevin@kopisenja.id',
          relationshipNotes: 'Pengambil keputusan pengadaan furnitur outlet baru',
          isPrimary: true,
        },
      ],
      activities: [],
      orders: [
        makeOrder(1, 'B2B-2026-0012', 2, 'Meja Tamu Minimalis Nala', 20, 699000, 0, 92, 'Lunas', 'S', 'Set meja kopi area Senopati.', 'Reguler'),
        makeOrder(2, 'B2B-2026-0013', 4, 'Kursi Santai Birka & Ottoman', 10, 2690000, 0, 48, 'Lunas', 'S', 'Kursi lounge flagship store Kemang.', 'Reguler'),
        makeOrder(3, 'B2B-2026-0014', 7, 'Lampu Kerja Arsitek Senja', 24, 799000, 3, 7, 'Lunas', 'S', 'Lampu sudut baca cabang PIK.', 'Copper'),
      ],
    },
    {
      id: 8,
      ptName: 'PT Mega Ritel Mandiri',
      brandName: 'Mega Lifestyle Mall',
      industry: 'Ritel & Pusat Perbelanjaan',
      address: 'Jl. Thamrin Boulevard No. 10',
      city: 'Jakarta Pusat',
      country: 'Indonesia',
      website: 'https://megaritel.co.id',
      companyPhone: '021-3190-5500',
      companyEmail: 'storeops@megaritel.co.id',
      npwp: '08.552.667.4-022.000',
      companySize: '> 500 Karyawan',
      leadSource: 'Portal Ruangrupa Living',
      interestedProduct: 'Rak Buku Modular Raka 3-Susun, Meja Tamu Minimalis Nala',
      businessNeeds: 'Pengadaan rak display koridor VIP & meja area concierge pusat perbelanjaan.',
      estimatedValueIdr: 98000000,
      cooperationNotes: 'Pembayaran termin 14 hari setelah serah terima barang di gudang mal.',
      assignedStaff: 'C',
      prospectStatus: 'Approve',
      initialCommunicationNote: 'Fokus efisiensi modul rak beroda untuk area pameran ritel.',
      isCustomer: true,
      isArchived: false,
      approvedAt: isoAt(65),
      approvedAtMs: nowMs - 65 * dayMs,
      convertedAt: fmtIdDate(nowMs - 65 * dayMs),
      convertedBy: 'C',
      createdAt: fmtIdDate(nowMs - 80 * dayMs),
      createdAtMs: nowMs - 80 * dayMs,
      pics: [
        {
          id: 9,
          fullName: 'Tania Wijaya',
          jobTitle: 'Leasing & Mall Asset Lead',
          department: 'Asset Management',
          whatsappPhone: '081244556677',
          email: 'tania@megaritel.co.id',
          relationshipNotes: 'Koordinator perlengkapan lounge mal',
          isPrimary: true,
        },
      ],
      activities: [],
      orders: [
        makeOrder(1, 'B2B-2026-0015', 1, 'Rak Buku Modular Raka 3-Susun', 18, 1490000, 0, 52, 'Lunas', 'C', 'Rak display koridor & lounge Q3.', 'Reguler'),
        makeOrder(2, 'B2B-2026-0016', 2, 'Meja Tamu Minimalis Nala', 24, 699000, 0, 16, 'Termin', 'C', 'Meja area VIP concierge mall.', 'Reguler'),
      ],
    },
    {
      id: 9,
      ptName: 'PT Bank Dana Cakra',
      brandName: 'Bank Cakra Priority Lounge',
      industry: 'Perbankan & Keuangan',
      address: 'Jl. Jend. Sudirman Kav. 52-53',
      city: 'Jakarta Selatan',
      country: 'Indonesia',
      website: 'https://bankcakra.co.id',
      companyPhone: '021-5299-1000',
      companyEmail: 'ga.procurement@bankcakra.co.id',
      npwp: '09.663.778.5-091.000',
      companySize: '> 500 Karyawan',
      leadSource: 'Referensi / Referral',
      interestedProduct: 'Kursi Santai Birka & Ottoman, Meja Kerja Studio Karya 105 cm',
      businessNeeds: 'Standarisasi kursi lounge nasabah prioritas & meja Relationship Manager.',
      estimatedValueIdr: 180000000,
      cooperationNotes: 'Vendor resmi pengadaan furnitur lounge cabang utama.',
      assignedStaff: 'C',
      prospectStatus: 'Approve',
      initialCommunicationNote: 'Lolos proses kurasi vendor perbankan nasional.',
      isCustomer: true,
      isArchived: false,
      approvedAt: isoAt(98),
      approvedAtMs: nowMs - 98 * dayMs,
      convertedAt: fmtIdDate(nowMs - 98 * dayMs),
      convertedBy: 'C',
      createdAt: fmtIdDate(nowMs - 112 * dayMs),
      createdAtMs: nowMs - 112 * dayMs,
      pics: [
        {
          id: 10,
          fullName: 'Budianto Halim',
          jobTitle: 'Head of Premises & Corporate Real Estate',
          department: 'Premises Management',
          whatsappPhone: '081188776611',
          email: 'budianto@bankcakra.co.id',
          relationshipNotes: 'Kontak pengadaan furnitur cabang prioritas',
          isPrimary: true,
        },
      ],
      activities: [],
      orders: [
        makeOrder(1, 'B2B-2026-0017', 4, 'Kursi Santai Birka & Ottoman', 16, 2690000, 0, 84, 'Lunas', 'C', 'Priority Lounge Sudirman & Pondok Indah.', 'Reguler'),
        makeOrder(2, 'B2B-2026-0018', 5, 'Meja Kerja Studio Karya 105 cm', 18, 1890000, 0, 24, 'Lunas', 'C', 'Meja Relationship Manager kantor wilayah.', 'Reguler'),
      ],
    },
    {
      id: 10,
      ptName: 'PT Lintas Ekspedisi Nusantara',
      brandName: 'LintasLog Hub',
      industry: 'Logistik & Pergudangan',
      address: 'Kawasan Industri MM2100 Blok E2, Cikarang',
      city: 'Bekasi',
      country: 'Indonesia',
      website: 'https://lintaslog.id',
      companyPhone: '021-8980-3322',
      companyEmail: 'facility@lintaslog.id',
      npwp: '10.774.889.6-413.000',
      companySize: '201 - 500 Karyawan',
      leadSource: 'Cold Outreach Advisory',
      interestedProduct: 'Rak Buku Modular Raka 3-Susun, Meja Kerja Studio Karya 105 cm',
      businessNeeds: 'Pengadaan rak arsip & meja kerja ruang kendali operasional hub Cikarang.',
      estimatedValueIdr: 130000000,
      cooperationNotes: 'Koordinasi pengiriman langsung ke kawasan industri MM2100.',
      assignedStaff: 'A',
      prospectStatus: 'Approve',
      initialCommunicationNote: 'Disetujui oleh GM Operasional Cikarang.',
      isCustomer: true,
      isArchived: false,
      approvedAt: isoAt(55),
      approvedAtMs: nowMs - 55 * dayMs,
      convertedAt: fmtIdDate(nowMs - 55 * dayMs),
      convertedBy: 'A',
      createdAt: fmtIdDate(nowMs - 70 * dayMs),
      createdAtMs: nowMs - 70 * dayMs,
      pics: [
        {
          id: 11,
          fullName: 'Teguh Santosa',
          jobTitle: 'Facility & Property Manager',
          department: 'Facility',
          whatsappPhone: '081322114455',
          email: 'teguh@lintaslog.id',
          relationshipNotes: 'Kontak pengadaan kantor hub Cikarang',
          isPrimary: true,
        },
      ],
      activities: [],
      orders: [
        makeOrder(1, 'B2B-2026-0019', 1, 'Rak Buku Modular Raka 3-Susun', 22, 1490000, 0, 42, 'Lunas', 'A', 'Rak arsip operasional hub MM2100.', 'Reguler'),
        makeOrder(2, 'B2B-2026-0020', 5, 'Meja Kerja Studio Karya 105 cm', 16, 1890000, 0, 10, 'Lunas', 'A', 'Meja control tower operasional.', 'Reguler'),
      ],
    },
    {
      id: 11,
      ptName: 'PT Karya Baja Presisi',
      brandName: 'Karya Industrial Estate',
      industry: 'Manufaktur & Kawasan Industri',
      address: 'Kawasan Industri KIIC Lot K-8, Karawang',
      city: 'Karawang',
      country: 'Indonesia',
      website: 'https://karyabaja.co.id',
      companyPhone: '0267-845-2200',
      companyEmail: 'purchasing@karyabaja.co.id',
      npwp: '11.885.990.7-408.000',
      companySize: '> 500 Karyawan',
      leadSource: 'Portal Ruangrupa Living',
      interestedProduct: 'Kabinet Laci 6-Susun Arsa, Meja Kerja Studio Karya 105 cm',
      businessNeeds: 'Pengadaan kabinet QC & meja kantor R&D kawasan industri KIIC Karawang.',
      estimatedValueIdr: 110000000,
      cooperationNotes: 'PO resmi per kuartal untuk perlengkapan kantor pabrik.',
      assignedStaff: 'F',
      prospectStatus: 'Approve',
      initialCommunicationNote: 'Fokus kerapian arsip teknik dan durabilitas kabinet beroda.',
      isCustomer: true,
      isArchived: false,
      approvedAt: isoAt(72),
      approvedAtMs: nowMs - 72 * dayMs,
      convertedAt: fmtIdDate(nowMs - 72 * dayMs),
      convertedBy: 'F',
      createdAt: fmtIdDate(nowMs - 85 * dayMs),
      createdAtMs: nowMs - 85 * dayMs,
      pics: [
        {
          id: 12,
          fullName: 'Wahyu Nugroho',
          jobTitle: 'Plant Facility Director',
          department: 'Procurement & Engineering',
          whatsappPhone: '081566778899',
          email: 'wahyu@karyabaja.co.id',
          relationshipNotes: 'Kontak pengadaan kantor & fasilitas pabrik',
          isPrimary: true,
        },
      ],
      activities: [],
      orders: [
        makeOrder(1, 'B2B-2026-0021', 6, 'Kabinet Laci 6-Susun Arsa', 18, 1990000, 0, 60, 'Lunas', 'F', 'Kabinet dokumen QC gedung produksi.', 'Reguler'),
        makeOrder(2, 'B2B-2026-0022', 5, 'Meja Kerja Studio Karya 105 cm', 15, 1890000, 0, 18, 'Lunas', 'F', 'Meja kantor R&D Karawang.', 'Reguler'),
      ],
    },
    {
      id: 12,
      ptName: 'PT Visual Kreasi Studio',
      brandName: 'VisiKrea Compound',
      industry: 'Properti Kreatif & Media',
      address: 'Jl. Kemang Timur No. 32',
      city: 'Jakarta Selatan',
      country: 'Indonesia',
      website: 'https://visikrea.studio',
      companyPhone: '021-7190-6677',
      companyEmail: 'studio@visikrea.studio',
      npwp: '12.996.101.8-014.000',
      companySize: '11 - 50 Karyawan',
      leadSource: 'Datang Langsung ke Toko',
      interestedProduct: 'Meja Kerja Studio Karya 105 cm, Lampu Kerja Arsitek Senja',
      businessNeeds: 'Pengadaan workstation tim desain & lampu arsitek untuk studio Kemang.',
      estimatedValueIdr: 72000000,
      cooperationNotes: 'Mengutamakan pencahayaan meja fokus dan manajemen kabel rapi.',
      assignedStaff: 'G',
      prospectStatus: 'Approve',
      initialCommunicationNote: 'Kontrak cepat setelah kunjungan showroom Kemang.',
      isCustomer: true,
      isArchived: false,
      approvedAt: isoAt(90),
      approvedAtMs: nowMs - 90 * dayMs,
      convertedAt: fmtIdDate(nowMs - 90 * dayMs),
      convertedBy: 'G',
      createdAt: fmtIdDate(nowMs - 98 * dayMs),
      createdAtMs: nowMs - 98 * dayMs,
      pics: [
        {
          id: 13,
          fullName: 'Fajar Ramadhan',
          jobTitle: 'Creative Director',
          department: 'Creative',
          whatsappPhone: '081277889911',
          email: 'fajar@visikrea.studio',
          relationshipNotes: 'Memilih langsung seri Karya dan lampu Senja',
          isPrimary: true,
        },
      ],
      activities: [],
      orders: [
        makeOrder(1, 'B2B-2026-0023', 5, 'Meja Kerja Studio Karya 105 cm', 14, 1890000, 0, 80, 'Lunas', 'G', 'Meja kerja tim desain studio produksi.', 'Reguler'),
        makeOrder(2, 'B2B-2026-0024', 7, 'Lampu Kerja Arsitek Senja', 20, 799000, 0, 29, 'Lunas', 'G', 'Lampu kerja meja ilustrator Kemang.', 'Reguler'),
      ],
    },
    {
      id: 13,
      ptName: 'PT Ruang Kolaborasi Jakarta',
      brandName: 'KolabSpace Properties',
      industry: 'Coworking & Komersial',
      address: 'Jl. Menteng Raya No. 29',
      city: 'Jakarta Pusat',
      country: 'Indonesia',
      website: 'https://kolabspace.id',
      companyPhone: '021-3908-7744',
      companyEmail: 'hello@kolabspace.id',
      npwp: '13.107.212.9-071.000',
      companySize: '51 - 200 Karyawan',
      leadSource: 'Datang Langsung ke Toko',
      interestedProduct: 'Meja Tamu Minimalis Nala, Meja Kerja Studio Karya 105 cm, Kursi Santai Birka & Ottoman',
      businessNeeds: 'Pengadaan meja member, meja tamu lounge, dan kursi baca 3 cabang coworking Jakarta.',
      estimatedValueIdr: 175000000,
      cooperationNotes: 'Pelanggan korporat Tier Copper aktif.',
      assignedStaff: 'C',
      prospectStatus: 'Approve',
      initialCommunicationNote: 'Mitra strategis pengadaan furnitur ruang kerja bersama Jakarta.',
      isCustomer: true,
      isArchived: false,
      approvedAt: isoAt(130),
      approvedAtMs: nowMs - 130 * dayMs,
      convertedAt: fmtIdDate(nowMs - 130 * dayMs),
      convertedBy: 'C',
      createdAt: fmtIdDate(nowMs - 140 * dayMs),
      createdAtMs: nowMs - 140 * dayMs,
      pics: [
        {
          id: 14,
          fullName: 'Nadia Putri',
          jobTitle: 'Head of Real Estate & Space',
          department: 'Expansion',
          whatsappPhone: '081388991100',
          email: 'nadia@kolabspace.id',
          relationshipNotes: 'Kontak pengadaan furnitur cabang baru',
          isPrimary: true,
        },
      ],
      activities: [],
      orders: [
        makeOrder(1, 'B2B-2026-0025', 2, 'Meja Tamu Minimalis Nala', 22, 699000, 0, 120, 'Lunas', 'C', 'Meja area lounge Menteng Raya.', 'Reguler'),
        makeOrder(2, 'B2B-2026-0026', 5, 'Meja Kerja Studio Karya 105 cm', 20, 1890000, 0, 66, 'Lunas', 'C', 'Meja kerja member Blok M & Tebet.', 'Reguler'),
        makeOrder(3, 'B2B-2026-0027', 4, 'Kursi Santai Birka & Ottoman', 10, 2690000, 3, 8, 'Lunas', 'C', 'Kursi baca lounge coworking.', 'Copper'),
      ],
    },
    {
      id: 14,
      ptName: 'PT Energi Surya Khatulistiwa',
      brandName: 'SuryaGreen Tower',
      industry: 'Energi & Gedung Berkelanjutan',
      address: 'Gedung Energy Lt. 15, SCBD',
      city: 'Jakarta Selatan',
      country: 'Indonesia',
      website: 'https://suryagreen.co.id',
      companyPhone: '021-5140-8899',
      companyEmail: 'procurement@suryagreen.co.id',
      npwp: '14.218.323.0-054.000',
      companySize: '201 - 500 Karyawan',
      leadSource: 'Cold Outreach Advisory',
      interestedProduct: 'Meja Kerja Studio Karya 105 cm, Rak Buku Modular Raka 3-Susun',
      businessNeeds: 'Peremajaan furnitur ruang kerja ramah material kayu bersertifikat kantor SCBD.',
      estimatedValueIdr: 95000000,
      cooperationNotes: 'Menunggu persetujuan anggaran Q1 komite pengadaan.',
      assignedStaff: 'F',
      prospectStatus: 'Interest',
      initialCommunicationNote: 'Tertarik dengan katalog furnitur kayu birch & putih matte Ruangrupa Living.',
      isCustomer: false,
      isArchived: false,
      createdAt: fmtIdDate(nowMs - 18 * dayMs),
      createdAtMs: nowMs - 18 * dayMs,
      pics: [
        {
          id: 15,
          fullName: 'Rizal Hakim',
          jobTitle: 'Corporate Real Estate Lead',
          department: 'Corporate',
          whatsappPhone: '081266554433',
          email: 'rizal@suryagreen.co.id',
          relationshipNotes: 'Menekankan standar material ramah lingkungan',
          isPrimary: true,
        },
      ],
      activities: [],
    },
    {
      id: 15,
      ptName: 'PT Jaringan Prima Telekom',
      brandName: 'PrimaTel Data Campus',
      industry: 'Telekomunikasi & Infrastruktur',
      address: 'Jl. Gatot Subroto Kav. 38',
      city: 'Jakarta Selatan',
      country: 'Indonesia',
      website: 'https://primatel.id',
      companyPhone: '021-5200-4400',
      companyEmail: 'workspace@primatel.id',
      npwp: '15.329.434.1-063.000',
      companySize: '> 500 Karyawan',
      leadSource: 'Portal Ruangrupa Living',
      interestedProduct: 'Kabinet Laci 6-Susun Arsa, Meja Kerja Studio Karya 105 cm',
      businessNeeds: 'Pengadaan kabinet perangkat & meja operator NOC Gatot Subroto.',
      estimatedValueIdr: 112000000,
      cooperationNotes: 'Standar manajemen kabel rapi & laci perangkat tahan lama.',
      assignedStaff: 'F',
      prospectStatus: 'Approve',
      initialCommunicationNote: 'Sudah menyelesaikan 2 fase pengiriman meja & kabinet NOC.',
      isCustomer: true,
      isArchived: false,
      approvedAt: isoAt(50),
      approvedAtMs: nowMs - 50 * dayMs,
      convertedAt: fmtIdDate(nowMs - 50 * dayMs),
      convertedBy: 'F',
      createdAt: fmtIdDate(nowMs - 65 * dayMs),
      createdAtMs: nowMs - 65 * dayMs,
      pics: [
        {
          id: 16,
          fullName: 'Aditya Mahendra',
          jobTitle: 'Infrastructure & Property Mgr',
          department: 'Engineering',
          whatsappPhone: '081155443322',
          email: 'aditya@primatel.id',
          relationshipNotes: 'Kontak pengadaan ruang operator infrastruktur',
          isPrimary: true,
        },
      ],
      activities: [],
      orders: [
        makeOrder(1, 'B2B-2026-0028', 6, 'Kabinet Laci 6-Susun Arsa', 18, 1990000, 0, 40, 'Lunas', 'F', 'Kabinet perangkat ruang operator.', 'Reguler'),
        makeOrder(2, 'B2B-2026-0029', 5, 'Meja Kerja Studio Karya 105 cm', 16, 1890000, 0, 11, 'Lunas', 'F', 'Meja operator NOC 24/7.', 'Reguler'),
      ],
    },
    {
      id: 16,
      ptName: 'PT Biofarma Medika Utama',
      brandName: 'BioMed Science Park',
      industry: 'Farmasi & Riset',
      address: 'Jl. Pasteur No. 41',
      city: 'Bandung',
      country: 'Indonesia',
      website: 'https://biomedlab.id',
      companyPhone: '022-2034-5566',
      companyEmail: 'ga@biomedlab.id',
      npwp: '16.430.545.2-423.000',
      companySize: '201 - 500 Karyawan',
      leadSource: 'Referensi / Referral',
      interestedProduct: 'Kabinet Laci 6-Susun Arsa, Rak Buku Modular Raka 3-Susun',
      businessNeeds: 'Pengadaan rak referensi lab & laci arsip gedung administrasi Bandung.',
      estimatedValueIdr: 82000000,
      cooperationNotes: 'Sedang tahap verifikasi spesifikasi dan jadwal kirim ke Bandung.',
      assignedStaff: 'S',
      prospectStatus: 'Follow Up',
      initialCommunicationNote: 'Sudah dijadwalkan pengiriman sampel produk ke Pasteur Bandung.',
      isCustomer: false,
      isArchived: false,
      createdAt: fmtIdDate(nowMs - 15 * dayMs),
      createdAtMs: nowMs - 15 * dayMs,
      pics: [
        {
          id: 17,
          fullName: 'Lestari Dewi',
          jobTitle: 'Facility Planning Lead',
          department: 'Administration',
          whatsappPhone: '081344556622',
          email: 'lestari@biomedlab.id',
          relationshipNotes: 'Kontak perencanaan fasilitas Bandung',
          isPrimary: true,
        },
      ],
      activities: [],
    },
    {
      id: 17,
      ptName: 'CV Panggung Karya Indonesia',
      brandName: 'KaryaEvent & MICE Venue',
      industry: 'Konvensi & Properti Venue',
      address: 'Jl. BSD Boulevard Barat No. 8',
      city: 'Tangerang',
      country: 'Indonesia',
      website: 'https://karyaevent.id',
      companyPhone: '021-5316-7788',
      companyEmail: 'prod@karyaevent.id',
      npwp: '17.541.656.3-451.000',
      companySize: '11 - 50 Karyawan',
      leadSource: 'Portal Ruangrupa Living',
      interestedProduct: 'Kursi Santai Birka & Ottoman, Rak Buku Modular Raka 3-Susun',
      businessNeeds: 'Pengadaan kursi VIP lounge dan rak katalog modular beroda untuk venue pameran BSD.',
      estimatedValueIdr: 84000000,
      cooperationNotes: 'Menyukai mobilitas roda pengunci untuk tata pameran yang dinamis.',
      assignedStaff: 'C',
      prospectStatus: 'Approve',
      initialCommunicationNote: 'Pelanggan tetap untuk pengadaan furnitur venue konvensi.',
      isCustomer: true,
      isArchived: false,
      approvedAt: isoAt(68),
      approvedAtMs: nowMs - 68 * dayMs,
      convertedAt: fmtIdDate(nowMs - 68 * dayMs),
      convertedBy: 'C',
      createdAt: fmtIdDate(nowMs - 80 * dayMs),
      createdAtMs: nowMs - 80 * dayMs,
      pics: [
        {
          id: 18,
          fullName: 'Yoga Pratama',
          jobTitle: 'Venue Development Director',
          department: 'Development',
          whatsappPhone: '081211998877',
          email: 'yoga@karyaevent.id',
          relationshipNotes: 'Koordinator perlengkapan paviliun pameran BSD',
          isPrimary: true,
        },
      ],
      activities: [],
      orders: [
        makeOrder(1, 'B2B-2026-0030', 4, 'Kursi Santai Birka & Ottoman', 12, 2690000, 0, 56, 'Lunas', 'C', 'Kursi VIP lounge paviliun BSD.', 'Reguler'),
        makeOrder(2, 'B2B-2026-0031', 1, 'Rak Buku Modular Raka 3-Susun', 16, 1490000, 0, 13, 'Lunas', 'C', 'Rak katalog ruang pamer pameran.', 'Reguler'),
      ],
    },
    {
      id: 18,
      ptName: 'PT Pesona Bahari Bali',
      brandName: 'Bahari Villas & Resort',
      industry: 'Pariwisata & Resort',
      address: 'Jl. Pantai Berawa No. 108, Canggu',
      city: 'Badung',
      country: 'Indonesia',
      website: 'https://pesonabahari.com',
      companyPhone: '0361-844-9900',
      companyEmail: 'resort@pesonabahari.com',
      npwp: '18.652.767.4-906.000',
      companySize: '51 - 200 Karyawan',
      leadSource: 'Datang Langsung ke Toko',
      interestedProduct: 'Rangka Tempat Tidur Kama Queen, Kursi Santai Birka & Ottoman, Meja Tamu Minimalis Nala',
      businessNeeds: 'Pengadaan rangka tempat tidur Kama, kursi santai Birka & meja tamu Nala di Canggu dan Uluwatu.',
      estimatedValueIdr: 235000000,
      cooperationNotes: 'Pengiriman bertahap per klaster vila Bali.',
      assignedStaff: 'G',
      prospectStatus: 'Approve',
      initialCommunicationNote: 'Set tempat tidur Kama & kursi Birka disetujui pemilik resor.',
      isCustomer: true,
      isArchived: false,
      approvedAt: isoAt(110),
      approvedAtMs: nowMs - 110 * dayMs,
      convertedAt: fmtIdDate(nowMs - 110 * dayMs),
      convertedBy: 'G',
      createdAt: fmtIdDate(nowMs - 125 * dayMs),
      createdAtMs: nowMs - 125 * dayMs,
      pics: [
        {
          id: 19,
          fullName: 'Made Wirawan',
          jobTitle: 'Resort Development Director',
          department: 'Management',
          whatsappPhone: '081899007766',
          email: 'made@pesonabahari.com',
          relationshipNotes: 'Kontak kontrak furnitur vila & resor Bali',
          isPrimary: true,
        },
      ],
      activities: [],
      orders: [
        makeOrder(1, 'B2B-2026-0032', 3, 'Rangka Tempat Tidur Kama Queen', 12, 4290000, 0, 95, 'Lunas', 'G', 'Set kamar utama klaster vila Canggu.', 'Reguler'),
        makeOrder(2, 'B2B-2026-0033', 4, 'Kursi Santai Birka & Ottoman', 16, 2690000, 0, 44, 'Lunas', 'G', 'Kursi santai lobby & villa terrace.', 'Reguler'),
        makeOrder(3, 'B2B-2026-0034', 2, 'Meja Tamu Minimalis Nala', 24, 699000, 3, 6, 'Termin', 'G', 'Meja tamu unit vila Uluwatu.', 'Copper'),
        makeOrder(4, 'B2B-2026-0052', 7, 'Lampu Kerja Arsitek Senja', 18, 799000, 0, 3, 'Dibatalkan', 'G', 'Pesanan lampu ekspansi dibatalkan karena revisi jadwal.', 'Copper'),
      ],
    },
    {
      id: 19,
      ptName: 'PT Agro Makmur Sejati',
      brandName: 'AgroMart Logistics Park',
      industry: 'Agribisnis & Kawasan Distribusi',
      address: 'Jl. Pajajaran No. 77',
      city: 'Bogor',
      country: 'Indonesia',
      website: 'https://agromakmur.co.id',
      companyPhone: '0251-832-4411',
      companyEmail: 'kantor@agromakmur.co.id',
      npwp: '19.763.878.5-404.000',
      companySize: '51 - 200 Karyawan',
      leadSource: 'Cold Outreach Advisory',
      interestedProduct: 'Meja Kerja Studio Karya 105 cm',
      businessNeeds: 'Pengadaan meja kerja kantor pusat distribusi agribisnis terpadu di Bogor.',
      estimatedValueIdr: 55000000,
      cooperationNotes: 'Prospek ditolak / ditunda setelah evaluasi anggaran pengadaan.',
      assignedStaff: 'A',
      prospectStatus: 'Reject',
      initialCommunicationNote: 'Lead ditunda karena perubahan jadwal renovasi kantor.',
      isCustomer: false,
      isArchived: false,
      createdAt: fmtIdDate(nowMs - 5 * dayMs),
      createdAtMs: nowMs - 5 * dayMs,
      pics: [
        {
          id: 20,
          fullName: 'Haryanto Kusumo',
          jobTitle: 'Head of Corporate Assets',
          department: 'General Affairs',
          whatsappPhone: '081522334466',
          email: 'haryanto@agromakmur.co.id',
          relationshipNotes: 'Kontak awal pengadaan kantor Bogor',
          isPrimary: true,
        },
      ],
      activities: [],
    },
    {
      id: 20,
      ptName: 'Lembaga Inkubasi Bisnis Daerah',
      brandName: 'UMKM Creative Hub Yogyakarta',
      industry: 'Pemerintahan & Layanan Publik',
      address: 'Jl. Merdeka Selatan No. 19',
      city: 'Yogyakarta',
      country: 'Indonesia',
      website: 'https://umkmcenter-yogya.go.id',
      companyPhone: '0274-512-900',
      companyEmail: 'layanan@umkmcenter-yogya.go.id',
      npwp: '20.874.989.6-541.000',
      companySize: '51 - 200 Karyawan',
      leadSource: 'Datang Langsung ke Toko',
      interestedProduct: 'Rak Buku Modular Raka 3-Susun, Meja Kerja Studio Karya 105 cm',
      businessNeeds: 'Pengadaan rak display produk lokal dan meja pelatihan bisnis Yogyakarta.',
      estimatedValueIdr: 98000000,
      cooperationNotes: 'Follow-up jadwal presentasi katalog furnitur di e-procurement daerah.',
      assignedStaff: 'S',
      prospectStatus: 'Follow Up',
      initialCommunicationNote: 'Menunggu konfirmasi jadwal demo produk Ruangrupa Living di Yogyakarta.',
      isCustomer: false,
      isArchived: false,
      createdAt: fmtIdDate(nowMs - 12 * dayMs),
      createdAtMs: nowMs - 12 * dayMs,
      pics: [
        {
          id: 21,
          fullName: 'Sri Mulyaniati',
          jobTitle: 'Koordinator Program Gedung & Fasilitas',
          department: 'Program Publik',
          whatsappPhone: '081399112244',
          email: 'sri@umkmcenter-yogya.go.id',
          relationshipNotes: 'Kontak pengadaan gedung inkubator',
          isPrimary: true,
        },
      ],
      activities: [],
    },
  ].map((comp) => {
    const c = comp as ServerB2bCompany;
    const inferredSource = inferCustomerSourceFromLeadSource(c.leadSource);
    const completedCount = c.isCustomer
      ? (c.orders || []).filter(
          (o) => o.paymentStatus !== 'Dibatalkan' && o.paymentStatus !== 'Menunggu Pembayaran'
        ).length
      : 0;
    const tierInfo = getServerLoyaltyTierByCount(completedCount);
    return {
      ...c,
      prospectStatus: normalizeServerProspectStatus(c.prospectStatus),
      province: c.province || inferProvinceFromCity(c.city),
      customerSource: c.customerSource || inferredSource,
      firstTouchAttribution: c.firstTouchAttribution || inferredSource,
      lastTouchAttribution: c.lastTouchAttribution || inferredSource,
      sourceHistory: c.sourceHistory || [],
      completedPurchaseCount: completedCount,
      loyaltyTier: tierInfo.tier,
      loyaltyDiscountPercent: tierInfo.discountPercent,
    };
  });
}

function isoDateFromOffset(nowMs: number, offsetDays: number): string {
  return new Date(nowMs + offsetDays * 86400000).toISOString().slice(0, 10);
}

function computeDeadlineMsFromIso(dateIso: string, timeStr: string): number {
  const cleanDate = /^\d{4}-\d{2}-\d{2}$/.test(dateIso)
    ? dateIso
    : new Date().toISOString().slice(0, 10);
  const cleanTime = /^\d{2}:\d{2}$/.test(timeStr) ? timeStr : '17:00';
  const parsed = Date.parse(`${cleanDate}T${cleanTime}:00+07:00`);
  return Number.isFinite(parsed) ? parsed : Date.now();
}

export function formatLateDurationLabel(deadlineMs: number, nowMs: number = Date.now()): string {
  const diffMs = Math.max(0, nowMs - deadlineMs);
  const totalHours = Math.floor(diffMs / 3600000);
  if (totalHours < 1) {
    const mins = Math.max(1, Math.floor(diffMs / 60000));
    return `Telat ${mins} menit`;
  }
  if (totalHours < 24) {
    return `Telat ${totalHours} jam`;
  }
  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  return remHours > 0 ? `Telat ${days} hari ${remHours} jam` : `Telat ${days} hari`;
}

export function buildExpandedWorkSchedules(
  companies: ServerB2bCompany[],
  nowMs: number = Date.now()
): ServerWorkScheduleItem[] {
  const staffTemplates: Record<
    string,
    {
      fullName: string;
      items: Array<{
        companyIdx: number;
        offsetDays: number;
        dueTime: string;
        activityTitle: string;
        notes: string;
        done: boolean;
      }>;
    }
  > = {
    A: {
      fullName: 'Karyawan A',
      items: [
        {
          companyIdx: 0,
          offsetDays: -4,
          dueTime: '14:00',
          activityTitle: 'Presentasi Katalog Meja Kerja & Rak Modular',
          notes: 'Paparan penawaran meja kerja Karya & rak Raka untuk 6 lantai Alam Sutera.',
          done: false,
        },
        {
          companyIdx: 4,
          offsetDays: -1,
          dueTime: '16:30',
          activityTitle: 'Kirim Revisi Penawaran Ekspansi Furnitur',
          notes: 'Kirim ulang rincian unit meja & rangka Kama untuk lantai 19.',
          done: false,
        },
        {
          companyIdx: 1,
          offsetDays: 0,
          dueTime: '17:00',
          activityTitle: 'Review Pengiriman Lampu Senja & Meja Karya',
          notes: 'Finalisasi jadwal pengiriman furnitur kantor pemasaran Tower B.',
          done: false,
        },
        {
          companyIdx: 9,
          offsetDays: -6,
          dueTime: '15:00',
          activityTitle: 'Serah Terima Rak Arsip Raka MM2100',
          notes: 'Verifikasi kelengkapan 22 unit rak beroda di gudang Cikarang.',
          done: true,
        },
      ],
    },
    S: {
      fullName: 'Karyawan S',
      items: [
        {
          companyIdx: 5,
          offsetDays: -3,
          dueTime: '11:30',
          activityTitle: 'Konfirmasi Sampel Kursi Birka Lounge VIP',
          notes: 'Pastikan sampel kain corduroy & kabinet Arsa diterima manajemen RS.',
          done: false,
        },
        {
          companyIdx: 6,
          offsetDays: 0,
          dueTime: '16:00',
          activityTitle: 'Koordinasi Pengiriman Meja Nala Flagship',
          notes: 'Jadwalkan pengiriman set meja tamu dan lampu arsitek cabang PIK.',
          done: false,
        },
        {
          companyIdx: 15,
          offsetDays: -5,
          dueTime: '15:30',
          activityTitle: 'Kirim Sampel Kabinet Laci Arsa Bandung',
          notes: 'Koordinasi penerimaan sampel kabinet & rak lab Pasteur.',
          done: true,
        },
        {
          companyIdx: 19,
          offsetDays: 2,
          dueTime: '17:00',
          activityTitle: 'Demo Katalog Furnitur Galeri UMKM',
          notes: 'Presentasi spesifikasi rak modular & meja pelatihan Yogyakarta.',
          done: false,
        },
      ],
    },
    C: {
      fullName: 'Karyawan C',
      items: [
        {
          companyIdx: 7,
          offsetDays: -2,
          dueTime: '13:00',
          activityTitle: 'Follow-up Termin Pengadaan Meja Nala',
          notes: 'Follow-up berita acara serah terima meja concierge Thamrin.',
          done: false,
        },
        {
          companyIdx: 8,
          offsetDays: 0,
          dueTime: '15:30',
          activityTitle: 'Presentasi Paket Lounge Cabang Prioritas',
          notes: 'Ajukan bundling kursi santai Birka & meja kerja Karya untuk cabang wilayah.',
          done: false,
        },
        {
          companyIdx: 12,
          offsetDays: -4,
          dueTime: '17:00',
          activityTitle: 'Kirim Tambahan Kursi Birka Blok M',
          notes: 'Konfirmasi serah terima 10 unit kursi santai lounge coworking.',
          done: true,
        },
        {
          companyIdx: 16,
          offsetDays: 1,
          dueTime: '16:00',
          activityTitle: 'Review Jadwal Kirim Paviliun BSD',
          notes: 'Sinkronisasi pengiriman rak Raka beroda untuk pameran kuartal berjalan.',
          done: false,
        },
      ],
    },
    G: {
      fullName: 'Karyawan G',
      items: [
        {
          companyIdx: 2,
          offsetDays: -5,
          dueTime: '16:00',
          activityTitle: 'Koordinasi Penataan Kursi Birka Lobby Hotel',
          notes: 'Finalisasi penempatan kursi lounge & rak Raka butik hotel.',
          done: false,
        },
        {
          companyIdx: 3,
          offsetDays: -1,
          dueTime: '12:00',
          activityTitle: 'Klarifikasi Jumlah Unit Meja & Rak Kampus',
          notes: 'Meeting teknis rincian unit furnitur bersama tim Surabaya.',
          done: false,
        },
        {
          companyIdx: 17,
          offsetDays: 0,
          dueTime: '18:00',
          activityTitle: 'Inspeksi Unit Rangka Kama Vila Uluwatu',
          notes: 'Pengecekan instalasi meja tamu Nala & rangka tempat tidur di vila.',
          done: false,
        },
        {
          companyIdx: 11,
          offsetDays: -3,
          dueTime: '14:00',
          activityTitle: 'Serah Terima Lampu Arsitek Senja',
          notes: 'Serahkan 20 unit lampu meja arsitek untuk tim kreatif Kemang.',
          done: true,
        },
      ],
    },
    F: {
      fullName: 'Karyawan F',
      items: [
        {
          companyIdx: 10,
          offsetDays: -3,
          dueTime: '10:30',
          activityTitle: 'Verifikasi Perakitan Kabinet Arsa Pabrik',
          notes: 'Inspeksi kualitas 18 unit kabinet laci QC KIIC Karawang.',
          done: false,
        },
        {
          companyIdx: 13,
          offsetDays: 0,
          dueTime: '17:00',
          activityTitle: 'Presentasi Spesifikasi Material SCBD',
          notes: 'Paparan garansi rangka & sertifikasi material furnitur kantor.',
          done: false,
        },
        {
          companyIdx: 14,
          offsetDays: -2,
          dueTime: '15:00',
          activityTitle: 'Laporan Pengiriman Workstation NOC',
          notes: 'Serahkan BA instalasi meja kerja Karya & kabinet Arsa.',
          done: true,
        },
        {
          companyIdx: 18,
          offsetDays: 3,
          dueTime: '16:00',
          activityTitle: 'Follow-up Kebutuhan Kantor Bogor',
          notes: 'Catat histori evaluasi anggaran pengadaan kantor distribusi.',
          done: false,
        },
      ],
    },
  };

  const schedules: ServerWorkScheduleItem[] = [];
  let seq = 1;
  const safeCompanies = companies.length > 0 ? companies : [];

  for (const [picUsername, cfg] of Object.entries(staffTemplates)) {
    for (const item of cfg.items) {
      const comp = safeCompanies[item.companyIdx % Math.max(1, safeCompanies.length)];
      if (!comp) continue;
      const schedIso = isoDateFromOffset(nowMs, item.offsetDays);
      const deadlineMs = computeDeadlineMsFromIso(schedIso, item.dueTime);
      const createdAtMs = nowMs + (item.offsetDays - 1) * 86400000;
      const isDone = item.done;

      schedules.push({
        id: seq,
        scheduleCode: `JDW-2026-${String(seq).padStart(4, '0')}`,
        companyId: comp.id,
        ptName: comp.ptName,
        brandName: comp.brandName,
        industry: comp.industry,
        city: comp.city,
        companyPicName: comp.pics[0]?.fullName || '-',
        companyPicPhone: comp.pics[0]?.whatsappPhone || '-',
        picUsername,
        picFullName: cfg.fullName,
        activityTitle: item.activityTitle,
        notes: item.notes,
        scheduledDate: schedIso,
        dueDate: schedIso,
        dueTime: item.dueTime,
        deadlineMs,
        status: isDone ? 'Selesai' : 'Terjadwal',
        completedAt: isDone ? fmtIdDate(deadlineMs - 3600000, true) : undefined,
        completedAtMs: isDone ? deadlineMs - 3600000 : null,
        createdBy: picUsername,
        createdAt: fmtIdDate(createdAtMs, true),
        createdAtMs,
      });
      seq += 1;
    }
  }

  return schedules.sort((a, b) => a.deadlineMs - b.deadlineMs);
}

export function syncOverdueWorkNotifications(
  schedules: ServerWorkScheduleItem[],
  existing: ServerWorkOverdueNotification[],
  nowMs: number = Date.now()
): ServerWorkOverdueNotification[] {
  const byScheduleId = new Map<number, ServerWorkOverdueNotification>();
  for (const n of existing) {
    byScheduleId.set(n.scheduleId, { ...n });
  }
  let nextId = existing.reduce((m, n) => Math.max(m, n.id), 0) + 1;

  for (const sched of schedules) {
    const existingNotif = byScheduleId.get(sched.id);
    const isOverdue = sched.status !== 'Selesai' && nowMs > sched.deadlineMs;

    if (isOverdue) {
      const lateLabel = formatLateDurationLabel(sched.deadlineMs, nowMs);
      if (existingNotif) {
        existingNotif.lateDurationLabel = lateLabel;
        existingNotif.isResolved = false;
        existingNotif.title = `Jadwal Terlambat • Tim ${sched.picUsername}`;
        existingNotif.message = `${sched.picFullName} (${sched.picUsername}) melewati batas waktu "${sched.activityTitle}" untuk ${sched.ptName} (${lateLabel}).`;
      } else {
        byScheduleId.set(sched.id, {
          id: nextId++,
          scheduleId: sched.id,
          scheduleCode: sched.scheduleCode,
          companyId: sched.companyId,
          ptName: sched.ptName,
          picUsername: sched.picUsername,
          picFullName: sched.picFullName,
          activityTitle: sched.activityTitle,
          notes: sched.notes,
          dueDate: sched.dueDate,
          dueTime: sched.dueTime,
          deadlineMs: sched.deadlineMs,
          lateDurationLabel: lateLabel,
          title: `Jadwal Terlambat • Tim ${sched.picUsername}`,
          message: `${sched.picFullName} (${sched.picUsername}) melewati batas waktu "${sched.activityTitle}" untuk ${sched.ptName} (${lateLabel}).`,
          targetAudience: 'admin',
          isRead: false,
          isResolved: false,
          createdAt: fmtIdDate(sched.deadlineMs, true),
          createdAtMs: sched.deadlineMs,
        });
      }
    } else if (existingNotif && sched.status === 'Selesai') {
      existingNotif.isResolved = true;
    }
  }

  return Array.from(byScheduleId.values()).sort(
    (a, b) => Number(a.isResolved) - Number(b.isResolved) || b.deadlineMs - a.deadlineMs
  );
}
