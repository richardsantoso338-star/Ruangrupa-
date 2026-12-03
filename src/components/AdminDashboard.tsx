import React, { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Calendar,
  CheckCheck,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  KeyRound,
  MessageSquareText,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  X,
} from 'lucide-react';
import {
  ANONYMOUS_FEEDBACK_CATEGORIES,
  ANONYMOUS_FEEDBACK_STATUSES,
  AdminEmployeePerformanceResponse,
  AdminPurchaseInsightsResponse,
  AdminSalesAnalyticsResponse,
  AnonymousFeedbackItem,
  AnonymousFeedbackStatus,
  InternalEmployeeAccount,
  SalesPeriodFilter,
  ThemeTokens,
  WorkOverdueNotification,
} from '../types/crm';
import { formatIdr } from '../data/seedData';
import { toInputDateValue } from '../utils/analyticsEngine';
import { apiClient } from '../utils/apiClient';
import {
  BreakdownProgressBars,
  ChartEmptyState,
  KpiMetricDeltaPill,
  TremorBarChart,
  TremorDonutChart,
  TremorLineChart,
} from './TremorCharts';
import { CrmWorkNotifIcon } from './InternalIcons';
import { GlassIndicatorContainer } from './LiquidGlass';
import {
  GlinAlert,
  GlinAvatar,
  GlinButton,
} from './GlinUiPrimitives';
import { AnimatedNumber } from './AnimatedNumber';

export type AdminSectionKey = 'sales' | 'employees' | 'performance' | 'feedback' | 'work_notifs';

interface AdminDashboardProps {
  t: ThemeTokens;
  adminIdentifier: string;
  onShowToast: (msg: string) => void;
  activeSection?: AdminSectionKey;
  onChangeSection?: (section: AdminSectionKey) => void;
  hideInternalTabs?: boolean;
}

function getFeedbackStatusStyle(status: AnonymousFeedbackStatus): string {
  switch (status) {
    case 'Baru':
      return 'bg-[#9A6B3F]/15 text-[#7A512B] dark:text-[#D6AE80] border-[#9A6B3F]/40';
    case 'Diproses':
      return 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-600/40';
    case 'Selesai':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-600/40';
  }
}

export default function AdminDashboard({
  t,
  adminIdentifier,
  onShowToast,
  activeSection: controlledSection,
  onChangeSection,
  hideInternalTabs = false,
}: AdminDashboardProps) {
  const [internalSection, setInternalSection] = useState<AdminSectionKey>('sales');
  const activeSection = controlledSection ?? internalSection;
  const setActiveSection = useCallback(
    (next: AdminSectionKey) => {
      setInternalSection(next);
      onChangeSection?.(next);
    },
    [onChangeSection]
  );

  // -------------------------------------------------------------------------
  // 1. DATA PENJUALAN B2B STATE
  // -------------------------------------------------------------------------
  const [salesPeriod, setSalesPeriod] = useState<SalesPeriodFilter>('all');
  const [salesCustomStart, setSalesCustomStart] = useState(() =>
    toInputDateValue(Date.now() - 29 * 86400000)
  );
  const [salesCustomEnd, setSalesCustomEnd] = useState(() => toInputDateValue(Date.now()));
  const [salesData, setSalesData] = useState<AdminSalesAnalyticsResponse | null>(null);
  const [purchaseInsights, setPurchaseInsights] = useState<AdminPurchaseInsightsResponse | null>(
    null
  );
  const [salesViewScope, setSalesViewScope] = useState<'overview' | 'b2b'>('overview');
  const [insightSubMode, setInsightSubMode] = useState<'summary' | 'personal'>('summary');
  const [b2bSearch, setB2bSearch] = useState('');
  const [b2bClientFilter, setB2bClientFilter] = useState<'ALL' | 'CLIENT' | 'PROSPECT'>('ALL');
  const [selectedB2bCompanyId, setSelectedB2bCompanyId] = useState<number | null>(null);
  const [salesLoading, setSalesLoading] = useState(false);
  const [salesSelectedPoint, setSalesSelectedPoint] = useState<number | null>(null);
  const [salesSelectedSlice, setSalesSelectedSlice] = useState<string | null>(null);
  const [salesChartMetric, setSalesChartMetric] = useState<'revenue' | 'orders' | 'units'>(
    'revenue'
  );

  const handleExportSalesCsv = useCallback(() => {
    if (!salesData) return;
    const rows: string[][] = [
      ['Kategori', 'Metrik / Item', 'Nilai', 'Keterangan'],
      ['Ringkasan', 'Periode Laporan', salesData.rangeLabel, ''],
      ['Ringkasan', 'Total Pendapatan (IDR)', String(salesData.summary.totalRevenue), ''],
      ['Ringkasan', 'Total Unit Terjual', String(salesData.summary.totalUnitsSold), 'unit'],
      ['Ringkasan', 'Total Transaksi', String(salesData.summary.totalOrders), `${salesData.summary.paidOrders} lunas`],
      ['Ringkasan', 'Produk Furnitur Terlaris', salesData.summary.bestSellingProductName, `${salesData.summary.bestSellingUnits} unit`],
    ];
    if (purchaseInsights) {
      rows.push([
        'Portofolio Perusahaan',
        'Total Penjualan B2B Netto (IDR)',
        String(purchaseInsights.b2b.summary.totalNetIdr),
        `${purchaseInsights.b2b.summary.paidOrTerminOrders} transaksi B2B`,
      ]);
    }
    salesData.bestSellingProducts.forEach((p, idx) => {
      rows.push([
        'Produk Furnitur Terlaris',
        `#${idx + 1} ${p.name}`,
        String(p.revenue),
        `${p.unitsSold} terjual · stok ${p.currentStock}`,
      ]);
    });
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Ruangrupa_Admin_Penjualan_${salesPeriod}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onShowToast('Laporan Data Penjualan (.csv) berhasil diunduh!');
  }, [salesData, purchaseInsights, salesPeriod, onShowToast]);

  const loadSales = useCallback(async () => {
    setSalesLoading(true);
    try {
      const rangeArgs = {
        period: salesPeriod,
        start: salesPeriod === 'custom' ? salesCustomStart : undefined,
        end: salesPeriod === 'custom' ? salesCustomEnd : undefined,
      };
      const [data, insights] = await Promise.all([
        apiClient.getAdminSales(rangeArgs),
        apiClient.getAdminPurchaseInsights(rangeArgs),
      ]);
      setSalesData(data);
      setPurchaseInsights(insights);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal memuat data penjualan.');
    } finally {
      setSalesLoading(false);
    }
  }, [salesPeriod, salesCustomStart, salesCustomEnd, onShowToast]);

  // -------------------------------------------------------------------------
  // 2. AKUN TIM INTERNAL STATE
  // -------------------------------------------------------------------------
  const [employees, setEmployees] = useState<InternalEmployeeAccount[]>([]);
  const [employeesLoading, setEmployeesLoading] = useState(false);
  const [empSearch, setEmpSearch] = useState('');
  const [empStatusFilter, setEmpStatusFilter] = useState<'ALL' | 'Active' | 'Inactive'>('ALL');
  const [showEmpForm, setShowEmpForm] = useState(false);
  const [editingEmp, setEditingEmp] = useState<InternalEmployeeAccount | null>(null);
  const [empUsername, setEmpUsername] = useState('');
  const [empFullName, setEmpFullName] = useState('');
  const [empEmail, setEmpEmail] = useState('');
  const [empPhone, setEmpPhone] = useState('');
  const [empDepartment, setEmpDepartment] = useState('Operasional CRM');
  const [empPosition, setEmpPosition] = useState('Staff Tim Internal');
  const [empTarget, setEmpTarget] = useState('8');
  const [empPassword, setEmpPassword] = useState('');

  // Reset Password Modal
  const [resetTargetEmp, setResetTargetEmp] = useState<InternalEmployeeAccount | null>(null);
  const [resetNewPass, setResetNewPass] = useState('');

  const loadEmployees = useCallback(async () => {
    setEmployeesLoading(true);
    try {
      const res = await apiClient.getAdminEmployees();
      setEmployees(res.employees);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal memuat daftar tim internal.');
    } finally {
      setEmployeesLoading(false);
    }
  }, [onShowToast]);

  // -------------------------------------------------------------------------
  // 3. PERFORMA TIM INTERNAL STATE
  // -------------------------------------------------------------------------
  const [perfPeriod, setPerfPeriod] = useState<'7d' | '30d' | '1y' | 'custom'>('30d');
  const [perfCustomStart, setPerfCustomStart] = useState(() =>
    toInputDateValue(Date.now() - 29 * 86400000)
  );
  const [perfCustomEnd, setPerfCustomEnd] = useState(() => toInputDateValue(Date.now()));
  const [perfEmployeeFilter, setPerfEmployeeFilter] = useState<string>('ALL');
  const [perfData, setPerfData] = useState<AdminEmployeePerformanceResponse | null>(null);
  const [perfLoading, setPerfLoading] = useState(false);
  const [perfSelectedIdx, setPerfSelectedIdx] = useState<number | null>(null);
  const [perfExpandedUsername, setPerfExpandedUsername] = useState<string | null>(null);

  const loadPerformance = useCallback(async () => {
    setPerfLoading(true);
    try {
      const data = await apiClient.getAdminPerformance({
        period: perfPeriod,
        start: perfPeriod === 'custom' ? perfCustomStart : undefined,
        end: perfPeriod === 'custom' ? perfCustomEnd : undefined,
        employee: perfEmployeeFilter,
      });
      setPerfData(data);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal memuat performa tim.');
    } finally {
      setPerfLoading(false);
    }
  }, [perfPeriod, perfCustomStart, perfCustomEnd, perfEmployeeFilter, onShowToast]);

  // -------------------------------------------------------------------------
  // 4. MASUKAN ANONIM STATE
  // -------------------------------------------------------------------------
  const [feedbackList, setFeedbackList] = useState<AnonymousFeedbackItem[]>([]);
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [fbStatusFilter, setFbStatusFilter] = useState<string>('ALL');
  const [fbCategoryFilter, setFbCategoryFilter] = useState<string>('ALL');
  const [fbSearch, setFbSearch] = useState('');
  const [selectedFeedbackId, setSelectedFeedbackId] = useState<string | null>(null);
  const [editFbStatus, setEditFbStatus] = useState<AnonymousFeedbackStatus>('Diproses');
  const [editFbNote, setEditFbNote] = useState('');
  const [savingFeedback, setSavingFeedback] = useState(false);

  const loadFeedback = useCallback(async () => {
    setFeedbackLoading(true);
    try {
      const res = await apiClient.getAdminFeedback({
        status: fbStatusFilter,
        category: fbCategoryFilter,
        q: fbSearch,
      });
      setFeedbackList(res.items);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal memuat masukan anonim.');
    } finally {
      setFeedbackLoading(false);
    }
  }, [fbStatusFilter, fbCategoryFilter, fbSearch, onShowToast]);

  // -------------------------------------------------------------------------
  // 5. NOTIF KHUSUS PEKERJAAN (KETERLAMBATAN JADWAL TIM PIC) STATE
  // -------------------------------------------------------------------------
  const [workNotifications, setWorkNotifications] = useState<WorkOverdueNotification[]>([]);
  const [workNotifOverdueCount, setWorkNotifOverdueCount] = useState(0);
  const [workNotifUnreadCount, setWorkNotifUnreadCount] = useState(0);
  const [workNotifSummaryByPic, setWorkNotifSummaryByPic] = useState<
    Array<{
      picUsername: string;
      picFullName: string;
      overdueCount: number;
      unreadCount: number;
    }>
  >([]);
  const [workNotifLoading, setWorkNotifLoading] = useState(false);
  const [workNotifPicFilter, setWorkNotifPicFilter] = useState<string>('ALL');
  const [workNotifStatusFilter, setWorkNotifStatusFilter] = useState<
    'ALL' | 'UNREAD' | 'LATE' | 'RESOLVED'
  >('ALL');

  const loadWorkNotifications = useCallback(async () => {
    setWorkNotifLoading(true);
    try {
      const res = await apiClient.getAdminWorkNotifications();
      setWorkNotifications(res.notifications);
      setWorkNotifOverdueCount(res.overdueCount);
      setWorkNotifUnreadCount(res.unreadCount);
      setWorkNotifSummaryByPic(res.summaryByPic);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal memuat notif pekerjaan.');
    } finally {
      setWorkNotifLoading(false);
    }
  }, [onShowToast]);

  // Load active section on tab switch or filter changes
  useEffect(() => {
    void loadWorkNotifications();
  }, [loadWorkNotifications]);

  useEffect(() => {
    if (activeSection === 'sales') void loadSales();
  }, [activeSection, loadSales]);

  useEffect(() => {
    if (activeSection === 'employees') void loadEmployees();
  }, [activeSection, loadEmployees]);

  useEffect(() => {
    if (activeSection === 'performance') void loadPerformance();
  }, [activeSection, loadPerformance]);

  useEffect(() => {
    if (activeSection === 'feedback') void loadFeedback();
  }, [activeSection, loadFeedback]);

  useEffect(() => {
    if (activeSection === 'work_notifs') void loadWorkNotifications();
  }, [activeSection, loadWorkNotifications]);

  const deferredEmpSearch = useDeferredValue(empSearch);
  const deferredB2bSearch = useDeferredValue(b2bSearch);

  // Derived filtered employees
  const filteredEmployees = useMemo(() => {
    const q = deferredEmpSearch.trim().toLowerCase();
    return employees.filter((e) => {
      if (empStatusFilter !== 'ALL' && e.status !== empStatusFilter) return false;
      if (!q) return true;
      return (
        e.username.toLowerCase().includes(q) ||
        e.fullName.toLowerCase().includes(q) ||
        e.employeeCode.toLowerCase().includes(q) ||
        e.department.toLowerCase().includes(q) ||
        e.position.toLowerCase().includes(q)
      );
    });
  }, [employees, deferredEmpSearch, empStatusFilter]);

  const selectedFeedback = useMemo(
    () => feedbackList.find((f) => f.id === selectedFeedbackId) || null,
    [feedbackList, selectedFeedbackId]
  );

  const filteredB2bCompanies = useMemo(() => {
    const list = purchaseInsights?.b2b.companies || [];
    const q = deferredB2bSearch.trim().toLowerCase();
    return list.filter((c) => {
      if (b2bClientFilter === 'CLIENT' && !c.isCustomer) return false;
      if (b2bClientFilter === 'PROSPECT' && c.isCustomer) return false;
      if (!q) return true;
      return (
        c.ptName.toLowerCase().includes(q) ||
        c.brandName.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q) ||
        c.assignedStaff.toLowerCase().includes(q)
      );
    });
  }, [purchaseInsights, deferredB2bSearch, b2bClientFilter]);

  const activeB2bCompany = useMemo(() => {
    if (!purchaseInsights) return null;
    return (
      purchaseInsights.b2b.companies.find((c) => c.companyId === selectedB2bCompanyId) || null
    );
  }, [purchaseInsights, selectedB2bCompanyId]);

  // Employee Form Handlers
  const openCreateEmployee = () => {
    setEditingEmp(null);
    setEmpUsername('');
    setEmpFullName('');
    setEmpEmail('');
    setEmpPhone('');
    setEmpDepartment('Operasional CRM');
    setEmpPosition('Staff Tim Internal');
    setEmpTarget('8');
    setEmpPassword('');
    setShowEmpForm(true);
  };

  const openEditEmployee = (emp: InternalEmployeeAccount) => {
    setEditingEmp(emp);
    setEmpUsername(emp.username);
    setEmpFullName(emp.fullName);
    setEmpEmail(emp.email);
    setEmpPhone(emp.phone);
    setEmpDepartment(emp.department);
    setEmpPosition(emp.position);
    setEmpTarget(String(emp.monthlyTaskTarget));
    setEmpPassword('');
    setShowEmpForm(true);
  };

  const handleSaveEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingEmp) {
        await apiClient.updateAdminEmployee(editingEmp.id, {
          username: empUsername.trim(),
          fullName: empFullName.trim(),
          email: empEmail.trim(),
          phone: empPhone.trim(),
          department: empDepartment.trim(),
          position: empPosition.trim(),
          monthlyTaskTarget: Math.max(1, Number(empTarget) || 8),
        });
        onShowToast(`Profil akun "${empUsername.trim()}" diperbarui.`);
      } else {
        await apiClient.createAdminEmployee({
          username: empUsername.trim(),
          fullName: empFullName.trim(),
          email: empEmail.trim() || undefined,
          phone: empPhone.trim() || undefined,
          department: empDepartment.trim(),
          position: empPosition.trim(),
          monthlyTaskTarget: Math.max(1, Number(empTarget) || 8),
          password: empPassword.trim(),
        });
        onShowToast(`Akun tim internal "${empUsername.trim()}" berhasil dibuat.`);
      }
      setShowEmpForm(false);
      await loadEmployees();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal menyimpan akun karyawan.');
    }
  };

  const handleToggleEmployeeStatus = async (emp: InternalEmployeeAccount) => {
    const nextStatus = emp.status === 'Active' ? 'Inactive' : 'Active';
    try {
      await apiClient.updateAdminEmployee(emp.id, { status: nextStatus });
      onShowToast(
        `Akun ${emp.username} (${emp.fullName}) diubah menjadi ${
          nextStatus === 'Active' ? 'Aktif' : 'Nonaktif'
        }.`
      );
      await loadEmployees();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal mengubah status akun.');
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTargetEmp) return;
    if (resetNewPass.trim().length < 6) {
      onShowToast('Kata sandi baru minimal 6 karakter.');
      return;
    }
    try {
      await apiClient.resetAdminEmployeePassword(resetTargetEmp.id, resetNewPass.trim());
      onShowToast(`Kata sandi untuk ${resetTargetEmp.username} berhasil diatur ulang.`);
      setResetTargetEmp(null);
      setResetNewPass('');
      await loadEmployees();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal mengatur ulang kata sandi.');
    }
  };

  const handleOpenFeedbackDetail = (item: AnonymousFeedbackItem) => {
    setSelectedFeedbackId(item.id);
    setEditFbStatus(item.status);
    setEditFbNote(item.followUpNote || '');
  };

  const handleSaveFeedbackFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFeedback) return;
    setSavingFeedback(true);
    try {
      const res = await apiClient.updateAdminFeedback(selectedFeedback.id, {
        status: editFbStatus,
        followUpNote: editFbNote,
      });
      setFeedbackList((prev) =>
        prev.map((item) => (item.id === res.item.id ? res.item : item))
      );
      onShowToast(`Status masukan ${res.item.id} diperbarui menjadi ${res.item.status}.`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal memperbarui masukan.');
    } finally {
      setSavingFeedback(false);
    }
  };

  const handleMarkWorkNotifRead = async (id: number) => {
    try {
      await apiClient.markWorkNotificationRead(id);
      await loadWorkNotifications();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal menandai notif dibaca.');
    }
  };

  const handleMarkAllWorkNotifsRead = async () => {
    try {
      await apiClient.markAllWorkNotificationsRead();
      onShowToast('Semua notifikasi pekerjaan ditandai sudah dibaca.');
      await loadWorkNotifications();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal menandai semua dibaca.');
    }
  };

  const handleResolveWorkSchedule = async (scheduleId: number) => {
    try {
      await apiClient.resolveWorkScheduleFromAdmin(scheduleId);
      onShowToast('Jadwal terlambat ditandai selesai oleh Admin.');
      await loadWorkNotifications();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal menyelesaikan jadwal.');
    }
  };

  const filteredWorkNotifications = useMemo(() => {
    return workNotifications.filter((n) => {
      if (
        workNotifPicFilter !== 'ALL' &&
        n.picUsername.toUpperCase() !== workNotifPicFilter.toUpperCase()
      ) {
        return false;
      }
      if (workNotifStatusFilter === 'UNREAD' && n.isRead) return false;
      if (workNotifStatusFilter === 'LATE' && n.isResolved) return false;
      if (workNotifStatusFilter === 'RESOLVED' && !n.isResolved) return false;
      return true;
    });
  }, [workNotifications, workNotifPicFilter, workNotifStatusFilter]);

  const navItems: {
    key: AdminSectionKey;
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { key: 'sales', label: 'Data Penjualan', Icon: TrendingUp },
    { key: 'employees', label: 'Akun Karyawan', Icon: Users },
    { key: 'performance', label: 'Performa Tim', Icon: BarChart3 },
    { key: 'work_notifs', label: 'Notif Pekerjaan', Icon: CrmWorkNotifIcon },
    { key: 'feedback', label: 'Masukan Anonim', Icon: MessageSquareText },
  ];

  const visiblePerfEmployees = useMemo(() => {
    if (!perfData) return [];
    if (perfEmployeeFilter === 'ALL') return perfData.employees;
    return perfData.employees.filter(
      (e) => e.username.toUpperCase() === perfEmployeeFilter.toUpperCase()
    );
  }, [perfData, perfEmployeeFilter]);

  return (
    <div className="space-y-4">
      {/* Admin Identity Header + Exclusive 5-Function Switcher */}
      <div className={`glass-card glin-spotlight glin-surface--matte p-4 rounded-2xl border ${t.border} space-y-3`}>
        <div className="flex flex-wrap items-center justify-between gap-2 relative z-10">
          <div className="flex items-center gap-2.5">
            <GlinAvatar name={adminIdentifier || 'Admin Ruangrupa'} variant="glow" size="md" />
            <div>
              <p className={`text-[10px] font-bold uppercase tracking-wider ${t.primary}`}>
                Admin Control Center · {adminIdentifier}
              </p>
              <h2 className="text-base font-extrabold tracking-tight">
                Admin Dashboard Ruangrupa Living
              </h2>
            </div>
          </div>
          <span className={`text-[11px] font-mono tabular-nums ${t.textSec}`}>
            5 Modul Eksekutif Admin
          </span>
        </div>

        {!hideInternalTabs && (
          <GlassIndicatorContainer
            activeKey={activeSection}
            onSelectKey={(k) => setActiveSection(k as AdminSectionKey)}
            role="tablist"
            ariaLabel="Menu Utama Admin Dashboard"
            className="glass-segmented grid grid-cols-2 sm:grid-cols-5 gap-1 p-1 rounded-xl"
          >
            {navItems.map(({ key, label, Icon }) => {
              const active = activeSection === key;
              return (
                <button
                  key={key}
                  type="button"
                  data-glass-key={key}
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveSection(key)}
                  className={`glass-segmented__option relative py-2 px-2 rounded-lg text-[11px] flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
                    active ? `font-extrabold ${t.primary}` : `font-semibold ${t.textSec}`
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{label}</span>
                  {key === 'work_notifs' && workNotifUnreadCount > 0 && (
                    <span className="min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-extrabold flex items-center justify-center">
                      {workNotifUnreadCount}
                    </span>
                  )}
                </button>
              );
            })}
          </GlassIndicatorContainer>
        )}

        {workNotifOverdueCount > 0 && activeSection !== 'work_notifs' && (
          <GlinAlert
            variant="destructive"
            surface="matte"
            title={`${workNotifOverdueCount} jadwal pekerjaan Tim Internal melewati batas waktu`}
            description="Segera tinjau penugasan terlambat dan tindak lanjuti jadwal tim di Notif Khusus Pekerjaan."
            action={
              <GlinButton
                variant="shimmer"
                onClick={() => setActiveSection('work_notifs')}
                className="px-2.5 py-1.5 text-[10px]"
              >
                Lihat ({workNotifUnreadCount} baru)
              </GlinButton>
            }
          />
        )}
      </div>

      {/* ===================================================================== */}
      {/* FUNCTION 1: DATA PENJUALAN & KONTRAK B2B                              */}
      {/* ===================================================================== */}
      {activeSection === 'sales' && (
        <div className="space-y-3.5">
          {/* Date & Period Filter */}
          <div className={`glass-surface p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${t.textSec}`}
              >
                <Calendar className={`w-3.5 h-3.5 ${t.primary}`} />
                Filter Periode Kontrak
              </span>
              <div className="flex items-center gap-1.5">
                <span className={`text-[10px] font-mono tabular-nums ${t.primary}`}>
                  {salesData?.rangeLabel || 'Memuat...'}
                </span>
                {salesData && (
                  <button
                    type="button"
                    onClick={handleExportSalesCsv}
                    className="glin-btn px-2.5 py-1 rounded-lg bg-[#9A6B3F] text-[#FAF8F4] text-[10px] font-extrabold flex items-center gap-1 whitespace-nowrap"
                    title="Ekspor data penjualan ke CSV"
                  >
                    <Download className="w-3 h-3" />
                    CSV
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void loadSales()}
                  className={`p-1 rounded-lg border ${t.border} hover:bg-black/5 dark:hover:bg-white/10`}
                  title="Muat ulang data penjualan"
                >
                  <RefreshCw className={`w-3 h-3 ${salesLoading ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1">
              {(
                [
                  { id: 'all', label: 'Semua' },
                  { id: 'daily', label: 'Harian' },
                  { id: 'weekly', label: 'Mingguan' },
                  { id: 'monthly', label: 'Bulanan' },
                  { id: 'yearly', label: 'Tahunan' },
                  { id: 'custom', label: 'Custom' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSalesPeriod(item.id);
                    setSalesSelectedPoint(null);
                  }}
                  className={`py-1.5 px-1 rounded-lg text-[10px] font-bold border whitespace-nowrap transition-colors ${
                    salesPeriod === item.id
                      ? 'bg-[#2B2620] text-[#FAF8F4] border-[#9A6B3F]'
                      : `${t.border} ${t.surfaceVar} ${t.textSec}`
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {salesPeriod === 'custom' && (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <label className="space-y-1">
                  <span className={`text-[10px] font-semibold ${t.textSec}`}>Dari Tanggal</span>
                  <input
                    type="date"
                    value={salesCustomStart}
                    max={salesCustomEnd}
                    onChange={(e) => setSalesCustomStart(e.target.value)}
                    className={`w-full px-2.5 py-1.5 rounded-xl border ${t.border} ${t.inputBg} text-[11px] font-mono`}
                  />
                </label>
                <label className="space-y-1">
                  <span className={`text-[10px] font-semibold ${t.textSec}`}>Sampai Tanggal</span>
                  <input
                    type="date"
                    value={salesCustomEnd}
                    min={salesCustomStart}
                    onChange={(e) => setSalesCustomEnd(e.target.value)}
                    className={`w-full px-2.5 py-1.5 rounded-xl border ${t.border} ${t.inputBg} text-[11px] font-mono`}
                  />
                </label>
              </div>
            )}

            {/* Admin Purchase Insights Scope Switcher (100% B2B) */}
            <div className="pt-1 border-t border-black/10 dark:border-white/10 space-y-2">
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'overview', label: 'Ringkasan Kontrak' },
                    { id: 'b2b', label: 'Analisis Per Perusahaan (PT)' },
                  ] as const
                ).map((scope) => (
                  <button
                    key={scope.id}
                    type="button"
                    onClick={() => {
                      setSalesViewScope(scope.id);
                      setSalesSelectedPoint(null);
                      setSalesSelectedSlice(null);
                    }}
                    className={`py-1.5 px-2 rounded-xl text-[10px] font-bold border transition-colors ${
                      salesViewScope === scope.id
                        ? 'bg-[#9A6B3F] text-[#FAF8F4] border-[#9A6B3F]'
                        : `${t.border} ${t.surfaceVar} ${t.textSec}`
                    }`}
                  >
                    {scope.label}
                  </button>
                ))}
              </div>

              {salesViewScope === 'b2b' && (
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setInsightSubMode('summary')}
                    className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border ${
                      insightSubMode === 'summary'
                        ? 'bg-[#2B2620] text-[#FAF8F4] border-[#9A6B3F]'
                        : `${t.border} ${t.surfaceVar} ${t.textSec}`
                    }`}
                  >
                    Ringkasan &amp; Grafik Kontrak
                  </button>
                  <button
                    type="button"
                    onClick={() => setInsightSubMode('personal')}
                    className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border ${
                      insightSubMode === 'personal'
                        ? 'bg-[#2B2620] text-[#FAF8F4] border-[#9A6B3F]'
                        : `${t.border} ${t.surfaceVar} ${t.textSec}`
                    }`}
                  >
                    Direktori Perusahaan (Per PT)
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Primary KPI Summary Cards (Overview Mode) */}
          {salesViewScope === 'overview' && salesData && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <div className={`glass-card p-3 rounded-2xl border ${t.border}`}>
                  <div className="flex items-center justify-between gap-1">
                    <span className={`text-[10px] font-semibold ${t.textSec}`}>
                      Total Pendapatan Perusahaan
                    </span>
                    <KpiMetricDeltaPill deltaPct={salesData.summary.revenueDeltaPct} />
                  </div>
                  <p className={`text-sm sm:text-base font-extrabold font-mono tabular-nums mt-1 ${t.primary}`}>
                    <AnimatedNumber value={salesData.summary.totalRevenue} formatter={formatIdr} />
                  </p>
                  <p className={`text-[10px] font-mono tabular-nums ${t.textSec}`}>
                    {salesData.summary.revenueDeltaPct !== null
                      ? 'vs periode sebelumnya'
                      : 'Belum ada pembanding lalu'}
                  </p>
                </div>

                <div className={`glass-card p-3 rounded-2xl border ${t.border}`}>
                  <span className={`text-[10px] font-semibold ${t.textSec}`}>
                    Total Penjualan (Unit Terjual)
                  </span>
                  <p className="text-base font-extrabold font-mono tabular-nums mt-1">
                    <AnimatedNumber value={salesData.summary.totalUnitsSold} /> unit
                  </p>
                  <p className={`text-[10px] font-mono tabular-nums ${t.textSec}`}>
                    {salesData.summary.paidOrders} pesanan lunas
                  </p>
                </div>

                <div className={`glass-card p-3 rounded-2xl border ${t.border}`}>
                  <span className={`text-[10px] font-semibold ${t.textSec}`}>Jumlah Pesanan</span>
                  <p className="text-base font-extrabold font-mono tabular-nums mt-1">
                    <AnimatedNumber value={salesData.summary.totalOrders} />
                  </p>
                  <p className={`text-[10px] font-mono tabular-nums ${t.textSec}`}>
                    {salesData.summary.pendingOrders} pending · {salesData.summary.canceledOrders}{' '}
                    batal
                  </p>
                </div>

                <div className={`glass-card p-3 rounded-2xl border ${t.border} col-span-2 sm:col-span-3`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className={`text-[10px] font-semibold ${t.textSec}`}>
                        Produk Terlaris ({salesData.rangeLabel})
                      </span>
                      <p className="text-sm font-extrabold mt-0.5">
                        {salesData.summary.bestSellingProductName}
                      </p>
                    </div>
                    <span className={`text-xs font-mono tabular-nums font-bold ${t.primary}`}>
                      {salesData.summary.bestSellingUnits} unit terjual
                    </span>
                  </div>
                </div>
              </div>

              {/* Rolling Cadence Breakdown: Harian, Mingguan, Bulanan, Tahunan */}
              <div className={`glass-card p-3 rounded-2xl border ${t.border} space-y-2`}>
                <p className={`text-[10px] font-bold uppercase tracking-wider ${t.textSec}`}>
                  Ringkasan Penjualan Harian · Mingguan · Bulanan · Tahunan
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    {
                      title: 'Harian (Hari Ini)',
                      rev: salesData.summary.dailySalesRevenue,
                      cnt: salesData.summary.dailyOrdersCount,
                    },
                    {
                      title: 'Mingguan (7 Hari)',
                      rev: salesData.summary.weeklySalesRevenue,
                      cnt: salesData.summary.weeklyOrdersCount,
                    },
                    {
                      title: 'Bulanan (30 Hari)',
                      rev: salesData.summary.monthlySalesRevenue,
                      cnt: salesData.summary.monthlyOrdersCount,
                    },
                    {
                      title: 'Tahunan (365 Hari)',
                      rev: salesData.summary.yearlySalesRevenue,
                      cnt: salesData.summary.yearlyOrdersCount,
                    },
                  ].map((win) => (
                    <div
                      key={win.title}
                      className={`p-2.5 rounded-xl border ${t.border} ${t.surfaceVar}`}
                    >
                      <p className={`text-[10px] ${t.textSec}`}>{win.title}</p>
                      <p className={`text-xs font-extrabold font-mono tabular-nums mt-0.5 ${t.primary}`}>
                        {formatIdr(win.rev)}
                      </p>
                      <p className={`text-[10px] font-mono tabular-nums ${t.textSec}`}>
                        {win.cnt} pesanan
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Line Chart: Sales Trend + Period Comparison + Metric Switcher */}
              <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold">
                      Tren Penjualan &amp; Perbandingan Antarperiode (Line Chart)
                    </h3>
                    <p className={`text-[10px] ${t.textSec}`}>
                      Ketuk titik grafik atau pilih metrik untuk melihat performa periode ini
                    </p>
                  </div>
                    <div className="flex items-center gap-1">
                    {(
                      [
                        { id: 'revenue', label: 'Pendapatan' },
                        { id: 'orders', label: 'Kontrak' },
                        { id: 'units', label: 'Fase' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setSalesChartMetric(m.id);
                          setSalesSelectedPoint(null);
                        }}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold border whitespace-nowrap transition-colors ${
                          salesChartMetric === m.id
                            ? 'bg-[#2B2620] text-[#FAF8F4] border-[#9A6B3F]'
                            : `${t.border} ${t.surfaceVar} ${t.textSec}`
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
                <TremorLineChart
                  t={t}
                  data={salesData.trendSeries.map((pt) => ({
                    label: pt.label,
                    value:
                      salesChartMetric === 'revenue'
                        ? pt.revenue
                        : salesChartMetric === 'orders'
                        ? pt.ordersCount
                        : pt.unitsSold,
                    secondaryValue:
                      salesChartMetric === 'revenue' ? pt.prevRevenue : undefined,
                  }))}
                  selectedIndex={salesSelectedPoint}
                  onSelectPoint={(idx) => setSalesSelectedPoint((p) => (p === idx ? null : idx))}
                  primaryLabel={
                    salesChartMetric === 'revenue'
                      ? 'Periode Berjalan'
                      : salesChartMetric === 'orders'
                      ? 'Jumlah Kontrak'
                      : 'Fase Proyek'
                  }
                  secondaryLabel={
                    salesChartMetric === 'revenue' ? 'Periode Sebelumnya' : undefined
                  }
                  primaryColor="#9A6B3F"
                  secondaryColor="#C59B6D"
                  secondaryDashed
                  valueFormatter={
                    salesChartMetric === 'revenue'
                      ? formatIdr
                      : (v) =>
                          `${v} ${salesChartMetric === 'orders' ? 'kontrak' : 'fase'}`
                  }
                />
                {salesSelectedPoint !== null && salesData.trendSeries[salesSelectedPoint] && (
                  <div className={`p-2.5 rounded-xl border ${t.border} ${t.surfaceVar} text-[11px] flex flex-wrap items-center justify-between gap-2`}>
                    <span className={`font-bold ${t.primary}`}>
                      {salesData.trendSeries[salesSelectedPoint].label}
                    </span>
                    <span className="font-mono tabular-nums">
                      Pendapatan: <strong>{formatIdr(salesData.trendSeries[salesSelectedPoint].revenue)}</strong> ·{' '}
                      Sebelumnya: <strong>{formatIdr(salesData.trendSeries[salesSelectedPoint].prevRevenue)}</strong> ·{' '}
                      {salesData.trendSeries[salesSelectedPoint].ordersCount} kontrak (
                      {salesData.trendSeries[salesSelectedPoint].unitsSold} fase)
                    </span>
                  </div>
                )}
              </div>

              {/* Bar Chart: Orders & Units Comparison */}
              <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
                <h3 className="text-xs font-bold">
                  Perbandingan Kontrak &amp; Fase Konsultansi (Bar Chart)
                </h3>
                <TremorBarChart
                  t={t}
                  data={salesData.trendSeries.map((pt) => ({
                    label: pt.label,
                    value: pt.ordersCount,
                    secondaryValue: pt.unitsSold,
                  }))}
                  selectedIndex={salesSelectedPoint}
                  onSelectBar={(idx) => setSalesSelectedPoint((p) => (p === idx ? null : idx))}
                  primaryLabel="Jumlah Kontrak"
                  secondaryLabel="Fase Proyek"
                  primaryColor="#2B2620"
                  secondaryColor="#C59B6D"
                />
              </div>

              {/* Donut Charts: Komposisi Paket & Status Pembayaran */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
                  <h3 className="text-xs font-bold">Komposisi Produk Furnitur (Donut Chart)</h3>
                  <TremorDonutChart
                    t={t}
                    slices={salesData.productCompositionSlices.map((s) => ({
                      key: s.key,
                      label: s.label,
                      value: s.value,
                      color: s.color,
                    }))}
                    centerLabel="Unit"
                    centerValue={String(salesData.summary.totalUnitsSold)}
                    selectedKey={salesSelectedSlice}
                    onSelectSlice={(k) => setSalesSelectedSlice((p) => (p === k ? null : k))}
                  />
                </div>

                <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
                  <h3 className="text-xs font-bold">Komposisi Status Pembayaran (Donut Chart)</h3>
                  <TremorDonutChart
                    t={t}
                    slices={salesData.paymentCompositionSlices.map((s) => ({
                      key: s.key,
                      label: s.label,
                      value: s.value,
                      color: s.color,
                    }))}
                    centerLabel="Kontrak"
                    centerValue={String(salesData.summary.totalOrders)}
                    selectedKey={salesSelectedSlice}
                    onSelectSlice={(k) => setSalesSelectedSlice((p) => (p === k ? null : k))}
                  />
                </div>
              </div>

              {purchaseInsights && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
                    <h3 className="text-xs font-bold">Kontribusi Portofolio Klien (Netto)</h3>
                    <BreakdownProgressBars
                      t={t}
                      items={purchaseInsights.b2b.companies
                        .filter((c) => c.totalNetIdr > 0)
                        .slice(0, 5)
                        .map((c, idx) => ({
                          key: String(c.companyId),
                          label: c.ptName,
                          sublabel: `${c.orderCount} kontrak · ${c.city}`,
                          value: c.totalNetIdr,
                          formattedValue: formatIdr(c.totalNetIdr),
                          color: idx === 0 ? '#9A6B3F' : idx === 1 ? '#C59B6D' : '#6E685F',
                        }))}
                      onSelectKey={(k) => {
                        const cid = Number(k);
                        setSalesViewScope('b2b');
                        if (Number.isFinite(cid) && cid > 0) setSelectedB2bCompanyId(cid);
                        setSalesSelectedPoint(null);
                      }}
                    />
                  </div>
                  <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
                    <h3 className="text-xs font-bold">Distribusi Pendapatan Produk Terlaris</h3>
                    <BreakdownProgressBars
                      t={t}
                      items={salesData.bestSellingProducts.slice(0, 5).map((p, idx) => ({
                        key: String(p.productId),
                        label: p.name,
                        sublabel: `${p.unitsSold} unit`,
                        value: p.revenue,
                        formattedValue: formatIdr(p.revenue),
                        color: idx === 0 ? '#9A6B3F' : idx === 1 ? '#2B2620' : '#C59B6D',
                      }))}
                      emptyMessage="Belum ada penjualan furnitur tercatat pada periode ini."
                    />
                  </div>
                </div>
              )}

              {/* Best Selling Furniture Table */}
              <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
                <h3 className="text-xs font-bold">Daftar Produk Furnitur Terlaris</h3>
                {salesData.bestSellingProducts.length === 0 ? (
                  <ChartEmptyState
                    t={t}
                    message="Belum ada transaksi produk tercatat pada periode ini."
                  />
                ) : (
                  <div className="space-y-1.5">
                    {salesData.bestSellingProducts.map((prod, idx) => (
                      <div
                        key={prod.productId}
                        className={`px-3 py-2 rounded-xl border ${t.border} ${t.surfaceVar} flex items-center justify-between gap-2 text-xs`}
                      >
                        <div className="min-w-0">
                          <p className="font-bold truncate">
                            #{idx + 1} · {prod.name}
                          </p>
                          <p className={`text-[10px] ${t.textSec}`}>
                            {prod.category} · Stok gudang tersisa {prod.currentStock} unit
                          </p>
                        </div>
                        <div className="text-right font-mono tabular-nums shrink-0">
                          <p className={`font-extrabold ${t.primary}`}>{formatIdr(prod.revenue)}</p>
                          <p className={`text-[10px] ${t.textSec}`}>{prod.unitsSold} fase</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {/* B2B COMPANY PURCHASE ANALYTICS: RINGKASAN OR PERSONAL (ADMIN ONLY) */}
          {salesViewScope === 'b2b' && purchaseInsights && (
            <div className="space-y-3">
              {insightSubMode === 'summary' ? (
                <>
                  {/* Registered B2B Company Selector Bar */}
                  <div className={`glass-surface p-3 rounded-2xl border ${t.border} space-y-2.5`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className={`text-[10px] font-bold uppercase tracking-wider ${t.primary}`}>
                          Pilih Perusahaan Terdaftar — Grafik Mandiri ({purchaseInsights.b2b.companies.length} PT)
                        </p>
                        <p className={`text-[10px] ${t.textSec}`}>
                          Klik salah satu perusahaan terdaftar untuk melihat grafik kontrak &amp; transaksi mandirinya
                        </p>
                      </div>
                      {activeB2bCompany && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedB2bCompanyId(null);
                            setSalesSelectedPoint(null);
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${t.border} ${t.surfaceVar}`}
                        >
                          Semua Perusahaan
                        </button>
                      )}
                    </div>
                    <label className="glass-search w-full">
                      <Search className="w-3.5 h-3.5 opacity-75 shrink-0" />
                      <input
                        value={b2bSearch}
                        onChange={(e) => setB2bSearch(e.target.value)}
                        placeholder="Filter cepat nama PT atau bidang industri..."
                        className="glass-search__input"
                      />
                    </label>
                    <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto pr-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedB2bCompanyId(null);
                          setSalesSelectedPoint(null);
                          setSalesSelectedSlice(null);
                        }}
                        className={`px-2.5 py-1.5 rounded-xl text-[10px] font-bold border whitespace-nowrap transition-colors ${
                          selectedB2bCompanyId === null
                            ? 'bg-[#2B2620] text-[#FAF8F4] border-[#9A6B3F]'
                            : `${t.border} ${t.surfaceVar} ${t.textSec}`
                        }`}
                      >
                        Semua Perusahaan (Gabungan)
                      </button>
                      {purchaseInsights.b2b.companies
                        .filter((c) => {
                          const q = b2bSearch.trim().toLowerCase();
                          if (!q) return true;
                          return (
                            c.ptName.toLowerCase().includes(q) ||
                            c.industry.toLowerCase().includes(q) ||
                            c.city.toLowerCase().includes(q)
                          );
                        })
                        .map((comp) => {
                          const active = selectedB2bCompanyId === comp.companyId;
                          return (
                            <button
                              key={comp.companyId}
                              type="button"
                              onClick={() => {
                                setSelectedB2bCompanyId(active ? null : comp.companyId);
                                setSalesSelectedPoint(null);
                                setSalesSelectedSlice(null);
                              }}
                              className={`px-2.5 py-1.5 rounded-xl text-[10px] font-bold border whitespace-nowrap transition-colors ${
                                active
                                  ? 'bg-[#9A6B3F] text-[#FAF8F4] border-[#9A6B3F]'
                                  : `${t.border} ${t.surfaceVar} ${t.textSec}`
                              }`}
                            >
                              {comp.ptName} · {comp.industry} ({comp.orderCount}x)
                            </button>
                          );
                        })}
                    </div>
                  </div>

                  {activeB2bCompany ? (
                    <>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <div className={`glass-card p-3 rounded-2xl border ${t.border}`}>
                          <span className={`text-[10px] font-semibold ${t.textSec}`}>
                            Perusahaan Terpilih
                          </span>
                          <p className="text-xs sm:text-sm font-extrabold mt-1 truncate">
                            {activeB2bCompany.ptName}
                          </p>
                          <p className={`text-[10px] ${t.textSec} truncate`}>
                            {activeB2bCompany.industry} ·{' '}
                            {activeB2bCompany.isCustomer
                              ? `B2B Resmi · Tier ${activeB2bCompany.loyaltyTier || 'Reguler'} (${activeB2bCompany.loyaltyDiscountPercent ?? 0}%)`
                              : activeB2bCompany.prospectStatus}
                          </p>
                        </div>
                        <div className={`glass-card p-3 rounded-2xl border ${t.border}`}>
                          <span className={`text-[10px] font-semibold ${t.textSec}`}>
                            Pembelian Selesai &amp; Tier
                          </span>
                          <p className="text-base font-extrabold font-mono tabular-nums mt-1">
                            {activeB2bCompany.completedPurchaseCount ?? activeB2bCompany.orderCount}x sah
                          </p>
                          <p className={`text-[10px] ${t.textSec}`}>
                            Tier {activeB2bCompany.loyaltyTier || 'Reguler'} · {activeB2bCompany.totalUnits} fase
                          </p>
                        </div>
                        <div className={`glass-card p-3 rounded-2xl border ${t.border}`}>
                          <span className={`text-[10px] font-semibold ${t.textSec}`}>
                            Nilai Net Kontrak
                          </span>
                          <p className={`text-sm font-extrabold font-mono tabular-nums mt-1 ${t.primary}`}>
                            {formatIdr(activeB2bCompany.totalNetIdr)}
                          </p>
                          <p className={`text-[10px] font-mono tabular-nums ${t.textSec}`}>
                            Bruto: {formatIdr(activeB2bCompany.totalGrossIdr)}
                          </p>
                        </div>
                        <div className={`glass-card p-3 rounded-2xl border ${t.border}`}>
                          <span className={`text-[10px] font-semibold ${t.textSec}`}>
                            Hemat Retainer
                          </span>
                          <p className="text-sm font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
                            {formatIdr(activeB2bCompany.totalDiscountSavedIdr)}
                          </p>
                          <p className={`text-[10px] ${t.textSec}`}>
                            Kontrak akhir: {activeB2bCompany.lastOrderDate}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
                          <h3 className="text-xs font-bold">
                            Tren Kontrak Mandiri: {activeB2bCompany.ptName}
                          </h3>
                          <TremorLineChart
                            t={t}
                            data={(activeB2bCompany.trendSeries || []).map((pt) => ({
                              label: pt.label,
                              value: pt.netRevenue,
                              secondaryValue: pt.ordersCount,
                            }))}
                            selectedIndex={salesSelectedPoint}
                            onSelectPoint={(idx) => setSalesSelectedPoint((p) => (p === idx ? null : idx))}
                            primaryLabel="Nilai Net (IDR)"
                            secondaryLabel="Kontrak"
                            primaryColor="#9A6B3F"
                            secondaryColor="#C59B6D"
                            valueFormatter={formatIdr}
                          />
                        </div>

                        <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
                          <h3 className="text-xs font-bold">
                            Unit per Produk Furnitur: {activeB2bCompany.ptName}
                          </h3>
                          {activeB2bCompany.orders.length === 0 ? (
                            <ChartEmptyState
                              t={t}
                              message={
                                activeB2bCompany.isCustomer
                                  ? 'Belum ada kontrak tercatat pada periode ini.'
                                  : `Perusahaan masih berstatus Prospek (${activeB2bCompany.prospectStatus}), estimasi ${formatIdr(activeB2bCompany.estimatedValueIdr)}.`
                              }
                            />
                          ) : (
                            <TremorBarChart
                              t={t}
                              data={(() => {
                                const byProd = new Map<string, { qty: number; orders: number }>();
                                activeB2bCompany.orders.forEach((o) => {
                                  const prev = byProd.get(o.productName) || { qty: 0, orders: 0 };
                                  prev.qty += o.qty || 0;
                                  prev.orders += 1;
                                  byProd.set(o.productName, prev);
                                });
                                return Array.from(byProd.entries()).map(([name, val]) => ({
                                  label: name.slice(0, 14),
                                  value: val.qty,
                                  secondaryValue: val.orders,
                                }));
                              })()}
                              selectedIndex={salesSelectedPoint}
                              onSelectBar={(idx) => setSalesSelectedPoint((p) => (p === idx ? null : idx))}
                              primaryLabel="Total Fase"
                              secondaryLabel="Jumlah SPK"
                              primaryColor="#9A6B3F"
                              secondaryColor="#2B2620"
                            />
                          )}
                        </div>
                      </div>

                      <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2`}>
                        <h3 className="text-xs font-bold">
                          Riwayat Kontrak {activeB2bCompany.ptName} ({activeB2bCompany.orders.length})
                        </h3>
                        {activeB2bCompany.orders.length === 0 ? (
                          <p className={`text-[11px] ${t.textSec}`}>
                            {activeB2bCompany.isCustomer
                              ? 'Belum ada kontrak pada rentang waktu ini.'
                              : `Prospek ${activeB2bCompany.prospectStatus} · Estimasi proyek ${formatIdr(activeB2bCompany.estimatedValueIdr)}.`}
                          </p>
                        ) : (
                          <div className="space-y-1.5">
                            {activeB2bCompany.orders.map((ord) => (
                              <div
                                key={ord.id}
                                className={`p-2.5 rounded-xl border ${t.border} ${t.surfaceVar} flex items-center justify-between gap-2 text-xs`}
                              >
                                <div className="min-w-0">
                                  <p className={`font-mono font-bold ${t.primary}`}>
                                    {ord.orderNumber} · {ord.paymentStatus}
                                  </p>
                                  <p className="font-semibold truncate">
                                    {ord.qty}x {ord.productName}
                                  </p>
                                  <p className={`text-[10px] ${t.textSec}`}>
                                    {ord.orderDate} • dicatat oleh {ord.createdBy}
                                  </p>
                                </div>
                                <span className="font-mono font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400 shrink-0">
                                  Net {formatIdr(ord.netAmountIdr)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <div className={`glass-card p-3 rounded-2xl border ${t.border}`}>
                          <span className={`text-[10px] font-semibold ${t.textSec}`}>
                            Klien Resmi
                          </span>
                          <p className="text-base font-extrabold font-mono text-emerald-700 dark:text-emerald-400 mt-1">
                            {purchaseInsights.b2b.summary.totalApprovedClients} PT
                          </p>
                          <p className={`text-[10px] ${t.textSec}`}>
                            {purchaseInsights.b2b.summary.totalProspects} prospek aktif
                          </p>
                        </div>
                        <div className={`glass-card p-3 rounded-2xl border ${t.border}`}>
                          <span className={`text-[10px] font-semibold ${t.textSec}`}>
                            Total Kontrak
                          </span>
                          <p className="text-base font-extrabold font-mono mt-1">
                            {purchaseInsights.b2b.summary.totalB2bOrders}x kontrak
                          </p>
                          <p className={`text-[10px] ${t.textSec}`}>
                            {purchaseInsights.b2b.summary.totalUnits} fase konsultansi
                          </p>
                        </div>
                        <div className={`glass-card p-3 rounded-2xl border ${t.border}`}>
                          <span className={`text-[10px] font-semibold ${t.textSec}`}>
                            Total Nilai Net
                          </span>
                          <p className={`text-sm font-extrabold font-mono mt-1 ${t.primary}`}>
                            {formatIdr(purchaseInsights.b2b.summary.totalNetIdr)}
                          </p>
                          <p className={`text-[10px] font-mono ${t.textSec}`}>
                            Bruto: {formatIdr(purchaseInsights.b2b.summary.totalGrossIdr)}
                          </p>
                        </div>
                        <div className={`glass-card p-3 rounded-2xl border ${t.border}`}>
                          <span className={`text-[10px] font-semibold ${t.textSec}`}>
                            Total Hemat Retainer
                          </span>
                          <p className="text-sm font-extrabold font-mono text-emerald-700 dark:text-emerald-400 mt-1">
                            {formatIdr(purchaseInsights.b2b.summary.totalDiscountSavedIdr)}
                          </p>
                          <p className={`text-[10px] ${t.textSec}`}>
                            {purchaseInsights.b2b.summary.paidOrTerminOrders} kontrak Lunas/Termin
                          </p>
                        </div>
                      </div>

                      <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
                        <h3 className="text-xs font-bold">
                          Frekuensi Kontrak Klien (Klik batang untuk lihat grafik mandiri)
                        </h3>
                        {purchaseInsights.b2b.companies.filter((c) => c.isCustomer).length === 0 ? (
                          <ChartEmptyState t={t} message="Belum ada klien resmi tercatat." />
                        ) : (
                          <TremorBarChart
                            t={t}
                            data={purchaseInsights.b2b.companies
                              .filter((c) => c.isCustomer)
                              .slice(0, 10)
                              .map((c) => ({
                                label: c.ptName.replace(/^(PT|CV|RS)\s+/i, '').slice(0, 11),
                                value: c.orderCount,
                                secondaryValue: c.totalUnits,
                              }))}
                            selectedIndex={salesSelectedPoint}
                            onSelectBar={(idx) => {
                              const clients = purchaseInsights.b2b.companies.filter((c) => c.isCustomer);
                              if (clients[idx]) {
                                setSelectedB2bCompanyId(clients[idx].companyId);
                                setSalesSelectedPoint(null);
                              }
                            }}
                            primaryLabel="Frekuensi Kontrak (kali)"
                            secondaryLabel="Total Fase"
                            primaryColor="#9A6B3F"
                            secondaryColor="#2B2620"
                          />
                        )}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
                          <h3 className="text-xs font-bold">Tren Kontrak Net ({purchaseInsights.rangeLabel})</h3>
                          <TremorLineChart
                            t={t}
                            data={purchaseInsights.b2b.trendSeries.map((pt) => ({
                              label: pt.label,
                              value: pt.netRevenue,
                              secondaryValue: pt.ordersCount,
                            }))}
                            selectedIndex={salesSelectedPoint}
                            onSelectPoint={(idx) => setSalesSelectedPoint((p) => (p === idx ? null : idx))}
                            primaryLabel="Nilai Net (IDR)"
                            secondaryLabel="Kontrak"
                            primaryColor="#9A6B3F"
                            secondaryColor="#C59B6D"
                            valueFormatter={formatIdr}
                          />
                        </div>

                        <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
                          <h3 className="text-xs font-bold">Porsi Kontrak per Perusahaan</h3>
                          <TremorDonutChart
                            t={t}
                            slices={purchaseInsights.b2b.companies
                              .filter((c) => c.totalNetIdr > 0)
                              .map((c, idx) => ({
                                key: String(c.companyId),
                                label: c.ptName,
                                value: c.totalNetIdr,
                                color: ['#9A6B3F', '#2B2620', '#C59B6D', '#6E685F', '#4A6B5D'][
                                  idx % 5
                                ],
                              }))}
                            centerLabel="Kontrak"
                            centerValue={String(purchaseInsights.b2b.summary.totalB2bOrders)}
                            selectedKey={salesSelectedSlice}
                            onSelectSlice={(k) => {
                              const cid = Number(k);
                              if (Number.isFinite(cid) && cid > 0) {
                                setSelectedB2bCompanyId(cid);
                                setSalesSelectedSlice(null);
                              } else {
                                setSalesSelectedSlice((p) => (p === k ? null : k));
                              }
                            }}
                          />
                        </div>
                      </div>
                    </>
                  )}
                </>
              ) : (
                <div className="space-y-3">
                  <div className={`glass-surface p-3 rounded-2xl border ${t.border} space-y-2`}>
                    <label className="glass-search w-full">
                      <Search className="w-3.5 h-3.5 opacity-75 shrink-0" />
                      <input
                        value={b2bSearch}
                        onChange={(e) => setB2bSearch(e.target.value)}
                        placeholder="Cari nama PT, brand, kota, atau penanggung jawab..."
                        className="glass-search__input"
                      />
                    </label>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: 'ALL', label: 'Semua Perusahaan' },
                          { id: 'CLIENT', label: 'Klien Resmi' },
                          { id: 'PROSPECT', label: 'Prospek' },
                        ] as const
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setB2bClientFilter(f.id)}
                          className={`py-1 px-2 rounded-lg text-[10px] font-bold border ${
                            b2bClientFilter === f.id
                              ? 'bg-[#2B2620] text-[#FAF8F4] border-[#9A6B3F]'
                              : `${t.border} ${t.surfaceVar} ${t.textSec}`
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {activeB2bCompany && (
                    <div className={`glass-card p-3.5 rounded-2xl border border-[#9A6B3F] space-y-2.5 text-xs`}>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <button
                            type="button"
                            onClick={() => setSelectedB2bCompanyId(null)}
                            className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
                            title="Kembali"
                          >
                            <ArrowLeft className="w-4 h-4" />
                          </button>
                          <div className="min-w-0">
                            <h4 className="text-sm font-extrabold truncate">
                              {activeB2bCompany.ptName}
                            </h4>
                            <p className={`text-[10px] ${t.textSec}`}>
                              {activeB2bCompany.industry} • {activeB2bCompany.city} • Staff:{' '}
                              {activeB2bCompany.assignedStaff}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedB2bCompanyId(null)}
                          className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <div className={`p-2 rounded-xl border ${t.border} ${t.surfaceVar}`}>
                          <p className={`text-[10px] ${t.textSec}`}>Status &amp; Tgl Disetujui</p>
                          <p className="font-bold text-emerald-700 dark:text-emerald-400">
                            {activeB2bCompany.isCustomer
                              ? activeB2bCompany.approvedAt || activeB2bCompany.convertedAt || 'Resmi'
                              : `Prospek (${activeB2bCompany.prospectStatus})`}
                          </p>
                        </div>
                        <div className={`p-2 rounded-xl border ${t.border} ${t.surfaceVar}`}>
                          <p className={`text-[10px] ${t.textSec}`}>Frekuensi Kontrak</p>
                          <p className="font-mono font-extrabold">
                            {activeB2bCompany.orderCount} kali ({activeB2bCompany.totalUnits} fase)
                          </p>
                        </div>
                        <div className={`p-2 rounded-xl border ${t.border} ${t.surfaceVar}`}>
                          <p className={`text-[10px] ${t.textSec}`}>Total Nilai Net</p>
                          <p className={`font-mono font-extrabold ${t.primary}`}>
                            {formatIdr(activeB2bCompany.totalNetIdr)}
                          </p>
                        </div>
                        <div className={`p-2 rounded-xl border ${t.border} ${t.surfaceVar}`}>
                          <p className={`text-[10px] ${t.textSec}`}>Hemat Diskon</p>
                          <p className="font-mono font-extrabold text-emerald-700 dark:text-emerald-400">
                            {formatIdr(activeB2bCompany.totalDiscountSavedIdr)}
                          </p>
                        </div>
                      </div>

                      <div className={`p-2.5 rounded-xl border ${t.border} ${t.surfaceVar} space-y-2`}>
                        <p className="text-[11px] font-bold">
                          Grafik Kontrak Mandiri: {activeB2bCompany.ptName}
                        </p>
                        <TremorLineChart
                          t={t}
                          data={(activeB2bCompany.trendSeries || []).map((pt) => ({
                            label: pt.label,
                            value: pt.netRevenue,
                            secondaryValue: pt.ordersCount,
                          }))}
                          selectedIndex={salesSelectedPoint}
                          onSelectPoint={(idx) => setSalesSelectedPoint((p) => (p === idx ? null : idx))}
                          primaryLabel="Nilai Net (IDR)"
                          secondaryLabel="Kontrak"
                          primaryColor="#9A6B3F"
                          secondaryColor="#C59B6D"
                          valueFormatter={formatIdr}
                        />
                      </div>

                      <div className="space-y-1.5 max-h-64 overflow-y-auto pr-0.5">
                        {!activeB2bCompany.isCustomer ? (
                          <p className="text-[11px] text-amber-700 dark:text-amber-400">
                            Perusahaan ini masih berstatus Prospek sehingga belum memiliki
                            riwayat kontrak resmi.
                          </p>
                        ) : activeB2bCompany.orders.length === 0 ? (
                          <p className={`text-[11px] ${t.textSec}`}>
                            Belum ada kontrak tercatat pada periode ini.
                          </p>
                        ) : (
                          activeB2bCompany.orders.map((ord) => (
                            <div
                              key={ord.id}
                              className={`p-2.5 rounded-xl border ${t.border} ${t.surfaceVar} space-y-1`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className={`font-mono font-bold ${t.primary}`}>
                                  {ord.orderNumber}
                                </span>
                                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 text-[9.5px] font-bold">
                                  {ord.paymentStatus}
                                </span>
                              </div>
                              <p className="font-semibold">
                                {ord.qty}x {ord.productName}
                              </p>
                              <div className={`flex justify-between text-[10px] ${t.textSec}`}>
                                <span>
                                  {ord.orderDate} • dicatat oleh {ord.createdBy}
                                </span>
                                <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                                  Net {formatIdr(ord.netAmountIdr)}
                                </span>
                              </div>
                              {ord.notes && (
                                <p className={`text-[10px] italic ${t.textSec}`}>{ord.notes}</p>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    {filteredB2bCompanies.length === 0 ? (
                      <ChartEmptyState
                        t={t}
                        message="Tidak ada perusahaan yang cocok dengan filter."
                      />
                    ) : (
                      filteredB2bCompanies.map((comp) => (
                        <button
                          key={comp.companyId}
                          type="button"
                          onClick={() => setSelectedB2bCompanyId(comp.companyId)}
                          className={`w-full text-left glass-card p-3 rounded-2xl border transition-colors ${
                            selectedB2bCompanyId === comp.companyId
                              ? 'border-[#9A6B3F]'
                              : t.border
                          } flex items-center justify-between gap-2 text-xs`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="font-extrabold truncate">{comp.ptName}</p>
                              <span
                                className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold ${
                                  comp.isCustomer
                                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                                    : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                                }`}
                              >
                                {comp.isCustomer
                                  ? `B2B · ${comp.loyaltyTier || 'Reguler'} (${comp.loyaltyDiscountPercent ?? 0}%)`
                                  : comp.prospectStatus}
                              </span>
                            </div>
                            <p className={`text-[10px] truncate ${t.textSec}`}>
                              {comp.city} •{' '}
                              {comp.isCustomer
                                ? `Disetujui: ${comp.approvedAt || comp.convertedAt || '-'}`
                                : `Staff: ${comp.assignedStaff}`}
                            </p>
                            {comp.isCustomer && (
                              <p className={`text-[10px] font-semibold mt-0.5 ${t.primary}`}>
                                Pembelian selesai: {comp.completedPurchaseCount ?? comp.orderCount}x · Diskon {comp.loyaltyDiscountPercent ?? 0}%
                              </p>
                            )}
                          </div>
                          <div className="text-right font-mono shrink-0">
                            <p className={`font-extrabold ${t.primary}`}>
                              {formatIdr(comp.totalNetIdr)}
                            </p>
                            <p className={`text-[10px] ${t.textSec}`}>
                              {comp.lastOrderDate !== '-' ? comp.lastOrderDate : 'Belum kontrak'}
                            </p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* FUNCTION 2: PENGELOLAAN AKUN TIM INTERNAL (A, S, C, G, F & BARU)      */}
      {/* ===================================================================== */}
      {activeSection === 'employees' && (
        <div className="space-y-3.5">
          <div className={`glass-surface p-3 rounded-2xl border ${t.border} space-y-2.5`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold">Daftar Akun Tim Internal ({employees.length})</h3>
                <p className={`text-[10px] ${t.textSec}`}>
                  Setiap anggota tim memiliki ID, kredensial login, profil, dan data performa terpisah
                </p>
              </div>
              <button
                type="button"
                onClick={openCreateEmployee}
                className="px-3 py-1.5 rounded-xl bg-[#9A6B3F] text-[#FAF8F4] text-[11px] font-extrabold flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Tambah Karyawan
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <label className="glass-search flex-1">
                <Search className="w-3.5 h-3.5 opacity-75 shrink-0" />
                <input
                  value={empSearch}
                  onChange={(e) => setEmpSearch(e.target.value)}
                  placeholder="Cari username (A, S, C, G, F), nama, departemen..."
                  className="glass-search__input"
                />
              </label>
              <div className="flex gap-1 shrink-0">
                {(['ALL', 'Active', 'Inactive'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setEmpStatusFilter(st)}
                    className={`px-2.5 py-1.5 rounded-xl text-[10px] font-bold border whitespace-nowrap ${
                      empStatusFilter === st
                        ? 'bg-[#2B2620] text-[#FAF8F4] border-[#9A6B3F]'
                        : `${t.border} ${t.surfaceVar} ${t.textSec}`
                    }`}
                  >
                    {st === 'ALL' ? 'Semua' : st === 'Active' ? 'Aktif' : 'Nonaktif'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Create / Edit Employee Modal Card */}
          {showEmpForm && (
            <form
              onSubmit={handleSaveEmployee}
              className={`glass-card p-4 rounded-2xl border border-[#9A6B3F] space-y-3 text-xs`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => setShowEmpForm(false)}
                    className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
                    title="Kembali"
                    aria-label="Kembali"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <h4 className={`text-sm font-extrabold truncate ${t.primary}`}>
                    {editingEmp ? `Edit Akun Karyawan (${editingEmp.username})` : 'Buat Akun Tim Internal Baru'}
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => setShowEmpForm(false)}
                  className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
                  title="Kembali / Tutup"
                  aria-label="Kembali / Tutup"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <span className={`text-[10px] font-semibold ${t.textSec}`}>Username Login *</span>
                  <input
                    required
                    value={empUsername}
                    onChange={(e) => setEmpUsername(e.target.value)}
                    placeholder="Contoh: A, S, atau nama singkat"
                    className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                  />
                </label>
                <label className="space-y-1">
                  <span className={`text-[10px] font-semibold ${t.textSec}`}>Nama Lengkap *</span>
                  <input
                    required
                    value={empFullName}
                    onChange={(e) => setEmpFullName(e.target.value)}
                    placeholder="Nama lengkap karyawan"
                    className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                  />
                </label>
                <label className="space-y-1">
                  <span className={`text-[10px] font-semibold ${t.textSec}`}>Email</span>
                  <input
                    type="email"
                    value={empEmail}
                    onChange={(e) => setEmpEmail(e.target.value)}
                    placeholder="nama@ruangrupaproperti.id"
                    className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                  />
                </label>
                <label className="space-y-1">
                  <span className={`text-[10px] font-semibold ${t.textSec}`}>No. Telepon / WA</span>
                  <input
                    value={empPhone}
                    onChange={(e) => setEmpPhone(e.target.value)}
                    placeholder="08..."
                    className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                  />
                </label>
                <label className="space-y-1">
                  <span className={`text-[10px] font-semibold ${t.textSec}`}>Departemen</span>
                  <input
                    value={empDepartment}
                    onChange={(e) => setEmpDepartment(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                  />
                </label>
                <label className="space-y-1">
                  <span className={`text-[10px] font-semibold ${t.textSec}`}>Jabatan / Posisi</span>
                  <input
                    value={empPosition}
                    onChange={(e) => setEmpPosition(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                  />
                </label>
                <label className="space-y-1">
                  <span className={`text-[10px] font-semibold ${t.textSec}`}>
                    Target Tugas Bulanan
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={empTarget}
                    onChange={(e) => setEmpTarget(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} font-mono`}
                  />
                </label>
                {!editingEmp && (
                  <label className="space-y-1">
                    <span className={`text-[10px] font-semibold ${t.textSec}`}>
                      Kata Sandi Awal (min. 6 karakter) *
                    </span>
                    <input
                      required
                      type="password"
                      minLength={6}
                      value={empPassword}
                      onChange={(e) => setEmpPassword(e.target.value)}
                      placeholder="Minimal 6 karakter"
                      className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                    />
                  </label>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowEmpForm(false)}
                  className={`px-3.5 py-2 rounded-xl border ${t.border} text-xs font-semibold`}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#9A6B3F] text-[#FAF8F4] text-xs font-extrabold"
                >
                  {editingEmp ? 'Simpan Perubahan' : 'Buat Akun Karyawan'}
                </button>
              </div>
            </form>
          )}

          {/* Reset Password Modal Card */}
          {resetTargetEmp && (
            <form
              onSubmit={handleResetPasswordSubmit}
              className={`glass-card p-4 rounded-2xl border border-[#9A6B3F] space-y-2.5 text-xs`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setResetTargetEmp(null);
                      setResetNewPass('');
                    }}
                    className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
                    title="Kembali"
                    aria-label="Kembali"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <h4 className={`font-extrabold truncate ${t.primary}`}>
                    Atur Ulang Kata Sandi: {resetTargetEmp.username} ({resetTargetEmp.fullName})
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setResetTargetEmp(null);
                    setResetNewPass('');
                  }}
                  className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
                  title="Kembali / Tutup"
                  aria-label="Kembali / Tutup"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className={`text-[11px] ${t.textSec}`}>
                Menetapkan kata sandi baru akan membatalkan sesi login lama karyawan ini secara otomatis.
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="password"
                  required
                  minLength={6}
                  value={resetNewPass}
                  onChange={(e) => setResetNewPass(e.target.value)}
                  placeholder="Kata sandi baru (min. 6 karakter)..."
                  className={`flex-1 px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#9A6B3F] text-[#FAF8F4] font-extrabold whitespace-nowrap"
                >
                  Simpan Password Baru
                </button>
              </div>
            </form>
          )}

          {/* Employee List */}
          {employeesLoading ? (
            <div className={`p-6 rounded-2xl border ${t.border} text-center text-xs ${t.textSec}`}>
              Memuat daftar akun tim internal...
            </div>
          ) : filteredEmployees.length === 0 ? (
            <ChartEmptyState
              t={t}
              message="Tidak ada akun tim internal yang cocok dengan filter."
            />
          ) : (
            <div className="space-y-2">
              {filteredEmployees.map((emp) => (
                <div
                  key={emp.id}
                  className={`glass-card p-3.5 rounded-2xl border ${t.border} flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[#2B2620] text-[#E6C79C] font-mono font-extrabold text-sm flex items-center justify-center shrink-0">
                      {emp.username.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-extrabold">{emp.fullName}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold border ${
                            emp.status === 'Active'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-600/35'
                              : 'bg-red-500/15 text-red-700 dark:text-red-400 border-red-600/35'
                          }`}
                        >
                          {emp.status === 'Active' ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </div>
                      <p className={`text-[11px] font-mono tabular-nums ${t.primary}`}>
                        ID #{emp.id} · {emp.employeeCode} · Username: {emp.username}
                      </p>
                      <p className={`text-[10.5px] ${t.textSec}`}>
                        {emp.position} · {emp.department} · {emp.email} · Target:{' '}
                        <span className="font-mono tabular-nums">{emp.monthlyTaskTarget}</span> tugas/bln ·{' '}
                        {emp.hasPassword ? 'Password Terpasang' : 'Belum Set Password'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditEmployee(emp)}
                      className={`px-2.5 py-1.5 rounded-xl border ${t.border} ${t.surfaceVar} text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap`}
                    >
                      <Edit3 className="w-3 h-3" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setResetTargetEmp(emp);
                        setResetNewPass('');
                      }}
                      className={`px-2.5 py-1.5 rounded-xl border ${t.border} ${t.surfaceVar} ${t.primary} text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap`}
                    >
                      <KeyRound className="w-3 h-3" />
                      Reset Password
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleEmployeeStatus(emp)}
                      className={`px-2.5 py-1.5 rounded-xl border text-[10px] font-bold flex items-center gap-1 whitespace-nowrap ${
                        emp.status === 'Active'
                          ? 'border-red-600/35 text-red-700 dark:text-red-400 hover:bg-red-500/10'
                          : 'border-emerald-600/35 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10'
                      }`}
                    >
                      {emp.status === 'Active' ? (
                        <>
                          <UserX className="w-3 h-3" />
                          Nonaktifkan
                        </>
                      ) : (
                        <>
                          <UserCheck className="w-3 h-3" />
                          Aktifkan
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* FUNCTION 3: PERFORMA TIM INTERNAL (A, S, C, G, F & ANGGOTA LAIN)      */}
      {/* ===================================================================== */}
      {activeSection === 'performance' && (
        <div className="space-y-3.5">
          {/* Period & Employee Filter */}
          <div className={`glass-surface p-3 rounded-2xl border ${t.border} space-y-2.5`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${t.textSec}`}
              >
                <Activity className={`w-3.5 h-3.5 ${t.primary}`} />
                Filter Performa Karyawan
              </span>
              <div className="flex items-center gap-2">
                <span className={`text-[10px] font-mono tabular-nums ${t.primary}`}>
                  {perfData?.rangeLabel || 'Memuat...'}
                </span>
                <button
                  type="button"
                  onClick={() => void loadPerformance()}
                  className={`p-1 rounded-lg border ${t.border} hover:bg-black/5 dark:hover:bg-white/10`}
                  title="Muat ulang performa"
                >
                  <RefreshCw className={`w-3 h-3 ${perfLoading ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1">
              {(
                [
                  { id: '7d', label: '7 Hari' },
                  { id: '30d', label: '30 Hari' },
                  { id: '1y', label: '1 Tahun' },
                  { id: 'custom', label: 'Custom' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setPerfPeriod(item.id);
                    setPerfSelectedIdx(null);
                  }}
                  className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border whitespace-nowrap ${
                    perfPeriod === item.id
                      ? 'bg-[#2B2620] text-[#FAF8F4] border-[#9A6B3F]'
                      : `${t.border} ${t.surfaceVar} ${t.textSec}`
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {perfPeriod === 'custom' && (
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={perfCustomStart}
                  max={perfCustomEnd}
                  onChange={(e) => setPerfCustomStart(e.target.value)}
                  className={`px-2.5 py-1.5 rounded-xl border ${t.border} ${t.inputBg} text-[11px] font-mono`}
                />
                <input
                  type="date"
                  value={perfCustomEnd}
                  min={perfCustomStart}
                  onChange={(e) => setPerfCustomEnd(e.target.value)}
                  className={`px-2.5 py-1.5 rounded-xl border ${t.border} ${t.inputBg} text-[11px] font-mono`}
                />
              </div>
            )}

            {/* Employee Selector */}
            <div className="flex gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => setPerfEmployeeFilter('ALL')}
                className={`px-3 py-1 rounded-lg text-[10px] font-bold border whitespace-nowrap shrink-0 ${
                  perfEmployeeFilter === 'ALL'
                    ? 'bg-[#9A6B3F] text-[#FAF8F4] border-[#9A6B3F]'
                    : `${t.border} ${t.surfaceVar} ${t.textSec}`
                }`}
              >
                Semua Tim ({perfData?.employees.length || 5})
              </button>
              {(perfData?.employees || []).map((emp) => (
                <button
                  key={emp.employeeId}
                  type="button"
                  onClick={() => setPerfEmployeeFilter(emp.username)}
                  className={`px-3 py-1 rounded-lg text-[10px] font-bold border whitespace-nowrap shrink-0 ${
                    perfEmployeeFilter.toUpperCase() === emp.username.toUpperCase()
                      ? 'bg-[#9A6B3F] text-[#FAF8F4] border-[#9A6B3F]'
                      : `${t.border} ${t.surfaceVar} ${t.textSec}`
                  }`}
                >
                  {emp.username} · {emp.fullName}
                </button>
              ))}
            </div>
          </div>

          {perfData && (
            <>
              {/* Team Summary Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className={`glass-card p-3 rounded-2xl border ${t.border}`}>
                  <span className={`text-[10px] ${t.textSec}`}>Tugas Diselesaikan</span>
                  <p className="text-base font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
                    {perfData.summary.totalCompletedTasks}
                  </p>
                  <p className={`text-[10px] font-mono tabular-nums ${t.textSec}`}>
                    Periode lalu: {perfData.summary.prevTotalCompletedTasks}
                  </p>
                </div>

                <div className={`glass-card p-3 rounded-2xl border ${t.border}`}>
                  <span className={`text-[10px] ${t.textSec}`}>Masih Berjalan</span>
                  <p className="text-base font-extrabold font-mono tabular-nums text-amber-700 dark:text-amber-400 mt-1">
                    {perfData.summary.totalInProgressTasks}
                  </p>
                  <p className={`text-[10px] ${t.textSec}`}>Follow-up / Jadwal aktif</p>
                </div>

                <div className={`glass-card p-3 rounded-2xl border ${t.border}`}>
                  <span className={`text-[10px] ${t.textSec}`}>Belum Diselesaikan</span>
                  <p className="text-base font-extrabold font-mono tabular-nums text-red-700 dark:text-red-400 mt-1">
                    {perfData.summary.totalUnfinishedTasks}
                  </p>
                  <p className={`text-[10px] ${t.textSec}`}>Total pekerjaan terbuka</p>
                </div>

                <div className={`glass-card p-3 rounded-2xl border ${t.border}`}>
                  <span className={`text-[10px] ${t.textSec}`}>Penyelesaian & Target</span>
                  <p className={`text-base font-extrabold font-mono tabular-nums mt-1 ${t.primary}`}>
                    {perfData.summary.avgCompletionRatePct}%
                  </p>
                  <p className={`text-[10px] font-mono tabular-nums ${t.textSec}`}>
                    Target rata-rata: {perfData.summary.avgTargetAchievementPct}%
                  </p>
                </div>
              </div>

              {/* Overall Team Comparison Bar Chart */}
              <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
                <h3 className="text-xs font-bold">
                  Perbandingan Performa Antaranggota Tim (Bar Chart)
                </h3>
                <TremorBarChart
                  t={t}
                  data={visiblePerfEmployees.map((emp) => ({
                    label: emp.username,
                    value: emp.completedTasks,
                    secondaryValue: emp.unfinishedTasks,
                  }))}
                  selectedIndex={perfSelectedIdx}
                  onSelectBar={(idx) => setPerfSelectedIdx((p) => (p === idx ? null : idx))}
                  primaryLabel="Tugas Diselesaikan"
                  secondaryLabel="Belum Diselesaikan"
                  primaryColor="#15803D"
                  secondaryColor="#B45309"
                />
              </div>

              {/* Period Comparison Line Chart */}
              <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
                <h3 className="text-xs font-bold">
                  Tren Penyelesaian Tugas vs Periode Sebelumnya (Line Chart)
                </h3>
                <TremorLineChart
                  t={t}
                  data={perfData.trendSeries.map((pt) => ({
                    label: pt.label,
                    value: pt.completed,
                    secondaryValue: pt.prevCompleted,
                  }))}
                  selectedIndex={perfSelectedIdx}
                  onSelectPoint={(idx) => setPerfSelectedIdx((p) => (p === idx ? null : idx))}
                  primaryLabel="Selesai Periode Ini"
                  secondaryLabel="Selesai Periode Lalu"
                  primaryColor="#9A6B3F"
                  secondaryColor="#C59B6D"
                  secondaryDashed
                />
              </div>

              {/* Individual Employee Performance Cards & Activity Drilldown */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-bold">
                  Rincian Performa & Aktivitas Masing-Masing Karyawan
                </h3>
                {visiblePerfEmployees.map((emp) => {
                  const isExpanded = perfExpandedUsername === emp.username;
                  return (
                    <div
                      key={emp.employeeId}
                      className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-[#2B2620] text-[#E6C79C] font-mono font-extrabold text-xs flex items-center justify-center shrink-0">
                            {emp.username}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold truncate">
                              {emp.fullName} · {emp.employeeCode}
                            </p>
                            <p className={`text-[10px] ${t.textSec}`}>
                              {emp.position} · {emp.department} ·{' '}
                              {emp.status === 'Active' ? 'Aktif' : 'Nonaktif'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 font-mono tabular-nums text-xs shrink-0">
                          <div className="text-right">
                            <p className={`font-extrabold ${t.primary}`}>
                              {emp.completionRatePct}% selesai
                            </p>
                            <p className={`text-[10px] ${t.textSec}`}>
                              Target: {emp.targetAchievementPct}% ({emp.completedTasks}/
                              {emp.monthlyTaskTarget})
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setPerfExpandedUsername((curr) =>
                                curr === emp.username ? null : emp.username
                              )
                            }
                            className={`px-2.5 py-1 rounded-lg border ${t.border} ${t.surfaceVar} text-[10px] font-semibold whitespace-nowrap`}
                          >
                            {isExpanded ? 'Tutup Log' : `Aktivitas (${emp.activities.length})`}
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-4 gap-1.5 text-center font-mono tabular-nums text-[11px]">
                        <div className={`p-2 rounded-xl border ${t.border} ${t.surfaceVar}`}>
                          <span className={`block text-[9px] font-sans ${t.textSec}`}>
                            Selesai
                          </span>
                          <strong className="text-emerald-700 dark:text-emerald-400">{emp.completedTasks}</strong>
                        </div>
                        <div className={`p-2 rounded-xl border ${t.border} ${t.surfaceVar}`}>
                          <span className={`block text-[9px] font-sans ${t.textSec}`}>
                            Berjalan
                          </span>
                          <strong className="text-amber-700 dark:text-amber-400">{emp.inProgressTasks}</strong>
                        </div>
                        <div className={`p-2 rounded-xl border ${t.border} ${t.surfaceVar}`}>
                          <span className={`block text-[9px] font-sans ${t.textSec}`}>
                            Belum Selesai
                          </span>
                          <strong className="text-red-700 dark:text-red-400">{emp.unfinishedTasks}</strong>
                        </div>
                        <div className={`p-2 rounded-xl border ${t.border} ${t.surfaceVar}`}>
                          <span className={`block text-[9px] font-sans ${t.textSec}`}>
                            Produktivitas
                          </span>
                          <strong>{emp.productivityPerWeek}/mgg</strong>
                        </div>
                      </div>

                      {/* Target Progress Bar */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px] font-mono tabular-nums">
                          <span className={t.textSec}>
                            Pencapaian Target Kerja ({emp.completedTasks} / {emp.monthlyTaskTarget})
                          </span>
                          <span className={t.primary}>
                            Delta vs lalu: {emp.completedDelta >= 0 ? '+' : ''}
                            {emp.completedDelta}
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                          <div
                            className="h-full bg-[#9A6B3F] transition-all duration-300"
                            style={{ width: `${Math.min(100, emp.targetAchievementPct)}%` }}
                          />
                        </div>
                      </div>

                      {isExpanded && (
                        <div className={`pt-2 border-t border-black/10 dark:border-white/10 space-y-1.5`}>
                          {emp.activities.length === 0 ? (
                            <p className={`text-[11px] py-2 text-center ${t.textSec}`}>
                              Belum ada aktivitas pekerjaan tercatat di CRM untuk karyawan ini pada
                              periode yang dipilih.
                            </p>
                          ) : (
                            emp.activities.map((act) => (
                              <div
                                key={act.id}
                                className={`px-2.5 py-2 rounded-xl border ${t.border} ${t.surfaceVar} flex items-center justify-between gap-2 text-[11px]`}
                              >
                                <div className="min-w-0">
                                  <p className="font-semibold truncate">{act.title}</p>
                                  <p className={`text-[10px] truncate ${t.textSec}`}>
                                    {act.source} · {act.dateLabel} · {act.detail}
                                  </p>
                                </div>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[9px] font-bold shrink-0 ${
                                    act.isCompleted
                                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                                      : act.isInProgress
                                      ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                                      : 'bg-red-500/15 text-red-700 dark:text-red-400'
                                  }`}
                                >
                                  {act.statusLabel}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* FUNCTION 4: MASUKAN ANONIM UNTUK PERUSAHAAN                           */}
      {/* ===================================================================== */}
      {activeSection === 'feedback' && (
        <div className="space-y-3.5">
          <div
            className={`p-3 rounded-2xl border border-emerald-600/35 bg-emerald-500/10 flex items-start gap-2.5 text-xs`}
          >
            <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-emerald-800 dark:text-emerald-300">
                Kotak Masuk Masukan Anonim Perusahaan
              </p>
              <p className={`text-[11px] ${t.textSec}`}>
                Identitas pengirim tidak pernah disimpan atau ditampilkan. Anda dapat meninjau isi
                pesan, mengubah status penanganan (Baru, Diproses, Selesai), dan mencatat tindak
                lanjut.
              </p>
            </div>
          </div>

          <div className={`glass-surface p-3 rounded-2xl border ${t.border} space-y-2.5`}>
            <div className="flex flex-col sm:flex-row gap-2">
              <label className="glass-search flex-1">
                <Search className="w-3.5 h-3.5 opacity-75 shrink-0" />
                <input
                  value={fbSearch}
                  onChange={(e) => setFbSearch(e.target.value)}
                  placeholder="Cari judul, kategori, atau isi pesan..."
                  className="glass-search__input"
                />
              </label>
              <select
                value={fbCategoryFilter}
                onChange={(e) => setFbCategoryFilter(e.target.value)}
                className={`px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs`}
              >
                <option value="ALL">Semua Kategori</option>
                {ANONYMOUS_FEEDBACK_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex gap-1 overflow-x-auto">
                {(['ALL', ...ANONYMOUS_FEEDBACK_STATUSES] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setFbStatusFilter(st)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border whitespace-nowrap ${
                      fbStatusFilter === st
                        ? 'bg-[#2B2620] text-[#FAF8F4] border-[#9A6B3F]'
                        : `${t.border} ${t.surfaceVar} ${t.textSec}`
                    }`}
                  >
                    {st === 'ALL' ? 'Semua Status' : st}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void loadFeedback()}
                className={`p-1.5 rounded-lg border ${t.border} hover:bg-black/5 dark:hover:bg-white/10 shrink-0`}
                title="Muat ulang masukan"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${feedbackLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {selectedFeedback && (
            <form
              onSubmit={handleSaveFeedbackFollowUp}
              className={`glass-card p-4 rounded-2xl border border-[#9A6B3F] space-y-3 text-xs`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => setSelectedFeedbackId(null)}
                    className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 shrink-0 mt-0.5"
                    title="Kembali"
                    aria-label="Kembali"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="min-w-0">
                    <p className={`text-[10px] font-mono tabular-nums ${t.primary}`}>
                      {selectedFeedback.id} · {selectedFeedback.category} ·{' '}
                      {selectedFeedback.createdAt}
                    </p>
                    <h4 className="text-sm font-extrabold mt-0.5">{selectedFeedback.title}</h4>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedFeedbackId(null)}
                  className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
                  title="Kembali / Tutup"
                  aria-label="Kembali / Tutup"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar} leading-relaxed`}>
                {selectedFeedback.message}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <label className="space-y-1">
                  <span className={`text-[10px] font-semibold ${t.textSec}`}>Ubah Status</span>
                  <select
                    value={editFbStatus}
                    onChange={(e) => setEditFbStatus(e.target.value as AnonymousFeedbackStatus)}
                    className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                  >
                    {ANONYMOUS_FEEDBACK_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 sm:col-span-2">
                  <span className={`text-[10px] font-semibold ${t.textSec}`}>
                    Catatan Tindak Lanjut Perusahaan
                  </span>
                  <input
                    value={editFbNote}
                    onChange={(e) => setEditFbNote(e.target.value)}
                    placeholder="Tulis rencana / hasil tindak lanjut..."
                    className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                  />
                </label>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedFeedbackId(null)}
                  className={`px-3.5 py-2 rounded-xl border ${t.border} text-xs font-semibold flex items-center gap-1`}
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Kembali
                </button>
                <button
                  type="submit"
                  disabled={savingFeedback}
                  className="px-4 py-2 rounded-xl bg-[#9A6B3F] text-[#FAF8F4] font-extrabold text-xs whitespace-nowrap disabled:opacity-50"
                >
                  {savingFeedback ? 'Menyimpan...' : 'Simpan Status & Tindak Lanjut'}
                </button>
              </div>

              {selectedFeedback.history.length > 0 && (
                <div className="pt-2 border-t border-black/10 dark:border-white/10 space-y-1">
                  <p className={`text-[10px] font-bold uppercase tracking-wider ${t.textSec}`}>
                    Riwayat Penanganan ({selectedFeedback.history.length})
                  </p>
                  {selectedFeedback.history.map((h, i) => (
                    <div
                      key={`${h.updatedAtMs}-${i}`}
                      className={`text-[10.5px] flex items-center justify-between gap-2 ${t.textSec}`}
                    >
                      <span className="truncate">
                        <strong className={t.text}>{h.status}</strong> · {h.note}
                      </span>
                      <span className="font-mono tabular-nums shrink-0">{h.updatedAt}</span>
                    </div>
                  ))}
                </div>
              )}
            </form>
          )}

          {feedbackLoading ? (
            <div className={`p-6 rounded-2xl border ${t.border} text-center text-xs ${t.textSec}`}>
              Memuat daftar masukan anonim...
            </div>
          ) : feedbackList.length === 0 ? (
            <ChartEmptyState
              t={t}
              message="Belum ada masukan anonim dari tim internal pada filter ini."
            />
          ) : (
            <div className="space-y-2">
              {feedbackList.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleOpenFeedbackDetail(item)}
                  className={`w-full text-left glass-card p-3.5 rounded-2xl border transition-colors ${
                    selectedFeedbackId === item.id ? 'border-[#9A6B3F]' : t.border
                  } space-y-1.5`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-[10px] font-mono tabular-nums ${t.primary}`}>
                      {item.id} · {item.category} · {item.createdAt}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold border shrink-0 ${getFeedbackStatusStyle(
                        item.status
                      )}`}
                    >
                      {item.status}
                    </span>
                  </div>
                  <p className="text-xs font-extrabold">{item.title}</p>
                  <p className={`text-[11px] line-clamp-2 ${t.textSec}`}>{item.message}</p>
                  {item.followUpNote && (
                    <p className="text-[10px] text-emerald-700 dark:text-emerald-400">
                      Tindak lanjut: {item.followUpNote}
                    </p>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* FUNCTION 5: NOTIF KHUSUS PEKERJAAN (KETERLAMBATAN TIM PIC)            */}
      {/* ===================================================================== */}
      {activeSection === 'work_notifs' && (
        <div className="space-y-3.5">
          <div className="p-3 rounded-2xl border border-red-500/40 bg-red-500/10 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-red-800 dark:text-red-300">
                  Notif Khusus Pekerjaan — Keterlambatan Jadwal Tim Internal
                </p>
                <p className={`text-[11px] ${t.textSec}`}>
                  Setiap jadwal kerja Tim Internal yang melewati batas tanggal &amp; jam tanpa
                  diselesaikan otomatis masuk ke daftar pengawasan Admin.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {workNotifUnreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => void handleMarkAllWorkNotifsRead()}
                  className="px-2.5 py-1.5 rounded-xl bg-[#9A6B3F] text-[#FAF8F4] text-[10.5px] font-extrabold flex items-center gap-1"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  Tandai Semua Dibaca
                </button>
              )}
              <button
                type="button"
                onClick={() => void loadWorkNotifications()}
                className={`p-1.5 rounded-lg border ${t.border} hover:bg-black/5 dark:hover:bg-white/10`}
                title="Muat ulang notifikasi pekerjaan"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${workNotifLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className={`glass-card p-3 rounded-2xl border ${t.border}`}>
              <span className={`text-[10px] ${t.textSec}`}>Telat Aktif</span>
              <p className="text-base font-extrabold font-mono text-red-700 dark:text-red-400 mt-0.5">
                {workNotifOverdueCount}
              </p>
            </div>
            <div className={`glass-card p-3 rounded-2xl border ${t.border}`}>
              <span className={`text-[10px] ${t.textSec}`}>Belum Dibaca</span>
              <p className={`text-base font-extrabold font-mono mt-0.5 ${t.primary}`}>
                {workNotifUnreadCount}
              </p>
            </div>
            <div className={`glass-card p-3 rounded-2xl border ${t.border}`}>
              <span className={`text-[10px] ${t.textSec}`}>Sudah Selesai</span>
              <p className="text-base font-extrabold font-mono text-emerald-700 dark:text-emerald-400 mt-0.5">
                {workNotifications.filter((n) => n.isResolved).length}
              </p>
            </div>
          </div>

          <div className={`glass-surface p-3 rounded-2xl border ${t.border} space-y-2`}>
            <div className="flex gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => setWorkNotifPicFilter('ALL')}
                className={`px-2.5 py-1 rounded-full text-[10px] font-bold border shrink-0 ${
                  workNotifPicFilter === 'ALL'
                    ? 'bg-[#9A6B3F] text-[#FAF8F4] border-[#9A6B3F]'
                    : `${t.border} ${t.surfaceVar}`
                }`}
              >
                Semua Tim ({workNotifications.length})
              </button>
              {workNotifSummaryByPic.map((pic) => (
                <button
                  key={pic.picUsername}
                  type="button"
                  onClick={() => setWorkNotifPicFilter(pic.picUsername)}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold border shrink-0 flex items-center gap-1 ${
                    workNotifPicFilter.toUpperCase() === pic.picUsername.toUpperCase()
                      ? 'bg-[#2B2620] text-[#FAF8F4] border-[#9A6B3F]'
                      : `${t.border} ${t.surfaceVar}`
                  }`}
                >
                  <span>
                    Tim {pic.picUsername} ({pic.overdueCount})
                  </span>
                  {pic.unreadCount > 0 && (
                    <span className="px-1 rounded-full bg-red-600 text-white text-[8.5px]">
                      {pic.unreadCount}
                    </span>
                  )}
                </button>
              ))}
            </div>

            <div className="flex gap-1.5 overflow-x-auto">
              {(
                [
                  { id: 'ALL', label: 'Semua' },
                  { id: 'UNREAD', label: `Belum Dibaca (${workNotifUnreadCount})` },
                  { id: 'LATE', label: `Masih Telat (${workNotifOverdueCount})` },
                  { id: 'RESOLVED', label: 'Sudah Selesai' },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setWorkNotifStatusFilter(st.id)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border shrink-0 ${
                    workNotifStatusFilter === st.id
                      ? 'bg-[#2B2620] text-[#FAF8F4] border-[#9A6B3F]'
                      : `${t.border} ${t.surfaceVar} ${t.textSec}`
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          {workNotifLoading ? (
            <div className={`p-6 rounded-2xl border ${t.border} text-center text-xs ${t.textSec}`}>
              Memuat Notif Khusus Pekerjaan...
            </div>
          ) : filteredWorkNotifications.length === 0 ? (
            <ChartEmptyState
              t={t}
              message="Tidak ada notifikasi keterlambatan jadwal pada filter ini."
            />
          ) : (
            <div className="space-y-2">
              {filteredWorkNotifications.map((notif) => (
                <div
                  key={notif.id}
                  className={`glass-card p-3.5 rounded-2xl border ${
                    !notif.isResolved && !notif.isRead
                      ? 'border-red-500/60 bg-red-500/8'
                      : !notif.isResolved
                      ? 'border-amber-600/40'
                      : t.border
                  } space-y-2 text-xs`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-2 py-0.5 rounded bg-[#2B2620] text-[#E6C79C] font-mono text-[9.5px] font-extrabold">
                          Tim {notif.picUsername} · {notif.picFullName}
                        </span>
                        {!notif.isRead && (
                          <span className="px-1.5 py-0.5 rounded-full bg-red-600 text-white text-[8.5px] font-extrabold">
                            BARU
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-extrabold mt-1">
                        {notif.ptName} — {notif.activityTitle}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold shrink-0 ${
                        notif.isResolved
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                          : 'bg-red-500/15 text-red-700 dark:text-red-400 border border-red-500/40'
                      }`}
                    >
                      {notif.isResolved ? 'Diselesaikan' : notif.lateDurationLabel}
                    </span>
                  </div>

                  <p className={`text-[11px] ${t.textSec}`}>{notif.notes}</p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-black/10 dark:border-white/10 text-[10px]">
                    <span className={`font-mono ${t.textSec}`}>
                      {notif.scheduleCode} · Batas Waktu: {notif.dueDate} {notif.dueTime} WIB
                    </span>
                    <div className="flex items-center gap-1.5">
                      {!notif.isRead && (
                        <button
                          type="button"
                          onClick={() => void handleMarkWorkNotifRead(notif.id)}
                          className={`px-2.5 py-1 rounded-lg border ${t.border} ${t.surfaceVar} font-bold`}
                        >
                          Tandai Dibaca
                        </button>
                      )}
                      {!notif.isResolved && (
                        <button
                          type="button"
                          onClick={() => void handleResolveWorkSchedule(notif.scheduleId)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          Tandai Selesai
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
