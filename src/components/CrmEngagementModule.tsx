import React, { useMemo, useState } from 'react';
import {
  Activity,
  Globe,
  Lock,
  Mail,
  Plus,
  Send,
  Tag,
} from 'lucide-react';
import {
  LoyaltyTier,
  MagnumCrmDatabase,
  ThemeTokens,
  WebsiteEventType,
} from '../types/crm';
import { apiClient } from '../utils/apiClient';
import {
  computeCustomerLoyaltyProfiles,
  KpiPeriodPreset,
  resolvePeriodWindow,
} from '../utils/crmKpiEngine';
import { GlinCard } from './GlinUiPrimitives';

interface CrmEngagementModuleProps {
  t: ThemeTokens;
  db: MagnumCrmDatabase;
  isAdmin: boolean;
  onDbUpdated: (nextDb: MagnumCrmDatabase) => void;
  onShowToast: (msg: string) => void;
}

export default function CrmEngagementModule({
  t,
  db,
  isAdmin,
  onDbUpdated,
  onShowToast,
}: CrmEngagementModuleProps) {
  const [period, setPeriod] = useState<KpiPeriodPreset>('all');
  const [customStart, setCustomStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 89);
    return d.toISOString().slice(0, 10);
  });
  const [customEnd, setCustomEnd] = useState(() => new Date().toISOString().slice(0, 10));
  const [campaignFilter, setCampaignFilter] = useState<string>('ALL');
  const [segmentFilter, setSegmentFilter] = useState<'ALL' | LoyaltyTier | 'PurchaseHistory'>('ALL');

  // Create Email Campaign Form
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [campName, setCampName] = useState('');
  const [campSubject, setCampSubject] = useState('');
  const [campSegment, setCampSegment] = useState<LoyaltyTier | 'ALL' | 'PurchaseHistory'>('Gold');
  const [campCategory, setCampCategory] = useState('');
  const [campSent, setCampSent] = useState(0);
  const [campFailed, setCampFailed] = useState(0);
  const [campTracking, setCampTracking] = useState(true);
  const [campNotes, setCampNotes] = useState('');
  const [campBusy, setCampBusy] = useState(false);

  // Edit Metrics Inline
  const [editingMetricsId, setEditingMetricsId] = useState<number | null>(null);
  const [metricDraft, setMetricDraft] = useState({
    openedCount: 0,
    clickedCount: 0,
    respondedCount: 0,
    unsubscribedCount: 0,
    convertedCount: 0,
  });

  // Create Website Promo Form (Admin)
  const [showPromoForm, setShowPromoForm] = useState(false);
  const [promoCode, setPromoCode] = useState('');
  const [promoTitle, setPromoTitle] = useState('');
  const [promoTier, setPromoTier] = useState<LoyaltyTier | 'ALL'>('ALL');
  const [promoDiscPct, setPromoDiscPct] = useState(10);
  const [promoDesc, setPromoDesc] = useState('');

  // Website Event Logger
  const [showEventForm, setShowEventForm] = useState(false);
  const [evtType, setEvtType] = useState<WebsiteEventType>('promo_click');
  const [evtPromoId, setEvtPromoId] = useState<number | ''>('');
  const [evtProductId, setEvtProductId] = useState<number | ''>('');
  const [evtCompanyId, setEvtCompanyId] = useState<number | ''>('');
  const [evtOrderNum, setEvtOrderNum] = useState('');
  const [evtUtmSource, setEvtUtmSource] = useState('');
  const [evtUtmCampaign, setEvtUtmCampaign] = useState('');

  const profiles = useMemo(() => computeCustomerLoyaltyProfiles(db), [db]);

  const suggestedRecipients = useMemo(() => {
    if (campSegment === 'ALL') return profiles;
    if (campSegment === 'PurchaseHistory') {
      if (!campCategory.trim()) return profiles.filter((p) => p.ordersCount > 0);
      const q = campCategory.trim().toLowerCase();
      return profiles.filter((p) =>
        p.orders.some((o) => o.productName.toLowerCase().includes(q))
      );
    }
    return profiles.filter((p) => p.tier === campSegment);
  }, [profiles, campSegment, campCategory]);

  const { startMs, endMs, periodLabel } = useMemo(
    () => resolvePeriodWindow(period, customStart, customEnd, db.b2bCompanies),
    [period, customStart, customEnd, db.b2bCompanies]
  );

  const filteredCampaigns = useMemo(
    () =>
      (db.emailCampaigns || []).filter((c) => {
        if (c.sentAtMs < startMs || c.sentAtMs > endMs) return false;
        if (campaignFilter !== 'ALL' && String(c.id) !== campaignFilter) return false;
        if (segmentFilter !== 'ALL' && c.targetSegment !== segmentFilter) return false;
        return true;
      }),
    [db.emailCampaigns, startMs, endMs, campaignFilter, segmentFilter]
  );

  const filteredWebEvents = useMemo(
    () =>
      (db.websiteEngagementEvents || []).filter(
        (w) => w.createdAtMs >= startMs && w.createdAtMs <= endMs
      ),
    [db.websiteEngagementEvents, startMs, endMs]
  );

  const promos = useMemo(
    () =>
      (db.websitePromos || []).filter((p) => {
        if (segmentFilter !== 'ALL' && segmentFilter !== 'PurchaseHistory') {
          return p.targetTier === segmentFilter || p.targetTier === 'ALL';
        }
        return true;
      }),
    [db.websitePromos, segmentFilter]
  );

  const kpis = useMemo(() => {
    const sent = filteredCampaigns.reduce((s, c) => s + c.sentCount, 0);
    const failed = filteredCampaigns.reduce((s, c) => s + c.failedCount, 0);
    const trackable = filteredCampaigns.filter((c) => c.trackingSupported);
    const trackSent = trackable.reduce((s, c) => s + c.sentCount, 0);
    const opened = trackable.reduce((s, c) => s + c.openedCount, 0);
    const clicked = trackable.reduce((s, c) => s + c.clickedCount, 0);
    const responded = filteredCampaigns.reduce((s, c) => s + c.respondedCount, 0);
    const converted = filteredCampaigns.reduce((s, c) => s + c.convertedCount, 0);
    const unsub = filteredCampaigns.reduce((s, c) => s + c.unsubscribedCount, 0);

    const promoViews = promos.reduce((s, p) => s + p.viewsCount, 0);
    const promoRedemptions = promos.reduce((s, p) => s + p.redemptionsCount, 0);
    const interactiveEvents = filteredWebEvents.filter((w) =>
      ['promo_click', 'wishlist_add', 'cart_add'].includes(w.eventType)
    ).length;

    const fmtPct = (num: number, den: number) =>
      den > 0 ? `${((num / den) * 100).toFixed(1)}%` : 'Belum ada data';

    return {
      deliveryRate: fmtPct(sent, sent + failed),
      openRate: fmtPct(opened, trackSent),
      ctr: fmtPct(clicked, trackSent),
      responseRate: fmtPct(responded, sent),
      webEngagementRate: fmtPct(interactiveEvents, filteredWebEvents.length),
      conversionRate: fmtPct(converted, sent),
      promoRedemptionRate: fmtPct(promoRedemptions, promoViews),
      unsubscribeRate: fmtPct(unsub, sent),
      sent,
      failed,
      totalWebEvents: filteredWebEvents.length,
    };
  }, [filteredCampaigns, promos, filteredWebEvents]);

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campName.trim() || !campSubject.trim()) {
      onShowToast('Nama kampanye dan subjek email wajib diisi.');
      return;
    }
    const recipients = suggestedRecipients.map((r) => r.companyId);
    const sentFinal = campSent > 0 ? campSent : recipients.length;
    setCampBusy(true);
    try {
      const res = await apiClient.createEmailCampaign({
        name: campName.trim(),
        subject: campSubject.trim(),
        targetSegment: campSegment,
        targetProductCategory: campSegment === 'PurchaseHistory' ? campCategory.trim() : undefined,
        recipientCompanyIds: recipients,
        sentCount: sentFinal,
        failedCount: campFailed,
        openedCount: 0,
        clickedCount: 0,
        respondedCount: 0,
        unsubscribedCount: 0,
        convertedCount: 0,
        trackingSupported: campTracking,
        notes: campNotes.trim(),
      });
      onDbUpdated(res.db);
      setCampName('');
      setCampSubject('');
      setCampNotes('');
      setShowEmailForm(false);
      onShowToast('Kampanye email tercatat & dipetakan ke segmen penerima.');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal membuat kampanye email.');
    } finally {
      setCampBusy(false);
    }
  };

  const handleSaveMetrics = async (campId: number) => {
    try {
      const res = await apiClient.updateEmailCampaignMetrics(campId, metricDraft);
      onDbUpdated(res.db);
      setEditingMetricsId(null);
      onShowToast('Metrik interaksi email diperbarui.');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal memperbarui metrik kampanye.');
    }
  };

  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoCode.trim() || !promoTitle.trim()) {
      onShowToast('Kode promo dan judul promosi wajib diisi.');
      return;
    }
    try {
      const res = await apiClient.createWebsitePromo({
        code: promoCode.trim().toUpperCase(),
        title: promoTitle.trim(),
        description: promoDesc.trim(),
        targetTier: promoTier,
        discountPercent: promoDiscPct,
      });
      onDbUpdated(res.db);
      setPromoCode('');
      setPromoTitle('');
      setPromoDesc('');
      setShowPromoForm(false);
      onShowToast('Promosi website baru berhasil diterbitkan.');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal menerbitkan promosi website.');
    }
  };

  const handleRecordWebEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiClient.recordWebsiteEvent({
        eventType: evtType,
        promoId: evtPromoId === '' ? undefined : Number(evtPromoId),
        productId: evtProductId === '' ? undefined : Number(evtProductId),
        companyId: evtCompanyId === '' ? undefined : Number(evtCompanyId),
        linkedOrderNumber: evtOrderNum.trim() || undefined,
        utm_source: evtUtmSource.trim() || undefined,
        utm_campaign: evtUtmCampaign.trim() || undefined,
      });
      onDbUpdated(res.db);
      setEvtOrderNum('');
      setShowEventForm(false);
      onShowToast('Interaksi website berhasil dicatat.');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal mencatat event website.');
    }
  };

  return (
    <div className="space-y-4">
      {/* Filter Bar */}
      <GlinCard variant="matte" t={t} className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold">Filter Engagement Email &amp; Website</h2>
            <p className={`text-[11px] ${t.textSec}`}>
              Periode aktif: <span className="font-semibold">{periodLabel}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { k: 'all', l: 'Semua' },
                { k: '30d', l: '30 Hari' },
                { k: '90d', l: '90 Hari' },
                { k: '1y', l: '1 Tahun' },
                { k: 'custom', l: 'Kustom' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.k}
                type="button"
                onClick={() => setPeriod(opt.k)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                  period === opt.k
                    ? 'bg-[#9A6B3F] text-[#FAF8F4] border-[#9A6B3F]'
                    : `${t.border} ${t.surfaceVar}`
                }`}
              >
                {opt.l}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          <select
            value={campaignFilter}
            onChange={(e) => setCampaignFilter(e.target.value)}
            aria-label="Filter Kampanye Email"
            className={`px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
          >
            <option value="ALL">Semua Kampanye Email</option>
            {(db.emailCampaigns || []).map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.campaignCode} — {c.name}
              </option>
            ))}
          </select>

          <select
            value={segmentFilter}
            onChange={(e) =>
              setSegmentFilter(e.target.value as 'ALL' | LoyaltyTier | 'PurchaseHistory')
            }
            aria-label="Filter Segmen Pelanggan"
            className={`px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
          >
            <option value="ALL">Semua Segmen Pelanggan</option>
            <option value="Gold">Tier Gold (Diskon 15%)</option>
            <option value="Silver">Tier Silver (Diskon 7%)</option>
            <option value="Copper">Tier Copper (Diskon 3%)</option>
            <option value="Reguler">Tier Reguler (Diskon 0%)</option>
            <option value="PurchaseHistory">Berdasarkan Riwayat Pembelian</option>
          </select>
        </div>

        {period === 'custom' && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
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

      {/* 8 Engagement KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Email Delivery Rate', value: kpis.deliveryRate, note: `${kpis.sent} terkirim · ${kpis.failed} gagal` },
          { label: 'Email Open Rate', value: kpis.openRate, note: 'Hanya kampanye berpelacak' },
          { label: 'Email Click-Through Rate', value: kpis.ctr, note: 'Klik / email terlacak' },
          { label: 'Customer Response Rate', value: kpis.responseRate, note: 'Respons / email terkirim' },
          { label: 'Website Engagement Rate', value: kpis.webEngagementRate, note: `${kpis.totalWebEvents} event tercatat` },
          { label: 'Campaign Conversion Rate', value: kpis.conversionRate, note: 'Konversi transaksi / terkirim' },
          { label: 'Promo Redemption Rate', value: kpis.promoRedemptionRate, note: 'Redeem / tampilan promo' },
          { label: 'Unsubscribe Rate', value: kpis.unsubscribeRate, note: 'Berhenti langganan / terkirim' },
        ].map((item) => (
          <GlinCard key={item.label} variant="matte" t={t} className="p-3.5">
            <p className={`text-[10.5px] font-semibold ${t.textSec}`}>{item.label}</p>
            <p className="text-base font-extrabold font-mono tabular-nums mt-1">{item.value}</p>
            <p className={`text-[10px] mt-0.5 ${t.textSec}`}>{item.note}</p>
          </GlinCard>
        ))}
      </div>

      {/* Email Campaigns Section */}
      <GlinCard variant="matte" t={t} className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-extrabold flex items-center gap-1.5">
              <Mail className={`w-4 h-4 ${t.primary}`} />
              Kampanye Email Ter segmentasi
            </h3>
            <p className={`text-[10.5px] ${t.textSec}`}>
              Kirim penawaran berdasarkan Tier Loyalitas atau Riwayat Pembelian, catat terkirim/gagal, serta metrik buka/klik.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowEmailForm((v) => !v)}
            className="px-3 py-1.5 rounded-xl bg-[#9A6B3F] text-[#FAF8F4] text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            {showEmailForm ? 'Tutup Form' : 'Buat Kampanye Email'}
          </button>
        </div>

        {showEmailForm && (
          <form onSubmit={handleCreateCampaign} className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar} space-y-2.5 text-xs`}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                value={campName}
                onChange={(e) => setCampName(e.target.value)}
                placeholder="Nama Kampanye (cth: Promo Furnitur Kantor Q4)"
                className={`px-3 py-2 rounded-lg border ${t.border} ${t.inputBg}`}
              />
              <input
                value={campSubject}
                onChange={(e) => setCampSubject(e.target.value)}
                placeholder="Subjek Email Penawaran"
                className={`px-3 py-2 rounded-lg border ${t.border} ${t.inputBg}`}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select
                value={campSegment}
                onChange={(e) =>
                  setCampSegment(e.target.value as LoyaltyTier | 'ALL' | 'PurchaseHistory')
                }
                className={`px-3 py-2 rounded-lg border ${t.border} ${t.inputBg}`}
              >
                <option value="Gold">Segmen Tier: Gold (15%)</option>
                <option value="Silver">Segmen Tier: Silver (7%)</option>
                <option value="Copper">Segmen Tier: Copper (3%)</option>
                <option value="Reguler">Segmen Tier: Reguler (0%)</option>
                <option value="PurchaseHistory">Berdasarkan Riwayat Pembelian</option>
                <option value="ALL">Semua Pelanggan</option>
              </select>
              {campSegment === 'PurchaseHistory' && (
                <input
                  value={campCategory}
                  onChange={(e) => setCampCategory(e.target.value)}
                  placeholder="Filter produk riwayat (opsional)"
                  className={`px-3 py-2 rounded-lg border ${t.border} ${t.inputBg}`}
                />
              )}
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  value={campSent}
                  onChange={(e) => setCampSent(Math.max(0, Number(e.target.value) || 0))}
                  placeholder="Terkirim"
                  aria-label="Jumlah Terkirim"
                  className={`w-full px-2.5 py-2 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
                />
                <input
                  type="number"
                  min={0}
                  value={campFailed}
                  onChange={(e) => setCampFailed(Math.max(0, Number(e.target.value) || 0))}
                  placeholder="Gagal"
                  aria-label="Jumlah Gagal"
                  className={`w-full px-2.5 py-2 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={campTracking}
                  onChange={(e) => setCampTracking(e.target.checked)}
                  className="accent-[#9A6B3F]"
                />
                <span>Penyedia email mendukung pelacakan buka &amp; klik (Open / CTR Tracking)</span>
              </label>
              <span className={`text-[11px] font-mono ${t.primary}`}>
                Penerima cocok di CRM: {suggestedRecipients.length} pelanggan
              </span>
            </div>

            <div className="flex items-center gap-2">
              <input
                value={campNotes}
                onChange={(e) => setCampNotes(e.target.value)}
                placeholder="Catatan segmen / penawaran (opsional)"
                className={`flex-1 px-3 py-2 rounded-lg border ${t.border} ${t.inputBg}`}
              />
              <button
                type="submit"
                disabled={campBusy}
                className="px-4 py-2 rounded-lg bg-[#9A6B3F] text-[#FAF8F4] font-extrabold shrink-0"
              >
                {campBusy ? 'Menyimpan...' : 'Simpan Kampanye'}
              </button>
            </div>
          </form>
        )}

        {filteredCampaigns.length === 0 ? (
          <p className={`text-xs ${t.textSec}`}>
            Belum ada kampanye email tercatat pada filter periode dan segmen ini.
          </p>
        ) : (
          <div className="space-y-2.5">
            {filteredCampaigns.map((camp) => (
              <div key={camp.id} className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar} space-y-2 text-xs`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold">
                      <span className={`font-mono ${t.primary}`}>{camp.campaignCode}</span> · {camp.name}
                    </p>
                    <p className={`text-[10.5px] ${t.textSec}`}>
                      Subjek: {camp.subject} · Segmen: {camp.targetSegment} · Dikirim: {camp.sentAt}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (editingMetricsId === camp.id) {
                        setEditingMetricsId(null);
                      } else {
                        setEditingMetricsId(camp.id);
                        setMetricDraft({
                          openedCount: camp.openedCount,
                          clickedCount: camp.clickedCount,
                          respondedCount: camp.respondedCount,
                          unsubscribedCount: camp.unsubscribedCount,
                          convertedCount: camp.convertedCount,
                        });
                      }
                    }}
                    className={`px-2.5 py-1 rounded-lg border ${t.border} ${t.surface} text-[10.5px] font-bold`}
                  >
                    {editingMetricsId === camp.id ? 'Tutup Update' : 'Perbarui Hasil Tracking'}
                  </button>
                </div>

                <div className={`flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-mono ${t.textSec}`}>
                  <span>Terkirim: {camp.sentCount}</span>
                  <span>Gagal: {camp.failedCount}</span>
                  <span>
                    Dibuka: {camp.trackingSupported ? camp.openedCount : 'Tidak didukung provider'}
                  </span>
                  <span>
                    Diklik: {camp.trackingSupported ? camp.clickedCount : 'Tidak didukung provider'}
                  </span>
                  <span>Respons: {camp.respondedCount}</span>
                  <span>Konversi: {camp.convertedCount}</span>
                  <span>Unsub: {camp.unsubscribedCount}</span>
                </div>

                {editingMetricsId === camp.id && (
                  <div className={`p-2.5 rounded-lg border ${t.border} ${t.surface} grid grid-cols-2 sm:grid-cols-6 gap-2 items-end`}>
                    {[
                      { k: 'openedCount', l: 'Dibuka' },
                      { k: 'clickedCount', l: 'Klik Link' },
                      { k: 'respondedCount', l: 'Respons' },
                      { k: 'convertedCount', l: 'Konversi' },
                      { k: 'unsubscribedCount', l: 'Unsub' },
                    ].map((f) => (
                      <label key={f.k} className="space-y-0.5">
                        <span className={`text-[10px] ${t.textSec}`}>{f.l}</span>
                        <input
                          type="number"
                          min={0}
                          value={metricDraft[f.k as keyof typeof metricDraft]}
                          onChange={(e) =>
                            setMetricDraft((m) => ({
                              ...m,
                              [f.k]: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                          className={`w-full px-2 py-1 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
                        />
                      </label>
                    ))}
                    <button
                      type="button"
                      onClick={() => handleSaveMetrics(camp.id)}
                      className="py-1.5 px-3 rounded-lg bg-emerald-600 text-white font-bold"
                    >
                      Simpan
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </GlinCard>

      {/* Website Promos & Engagement Tracking */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <GlinCard variant="matte" t={t} className="lg:col-span-6 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-extrabold flex items-center gap-1.5">
                <Tag className={`w-4 h-4 ${t.primary}`} />
                Promosi Website Aktif
              </h3>
              <p className={`text-[10.5px] ${t.textSec}`}>
                Pantau tampilan, klik promosi, dan tingkat penukaran promo website.
              </p>
            </div>
            {isAdmin ? (
              <button
                type="button"
                onClick={() => setShowPromoForm((v) => !v)}
                className="px-2.5 py-1 rounded-lg bg-[#9A6B3F] text-[#FAF8F4] text-[10.5px] font-bold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Promo Baru
              </button>
            ) : (
              <span className={`text-[10px] inline-flex items-center gap-1 ${t.textSec}`}>
                <Lock className="w-3 h-3" />
                Khusus Admin
              </span>
            )}
          </div>

          {isAdmin && showPromoForm && (
            <form onSubmit={handleCreatePromo} className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar} space-y-2 text-xs`}>
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                  placeholder="Kode Promo (cth: RUANG10)"
                  className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
                />
                <input
                  value={promoTitle}
                  onChange={(e) => setPromoTitle(e.target.value)}
                  placeholder="Judul Banner Promo"
                  className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={promoTier}
                  onChange={(e) => setPromoTier(e.target.value as LoyaltyTier | 'ALL')}
                  className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
                >
                  <option value="ALL">Semua Segmen</option>
                  <option value="Gold">Gold (15%)</option>
                  <option value="Silver">Silver (7%)</option>
                  <option value="Copper">Copper (3%)</option>
                  <option value="Reguler">Reguler (0%)</option>
                </select>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={promoDiscPct}
                  onChange={(e) => setPromoDiscPct(Number(e.target.value) || 0)}
                  placeholder="Diskon (%)"
                  className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
                />
              </div>
              <input
                value={promoDesc}
                onChange={(e) => setPromoDesc(e.target.value)}
                placeholder="Deskripsi penawaran"
                className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
              />
              <button type="submit" className="w-full py-1.5 rounded-lg bg-[#9A6B3F] text-[#FAF8F4] font-bold">
                Publikasikan Promo Website
              </button>
            </form>
          )}

          {promos.length === 0 ? (
            <p className={`text-xs ${t.textSec}`}>Belum ada promosi website yang dibuat.</p>
          ) : (
            <div className="space-y-2">
              {promos.map((p) => (
                <div key={p.id} className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar} text-xs space-y-1`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold">
                      <span className={`font-mono ${t.primary}`}>{p.code}</span> · {p.title}
                    </span>
                    <span className="font-mono font-bold">-{p.discountPercent}%</span>
                  </div>
                  <p className={`text-[10.5px] ${t.textSec}`}>
                    Target: {p.targetTier} · Dilihat: {p.viewsCount} · Diklik: {p.clicksCount} · Redeem: {p.redemptionsCount}
                  </p>
                </div>
              ))}
            </div>
          )}
        </GlinCard>

        <GlinCard variant="matte" t={t} className="lg:col-span-6 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-extrabold flex items-center gap-1.5">
                <Globe className={`w-4 h-4 ${t.primary}`} />
                Log Interaksi Website &amp; Pencocokan Transaksi
              </h3>
              <p className={`text-[10.5px] ${t.textSec}`}>
                Catat tampilan promo, klik promo, lihat produk, wishlist/keranjang, dan hubungkan ke transaksi sah.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowEventForm((v) => !v)}
              className="px-2.5 py-1 rounded-lg bg-[#9A6B3F] text-[#FAF8F4] text-[10.5px] font-bold inline-flex items-center gap-1"
            >
              <Activity className="w-3.5 h-3.5" />
              Catat Event
            </button>
          </div>

          {showEventForm && (
            <form onSubmit={handleRecordWebEvent} className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar} space-y-2 text-xs`}>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={evtType}
                  onChange={(e) => setEvtType(e.target.value as WebsiteEventType)}
                  className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
                >
                  <option value="promo_view">Tampilan Promosi (promo_view)</option>
                  <option value="promo_click">Klik Promosi (promo_click)</option>
                  <option value="product_view">Interaksi Produk (product_view)</option>
                  <option value="wishlist_add">Tambah Wishlist (wishlist_add)</option>
                  <option value="cart_add">Tambah Keranjang (cart_add)</option>
                </select>
                <select
                  value={evtCompanyId}
                  onChange={(e) => setEvtCompanyId(e.target.value ? Number(e.target.value) : '')}
                  className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
                >
                  <option value="">Pengunjung Anonim (Belum Cocok)</option>
                  {profiles.map((p) => (
                    <option key={p.companyId} value={p.companyId}>
                      {p.ptName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={evtPromoId}
                  onChange={(e) => setEvtPromoId(e.target.value ? Number(e.target.value) : '')}
                  className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
                >
                  <option value="">Promo Terkait (Opsional)</option>
                  {(db.websitePromos || []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} — {p.title}
                    </option>
                  ))}
                </select>
                <select
                  value={evtProductId}
                  onChange={(e) => setEvtProductId(e.target.value ? Number(e.target.value) : '')}
                  className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
                >
                  <option value="">Produk Terkait (Opsional)</option>
                  {db.products.map((prod) => (
                    <option key={prod.id} value={prod.id}>
                      {prod.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  value={evtOrderNum}
                  onChange={(e) => setEvtOrderNum(e.target.value)}
                  placeholder="No. Order Sah"
                  className={`px-2 py-1.5 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
                />
                <input
                  value={evtUtmSource}
                  onChange={(e) => setEvtUtmSource(e.target.value)}
                  placeholder="utm_source"
                  className={`px-2 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
                />
                <input
                  value={evtUtmCampaign}
                  onChange={(e) => setEvtUtmCampaign(e.target.value)}
                  placeholder="utm_campaign"
                  className={`px-2 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
                />
              </div>
              <button type="submit" className="w-full py-1.5 rounded-lg bg-[#9A6B3F] text-[#FAF8F4] font-bold">
                Simpan Event Interaksi Website
              </button>
            </form>
          )}

          {filteredWebEvents.length === 0 ? (
            <p className={`text-xs ${t.textSec}`}>
              Belum ada aktivitas interaksi website tercatat pada periode ini.
            </p>
          ) : (
            <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
              {filteredWebEvents.slice(0, 20).map((ev) => (
                <div key={ev.id} className={`p-2.5 rounded-xl border ${t.border} ${t.surfaceVar} text-xs flex items-center justify-between gap-2`}>
                  <div className="min-w-0">
                    <p className="font-bold truncate">
                      <span className={`font-mono ${t.primary}`}>{ev.eventType}</span>
                      {ev.promoCode ? ` · Promo ${ev.promoCode}` : ''}
                      {ev.productName ? ` · ${ev.productName}` : ''}
                    </p>
                    <p className={`text-[10px] ${t.textSec}`}>
                      {ev.ptName || 'Sesi tanpa pencocokan identitas'}
                      {ev.linkedOrderNumber ? ` · Order ${ev.linkedOrderNumber}` : ''}
                      {ev.utm_source ? ` · UTM ${ev.utm_source}` : ''}
                    </p>
                  </div>
                  <span className={`text-[10px] font-mono shrink-0 ${t.textSec}`}>{ev.createdAt}</span>
                </div>
              ))}
            </div>
          )}
        </GlinCard>
      </div>
    </div>
  );
}
