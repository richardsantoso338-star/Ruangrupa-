import {
  AdminEmployeePerformanceResponse,
  AdminPurchaseInsightsResponse,
  AdminSalesAnalyticsResponse,
  AnonymousFeedbackCategory,
  AnonymousFeedbackItem,
  AnonymousFeedbackStatus,
  AuthBootstrapStatus,
  AuthSessionUser,
  CustomerComplaintRecord,
  CustomerPortalResponse,
  CustomerSource,
  CustomerSurveyRecord,
  EarlyWarningHandlingStatus,
  EarlyWarningSeverity,
  EarlyWarningThresholdConfig,
  InternalEmployeeAccount,
  LoyaltyConfig,
  LoyaltyTier,
  RuangrupaCrmDatabase,
  SalesPeriodFilter,
  StoreOrder,
  StoreProduct,
  WebsiteEventType,
  WorkOverdueNotification,
  WorkScheduleItem,
} from '../types/crm';

// Session Bearer token lives ONLY in JS memory — never persisted to localStorage/sessionStorage
let memoryAuthToken: string | null = null;

export function setMemoryAuthToken(token: string | null): void {
  memoryAuthToken = token;
}

export function getMemoryAuthToken(): string | null {
  return memoryAuthToken;
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  requireAuthToken = false
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryAuthToken) {
    headers.set('Authorization', `Bearer ${memoryAuthToken}`);
  } else if (requireAuthToken) {
    throw new Error('Sesi autentikasi belum aktif.');
  }

  const res = await fetch(path, { credentials: 'same-origin', ...options, headers });
  const text = await res.text();
  let data: unknown = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }
  if (!res.ok) {
    const errPayload = data as { error?: string; code?: string };
    const err = new Error(errPayload?.error || `HTTP ${res.status}`) as Error & {
      status?: number;
      code?: string;
    };
    err.status = res.status;
    err.code = errPayload?.code;
    throw err;
  }
  return data as T;
}

export const apiClient = {
  getAuthStatus(): Promise<AuthBootstrapStatus> {
    return apiRequest<AuthBootstrapStatus>('/api/auth/status');
  },

  setupAdmin(payload: {
    adminPassword: string;
    initialEmployeePassword?: string;
  }): Promise<{ token: string; user: AuthSessionUser }> {
    return apiRequest('/api/auth/admin-setup', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  claimAccount(payload: {
    identifier: string;
    password: string;
  }): Promise<{ token: string; user: AuthSessionUser }> {
    return apiRequest('/api/auth/claim-account', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: {
    identifier: string;
    password: string;
  }): Promise<{ token: string; user: AuthSessionUser }> {
    return apiRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getMe(): Promise<{ token: string; user: AuthSessionUser }> {
    return apiRequest('/api/auth/me');
  },

  logout(allDevices = false): Promise<{ ok: boolean; revokedAllSessions?: boolean }> {
    return apiRequest('/api/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ allDevices }),
    });
  },

  // Customer Portal (Customer, Staff & Admin)
  getCustomerPortal(): Promise<CustomerPortalResponse> {
    return apiRequest('/api/customer/portal', {}, true);
  },

  recordCustomerEvent(payload: {
    eventType: WebsiteEventType;
    promoId?: number;
    productId?: number;
    utm_source?: string;
    utm_medium?: string;
    utm_campaign?: string;
  }): Promise<{ ok: boolean }> {
    return apiRequest(
      '/api/customer/events',
      { method: 'POST', body: JSON.stringify(payload) },
      true
    );
  },

  submitCustomerSurvey(payload: {
    csatScore: number;
    npsScore: number;
    cesScore: number;
    comment?: string;
  }): Promise<{ ok: boolean; record: CustomerSurveyRecord }> {
    return apiRequest(
      '/api/customer/surveys',
      { method: 'POST', body: JSON.stringify(payload) },
      true
    );
  },

  submitCustomerComplaint(payload: {
    category: string;
    description: string;
  }): Promise<{ ok: boolean; record: CustomerComplaintRecord }> {
    return apiRequest(
      '/api/customer/complaints',
      { method: 'POST', body: JSON.stringify(payload) },
      true
    );
  },

  createCustomerOrder(payload: {
    items: Array<{ productId: number; qty: number }>;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    address: string;
    city: string;
    notes?: string;
    paymentMethod: string;
    promoCode?: string;
  }): Promise<{ ok: boolean; order: StoreOrder; products: StoreProduct[] }> {
    return apiRequest(
      '/api/customer/orders',
      { method: 'POST', body: JSON.stringify(payload) },
      true
    );
  },

  payCustomerOrder(orderNumber: string): Promise<{ ok: boolean; order: StoreOrder }> {
    return apiRequest(
      `/api/customer/orders/${encodeURIComponent(orderNumber)}/pay`,
      { method: 'PATCH' },
      true
    );
  },

  // CRM Workspace (Staff & Admin)
  getInternalCrmDb(): Promise<{ db: RuangrupaCrmDatabase }> {
    return apiRequest('/api/internal/crm', {}, true);
  },

  syncInternalCrmDb(db: RuangrupaCrmDatabase): Promise<{ db: RuangrupaCrmDatabase }> {
    return apiRequest(
      '/api/internal/crm',
      { method: 'PUT', body: JSON.stringify({ db }) },
      true
    );
  },

  resetInternalCrmDb(): Promise<{ db: RuangrupaCrmDatabase }> {
    return apiRequest('/api/internal/reset', { method: 'POST' }, true);
  },

  submitAnonymousFeedback(payload: {
    title: string;
    category: AnonymousFeedbackCategory;
    message: string;
  }): Promise<{ ok: boolean; id: string; createdAt: string; status: string }> {
    return apiRequest(
      '/api/internal/feedback',
      { method: 'POST', body: JSON.stringify(payload) },
      true
    );
  },

  // CRM KPI & Modules APIs
  updateCompanySource(
    companyId: number,
    payload: {
      customerSource: CustomerSource;
      firstTouchAttribution?: string;
      lastTouchAttribution?: string;
      campaignName?: string;
      reason?: string;
    }
  ): Promise<{ ok: boolean; db: RuangrupaCrmDatabase }> {
    return apiRequest(
      `/api/crm/companies/${companyId}/source`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      true
    );
  },

  addMarketingCost(payload: {
    channel: CustomerSource;
    campaignName?: string;
    periodDate: string;
    amountIdr: number;
    notes?: string;
  }): Promise<{ ok: boolean; db: RuangrupaCrmDatabase }> {
    return apiRequest(
      '/api/crm/marketing-costs',
      { method: 'POST', body: JSON.stringify(payload) },
      true
    );
  },

  deleteMarketingCost(id: number): Promise<{ ok: boolean; db: RuangrupaCrmDatabase }> {
    return apiRequest(`/api/crm/marketing-costs/${id}`, { method: 'DELETE' }, true);
  },

  updateLoyaltyConfig(loyaltyConfig: LoyaltyConfig): Promise<{ ok: boolean; db: RuangrupaCrmDatabase }> {
    return apiRequest(
      '/api/crm/loyalty-config',
      { method: 'PUT', body: JSON.stringify({ loyaltyConfig }) },
      true
    );
  },

  approveGoldDiscount(
    companyId: number,
    approve: boolean
  ): Promise<{ ok: boolean; db: RuangrupaCrmDatabase }> {
    return apiRequest(
      `/api/crm/companies/${companyId}/approve-gold-discount`,
      { method: 'POST', body: JSON.stringify({ approve }) },
      true
    );
  },

  issueCoupon(payload: {
    code: string;
    title: string;
    kind: 'discount' | 'reward';
    targetTier: LoyaltyTier | 'ALL';
    companyId: number;
    discountPercent: number;
  }): Promise<{ ok: boolean; db: RuangrupaCrmDatabase }> {
    return apiRequest('/api/crm/coupons', { method: 'POST', body: JSON.stringify(payload) }, true);
  },

  redeemCoupon(
    couponId: number,
    orderNumber?: string
  ): Promise<{ ok: boolean; db: RuangrupaCrmDatabase }> {
    return apiRequest(
      `/api/crm/coupons/${couponId}/redeem`,
      { method: 'POST', body: JSON.stringify({ orderNumber }) },
      true
    );
  },

  createEmailCampaign(payload: {
    name: string;
    subject: string;
    targetSegment: LoyaltyTier | 'ALL' | 'PurchaseHistory';
    targetProductCategory?: string;
    recipientCompanyIds: number[];
    sentCount: number;
    failedCount: number;
    openedCount: number;
    clickedCount: number;
    respondedCount: number;
    unsubscribedCount: number;
    convertedCount: number;
    trackingSupported: boolean;
    notes?: string;
  }): Promise<{ ok: boolean; db: RuangrupaCrmDatabase }> {
    return apiRequest(
      '/api/crm/email-campaigns',
      { method: 'POST', body: JSON.stringify(payload) },
      true
    );
  },

  updateEmailCampaignMetrics(
    id: number,
    patch: Partial<{
      sentCount: number;
      failedCount: number;
      openedCount: number;
      clickedCount: number;
      respondedCount: number;
      unsubscribedCount: number;
      convertedCount: number;
      trackingSupported: boolean;
    }>
  ): Promise<{ ok: boolean; db: RuangrupaCrmDatabase }> {
    return apiRequest(
      `/api/crm/email-campaigns/${id}/metrics`,
      { method: 'PATCH', body: JSON.stringify(patch) },
      true
    );
  },

  createWebsitePromo(payload: {
    code: string;
    title: string;
    description?: string;
    targetTier: LoyaltyTier | 'ALL';
    discountPercent: number;
  }): Promise<{ ok: boolean; db: RuangrupaCrmDatabase }> {
    return apiRequest(
      '/api/crm/website-promos',
      { method: 'POST', body: JSON.stringify(payload) },
      true
    );
  },

  recordWebsiteEvent(payload: {
    eventType: WebsiteEventType;
    promoId?: number;
    productId?: number;
    companyId?: number;
    utm_source?: string;
    utm_medium?: string;
    utm_campaign?: string;
    linkedOrderNumber?: string;
  }): Promise<{ ok: boolean; db: RuangrupaCrmDatabase }> {
    return apiRequest(
      '/api/crm/website-events',
      { method: 'POST', body: JSON.stringify(payload) },
      true
    );
  },

  recordCustomerSurvey(payload: {
    companyId: number;
    csatScore: number;
    npsScore: number;
    cesScore: number;
    comment?: string;
    surveyDate?: string;
  }): Promise<{ ok: boolean; db: RuangrupaCrmDatabase }> {
    return apiRequest('/api/crm/surveys', { method: 'POST', body: JSON.stringify(payload) }, true);
  },

  createCustomerComplaint(payload: {
    companyId: number;
    category: string;
    description: string;
    assignedTo?: string;
  }): Promise<{ ok: boolean; db: RuangrupaCrmDatabase }> {
    return apiRequest(
      '/api/crm/complaints',
      { method: 'POST', body: JSON.stringify(payload) },
      true
    );
  },

  updateCustomerComplaintStatus(
    id: number,
    status: 'Terbuka' | 'Diproses' | 'Selesai'
  ): Promise<{ ok: boolean; db: RuangrupaCrmDatabase }> {
    return apiRequest(
      `/api/crm/complaints/${id}`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
      true
    );
  },

  updateEarlyWarningThresholds(
    thresholds: EarlyWarningThresholdConfig
  ): Promise<{ ok: boolean; db: RuangrupaCrmDatabase }> {
    return apiRequest(
      '/api/crm/early-warning/thresholds',
      { method: 'PUT', body: JSON.stringify({ thresholds }) },
      true
    );
  },

  updateEarlyWarningCase(payload: {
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
    handlingStatus: EarlyWarningHandlingStatus;
    handlingNotes: string;
  }): Promise<{ ok: boolean; db: RuangrupaCrmDatabase }> {
    return apiRequest(
      '/api/crm/early-warning/cases',
      { method: 'PATCH', body: JSON.stringify(payload) },
      true
    );
  },

  // Admin Executive APIs
  getAdminSales(params: {
    period: SalesPeriodFilter;
    start?: string;
    end?: string;
  }): Promise<AdminSalesAnalyticsResponse> {
    const qs = new URLSearchParams({ period: params.period });
    if (params.start) qs.set('start', params.start);
    if (params.end) qs.set('end', params.end);
    return apiRequest(`/api/admin/sales?${qs.toString()}`, {}, true);
  },

  getAdminPurchaseInsights(params: {
    period: SalesPeriodFilter;
    start?: string;
    end?: string;
  }): Promise<AdminPurchaseInsightsResponse> {
    const qs = new URLSearchParams({ period: params.period });
    if (params.start) qs.set('start', params.start);
    if (params.end) qs.set('end', params.end);
    return apiRequest(`/api/admin/purchase-insights?${qs.toString()}`, {}, true);
  },

  getAdminEmployees(): Promise<{ employees: InternalEmployeeAccount[] }> {
    return apiRequest('/api/admin/employees', {}, true);
  },

  createAdminEmployee(payload: {
    username: string;
    fullName: string;
    email?: string;
    phone?: string;
    department?: string;
    position?: string;
    monthlyTaskTarget?: number;
    password: string;
  }): Promise<{ employee: InternalEmployeeAccount }> {
    return apiRequest(
      '/api/admin/employees',
      { method: 'POST', body: JSON.stringify(payload) },
      true
    );
  },

  updateAdminEmployee(
    id: number,
    patch: Partial<{
      username: string;
      fullName: string;
      email: string;
      phone: string;
      department: string;
      position: string;
      monthlyTaskTarget: number;
      status: 'Active' | 'Inactive';
    }>
  ): Promise<{ employee: InternalEmployeeAccount }> {
    return apiRequest(
      `/api/admin/employees/${id}`,
      { method: 'PATCH', body: JSON.stringify(patch) },
      true
    );
  },

  resetAdminEmployeePassword(
    id: number,
    newPassword: string
  ): Promise<{ ok: boolean; username: string }> {
    return apiRequest(
      `/api/admin/employees/${id}/reset-password`,
      { method: 'POST', body: JSON.stringify({ newPassword }) },
      true
    );
  },

  getAdminPerformance(params: {
    period: '7d' | '30d' | '1y' | 'custom';
    start?: string;
    end?: string;
    employee?: string;
  }): Promise<AdminEmployeePerformanceResponse> {
    const qs = new URLSearchParams({ period: params.period });
    if (params.start) qs.set('start', params.start);
    if (params.end) qs.set('end', params.end);
    if (params.employee) qs.set('employee', params.employee);
    return apiRequest(`/api/admin/performance?${qs.toString()}`, {}, true);
  },

  getAdminFeedback(params?: {
    status?: string;
    category?: string;
    q?: string;
  }): Promise<{ items: AnonymousFeedbackItem[] }> {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.category) qs.set('category', params.category);
    if (params?.q) qs.set('q', params.q);
    return apiRequest(`/api/admin/feedback?${qs.toString()}`, {}, true);
  },

  updateAdminFeedback(
    id: string,
    payload: { status: AnonymousFeedbackStatus; followUpNote?: string }
  ): Promise<{ item: AnonymousFeedbackItem }> {
    return apiRequest(
      `/api/admin/feedback/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      true
    );
  },

  getAdminWorkNotifications(): Promise<{
    notifications: WorkOverdueNotification[];
    overdueCount: number;
    unreadCount: number;
    summaryByPic: Array<{
      picUsername: string;
      picFullName: string;
      overdueCount: number;
      unreadCount: number;
    }>;
  }> {
    return apiRequest('/api/admin/work-notifications', {}, true);
  },

  markWorkNotificationRead(id: number): Promise<{ notification: WorkOverdueNotification }> {
    return apiRequest(`/api/admin/work-notifications/${id}/read`, { method: 'POST' }, true);
  },

  markAllWorkNotificationsRead(): Promise<{ ok: boolean }> {
    return apiRequest('/api/admin/work-notifications/read-all', { method: 'POST' }, true);
  },

  resolveWorkScheduleFromAdmin(scheduleId: number): Promise<{
    schedule: WorkScheduleItem;
    notifications: WorkOverdueNotification[];
  }> {
    return apiRequest(`/api/admin/work-schedules/${scheduleId}/resolve`, { method: 'POST' }, true);
  },

  getGithubStatus(): Promise<{
    configured: boolean;
    owner: string;
    repo: string;
    defaultBranch: string;
    localFileCount: number;
  }> {
    return apiRequest('/api/github/status');
  },

  pushWorkspaceToGithub(payload: {
    branch: string;
    commitMessage: string;
  }): Promise<{
    ok: true;
    owner: string;
    repo: string;
    branch: string;
    commitSha: string;
    commitUrl: string;
    changedFilesCount: number;
    totalFilesScanned: number;
    changedPaths: string[];
  }> {
    return apiRequest('/api/github/push', {
      method: 'POST',
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
      body: JSON.stringify(payload),
    });
  },

  async downloadWorkspaceZip(): Promise<void> {
    const res = await fetch('/api/github/bundle', { credentials: 'same-origin' });
    if (!res.ok) {
      const text = await res.text();
      let msg = `HTTP ${res.status}`;
      try {
        const parsed = JSON.parse(text) as { error?: string };
        if (parsed.error) msg = parsed.error;
      } catch {
        // ignore parse error
      }
      const err = new Error(msg) as Error & { status?: number };
      err.status = res.status;
      throw err;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Ruangrupa-Living-CRM.zip';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },
};
