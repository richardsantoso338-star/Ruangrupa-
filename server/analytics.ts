import { getServerLoyaltyTierByCount, type ServerCrmDatabase, type ServerStoreOrder } from './seed.ts';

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

const SHORT_MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function parseDateMs(rawDate?: string, explicitMs?: number, fallbackMs: number = Date.now()): number {
  if (typeof explicitMs === 'number' && Number.isFinite(explicitMs) && explicitMs > 0) {
    return explicitMs;
  }
  if (!rawDate || !rawDate.trim()) return fallbackMs;
  const trimmed = rawDate.trim();
  const lower = trimmed.toLowerCase();
  if (lower.includes('baru saja') || lower.includes('hari ini') || lower === 'today') {
    return fallbackMs;
  }

  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const dt = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]), 12, 0, 0);
    if (!Number.isNaN(dt.getTime())) return dt.getTime();
  }

  const textMatch = trimmed.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})(?:[,\s]+(\d{1,2})[:.](\d{2}))?/);
  if (textMatch) {
    const day = Number(textMatch[1]);
    const monthIdx = MONTH_MAP[textMatch[2].toLowerCase()];
    const year = Number(textMatch[3]);
    const hour = textMatch[4] ? Number(textMatch[4]) : 12;
    const min = textMatch[5] ? Number(textMatch[5]) : 0;
    if (monthIdx !== undefined) {
      const dt = new Date(year, monthIdx, day, hour, min, 0);
      if (!Number.isNaN(dt.getTime())) return dt.getTime();
    }
  }

  const parsed = Date.parse(trimmed);
  return Number.isNaN(parsed) ? fallbackMs : parsed;
}

function formatShortDate(ms: number): string {
  const d = new Date(ms);
  return `${d.getDate()} ${SHORT_MONTHS_ID[d.getMonth()]}`;
}

function formatMonthYear(ms: number): string {
  const d = new Date(ms);
  return `${SHORT_MONTHS_ID[d.getMonth()]} ${String(d.getFullYear()).slice(-2)}`;
}

interface TimeBucket {
  label: string;
  startMs: number;
  endMs: number;
}

function buildRangeAndBuckets(
  mode: 'all' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom' | '7d' | '30d' | '1y',
  customStart: string,
  customEnd: string,
  nowMs: number,
  earliestDataMs?: number
) {
  const endOfDay = new Date(nowMs);
  endOfDay.setHours(23, 59, 59, 999);
  let endMs = endOfDay.getTime();
  let startMs: number;
  let rangeLabel: string;

  if (mode === 'all') {
    const fallbackStart = new Date(endMs);
    fallbackStart.setDate(fallbackStart.getDate() - 89);
    const minTs =
      typeof earliestDataMs === 'number' && Number.isFinite(earliestDataMs) && earliestDataMs < endMs
        ? earliestDataMs
        : fallbackStart.getTime();
    const s = new Date(minTs);
    s.setHours(0, 0, 0, 0);
    startMs = s.getTime();
    rangeLabel = 'Semua Transaksi';
  } else if (mode === 'daily') {
    const s = new Date(endMs);
    s.setHours(0, 0, 0, 0);
    startMs = s.getTime();
    rangeLabel = 'Hari Ini';
  } else if (mode === 'weekly' || mode === '7d') {
    const s = new Date(endMs);
    s.setDate(s.getDate() - 6);
    s.setHours(0, 0, 0, 0);
    startMs = s.getTime();
    rangeLabel = '7 Hari Terakhir (Mingguan)';
  } else if (mode === 'monthly' || mode === '30d') {
    const s = new Date(endMs);
    s.setDate(s.getDate() - 29);
    s.setHours(0, 0, 0, 0);
    startMs = s.getTime();
    rangeLabel = '30 Hari Terakhir (Bulanan)';
  } else if (mode === 'yearly' || mode === '1y') {
    const s = new Date(endMs);
    s.setMonth(s.getMonth() - 11, 1);
    s.setHours(0, 0, 0, 0);
    startMs = s.getTime();
    rangeLabel = '12 Bulan Terakhir (Tahunan)';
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
  if (mode === 'daily') {
    const slots = [
      { label: '00-06', h1: 0, h2: 6 },
      { label: '06-12', h1: 6, h2: 12 },
      { label: '12-18', h1: 12, h2: 18 },
      { label: '18-24', h1: 18, h2: 24 },
    ];
    for (const slot of slots) {
      const bStart = new Date(startMs);
      bStart.setHours(slot.h1, 0, 0, 0);
      const bEnd = new Date(startMs);
      bEnd.setHours(
        slot.h2 === 24 ? 23 : slot.h2,
        slot.h2 === 24 ? 59 : 0,
        slot.h2 === 24 ? 59 : 0,
        slot.h2 === 24 ? 999 : 0
      );
      buckets.push({
        label: slot.label,
        startMs: bStart.getTime(),
        endMs: bEnd.getTime() - (slot.h2 === 24 ? 0 : 1),
      });
    }
  } else if (
    mode === 'yearly' ||
    mode === '1y' ||
    (mode === 'all' && spanMs > 65 * 86400000) ||
    (mode === 'custom' && spanMs > 90 * 86400000)
  ) {
    const cursor = new Date(startMs);
    cursor.setDate(1);
    cursor.setHours(0, 0, 0, 0);
    while (cursor.getTime() <= endMs && buckets.length < 24) {
      const bStart = Math.max(startMs, cursor.getTime());
      const nextMonth = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
      const bEnd = Math.min(endMs, nextMonth.getTime() - 1);
      buckets.push({ label: formatMonthYear(bStart), startMs: bStart, endMs: bEnd });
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

export function computeAdminSalesAnalytics(
  db: ServerCrmDatabase,
  period: 'all' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom',
  customStart = '',
  customEnd = ''
) {
  const nowMs = Date.now();
  const approvedCompanies = (db.b2bCompanies || []).filter((c) => !c.isArchived && c.isCustomer);

  const timedOrders: Array<{
    order: ServerStoreOrder;
    ms: number;
    paymentStatus: 'Lunas' | 'Termin' | 'Termin B2B' | 'Menunggu Pembayaran' | 'Dibatalkan';
    netAmount: number;
    qty: number;
    lineItems: Array<{ productId: number; productName: string; qty: number; netAmount: number }>;
  }> = [];

  const seenOrderNumbers = new Set<string>();

  for (const comp of approvedCompanies) {
    for (const ord of Array.isArray(comp.orders) ? comp.orders : []) {
      if (ord.orderNumber) seenOrderNumbers.add(ord.orderNumber);
      const ms = parseDateMs(ord.orderDate || ord.createdAt, ord.orderDateMs, nowMs);
      const qty = Math.max(1, Number(ord.qty) || 1);
      const netAmount = Math.max(0, Number(ord.netAmountIdr) || 0);
      const productId = ord.productId || 1;
      const mappedOrder: ServerStoreOrder = {
        orderNumber: ord.orderNumber,
        customerId: comp.id,
        customerName: comp.ptName,
        customerEmail: comp.companyEmail,
        customerPhone: comp.companyPhone,
        address: comp.address,
        city: comp.city,
        notes: ord.notes || comp.cooperationNotes,
        paymentMethod:
          ord.paymentStatus === 'Termin' || ord.paymentStatus === 'Termin B2B'
            ? 'Termin Korporat'
            : 'Transfer Perusahaan',
        paymentStatus: ord.paymentStatus,
        orderStatus:
          ord.paymentStatus === 'Lunas'
            ? 'Kontrak Aktif (Lunas)'
            : ord.paymentStatus === 'Termin' || ord.paymentStatus === 'Termin B2B'
            ? 'Termin Berjalan'
            : ord.paymentStatus === 'Dibatalkan'
            ? 'Dibatalkan'
            : 'Menunggu Pembayaran',
        totalAmount: netAmount,
        items: [
          {
            productId,
            name: ord.productName,
            qty,
            unitPrice: Math.round(netAmount / qty),
          },
        ],
        createdAt: ord.orderDate || ord.createdAt,
        createdAtMs: ms,
      };

      timedOrders.push({
        order: mappedOrder,
        ms,
        paymentStatus: ord.paymentStatus,
        netAmount,
        qty,
        lineItems: [
          {
            productId,
            productName: ord.productName,
            qty,
            netAmount,
          },
        ],
      });
    }
  }

  for (const storeOrder of Array.isArray(db.orders) ? db.orders : []) {
    if (!storeOrder || (storeOrder.orderNumber && seenOrderNumbers.has(storeOrder.orderNumber))) {
      continue;
    }
    if (storeOrder.orderNumber) seenOrderNumbers.add(storeOrder.orderNumber);
    const ms = parseDateMs(storeOrder.createdAt, storeOrder.createdAtMs, nowMs);
    const rawItems = Array.isArray(storeOrder.items) ? storeOrder.items : [];
    const totalQty = rawItems.reduce((s, it) => s + Math.max(1, Number(it.qty) || 1), 0) || 1;
    const itemsGross = rawItems.reduce(
      (s, it) => s + Math.max(0, Number(it.unitPrice) || 0) * Math.max(1, Number(it.qty) || 1),
      0
    );
    const netAmount = Math.max(
      0,
      Number(storeOrder.totalAmount) - Math.max(0, Number(storeOrder.shippingFee) || 0)
    );
    const scale = itemsGross > 0 ? netAmount / itemsGross : 1;
    const lineItems = rawItems.map((it) => {
      const q = Math.max(1, Number(it.qty) || 1);
      const rawLineTotal = Math.max(0, Number(it.unitPrice) || 0) * q;
      return {
        productId: Number(it.productId) || 1,
        productName: it.name || 'Produk Furnitur',
        qty: q,
        netAmount: Math.round(rawLineTotal * scale),
      };
    });

    timedOrders.push({
      order: storeOrder,
      ms,
      paymentStatus: storeOrder.paymentStatus || 'Lunas',
      netAmount: Math.max(0, Number(storeOrder.totalAmount) || 0),
      qty: totalQty,
      lineItems,
    });
  }

  const earliestMs =
    timedOrders.length > 0 ? Math.min(...timedOrders.map((o) => o.ms)) : undefined;

  const { startMs, endMs, prevStartMs, prevEndMs, buckets, rangeLabel } = buildRangeAndBuckets(
    period,
    customStart,
    customEnd,
    nowMs,
    earliestMs
  );

  const ordersInPeriod = timedOrders.filter((o) => o.ms >= startMs && o.ms <= endMs);
  const ordersInPrev = timedOrders.filter((o) => o.ms >= prevStartMs && o.ms <= prevEndMs);

  const isContracted = (
    s: 'Lunas' | 'Termin' | 'Termin B2B' | 'Menunggu Pembayaran' | 'Dibatalkan'
  ) => s === 'Lunas' || s === 'Termin' || s === 'Termin B2B';

  const contractedInPeriod = ordersInPeriod.filter((o) => isContracted(o.paymentStatus));
  const contractedInPrev = ordersInPrev.filter((o) => isContracted(o.paymentStatus));
  const lunasInPeriod = ordersInPeriod.filter((o) => o.paymentStatus === 'Lunas');
  const terminInPeriod = ordersInPeriod.filter(
    (o) => o.paymentStatus === 'Termin' || o.paymentStatus === 'Termin B2B'
  );
  const pendingInPeriod = ordersInPeriod.filter((o) => o.paymentStatus === 'Menunggu Pembayaran');

  const totalRevenue = contractedInPeriod.reduce((s, x) => s + x.netAmount, 0);
  const prevRevenue = contractedInPrev.reduce((s, x) => s + x.netAmount, 0);
  const revenueDeltaPct =
    prevRevenue > 0 ? Math.round(((totalRevenue - prevRevenue) / prevRevenue) * 100) : null;

  const totalUnitsSold = contractedInPeriod.reduce((s, x) => s + x.qty, 0);

  const startOfToday = new Date(nowMs);
  startOfToday.setHours(0, 0, 0, 0);
  const dayStart = startOfToday.getTime();
  const weekStart = dayStart - 6 * 86400000;
  const monthStart = dayStart - 29 * 86400000;
  const yearStart = dayStart - 364 * 86400000;

  const summarizeWindow = (fromMs: number) => {
    const rows = timedOrders.filter((x) => x.ms >= fromMs && x.ms <= nowMs);
    const contracted = rows.filter((x) => isContracted(x.paymentStatus));
    return {
      revenue: contracted.reduce((s, x) => s + x.netAmount, 0),
      ordersCount: rows.length,
    };
  };

  const dailyWin = summarizeWindow(dayStart);
  const weeklyWin = summarizeWindow(weekStart);
  const monthlyWin = summarizeWindow(monthStart);
  const yearlyWin = summarizeWindow(yearStart);

  const canceledInPeriod = ordersInPeriod.filter((o) => o.paymentStatus === 'Dibatalkan');

  const pkgAgg = new Map<number, { name: string; unitsSold: number; revenue: number }>();
  contractedInPeriod.forEach((x) => {
    x.lineItems.forEach((li) => {
      const curr = pkgAgg.get(li.productId) || {
        name: li.productName,
        unitsSold: 0,
        revenue: 0,
      };
      curr.unitsSold += li.qty;
      curr.revenue += li.netAmount;
      pkgAgg.set(li.productId, curr);
    });
  });

  const bestSellingProducts = Array.from(pkgAgg.entries())
    .map(([productId, agg]) => {
      const catProd = db.products.find((p) => p.id === productId);
      return {
        productId,
        name: catProd?.name || agg.name,
        modelName: catProd?.modelName,
        category: catProd?.category || 'Furnitur',
        unitsSold: agg.unitsSold,
        revenue: agg.revenue,
        currentStock: catProd?.stock ?? 0,
      };
    })
    .sort((a, b) => b.revenue - a.revenue || b.unitsSold - a.unitsSold);

  const topProd = bestSellingProducts[0];

  const prevOffsetMs = startMs - prevStartMs;
  const trendSeries = buckets.map((b) => {
    const bOrders = ordersInPeriod.filter((x) => x.ms >= b.startMs && x.ms <= b.endMs);
    const bContracted = bOrders.filter((x) => isContracted(x.paymentStatus));
    const bPrevContracted = ordersInPrev.filter(
      (x) =>
        x.ms >= b.startMs - prevOffsetMs &&
        x.ms <= b.endMs - prevOffsetMs &&
        isContracted(x.paymentStatus)
    );
    return {
      label: b.label,
      revenue: bContracted.reduce((s, x) => s + x.netAmount, 0),
      prevRevenue: bPrevContracted.reduce((s, x) => s + x.netAmount, 0),
      ordersCount: bOrders.length,
      paidOrdersCount: bContracted.length,
      unitsSold: bContracted.reduce((s, x) => s + x.qty, 0),
    };
  });

  const palette = ['#9A6B3F', '#C59B6D', '#4A433B', '#7C7265', '#B58454', '#5E6B58', '#8C6249'];
  const productCompositionSlices = bestSellingProducts.map((p, idx) => ({
    key: String(p.productId),
    label: p.modelName ? `${p.modelName} · ${p.name}` : p.name,
    value: p.unitsSold,
    revenue: p.revenue,
    color: palette[idx % palette.length],
  }));

  const paymentCompositionSlices = [
    {
      key: 'lunas',
      label: 'Lunas',
      value: lunasInPeriod.length,
      revenue: lunasInPeriod.reduce((s, x) => s + x.netAmount, 0),
      color: '#15803D',
    },
    {
      key: 'termin',
      label: 'Termin',
      value: terminInPeriod.length,
      revenue: terminInPeriod.reduce((s, x) => s + x.netAmount, 0),
      color: '#9A6B3F',
    },
    {
      key: 'pending',
      label: 'Menunggu Pembayaran',
      value: pendingInPeriod.length,
      revenue: pendingInPeriod.reduce((s, x) => s + x.netAmount, 0),
      color: '#B45309',
    },
  ].filter((s) => s.value > 0);

  const recentOrders: ServerStoreOrder[] = ordersInPeriod
    .slice()
    .sort((a, b) => b.ms - a.ms)
    .map((x) => x.order);

  return {
    period,
    rangeLabel,
    startMs,
    endMs,
    summary: {
      totalUnitsSold,
      totalRevenue,
      prevRevenue,
      revenueDeltaPct,
      totalOrders: ordersInPeriod.length,
      paidOrders: contractedInPeriod.length,
      pendingOrders: pendingInPeriod.length,
      canceledOrders: canceledInPeriod.length,
      bestSellingProductName: topProd ? topProd.name : 'Belum ada produk terjual',
      bestSellingUnits: topProd ? topProd.unitsSold : 0,
      dailySalesRevenue: dailyWin.revenue,
      dailyOrdersCount: dailyWin.ordersCount,
      weeklySalesRevenue: weeklyWin.revenue,
      weeklyOrdersCount: weeklyWin.ordersCount,
      monthlySalesRevenue: monthlyWin.revenue,
      monthlyOrdersCount: monthlyWin.ordersCount,
      yearlySalesRevenue: yearlyWin.revenue,
      yearlyOrdersCount: yearlyWin.ordersCount,
    },
    trendSeries,
    bestSellingProducts,
    productCompositionSlices,
    paymentCompositionSlices,
    recentOrders,
  };
}

export function computeAdminEmployeePerformance(
  db: ServerCrmDatabase,
  period: '7d' | '30d' | '1y' | 'custom',
  customStart = '',
  customEnd = '',
  selectedEmployee = 'ALL'
) {
  const nowMs = Date.now();
  const { startMs, endMs, prevStartMs, prevEndMs, buckets, rangeLabel } = buildRangeAndBuckets(
    period,
    customStart,
    customEnd,
    nowMs
  );

  const todayIso = new Date(nowMs).toISOString().slice(0, 10);
  const weeksInPeriod = Math.max(1, (endMs - startMs) / (7 * 86400000));

  const staffList = db.users.filter((u) => u.role === 'staff');

  interface InternalWorkItem {
    id: string;
    ownerId: string;
    source: 'CRM' | 'Jadwal Tim';
    title: string;
    detail: string;
    statusLabel: string;
    isCompleted: boolean;
    isInProgress: boolean;
    isOverdueOrNew: boolean;
    dateLabel: string;
    timestampMs: number;
  }

  const allWorkItems: InternalWorkItem[] = [];

  for (const comp of db.b2bCompanies) {
    if (comp.isArchived) continue;
    for (const act of comp.activities) {
      const ownerId = (act.createdBy || comp.assignedStaff || '').trim();
      if (!ownerId) continue;
      const ts = parseDateMs(act.createdAt, act.createdAtMs, nowMs);
      const isCompleted = Boolean(act.isFollowUpDone);
      const isOverdue =
        !isCompleted && Boolean(act.nextFollowUpDate && act.nextFollowUpDate < todayIso);
      const isInProgress = !isCompleted && !isOverdue;
      allWorkItems.push({
        id: `CRM-${comp.id}-${act.id}`,
        ownerId,
        source: 'CRM',
        title: `${comp.brandName || comp.ptName}: ${act.summary}`,
        detail: act.detail || act.channel,
        statusLabel: isCompleted ? 'Selesai' : isOverdue ? 'Terlewat / Belum Selesai' : 'Berjalan',
        isCompleted,
        isInProgress,
        isOverdueOrNew: isOverdue,
        dateLabel: act.createdAt,
        timestampMs: ts,
      });
    }
  }

  for (const sched of Array.isArray(db.workSchedules) ? db.workSchedules : []) {
    const ownerId = (sched.picUsername || sched.createdBy || '').trim();
    if (!ownerId) continue;
    const ts = sched.deadlineMs || parseDateMs(sched.dueDate, sched.createdAtMs, nowMs);
    const isCompleted = sched.status === 'Selesai';
    const isOverdue = !isCompleted && nowMs > sched.deadlineMs;
    const isInProgress = !isCompleted && !isOverdue;
    allWorkItems.push({
      id: `JDW-${sched.id}`,
      ownerId,
      source: 'Jadwal Tim',
      title: `${sched.ptName}: ${sched.activityTitle}`,
      detail: sched.notes || `Batas waktu ${sched.dueDate} ${sched.dueTime}`,
      statusLabel: isCompleted ? 'Selesai' : isOverdue ? 'Terlambat' : 'Terjadwal',
      isCompleted,
      isInProgress,
      isOverdueOrNew: isOverdue,
      dateLabel: `${sched.dueDate} · ${sched.dueTime}`,
      timestampMs: ts,
    });
  }

  const employeeMetrics = staffList.map((emp) => {
    const myItemsPeriod = allWorkItems.filter(
      (item) =>
        item.ownerId.toUpperCase() === emp.identifier.toUpperCase() &&
        item.timestampMs >= startMs &&
        item.timestampMs <= endMs
    );
    const myItemsPrev = allWorkItems.filter(
      (item) =>
        item.ownerId.toUpperCase() === emp.identifier.toUpperCase() &&
        item.timestampMs >= prevStartMs &&
        item.timestampMs <= prevEndMs
    );

    const completedTasks = myItemsPeriod.filter((i) => i.isCompleted).length;
    const inProgressTasks = myItemsPeriod.filter((i) => i.isInProgress).length;
    const overdueOrNewTasks = myItemsPeriod.filter((i) => i.isOverdueOrNew).length;
    const unfinishedTasks = inProgressTasks + overdueOrNewTasks;
    const totalTasks = completedTasks + unfinishedTasks;

    const completionRatePct =
      totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
    const target = emp.monthlyTaskTarget > 0 ? emp.monthlyTaskTarget : 8;
    const targetAchievementPct = Math.round((completedTasks / target) * 100);
    const productivityPerWeek = Number((completedTasks / weeksInPeriod).toFixed(1));
    const prevCompletedTasks = myItemsPrev.filter((i) => i.isCompleted).length;

    return {
      employeeId: emp.id,
      employeeCode: emp.employeeCode,
      username: emp.identifier,
      fullName: emp.fullName,
      department: emp.department,
      position: emp.position,
      status: emp.status,
      monthlyTaskTarget: target,
      completedTasks,
      inProgressTasks,
      unfinishedTasks,
      overdueOrNewTasks,
      totalTasks,
      completionRatePct,
      targetAchievementPct,
      productivityPerWeek,
      activityTouchpoints: myItemsPeriod.length,
      prevCompletedTasks,
      completedDelta: completedTasks - prevCompletedTasks,
      activities: myItemsPeriod
        .slice()
        .sort((a, b) => b.timestampMs - a.timestampMs)
        .map((i) => ({
          id: i.id,
          source: i.source,
          title: i.title,
          detail: i.detail,
          statusLabel: i.statusLabel,
          isCompleted: i.isCompleted,
          isInProgress: i.isInProgress,
          dateLabel: i.dateLabel,
          timestampMs: i.timestampMs,
        })),
    };
  });

  const filteredEmployees =
    selectedEmployee && selectedEmployee !== 'ALL'
      ? employeeMetrics.filter(
          (e) => e.username.toUpperCase() === selectedEmployee.toUpperCase()
        )
      : employeeMetrics;

  const allowedUsernames = new Set(filteredEmployees.map((e) => e.username.toUpperCase()));
  const prevOffsetMs = startMs - prevStartMs;

  const trendSeries = buckets.map((b) => {
    const itemsInBucket = allWorkItems.filter(
      (i) =>
        allowedUsernames.has(i.ownerId.toUpperCase()) &&
        i.timestampMs >= b.startMs &&
        i.timestampMs <= b.endMs
    );
    const prevItemsInBucket = allWorkItems.filter(
      (i) =>
        allowedUsernames.has(i.ownerId.toUpperCase()) &&
        i.timestampMs >= b.startMs - prevOffsetMs &&
        i.timestampMs <= b.endMs - prevOffsetMs
    );

    return {
      label: b.label,
      completed: itemsInBucket.filter((i) => i.isCompleted).length,
      inProgress: itemsInBucket.filter((i) => i.isInProgress).length,
      unfinished: itemsInBucket.filter((i) => !i.isCompleted).length,
      prevCompleted: prevItemsInBucket.filter((i) => i.isCompleted).length,
    };
  });

  const totalCompletedTasks = filteredEmployees.reduce((s, e) => s + e.completedTasks, 0);
  const totalInProgressTasks = filteredEmployees.reduce((s, e) => s + e.inProgressTasks, 0);
  const totalUnfinishedTasks = filteredEmployees.reduce((s, e) => s + e.unfinishedTasks, 0);
  const totalTasksSum = totalCompletedTasks + totalUnfinishedTasks;

  const avgCompletionRatePct =
    totalTasksSum > 0 ? Math.round((totalCompletedTasks / totalTasksSum) * 100) : 0;

  const avgTargetAchievementPct =
    filteredEmployees.length > 0
      ? Math.round(
          filteredEmployees.reduce((s, e) => s + e.targetAchievementPct, 0) /
            filteredEmployees.length
        )
      : 0;

  return {
    period,
    rangeLabel,
    startMs,
    endMs,
    selectedEmployee,
    summary: {
      totalEmployees: filteredEmployees.length,
      activeEmployees: filteredEmployees.filter((e) => e.status === 'Active').length,
      totalCompletedTasks,
      totalInProgressTasks,
      totalUnfinishedTasks,
      avgCompletionRatePct,
      avgTargetAchievementPct,
      totalActivities: filteredEmployees.reduce((s, e) => s + e.activityTouchpoints, 0),
      prevTotalCompletedTasks: filteredEmployees.reduce((s, e) => s + e.prevCompletedTasks, 0),
    },
    employees: employeeMetrics,
    trendSeries,
  };
}

export function computeAdminPurchaseInsights(
  db: ServerCrmDatabase,
  period: 'all' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom',
  customStart = '',
  customEnd = ''
) {
  const nowMs = Date.now();

  const nonArchivedB2b = (db.b2bCompanies || []).filter((c) => !c.isArchived);
  const approvedB2b = nonArchivedB2b.filter((c) => c.isCustomer);
  const prospectB2b = nonArchivedB2b.filter((c) => !c.isCustomer);

  const allB2bOrderEntries = approvedB2b.flatMap((comp) =>
    (Array.isArray(comp.orders) ? comp.orders : []).map((ord) => ({
      company: comp,
      order: ord,
      ms: parseDateMs(ord.orderDate || ord.createdAt, ord.orderDateMs, nowMs),
    }))
  );

  const allTimestamps = allB2bOrderEntries.map((x) => x.ms);
  const earliestMs = allTimestamps.length > 0 ? Math.min(...allTimestamps) : undefined;

  const { startMs, endMs, buckets, rangeLabel } = buildRangeAndBuckets(
    period,
    customStart,
    customEnd,
    nowMs,
    earliestMs
  );

  const inRange = (ms: number) => ms >= startMs && ms <= endMs;
  const b2bOrdersInPeriod = allB2bOrderEntries.filter((x) => inRange(x.ms));

  const b2bTrendSeries = buckets.map((b) => {
    const inBucket = b2bOrdersInPeriod.filter((x) => x.ms >= b.startMs && x.ms <= b.endMs);
    return {
      label: b.label,
      netRevenue: inBucket.reduce((s, x) => s + x.order.netAmountIdr, 0),
      ordersCount: inBucket.length,
      unitsSold: inBucket.reduce((s, x) => s + (x.order.qty || 0), 0),
    };
  });

  const b2bCompanyRows = nonArchivedB2b
    .map((comp) => {
      const compOrders = (comp.isCustomer && Array.isArray(comp.orders) ? comp.orders : [])
        .map((ord) => ({
          order: ord,
          ms: parseDateMs(ord.orderDate || ord.createdAt, ord.orderDateMs, nowMs),
        }))
        .filter((x) => inRange(x.ms))
        .sort((a, b) => b.ms - a.ms);

      const totalUnits = compOrders.reduce((s, x) => s + (x.order.qty || 0), 0);
      const totalGrossIdr = compOrders.reduce((s, x) => s + (x.order.grossAmountIdr || 0), 0);
      const totalNetIdr = compOrders.reduce((s, x) => s + (x.order.netAmountIdr || 0), 0);
      const totalDiscountSavedIdr = Math.max(0, totalGrossIdr - totalNetIdr);

      const trendSeries = buckets.map((b) => {
        const inBucket = compOrders.filter((x) => x.ms >= b.startMs && x.ms <= b.endMs);
        return {
          label: b.label,
          netRevenue: inBucket.reduce((s, x) => s + (x.order.netAmountIdr || 0), 0),
          ordersCount: inBucket.length,
          unitsSold: inBucket.reduce((s, x) => s + (x.order.qty || 0), 0),
        };
      });

      const allCompanyOrders = comp.isCustomer && Array.isArray(comp.orders) ? comp.orders : [];
      const completedPaidAllTime = allCompanyOrders.filter(
        (o) => o.paymentStatus !== 'Dibatalkan' && o.paymentStatus !== 'Menunggu Pembayaran'
      ).length;
      const tierInfo = comp.isCustomer
        ? getServerLoyaltyTierByCount(completedPaidAllTime)
        : { tier: 'Reguler' as const, discountPercent: 0 };

      return {
        companyId: comp.id,
        ptName: comp.ptName,
        brandName: comp.brandName,
        industry: comp.industry,
        city: comp.city,
        assignedStaff: comp.assignedStaff,
        isCustomer: comp.isCustomer,
        prospectStatus: comp.prospectStatus,
        loyaltyTier: tierInfo.tier,
        loyaltyDiscountPercent: tierInfo.discountPercent,
        completedPurchaseCount: completedPaidAllTime,
        approvedAt: comp.approvedAt || undefined,
        convertedAt: comp.convertedAt || undefined,
        convertedBy: comp.convertedBy || undefined,
        estimatedValueIdr: comp.estimatedValueIdr,
        orderCount: compOrders.length,
        totalUnits,
        totalGrossIdr,
        totalNetIdr,
        totalDiscountSavedIdr,
        lastOrderDate: compOrders[0]?.order.orderDate || compOrders[0]?.order.createdAt || '-',
        orders: compOrders.map((x) => x.order),
        trendSeries,
      };
    })
    .sort(
      (a, b) =>
        Number(b.isCustomer) - Number(a.isCustomer) ||
        b.orderCount - a.orderCount ||
        b.totalNetIdr - a.totalNetIdr
    );

  return {
    period,
    rangeLabel,
    startMs,
    endMs,
    b2b: {
      summary: {
        totalApprovedClients: approvedB2b.length,
        totalProspects: prospectB2b.length,
        totalB2bOrders: b2bOrdersInPeriod.length,
        paidOrTerminOrders: b2bOrdersInPeriod.filter(
          (x) =>
            x.order.paymentStatus === 'Lunas' ||
            x.order.paymentStatus === 'Termin' ||
            x.order.paymentStatus === 'Termin B2B'
        ).length,
        totalUnits: b2bOrdersInPeriod.reduce((s, x) => s + (x.order.qty || 0), 0),
        totalGrossIdr: b2bOrdersInPeriod.reduce((s, x) => s + (x.order.grossAmountIdr || 0), 0),
        totalNetIdr: b2bOrdersInPeriod.reduce((s, x) => s + (x.order.netAmountIdr || 0), 0),
        totalDiscountSavedIdr: b2bOrdersInPeriod.reduce(
          (s, x) =>
            s + Math.max(0, (x.order.grossAmountIdr || 0) - (x.order.netAmountIdr || 0)),
          0
        ),
      },
      trendSeries: b2bTrendSeries,
      companies: b2bCompanyRows,
    },
  };
}
