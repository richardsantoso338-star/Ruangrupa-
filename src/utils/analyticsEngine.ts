import {
  B2bCompany,
  B2bCompanyOrder,
  B2B_PROSPECT_STATUSES,
  MagnumCrmDatabase,
} from '../types/crm';

export type AnalyticsPeriod = 'all' | '7d' | '30d' | '1y' | 'custom';

export type AnalyticsCategory =
  | 'revenue'
  | 'companies'
  | 'packages'
  | 'contracts'
  | 'activity'
  | 'team';

const MONTH_MAP: Record<string, number> = {
  jan: 0,
  januari: 0,
  january: 0,
  feb: 1,
  februari: 1,
  february: 1,
  mar: 2,
  maret: 2,
  march: 2,
  apr: 3,
  april: 3,
  mei: 4,
  may: 4,
  jun: 5,
  juni: 5,
  june: 5,
  jul: 6,
  juli: 6,
  july: 6,
  agu: 7,
  agustus: 7,
  aug: 7,
  august: 7,
  sep: 8,
  september: 8,
  okt: 9,
  oktober: 9,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  des: 11,
  desember: 11,
  dec: 11,
  december: 11,
};

const SHORT_MONTHS_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export function parseCrmDateMs(
  rawDate?: string,
  explicitMs?: number,
  nowMs: number = Date.now()
): number {
  if (typeof explicitMs === 'number' && Number.isFinite(explicitMs) && explicitMs > 0) {
    return explicitMs;
  }
  if (!rawDate || !rawDate.trim()) return nowMs;
  const trimmed = rawDate.trim();
  const lower = trimmed.toLowerCase();

  if (lower.includes('baru saja') || lower.includes('hari ini') || lower === 'today') {
    return nowMs;
  }

  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const dt = new Date(
      Number(isoMatch[1]),
      Number(isoMatch[2]) - 1,
      Number(isoMatch[3]),
      12,
      0,
      0
    );
    if (!Number.isNaN(dt.getTime())) return dt.getTime();
  }

  const textMatch = trimmed.match(
    /^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})(?:[,\s]+(\d{1,2})[:.](\d{2}))?/
  );
  if (textMatch) {
    const day = Number(textMatch[1]);
    const monthKey = textMatch[2].toLowerCase();
    const monthIdx = MONTH_MAP[monthKey];
    const year = Number(textMatch[3]);
    const hour = textMatch[4] ? Number(textMatch[4]) : 12;
    const min = textMatch[5] ? Number(textMatch[5]) : 0;
    if (monthIdx !== undefined) {
      const dt = new Date(year, monthIdx, day, hour, min, 0);
      if (!Number.isNaN(dt.getTime())) return dt.getTime();
    }
  }

  const parsed = Date.parse(trimmed);
  return Number.isNaN(parsed) ? nowMs : parsed;
}

export function formatShortDate(ms: number): string {
  const d = new Date(ms);
  return `${d.getDate()} ${SHORT_MONTHS_ID[d.getMonth()]}`;
}

export function formatMonthYear(ms: number): string {
  const d = new Date(ms);
  return `${SHORT_MONTHS_ID[d.getMonth()]} ${String(d.getFullYear()).slice(-2)}`;
}

export function toInputDateValue(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export interface TimeBucket {
  label: string;
  startMs: number;
  endMs: number;
}

export function computePeriodRange(
  period: AnalyticsPeriod,
  customStart: string,
  customEnd: string,
  referenceNowMs: number,
  earliestDataMs?: number
): {
  startMs: number;
  endMs: number;
  prevStartMs: number;
  prevEndMs: number;
  buckets: TimeBucket[];
  rangeLabel: string;
} {
  const endOfRefDay = new Date(referenceNowMs);
  endOfRefDay.setHours(23, 59, 59, 999);
  let endMs = endOfRefDay.getTime();
  let startMs: number;
  let rangeLabel: string;

  if (period === 'all') {
    const fallbackStart = new Date(endMs);
    fallbackStart.setDate(fallbackStart.getDate() - 89);
    const minTs =
      typeof earliestDataMs === 'number' && Number.isFinite(earliestDataMs) && earliestDataMs < endMs
        ? earliestDataMs
        : fallbackStart.getTime();
    const s = new Date(minTs);
    s.setHours(0, 0, 0, 0);
    startMs = s.getTime();
    rangeLabel = 'Semua Kontrak';
  } else if (period === '7d') {
    const s = new Date(endMs);
    s.setDate(s.getDate() - 6);
    s.setHours(0, 0, 0, 0);
    startMs = s.getTime();
    rangeLabel = '7 Hari Terakhir';
  } else if (period === '30d') {
    const s = new Date(endMs);
    s.setDate(s.getDate() - 29);
    s.setHours(0, 0, 0, 0);
    startMs = s.getTime();
    rangeLabel = '30 Hari Terakhir';
  } else if (period === '1y') {
    const s = new Date(endMs);
    s.setMonth(s.getMonth() - 11, 1);
    s.setHours(0, 0, 0, 0);
    startMs = s.getTime();
    rangeLabel = '12 Bulan Terakhir';
  } else {
    const parsedStart = customStart ? new Date(`${customStart}T00:00:00`).getTime() : NaN;
    const parsedEnd = customEnd ? new Date(`${customEnd}T23:59:59.999`).getTime() : NaN;
    if (!Number.isNaN(parsedStart) && !Number.isNaN(parsedEnd) && parsedStart <= parsedEnd) {
      startMs = parsedStart;
      endMs = parsedEnd;
    } else {
      const s = new Date(endMs);
      s.setDate(s.getDate() - 29);
      s.setHours(0, 0, 0, 0);
      startMs = s.getTime();
    }
    rangeLabel = `${formatShortDate(startMs)} – ${formatShortDate(endMs)}`;
  }

  const spanMs = Math.max(86400000, endMs - startMs);
  const prevEndMs = startMs - 1;
  const prevStartMs = prevEndMs - spanMs;

  const buckets: TimeBucket[] = [];

  if (
    period === '1y' ||
    (period === 'all' && spanMs > 65 * 86400000) ||
    (period === 'custom' && spanMs > 90 * 86400000)
  ) {
    const cursor = new Date(startMs);
    cursor.setDate(1);
    cursor.setHours(0, 0, 0, 0);
    while (cursor.getTime() <= endMs && buckets.length < 24) {
      const bStart = Math.max(startMs, cursor.getTime());
      const nextMonth = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
      const bEnd = Math.min(endMs, nextMonth.getTime() - 1);
      buckets.push({
        label: formatMonthYear(bStart),
        startMs: bStart,
        endMs: bEnd,
      });
      cursor.setMonth(cursor.getMonth() + 1);
    }
  } else {
    const totalDays = Math.max(1, Math.round((endMs - startMs) / 86400000) + 1);
    const bucketCount = totalDays <= 10 ? totalDays : totalDays <= 35 ? 6 : 8;
    const stepMs = (endMs - startMs + 1) / bucketCount;
    for (let i = 0; i < bucketCount; i++) {
      const bStart = Math.round(startMs + i * stepMs);
      const bEnd = i === bucketCount - 1 ? endMs : Math.round(startMs + (i + 1) * stepMs - 1);
      const label =
        totalDays <= 10
          ? formatShortDate(bStart)
          : `${formatShortDate(bStart)}-${new Date(bEnd).getDate()}`;
      buckets.push({ label, startMs: bStart, endMs: bEnd });
    }
  }

  return { startMs, endMs, prevStartMs, prevEndMs, buckets, rangeLabel };
}

export interface B2bContractEntry {
  company: B2bCompany;
  order: B2bCompanyOrder;
  ms: number;
}

export interface SalesSeriesPoint {
  label: string;
  revenue: number;
  prevRevenue: number;
  contractsCount: number;
  unitsSold: number;
  contracts: B2bContractEntry[];
}

export interface CompanyGrowthPoint {
  label: string;
  newCompanies: number;
  cumulativeCompanies: number;
  newApproved: number;
}

export interface ProductPerformanceRow {
  productId: number;
  name: string;
  category: string;
  unitsSold: number;
  revenue: number;
  currentStock: number;
}

export interface SliceDetailItem {
  key: string;
  label: string;
  value: number;
  secondaryValue?: number;
  color: string;
  description: string;
}

export interface TeamSchedulePerformanceRow {
  staffId: string;
  fullName: string;
  totalSchedules: number;
  completedSchedules: number;
  overdueSchedules: number;
  activitiesLogged: number;
}

export interface CrmAnalyticsSnapshot {
  rangeLabel: string;
  startMs: number;
  endMs: number;
  totalCompaniesAll: number;
  approvedClientsCount: number;
  prospectsCount: number;
  newCompaniesInPeriod: number;
  totalContractsInPeriod: number;
  paidOrTerminContractsInPeriod: number;
  pendingContractsInPeriod: number;
  totalUnitsSoldInPeriod: number;
  totalRevenueInPeriod: number;
  totalGrossInPeriod: number;
  totalDiscountSavedInPeriod: number;
  prevRevenueInPeriod: number;
  revenueDeltaPct: number | null;
  b2bPipelineValueIdr: number;
  salesSeries: SalesSeriesPoint[];
  companySeries: CompanyGrowthPoint[];
  prospectStageSlices: SliceDetailItem[];
  contractStatusSlices: SliceDetailItem[];
  industryDistributionSlices: SliceDetailItem[];
  topProducts: ProductPerformanceRow[];
  activityMetrics: {
    totalActivities: number;
    completedFollowUps: number;
    pendingFollowUps: number;
    totalSchedules: number;
    completedSchedules: number;
    overdueSchedules: number;
  };
  teamPerformance: TeamSchedulePerformanceRow[];
}

export function computeCrmAnalytics(
  db: MagnumCrmDatabase,
  period: AnalyticsPeriod,
  customStart: string,
  customEnd: string
): CrmAnalyticsSnapshot {
  const nowMs = Date.now();
  const activeCompanies = db.b2bCompanies.filter((c) => !c.isArchived);
  const approvedClients = activeCompanies.filter((c) => c.isCustomer);
  const prospects = activeCompanies.filter((c) => !c.isCustomer);

  const timedCompanies = activeCompanies.map((c) => ({
    company: c,
    ms: parseCrmDateMs(c.createdAt, c.createdAtMs, nowMs),
  }));

  const allContracts: B2bContractEntry[] = approvedClients.flatMap((comp) =>
    (Array.isArray(comp.orders) ? comp.orders : []).map((ord) => ({
      company: comp,
      order: ord,
      ms: parseCrmDateMs(ord.orderDate || ord.createdAt, ord.orderDateMs, nowMs),
    }))
  );

  const allMs = [
    ...allContracts.map((x) => x.ms),
    ...timedCompanies.map((x) => x.ms),
  ];
  const earliestMs = allMs.length > 0 ? Math.min(...allMs) : undefined;

  const { startMs, endMs, prevStartMs, prevEndMs, buckets, rangeLabel } =
    computePeriodRange(period, customStart, customEnd, nowMs, earliestMs);

  const inRange = (ms: number) => ms >= startMs && ms <= endMs;
  const inPrevRange = (ms: number) => ms >= prevStartMs && ms <= prevEndMs;
  const isActiveContract = (s: B2bCompanyOrder['paymentStatus']) =>
    s === 'Lunas' || s === 'Termin' || s === 'Termin B2B';

  const contractsInPeriod = allContracts.filter((x) => inRange(x.ms));
  const contractsInPrev = allContracts.filter((x) => inPrevRange(x.ms));

  const activePeriod = contractsInPeriod.filter((x) => isActiveContract(x.order.paymentStatus));
  const activePrev = contractsInPrev.filter((x) => isActiveContract(x.order.paymentStatus));
  const pendingPeriod = contractsInPeriod.filter(
    (x) => x.order.paymentStatus === 'Menunggu Pembayaran'
  );

  const totalRevenueInPeriod = activePeriod.reduce((s, x) => s + (x.order.netAmountIdr || 0), 0);
  const totalGrossInPeriod = activePeriod.reduce((s, x) => s + (x.order.grossAmountIdr || 0), 0);
  const totalDiscountSavedInPeriod = Math.max(0, totalGrossInPeriod - totalRevenueInPeriod);
  const prevRevenueInPeriod = activePrev.reduce((s, x) => s + (x.order.netAmountIdr || 0), 0);
  const revenueDeltaPct =
    prevRevenueInPeriod > 0
      ? Math.round(((totalRevenueInPeriod - prevRevenueInPeriod) / prevRevenueInPeriod) * 100)
      : null;

  const totalUnitsSoldInPeriod = activePeriod.reduce((s, x) => s + (x.order.qty || 0), 0);
  const newCompaniesInPeriod = timedCompanies.filter((x) => inRange(x.ms)).length;

  const salesSeries: SalesSeriesPoint[] = buckets.map((b) => {
    const prevOffsetMs = startMs - prevStartMs;
    const bucketContracts = contractsInPeriod.filter((x) => x.ms >= b.startMs && x.ms <= b.endMs);
    const bucketActive = bucketContracts.filter((x) => isActiveContract(x.order.paymentStatus));
    const prevActive = contractsInPrev.filter(
      (x) =>
        x.ms >= b.startMs - prevOffsetMs &&
        x.ms <= b.endMs - prevOffsetMs &&
        isActiveContract(x.order.paymentStatus)
    );
    return {
      label: b.label,
      revenue: bucketActive.reduce((s, x) => s + (x.order.netAmountIdr || 0), 0),
      prevRevenue: prevActive.reduce((s, x) => s + (x.order.netAmountIdr || 0), 0),
      contractsCount: bucketContracts.length,
      unitsSold: bucketActive.reduce((s, x) => s + (x.order.qty || 0), 0),
      contracts: bucketContracts,
    };
  });

  const companySeries: CompanyGrowthPoint[] = buckets.map((b) => {
    const newCompanies = timedCompanies.filter((x) => x.ms >= b.startMs && x.ms <= b.endMs).length;
    const cumulativeCompanies = timedCompanies.filter((x) => x.ms <= b.endMs).length;
    const newApproved = timedCompanies.filter(
      (x) => x.company.isCustomer && x.ms >= b.startMs && x.ms <= b.endMs
    ).length;
    return {
      label: b.label,
      newCompanies,
      cumulativeCompanies,
      newApproved,
    };
  });

  const palette = ['#9A6B3F', '#C59B6D', '#4A433B', '#7C7265', '#5E6B58', '#8C6249', '#B58454'];
  const stageColorMap: Record<string, string> = {
    Interest: '#8E867B',
    Negosiasi: '#9A6B3F',
    'Follow Up': '#D97706',
    Approve: '#15803D',
    Reject: '#B91C1C',
  };

  const prospectStageSlices: SliceDetailItem[] = B2B_PROSPECT_STATUSES.map((status) => {
    const count = activeCompanies.filter((c) => c.prospectStatus === status).length;
    return {
      key: status,
      label: status,
      value: count,
      color: stageColorMap[status] || '#9A6B3F',
      description: `${count} perusahaan pada tahap ${status}`,
    };
  }).filter((s) => s.value > 0);

  const lunasList = contractsInPeriod.filter((x) => x.order.paymentStatus === 'Lunas');
  const terminList = contractsInPeriod.filter(
    (x) => x.order.paymentStatus === 'Termin' || x.order.paymentStatus === 'Termin B2B'
  );

  const contractStatusSlices: SliceDetailItem[] = [
    {
      key: 'lunas',
      label: 'Lunas',
      value: lunasList.length,
      secondaryValue: lunasList.reduce((s, x) => s + (x.order.netAmountIdr || 0), 0),
      color: '#15803D',
      description: `${lunasList.length} kontrak berstatus Lunas`,
    },
    {
      key: 'termin',
      label: 'Termin',
      value: terminList.length,
      secondaryValue: terminList.reduce((s, x) => s + (x.order.netAmountIdr || 0), 0),
      color: '#9A6B3F',
      description: `${terminList.length} kontrak dalam skema Termin Korporat`,
    },
    {
      key: 'pending',
      label: 'Menunggu Pembayaran',
      value: pendingPeriod.length,
      secondaryValue: pendingPeriod.reduce((s, x) => s + (x.order.netAmountIdr || 0), 0),
      color: '#B45309',
      description: `${pendingPeriod.length} kontrak menunggu pelunasan`,
    },
  ].filter((s) => s.value > 0);

  const industryMap = new Map<string, { count: number; estValue: number }>();
  activeCompanies.forEach((c) => {
    const key = c.industry || 'Lainnya';
    const cur = industryMap.get(key) || { count: 0, estValue: 0 };
    cur.count += 1;
    cur.estValue += c.estimatedValueIdr || 0;
    industryMap.set(key, cur);
  });
  const industryDistributionSlices: SliceDetailItem[] = Array.from(industryMap.entries())
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 7)
    .map(([ind, info], idx) => ({
      key: ind,
      label: ind,
      value: info.count,
      secondaryValue: info.estValue,
      color: palette[idx % palette.length],
      description: `${info.count} perusahaan di sektor ${ind}`,
    }));

  const pkgAgg = new Map<number, { name: string; units: number; revenue: number }>();
  activePeriod.forEach((x) => {
    const pid = x.order.productId || 1;
    const prev = pkgAgg.get(pid) || {
      name: x.order.productName,
      units: 0,
      revenue: 0,
    };
    prev.units += x.order.qty || 1;
    prev.revenue += x.order.netAmountIdr || 0;
    pkgAgg.set(pid, prev);
  });

  const topProducts: ProductPerformanceRow[] = Array.from(pkgAgg.entries())
    .map(([productId, agg]) => {
      const catProd = db.products.find((p) => p.id === productId);
      return {
        productId,
        name: catProd?.name || agg.name,
        category: catProd?.category || 'Konsultansi',
        unitsSold: agg.units,
        revenue: agg.revenue,
        currentStock: catProd?.stock ?? 0,
      };
    })
    .sort((a, b) => b.revenue - a.revenue || b.unitsSold - a.unitsSold);

  const b2bActs = activeCompanies.flatMap((c) => c.activities);
  const completedFollowUps = b2bActs.filter((a) => a.isFollowUpDone).length;
  const pendingFollowUps = b2bActs.filter((a) => !a.isFollowUpDone).length;
  const schedules = db.workSchedules || [];
  const completedSchedules = schedules.filter((s) => s.status === 'Selesai').length;
  const overdueSchedules = schedules.filter(
    (s) => s.status !== 'Selesai' && nowMs > s.deadlineMs
  ).length;

  const staffUsers = db.users.filter((u) => u.role === 'staff');
  const teamPerformance: TeamSchedulePerformanceRow[] = staffUsers.map((emp) => {
    const uname = emp.identifier.toUpperCase();
    const mine = schedules.filter((s) => s.picUsername.toUpperCase() === uname);
    const actCount = b2bActs.filter((a) => (a.createdBy || '').toUpperCase() === uname).length;
    return {
      staffId: emp.identifier,
      fullName: emp.fullName,
      totalSchedules: mine.length,
      completedSchedules: mine.filter((s) => s.status === 'Selesai').length,
      overdueSchedules: mine.filter((s) => s.status !== 'Selesai' && nowMs > s.deadlineMs).length,
      activitiesLogged: actCount,
    };
  });

  const b2bPipelineValueIdr = prospects.reduce((s, c) => s + (c.estimatedValueIdr || 0), 0);

  return {
    rangeLabel,
    startMs,
    endMs,
    totalCompaniesAll: activeCompanies.length,
    approvedClientsCount: approvedClients.length,
    prospectsCount: prospects.length,
    newCompaniesInPeriod,
    totalContractsInPeriod: contractsInPeriod.length,
    paidOrTerminContractsInPeriod: activePeriod.length,
    pendingContractsInPeriod: pendingPeriod.length,
    totalUnitsSoldInPeriod,
    totalRevenueInPeriod,
    totalGrossInPeriod,
    totalDiscountSavedInPeriod,
    prevRevenueInPeriod,
    revenueDeltaPct,
    b2bPipelineValueIdr,
    salesSeries,
    companySeries,
    prospectStageSlices,
    contractStatusSlices,
    industryDistributionSlices,
    topProducts,
    activityMetrics: {
      totalActivities: b2bActs.length,
      completedFollowUps,
      pendingFollowUps,
      totalSchedules: schedules.length,
      completedSchedules,
      overdueSchedules,
    },
    teamPerformance,
  };
}

export interface B2bCompanyPersonalAnalytics {
  company: B2bCompany;
  rangeLabel: string;
  totalContracts: number;
  paidOrTerminContracts: number;
  totalUnits: number;
  totalNetSpendIdr: number;
  totalGrossSpendIdr: number;
  totalDiscountSavedIdr: number;
  contracts: B2bCompanyOrder[];
  trendSeries: {
    label: string;
    revenue: number;
    contractsCount: number;
    unitsSold: number;
  }[];
}

export function computeB2bCompanyAnalytics(
  db: MagnumCrmDatabase,
  companyId: number,
  period: AnalyticsPeriod,
  customStart: string,
  customEnd: string
): B2bCompanyPersonalAnalytics | null {
  const company = db.b2bCompanies.find((c) => c.id === companyId && !c.isArchived);
  if (!company) return null;

  const nowMs = Date.now();
  const timedOrders = (Array.isArray(company.orders) ? company.orders : []).map((ord) => ({
    order: ord,
    ms: parseCrmDateMs(ord.orderDate || ord.createdAt, ord.orderDateMs, nowMs),
  }));

  const earliestMs =
    timedOrders.length > 0 ? Math.min(...timedOrders.map((x) => x.ms)) : undefined;

  const { startMs, endMs, buckets, rangeLabel } = computePeriodRange(
    period,
    customStart,
    customEnd,
    nowMs,
    earliestMs
  );

  const ordersInPeriod = timedOrders
    .filter((x) => x.ms >= startMs && x.ms <= endMs)
    .sort((a, b) => b.ms - a.ms);

  const activeOrders = ordersInPeriod.filter(
    (x) =>
      x.order.paymentStatus === 'Lunas' ||
      x.order.paymentStatus === 'Termin' ||
      x.order.paymentStatus === 'Termin B2B'
  );

  const totalNetSpendIdr = activeOrders.reduce((s, x) => s + (x.order.netAmountIdr || 0), 0);
  const totalGrossSpendIdr = activeOrders.reduce((s, x) => s + (x.order.grossAmountIdr || 0), 0);

  const trendSeries = buckets.map((b) => {
    const inBucket = ordersInPeriod.filter((x) => x.ms >= b.startMs && x.ms <= b.endMs);
    const activeBucket = inBucket.filter(
      (x) =>
        x.order.paymentStatus === 'Lunas' ||
        x.order.paymentStatus === 'Termin' ||
        x.order.paymentStatus === 'Termin B2B'
    );
    return {
      label: b.label,
      revenue: activeBucket.reduce((s, x) => s + (x.order.netAmountIdr || 0), 0),
      contractsCount: inBucket.length,
      unitsSold: activeBucket.reduce((s, x) => s + (x.order.qty || 0), 0),
    };
  });

  return {
    company,
    rangeLabel,
    totalContracts: ordersInPeriod.length,
    paidOrTerminContracts: activeOrders.length,
    totalUnits: activeOrders.reduce((s, x) => s + (x.order.qty || 0), 0),
    totalNetSpendIdr,
    totalGrossSpendIdr,
    totalDiscountSavedIdr: Math.max(0, totalGrossSpendIdr - totalNetSpendIdr),
    contracts: ordersInPeriod.map((x) => x.order),
    trendSeries,
  };
}
