import React, { useMemo, useState } from 'react';
import { Calendar, Download, Lock } from 'lucide-react';
import { MagnumCrmDatabase, ThemeTokens } from '../types/crm';
import { formatIdr } from '../data/seedData';
import {
  AnalyticsCategory,
  AnalyticsPeriod,
  computeB2bCompanyAnalytics,
  computeCrmAnalytics,
  toInputDateValue,
} from '../utils/analyticsEngine';
import {
  CrmActivityIcon,
  CrmAnalyticsIcon,
  CrmB2bIcon,
  CrmCustomersIcon,
  CrmProductsIcon,
  CrmSalesIcon,
  CrmServiceIcon,
  CrmTransactionsIcon,
} from './InternalIcons';
import {
  BreakdownProgressBars,
  ChartEmptyState,
  KpiMetricDeltaPill,
  TremorAreaChart,
  TremorBarChart,
  TremorDonutChart,
  TremorLineChart,
} from './TremorCharts';
import { GlassIndicatorContainer } from './LiquidGlass';
import { AnimatedNumber } from './AnimatedNumber';

interface InternalAnalyticsDashboardProps {
  t: ThemeTokens;
  userRole: 'staff' | 'admin';
  currentStaffId: string;
  db: MagnumCrmDatabase;
  onShowToast: (msg: string) => void;
}

const InternalAnalyticsDashboard = React.memo(function InternalAnalyticsDashboard({
  t,
  userRole,
  currentStaffId,
  db,
  onShowToast,
}: InternalAnalyticsDashboardProps) {
  const isAdmin = userRole === 'admin';
  const [period, setPeriod] = useState<AnalyticsPeriod>('all');
  const [customStart, setCustomStart] = useState<string>(() =>
    toInputDateValue(Date.now() - 29 * 86400000)
  );
  const [customEnd, setCustomEnd] = useState<string>(() => toInputDateValue(Date.now()));
  const [category, setCategory] = useState<AnalyticsCategory>('revenue');

  const [selectedPointIdx, setSelectedPointIdx] = useState<number | null>(null);
  const [selectedSliceKey, setSelectedSliceKey] = useState<string | null>(null);
  const [selectedCompanyId, setSelectedCompanyId] = useState<number | null>(null);
  const [metricMode, setMetricMode] = useState<'revenue' | 'contracts' | 'units'>('revenue');

  const analytics = useMemo(
    () => computeCrmAnalytics(db, period, customStart, customEnd),
    [db, period, customStart, customEnd]
  );

  const bestPackage = useMemo(() => {
    if (analytics.topProducts.length === 0) return null;
    return [...analytics.topProducts].sort(
      (a, b) => b.revenue - a.revenue || b.unitsSold - a.unitsSold
    )[0];
  }, [analytics.topProducts]);

  const companyDirectorySummaries = useMemo(() => {
    return db.b2bCompanies
      .filter((c) => !c.isArchived)
      .map((c) => {
        const orders = Array.isArray(c.orders) ? c.orders : [];
        const activeOrders = orders.filter(
          (o) =>
            o.paymentStatus === 'Lunas' ||
            o.paymentStatus === 'Termin' ||
            o.paymentStatus === 'Termin B2B'
        );
        return {
          company: c,
          contractCount: orders.length,
          netSpendIdr: activeOrders.reduce((s, o) => s + (o.netAmountIdr || 0), 0),
        };
      })
      .sort((a, b) => b.netSpendIdr - a.netSpendIdr || b.contractCount - a.contractCount);
  }, [db.b2bCompanies]);

  const selectedCompanyPersonal = useMemo(() => {
    if (selectedCompanyId === null) return null;
    return computeB2bCompanyAnalytics(db, selectedCompanyId, period, customStart, customEnd);
  }, [db, selectedCompanyId, period, customStart, customEnd]);

  const handleChangePeriod = (next: AnalyticsPeriod) => {
    setPeriod(next);
    setSelectedPointIdx(null);
    setSelectedSliceKey(null);
  };

  const handleChangeCategory = (next: AnalyticsCategory) => {
    setCategory(next);
    setSelectedPointIdx(null);
    setSelectedSliceKey(null);
  };

  const categories: {
    id: AnalyticsCategory;
    label: string;
    adminOnly?: boolean;
    Icon: React.ComponentType<{ className?: string; active?: boolean; variant?: 'staff' | 'admin' }>;
  }[] = [
    { id: 'revenue', label: 'Pendapatan Kontrak', Icon: CrmSalesIcon },
    { id: 'companies', label: 'Perusahaan PT', Icon: CrmCustomersIcon },
    { id: 'packages', label: 'Produk Furnitur', Icon: CrmProductsIcon },
    { id: 'contracts', label: 'Status Kontrak', Icon: CrmTransactionsIcon },
    { id: 'activity', label: 'Aktivitas & Jadwal', Icon: CrmActivityIcon },
    { id: 'team', label: 'Performa Tim', adminOnly: true, Icon: CrmServiceIcon },
  ];

  const primaryChartColor = '#9A6B3F';
  const secondaryChartColor = '#C59B6D';

  const handleExportCsv = () => {
    const rows = [
      ['Metrik CRM Ruangrupa Living', 'Nilai', 'Periode'],
      ['Total Perusahaan', String(analytics.totalCompaniesAll), analytics.rangeLabel],
      ['Klien Resmi Aktif', String(analytics.approvedClientsCount), analytics.rangeLabel],
      ['Prospek PT Berjalan', String(analytics.prospectsCount), analytics.rangeLabel],
      ['Perusahaan Baru', String(analytics.newCompaniesInPeriod), analytics.rangeLabel],
      ['Total Kontrak', String(analytics.totalContractsInPeriod), analytics.rangeLabel],
      [
        'Nilai Kontrak Neto (IDR)',
        String(analytics.totalRevenueInPeriod),
        analytics.rangeLabel,
      ],
      ['Pipeline Estimasi Prospek (IDR)', String(analytics.b2bPipelineValueIdr), analytics.rangeLabel],
      [
        'Paket Paling Diminati',
        bestPackage ? `${bestPackage.name} (${bestPackage.unitsSold} unit)` : 'Belum ada data',
        analytics.rangeLabel,
      ],
    ];
    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Ruangrupa_Analytics_${isAdmin ? 'Admin' : 'Staff'}_${period}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onShowToast('Laporan analitik (.csv) berhasil diunduh!');
  };

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className={`glass-card p-4 rounded-2xl border ${t.border} flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl border border-[#9A6B3F]/40 bg-[#9A6B3F]/12 flex items-center justify-center shrink-0 text-[#9A6B3F] dark:text-[#C59B6D]">
            <CrmAnalyticsIcon className="w-5 h-5" active variant={userRole} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm sm:text-base font-extrabold">Analitik Furnitur &amp; B2B</h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold border border-[#9A6B3F]/40 bg-[#9A6B3F]/12 text-[#825730] dark:text-[#D6AE80]">
                {isAdmin ? 'Administrator Full Access' : 'Tim Konsultan Internal'}
              </span>
            </div>
            <p className={`text-[11px] mt-0.5 ${t.textSec}`}>
              Tim Aktif: {currentStaffId} · Database Ruangrupa Living · Periode {analytics.rangeLabel}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="glass-btn glass-btn--prominent px-3.5 py-2 rounded-xl text-xs shrink-0 self-start sm:self-center whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          Unduh Laporan CSV
        </button>
      </div>

      {/* Period Filter Bar */}
      <div className={`glass-surface p-3 rounded-2xl border ${t.border} space-y-2.5`}>
        <div className="flex items-center justify-between gap-2">
          <span className={`text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${t.textSec}`}>
            <Calendar className={`w-3.5 h-3.5 ${t.primary}`} />
            Filter Periode Waktu
          </span>
          <span className={`text-[11px] font-mono font-bold ${t.primary}`}>{analytics.rangeLabel}</span>
        </div>

        <GlassIndicatorContainer
          activeKey={period}
          onSelectKey={(k) => handleChangePeriod(k as AnalyticsPeriod)}
          role="tablist"
          ariaLabel="Filter Periode Analitik"
          className="glass-segmented grid grid-cols-5 gap-1 p-1 rounded-xl"
        >
          {(
            [
              { id: 'all', label: 'Semua' },
              { id: '7d', label: '1 Minggu' },
              { id: '30d', label: '1 Bulan' },
              { id: '1y', label: '1 Tahun' },
              { id: 'custom', label: 'Custom' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              data-glass-key={item.id}
              role="tab"
              aria-selected={period === item.id}
              onClick={() => handleChangePeriod(item.id)}
              className={`glass-segmented__option py-1.5 px-1 rounded-lg text-[11px] whitespace-nowrap ${
                period === item.id ? `font-extrabold ${t.primary}` : `font-semibold ${t.textSec}`
              }`}
            >
              {item.label}
            </button>
          ))}
        </GlassIndicatorContainer>

        {period === 'custom' && (
          <div className="grid grid-cols-2 gap-2 pt-1">
            <label className="space-y-1">
              <span className={`text-[10px] font-semibold ${t.textSec}`}>Dari Tanggal</span>
              <input
                type="date"
                value={customStart}
                max={customEnd}
                onChange={(e) => {
                  setCustomStart(e.target.value);
                  setSelectedPointIdx(null);
                }}
                className={`w-full px-2.5 py-1.5 rounded-xl border ${t.border} ${t.inputBg} text-[11px] font-mono`}
              />
            </label>
            <label className="space-y-1">
              <span className={`text-[10px] font-semibold ${t.textSec}`}>Sampai Tanggal</span>
              <input
                type="date"
                value={customEnd}
                min={customStart}
                onChange={(e) => {
                  setCustomEnd(e.target.value);
                  setSelectedPointIdx(null);
                }}
                className={`w-full px-2.5 py-1.5 rounded-xl border ${t.border} ${t.inputBg} text-[11px] font-mono`}
              />
            </label>
          </div>
        )}
      </div>

      {/* Main KPI Summary Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5">
        <div className={`glass-card p-3.5 rounded-2xl border ${t.border}`}>
          <div className="flex items-center justify-between">
            <span className={`text-[10px] font-semibold ${t.textSec}`}>Total Perusahaan</span>
            <CrmB2bIcon className={`w-4 h-4 ${t.primary}`} variant={userRole} />
          </div>
          <p className="text-lg font-extrabold font-mono tabular-nums mt-1">
            <AnimatedNumber value={analytics.totalCompaniesAll} />
          </p>
          <p className={`text-[10px] ${t.textSec}`}>+{analytics.newCompaniesInPeriod} PT baru periode ini</p>
        </div>

        <div className={`glass-card p-3.5 rounded-2xl border ${t.border}`}>
          <div className="flex items-center justify-between">
            <span className={`text-[10px] font-semibold ${t.textSec}`}>Klien Resmi</span>
            <CrmCustomersIcon className="w-4 h-4 text-emerald-700 dark:text-emerald-400" active variant={userRole} />
          </div>
          <p className="text-lg font-extrabold font-mono tabular-nums mt-1 text-emerald-700 dark:text-emerald-400">
            <AnimatedNumber value={analytics.approvedClientsCount} />
          </p>
          <p className={`text-[10px] ${t.textSec}`}>{analytics.prospectsCount} prospek aktif berjalan</p>
        </div>

        <div className={`glass-card p-3.5 rounded-2xl border ${t.border}`}>
          <div className="flex items-center justify-between">
            <span className={`text-[10px] font-semibold ${t.textSec}`}>Total Kontrak</span>
            <CrmTransactionsIcon className={`w-4 h-4 ${t.primary}`} variant={userRole} />
          </div>
          <p className="text-lg font-extrabold font-mono tabular-nums mt-1">
            <AnimatedNumber value={analytics.totalContractsInPeriod} />
          </p>
          <p className={`text-[10px] ${t.textSec}`}>
            {analytics.paidOrTerminContractsInPeriod} Lunas/Termin · {analytics.totalUnitsSoldInPeriod} fase
          </p>
        </div>

        <div className={`glass-card p-3.5 rounded-2xl border ${t.border}`}>
          <div className="flex items-center justify-between gap-1">
            <span className={`text-[10px] font-semibold ${t.textSec}`}>Nilai Kontrak Neto</span>
            <KpiMetricDeltaPill deltaPct={analytics.revenueDeltaPct} />
          </div>
          <p className={`text-sm sm:text-base font-extrabold font-mono tabular-nums mt-1 ${t.primary}`}>
            <AnimatedNumber value={analytics.totalRevenueInPeriod} formatter={formatIdr} />
          </p>
          <p className={`text-[10px] ${t.textSec}`}>
            Hemat diskon: {formatIdr(analytics.totalDiscountSavedInPeriod)}
          </p>
        </div>

        <div className={`glass-card p-3.5 rounded-2xl border ${t.border}`}>
          <div className="flex items-center justify-between">
            <span className={`text-[10px] font-semibold ${t.textSec}`}>Pipeline Estimasi Prospek</span>
            <CrmSalesIcon className={`w-4 h-4 ${t.primary}`} variant={userRole} />
          </div>
          <p className="text-sm sm:text-base font-extrabold font-mono tabular-nums mt-1">
            <AnimatedNumber value={analytics.b2bPipelineValueIdr} formatter={formatIdr} />
          </p>
          <p className={`text-[10px] ${t.textSec}`}>{analytics.prospectsCount} calon perusahaan PT</p>
        </div>

        <div className={`glass-card p-3.5 rounded-2xl border ${t.border}`}>
          <div className="flex items-center justify-between">
            <span className={`text-[10px] font-semibold ${t.textSec}`}>Jadwal &amp; Follow-Up Tim</span>
            <CrmActivityIcon className={`w-4 h-4 ${t.primary}`} variant={userRole} />
          </div>
          <p className="text-lg font-extrabold font-mono tabular-nums mt-1">
            <AnimatedNumber value={analytics.activityMetrics.completedSchedules} /> /{' '}
            {analytics.activityMetrics.totalSchedules}
          </p>
          <p className={`text-[10px] ${t.textSec}`}>
            {analytics.activityMetrics.overdueSchedules} jadwal telat · {analytics.activityMetrics.pendingFollowUps} follow-up terbuka
          </p>
        </div>

        {/* Highlight Card: Best Consultancy Package */}
        <div className={`glass-card glin-surface--glow p-3.5 rounded-2xl border border-[#9A6B3F]/45 col-span-2 md:col-span-3`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <span className={`text-[10px] font-semibold ${t.textSec}`}>
                Paket Konsultansi Paling Diminati ({analytics.rangeLabel})
              </span>
              {bestPackage ? (
                <>
                  <p className="text-sm font-extrabold mt-0.5 truncate">{bestPackage.name}</p>
                  <p className={`text-[11px] ${t.textSec}`}>
                    {bestPackage.category} · Kuota tim tersisa {bestPackage.currentStock} slot · Nilai kontrak{' '}
                    <span className={`font-mono font-bold ${t.primary}`}>
                      {formatIdr(bestPackage.revenue)}
                    </span>
                  </p>
                </>
              ) : (
                <p className={`text-xs font-semibold mt-0.5 ${t.textSec}`}>
                  Belum ada kontrak tercatat pada periode ini
                </p>
              )}
            </div>
            {bestPackage && (
              <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#9A6B3F] text-[#FAF8F4] text-xs font-extrabold font-mono tabular-nums shrink-0">
                <AnimatedNumber value={bestPackage.unitsSold} /> fase terjual
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Category Switcher */}
      <div className="space-y-1.5">
        <span className={`text-[10px] font-bold uppercase tracking-wider ${t.textSec}`}>
          Kategori Analisis
        </span>
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {categories.map((cat) => {
            const Icon = cat.Icon;
            const active = category === cat.id;
            const locked = Boolean(cat.adminOnly && !isAdmin);
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleChangeCategory(cat.id)}
                className={`glass-btn px-3 py-1.5 rounded-xl text-[11px] shrink-0 border whitespace-nowrap ${
                  active
                    ? 'glass-btn--prominent border-[#9A6B3F]'
                    : `${t.border} ${locked ? 'opacity-70' : ''}`
                }`}
              >
                <Icon className="w-3.5 h-3.5" active={active} variant={userRole} />
                <span>{cat.label}</span>
                {locked && <Lock className="w-3 h-3 opacity-80" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* CATEGORY 1: PENDAPATAN KONTRAK */}
      {category === 'revenue' && (
        <div className="space-y-3">
          {/* Company Drilldown Picker */}
          <div className={`glass-surface p-3 rounded-2xl border ${t.border} space-y-2`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className={`text-[10px] font-bold uppercase tracking-wider ${t.primary}`}>
                  Drilldown Kontrak Per Perusahaan ({companyDirectorySummaries.length} PT)
                </p>
                <p className={`text-[10px] ${t.textSec}`}>
                  Pilih nama perusahaan untuk melihat grafik kontrak khusus perusahaan tersebut
                </p>
              </div>
              {selectedCompanyPersonal && (
                <button
                  type="button"
                  onClick={() => setSelectedCompanyId(null)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${t.border} ${t.surfaceVar}`}
                >
                  Tampilkan Semua PT
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
              <button
                type="button"
                onClick={() => {
                  setSelectedCompanyId(null);
                  setSelectedPointIdx(null);
                }}
                className={`px-2.5 py-1 rounded-xl text-[10px] font-bold border whitespace-nowrap transition-colors ${
                  selectedCompanyId === null
                    ? 'bg-[#9A6B3F] text-[#FAF8F4] border-[#9A6B3F]'
                    : `${t.border} ${t.surfaceVar} ${t.textSec}`
                }`}
              >
                Semua Perusahaan ({companyDirectorySummaries.length})
              </button>
              {companyDirectorySummaries.map(({ company, contractCount }) => {
                const active = selectedCompanyId === company.id;
                return (
                  <button
                    key={company.id}
                    type="button"
                    onClick={() => {
                      setSelectedCompanyId(active ? null : company.id);
                      setSelectedPointIdx(null);
                    }}
                    className={`px-2.5 py-1 rounded-xl text-[10px] font-bold border whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-[#2B2620] text-[#FAF8F4] border-[#9A6B3F]'
                        : `${t.border} ${t.surfaceVar} ${t.textSec}`
                    }`}
                  >
                    {company.ptName} ({contractCount}x)
                  </button>
                );
              })}
            </div>
          </div>

          {selectedCompanyPersonal ? (
            <div className={`glass-card p-4 rounded-2xl border border-[#9A6B3F]/60 space-y-3`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs sm:text-sm font-extrabold">
                    Grafik Kontrak: {selectedCompanyPersonal.company.ptName}
                  </h3>
                  <p className={`text-[10px] ${t.textSec}`}>
                    {selectedCompanyPersonal.company.industry} · {selectedCompanyPersonal.company.city} · Tim{' '}
                    {selectedCompanyPersonal.company.assignedStaff} · {selectedCompanyPersonal.rangeLabel}
                  </p>
                </div>
                <span className={`text-xs font-mono tabular-nums font-extrabold ${t.primary}`}>
                  {formatIdr(selectedCompanyPersonal.totalNetSpendIdr)}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className={`p-2.5 rounded-xl border ${t.border} ${t.surfaceVar}`}>
                  <p className={`text-[10px] ${t.textSec}`}>Total Kontrak</p>
                  <p className="font-mono font-extrabold tabular-nums">
                    {selectedCompanyPersonal.totalContracts}x ({selectedCompanyPersonal.totalUnits} fase)
                  </p>
                </div>
                <div className={`p-2.5 rounded-xl border ${t.border} ${t.surfaceVar}`}>
                  <p className={`text-[10px] ${t.textSec}`}>Lunas / Termin</p>
                  <p className="font-mono font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {selectedCompanyPersonal.paidOrTerminContracts}
                  </p>
                </div>
                <div className={`p-2.5 rounded-xl border ${t.border} ${t.surfaceVar}`}>
                  <p className={`text-[10px] ${t.textSec}`}>Nilai Kontrak Neto</p>
                  <p className={`font-mono font-extrabold tabular-nums ${t.primary}`}>
                    {formatIdr(selectedCompanyPersonal.totalNetSpendIdr)}
                  </p>
                </div>
                <div className={`p-2.5 rounded-xl border ${t.border} ${t.surfaceVar}`}>
                  <p className={`text-[10px] ${t.textSec}`}>Hemat Diskon</p>
                  <p className="font-mono font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {formatIdr(selectedCompanyPersonal.totalDiscountSavedIdr)}
                  </p>
                </div>
              </div>

              <TremorAreaChart
                t={t}
                data={selectedCompanyPersonal.trendSeries.map((pt) => ({
                  label: pt.label,
                  value: pt.revenue,
                }))}
                selectedIndex={selectedPointIdx}
                onSelectPoint={(idx) => setSelectedPointIdx((p) => (p === idx ? null : idx))}
                valueFormatter={formatIdr}
                primaryColor={primaryChartColor}
              />

              {selectedCompanyPersonal.contracts.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-[#DDD4C4] dark:border-[#3A332A]">
                  {selectedCompanyPersonal.contracts.map((ord) => (
                    <div
                      key={ord.orderNumber}
                      className={`p-2.5 rounded-xl border ${t.border} ${t.surfaceVar} flex items-center justify-between gap-2 text-[11px]`}
                    >
                      <div className="min-w-0">
                        <span className={`font-mono font-bold ${t.primary}`}>{ord.orderNumber}</span>
                        <p className="truncate font-semibold">
                          {ord.qty}x {ord.productName}
                        </p>
                        <p className={`text-[10px] ${t.textSec}`}>
                          {ord.orderDate} · {ord.paymentStatus === 'Termin B2B' ? 'Termin' : ord.paymentStatus} · Tim {ord.createdBy}
                        </p>
                      </div>
                      <span className="font-mono font-bold tabular-nums shrink-0 text-emerald-700 dark:text-emerald-400">
                        {formatIdr(ord.netAmountIdr)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <>
              <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold">
                      {metricMode === 'revenue'
                        ? 'Perkembangan Nilai Kontrak (Area Chart)'
                        : metricMode === 'contracts'
                        ? 'Perkembangan Jumlah Kontrak (Area Chart)'
                        : 'Perkembangan Fase Paket Terjual (Area Chart)'}
                    </h3>
                    <p className={`text-[10px] ${t.textSec}`}>
                      Ketuk titik grafik atau pilih metrik untuk mengeksplorasi performa kontrak
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    {(
                      [
                        { id: 'revenue', label: 'Nilai Neto' },
                        { id: 'contracts', label: 'Kontrak' },
                        { id: 'units', label: 'Fase' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setMetricMode(m.id);
                          setSelectedPointIdx(null);
                        }}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold border whitespace-nowrap transition-colors ${
                          metricMode === m.id
                            ? 'bg-[#9A6B3F] text-[#FAF8F4] border-[#9A6B3F]'
                            : `${t.border} ${t.surfaceVar} ${t.textSec}`
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
                <TremorAreaChart
                  t={t}
                  data={analytics.salesSeries.map((s) => ({
                    label: s.label,
                    value:
                      metricMode === 'revenue'
                        ? s.revenue
                        : metricMode === 'contracts'
                        ? s.contractsCount
                        : s.unitsSold,
                  }))}
                  selectedIndex={selectedPointIdx}
                  onSelectPoint={(idx) => setSelectedPointIdx((p) => (p === idx ? null : idx))}
                  valueFormatter={
                    metricMode === 'revenue'
                      ? formatIdr
                      : (v) => `${v} ${metricMode === 'contracts' ? 'kontrak' : 'fase'}`
                  }
                  primaryColor={primaryChartColor}
                />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
                  <h3 className="text-xs font-bold">Perbandingan Antarperiode</h3>
                  <TremorLineChart
                    t={t}
                    data={analytics.salesSeries.map((s) => ({
                      label: s.label,
                      value: s.revenue,
                      secondaryValue: s.prevRevenue,
                    }))}
                    selectedIndex={selectedPointIdx}
                    onSelectPoint={(idx) => setSelectedPointIdx((p) => (p === idx ? null : idx))}
                    primaryLabel="Periode Ini"
                    secondaryLabel="Periode Lalu"
                    primaryColor={primaryChartColor}
                    secondaryColor="#6E685F"
                    secondaryDashed
                    valueFormatter={formatIdr}
                  />
                </div>
                <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
                  <h3 className="text-xs font-bold">Volume Kontrak &amp; Fase Paket</h3>
                  <TremorBarChart
                    t={t}
                    data={analytics.salesSeries.map((s) => ({
                      label: s.label,
                      value: s.contractsCount,
                      secondaryValue: s.unitsSold,
                    }))}
                    selectedIndex={selectedPointIdx}
                    onSelectBar={(idx) => setSelectedPointIdx((p) => (p === idx ? null : idx))}
                    primaryLabel="Jumlah Kontrak"
                    secondaryLabel="Fase Paket"
                    primaryColor={primaryChartColor}
                    secondaryColor={secondaryChartColor}
                  />
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* CATEGORY 2: PERUSAHAAN PT */}
      {category === 'companies' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
            <h3 className="text-xs font-bold">Pertumbuhan Perusahaan &amp; Klien Resmi</h3>
            <TremorLineChart
              t={t}
              data={analytics.companySeries.map((c) => ({
                label: c.label,
                value: c.cumulativeCompanies,
                secondaryValue: c.newCompanies,
              }))}
              selectedIndex={selectedPointIdx}
              onSelectPoint={(idx) => setSelectedPointIdx((p) => (p === idx ? null : idx))}
              primaryLabel="Kumulatif PT"
              secondaryLabel="PT Baru"
              primaryColor={primaryChartColor}
              secondaryColor="#15803D"
            />
          </div>

          <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
            <h3 className="text-xs font-bold">Distribusi Tahap Pipeline Prospek</h3>
            <TremorDonutChart
              t={t}
              slices={analytics.prospectStageSlices.map((s) => ({
                key: s.key,
                label: s.label,
                value: s.value,
                color: s.color,
              }))}
              centerLabel="Perusahaan"
              centerValue={String(analytics.totalCompaniesAll)}
              selectedKey={selectedSliceKey}
              onSelectSlice={(k) => setSelectedSliceKey((p) => (p === k ? null : k))}
            />
          </div>

          <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5 lg:col-span-2`}>
            <h3 className="text-xs font-bold">Sebaran Sektor Industri Klien &amp; Prospek</h3>
            <BreakdownProgressBars
              t={t}
              items={analytics.industryDistributionSlices.map((s) => ({
                key: s.key,
                label: s.label,
                sublabel: `${s.value} perusahaan`,
                value: s.secondaryValue || s.value,
                formattedValue: formatIdr(s.secondaryValue || 0),
                color: s.color,
              }))}
            />
          </div>
        </div>
      )}

      {/* CATEGORY 3: PRODUK FURNITUR */}
      {category === 'packages' && (
        <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-3`}>
          <h3 className="text-xs font-bold">Performa Produk Furnitur Ruangrupa Living</h3>
          <BreakdownProgressBars
            t={t}
            items={analytics.topProducts.map((p, idx) => ({
              key: String(p.productId),
              label: p.name,
              sublabel: `${p.unitsSold} unit · sisa stok ${p.currentStock}`,
              value: p.revenue,
              formattedValue: formatIdr(p.revenue),
              color: idx === 0 ? '#9A6B3F' : idx === 1 ? '#C59B6D' : '#6E685F',
            }))}
            emptyMessage="Belum ada penjualan furnitur dalam periode ini."
          />
        </div>
      )}

      {/* CATEGORY 4: STATUS KONTRAK */}
      {category === 'contracts' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
            <h3 className="text-xs font-bold">Komposisi Status Pembayaran Kontrak</h3>
            <TremorDonutChart
              t={t}
              slices={analytics.contractStatusSlices.map((s) => ({
                key: s.key,
                label: s.label,
                value: s.value,
                color: s.color,
              }))}
              centerLabel="Kontrak"
              centerValue={String(analytics.totalContractsInPeriod)}
              selectedKey={selectedSliceKey}
              onSelectSlice={(k) => setSelectedSliceKey((p) => (p === k ? null : k))}
            />
          </div>
          <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
            <h3 className="text-xs font-bold">Nilai Kontrak per Status</h3>
            <BreakdownProgressBars
              t={t}
              items={analytics.contractStatusSlices.map((s) => ({
                key: s.key,
                label: s.label,
                sublabel: `${s.value} kontrak`,
                value: s.secondaryValue || s.value,
                formattedValue: formatIdr(s.secondaryValue || 0),
                color: s.color,
              }))}
            />
          </div>
        </div>
      )}

      {/* CATEGORY 5: AKTIVITAS & JADWAL */}
      {category === 'activity' && (
        <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-3`}>
          <h3 className="text-xs font-bold">Ringkasan Jadwal Kerja &amp; Follow-Up Tim</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
            <div className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar}`}>
              <p className={`text-[10px] ${t.textSec}`}>Total Log Aktivitas</p>
              <p className="text-base font-extrabold font-mono mt-0.5">
                {analytics.activityMetrics.totalActivities}
              </p>
            </div>
            <div className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar}`}>
              <p className={`text-[10px] ${t.textSec}`}>Follow-Up Selesai</p>
              <p className="text-base font-extrabold font-mono text-emerald-700 dark:text-emerald-400 mt-0.5">
                {analytics.activityMetrics.completedFollowUps}
              </p>
            </div>
            <div className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar}`}>
              <p className={`text-[10px] ${t.textSec}`}>Follow-Up Terbuka</p>
              <p className={`text-base font-extrabold font-mono mt-0.5 ${t.primary}`}>
                {analytics.activityMetrics.pendingFollowUps}
              </p>
            </div>
            <div className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar}`}>
              <p className={`text-[10px] ${t.textSec}`}>Total Jadwal Tim</p>
              <p className="text-base font-extrabold font-mono mt-0.5">
                {analytics.activityMetrics.totalSchedules}
              </p>
            </div>
            <div className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar}`}>
              <p className={`text-[10px] ${t.textSec}`}>Jadwal Selesai</p>
              <p className="text-base font-extrabold font-mono text-emerald-700 dark:text-emerald-400 mt-0.5">
                {analytics.activityMetrics.completedSchedules}
              </p>
            </div>
            <div className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar}`}>
              <p className={`text-[10px] ${t.textSec}`}>Jadwal Melewati Batas</p>
              <p className="text-base font-extrabold font-mono text-red-700 dark:text-red-400 mt-0.5">
                {analytics.activityMetrics.overdueSchedules}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* CATEGORY 6: PERFORMA TIM (ADMIN ONLY) */}
      {category === 'team' && (
        <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-3`}>
          {!isAdmin ? (
            <ChartEmptyState
              t={t}
              message="Performa lengkap lintas tim internal hanya dapat diakses oleh Administrator."
            />
          ) : (
            <>
              <h3 className="text-xs font-bold">Rekap Produktivitas Jadwal Tim Konsultan (A, S, C, G, F)</h3>
              <div className="space-y-2">
                {analytics.teamPerformance.map((member) => (
                  <div
                    key={member.staffId}
                    className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar} flex flex-wrap items-center justify-between gap-2 text-xs`}
                  >
                    <div>
                      <p className="font-bold">
                        {member.fullName} <span className={`font-mono ${t.primary}`}>({member.staffId})</span>
                      </p>
                      <p className={`text-[10px] ${t.textSec}`}>
                        {member.activitiesLogged} aktivitas tercatat
                      </p>
                    </div>
                    <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums">
                      <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                        {member.completedSchedules}/{member.totalSchedules} selesai
                      </span>
                      {member.overdueSchedules > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-red-500/15 text-red-700 dark:text-red-400 font-bold text-[10px]">
                          {member.overdueSchedules} telat
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
});

export default InternalAnalyticsDashboard;
