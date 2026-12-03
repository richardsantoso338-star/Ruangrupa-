import React, { useMemo, useState } from 'react';
import {
  Award,
  BadgePercent,
  Calculator,
  CheckCircle2,
  History,
  Lock,
  Search,
  Settings2,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  LoyaltyConfig,
  LoyaltyTier,
  MagnumCrmDatabase,
  ThemeTokens,
} from '../types/crm';
import { DEFAULT_LOYALTY_CONFIG, formatIdr } from '../data/seedData';
import { apiClient } from '../utils/apiClient';
import {
  calculateB2bDiscountPricing,
  computeCustomerLoyaltyProfiles,
  CustomerLoyaltyProfile,
  isCompletedPaidOrder,
} from '../utils/crmKpiEngine';
import { GlinCard } from './GlinUiPrimitives';
import { TremorDonutChart } from './TremorCharts';

interface CrmLoyaltyModuleProps {
  t: ThemeTokens;
  db: MagnumCrmDatabase;
  isAdmin: boolean;
  onDbUpdated: (nextDb: MagnumCrmDatabase) => void;
  onShowToast: (msg: string) => void;
}

const TIER_COLORS: Record<LoyaltyTier, string> = {
  Gold: '#B58432',
  Silver: '#7D8490',
  Copper: '#B86E43',
  Reguler: '#8E887E',
};

const TIER_ORDER: LoyaltyTier[] = ['Gold', 'Silver', 'Copper', 'Reguler'];
const PAGE_SIZE = 10;

export default function CrmLoyaltyModule({
  t,
  db,
  isAdmin,
  onDbUpdated,
  onShowToast,
}: CrmLoyaltyModuleProps) {
  const profiles = useMemo(() => computeCustomerLoyaltyProfiles(db), [db]);
  const config: LoyaltyConfig = db.loyaltyConfig || DEFAULT_LOYALTY_CONFIG;

  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState<'ALL' | LoyaltyTier | 'NON_B2B'>('ALL');
  const [selectedSlice, setSelectedSlice] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const [showConfigPanel, setShowConfigPanel] = useState(false);
  const [draftConfig, setDraftConfig] = useState<LoyaltyConfig>(config);
  const [configSaving, setConfigSaving] = useState(false);

  const [historyProfile, setHistoryProfile] = useState<CustomerLoyaltyProfile | null>(null);

  // Kalkulator Simulasi Checkout / Penawaran B2B
  const [simCompanyId, setSimCompanyId] = useState<number>(() => {
    const firstB2b = profiles.find((p) => p.isCustomer);
    return firstB2b?.companyId || profiles[0]?.companyId || 0;
  });
  const [simPriceText, setSimPriceText] = useState<string>('100000000');
  const [simAlreadyDiscounted, setSimAlreadyDiscounted] = useState<boolean>(false);

  const summary = useMemo(() => {
    const counts: Record<LoyaltyTier, number> = {
      Gold: 0,
      Silver: 0,
      Copper: 0,
      Reguler: 0,
    };
    let officialB2bCount = 0;
    let totalCompletedOrders = 0;
    let totalDiscountSavedIdr = 0;
    let totalNetRevenueIdr = 0;

    for (const p of profiles) {
      if (p.isCustomer) {
        officialB2bCount += 1;
        counts[p.tier] += 1;
        totalCompletedOrders += p.ordersCount;
        totalDiscountSavedIdr += p.totalDiscountIdr;
        totalNetRevenueIdr += p.totalNetSpendIdr;
      }
    }

    return {
      counts,
      officialB2bCount,
      totalCompletedOrders,
      totalDiscountSavedIdr,
      totalNetRevenueIdr,
    };
  }, [profiles]);

  const simProfile = useMemo(
    () => profiles.find((p) => p.companyId === simCompanyId) || profiles[0] || null,
    [profiles, simCompanyId]
  );

  const simPriceIdr = Number(simPriceText.replace(/\D/g, '')) || 0;
  const simResult = useMemo(() => {
    return calculateB2bDiscountPricing({
      grossAmountIdr: simPriceIdr,
      isCustomer: Boolean(simProfile?.isCustomer),
      discountPercent: simProfile?.discountPercent || 0,
      alreadyDiscounted: simAlreadyDiscounted,
    });
  }, [simPriceIdr, simProfile, simAlreadyDiscounted]);

  const filteredProfiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return profiles
      .filter((p) => {
        if (tierFilter === 'NON_B2B' && p.isCustomer) return false;
        if (tierFilter !== 'ALL' && tierFilter !== 'NON_B2B') {
          if (!p.isCustomer || p.tier !== tierFilter) return false;
        }
        if (selectedSlice && (!p.isCustomer || p.tier !== selectedSlice)) return false;
        if (!q) return true;
        return (
          p.ptName.toLowerCase().includes(q) ||
          p.brandName.toLowerCase().includes(q) ||
          p.city.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.isCustomer !== b.isCustomer) return a.isCustomer ? -1 : 1;
        return b.ordersCount - a.ordersCount || b.totalNetSpendIdr - a.totalNetSpendIdr;
      });
  }, [profiles, search, tierFilter, selectedSlice]);

  const totalPages = Math.max(1, Math.ceil(filteredProfiles.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedProfiles = useMemo(
    () => filteredProfiles.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredProfiles, safePage]
  );

  const donutSlices = useMemo(
    () =>
      TIER_ORDER.map((tier) => ({
        key: tier,
        label: tier,
        value: summary.counts[tier],
        color: TIER_COLORS[tier],
      })),
    [summary.counts]
  );

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setConfigSaving(true);
    try {
      const res = await apiClient.updateLoyaltyConfig(draftConfig);
      onDbUpdated(res.db);
      setShowConfigPanel(false);
      onShowToast('Aturan tingkatan loyalitas & persentase diskon B2B diperbarui.');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal menyimpan aturan loyalitas.');
    } finally {
      setConfigSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Tier Overview Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <GlinCard variant="matte" t={t} className="p-3.5">
          <p className={`text-[10.5px] font-semibold ${t.textSec}`}>Gold (&ge; 15 Pembelian)</p>
          <p className="text-lg font-extrabold font-mono tabular-nums mt-1 text-amber-700 dark:text-amber-400">
            {summary.counts.Gold} PT
          </p>
          <p className={`text-[10px] mt-0.5 ${t.textSec}`}>Diskon Otomatis 15%</p>
        </GlinCard>

        <GlinCard variant="matte" t={t} className="p-3.5">
          <p className={`text-[10.5px] font-semibold ${t.textSec}`}>Silver (7–14 Pembelian)</p>
          <p className="text-lg font-extrabold font-mono tabular-nums mt-1">
            {summary.counts.Silver} PT
          </p>
          <p className={`text-[10px] mt-0.5 ${t.textSec}`}>Diskon Otomatis 7%</p>
        </GlinCard>

        <GlinCard variant="matte" t={t} className="p-3.5">
          <p className={`text-[10.5px] font-semibold ${t.textSec}`}>Copper (3–6 Pembelian)</p>
          <p className="text-lg font-extrabold font-mono tabular-nums mt-1">
            {summary.counts.Copper} PT
          </p>
          <p className={`text-[10px] mt-0.5 ${t.textSec}`}>Diskon Otomatis 3%</p>
        </GlinCard>

        <GlinCard variant="matte" t={t} className="p-3.5">
          <p className={`text-[10.5px] font-semibold ${t.textSec}`}>Reguler (&lt; 3 Pembelian)</p>
          <p className="text-lg font-extrabold font-mono tabular-nums mt-1">
            {summary.counts.Reguler} PT
          </p>
          <p className={`text-[10px] mt-0.5 ${t.textSec}`}>Diskon 0%</p>
        </GlinCard>

        <GlinCard variant="matte" t={t} className="p-3.5 col-span-2 lg:col-span-1">
          <p className={`text-[10.5px] font-semibold ${t.textSec}`}>Total Hemat Diskon B2B</p>
          <p className={`text-sm font-extrabold font-mono tabular-nums mt-1 ${t.primary}`}>
            {formatIdr(summary.totalDiscountSavedIdr)}
          </p>
          <p className={`text-[10px] mt-0.5 ${t.textSec}`}>
            Dari {summary.totalCompletedOrders} pembelian selesai
          </p>
        </GlinCard>
      </div>

      {/* Tier Distribution & Tier Rules */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <GlinCard variant="matte" t={t} className="lg:col-span-5 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold flex items-center gap-1.5">
              <Award className={`w-4 h-4 ${t.primary}`} />
              Distribusi Tier Customer B2B
            </h3>
            {selectedSlice && (
              <button
                type="button"
                onClick={() => setSelectedSlice(null)}
                className={`text-[10.5px] font-bold ${t.primary}`}
              >
                Reset Pilihan
              </button>
            )}
          </div>
          <TremorDonutChart
            t={t}
            slices={donutSlices}
            centerLabel="Customer B2B"
            centerValue={String(summary.officialB2bCount)}
            selectedKey={selectedSlice}
            onSelectSlice={(key) => {
              setSelectedSlice((prev) => (prev === key ? null : key));
              setPage(1);
            }}
          />
        </GlinCard>

        <GlinCard variant="matte" t={t} className="lg:col-span-7 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-extrabold flex items-center gap-1.5">
                <ShieldCheck className={`w-4 h-4 ${t.primary}`} />
                Aturan Tingkatan &amp; Diskon Customer Perusahaan (B2B)
              </h3>
              <p className={`text-[10.5px] ${t.textSec}`}>
                Hanya menghitung transaksi dibayar &amp; selesai. Transaksi Dibatalkan atau Menunggu Pembayaran tidak dihitung.
              </p>
            </div>
            {isAdmin ? (
              <button
                type="button"
                onClick={() => {
                  setDraftConfig(config);
                  setShowConfigPanel((v) => !v);
                }}
                className="px-3 py-1.5 rounded-xl bg-[#9A6B3F] text-[#FAF8F4] text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Settings2 className="w-3.5 h-3.5" />
                {showConfigPanel ? 'Tutup Pengaturan' : 'Ubah Aturan Tier'}
              </button>
            ) : (
              <span className={`inline-flex items-center gap-1 text-[10.5px] ${t.textSec}`}>
                <Lock className="w-3.5 h-3.5" />
                Pengaturan khusus Admin
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {config.tierRules.map((rule) => (
              <div key={rule.tier} className={`p-2.5 rounded-xl border ${t.border} ${t.surfaceVar} space-y-1`}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold">{rule.tier}</span>
                  <span className={`text-[11px] font-mono font-bold ${t.primary}`}>
                    {rule.maxPurchases === null
                      ? `>= ${rule.minPurchases} beli`
                      : `${rule.minPurchases}–${rule.maxPurchases} beli`}{' '}
                    · Diskon {rule.discountPercent}%
                  </span>
                </div>
                <p className={`text-[10.5px] ${t.textSec}`}>{rule.benefitSummary}</p>
              </div>
            ))}
          </div>

          <div className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar} text-[11px] space-y-1`}>
            <p className="font-extrabold">Rumus Resmi Diskon B2B (Anti-Diskon Ganda):</p>
            <p className={t.textSec}>
              • <strong>Diskon</strong> = Harga Produk × Persentase Diskon (berdasarkan tingkatan tertinggi)
            </p>
            <p className={t.textSec}>
              • <strong>Total Pembayaran</strong> = Harga Produk − Diskon
            </p>
            <p className={t.textSec}>
              • Diskon hanya berlaku untuk perusahaan B2B resmi dan diterapkan 1x per transaksi.
            </p>
          </div>

          {isAdmin && showConfigPanel && (
            <form onSubmit={handleSaveConfig} className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar} space-y-2.5 text-xs`}>
              <p className="font-bold text-[11px]">Pengaturan Ambang &amp; Diskon Tier (Admin)</p>
              <div className="space-y-2">
                {draftConfig.tierRules.map((rule, idx) => (
                  <div key={rule.tier} className="grid grid-cols-12 gap-1.5 items-center">
                    <span className="col-span-2 font-bold">{rule.tier}</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={rule.minPurchases}
                      onChange={(e) =>
                        setDraftConfig((c) => ({
                          ...c,
                          tierRules: c.tierRules.map((r, i) =>
                            i === idx ? { ...r, minPurchases: Math.max(0, Number(e.target.value) || 0) } : r
                          ),
                        }))
                      }
                      aria-label={`Min pembelian ${rule.tier}`}
                      className={`col-span-2 px-2 py-1 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
                    />
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={rule.discountPercent}
                      onChange={(e) =>
                        setDraftConfig((c) => ({
                          ...c,
                          tierRules: c.tierRules.map((r, i) =>
                            i === idx
                              ? { ...r, discountPercent: Math.max(0, Math.min(50, Number(e.target.value) || 0)) }
                              : r
                          ),
                        }))
                      }
                      aria-label={`Diskon persen ${rule.tier}`}
                      className={`col-span-2 px-2 py-1 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
                    />
                    <input
                      value={rule.benefitSummary}
                      onChange={(e) =>
                        setDraftConfig((c) => ({
                          ...c,
                          tierRules: c.tierRules.map((r, i) =>
                            i === idx ? { ...r, benefitSummary: e.target.value } : r
                          ),
                        }))
                      }
                      aria-label={`Benefit ${rule.tier}`}
                      className={`col-span-6 px-2 py-1 rounded-lg border ${t.border} ${t.inputBg}`}
                    />
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={configSaving}
                className="px-4 py-2 rounded-xl bg-[#9A6B3F] text-[#FAF8F4] font-extrabold disabled:opacity-50"
              >
                {configSaving ? 'Menyimpan...' : 'Simpan Aturan Tier B2B'}
              </button>
            </form>
          )}
        </GlinCard>
      </div>

      {/* Interactive Checkout & Quotation Discount Calculator */}
      <GlinCard variant="matte" t={t} className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-extrabold flex items-center gap-1.5">
              <Calculator className={`w-4 h-4 ${t.primary}`} />
              Simulasi Potongan Diskon Checkout &amp; Penawaran B2B
            </h3>
            <p className={`text-[10.5px] ${t.textSec}`}>
              Pratinjau nominal potongan dan total pembayaran sesuai tingkatan loyalitas tertinggi perusahaan dari database transaksi aktual.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
          <label className="space-y-1">
            <span className={`text-[10.5px] font-bold ${t.textSec}`}>Pilih Perusahaan</span>
            <select
              value={simCompanyId}
              onChange={(e) => setSimCompanyId(Number(e.target.value))}
              className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
            >
              {profiles.map((p) => (
                <option key={p.companyId} value={p.companyId}>
                  {p.ptName} — {p.isCustomer ? `${p.tier} (${p.discountPercent}%)` : `Prospek (${p.prospectStatus})`}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className={`text-[10.5px] font-bold ${t.textSec}`}>Harga Produk (IDR)</span>
            <input
              value={simPriceText}
              onChange={(e) => setSimPriceText(e.target.value.replace(/\D/g, ''))}
              placeholder="Contoh: 100000000"
              className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} font-mono`}
            />
          </label>

          <label className="flex items-center gap-2 pt-5 cursor-pointer">
            <input
              type="checkbox"
              checked={simAlreadyDiscounted}
              onChange={(e) => setSimAlreadyDiscounted(e.target.checked)}
              className="accent-[#9A6B3F]"
            />
            <span className="text-[11px] font-semibold">
              Simulasikan transaksi sudah pernah diberi diskon (uji anti-diskon ganda)
            </span>
          </label>
        </div>

        <div className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar} grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs`}>
          <div>
            <span className={`text-[10px] ${t.textSec}`}>Tingkatan Perusahaan</span>
            <p className="font-extrabold">
              {simProfile?.isCustomer
                ? `${simProfile.tier} (${simProfile.discountPercent}%)`
                : 'Bukan Customer B2B (0%)'}
            </p>
          </div>
          <div>
            <span className={`text-[10px] ${t.textSec}`}>Harga Produk</span>
            <p className="font-mono font-bold">{formatIdr(simResult.grossAmountIdr)}</p>
          </div>
          <div>
            <span className={`text-[10px] ${t.textSec}`}>Diskon ({simResult.discountPercent}%)</span>
            <p className="font-mono font-bold text-amber-700 dark:text-amber-400">
              - {formatIdr(simResult.discountAmountIdr)}
            </p>
          </div>
          <div>
            <span className={`text-[10px] ${t.textSec}`}>Total Pembayaran</span>
            <p className="font-mono font-extrabold text-emerald-700 dark:text-emerald-400">
              {formatIdr(simResult.netAmountIdr)}
            </p>
          </div>
          {simResult.blockedReason && (
            <p className="col-span-2 sm:col-span-4 text-[11px] font-bold text-red-700 dark:text-red-400">
              Proteksi Sistem: {simResult.blockedReason}
            </p>
          )}
        </div>
      </GlinCard>

      {/* Customer B2B Loyalty Table */}
      <GlinCard variant="matte" t={t} className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-extrabold">Daftar Tingkatan Loyalitas Customer B2B &amp; Riwayat Pembelian</h3>
            <p className={`text-[10.5px] ${t.textSec}`}>
              Tingkatan otomatis diperbarui saat transaksi berhasil dibayar &amp; diselesaikan memenuhi ambang.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="relative">
              <Search className={`w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 ${t.textSec}`} />
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari PT atau kota..."
                className={`pl-8 pr-3 py-1.5 rounded-xl border ${t.border} ${t.inputBg} text-xs`}
              />
            </div>
            {(
              [
                { k: 'ALL', l: 'Semua' },
                { k: 'Gold', l: 'Gold (15%)' },
                { k: 'Silver', l: 'Silver (7%)' },
                { k: 'Copper', l: 'Copper (3%)' },
                { k: 'Reguler', l: 'Reguler (0%)' },
                { k: 'NON_B2B', l: 'Prospek Non-B2B' },
              ] as const
            ).map((btn) => (
              <button
                key={btn.k}
                type="button"
                onClick={() => {
                  setTierFilter(btn.k);
                  setPage(1);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border whitespace-nowrap ${
                  tierFilter === btn.k
                    ? 'bg-[#9A6B3F] text-[#FAF8F4] border-[#9A6B3F]'
                    : `${t.border} ${t.surfaceVar}`
                }`}
              >
                {btn.l}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className={`border-b ${t.border} text-[10.5px] ${t.textSec}`}>
                <th className="py-2 pr-3 font-bold">Perusahaan</th>
                <th className="py-2 px-2 font-bold">Tingkatan &amp; Diskon</th>
                <th className="py-2 px-2 font-bold text-right">Pembelian Sah</th>
                <th className="py-2 px-2 font-bold text-right">Total Harga / Diskon / Bayar</th>
                <th className="py-2 px-2 font-bold">Progres Naik Tier</th>
                <th className="py-2 pl-2 font-bold text-right">Riwayat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5 dark:divide-white/5">
              {pagedProfiles.map((p) => (
                <tr key={p.companyId} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02]">
                  <td className="py-2.5 pr-3">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="font-bold">{p.ptName}</p>
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold ${
                          p.isCustomer
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                            : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                        }`}
                      >
                        {p.isCustomer ? 'B2B Resmi' : `Prospek · ${p.prospectStatus}`}
                      </span>
                    </div>
                    <p className={`text-[10px] ${t.textSec}`}>
                      {p.city} · {p.customerSource}
                    </p>
                  </td>
                  <td className="py-2.5 px-2">
                    {p.isCustomer ? (
                      <>
                        <span className="font-extrabold inline-flex items-center gap-1">
                          <BadgePercent className={`w-3.5 h-3.5 ${t.primary}`} />
                          {p.tier} ({p.discountPercent}%)
                        </span>
                        <span className={`block text-[10px] ${t.textSec}`}>
                          Diskon aktif transaksi B2B
                        </span>
                      </>
                    ) : (
                      <span className={`text-[10.5px] ${t.textSec}`}>
                        Belum B2B Resmi (0%)
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                    <span className="font-bold">{p.ordersCount}x selesai</span>
                    {p.excludedOrdersCount > 0 && (
                      <span className={`block text-[9.5px] ${t.textSec}`}>
                        +{p.excludedOrdersCount} batal/belum bayar
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                    <span className="font-bold">{formatIdr(p.totalNetSpendIdr)}</span>
                    <span className={`block text-[9.5px] ${t.textSec}`}>
                      Harga {formatIdr(p.totalGrossSpendIdr)} · Hemat {formatIdr(p.totalDiscountIdr)}
                    </span>
                  </td>
                  <td className="py-2.5 px-2 text-[10.5px]">
                    {!p.isCustomer ? (
                      <span className={t.textSec}>Approve menjadi B2B dulu</span>
                    ) : p.nextTier ? (
                      <span>
                        Butuh <strong>{p.purchasesNeededForNextTier}x</strong> lagi ke{' '}
                        <strong className={t.primary}>{p.nextTier}</strong>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="w-3 h-3" />
                        Tingkat Tertinggi (Gold 15%)
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 pl-2 text-right">
                    <button
                      type="button"
                      onClick={() => setHistoryProfile(p)}
                      className={`px-2.5 py-1 rounded-lg border ${t.border} ${t.surfaceVar} text-[10.5px] font-semibold inline-flex items-center gap-1 whitespace-nowrap`}
                    >
                      <History className="w-3 h-3" />
                      Riwayat ({p.allOrders.length})
                    </button>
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
      </GlinCard>

      {/* Admin / Company Purchase History Modal */}
      {historyProfile && (
        <div className="fixed inset-0 z-[95] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`w-full max-w-lg max-h-[84dvh] rounded-2xl border ${t.border} ${t.surface} flex flex-col overflow-hidden shadow-2xl`}>
            <div className={`px-4 py-3 border-b ${t.border} flex items-center justify-between gap-2`}>
              <div>
                <h3 className="text-sm font-extrabold">{historyProfile.ptName}</h3>
                <p className={`text-[11px] ${t.textSec}`}>
                  {historyProfile.isCustomer
                    ? `Tier ${historyProfile.tier} (${historyProfile.discountPercent}%) · ${historyProfile.ordersCount} pembelian selesai`
                    : `Prospek (${historyProfile.prospectStatus}) · Belum B2B Resmi`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryProfile(null)}
                className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
                aria-label="Tutup Riwayat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2 text-xs">
              {historyProfile.allOrders.length === 0 ? (
                <p className={t.textSec}>Belum ada riwayat pembelian tercatat untuk perusahaan ini.</p>
              ) : (
                historyProfile.allOrders.map((ord) => {
                  const counted = isCompletedPaidOrder(ord);
                  return (
                    <div key={ord.id} className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar} space-y-1`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className={`font-mono font-bold ${t.primary}`}>{ord.orderNumber}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            counted
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                              : 'bg-red-500/15 text-red-700 dark:text-red-400'
                          }`}
                        >
                          {ord.paymentStatus} · {counted ? 'Dihitung ke Tier' : 'Tidak Dihitung'}
                        </span>
                      </div>
                      <p className="font-semibold">
                        {ord.qty}x {ord.productName}
                      </p>
                      <div className={`grid grid-cols-3 gap-1 pt-1 text-[10.5px] font-mono ${t.textSec}`}>
                        <span>Harga: {formatIdr(ord.grossAmountIdr)}</span>
                        <span>Diskon ({ord.discountPercent}%): -{formatIdr(ord.discountFixedIdr)}</span>
                        <span className="font-bold text-right text-emerald-700 dark:text-emerald-400">
                          Bayar: {formatIdr(ord.netAmountIdr)}
                        </span>
                      </div>
                      <p className={`text-[10px] ${t.textSec}`}>
                        Tanggal: {ord.orderDate}
                        {ord.loyaltyTierAtOrder ? ` · Tier saat transaksi: ${ord.loyaltyTierAtOrder}` : ''}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
