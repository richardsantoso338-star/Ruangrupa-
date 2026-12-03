import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Lock,
  Settings2,
  ShieldAlert,
} from 'lucide-react';
import {
  EarlyWarningHandlingStatus,
  EarlyWarningSeverity,
  EarlyWarningThresholdConfig,
  MagnumCrmDatabase,
  ThemeTokens,
} from '../types/crm';
import { DEFAULT_EARLY_WARNING_THRESHOLDS } from '../data/seedData';
import { apiClient } from '../utils/apiClient';
import { EvaluatedWarningItem, evaluateEarlyWarnings } from '../utils/crmKpiEngine';
import { GlinCard } from './GlinUiPrimitives';

interface CrmEarlyWarningModuleProps {
  t: ThemeTokens;
  db: MagnumCrmDatabase;
  isAdmin: boolean;
  onDbUpdated: (nextDb: MagnumCrmDatabase) => void;
  onShowToast: (msg: string) => void;
}

const PAGE_SIZE = 10;

export default function CrmEarlyWarningModule({
  t,
  db,
  isAdmin,
  onDbUpdated,
  onShowToast,
}: CrmEarlyWarningModuleProps) {
  const { warnings, countsBySeverity } = useMemo(() => evaluateEarlyWarnings(db), [db]);
  const thresholds: EarlyWarningThresholdConfig =
    db.earlyWarningThresholds || DEFAULT_EARLY_WARNING_THRESHOLDS;

  const [severityFilter, setSeverityFilter] = useState<'ALL' | EarlyWarningSeverity>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | EarlyWarningHandlingStatus>('ALL');
  const [page, setPage] = useState(1);

  const [showThresholdForm, setShowThresholdForm] = useState(false);
  const [draftTh, setDraftTh] = useState<EarlyWarningThresholdConfig>(thresholds);
  const [savingTh, setSavingTh] = useState(false);

  const [editingAlertKey, setEditingAlertKey] = useState<string | null>(null);
  const [editStatus, setEditStatus] = useState<EarlyWarningHandlingStatus>('Ditindaklanjuti');
  const [editNotes, setEditNotes] = useState('');
  const [savingCase, setSavingCase] = useState(false);

  const filteredWarnings = useMemo(
    () =>
      warnings.filter((w) => {
        if (severityFilter !== 'ALL' && w.severity !== severityFilter) return false;
        if (statusFilter !== 'ALL' && w.handlingStatus !== statusFilter) return false;
        return true;
      }),
    [warnings, severityFilter, statusFilter]
  );

  const totalPages = Math.max(1, Math.ceil(filteredWarnings.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedWarnings = useMemo(
    () => filteredWarnings.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredWarnings, safePage]
  );

  const handleSaveThresholds = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTh(true);
    try {
      const res = await apiClient.updateEarlyWarningThresholds({
        ...draftTh,
        furnitureInactivityDays: Math.max(60, draftTh.furnitureInactivityDays),
      });
      onDbUpdated(res.db);
      setShowThresholdForm(false);
      onShowToast('Ambang batas Early Warning berhasil diperbarui.');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal menyimpan ambang batas.');
    } finally {
      setSavingTh(false);
    }
  };

  const handleSaveCase = async (item: EvaluatedWarningItem) => {
    setSavingCase(true);
    try {
      const res = await apiClient.updateEarlyWarningCase({
        alertKey: item.alertKey,
        companyId: item.companyId,
        companyName: item.companyName,
        issueType: item.issueType,
        decliningIndicator: item.decliningIndicator,
        prevValue: item.prevValue,
        currValue: item.currValue,
        pctChange: item.pctChange,
        severity: item.severity,
        recommendedAction: item.recommendedAction,
        handlingStatus: editStatus,
        handlingNotes: editNotes.trim(),
      });
      onDbUpdated(res.db);
      setEditingAlertKey(null);
      onShowToast(`Status penanganan peringatan ${item.companyName} diperbarui.`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal memperbarui status penanganan.');
    } finally {
      setSavingCase(false);
    }
  };

  const severityBadgeClass = (sev: EarlyWarningSeverity) => {
    if (sev === 'Critical') {
      return 'bg-red-500/15 text-red-700 dark:text-red-400 border-red-600/35';
    }
    if (sev === 'Warning') {
      return 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-600/35';
    }
    return 'bg-[#EFEAE0] dark:bg-white/10 text-[#6E685F] dark:text-[#B8AFA2] border-[#DDD4C4] dark:border-white/15';
  };

  return (
    <div className="space-y-4">
      {/* Severity Overview + Threshold Config Trigger */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <GlinCard variant="matte" t={t} className="p-3.5">
          <p className={`text-[10.5px] font-semibold ${t.textSec}`}>Total Peringatan Aktif</p>
          <p className="text-lg font-extrabold font-mono tabular-nums mt-1">{warnings.length}</p>
          <p className={`text-[10px] mt-0.5 ${t.textSec}`}>
            Siklus furnitur {thresholds.furnitureInactivityDays} hari
          </p>
        </GlinCard>

        <GlinCard variant="matte" t={t} className="p-3.5">
          <p className={`text-[10.5px] font-semibold text-red-700 dark:text-red-400`}>Critical</p>
          <p className="text-lg font-extrabold font-mono tabular-nums mt-1 text-red-700 dark:text-red-400">
            {countsBySeverity.Critical}
          </p>
          <p className={`text-[10px] mt-0.5 ${t.textSec}`}>Risiko churn / keluhan berulang</p>
        </GlinCard>

        <GlinCard variant="matte" t={t} className="p-3.5">
          <p className={`text-[10.5px] font-semibold text-amber-800 dark:text-amber-300`}>Warning</p>
          <p className="text-lg font-extrabold font-mono tabular-nums mt-1 text-amber-800 dark:text-amber-300">
            {countsBySeverity.Warning}
          </p>
          <p className={`text-[10px] mt-0.5 ${t.textSec}`}>Penurunan frekuensi / engagement</p>
        </GlinCard>

        <GlinCard variant="matte" t={t} className="p-3.5 flex flex-col justify-between">
          <div>
            <p className={`text-[10.5px] font-semibold ${t.textSec}`}>Informasi</p>
            <p className="text-lg font-extrabold font-mono tabular-nums mt-1">
              {countsBySeverity.Informasi}
            </p>
          </div>
          {isAdmin ? (
            <button
              type="button"
              onClick={() => {
                setDraftTh(thresholds);
                setShowThresholdForm((v) => !v);
              }}
              className="mt-2 px-2.5 py-1 rounded-lg bg-[#9A6B3F] text-[#FAF8F4] text-[10.5px] font-bold inline-flex items-center justify-center gap-1"
            >
              <Settings2 className="w-3.5 h-3.5" />
              Atur Threshold
            </button>
          ) : (
            <span className={`text-[10px] inline-flex items-center gap-1 mt-2 ${t.textSec}`}>
              <Lock className="w-3 h-3" />
              Threshold diatur Admin
            </span>
          )}
        </GlinCard>
      </div>

      {/* Admin Threshold Config Drawer */}
      {isAdmin && showThresholdForm && (
        <GlinCard variant="matte" t={t} className="p-4 space-y-3">
          <div>
            <h3 className="text-xs font-extrabold">Konfigurasi Ambang Batas Peringatan (Siklus Furnitur)</h3>
            <p className={`text-[10.5px] ${t.textSec}`}>
              Pelanggan furnitur memiliki siklus pembelian ulang lebih panjang dibanding ritel harian (minimal 60 hari).
            </p>
          </div>
          <form onSubmit={handleSaveThresholds} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
            <label className="space-y-1">
              <span className={`text-[10px] font-semibold ${t.textSec}`}>Tidak Aktif Furnitur (hari)</span>
              <input
                type="number"
                min={60}
                value={draftTh.furnitureInactivityDays}
                onChange={(e) =>
                  setDraftTh((s) => ({ ...s, furnitureInactivityDays: Number(e.target.value) || 180 }))
                }
                className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
              />
            </label>
            <label className="space-y-1">
              <span className={`text-[10px] font-semibold ${t.textSec}`}>Pelanggan Loyal Pasif (hari)</span>
              <input
                type="number"
                min={30}
                value={draftTh.loyalInactivityDays}
                onChange={(e) =>
                  setDraftTh((s) => ({ ...s, loyalInactivityDays: Number(e.target.value) || 120 }))
                }
                className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
              />
            </label>
            <label className="space-y-1">
              <span className={`text-[10px] font-semibold ${t.textSec}`}>Turun Frekuensi (%)</span>
              <input
                type="number"
                min={5}
                max={95}
                value={draftTh.frequencyDropPct}
                onChange={(e) =>
                  setDraftTh((s) => ({ ...s, frequencyDropPct: Number(e.target.value) || 25 }))
                }
                className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
              />
            </label>
            <label className="space-y-1">
              <span className={`text-[10px] font-semibold ${t.textSec}`}>Turun Retensi (pp)</span>
              <input
                type="number"
                min={1}
                max={90}
                value={draftTh.retentionDropPct}
                onChange={(e) =>
                  setDraftTh((s) => ({ ...s, retentionDropPct: Number(e.target.value) || 10 }))
                }
                className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
              />
            </label>
            <label className="space-y-1">
              <span className={`text-[10px] font-semibold ${t.textSec}`}>Turun Email Open (%)</span>
              <input
                type="number"
                min={1}
                max={90}
                value={draftTh.emailOpenDropPct}
                onChange={(e) =>
                  setDraftTh((s) => ({ ...s, emailOpenDropPct: Number(e.target.value) || 15 }))
                }
                className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
              />
            </label>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={savingTh}
                className="w-full py-1.5 px-3 rounded-lg bg-[#9A6B3F] text-[#FAF8F4] font-extrabold"
              >
                {savingTh ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </form>
        </GlinCard>
      )}

      {/* Filter & Alert List */}
      <GlinCard variant="matte" t={t} className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-extrabold flex items-center gap-1.5">
              <ShieldAlert className={`w-4 h-4 ${t.primary}`} />
              Daftar Peringatan Dini Hubungan Pelanggan
            </h3>
            <p className={`text-[10.5px] ${t.textSec}`}>
              Deteksi berbasis aturan dari perubahan nilai antar periode transaksi, aktivitas Tim Internal, email open rate, dan keluhan terbuka.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <select
              value={severityFilter}
              onChange={(e) => {
                setSeverityFilter(e.target.value as 'ALL' | EarlyWarningSeverity);
                setPage(1);
              }}
              className={`px-2.5 py-1.5 rounded-xl border ${t.border} ${t.inputBg}`}
            >
              <option value="ALL">Semua Keparahan</option>
              <option value="Critical">Critical</option>
              <option value="Warning">Warning</option>
              <option value="Informasi">Informasi</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'ALL' | EarlyWarningHandlingStatus);
                setPage(1);
              }}
              className={`px-2.5 py-1.5 rounded-xl border ${t.border} ${t.inputBg}`}
            >
              <option value="ALL">Semua Status Penanganan</option>
              <option value="Baru">Baru</option>
              <option value="Ditindaklanjuti">Ditindaklanjuti</option>
              <option value="Selesai">Selesai</option>
              <option value="Diabaikan">Diabaikan</option>
            </select>
          </div>
        </div>

        {filteredWarnings.length === 0 ? (
          <div className={`p-6 rounded-xl border border-dashed ${t.border} text-center space-y-1`}>
            <CheckCircle2 className="w-6 h-6 mx-auto text-emerald-600" />
            <p className="text-xs font-bold">Tidak ada peringatan dini pada filter ini.</p>
            <p className={`text-[11px] ${t.textSec}`}>
              Seluruh indikator hubungan pelanggan berada dalam ambang siklus yang sehat.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {pagedWarnings.map((item) => {
              const isEditing = editingAlertKey === item.alertKey;
              return (
                <div
                  key={item.alertKey}
                  className={`p-3.5 rounded-xl border ${t.border} ${t.surfaceVar} space-y-2 text-xs`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-extrabold ${severityBadgeClass(
                            item.severity
                          )}`}
                        >
                          <AlertTriangle className="w-3 h-3" />
                          {item.severity}
                        </span>
                        <span className="font-extrabold">{item.companyName}</span>
                        {item.companyId > 0 && (
                          <span className={`font-mono text-[10px] ${t.textSec}`}>
                            ID #{item.companyId}
                          </span>
                        )}
                      </div>
                      <p className="font-bold text-xs pt-0.5">{item.issueType}</p>
                    </div>
                    <div className="text-right space-y-0.5">
                      <span className={`block text-[10px] font-mono ${t.textSec}`}>
                        {item.alertDate}
                      </span>
                      <span className={`inline-block text-[10.5px] font-bold ${t.primary}`}>
                        Status: {item.handlingStatus}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                    <div>
                      <span className={`block text-[10px] ${t.textSec}`}>Indikator Menurun</span>
                      <span className="font-semibold">{item.decliningIndicator}</span>
                    </div>
                    <div>
                      <span className={`block text-[10px] ${t.textSec}`}>Periode Sebelumnya</span>
                      <span className="font-mono font-semibold">{item.prevValue}</span>
                    </div>
                    <div>
                      <span className={`block text-[10px] ${t.textSec}`}>Periode Sekarang</span>
                      <span className="font-mono font-bold">{item.currValue}</span>
                    </div>
                    <div>
                      <span className={`block text-[10px] ${t.textSec}`}>Perubahan</span>
                      <span className="font-mono font-bold">
                        {item.pctChange === null
                          ? 'Belum ada pembanding'
                          : `${item.pctChange > 0 ? '+' : ''}${item.pctChange}%`}
                      </span>
                    </div>
                  </div>

                  <div className={`p-2.5 rounded-lg border ${t.border} ${t.surface} space-y-1`}>
                    <p className="text-[11px]">
                      <strong>Rekomendasi Tindak Lanjut:</strong> {item.recommendedAction}
                    </p>
                    {item.handlingNotes && (
                      <p className={`text-[10.5px] ${t.textSec}`}>
                        <strong>Catatan Penanganan ({item.updatedBy || 'Tim'}):</strong>{' '}
                        {item.handlingNotes}
                      </p>
                    )}
                    {item.activityHistory.length > 0 && (
                      <p className={`text-[10px] ${t.textSec}`}>
                        Riwayat Aktivitas Terakhir: {item.activityHistory[0].date} · [
                        {item.activityHistory[0].channel}] {item.activityHistory[0].summary}
                      </p>
                    )}
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        if (isEditing) {
                          setEditingAlertKey(null);
                        } else {
                          setEditingAlertKey(item.alertKey);
                          setEditStatus(item.handlingStatus);
                          setEditNotes(item.handlingNotes);
                        }
                      }}
                      className={`px-3 py-1 rounded-lg border ${t.border} ${t.surface} text-[11px] font-bold hover:border-[#9A6B3F]`}
                    >
                      {isEditing ? 'Batal' : 'Perbarui Status Penanganan'}
                    </button>
                  </div>

                  {isEditing && (
                    <div className={`p-2.5 rounded-lg border ${t.border} ${t.surface} grid grid-cols-1 sm:grid-cols-4 gap-2 items-center`}>
                      <select
                        value={editStatus}
                        onChange={(e) => setEditStatus(e.target.value as EarlyWarningHandlingStatus)}
                        className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
                      >
                        <option value="Baru">Baru</option>
                        <option value="Ditindaklanjuti">Ditindaklanjuti</option>
                        <option value="Selesai">Selesai</option>
                        <option value="Diabaikan">Diabaikan</option>
                      </select>
                      <input
                        value={editNotes}
                        onChange={(e) => setEditNotes(e.target.value)}
                        placeholder="Catatan tindak lanjut tim..."
                        className={`sm:col-span-2 px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
                      />
                      <button
                        type="button"
                        disabled={savingCase}
                        onClick={() => handleSaveCase(item)}
                        className="py-1.5 px-3 rounded-lg bg-[#9A6B3F] text-[#FAF8F4] font-bold"
                      >
                        {savingCase ? 'Menyimpan...' : 'Simpan Status'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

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
    </div>
  );
}
