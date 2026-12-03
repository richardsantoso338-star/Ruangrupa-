import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, Lock, MessageSquarePlus, Send, ShieldCheck, X } from 'lucide-react';
import {
  ANONYMOUS_FEEDBACK_CATEGORIES,
  AnonymousFeedbackCategory,
  ThemeTokens,
} from '../types/crm';
import { apiClient } from '../utils/apiClient';

interface AnonymousFeedbackModalProps {
  t: ThemeTokens;
  isOpen: boolean;
  onClose: () => void;
  onSubmitted?: (receiptId: string) => void;
}

export default function AnonymousFeedbackModal({
  t,
  isOpen,
  onClose,
  onSubmitted,
}: AnonymousFeedbackModalProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<AnonymousFeedbackCategory>('Saran');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<{ id: string; createdAt: string } | null>(
    null
  );

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (title.trim().length < 3) {
      setErrorMsg('Judul masukan minimal 3 karakter.');
      return;
    }
    if (message.trim().length < 5) {
      setErrorMsg('Isi pesan masukan minimal 5 karakter.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiClient.submitAnonymousFeedback({
        title: title.trim(),
        category,
        message: message.trim(),
      });
      setConfirmation({ id: res.id, createdAt: res.createdAt });
      setTitle('');
      setMessage('');
      setCategory('Saran');
      onSubmitted?.(res.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim masukan anonim.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBackOrClose = () => {
    setConfirmation(null);
    setErrorMsg(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[90] bg-black/55 backdrop-blur-sm flex items-center justify-center p-3.5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="anon-feedback-title"
    >
      <div
        className={`w-full max-w-lg rounded-2xl border ${t.border} ${t.surface} ${t.text} shadow-2xl overflow-hidden flex flex-col max-h-[86dvh]`}
      >
        <div className="px-4 py-3 border-b border-[#DDD4C4] dark:border-[#3A332A] bg-[#2B2620] text-[#FAF8F4] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={handleBackOrClose}
              className="p-1.5 rounded-lg hover:bg-white/15 transition-colors shrink-0"
              title="Kembali"
              aria-label="Kembali"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <MessageSquarePlus className="w-4 h-4 text-[#C59B6D] shrink-0" />
            <div className="min-w-0">
              <h3 id="anon-feedback-title" className="text-sm font-extrabold truncate">
                Masukan untuk Perusahaan
              </h3>
              <p className="text-[10px] text-[#E2D7C5] truncate">
                Saluran aspirasi anonim tim internal Ruangrupa Living
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleBackOrClose}
            className="p-1.5 rounded-lg hover:bg-white/15 transition-colors shrink-0"
            title="Kembali / Tutup"
            aria-label="Kembali / Tutup form Masukan untuk Perusahaan"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-3.5">
          <div className="p-3 rounded-xl border border-emerald-600/35 bg-emerald-500/10 flex items-start gap-2.5 text-xs">
            <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-bold text-emerald-800 dark:text-emerald-400">
                100% Anonim &amp; Terpisah dari Akun Anda
              </p>
              <p className={`text-[11px] leading-relaxed ${t.textSec}`}>
                Sistem tidak meminta dan tidak menyimpan nama, username, email, maupun ID karyawan
                pengirim. Admin hanya menerima judul, kategori, isi pesan, dan tanggal kirim.
              </p>
            </div>
          </div>

          {confirmation ? (
            <div className={`p-4 rounded-xl border border-[#9A6B3F]/45 ${t.surfaceVar} space-y-3 text-center`}>
              <CheckCircle2 className="w-9 h-9 text-emerald-600 dark:text-emerald-400 mx-auto" />
              <div className="space-y-1">
                <p className="text-sm font-extrabold">Masukan Anonim Berhasil Dikirim</p>
                <p className={`text-xs ${t.textSec}`}>
                  Terima kasih atas kontribusi Anda untuk kemajuan Ruangrupa Living.
                </p>
                <p className={`text-[11px] font-mono tabular-nums ${t.primary}`}>
                  Kode Arsip: {confirmation.id} · {confirmation.createdAt}
                </p>
              </div>
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmation(null)}
                  className={`px-3.5 py-2 rounded-xl border ${t.border} text-xs font-semibold whitespace-nowrap`}
                >
                  Kirim Masukan Lain
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmation(null);
                    onClose();
                  }}
                  className="px-4 py-2 rounded-xl bg-[#9A6B3F] hover:bg-[#825832] text-[#FAF8F4] text-xs font-extrabold whitespace-nowrap"
                >
                  Selesai
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              {errorMsg && (
                <div className="p-2.5 rounded-xl bg-red-500/15 border border-red-600/35 text-red-700 dark:text-red-400 text-[11px]">
                  {errorMsg}
                </div>
              )}

              <div className="space-y-1">
                <label htmlFor="anon-title" className={`block text-[11px] font-semibold ${t.textSec}`}>
                  Judul Masukan *
                </label>
                <input
                  id="anon-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={140}
                  placeholder="Ringkasan topik masukan Anda..."
                  className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs focus:outline-none focus:border-[#9A6B3F]`}
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="anon-category" className={`block text-[11px] font-semibold ${t.textSec}`}>
                  Kategori Masukan *
                </label>
                <select
                  id="anon-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as AnonymousFeedbackCategory)}
                  className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs focus:outline-none focus:border-[#9A6B3F]`}
                >
                  {ANONYMOUS_FEEDBACK_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="anon-message" className={`block text-[11px] font-semibold ${t.textSec}`}>
                  Isi Pesan *
                </label>
                <textarea
                  id="anon-message"
                  rows={5}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  maxLength={4000}
                  placeholder="Tuliskan kritik, saran, ide inovasi, atau evaluasi lingkungan & fasilitas kerja secara terbuka..."
                  className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs leading-relaxed focus:outline-none focus:border-[#9A6B3F]`}
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className={`text-[10px] flex items-center gap-1 ${t.textSec}`}>
                  <Lock className="w-3 h-3" />
                  Tanpa kolom identitas
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className={`px-3.5 py-2 rounded-xl border ${t.border} text-xs font-semibold whitespace-nowrap`}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-2 rounded-xl bg-[#9A6B3F] hover:bg-[#825832] text-[#FAF8F4] text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {submitting ? 'Mengirim...' : 'Kirim Masukan'}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
