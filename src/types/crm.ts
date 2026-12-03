export type UserRole = 'guest' | 'customer' | 'staff' | 'admin';

export type B2bProspectStatus =
  | 'Interest'
  | 'Negosiasi'
  | 'Follow Up'
  | 'Approve'
  | 'Reject';

export const B2B_PROSPECT_STATUSES: B2bProspectStatus[] = [
  'Interest',
  'Negosiasi',
  'Follow Up',
  'Approve',
  'Reject',
];

export function normalizeB2bProspectStatus(status?: string): B2bProspectStatus {
  switch ((status || '').trim()) {
    case 'Interest':
    case 'New Lead':
    case 'Contacted':
    case 'Interested':
      return 'Interest';
    case 'Negosiasi':
    case 'Negotiation':
    case 'Quotation Sent':
      return 'Negosiasi';
    case 'Follow Up':
    case 'Follow-up':
      return 'Follow Up';
    case 'Approve':
    case 'Approved':
      return 'Approve';
    case 'Reject':
    case 'Rejected':
      return 'Reject';
    default:
      return 'Interest';
  }
}

export const CUSTOMER_SOURCES = [
  'Instagram',
  'TikTok',
  'Facebook',
  'Google',
  'WhatsApp',
  'Marketplace',
  'Rekomendasi Teman/Keluarga',
  'Datang Langsung ke Toko',
  'Lainnya',
  'Belum Diketahui',
] as const;

export type CustomerSource = (typeof CUSTOMER_SOURCES)[number];

export interface UtmParams {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  landingPath?: string;
  capturedAtMs?: number;
}

export interface CustomerSourceHistoryEntry {
  id: number;
  previousSource: string;
  nextSource: string;
  reason: string;
  editedBy: string;
  editedAt: string;
  editedAtMs: number;
}

/** Represents a Ruangrupa Living Furniture Product */
export interface StoreProduct {
  id: number;
  sku: string;
  modelName?: string;
  officialTitle?: string;
  officialUrl?: string;
  name: string;
  category: string;
  flavor: string;
  description: string;
  price: number;
  stock: number;
  isFeatured: boolean;
  totalSold: number;
  promoDiscount: number;
  promoLabel?: string;
  image: string;
}

export interface OrderItemLine {
  productId: number;
  name: string;
  qty: number;
  unitPrice: number;
  image?: string;
}

/** Storefront & B2B Order record */
export interface StoreOrder {
  orderNumber: string;
  customerId?: number;
  customerUsername?: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  address: string;
  city: string;
  notes: string;
  paymentMethod: string;
  paymentStatus: 'Lunas' | 'Termin' | 'Termin B2B' | 'Menunggu Pembayaran' | 'Dibatalkan';
  orderStatus: string;
  subtotalAmount?: number;
  discountCode?: string;
  discountAmount?: number;
  shippingFee?: number;
  totalAmount: number;
  items: OrderItemLine[];
  createdAt: string;
  createdAtMs?: number;
}

export interface B2bPic {
  id: number;
  fullName: string;
  jobTitle: string;
  department: string;
  whatsappPhone: string;
  email: string;
  relationshipNotes: string;
  isPrimary: boolean;
}

export interface B2bActivity {
  id: number;
  activityType: 'Communication' | 'Follow-up' | 'Note' | 'Audit';
  channel: string;
  summary: string;
  detail: string;
  nextFollowUpDate?: string;
  isFollowUpDone: boolean;
  createdBy: string;
  createdAt: string;
}

export interface B2bCompanyOrder {
  id: number;
  orderNumber: string;
  productId?: number;
  productName: string;
  qty: number;
  grossAmountIdr: number;
  discountPercent: number;
  discountFixedIdr: number;
  netAmountIdr: number;
  paymentStatus: 'Lunas' | 'Termin' | 'Termin B2B' | 'Menunggu Pembayaran' | 'Dibatalkan';
  orderDate: string; // YYYY-MM-DD
  orderDateMs: number;
  notes: string;
  couponCode?: string;
  rewardTitle?: string;
  loyaltyTierAtOrder?: LoyaltyTier;
  loyaltyDiscountApplied?: boolean;
  createdBy: string;
  createdAt: string;
}

export interface B2bCompany {
  id: number;
  ptName: string;
  brandName: string;
  industry: string;
  address: string;
  city: string;
  province?: string;
  country: string;
  website: string;
  companyPhone: string;
  companyEmail: string;
  npwp: string;
  companySize: string;
  leadSource: string;
  customerSource?: CustomerSource;
  firstTouchAttribution?: string;
  lastTouchAttribution?: string;
  campaignName?: string;
  utmParams?: UtmParams;
  sourceHistory?: CustomerSourceHistoryEntry[];
  loyaltyTier?: LoyaltyTier;
  loyaltyDiscountPercent?: number;
  completedPurchaseCount?: number;
  approvedGoldDiscount15?: boolean;
  approvedGoldDiscountBy?: string;
  approvedGoldDiscountAt?: string;
  interestedProduct: string;
  businessNeeds: string;
  estimatedValueIdr: number;
  discountPercent?: number;
  discountFixedIdr?: number;
  discountCode?: string;
  discountNote?: string;
  discountedValueIdr?: number;
  cooperationNotes: string;
  assignedStaff: string;
  prospectStatus: B2bProspectStatus;
  initialCommunicationNote: string;
  isCustomer: boolean;
  isArchived: boolean;
  approvedAt?: string;
  approvedAtMs?: number;
  convertedAt?: string;
  convertedBy?: string;
  createdAt: string;
  createdAtMs?: number;
  pics: B2bPic[];
  activities: B2bActivity[];
  orders?: B2bCompanyOrder[];
}

export interface B2bDiscountOffer {
  id: number;
  code: string;
  title: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  minOrderIdr: number;
  minQty: number;
  maxDiscountIdr?: number;
  targetScope: 'all' | 'company' | 'product';
  targetCompanyId?: number;
  targetCompanyName?: string;
  targetProductId?: number;
  targetProductName?: string;
  validUntil: string;
  notes?: string;
  isActive: boolean;
  createdBy: string;
  createdAt: string;
}

export interface B2bCompanyDraft {
  ptName: string;
  brandName: string;
  industry: string;
  address: string;
  city: string;
  province?: string;
  country: string;
  website: string;
  companyPhone: string;
  companyEmail: string;
  npwp: string;
  companySize: string;
  leadSource: string;
  customerSource?: CustomerSource;
  firstTouchAttribution?: string;
  lastTouchAttribution?: string;
  campaignName?: string;
  utmParams?: UtmParams;
  interestedProduct: string;
  businessNeeds: string;
  estimatedValueText: string;
  discountPercent?: number;
  discountFixedText?: string;
  discountCode?: string;
  discountNote?: string;
  cooperationNotes: string;
  assignedStaff: string;
  prospectStatus: B2bProspectStatus;
  initialCommunicationNote: string;
  pics: Omit<B2bPic, 'id'>[];
}

export interface RegisteredUser {
  id: number;
  employeeCode?: string;
  identifier: string;
  fullName: string;
  email: string;
  phone: string;
  password?: string;
  hasPassword?: boolean;
  role: 'customer' | 'staff' | 'admin';
  department?: string;
  position?: string;
  monthlyTaskTarget?: number;
  status: 'Active' | 'Inactive';
  createdAt?: string;
  updatedAt?: string;
}

export interface AuthSessionUser {
  id: number;
  employeeCode?: string;
  identifier: string;
  fullName: string;
  email: string;
  phone: string;
  role: 'customer' | 'staff' | 'admin';
  department?: string;
  position?: string;
  monthlyTaskTarget?: number;
  status: 'Active' | 'Inactive';
}

export interface AuthBootstrapStatus {
  adminConfigured: boolean;
  employeesNeedPassword: string[];
}

export interface InternalEmployeeAccount {
  id: number;
  employeeCode: string;
  username: string;
  fullName: string;
  email: string;
  phone: string;
  department: string;
  position: string;
  monthlyTaskTarget: number;
  status: 'Active' | 'Inactive';
  hasPassword: boolean;
  createdAt: string;
  updatedAt: string;
}

export type SalesPeriodFilter = 'all' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom';

export interface AdminSalesTrendPoint {
  label: string;
  revenue: number;
  prevRevenue: number;
  ordersCount: number;
  paidOrdersCount: number;
  unitsSold: number;
}

export interface AdminBestSellingProduct {
  productId: number;
  name: string;
  modelName?: string;
  category: string;
  unitsSold: number;
  revenue: number;
  currentStock: number;
}

export interface AdminSalesCompositionSlice {
  key: string;
  label: string;
  value: number;
  revenue: number;
  color: string;
}

export interface AdminSalesAnalyticsResponse {
  period: SalesPeriodFilter;
  rangeLabel: string;
  startMs: number;
  endMs: number;
  summary: {
    totalUnitsSold: number;
    totalRevenue: number;
    prevRevenue: number;
    revenueDeltaPct: number | null;
    totalOrders: number;
    paidOrders: number;
    pendingOrders: number;
    canceledOrders: number;
    bestSellingProductName: string;
    bestSellingUnits: number;
    dailySalesRevenue: number;
    dailyOrdersCount: number;
    weeklySalesRevenue: number;
    weeklyOrdersCount: number;
    monthlySalesRevenue: number;
    monthlyOrdersCount: number;
    yearlySalesRevenue: number;
    yearlyOrdersCount: number;
  };
  trendSeries: AdminSalesTrendPoint[];
  bestSellingProducts: AdminBestSellingProduct[];
  productCompositionSlices: AdminSalesCompositionSlice[];
  paymentCompositionSlices: AdminSalesCompositionSlice[];
  recentOrders: StoreOrder[];
}

export interface AdminB2bCompanyInsight {
  companyId: number;
  ptName: string;
  brandName: string;
  industry: string;
  city: string;
  assignedStaff: string;
  isCustomer: boolean;
  prospectStatus: string;
  loyaltyTier?: LoyaltyTier;
  loyaltyDiscountPercent?: number;
  completedPurchaseCount?: number;
  approvedAt?: string;
  convertedAt?: string;
  convertedBy?: string;
  estimatedValueIdr: number;
  orderCount: number;
  totalUnits: number;
  totalGrossIdr: number;
  totalNetIdr: number;
  totalDiscountSavedIdr: number;
  lastOrderDate: string;
  orders: B2bCompanyOrder[];
  trendSeries?: {
    label: string;
    netRevenue: number;
    ordersCount: number;
    unitsSold: number;
  }[];
}

export interface AdminPurchaseInsightsResponse {
  period: SalesPeriodFilter;
  rangeLabel: string;
  startMs: number;
  endMs: number;
  b2b: {
    summary: {
      totalApprovedClients: number;
      totalProspects: number;
      totalB2bOrders: number;
      paidOrTerminOrders: number;
      totalUnits: number;
      totalGrossIdr: number;
      totalNetIdr: number;
      totalDiscountSavedIdr: number;
    };
    trendSeries: {
      label: string;
      netRevenue: number;
      ordersCount: number;
      unitsSold: number;
    }[];
    companies: AdminB2bCompanyInsight[];
  };
}

export interface EmployeeActivityLogEntry {
  id: string;
  source: 'CRM' | 'Jadwal Tim' | 'B2B' | 'Jadwal PIC';
  title: string;
  detail: string;
  statusLabel: string;
  isCompleted: boolean;
  isInProgress: boolean;
  dateLabel: string;
  timestampMs: number;
}

export interface EmployeePerformanceMetric {
  employeeId: number;
  employeeCode: string;
  username: string;
  fullName: string;
  department: string;
  position: string;
  status: 'Active' | 'Inactive';
  monthlyTaskTarget: number;
  completedTasks: number;
  inProgressTasks: number;
  unfinishedTasks: number;
  overdueOrNewTasks: number;
  totalTasks: number;
  completionRatePct: number;
  targetAchievementPct: number;
  productivityPerWeek: number;
  activityTouchpoints: number;
  prevCompletedTasks: number;
  completedDelta: number;
  activities: EmployeeActivityLogEntry[];
}

export interface EmployeePerformanceTrendPoint {
  label: string;
  completed: number;
  inProgress: number;
  unfinished: number;
  prevCompleted: number;
}

export interface AdminEmployeePerformanceResponse {
  period: '7d' | '30d' | '1y' | 'custom';
  rangeLabel: string;
  startMs: number;
  endMs: number;
  selectedEmployee: string;
  summary: {
    totalEmployees: number;
    activeEmployees: number;
    totalCompletedTasks: number;
    totalInProgressTasks: number;
    totalUnfinishedTasks: number;
    avgCompletionRatePct: number;
    avgTargetAchievementPct: number;
    totalActivities: number;
    prevTotalCompletedTasks: number;
  };
  employees: EmployeePerformanceMetric[];
  trendSeries: EmployeePerformanceTrendPoint[];
}

export const ANONYMOUS_FEEDBACK_CATEGORIES = [
  'Kritik',
  'Saran',
  'Ide dan inovasi',
  'Fasilitas kerja',
  'Lingkungan kerja',
  'Pelayanan',
  'Lainnya',
] as const;

export type AnonymousFeedbackCategory = (typeof ANONYMOUS_FEEDBACK_CATEGORIES)[number];

export const ANONYMOUS_FEEDBACK_STATUSES = ['Baru', 'Diproses', 'Selesai'] as const;

export type AnonymousFeedbackStatus = (typeof ANONYMOUS_FEEDBACK_STATUSES)[number];

export interface AnonymousFeedbackHistoryEntry {
  status: AnonymousFeedbackStatus;
  note: string;
  updatedAt: string;
  updatedAtMs: number;
}

export interface AnonymousFeedbackItem {
  id: string;
  title: string;
  category: AnonymousFeedbackCategory;
  message: string;
  status: AnonymousFeedbackStatus;
  followUpNote: string;
  createdAt: string;
  createdAtMs: number;
  updatedAtMs: number;
  history: AnonymousFeedbackHistoryEntry[];
}

export interface WorkScheduleItem {
  id: number;
  scheduleCode: string;
  companyId: number;
  ptName: string;
  brandName?: string;
  industry: string;
  city: string;
  companyPicName?: string;
  companyPicPhone?: string;
  picUsername: string;
  picFullName: string;
  activityTitle: string;
  notes: string;
  scheduledDate: string;
  dueDate: string;
  dueTime: string;
  deadlineMs: number;
  status: 'Terjadwal' | 'Selesai';
  completedAt?: string;
  completedAtMs?: number | null;
  createdBy: string;
  createdAt: string;
  createdAtMs: number;
}

export interface WorkOverdueNotification {
  id: number;
  scheduleId: number;
  scheduleCode: string;
  companyId: number;
  ptName: string;
  picUsername: string;
  picFullName: string;
  activityTitle: string;
  notes: string;
  dueDate: string;
  dueTime: string;
  deadlineMs: number;
  lateDurationLabel: string;
  title: string;
  message: string;
  targetAudience: 'admin';
  isRead: boolean;
  isResolved: boolean;
  createdAt: string;
  createdAtMs: number;
}

export interface CompanySettings {
  companyName: string;
  email: string;
  whatsapp: string;
  address: string;
  announcement: string;
}

export type LoyaltyTier = 'Reguler' | 'Copper' | 'Silver' | 'Gold';

export interface LoyaltyTierRule {
  tier: LoyaltyTier;
  minPurchases: number;
  maxPurchases: number | null;
  discountPercent: number;
  benefitSummary: string;
}

export interface LoyaltyConfig {
  tierRules: LoyaltyTierRule[];
  updatedAt?: string;
  updatedBy?: string;
}

export interface CouponRedemptionRecord {
  id: number;
  code: string;
  title: string;
  kind: 'discount' | 'reward';
  targetTier: LoyaltyTier | 'ALL';
  companyId: number;
  ptName: string;
  discountPercent: number;
  status: 'Diterbitkan' | 'Digunakan' | 'Kedaluwarsa';
  requiresAdminApproval: boolean;
  approvedByAdmin?: string;
  approvedAt?: string;
  orderNumber?: string;
  issuedAt: string;
  issuedAtMs: number;
  redeemedAt?: string;
  redeemedAtMs?: number | null;
}

export interface MarketingCostRecord {
  id: number;
  channel: CustomerSource;
  campaignName: string;
  periodDate: string; // YYYY-MM-DD
  periodDateMs: number;
  amountIdr: number;
  notes: string;
  createdBy: string;
  createdAt: string;
}

export interface EmailCampaignRecord {
  id: number;
  campaignCode: string;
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
  notes: string;
  createdBy: string;
  sentAt: string;
  sentAtMs: number;
}

export interface WebsitePromoRecord {
  id: number;
  code: string;
  title: string;
  description: string;
  targetTier: LoyaltyTier | 'ALL';
  discountPercent: number;
  isActive: boolean;
  viewsCount: number;
  clicksCount: number;
  redemptionsCount: number;
  createdAt: string;
  createdAtMs: number;
}

export type WebsiteEventType =
  | 'promo_view'
  | 'promo_click'
  | 'product_view'
  | 'wishlist_add'
  | 'cart_add';

export interface WebsiteEngagementEvent {
  id: number;
  eventType: WebsiteEventType;
  promoId?: number;
  promoCode?: string;
  productId?: number;
  productName?: string;
  companyId?: number;
  ptName?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  linkedOrderNumber?: string;
  createdAt: string;
  createdAtMs: number;
}

export interface CustomerSurveyRecord {
  id: number;
  companyId: number;
  ptName: string;
  csatScore: number; // 1 - 5
  npsScore: number; // 0 - 10
  cesScore: number; // 1 - 5 (5 = sangat mudah)
  comment: string;
  surveyDate: string;
  surveyDateMs: number;
  createdBy: string;
}

export interface CustomerComplaintRecord {
  id: number;
  ticketCode: string;
  companyId: number;
  ptName: string;
  category: string;
  description: string;
  status: 'Terbuka' | 'Diproses' | 'Selesai';
  openedAt: string;
  openedAtMs: number;
  resolvedAt?: string;
  resolvedAtMs?: number | null;
  assignedTo: string;
}

export interface EarlyWarningThresholdConfig {
  furnitureInactivityDays: number;
  loyalInactivityDays: number;
  frequencyDropPct: number;
  retentionDropPct: number;
  emailOpenDropPct: number;
  complaintSpikePct: number;
  updatedAt?: string;
  updatedBy?: string;
}

export type EarlyWarningSeverity = 'Informasi' | 'Warning' | 'Critical';
export type EarlyWarningHandlingStatus = 'Baru' | 'Ditindaklanjuti' | 'Selesai' | 'Diabaikan';

export interface EarlyWarningCaseRecord {
  id: number;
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
  alertDate: string;
  alertDateMs: number;
  handlingStatus: EarlyWarningHandlingStatus;
  handlingNotes: string;
  updatedBy: string;
  updatedAtMs: number;
}

export interface MagnumCrmDatabase {
  products: StoreProduct[];
  orders: StoreOrder[];
  b2bCompanies: B2bCompany[];
  b2bDiscounts: B2bDiscountOffer[];
  workSchedules: WorkScheduleItem[];
  workNotifications: WorkOverdueNotification[];
  marketingCosts?: MarketingCostRecord[];
  loyaltyConfig?: LoyaltyConfig;
  couponRedemptions?: CouponRedemptionRecord[];
  emailCampaigns?: EmailCampaignRecord[];
  websitePromos?: WebsitePromoRecord[];
  websiteEngagementEvents?: WebsiteEngagementEvent[];
  customerSurveys?: CustomerSurveyRecord[];
  customerComplaints?: CustomerComplaintRecord[];
  earlyWarningThresholds?: EarlyWarningThresholdConfig;
  earlyWarningCases?: EarlyWarningCaseRecord[];
  users: RegisteredUser[];
  settings: CompanySettings;
  b2bDraft: B2bCompanyDraft | null;
}

export type RuangrupaCrmDatabase = MagnumCrmDatabase;

export interface CustomerPortalResponse {
  settings: CompanySettings;
  products: StoreProduct[];
  promos: WebsitePromoRecord[];
  myOrders: StoreOrder[];
  mySurveys: CustomerSurveyRecord[];
  myComplaints: CustomerComplaintRecord[];
  myWishlistProductIds: number[];
}

export interface ThemeTokens {
  bg: string;
  surface: string;
  surfaceVar: string;
  border: string;
  text: string;
  textSec: string;
  primary: string;
  primaryBg: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  inputBg: string;
}
