import React, { useMemo, useState } from 'react';
import { Filter, MapPin, Package, TrendingUp } from 'lucide-react';
import { MagnumCrmDatabase, ThemeTokens } from '../types/crm';
import { formatIdr } from '../data/seedData';
import { computeLocationTrends, KpiPeriodPreset } from '../utils/crmKpiEngine';
import { GlinCard } from './GlinUiPrimitives';
import { BreakdownProgressBars, KpiMetricDeltaPill, TremorBarChart } from './TremorCharts';

interface CrmLocationTrendsModuleProps {
  t: ThemeTokens;
  db: MagnumCrmDatabase;
}

const PAGE_SIZE = 10;

export default function CrmLocationTrendsModule({ t, db }: CrmLocationTrendsModuleProps) {
  const [period, setPeriod] = useState<KpiPeriodPreset>('all');
  const [customStart, setCustomStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 89);
    return d.toISOString().slice(0, 10);
  });
  const [customEnd, setCustomEnd] = useState(() => new Date().toISOString().slice(0, 10));
  const [province, setProvince] = useState<string>('ALL');
  const [city, setCity] = useState<string>('ALL');
  const [category, setCategory] = useState<string>('ALL');
  const [productId, setProductId] = useState<string>('ALL');
  const [selectedChartIdx, setSelectedChartIdx] = useState<number | null>(null);
  const [page, setPage] = useState<number>(1);

  const trends = useMemo(
    () =>
      computeLocationTrends(db, {
        period,
        customStart,
        customEnd,
        province,
        city,
        category,
        productId,
      }),
    [db, period, customStart, customEnd, province, city, category, productId]
  );

  const aggregateStats = useMemo(() => {
    const totalBuyers = trends.rows.reduce((s, r) => s + r.uniqueBuyers, 0);
    const totalOrders = trends.totalOrdersInScope;
    const totalRevenue = trends.totalRevenueInScope;
    const avgFreq = totalBuyers > 0 ? totalOrders / totalBuyers : null;
    const aov = totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : null;

    const repeatRows = trends.rows.filter((r) => r.repeatPurchaseRatePct !== null);
    const avgRepeat =
      repeatRows.length > 0
        ? repeatRows.reduce((s, r) => s + (r.repeatPurchaseRatePct || 0), 0) / repeatRows.length
        : null;

    const retentionRows = trends.rows.filter((r) => r.retentionRatePct !== null);
    const avgRetention =
      retentionRows.length > 0
        ? retentionRows.reduce((s, r) => s + (r.retentionRatePct || 0), 0) / retentionRows.length
        : null;

    return { totalBuyers, avgFreq, aov, avgRepeat, avgRetention };
  }, [trends]);

  const topRegionsChartData = useMemo(
    () =>
      trends.rows.slice(0, 8).map((r) => ({
        label: r.city,
        value: r.totalRevenueIdr,
        secondaryValue: r.prevRevenueIdr,
      })),
    [trends.rows]
  );

  const topRegionBars = useMemo(
    () =>
      trends.rows.slice(0, 6).map((r, idx) => ({
        key: r.locationKey,
        label: `${r.city} (${r.province})`,
        sublabel: `${r.customersCount} entitas · ${r.successfulOrdersCount} transaksi`,
        value: r.totalRevenueIdr > 0 ? r.totalRevenueIdr : r.customersCount,
        formattedValue:
          r.totalRevenueIdr > 0 ? formatIdr(r.totalRevenueIdr) : `${r.customersCount} entitas`,
        color: idx === 0 ? '#9A6B3F' : idx === 1 ? '#C59B6D' : '#6E685F',
      })),
    [trends.rows]
  );

  const totalPages = Math.max(1, Math.ceil(trends.rows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedRows = useMemo(
    () => trends.rows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [trends.rows, safePage]
  );

  const activeProducts = useMemo(() => {
    if (category === 'ALL') return db.products;
    return db.products.filter((p) => p.category === category);
  }, [db.products, category]);

  return (
    <div className="space-y-4">
      {/* Filter Toolbar */}
      <GlinCard variant="matte" t={t} className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Filter className={`w-4 h-4 ${t.primary}`} />
            <div>
              <h2 className="text-sm font-extrabold">Filter Tren Pembelian per Lokasi</h2>
              <p className={`text-[11px] ${t.textSec}`}>
                Periode aktif: <span className="font-semibold">{trends.periodLabel}</span>
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { key: 'all', label: 'Semua Periode' },
                { key: '30d', label: '30 Hari' },
                { key: '90d', label: '90 Hari' },
                { key: '1y', label: '1 Tahun' },
                { key: 'custom', label: 'Kustom' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => {
                  setPeriod(opt.key);
                  setPage(1);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border whitespace-nowrap shrink-0 transition-colors ${
                  period === opt.key
                    ? 'bg-[#9A6B3F] text-[#FAF8F4] border-[#9A6B3F]'
                    : `${t.border} ${t.surfaceVar}`
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
          <select
            value={province}
            onChange={(e) => {
              setProvince(e.target.value);
              setCity('ALL');
              setPage(1);
            }}
            aria-label="Filter Provinsi"
            className={`px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
          >
            <option value="ALL">Semua Provinsi</option>
            {trends.provinces.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            value={city}
            onChange={(e) => {
              setCity(e.target.value);
              setPage(1);
            }}
            aria-label="Filter Kota atau Kabupaten"
            className={`px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
          >
            <option value="ALL">Semua Kota / Kabupaten</option>
            {trends.cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setProductId('ALL');
              setPage(1);
            }}
            aria-label="Filter Kategori Produk"
            className={`px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
          >
            <option value="ALL">Semua Kategori Produk</option>
            {trends.categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={productId}
            onChange={(e) => {
              setProductId(e.target.value);
              setPage(1);
            }}
            aria-label="Filter Produk"
            className={`px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
          >
            <option value="ALL">Semua Produk &amp; Paket</option>
            {activeProducts.map((prod) => (
              <option key={prod.id} value={String(prod.id)}>
                {prod.name}
              </option>
            ))}
          </select>
        </div>

        {period === 'custom' && (
          <div className="flex flex-wrap items-center gap-2 text-xs pt-1">
            <span className={`text-[11px] font-semibold ${t.textSec}`}>Rentang Tanggal:</span>
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
            />
            <span className={t.textSec}>s/d</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
            />
          </div>
        )}
      </GlinCard>

      {/* Location KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <GlinCard variant="matte" t={t} className="p-3.5">
          <p className={`text-[10.5px] font-semibold ${t.textSec}`}>Customers by Location</p>
          <p className="text-lg font-extrabold font-mono tabular-nums mt-1">
            {trends.totalCustomersInScope}
          </p>
          <p className={`text-[10px] mt-0.5 ${t.textSec}`}>
            {trends.rows.length} wilayah terdata
          </p>
        </GlinCard>

        <GlinCard variant="matte" t={t} className="p-3.5">
          <p className={`text-[10.5px] font-semibold ${t.textSec}`}>Purchase Frequency</p>
          <p className="text-lg font-extrabold font-mono tabular-nums mt-1">
            {aggregateStats.avgFreq === null
              ? 'Belum ada data'
              : `${aggregateStats.avgFreq.toFixed(2)}x`}
          </p>
          <p className={`text-[10px] mt-0.5 ${t.textSec}`}>
            {trends.totalOrdersInScope} transaksi / {aggregateStats.totalBuyers} pembeli
          </p>
        </GlinCard>

        <GlinCard variant="matte" t={t} className="p-3.5">
          <p className={`text-[10.5px] font-semibold ${t.textSec}`}>Repeat Purchase Rate</p>
          <p className="text-lg font-extrabold font-mono tabular-nums mt-1">
            {aggregateStats.avgRepeat === null
              ? 'Belum ada data'
              : `${aggregateStats.avgRepeat.toFixed(1)}%`}
          </p>
          <p className={`text-[10px] mt-0.5 ${t.textSec}`}>Rata-rata antarwilayah</p>
        </GlinCard>

        <GlinCard variant="matte" t={t} className="p-3.5">
          <p className={`text-[10.5px] font-semibold ${t.textSec}`}>Customer Retention</p>
          <p className="text-lg font-extrabold font-mono tabular-nums mt-1">
            {aggregateStats.avgRetention === null
              ? 'Belum ada data'
              : `${aggregateStats.avgRetention.toFixed(1)}%`}
          </p>
          <p className={`text-[10px] mt-0.5 ${t.textSec}`}>Basis kohort wilayah aktif</p>
        </GlinCard>

        <GlinCard variant="matte" t={t} className="p-3.5 col-span-2 lg:col-span-1">
          <p className={`text-[10.5px] font-semibold ${t.textSec}`}>Average Order Value</p>
          <p className={`text-base font-extrabold font-mono tabular-nums mt-1 ${t.primary}`}>
            {aggregateStats.aov === null ? 'Belum ada data' : formatIdr(aggregateStats.aov)}
          </p>
          <p className={`text-[10px] mt-0.5 ${t.textSec}`}>Total nilai net dibagi order</p>
        </GlinCard>
      </div>

      {/* Regional Comparison Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <GlinCard variant="matte" t={t} className="lg:col-span-7 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-extrabold flex items-center gap-1.5">
                <TrendingUp className={`w-4 h-4 ${t.primary}`} />
                Perbandingan Nilai Transaksi Antarwilayah (Periode Ini vs Lalu)
              </h3>
              <p className={`text-[10.5px] ${t.textSec}`}>
                Klik batang wilayah untuk menyorot detail performa periode.
              </p>
            </div>
          </div>
          <TremorBarChart
            t={t}
            data={topRegionsChartData}
            selectedIndex={selectedChartIdx}
            onSelectBar={(idx) => setSelectedChartIdx((prev) => (prev === idx ? null : idx))}
            primaryLabel="Periode Berjalan"
            secondaryLabel="Periode Sebelumnya"
          />
          {selectedChartIdx !== null && trends.rows[selectedChartIdx] && (
            <div className={`p-2.5 rounded-xl border ${t.border} ${t.surfaceVar} text-[11px] flex flex-wrap items-center justify-between gap-2`}>
              <span className="font-bold">
                {trends.rows[selectedChartIdx].city}, {trends.rows[selectedChartIdx].province}
              </span>
              <span className="font-mono tabular-nums">
                Sekarang: {formatIdr(trends.rows[selectedChartIdx].totalRevenueIdr)} · Lalu:{' '}
                {formatIdr(trends.rows[selectedChartIdx].prevRevenueIdr)}
              </span>
            </div>
          )}
        </GlinCard>

        <GlinCard variant="matte" t={t} className="lg:col-span-5 p-4 space-y-3">
          <h3 className="text-xs font-extrabold flex items-center gap-1.5">
            <MapPin className={`w-4 h-4 ${t.primary}`} />
            Kontribusi Wilayah Teratas
          </h3>
          <BreakdownProgressBars
            t={t}
            items={topRegionBars}
            emptyMessage="Belum ada wilayah dengan transaksi tercatat pada filter ini."
          />
        </GlinCard>
      </div>

      {/* Detailed Location Breakdown Table */}
      <GlinCard variant="matte" t={t} className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-extrabold flex items-center gap-1.5">
              <Package className={`w-4 h-4 ${t.primary}`} />
              Matriks Perilaku Pembelian &amp; Produk Terlaris per Lokasi
            </h3>
            <p className={`text-[10.5px] ${t.textSec}`}>
              Seluruh metrik dihitung langsung dari data pelanggan dan transaksi berhasil (non-Dibatalkan).
            </p>
          </div>
          <span className={`text-[11px] font-mono tabular-nums ${t.textSec}`}>
            {trends.rows.length} wilayah
          </span>
        </div>

        {trends.rows.length === 0 ? (
          <div className={`p-6 rounded-xl border border-dashed ${t.border} text-center text-xs ${t.textSec}`}>
            Belum ada data pelanggan atau transaksi pada kombinasi filter lokasi &amp; produk ini.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className={`border-b ${t.border} text-[10.5px] ${t.textSec}`}>
                    <th className="py-2 pr-3 font-bold">Wilayah</th>
                    <th className="py-2 px-2 font-bold text-right">Pelanggan</th>
                    <th className="py-2 px-2 font-bold text-right">Frekuensi</th>
                    <th className="py-2 px-2 font-bold text-right">Repeat Rate</th>
                    <th className="py-2 px-2 font-bold text-right">Retensi</th>
                    <th className="py-2 px-2 font-bold text-right">AOV</th>
                    <th className="py-2 px-2 font-bold">Produk Terlaris</th>
                    <th className="py-2 px-2 font-bold">Kategori Favorit</th>
                    <th className="py-2 pl-2 font-bold text-right">Perubahan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5 dark:divide-white/5">
                  {pagedRows.map((row) => (
                    <tr key={row.locationKey} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02]">
                      <td className="py-2.5 pr-3">
                        <p className="font-bold">{row.city}</p>
                        <p className={`text-[10px] ${t.textSec}`}>{row.province}</p>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                        <span className="font-bold">{row.customersCount}</span>
                        <span className={`block text-[10px] ${t.textSec}`}>
                          {row.uniqueBuyers} pembeli
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                        {row.purchaseFrequency === null
                          ? 'Belum ada data'
                          : `${row.purchaseFrequency.toFixed(2)}x`}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                        {row.repeatPurchaseRatePct === null
                          ? 'Belum ada data'
                          : `${row.repeatPurchaseRatePct.toFixed(1)}%`}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                        {row.retentionRatePct === null
                          ? 'Belum ada data'
                          : `${row.retentionRatePct.toFixed(1)}%`}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums font-semibold">
                        {row.averageOrderValueIdr === null
                          ? 'Belum ada data'
                          : formatIdr(row.averageOrderValueIdr)}
                      </td>
                      <td className="py-2.5 px-2 max-w-[180px]">
                        <p className="truncate font-medium" title={row.topProductName}>
                          {row.topProductName}
                        </p>
                        {row.topProductUnits > 0 && (
                          <span className={`text-[10px] font-mono ${t.textSec}`}>
                            {row.topProductUnits} unit/paket
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-2">{row.favoriteCategory}</td>
                      <td className="py-2.5 pl-2 text-right">
                        {row.revenueDeltaPct === null ? (
                          <span className={`text-[10px] ${t.textSec}`}>Belum ada pembanding</span>
                        ) : (
                          <KpiMetricDeltaPill deltaPct={row.revenueDeltaPct} />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between pt-2 text-[11px]">
                <span className={`font-mono tabular-nums ${t.textSec}`}>
                  Halaman {safePage} dari {totalPages}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className={`px-3 py-1 rounded-lg border ${t.border} ${t.surfaceVar} disabled:opacity-40 font-semibold`}
                  >
                    Sebelumnya
                  </button>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className={`px-3 py-1 rounded-lg border ${t.border} ${t.surfaceVar} disabled:opacity-40 font-semibold`}
                  >
                    Berikutnya
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </GlinCard>
    </div>
  );
}
