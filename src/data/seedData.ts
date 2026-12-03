import {
  B2bCompany,
  B2bCompanyOrder,
  CUSTOMER_SOURCES,
  CustomerSource,
  EarlyWarningThresholdConfig,
  LoyaltyConfig,
  LoyaltyTier,
  MagnumCrmDatabase,
  StoreProduct,
  WorkOverdueNotification,
  WorkScheduleItem,
  normalizeB2bProspectStatus,
} from '../types/crm';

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

export function inferCustomerSourceFromLeadSource(leadSource?: string): CustomerSource {
  const s = (leadSource || '').trim().toLowerCase();
  if (!s) return 'Belum Diketahui';
  const exact = CUSTOMER_SOURCES.find((src) => src.toLowerCase() === s);
  if (exact) return exact;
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

export function normalizeLoyaltyTier(tier?: string): LoyaltyTier {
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

export function getB2bLoyaltyTierByCount(completedPaidCount: number): {
  tier: LoyaltyTier;
  discountPercent: number;
} {
  const count = Math.max(0, Math.floor(completedPaidCount || 0));
  if (count >= 15) return { tier: 'Gold', discountPercent: 15 };
  if (count >= 7) return { tier: 'Silver', discountPercent: 7 };
  if (count >= 3) return { tier: 'Copper', discountPercent: 3 };
  return { tier: 'Reguler', discountPercent: 0 };
}

export const DEFAULT_LOYALTY_CONFIG: LoyaltyConfig = {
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

export const DEFAULT_EARLY_WARNING_THRESHOLDS: EarlyWarningThresholdConfig = {
  furnitureInactivityDays: 180,
  loyalInactivityDays: 120,
  frequencyDropPct: 30,
  retentionDropPct: 10,
  emailOpenDropPct: 25,
  complaintSpikePct: 25,
};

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

export function computeDeadlineMsFromIso(dateIso: string, timeStr: string): number {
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

function fmtClientDate(ms: number, withTime = false): string {
  const d = new Date(ms);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const base = `${String(d.getDate()).padStart(2, '0')} ${months[d.getMonth()]} ${d.getFullYear()}`;
  if (!withTime) return base;
  return `${base}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function syncClientWorkNotifications(
  schedules: WorkScheduleItem[],
  existing: WorkOverdueNotification[],
  nowMs: number = Date.now()
): WorkOverdueNotification[] {
  const byScheduleId = new Map<number, WorkOverdueNotification>();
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
          createdAt: fmtClientDate(sched.deadlineMs, true),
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

const STORAGE_KEY = 'ruangrupa_b2b_crm_v1';

export const formatIdr = (amount: number): string =>
  'Rp ' + Math.round(amount).toLocaleString('id-ID');

export function formatResolutionDuration(startMs: number, endMs?: number | null): string {
  const diffMs = Math.max(0, (endMs ?? Date.now()) - startMs);
  const totalMinutes = Math.floor(diffMs / 60000);
  if (totalMinutes < 1) return 'Baru saja (< 1 mnt)';
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  if (days > 0) return `${days} hr ${remHours} jam`;
  if (hours > 0) return `${hours} jam ${mins} mnt`;
  return `${mins} menit`;
}

export const getEffectivePrice = (p: StoreProduct): number =>
  p.promoDiscount > 0 ? Math.round(p.price * (1 - p.promoDiscount / 100)) : p.price;

export function makeArchitecturalThumbSvg(code: string, subtitle: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120" fill="none"><rect width="160" height="120" rx="12" fill="#F6F3EC"/><rect x="8" y="8" width="144" height="104" rx="8" stroke="#DDD4C4" stroke-width="1.5" fill="#FAF8F4"/><path d="M26 76L62 42L98 76" stroke="#9A6B3F" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M74 76L104 48L134 76" stroke="#6E685F" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><rect x="44" y="58" width="36" height="24" rx="2" stroke="#24211D" stroke-width="1.75" fill="#EFEAE0"/><line x1="20" y1="88" x2="140" y2="88" stroke="#C59B6D" stroke-width="2"/><text x="20" y="28" fill="#9A6B3F" font-family="sans-serif" font-size="10" font-weight="700" letter-spacing="1">${code}</text><text x="20" y="103" fill="#6E685F" font-family="sans-serif" font-size="8.5" font-weight="600">${subtitle}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const INITIAL_RUANGRUPA_FURNITURE: StoreProduct[] = [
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

export const INITIAL_RUANGRUPA_PACKAGES: StoreProduct[] = INITIAL_RUANGRUPA_FURNITURE;

function buildClientExpandedB2bCompanies(nowMs: number = Date.now()): B2bCompany[] {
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
    loyaltyTierAtOrder?: LoyaltyTier
  ): B2bCompanyOrder => {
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
      createdAt: fmtClientDate(nowMs - daysAgo * dayMs),
    };
  };

  const specs: Array<{
    id: number;
    ptName: string;
    brandName: string;
    industry: string;
    city: string;
    assignedStaff: string;
    isCustomer: boolean;
    prospectStatus: B2bCompany['prospectStatus'];
    estimatedValueIdr: number;
    createdDaysAgo: number;
    approvedDaysAgo?: number;
    picName: string;
    picEmail: string;
    orders?: B2bCompanyOrder[];
  }> = [
    {
      id: 1,
      ptName: 'PT Arsitektur Ruang Nusantara',
      brandName: 'Nusantara Commercial Hub',
      industry: 'Korporasi & Perkantoran',
      city: 'Tangerang',
      assignedStaff: 'A',
      isCustomer: false,
      prospectStatus: 'Negosiasi',
      estimatedValueIdr: 120000000,
      createdDaysAgo: 19,
      picName: 'Irwan Wijaya',
      picEmail: 'irwan@ruangnusantara.co.id',
    },
    {
      id: 2,
      ptName: 'CV Graha Hunian Modern',
      brandName: 'Graha Residence & Co-Living',
      industry: 'Properti & Pengembang Residensial',
      city: 'Jakarta Utara',
      assignedStaff: 'A',
      isCustomer: true,
      prospectStatus: 'Approve',
      estimatedValueIdr: 195000000,
      createdDaysAgo: 90,
      approvedDaysAgo: 75,
      picName: 'Rina Marlina',
      picEmail: 'rina@grahahunian.id',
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
      city: 'Jakarta Selatan',
      assignedStaff: 'G',
      isCustomer: true,
      prospectStatus: 'Approve',
      estimatedValueIdr: 210000000,
      createdDaysAgo: 150,
      approvedDaysAgo: 140,
      picName: 'Hendra Kusuma',
      picEmail: 'hendra@indotama.com',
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
      city: 'Surabaya',
      assignedStaff: 'G',
      isCustomer: false,
      prospectStatus: 'Negosiasi',
      estimatedValueIdr: 95000000,
      createdDaysAgo: 9,
      picName: 'Bagas Prakoso',
      picEmail: 'bagas@kreasihub.id',
    },
    {
      id: 5,
      ptName: 'PT Awan Digital Nusantara',
      brandName: 'AwanCloud HQ',
      industry: 'Teknologi & SaaS',
      city: 'Jakarta Selatan',
      assignedStaff: 'A',
      isCustomer: true,
      prospectStatus: 'Approve',
      estimatedValueIdr: 155000000,
      createdDaysAgo: 210,
      approvedDaysAgo: 200,
      picName: 'Dimas Prasetyo',
      picEmail: 'dimas@awandigital.id',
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
      city: 'Bekasi',
      assignedStaff: 'S',
      isCustomer: true,
      prospectStatus: 'Approve',
      estimatedValueIdr: 140000000,
      createdDaysAgo: 110,
      approvedDaysAgo: 95,
      picName: 'dr. Ratna Sari',
      picEmail: 'ratna@mitrasehat.co.id',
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
      city: 'Jakarta Selatan',
      assignedStaff: 'S',
      isCustomer: true,
      prospectStatus: 'Approve',
      estimatedValueIdr: 115000000,
      createdDaysAgo: 115,
      approvedDaysAgo: 105,
      picName: 'Kevin Tanoto',
      picEmail: 'kevin@kopisenja.id',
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
      city: 'Jakarta Pusat',
      assignedStaff: 'C',
      isCustomer: true,
      prospectStatus: 'Approve',
      estimatedValueIdr: 98000000,
      createdDaysAgo: 80,
      approvedDaysAgo: 65,
      picName: 'Tania Wijaya',
      picEmail: 'tania@megaritel.co.id',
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
      city: 'Jakarta Selatan',
      assignedStaff: 'C',
      isCustomer: true,
      prospectStatus: 'Approve',
      estimatedValueIdr: 180000000,
      createdDaysAgo: 112,
      approvedDaysAgo: 98,
      picName: 'Budianto Halim',
      picEmail: 'budianto@bankcakra.co.id',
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
      city: 'Bekasi',
      assignedStaff: 'A',
      isCustomer: true,
      prospectStatus: 'Approve',
      estimatedValueIdr: 130000000,
      createdDaysAgo: 70,
      approvedDaysAgo: 55,
      picName: 'Teguh Santosa',
      picEmail: 'teguh@lintaslog.id',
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
      city: 'Karawang',
      assignedStaff: 'F',
      isCustomer: true,
      prospectStatus: 'Approve',
      estimatedValueIdr: 110000000,
      createdDaysAgo: 85,
      approvedDaysAgo: 72,
      picName: 'Wahyu Nugroho',
      picEmail: 'wahyu@karyabaja.co.id',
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
      city: 'Jakarta Selatan',
      assignedStaff: 'G',
      isCustomer: true,
      prospectStatus: 'Approve',
      estimatedValueIdr: 72000000,
      createdDaysAgo: 98,
      approvedDaysAgo: 90,
      picName: 'Fajar Ramadhan',
      picEmail: 'fajar@visikrea.studio',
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
      city: 'Jakarta Pusat',
      assignedStaff: 'C',
      isCustomer: true,
      prospectStatus: 'Approve',
      estimatedValueIdr: 175000000,
      createdDaysAgo: 140,
      approvedDaysAgo: 130,
      picName: 'Nadia Putri',
      picEmail: 'nadia@kolabspace.id',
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
      city: 'Jakarta Selatan',
      assignedStaff: 'F',
      isCustomer: false,
      prospectStatus: 'Interest',
      estimatedValueIdr: 95000000,
      createdDaysAgo: 18,
      picName: 'Rizal Hakim',
      picEmail: 'rizal@suryagreen.co.id',
    },
    {
      id: 15,
      ptName: 'PT Jaringan Prima Telekom',
      brandName: 'PrimaTel Data Campus',
      industry: 'Telekomunikasi & Infrastruktur',
      city: 'Jakarta Selatan',
      assignedStaff: 'F',
      isCustomer: true,
      prospectStatus: 'Approve',
      estimatedValueIdr: 112000000,
      createdDaysAgo: 65,
      approvedDaysAgo: 50,
      picName: 'Aditya Mahendra',
      picEmail: 'aditya@primatel.id',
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
      city: 'Bandung',
      assignedStaff: 'S',
      isCustomer: false,
      prospectStatus: 'Follow Up',
      estimatedValueIdr: 82000000,
      createdDaysAgo: 15,
      picName: 'Lestari Dewi',
      picEmail: 'lestari@biomedlab.id',
    },
    {
      id: 17,
      ptName: 'CV Panggung Karya Indonesia',
      brandName: 'KaryaEvent & MICE Venue',
      industry: 'Konvensi & Properti Venue',
      city: 'Tangerang',
      assignedStaff: 'C',
      isCustomer: true,
      prospectStatus: 'Approve',
      estimatedValueIdr: 84000000,
      createdDaysAgo: 80,
      approvedDaysAgo: 68,
      picName: 'Yoga Pratama',
      picEmail: 'yoga@karyaevent.id',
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
      city: 'Badung',
      assignedStaff: 'G',
      isCustomer: true,
      prospectStatus: 'Approve',
      estimatedValueIdr: 235000000,
      createdDaysAgo: 125,
      approvedDaysAgo: 110,
      picName: 'Made Wirawan',
      picEmail: 'made@pesonabahari.com',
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
      city: 'Bogor',
      assignedStaff: 'A',
      isCustomer: false,
      prospectStatus: 'Reject',
      estimatedValueIdr: 55000000,
      createdDaysAgo: 5,
      picName: 'Haryanto Kusumo',
      picEmail: 'haryanto@agromakmur.co.id',
    },
    {
      id: 20,
      ptName: 'Lembaga Inkubasi Bisnis Daerah',
      brandName: 'UMKM Creative Hub Yogyakarta',
      industry: 'Pemerintahan & Layanan Publik',
      city: 'Yogyakarta',
      assignedStaff: 'S',
      isCustomer: false,
      prospectStatus: 'Follow Up',
      estimatedValueIdr: 98000000,
      createdDaysAgo: 12,
      picName: 'Sri Mulyaniati',
      picEmail: 'sri@umkmcenter-yogya.go.id',
    },
  ];

  return specs.map((s) => {
    const completedCount = s.isCustomer
      ? (s.orders || []).filter(
          (o) =>
            o.paymentStatus !== 'Dibatalkan' &&
            o.paymentStatus !== 'Menunggu Pembayaran'
        ).length
      : 0;
    const tierInfo = getB2bLoyaltyTierByCount(completedCount);
    return {
      id: s.id,
      ptName: s.ptName,
      brandName: s.brandName,
      industry: s.industry,
      address: `Kawasan Komersial Utama, ${s.city}`,
      city: s.city,
      country: 'Indonesia',
      website: `https://${s.picEmail.split('@')[1] || 'ruangrupaliving.id'}`,
      companyPhone: `021-555-${String(1000 + s.id)}`,
      companyEmail: s.picEmail,
      npwp: `0${(s.id % 9) + 1}.456.789.0-0${String(s.id + 10)}.000`,
      companySize: s.estimatedValueIdr >= 150000000 ? '> 200 Karyawan' : '51 - 200 Karyawan',
      leadSource: 'Portal Ruangrupa Living',
      interestedProduct: 'Meja Kerja Studio Karya 105 cm, Rak Buku Modular Raka 3-Susun',
      businessNeeds: `Pengadaan paket furnitur interior & ruang kerja untuk ${s.brandName} di ${s.city}.`,
      estimatedValueIdr: s.estimatedValueIdr,
      cooperationNotes: 'Prioritaskan kurasi material, sampel warna, dan jadwal pengiriman ke lokasi.',
      assignedStaff: s.assignedStaff,
      prospectStatus: s.prospectStatus,
      initialCommunicationNote: s.isCustomer
        ? 'Resmi menjadi Customer Perusahaan B2B Ruangrupa Living.'
        : `Tahap pipeline pengadaan furnitur & interior: ${s.prospectStatus}.`,
      isCustomer: s.isCustomer,
      isArchived: false,
      loyaltyTier: tierInfo.tier,
      loyaltyDiscountPercent: tierInfo.discountPercent,
      completedPurchaseCount: completedCount,
      approvedAt: s.approvedDaysAgo ? isoAt(s.approvedDaysAgo) : undefined,
      approvedAtMs: s.approvedDaysAgo ? nowMs - s.approvedDaysAgo * dayMs : undefined,
      convertedAt: s.approvedDaysAgo ? fmtClientDate(nowMs - s.approvedDaysAgo * dayMs) : undefined,
      convertedBy: s.approvedDaysAgo ? s.assignedStaff : undefined,
      createdAt: fmtClientDate(nowMs - s.createdDaysAgo * dayMs),
      createdAtMs: nowMs - s.createdDaysAgo * dayMs,
      pics: [
        {
          id: s.id * 10 + 1,
          fullName: s.picName,
          jobTitle: 'Head of Real Estate & Procurement',
          department: 'Property & Corporate Ops',
          whatsappPhone: `08128899${String(1000 + s.id)}`,
          email: s.picEmail,
          relationshipNotes: 'Decision maker utama proyek properti',
          isPrimary: true,
        },
      ],
      activities: [
        {
          id: s.id * 100 + 1,
          activityType: 'Follow-up',
          channel: s.id % 2 === 0 ? 'Meeting' : 'WhatsApp',
          summary: `Konsultasi & review ruang lingkup ${s.brandName}`,
          detail: `Koordinasi lanjutan dengan ${s.picName} terkait proposal & timeline proyek.`,
          nextFollowUpDate: new Date(nowMs + ((s.id % 5) + 1) * dayMs).toISOString().slice(0, 10),
          isFollowUpDone: s.isCustomer && s.id % 2 === 0,
          createdBy: s.assignedStaff,
          createdAt: fmtClientDate(nowMs - Math.max(1, s.createdDaysAgo - 4) * dayMs),
        },
      ],
      orders: s.orders,
    };
  });
}

function buildClientExpandedWorkSchedules(
  companies: B2bCompany[],
  nowMs: number = Date.now()
): WorkScheduleItem[] {
  const isoAt = (offsetDays: number) =>
    new Date(nowMs + offsetDays * 86400000).toISOString().slice(0, 10);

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
          offsetDays: -2,
          dueTime: '14:00',
          activityTitle: 'Paparan Konsep Fit-Out Alam Sutera',
          notes: 'Presentasi studi kelayakan lantai 1-6 dan timeline supervisi proyek.',
          done: false,
        },
        {
          companyIdx: 1,
          offsetDays: 0,
          dueTime: '17:00',
          activityTitle: 'Review Retainer Podium Kelapa Gading',
          notes: 'Evaluasi laporan tenant mix bulanan & jadwal termin proyek.',
          done: false,
        },
        {
          companyIdx: 4,
          offsetDays: -5,
          dueTime: '16:00',
          activityTitle: 'Finalisasi Layout Lantai 19 Kuningan',
          notes: 'Penyerahan gambar kerja tata ruang ergonomis divisi produk.',
          done: true,
        },
        {
          companyIdx: 9,
          offsetDays: 2,
          dueTime: '11:00',
          activityTitle: 'Survey Masterplan MM2100 Cikarang',
          notes: 'Koordinasi sirkulasi armada logistik dan zona kantor hub.',
          done: false,
        },
      ],
    },
    S: {
      fullName: 'Karyawan S',
      items: [
        {
          companyIdx: 5,
          offsetDays: -1,
          dueTime: '11:00',
          activityTitle: 'Koordinasi Desain Sayap VIP Medis',
          notes: 'Verifikasi alur sirkulasi pasien & standar ruang tunggu rumah sakit.',
          done: false,
        },
        {
          companyIdx: 6,
          offsetDays: 0,
          dueTime: '16:30',
          activityTitle: 'Valuasi Lokasi Flagship Baru PIK',
          notes: 'Paparan hasil riset trafik pejalan kaki dan proyeksi sewa komersial.',
          done: false,
        },
        {
          companyIdx: 15,
          offsetDays: -4,
          dueTime: '15:00',
          activityTitle: 'Survey Tapak Kawasan Riset Bandung',
          notes: 'Kirim ringkasan kajian zoning kawasan Pasteur ke manajemen.',
          done: false,
        },
        {
          companyIdx: 19,
          offsetDays: 1,
          dueTime: '14:00',
          activityTitle: 'Paparan Portofolio Inkubator Jogja',
          notes: 'Siapkan presentasi moodboard galeri kurasi & ruang pelatihan.',
          done: false,
        },
      ],
    },
    C: {
      fullName: 'Karyawan C',
      items: [
        {
          companyIdx: 7,
          offsetDays: -3,
          dueTime: '13:00',
          activityTitle: 'Negosiasi Anchor Tenant Lantai 2',
          notes: 'Review draft perjanjian sewa komersial bersama tim leasing.',
          done: false,
        },
        {
          companyIdx: 8,
          offsetDays: 1,
          dueTime: '10:00',
          activityTitle: 'Standardisasi Lounge Nasabah Prioritas',
          notes: 'Review spesifikasi material oak dan travertine cabang Pondok Indah.',
          done: false,
        },
        {
          companyIdx: 12,
          offsetDays: -4,
          dueTime: '17:00',
          activityTitle: 'Valuasi Properti Blok M',
          notes: 'Penyerahan laporan hasil studi kelayakan akuisisi gedung baru.',
          done: true,
        },
        {
          companyIdx: 16,
          offsetDays: 1,
          dueTime: '16:00',
          activityTitle: 'Review Jadwal Paviliun BSD',
          notes: 'Sinkronisasi jadwal utilisasi marketing gallery kuartal berjalan.',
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
          activityTitle: 'Koordinasi Finishing Lobby Hotel',
          notes: 'Finalisasi detail batu travertine lobby & pencahayaan lounge Senayan.',
          done: false,
        },
        {
          companyIdx: 3,
          offsetDays: -1,
          dueTime: '12:00',
          activityTitle: 'Klarifikasi Scope Masterplan Kampus',
          notes: 'Meeting teknis cakupan zoning KDB/KLB bersama tim Surabaya.',
          done: false,
        },
        {
          companyIdx: 17,
          offsetDays: 0,
          dueTime: '18:00',
          activityTitle: 'Inspeksi Show Unit Vila Uluwatu',
          notes: 'Pengecekan kesesuaian material moodboard dengan unit fisik vila.',
          done: false,
        },
        {
          companyIdx: 11,
          offsetDays: -3,
          dueTime: '14:00',
          activityTitle: 'Serah Terima Gambar Kerja Fit-Out',
          notes: 'Serahkan paket gambar final tata letak compound studio Kemang.',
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
          activityTitle: 'Verifikasi Kelengkapan SLF Pabrik',
          notes: 'Inspeksi dokumen audit struktur dan proteksi kebakaran KIIC Karawang.',
          done: false,
        },
        {
          companyIdx: 13,
          offsetDays: 0,
          dueTime: '17:00',
          activityTitle: 'Audit Efisiensi Energi SCBD',
          notes: 'Presentasi awal temuan penghematan energi HVAC dan pencahayaan.',
          done: false,
        },
        {
          companyIdx: 14,
          offsetDays: -2,
          dueTime: '15:00',
          activityTitle: 'Laporan Due Diligence MEP NOC',
          notes: 'Serahkan laporan hasil inspeksi daya cadangan & beban lantai data.',
          done: true,
        },
        {
          companyIdx: 18,
          offsetDays: 3,
          dueTime: '16:00',
          activityTitle: 'Kajian Kelayakan Tapak Bogor',
          notes: 'Jadwalkan survei awal kondisi lahan pusat distribusi agribisnis.',
          done: false,
        },
      ],
    },
  };

  const schedules: WorkScheduleItem[] = [];
  let seq = 1;
  for (const [picUsername, cfg] of Object.entries(staffTemplates)) {
    for (const item of cfg.items) {
      const comp = companies[item.companyIdx % Math.max(1, companies.length)];
      if (!comp) continue;
      const schedIso = isoAt(item.offsetDays);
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
        completedAt: isDone ? fmtClientDate(deadlineMs - 3600000, true) : undefined,
        completedAtMs: isDone ? deadlineMs - 3600000 : null,
        createdBy: picUsername,
        createdAt: fmtClientDate(createdAtMs, true),
        createdAtMs,
      });
      seq += 1;
    }
  }
  return schedules.sort((a, b) => a.deadlineMs - b.deadlineMs);
}

const initialCompanies = buildClientExpandedB2bCompanies(Date.now());
const initialSchedules = buildClientExpandedWorkSchedules(initialCompanies, Date.now());
const initialWorkNotifications = syncClientWorkNotifications(initialSchedules, [], Date.now());

export const INITIAL_DB: MagnumCrmDatabase = {
  products: INITIAL_RUANGRUPA_PACKAGES,
  orders: [],
  b2bCompanies: initialCompanies,
  b2bDiscounts: [
    {
      id: 1,
      code: 'RRL-CORP-12',
      title: 'Paket Pengadaan Furnitur Kantor & Studio 12%',
      discountType: 'percent',
      discountValue: 12,
      minOrderIdr: 15000000,
      minQty: 5,
      targetScope: 'all',
      validUntil: '2026-12-31',
      notes: 'Berlaku untuk pemesanan furnitur korporat minimal 5 unit atau senilai Rp 15 juta.',
      isActive: true,
      createdBy: 'A',
      createdAt: '15 Nov 2026',
    },
    {
      id: 2,
      code: 'RRL-LOUNGE-15',
      title: 'Set Lounge & Hospitality Kursi Birka 15%',
      discountType: 'percent',
      discountValue: 15,
      minOrderIdr: 25000000,
      minQty: 6,
      targetScope: 'product',
      targetProductId: 4,
      targetProductName: 'Kursi Santai Birka & Ottoman',
      validUntil: '2026-12-31',
      notes: 'Khusus jaringan hotel, coworking space, dan lounge perusahaan.',
      isActive: true,
      createdBy: 'G',
      createdAt: '20 Nov 2026',
    },
  ],
  workSchedules: initialSchedules,
  workNotifications: initialWorkNotifications,
  marketingCosts: [],
  loyaltyConfig: structuredClone(DEFAULT_LOYALTY_CONFIG),
  couponRedemptions: [],
  emailCampaigns: [],
  websitePromos: [],
  websiteEngagementEvents: [],
  customerSurveys: [],
  customerComplaints: [],
  earlyWarningThresholds: structuredClone(DEFAULT_EARLY_WARNING_THRESHOLDS),
  earlyWarningCases: [],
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
      position: 'Head of Furniture & CRM',
      monthlyTaskTarget: 10,
      status: 'Active',
    },
    {
      id: 2,
      employeeCode: 'EMP-A',
      identifier: 'A',
      fullName: 'Karyawan A',
      email: 'a.team@ruangrupaliving.id',
      phone: '081288990001',
      role: 'staff',
      department: 'Furnitur Korporat',
      position: 'Senior Furniture Consultant',
      monthlyTaskTarget: 8,
      status: 'Active',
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
    },
    {
      id: 4,
      employeeCode: 'EMP-C',
      identifier: 'C',
      fullName: 'Karyawan C',
      email: 'c.team@ruangrupaliving.id',
      phone: '081288990003',
      role: 'staff',
      department: 'Corporate Supply',
      position: 'B2B Account Advisor',
      monthlyTaskTarget: 8,
      status: 'Active',
    },
    {
      id: 5,
      employeeCode: 'EMP-G',
      identifier: 'G',
      fullName: 'Karyawan G',
      email: 'g.team@ruangrupaliving.id',
      phone: '081288990004',
      role: 'staff',
      department: 'Interior & Staging',
      position: 'Interior Product Specialist',
      monthlyTaskTarget: 8,
      status: 'Active',
    },
    {
      id: 6,
      employeeCode: 'EMP-F',
      identifier: 'F',
      fullName: 'Karyawan F',
      email: 'f.team@ruangrupaliving.id',
      phone: '081288990005',
      role: 'staff',
      department: 'Logistik & Instalasi',
      position: 'Quality & Delivery Lead',
      monthlyTaskTarget: 8,
      status: 'Active',
    },
  ],
  settings: {
    companyName: 'Ruangrupa Living',
    email: 'halo@ruangrupaliving.id',
    whatsapp: '+62 811-9008-7766',
    address: 'Jl. Kemang Raya No. 48, Jakarta Selatan 12730',
    announcement:
      'Koleksi furnitur minimalis Ruangrupa Living — 7 produk unggulan siap kirim, keranjang belanja terintegrasi, dan harga khusus B2B.',
  },
  b2bDraft: null,
};

export function loadCrmDb(): MagnumCrmDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const base = structuredClone(INITIAL_DB);
    if (!raw) {
      return {
        ...base,
        b2bCompanies: base.b2bCompanies.map((c) => {
          const inferred = inferCustomerSourceFromLeadSource(c.leadSource);
          return {
            ...c,
            province: c.province || inferProvinceFromCity(c.city),
            customerSource: c.customerSource || inferred,
            firstTouchAttribution: c.firstTouchAttribution || inferred,
            lastTouchAttribution: c.lastTouchAttribution || inferred,
            sourceHistory: c.sourceHistory || [],
          };
        }),
      };
    }
    const parsed = JSON.parse(raw) as Partial<MagnumCrmDatabase>;
    const rawProducts = Array.isArray(parsed.products) ? parsed.products : [];
    const hasStaleProducts =
      rawProducts.length === 0 ||
      rawProducts.some(
        (p) =>
          (p.sku || '').startsWith('RRP-') ||
          !(p.image || '').startsWith('/assets/furniture/') ||
          !p.image ||
          p.image.startsWith('data:image/svg+xml')
      );
    const nextProducts = hasStaleProducts ? base.products : rawProducts;
    const furnitureNameById = new Map(base.products.map((p) => [p.id, p.name]));

    const rawCompanies = parsed.b2bCompanies ?? base.b2bCompanies;
    return {
      ...base,
      ...parsed,
      products: nextProducts,
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      b2bCompanies: rawCompanies.map((c) => {
        const inferred = inferCustomerSourceFromLeadSource(c.leadSource);
        const migratedOrders = Array.isArray(c.orders)
          ? c.orders.map((o) => ({
              ...o,
              productName: hasStaleProducts && o.productId && furnitureNameById.has(o.productId)
                ? furnitureNameById.get(o.productId)!
                : o.productName,
            }))
          : c.orders;
        const completedCount = c.isCustomer
          ? (Array.isArray(migratedOrders) ? migratedOrders : []).filter(
              (o) =>
                o.paymentStatus !== 'Dibatalkan' &&
                o.paymentStatus !== 'Menunggu Pembayaran'
            ).length
          : 0;
        const tierInfo = getB2bLoyaltyTierByCount(completedCount);
        return {
          ...c,
          prospectStatus: normalizeB2bProspectStatus(c.prospectStatus),
          province: c.province || inferProvinceFromCity(c.city),
          customerSource: c.customerSource || inferred,
          firstTouchAttribution: c.firstTouchAttribution || inferred,
          lastTouchAttribution: c.lastTouchAttribution || inferred,
          sourceHistory: c.sourceHistory || [],
          orders: migratedOrders,
          completedPurchaseCount: completedCount,
          loyaltyTier: tierInfo.tier,
          loyaltyDiscountPercent: tierInfo.discountPercent,
        };
      }),
      b2bDiscounts: hasStaleProducts
        ? base.b2bDiscounts
        : Array.isArray(parsed.b2bDiscounts)
        ? parsed.b2bDiscounts
        : base.b2bDiscounts,
      workSchedules: parsed.workSchedules?.length ? parsed.workSchedules : base.workSchedules,
      workNotifications: Array.isArray(parsed.workNotifications)
        ? parsed.workNotifications
        : base.workNotifications,
      marketingCosts: Array.isArray(parsed.marketingCosts) ? parsed.marketingCosts : [],
      loyaltyConfig: structuredClone(DEFAULT_LOYALTY_CONFIG),
      couponRedemptions: Array.isArray(parsed.couponRedemptions)
        ? parsed.couponRedemptions.map((cp) => ({
            ...cp,
            targetTier: cp.targetTier === 'ALL' ? 'ALL' : normalizeLoyaltyTier(cp.targetTier),
          }))
        : [],
      emailCampaigns: Array.isArray(parsed.emailCampaigns)
        ? parsed.emailCampaigns.map((ec) => ({
            ...ec,
            targetSegment:
              ec.targetSegment === 'ALL' || ec.targetSegment === 'PurchaseHistory'
                ? ec.targetSegment
                : normalizeLoyaltyTier(ec.targetSegment),
          }))
        : [],
      websitePromos: Array.isArray(parsed.websitePromos)
        ? parsed.websitePromos.map((wp) => ({
            ...wp,
            targetTier: wp.targetTier === 'ALL' ? 'ALL' : normalizeLoyaltyTier(wp.targetTier),
          }))
        : [],
      websiteEngagementEvents: Array.isArray(parsed.websiteEngagementEvents)
        ? parsed.websiteEngagementEvents
        : [],
      customerSurveys: Array.isArray(parsed.customerSurveys) ? parsed.customerSurveys : [],
      customerComplaints: Array.isArray(parsed.customerComplaints) ? parsed.customerComplaints : [],
      earlyWarningThresholds:
        parsed.earlyWarningThresholds ?? structuredClone(DEFAULT_EARLY_WARNING_THRESHOLDS),
      earlyWarningCases: Array.isArray(parsed.earlyWarningCases) ? parsed.earlyWarningCases : [],
      users: parsed.users?.length ? parsed.users : base.users,
      settings:
        hasStaleProducts || !parsed.settings || parsed.settings.companyName === 'Ruangrupa Properti'
          ? base.settings
          : parsed.settings,
      b2bDraft: parsed.b2bDraft ?? null,
    };
  } catch {
    return structuredClone(INITIAL_DB);
  }
}

export function saveCrmDb(db: MagnumCrmDatabase): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function resetCrmDb(): MagnumCrmDatabase {
  const fresh = structuredClone(INITIAL_DB);
  saveCrmDb(fresh);
  return fresh;
}
