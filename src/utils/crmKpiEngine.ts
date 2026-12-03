import {
  B2bCompany,
  B2bCompanyOrder,
  CUSTOMER_SOURCES,
  CustomerComplaintRecord,
  CustomerSource,
  CustomerSurveyRecord,
  EarlyWarningCaseRecord,
  EarlyWarningHandlingStatus,
  EarlyWarningSeverity,
  EarlyWarningThresholdConfig,
  LoyaltyConfig,
  LoyaltyTier,
  MagnumCrmDatabase,
  normalizeB2bProspectStatus,
} from '../types/crm';
import {
  DEFAULT_EARLY_WARNING_THRESHOLDS,
  DEFAULT_LOYALTY_CONFIG,
  formatIdr,
  getB2bLoyaltyTierByCount,
  inferCustomerSourceFromLeadSource,
  inferProvinceFromCity,
} from '../data/seedData';
import { parseCrmDateMs } from './analyticsEngine';

export type KpiPeriodPreset = 'all' | '30d' | '90d' | '1y' | 'custom';

export interface KpiMetricResult {
  key: string;
  label: string;
  category: string;
  value: number | null;
  displayValue: string;
  unit: '%' | 'IDR' | 'skor' | 'pelanggan' | 'transaksi';
  prevValue: number | null;
  prevDisplayValue: string;
  deltaValue: number | null;
  deltaLabel: string;
  trendDirection: 'up' | 'down' | 'neutral';
  higherIsBetter: boolean;
  sampleSize: number;
  formula: string;
  calculationDetail: string;
  dataSource: string;
  periodLabel: string;
  limitationNote?: string;
}

export interface CustomerLoyaltyProfile {
  companyId: number;
  ptName: string;
  brandName: string;
  city: string;
  province: string;
  assignedStaff: string;
  customerSource: CustomerSource;
  isCustomer: boolean;
  prospectStatus: string;
  /** Only paid & completed purchases on official B2B customer accounts */
  ordersCount: number;
  /** Unpaid or canceled transactions excluded from tier progression */
  excludedOrdersCount: number;
  discountPercent: number;
  nextTier: LoyaltyTier | null;
  nextTierMinPurchases: number | null;
  purchasesNeededForNextTier: number;
  totalGrossSpendIdr: number;
  totalDiscountIdr: number;
  totalNetSpendIdr: number;
  realizedRevenueIdr: number;
  avgOrderValueIdr: number | null;
  lastOrderMs: number | null;
  daysSinceLastOrder: number | null;
  tier: LoyaltyTier;
  potentiallyInactive: boolean;
  /** Qualifying completed paid orders */
  orders: B2bCompanyOrder[];
  /** Complete transaction history (including unpaid/canceled) for Admin visibility */
  allOrders: B2bCompanyOrder[];
}

export interface LocationTrendRow {
  locationKey: string;
  province: string;
  city: string;
  customersCount: number;
  uniqueBuyers: number;
  successfulOrdersCount: number;
  prevOrdersCount: number;
  totalRevenueIdr: number;
  prevRevenueIdr: number;
  revenueDeltaPct: number | null;
  purchaseFrequency: number | null;
  repeatPurchaseRatePct: number | null;
  retentionRatePct: number | null;
  averageOrderValueIdr: number | null;
  topProductName: string;
  topProductUnits: number;
  favoriteCategory: string;
}

export interface EvaluatedWarningItem {
  alertKey: string;
  companyId: number;
  companyName: string;
  issueType: string;
  decliningIndicator: string;
  prevValue: string;
  currValue: string;
  pctChange: number | null;
  severity: EarlyWarningSeverity;
  recommendedAction: string;
  alertDate: string;
  alertDateMs: number;
  handlingStatus: EarlyWarningHandlingStatus;
  handlingNotes: string;
  updatedBy?: string;
  activityHistory: Array<{ date: string; summary: string; channel: string }>;
}

export interface B2bDiscountPricingResult {
  eligible: boolean;
  blockedReason?: string;
  grossAmountIdr: number;
  discountPercent: number;
  discountAmountIdr: number;
  netAmountIdr: number;
  loyaltyDiscountApplied: boolean;
}

export const ACTIVE_CUSTOMER_DEFINITION =
  'Customer B2B resmi (isCustomer = true / status Approve) dengan transaksi berstatus dibayar & selesai (bukan Dibatalkan maupun Menunggu Pembayaran).';

/**
 * Ketentuan #1 & #2: Hitung hanya transaksi yang berhasil dibayar dan diselesaikan.
 * Transaksi batal ('Dibatalkan') dan belum dibayar ('Menunggu Pembayaran') tidak dihitung.
 */
export function isCompletedPaidOrder(order?: Pick<B2bCompanyOrder, 'paymentStatus'> | null): boolean {
  if (!order) return false;
  return (
    order.paymentStatus !== 'Dibatalkan' &&
    order.paymentStatus !== 'Menunggu Pembayaran'
  );
}

/**
 * Penentuan tingkatan loyalitas B2B berdasarkan jumlah pembelian selesai & dibayar:
 * - < 3 = Reguler (0%)
 * - 3..6 = Copper (3%)
 * - 7..14 = Silver (7%)
 * - >= 15 = Gold (15%)
 */
export function getB2bLoyaltyTier(
  completedPaidCount: number,
  config?: LoyaltyConfig
): {
  tier: LoyaltyTier;
  discountPercent: number;
  nextTier: LoyaltyTier | null;
  nextTierMinPurchases: number | null;
  purchasesNeededForNextTier: number;
} {
  const count = Math.max(0, Math.floor(completedPaidCount || 0));
  const rules = config?.tierRules?.length ? config.tierRules : DEFAULT_LOYALTY_CONFIG.tierRules;

  // Sort ascending by minPurchases to locate highest achieved tier & next tier
  const asc = [...rules].sort((a, b) => a.minPurchases - b.minPurchases);
  let achieved = asc[0] || { tier: 'Reguler' as LoyaltyTier, minPurchases: 0, maxPurchases: 2, discountPercent: 0, benefitSummary: '' };
  for (const r of asc) {
    if (count >= r.minPurchases) {
      achieved = r;
    }
  }

  // Also cross-check canonical mapping if rules lack exact bounds
  const canonical = getB2bLoyaltyTierByCount(count);
  const tier = achieved?.tier || canonical.tier;
  const discountPercent =
    typeof achieved?.discountPercent === 'number'
      ? achieved.discountPercent
      : canonical.discountPercent;

  const nextRule = asc.find((r) => r.minPurchases > count) || null;
  return {
    tier,
    discountPercent,
    nextTier: nextRule ? nextRule.tier : null,
    nextTierMinPurchases: nextRule ? nextRule.minPurchases : null,
    purchasesNeededForNextTier: nextRule ? Math.max(0, nextRule.minPurchases - count) : 0,
  };
}

/**
 * Rumus diskon loyalitas B2B:
 *   Diskon = Harga Produk * Persentase Diskon
 *   Total Pembayaran = Harga Produk - Diskon
 * Ketentuan #8: Hanya berlaku untuk customer perusahaan B2B (isCustomer === true).
 * Ketentuan #9: Pastikan diskon tidak diterapkan dua kali pada transaksi yang sama.
 */
export function calculateB2bDiscountPricing(params: {
  grossAmountIdr: number;
  isCustomer: boolean;
  discountPercent: number;
  alreadyDiscounted?: boolean;
}): B2bDiscountPricingResult {
  const gross = Math.max(0, Math.round(params.grossAmountIdr || 0));

  if (!params.isCustomer) {
    return {
      eligible: false,
      blockedReason: 'Diskon loyalitas hanya berlaku untuk customer perusahaan B2B resmi.',
      grossAmountIdr: gross,
      discountPercent: 0,
      discountAmountIdr: 0,
      netAmountIdr: gross,
      loyaltyDiscountApplied: false,
    };
  }

  if (params.alreadyDiscounted) {
    return {
      eligible: false,
      blockedReason: 'Diskon loyalitas sudah diterapkan pada transaksi ini dan tidak dapat digandakan.',
      grossAmountIdr: gross,
      discountPercent: 0,
      discountAmountIdr: 0,
      netAmountIdr: gross,
      loyaltyDiscountApplied: true,
    };
  }

  const pct = Math.max(0, Math.min(100, Number(params.discountPercent) || 0));
  const discountAmountIdr = Math.min(gross, Math.round((gross * pct) / 100));
  const netAmountIdr = Math.max(0, gross - discountAmountIdr);

  return {
    eligible: true,
    grossAmountIdr: gross,
    discountPercent: pct,
    discountAmountIdr,
    netAmountIdr,
    loyaltyDiscountApplied: pct > 0,
  };
}

export function resolvePeriodWindow(
  preset: KpiPeriodPreset,
  customStart: string,
  customEnd: string,
  companies: B2bCompany[],
  nowMs: number = Date.now()
): {
  startMs: number;
  endMs: number;
  prevStartMs: number;
  prevEndMs: number;
  periodLabel: string;
} {
  const endObj = new Date(nowMs);
  endObj.setHours(23, 59, 59, 999);
  let endMs = endObj.getTime();
  let startMs: number;
  let periodLabel: string;

  if (preset === '30d') {
    const s = new Date(endMs);
    s.setDate(s.getDate() - 29);
    s.setHours(0, 0, 0, 0);
    startMs = s.getTime();
    periodLabel = '30 Hari Terakhir';
  } else if (preset === '90d') {
    const s = new Date(endMs);
    s.setDate(s.getDate() - 89);
    s.setHours(0, 0, 0, 0);
    startMs = s.getTime();
    periodLabel = '90 Hari Terakhir';
  } else if (preset === '1y') {
    const s = new Date(endMs);
    s.setFullYear(s.getFullYear() - 1);
    s.setHours(0, 0, 0, 0);
    startMs = s.getTime();
    periodLabel = '12 Bulan Terakhir';
  } else if (preset === 'custom' && customStart && customEnd) {
    const sParsed = Date.parse(`${customStart}T00:00:00+07:00`);
    const eParsed = Date.parse(`${customEnd}T23:59:59+07:00`);
    startMs = Number.isFinite(sParsed) ? sParsed : endMs - 89 * 86400000;
    endMs = Number.isFinite(eParsed) ? eParsed : endMs;
    if (startMs > endMs) [startMs, endMs] = [endMs, startMs];
    periodLabel = `${customStart} s/d ${customEnd}`;
  } else {
    let earliest = endMs - 179 * 86400000;
    for (const c of companies) {
      const cMs = parseCrmDateMs(c.createdAt, c.createdAtMs, nowMs);
      if (cMs < earliest) earliest = cMs;
      for (const o of c.orders || []) {
        const oMs = parseCrmDateMs(o.orderDate || o.createdAt, o.orderDateMs, nowMs);
        if (oMs < earliest) earliest = oMs;
      }
    }
    const s = new Date(earliest);
    s.setHours(0, 0, 0, 0);
    startMs = s.getTime();
    periodLabel = 'Semua Periode';
  }

  const durationMs = Math.max(86400000, endMs - startMs);
  const prevEndMs = startMs - 1;
  const prevStartMs = prevEndMs - durationMs;

  return { startMs, endMs, prevStartMs, prevEndMs, periodLabel };
}

export function deduplicateSuccessfulOrders(
  companies: B2bCompany[],
  nowMs: number = Date.now()
): Array<{ company: B2bCompany; order: B2bCompanyOrder; orderMs: number }> {
  const seenKeys = new Set<string>();
  const rows: Array<{ company: B2bCompany; order: B2bCompanyOrder; orderMs: number }> = [];

  for (const company of companies) {
    if (company.isArchived || !company.isCustomer) continue;
    for (const order of company.orders || []) {
      if (!isCompletedPaidOrder(order)) continue;
      const dedupeKey = `${company.id}:${order.orderNumber || order.id}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);
      const orderMs = parseCrmDateMs(order.orderDate || order.createdAt, order.orderDateMs, nowMs);
      rows.push({ company, order, orderMs });
    }
  }
  return rows;
}

export function computeCustomerLoyaltyProfiles(
  db: MagnumCrmDatabase,
  nowMs: number = Date.now()
): CustomerLoyaltyProfile[] {
  const cfg: LoyaltyConfig = db.loyaltyConfig || DEFAULT_LOYALTY_CONFIG;
  const companies = db.b2bCompanies.filter((c) => !c.isArchived);
  const allValidOrders = deduplicateSuccessfulOrders(companies, nowMs);

  const ordersByComp = new Map<number, Array<{ order: B2bCompanyOrder; orderMs: number }>>();
  for (const row of allValidOrders) {
    const list = ordersByComp.get(row.company.id) || [];
    list.push({ order: row.order, orderMs: row.orderMs });
    ordersByComp.set(row.company.id, list);
  }

  const cycleDays = 180;

  return companies.map((comp) => {
    const rawOrders = (comp.isCustomer ? comp.orders || [] : [])
      .slice()
      .sort(
        (a, b) =>
          parseCrmDateMs(b.orderDate || b.createdAt, b.orderDateMs, nowMs) -
          parseCrmDateMs(a.orderDate || a.createdAt, a.orderDateMs, nowMs)
      );

    const validList = (ordersByComp.get(comp.id) || []).sort((a, b) => b.orderMs - a.orderMs);
    const ordersCount = comp.isCustomer ? validList.length : 0;
    const excludedOrdersCount = comp.isCustomer ? Math.max(0, rawOrders.length - validList.length) : 0;

    const totalGrossSpendIdr = validList.reduce((s, x) => s + (x.order.grossAmountIdr || 0), 0);
    const totalNetSpendIdr = validList.reduce((s, x) => s + (x.order.netAmountIdr || 0), 0);
    const totalDiscountIdr = Math.max(0, totalGrossSpendIdr - totalNetSpendIdr);
    const realizedRevenueIdr = totalNetSpendIdr;

    const lastOrderMs = validList[0]?.orderMs ?? null;
    const daysSinceLastOrder =
      lastOrderMs !== null ? Math.max(0, Math.floor((nowMs - lastOrderMs) / 86400000)) : null;

    // Tier & Discount strictly for official B2B corporate customers (isCustomer === true)
    const tierInfo = comp.isCustomer
      ? getB2bLoyaltyTier(ordersCount, cfg)
      : {
          tier: 'Reguler' as LoyaltyTier,
          discountPercent: 0,
          nextTier: 'Copper' as LoyaltyTier,
          nextTierMinPurchases: 3,
          purchasesNeededForNextTier: 3,
        };

    const potentiallyInactive =
      comp.isCustomer &&
      daysSinceLastOrder !== null &&
      daysSinceLastOrder > Math.round(cycleDays * 0.67);

    const avgOrderValueIdr = ordersCount > 0 ? Math.round(totalNetSpendIdr / ordersCount) : null;

    return {
      companyId: comp.id,
      ptName: comp.ptName,
      brandName: comp.brandName,
      city: comp.city,
      province: comp.province || inferProvinceFromCity(comp.city),
      assignedStaff: comp.assignedStaff,
      customerSource: comp.customerSource || inferCustomerSourceFromLeadSource(comp.leadSource),
      isCustomer: comp.isCustomer,
      prospectStatus: normalizeB2bProspectStatus(comp.prospectStatus),
      ordersCount,
      excludedOrdersCount,
      discountPercent: tierInfo.discountPercent,
      nextTier: tierInfo.nextTier,
      nextTierMinPurchases: tierInfo.nextTierMinPurchases,
      purchasesNeededForNextTier: tierInfo.purchasesNeededForNextTier,
      totalGrossSpendIdr,
      totalDiscountIdr,
      totalNetSpendIdr,
      realizedRevenueIdr,
      avgOrderValueIdr,
      lastOrderMs,
      daysSinceLastOrder,
      tier: tierInfo.tier,
      potentiallyInactive,
      orders: validList.map((x) => x.order),
      allOrders: rawOrders,
    };
  });
}

export function computeLocationTrends(
  db: MagnumCrmDatabase,
  filters: {
    period: KpiPeriodPreset;
    customStart: string;
    customEnd: string;
    province: string;
    city: string;
    category: string;
    productId: string;
  },
  nowMs: number = Date.now()
): {
  rows: LocationTrendRow[];
  periodLabel: string;
  provinces: string[];
  cities: string[];
  categories: string[];
  totalCustomersInScope: number;
  totalOrdersInScope: number;
  totalRevenueInScope: number;
} {
  const { startMs, endMs, prevStartMs, prevEndMs, periodLabel } = resolvePeriodWindow(
    filters.period,
    filters.customStart,
    filters.customEnd,
    db.b2bCompanies,
    nowMs
  );

  const productCatById = new Map<number, string>();
  const productCatByName = new Map<string, string>();
  for (const p of db.products) {
    productCatById.set(p.id, p.category);
    productCatByName.set(p.name.toLowerCase(), p.category);
  }

  const allCompanies = db.b2bCompanies.filter((c) => !c.isArchived);
  const provinces = Array.from(
    new Set(allCompanies.map((c) => c.province || inferProvinceFromCity(c.city)))
  ).sort();
  const cities = Array.from(
    new Set(
      allCompanies
        .filter(
          (c) =>
            filters.province === 'ALL' ||
            (c.province || inferProvinceFromCity(c.city)) === filters.province
        )
        .map((c) => c.city)
    )
  ).sort();
  const categories = Array.from(new Set(db.products.map((p) => p.category))).sort();

  const scopedCompanies = allCompanies.filter((c) => {
    const prov = c.province || inferProvinceFromCity(c.city);
    if (filters.province !== 'ALL' && prov !== filters.province) return false;
    if (filters.city !== 'ALL' && c.city !== filters.city) return false;
    return true;
  });

  const validOrders = deduplicateSuccessfulOrders(scopedCompanies, nowMs).filter(({ order }) => {
    if (filters.productId !== 'ALL' && String(order.productId || '') !== filters.productId) {
      return false;
    }
    const cat =
      (order.productId ? productCatById.get(order.productId) : undefined) ||
      productCatByName.get(order.productName.toLowerCase()) ||
      'Lainnya';
    if (filters.category !== 'ALL' && cat !== filters.category) return false;
    return true;
  });

  const byLocMap = new Map<
    string,
    {
      province: string;
      city: string;
      companies: B2bCompany[];
      currOrders: Array<{ company: B2bCompany; order: B2bCompanyOrder; orderMs: number }>;
      prevOrders: Array<{ company: B2bCompany; order: B2bCompanyOrder; orderMs: number }>;
    }
  >();

  for (const c of scopedCompanies) {
    const province = c.province || inferProvinceFromCity(c.city);
    const city = c.city || 'Lainnya';
    const key = `${province}::${city}`;
    const entry = byLocMap.get(key) || {
      province,
      city,
      companies: [],
      currOrders: [],
      prevOrders: [],
    };
    entry.companies.push(c);
    byLocMap.set(key, entry);
  }

  for (const item of validOrders) {
    const province = item.company.province || inferProvinceFromCity(item.company.city);
    const city = item.company.city || 'Lainnya';
    const key = `${province}::${city}`;
    const entry = byLocMap.get(key);
    if (!entry) continue;
    if (item.orderMs >= startMs && item.orderMs <= endMs) {
      entry.currOrders.push(item);
    } else if (item.orderMs >= prevStartMs && item.orderMs <= prevEndMs) {
      entry.prevOrders.push(item);
    }
  }

  const cycleDays = 180;
  const rows: LocationTrendRow[] = [];

  for (const [locationKey, entry] of byLocMap.entries()) {
    const buyersCurr = new Map<number, number>();
    const prodUnits = new Map<string, number>();
    const catUnits = new Map<string, number>();
    let totalRevenueIdr = 0;

    for (const { company, order } of entry.currOrders) {
      buyersCurr.set(company.id, (buyersCurr.get(company.id) || 0) + 1);
      totalRevenueIdr += order.netAmountIdr;
      prodUnits.set(order.productName, (prodUnits.get(order.productName) || 0) + order.qty);
      const cat =
        (order.productId ? productCatById.get(order.productId) : undefined) ||
        productCatByName.get(order.productName.toLowerCase()) ||
        'Properti & Furnitur';
      catUnits.set(cat, (catUnits.get(cat) || 0) + order.qty);
    }

    const prevRevenueIdr = entry.prevOrders.reduce((s, x) => s + x.order.netAmountIdr, 0);
    const uniqueBuyers = buyersCurr.size;
    const successfulOrdersCount = entry.currOrders.length;
    const repeatBuyers = Array.from(buyersCurr.values()).filter((cnt) => cnt > 1).length;

    const initialCustomers = entry.companies.filter((c) => {
      const cMs = parseCrmDateMs(c.createdAt, c.createdAtMs, nowMs);
      return c.isCustomer && cMs < startMs;
    });
    const newCustomers = entry.companies.filter((c) => {
      const cMs = parseCrmDateMs(c.createdAt, c.createdAtMs, nowMs);
      return c.isCustomer && cMs >= startMs && cMs <= endMs;
    }).length;
    const activeEndCustomers = entry.companies.filter((c) => {
      if (!c.isCustomer) return false;
      const compOrders = (c.orders || []).filter((o) => isCompletedPaidOrder(o));
      if (compOrders.length === 0) return true;
      const latestMs = Math.max(
        ...compOrders.map((o) => parseCrmDateMs(o.orderDate || o.createdAt, o.orderDateMs, nowMs))
      );
      return endMs - latestMs <= cycleDays * 86400000;
    }).length;

    const retentionRatePct =
      initialCustomers.length > 0
        ? Math.min(
            100,
            Math.max(
              0,
              Math.round(((activeEndCustomers - newCustomers) / initialCustomers.length) * 1000) / 10
            )
          )
        : null;

    const sortedProds = Array.from(prodUnits.entries()).sort((a, b) => b[1] - a[1]);
    const sortedCats = Array.from(catUnits.entries()).sort((a, b) => b[1] - a[1]);

    rows.push({
      locationKey,
      province: entry.province,
      city: entry.city,
      customersCount: entry.companies.length,
      uniqueBuyers,
      successfulOrdersCount,
      prevOrdersCount: entry.prevOrders.length,
      totalRevenueIdr,
      prevRevenueIdr,
      revenueDeltaPct:
        prevRevenueIdr > 0
          ? Math.round(((totalRevenueIdr - prevRevenueIdr) / prevRevenueIdr) * 1000) / 10
          : null,
      purchaseFrequency:
        uniqueBuyers > 0 ? Math.round((successfulOrdersCount / uniqueBuyers) * 100) / 100 : null,
      repeatPurchaseRatePct:
        uniqueBuyers > 0 ? Math.round((repeatBuyers / uniqueBuyers) * 1000) / 10 : null,
      retentionRatePct,
      averageOrderValueIdr:
        successfulOrdersCount > 0 ? Math.round(totalRevenueIdr / successfulOrdersCount) : null,
      topProductName: sortedProds[0]?.[0] || 'Belum ada data',
      topProductUnits: sortedProds[0]?.[1] || 0,
      favoriteCategory: sortedCats[0]?.[0] || 'Belum ada data',
    });
  }

  rows.sort((a, b) => b.totalRevenueIdr - a.totalRevenueIdr || b.customersCount - a.customersCount);

  return {
    rows,
    periodLabel,
    provinces,
    cities,
    categories,
    totalCustomersInScope: scopedCompanies.length,
    totalOrdersInScope: rows.reduce((s, r) => s + r.successfulOrdersCount, 0),
    totalRevenueInScope: rows.reduce((s, r) => s + r.totalRevenueIdr, 0),
  };
}

export function evaluateEarlyWarnings(
  db: MagnumCrmDatabase,
  nowMs: number = Date.now()
): {
  warnings: EvaluatedWarningItem[];
  countsBySeverity: Record<EarlyWarningSeverity, number>;
} {
  const th: EarlyWarningThresholdConfig =
    db.earlyWarningThresholds || DEFAULT_EARLY_WARNING_THRESHOLDS;
  const profiles = computeCustomerLoyaltyProfiles(db, nowMs);
  const savedCaseByKey = new Map<string, EarlyWarningCaseRecord>(
    (db.earlyWarningCases || []).map((c) => [c.alertKey, c])
  );
  const compById = new Map(db.b2bCompanies.map((c) => [c.id, c]));
  const warnings: EvaluatedWarningItem[] = [];

  const todayStr = new Date(nowMs).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const makeItem = (
    alertKey: string,
    companyId: number,
    companyName: string,
    issueType: string,
    decliningIndicator: string,
    prevValue: string,
    currValue: string,
    pctChange: number | null,
    severity: EarlyWarningSeverity,
    recommendedAction: string
  ): EvaluatedWarningItem => {
    const saved = savedCaseByKey.get(alertKey);
    const comp = compById.get(companyId);
    const activityHistory = (comp?.activities || []).slice(0, 5).map((a) => ({
      date: a.createdAt,
      summary: a.summary,
      channel: a.channel,
    }));
    return {
      alertKey,
      companyId,
      companyName,
      issueType,
      decliningIndicator,
      prevValue,
      currValue,
      pctChange,
      severity,
      recommendedAction,
      alertDate: saved?.alertDate || todayStr,
      alertDateMs: saved?.alertDateMs || nowMs,
      handlingStatus: saved?.handlingStatus || 'Baru',
      handlingNotes: saved?.handlingNotes || '',
      updatedBy: saved?.updatedBy,
      activityHistory,
    };
  };

  for (const p of profiles) {
    const comp = compById.get(p.companyId);
    if (!comp) continue;

    if (
      (p.tier === 'Gold' || p.tier === 'Silver') &&
      p.daysSinceLastOrder !== null &&
      p.daysSinceLastOrder >= th.loyalInactivityDays
    ) {
      warnings.push(
        makeItem(
          `loyal-inactive:${p.companyId}`,
          p.companyId,
          p.ptName,
          'Pelanggan Loyal Mulai Tidak Aktif',
          `Hari sejak transaksi terakhir (Tier ${p.tier})`,
          `< ${th.loyalInactivityDays} hari`,
          `${p.daysSinceLastOrder} hari`,
          Math.round(((p.daysSinceLastOrder - th.loyalInactivityDays) / th.loyalInactivityDays) * 100),
          p.daysSinceLastOrder >= th.furnitureInactivityDays ? 'Critical' : 'Warning',
          `Jadwalkan follow-up konsultan senior & informasikan diskon loyalitas ${p.tier} (${p.discountPercent}%).`
        )
      );
    } else if (
      p.isCustomer &&
      p.daysSinceLastOrder !== null &&
      p.daysSinceLastOrder >= th.furnitureInactivityDays
    ) {
      warnings.push(
        makeItem(
          `cycle-inactivity:${p.companyId}`,
          p.companyId,
          p.ptName,
          'Melewati Siklus Pembelian Tanpa Repeat Order',
          'Siklus tidak aktif pembelian',
          `< ${th.furnitureInactivityDays} hari`,
          `${p.daysSinceLastOrder} hari`,
          Math.round(((p.daysSinceLastOrder - th.furnitureInactivityDays) / th.furnitureInactivityDays) * 100),
          'Warning',
          'Kirim penawaran properti baru atau jadwalkan konsultasi ulang.'
        )
      );
    }

    const currStart = nowMs - 90 * 86400000;
    const prevStart = currStart - 90 * 86400000;
    const validOrders = (comp.isCustomer ? comp.orders || [] : []).filter((o) =>
      isCompletedPaidOrder(o)
    );
    const currCount = validOrders.filter((o) => o.orderDateMs >= currStart).length;
    const prevCount = validOrders.filter(
      (o) => o.orderDateMs >= prevStart && o.orderDateMs < currStart
    ).length;
    if (prevCount >= 2 && currCount < prevCount) {
      const dropPct = Math.round(((prevCount - currCount) / prevCount) * 100);
      if (dropPct >= th.frequencyDropPct) {
        warnings.push(
          makeItem(
            `freq-drop:${p.companyId}`,
            p.companyId,
            p.ptName,
            'Penurunan Frekuensi Pembelian (90 Hari)',
            'Jumlah transaksi per 90 hari',
            `${prevCount} transaksi`,
            `${currCount} transaksi`,
            -dropPct,
            dropPct >= 50 ? 'Critical' : 'Warning',
            'Hubungi PIC pembelian untuk meninjau kebutuhan proyek kuartal berjalan.'
          )
        );
      }
    }

    if (p.isCustomer) {
      const latestActMs =
        comp.activities.length > 0
          ? Math.max(...comp.activities.map((a) => parseCrmDateMs(a.createdAt, undefined, nowMs)))
          : comp.createdAtMs || 0;
      const daysNoAct = Math.floor((nowMs - latestActMs) / 86400000);
      if (daysNoAct >= 60 && comp.activities.length > 0) {
        warnings.push(
          makeItem(
            `activity-drop:${p.companyId}`,
            p.companyId,
            p.ptName,
            'Penurunan Aktivitas Komunikasi Pelanggan',
            'Jarak komunikasi terakhir tim',
            '< 60 hari',
            `${daysNoAct} hari`,
            null,
            'Informasi',
            'Jadwalkan follow-up rutin atau kirim pembaruan portofolio properti.'
          )
        );
      }
    }
  }

  const campaigns = db.emailCampaigns || [];
  if (campaigns.length >= 2) {
    const sortedCamps = [...campaigns].sort((a, b) => b.sentAtMs - a.sentAtMs);
    const latest = sortedCamps[0];
    const prev = sortedCamps[1];
    if (
      latest.trackingSupported &&
      prev.trackingSupported &&
      latest.sentCount > 0 &&
      prev.sentCount > 0
    ) {
      const prevOpen = (prev.openedCount / prev.sentCount) * 100;
      const currOpen = (latest.openedCount / latest.sentCount) * 100;
      if (prevOpen > 0 && prevOpen - currOpen >= th.emailOpenDropPct) {
        warnings.push(
          makeItem(
            `email-open-drop:${latest.id}`,
            0,
            'Seluruh Segmen Email',
            'Penurunan Engagement Email Kampanye',
            'Email Open Rate',
            `${prevOpen.toFixed(1)}%`,
            `${currOpen.toFixed(1)}%`,
            Math.round(((currOpen - prevOpen) / prevOpen) * 100),
            'Warning',
            'Evaluasi subjek email, segmentasi tier, dan waktu pengiriman kampanye berikutnya.'
          )
        );
      }
    }
  }

  const openComplaints = (db.customerComplaints || []).filter((c) => c.status !== 'Selesai');
  if (openComplaints.length > 0) {
    const compGrouped = new Map<number, CustomerComplaintRecord[]>();
    for (const c of openComplaints) {
      const arr = compGrouped.get(c.companyId) || [];
      arr.push(c);
      compGrouped.set(c.companyId, arr);
    }
    for (const [companyId, tickets] of compGrouped.entries()) {
      warnings.push(
        makeItem(
          `complaint-open:${companyId}`,
          companyId,
          tickets[0].ptName,
          'Keluhan Pelanggan Membutuhkan Penyelesaian',
          'Tiket keluhan aktif',
          '0 tiket terbuka',
          `${tickets.length} tiket (${tickets[0].category})`,
          null,
          tickets.length >= 2 ? 'Critical' : 'Warning',
          'Prioritaskan eskalasi penyelesaian keluhan agar tidak memicu churn.'
        )
      );
    }
  }

  const severityRank: Record<EarlyWarningSeverity, number> = {
    Critical: 0,
    Warning: 1,
    Informasi: 2,
  };
  warnings.sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);

  const countsBySeverity: Record<EarlyWarningSeverity, number> = {
    Informasi: warnings.filter((w) => w.severity === 'Informasi').length,
    Warning: warnings.filter((w) => w.severity === 'Warning').length,
    Critical: warnings.filter((w) => w.severity === 'Critical').length,
  };

  return { warnings, countsBySeverity };
}

export interface FullCrmKpiSuite {
  periodLabel: string;
  segmentLabel: string;
  startMs: number;
  endMs: number;
  activeCustomersCount: number;
  realizedRevenueIdr: number;
  /** Strictly 6 main CRM KPIs with simple transparent formulas */
  mainKpis: KpiMetricResult[];
  tierDistribution: Array<{ tier: LoyaltyTier; discountPercent: number; count: number; pct: number }>;
  sourceDistribution: Array<{ source: CustomerSource; count: number; revenueIdr: number }>;
  trendSeries: Array<{
    label: string;
    newCustomers: number;
    ordersCount: number;
    revenueIdr: number;
  }>;
  loyaltyProfiles: CustomerLoyaltyProfile[];
}

function fmtPct(v: number | null): string {
  return v === null ? 'Belum ada data' : `${v.toFixed(1)}%`;
}

function fmtCount(v: number | null, suffix = ''): string {
  return v === null ? 'Belum ada data' : `${v.toLocaleString('id-ID')}${suffix ? ` ${suffix}` : ''}`;
}

/**
 * Sistem KPI CRM Sederhana — hanya menggunakan 6 KPI utama dengan rumus sederhana & data riil CRM.
 */
export function computeFullCrmKpiSuite(
  db: MagnumCrmDatabase,
  options: {
    period: KpiPeriodPreset;
    customStart: string;
    customEnd: string;
    segment: 'ALL' | LoyaltyTier | CustomerSource;
  },
  nowMs: number = Date.now()
): FullCrmKpiSuite {
  const profiles = computeCustomerLoyaltyProfiles(db, nowMs);
  const profileById = new Map(profiles.map((p) => [p.companyId, p]));

  const tierList: LoyaltyTier[] = ['Gold', 'Silver', 'Copper', 'Reguler'];

  const filteredCompanies = db.b2bCompanies.filter((c) => {
    if (c.isArchived) return false;
    if (options.segment === 'ALL') return true;
    if (tierList.includes(options.segment as LoyaltyTier)) {
      return profileById.get(c.id)?.tier === options.segment;
    }
    const src = c.customerSource || inferCustomerSourceFromLeadSource(c.leadSource);
    return src === options.segment;
  });

  const { startMs, endMs, prevStartMs, prevEndMs, periodLabel } = resolvePeriodWindow(
    options.period,
    options.customStart,
    options.customEnd,
    filteredCompanies,
    nowMs
  );

  const scopedIds = new Set(filteredCompanies.map((c) => c.id));
  const validOrders = deduplicateSuccessfulOrders(filteredCompanies, nowMs);

  const currOrders = validOrders.filter((o) => o.orderMs >= startMs && o.orderMs <= endMs);
  const prevOrders = validOrders.filter((o) => o.orderMs >= prevStartMs && o.orderMs <= prevEndMs);

  const calcSixMetrics = (wStart: number, wEnd: number, ordersInWin: typeof currOrders) => {
    // 1. Pelanggan Baru B2B
    const newCusts = filteredCompanies.filter((c) => {
      if (!c.isCustomer) return false;
      const cMs = parseCrmDateMs(c.approvedAt || c.createdAt, c.approvedAtMs || c.createdAtMs, nowMs);
      return cMs >= wStart && cMs <= wEnd;
    });

    // 2. Transaksi Berhasil & 3. Total Pendapatan Bersih & 4. Repeat Order Rate & 5. AOV
    const ordersByBuyer = new Map<number, number>();
    let totalNet = 0;
    for (const row of ordersInWin) {
      totalNet += row.order.netAmountIdr;
      ordersByBuyer.set(row.company.id, (ordersByBuyer.get(row.company.id) || 0) + 1);
    }

    const ordersCount = ordersInWin.length;
    const uniqueBuyers = ordersByBuyer.size;
    const repeatBuyers = Array.from(ordersByBuyer.values()).filter((cnt) => cnt > 1).length;
    const repeatRatePct = uniqueBuyers > 0 ? (repeatBuyers / uniqueBuyers) * 100 : null;
    const aovIdr = ordersCount > 0 ? totalNet / ordersCount : null;

    // 6. Skor Kepuasan (CSAT)
    const surveysInWin = (db.customerSurveys || []).filter(
      (s: CustomerSurveyRecord) =>
        scopedIds.has(s.companyId) && s.surveyDateMs >= wStart && s.surveyDateMs <= wEnd
    );
    const csatSum = surveysInWin.reduce((s, x) => s + x.csatScore, 0);
    const csatAvg = surveysInWin.length > 0 ? csatSum / surveysInWin.length : null;

    return {
      newCustsCount: newCusts.length,
      ordersCount,
      totalNet,
      uniqueBuyers,
      repeatBuyers,
      repeatRatePct,
      aovIdr,
      surveysCount: surveysInWin.length,
      csatSum,
      csatAvg,
    };
  };

  const currWin = calcSixMetrics(startMs, endMs, currOrders);
  const prevWin = calcSixMetrics(prevStartMs, prevEndMs, prevOrders);

  const makeMetric = (
    partial: Omit<
      KpiMetricResult,
      | 'displayValue'
      | 'prevDisplayValue'
      | 'deltaValue'
      | 'deltaLabel'
      | 'trendDirection'
      | 'periodLabel'
    > & { formatFn: (v: number | null) => string }
  ): KpiMetricResult => {
    const delta =
      partial.value !== null && partial.prevValue !== null ? partial.value - partial.prevValue : null;
    let trendDirection: 'up' | 'down' | 'neutral' = 'neutral';
    let deltaLabel = 'Belum ada pembanding';
    if (delta !== null) {
      if (Math.abs(delta) < 0.01) {
        trendDirection = 'neutral';
        deltaLabel = 'Stabil (0)';
      } else {
        trendDirection = delta > 0 ? 'up' : 'down';
        const sign = delta > 0 ? '+' : '';
        if (partial.unit === 'IDR') {
          deltaLabel = `${sign}${formatIdr(Math.round(delta))}`;
        } else if (partial.unit === '%') {
          deltaLabel = `${sign}${delta.toFixed(1)} pp`;
        } else if (partial.unit === 'skor') {
          deltaLabel = `${sign}${delta.toFixed(2)} skor`;
        } else {
          deltaLabel = `${sign}${Math.round(delta)} ${partial.unit}`;
        }
      }
    }
    return {
      key: partial.key,
      label: partial.label,
      category: partial.category,
      value: partial.value,
      displayValue: partial.formatFn(partial.value),
      unit: partial.unit,
      prevValue: partial.prevValue,
      prevDisplayValue: partial.formatFn(partial.prevValue),
      deltaValue: delta,
      deltaLabel,
      trendDirection,
      higherIsBetter: partial.higherIsBetter,
      sampleSize: partial.sampleSize,
      formula: partial.formula,
      calculationDetail: partial.calculationDetail,
      dataSource: partial.dataSource,
      periodLabel,
      limitationNote: partial.limitationNote,
    };
  };

  const m1NewCustomers = makeMetric({
    key: 'new_customers',
    label: '1. Pelanggan Baru B2B',
    category: 'Pertumbuhan Klien',
    value: currWin.newCustsCount,
    prevValue: prevWin.newCustsCount,
    unit: 'pelanggan',
    higherIsBetter: true,
    sampleSize: filteredCompanies.filter((c) => c.isCustomer).length,
    formula: 'Jumlah perusahaan B2B resmi (isCustomer) yang disetujui dalam periode',
    calculationDetail: `${currWin.newCustsCount} perusahaan disetujui pada periode aktif`,
    dataSource: 'b2bCompanies (isCustomer = true)',
    formatFn: (v) => fmtCount(v, 'PT'),
  });

  const m2SuccessfulOrders = makeMetric({
    key: 'successful_orders',
    label: '2. Transaksi Berhasil',
    category: 'Volume Penjualan',
    value: currWin.ordersCount,
    prevValue: prevWin.ordersCount,
    unit: 'transaksi',
    higherIsBetter: true,
    sampleSize: currWin.ordersCount,
    formula: 'Jumlah transaksi dibayar & selesai (bukan Dibatalkan / Menunggu Pembayaran)',
    calculationDetail: `${currWin.ordersCount} transaksi sah tercatat`,
    dataSource: 'b2bCompanies[].orders',
    formatFn: (v) => fmtCount(v, 'transaksi'),
  });

  const m3TotalRevenue = makeMetric({
    key: 'total_net_revenue',
    label: '3. Total Pendapatan Bersih',
    category: 'Pendapatan',
    value: currWin.totalNet,
    prevValue: prevWin.totalNet,
    unit: 'IDR',
    higherIsBetter: true,
    sampleSize: currWin.ordersCount,
    formula: 'Total (Harga Produk − Diskon) dari seluruh transaksi berhasil',
    calculationDetail: `Akumulasi ${currWin.ordersCount} transaksi = ${formatIdr(currWin.totalNet)}`,
    dataSource: 'b2bCompanies[].orders.netAmountIdr',
    formatFn: (v) => (v === null ? 'Belum ada data' : formatIdr(Math.round(v))),
  });

  const m4RepeatOrderRate = makeMetric({
    key: 'repeat_order_rate',
    label: '4. Repeat Order Rate',
    category: 'Loyalitas B2B',
    value: currWin.repeatRatePct,
    prevValue: prevWin.repeatRatePct,
    unit: '%',
    higherIsBetter: true,
    sampleSize: currWin.uniqueBuyers,
    formula: '(Jumlah pelanggan beli > 1x ÷ Total pelanggan pembeli) × 100%',
    calculationDetail:
      currWin.uniqueBuyers > 0
        ? `(${currWin.repeatBuyers} ÷ ${currWin.uniqueBuyers}) × 100% = ${currWin.repeatRatePct?.toFixed(1)}%`
        : 'Belum ada pelanggan pembeli pada periode ini',
    dataSource: 'b2bCompanies[].orders',
    formatFn: fmtPct,
  });

  const m5AverageOrderValue = makeMetric({
    key: 'average_order_value',
    label: '5. Rata-rata Nilai Transaksi',
    category: 'Nilai Pesanan',
    value: currWin.aovIdr,
    prevValue: prevWin.aovIdr,
    unit: 'IDR',
    higherIsBetter: true,
    sampleSize: currWin.ordersCount,
    formula: 'Total Pendapatan Bersih ÷ Jumlah Transaksi Berhasil',
    calculationDetail:
      currWin.ordersCount > 0
        ? `${formatIdr(currWin.totalNet)} ÷ ${currWin.ordersCount} = ${formatIdr(Math.round(currWin.aovIdr || 0))}`
        : 'Belum ada transaksi berhasil pada periode ini',
    dataSource: 'b2bCompanies[].orders',
    formatFn: (v) => (v === null ? 'Belum ada data' : formatIdr(Math.round(v))),
  });

  const m6Csat = makeMetric({
    key: 'csat',
    label: '6. Skor Kepuasan (CSAT)',
    category: 'Kepuasan Pelanggan',
    value: currWin.csatAvg,
    prevValue: prevWin.csatAvg,
    unit: 'skor',
    higherIsBetter: true,
    sampleSize: currWin.surveysCount,
    formula: 'Total skor survei (1–5) ÷ Jumlah respons survei',
    calculationDetail:
      currWin.surveysCount > 0
        ? `${currWin.csatSum} ÷ ${currWin.surveysCount} = ${currWin.csatAvg?.toFixed(2)} / 5`
        : 'Belum ada respons survei pada periode ini',
    dataSource: 'customerSurveys',
    limitationNote: currWin.surveysCount === 0 ? 'Belum ada survei pelanggan pada periode terpilih.' : undefined,
    formatFn: (v) => (v === null ? 'Belum ada data' : `${v.toFixed(2)} / 5`),
  });

  const scopedProfiles = profiles.filter((p) => scopedIds.has(p.companyId));
  const cfgRules = db.loyaltyConfig?.tierRules || DEFAULT_LOYALTY_CONFIG.tierRules;
  const discountMap = new Map<LoyaltyTier, number>(
    cfgRules.map((r) => [r.tier, r.discountPercent])
  );

  const tierDistribution = tierList.map((tier) => {
    const officialProfiles = scopedProfiles.filter((p) => p.isCustomer);
    const count = officialProfiles.filter((p) => p.tier === tier).length;
    return {
      tier,
      discountPercent: discountMap.get(tier) ?? getB2bLoyaltyTier(tier === 'Gold' ? 15 : tier === 'Silver' ? 7 : tier === 'Copper' ? 3 : 0).discountPercent,
      count,
      pct: officialProfiles.length > 0 ? Math.round((count / officialProfiles.length) * 1000) / 10 : 0,
    };
  });

  const sourceDistribution = CUSTOMER_SOURCES.map((source) => {
    const matched = filteredCompanies.filter(
      (c) => (c.customerSource || inferCustomerSourceFromLeadSource(c.leadSource)) === source
    );
    const revenueIdr = matched.reduce(
      (sum, c) =>
        sum +
        (c.isCustomer ? c.orders || [] : [])
          .filter((o) => isCompletedPaidOrder(o))
          .reduce((os, o) => os + o.netAmountIdr, 0),
      0
    );
    return { source, count: matched.length, revenueIdr };
  }).filter((s) => s.count > 0 || s.source === 'Belum Diketahui');

  const bucketsCount = 6;
  const bucketSpan = Math.max(86400000, Math.floor((endMs - startMs) / bucketsCount));
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const trendSeries = Array.from({ length: bucketsCount }, (_, idx) => {
    const bStart = startMs + idx * bucketSpan;
    const bEnd = idx === bucketsCount - 1 ? endMs : bStart + bucketSpan - 1;
    const d = new Date(bEnd);
    const label = `${d.getDate()} ${months[d.getMonth()]}`;
    const bOrders = currOrders.filter((o) => o.orderMs >= bStart && o.orderMs <= bEnd);
    const bCusts = filteredCompanies.filter((c) => {
      if (!c.isCustomer) return false;
      const cMs = parseCrmDateMs(c.approvedAt || c.createdAt, c.approvedAtMs || c.createdAtMs, nowMs);
      return cMs >= bStart && cMs <= bEnd;
    }).length;
    const rev = bOrders.reduce((s, o) => s + o.order.netAmountIdr, 0);
    return {
      label,
      newCustomers: bCusts,
      ordersCount: bOrders.length,
      revenueIdr: rev,
    };
  });

  return {
    periodLabel,
    segmentLabel: options.segment === 'ALL' ? 'Semua Segmen Pelanggan' : options.segment,
    startMs,
    endMs,
    activeCustomersCount: filteredCompanies.filter((c) => c.isCustomer).length,
    realizedRevenueIdr: currWin.totalNet,
    mainKpis: [
      m1NewCustomers,
      m2SuccessfulOrders,
      m3TotalRevenue,
      m4RepeatOrderRate,
      m5AverageOrderValue,
      m6Csat,
    ],
    tierDistribution,
    sourceDistribution,
    trendSeries,
    loyaltyProfiles: scopedProfiles,
  };
}
