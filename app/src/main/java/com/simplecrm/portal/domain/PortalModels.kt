package com.simplecrm.portal.domain

import com.simplecrm.portal.data.local.PaymentStatus
import com.simplecrm.portal.data.local.TransactionStatus
import kotlinx.serialization.Serializable

sealed class PortalResult<out T> {
    data class Success<T>(val data: T) : PortalResult<T>()
    data class Error(val message: String, val isRateLimited: Boolean = false) : PortalResult<Nothing>()
    data class Unauthorized(val message: String = "Sesi Anda telah berakhir. Silakan login kembali.") : PortalResult<Nothing>()
}

data class AuthenticatedCustomer(
    val userId: Long,
    val customerId: Long,
    val companyId: Long,
    val email: String,
    val fullName: String,
    val phone: String,
    val address: String,
    val role: String,
    val status: String,
    val registeredAt: Long
)

data class CompanyInfo(
    val id: Long,
    val name: String,
    val logoKey: String,
    val email: String,
    val phone: String,
    val address: String,
    val operatingHours: String,
    val latestAnnouncement: String,
    val announcementUpdatedAt: Long
)

data class StoreProduct(
    val id: Long,
    val sku: String,
    val name: String,
    val flavorVariant: String,
    val category: String,
    val packageSize: String,
    val description: String,
    val imageKey: String,
    val unitPrice: Double,
    val stock: Int,
    val isFeatured: Boolean,
    val promoActive: Boolean,
    val promoDiscountPercent: Int,
    val promoLabel: String,
    val isActive: Boolean,
    val createdAt: Long,
    val totalSoldCount: Int = 0
) {
    val isInStock: Boolean get() = stock > 0
    val hasValidPromo: Boolean get() = promoActive && promoDiscountPercent in 1..90
    val effectiveUnitPrice: Double
        get() = if (hasValidPromo) {
            kotlin.math.round(unitPrice * (100 - promoDiscountPercent) / 100.0)
        } else {
            unitPrice
        }
    val unitDiscountAmount: Double get() = (unitPrice - effectiveUnitPrice).coerceAtLeast(0.0)
}

data class CartItemDetail(
    val product: StoreProduct,
    val quantity: Int
) {
    val lineSubtotal: Double get() = product.unitPrice * quantity
    val lineDiscount: Double get() = product.unitDiscountAmount * quantity
    val lineEffectiveTotal: Double get() = product.effectiveUnitPrice * quantity
}

data class CheckoutLineRequest(
    val productId: Long,
    val quantity: Int
)

data class CheckoutFormRequest(
    val fullName: String,
    val email: String,
    val phone: String,
    val province: String,
    val city: String,
    val district: String,
    val postalCode: String,
    val fullAddress: String,
    val notes: String,
    val lines: List<CheckoutLineRequest>,
    val clearCartOnSuccess: Boolean
)

data class StoreOrderRecord(
    val id: Long,
    val orderNumber: String,
    val orderDate: Long,
    val customerId: Long,
    val customerName: String,
    val customerEmail: String,
    val customerPhone: String,
    val shippingProvince: String,
    val shippingCity: String,
    val shippingDistrict: String,
    val shippingPostalCode: String,
    val shippingAddress: String,
    val shippingTrackingInfo: String?,
    val customerNotes: String?,
    val subtotalAmount: Double,
    val shippingCost: Double,
    val discountAmount: Double,
    val totalAmount: Double,
    val paymentMethod: String,
    val paymentStatus: PaymentStatus,
    val paymentReference: String?,
    val paymentDeadlineEpochMs: Long,
    val paidAtEpochMs: Long?,
    val orderStatus: TransactionStatus,
    val items: List<PortalTransactionItem>
) {
    val isPaymentVerified: Boolean get() = paymentStatus == PaymentStatus.PAID
}

data class PaymentGatewayStatusInfo(
    val providerName: String,
    val isConfigured: Boolean,
    val availableMethods: List<String>,
    val statusNotice: String
)

data class PortalTransactionItem(
    val id: Long,
    val productId: Long,
    val productName: String,
    val quantity: Int,
    val unitPrice: Double,
    val lineTotal: Double
)

data class PortalTransactionSummary(
    val id: Long,
    val transactionNumber: String,
    val transactionDate: Long,
    val primaryProductName: String,
    val additionalItemsCount: Int,
    val totalQuantity: Int,
    val totalAmount: Double,
    val status: TransactionStatus,
    val paymentStatus: PaymentStatus = PaymentStatus.UNPAID
)

data class PortalTransactionDetail(
    val id: Long,
    val transactionNumber: String,
    val transactionDate: Long,
    val subtotalAmount: Double = 0.0,
    val shippingCost: Double = 0.0,
    val discountAmount: Double = 0.0,
    val totalAmount: Double,
    val status: TransactionStatus,
    val paymentStatus: PaymentStatus = PaymentStatus.UNPAID,
    val paymentMethod: String = "",
    val shippingAddress: String = "",
    val shippingTrackingInfo: String? = null,
    val customerNotes: String?,
    val items: List<PortalTransactionItem>
)

enum class DateRangeFilter(val label: String) {
    ALL("Semua Tanggal"),
    LAST_7_DAYS("7 Hari Terakhir"),
    LAST_30_DAYS("30 Hari Terakhir"),
    LAST_90_DAYS("90 Hari Terakhir")
}

data class TransactionQueryFilter(
    val searchQuery: String = "",
    val status: TransactionStatus? = null,
    val dateRange: DateRangeFilter = DateRangeFilter.ALL,
    val customStartEpochMs: Long? = null,
    val customEndEpochMs: Long? = null,
    val sortAscending: Boolean = false,
    val page: Int = 1,
    val pageSize: Int = 6
)

data class PaginatedTransactions(
    val items: List<PortalTransactionSummary>,
    val totalFilteredCount: Int,
    val totalAllCount: Int,
    val currentPage: Int,
    val totalPages: Int
)

data class PortalNotification(
    val id: Long,
    val eventType: String,
    val title: String,
    val message: String,
    val targetRoute: String,
    val referenceId: Long?,
    val isRead: Boolean,
    val createdAt: Long
)

data class PortalSupportMessage(
    val id: Long,
    val senderName: String,
    val senderEmail: String,
    val category: String,
    val subject: String,
    val message: String,
    val status: String,
    val createdAt: Long
)

data class SimulatedResetMail(
    val recipientEmailMasked: String,
    val token: String,
    val expiresAtEpochMs: Long
)

data class HomeDashboardData(
    val customer: AuthenticatedCustomer,
    val company: CompanyInfo,
    val totalTransactionsCount: Int,
    val latestTransaction: PortalTransactionSummary?,
    val recentNotifications: List<PortalNotification>,
    val unreadNotificationsCount: Int
)

sealed class AuthorizedSessionUser {
    abstract val userId: Long
    abstract val companyId: Long
    abstract val identifier: String
    abstract val role: String

    data class Customer(val profile: AuthenticatedCustomer) : AuthorizedSessionUser() {
        override val userId: Long get() = profile.userId
        override val companyId: Long get() = profile.companyId
        override val identifier: String get() = profile.email
        override val role: String get() = profile.role
    }

    data class InternalStaff(
        override val userId: Long,
        override val companyId: Long,
        override val identifier: String,
        override val role: String
    ) : AuthorizedSessionUser()

    data class Admin(
        override val userId: Long,
        override val companyId: Long,
        override val identifier: String,
        override val role: String
    ) : AuthorizedSessionUser()
}

data class StaffUserCustomerRecord(
    val userId: Long,
    val customerId: Long?,
    val identifier: String,
    val fullName: String,
    val phone: String,
    val address: String,
    val role: String,
    val status: String,
    val createdAt: Long
)

data class StaffTransactionRecord(
    val id: Long,
    val customerId: Long,
    val customerName: String,
    val customerEmail: String,
    val customerPhone: String,
    val transactionNumber: String,
    val transactionDate: Long,
    val subtotalAmount: Double,
    val shippingCost: Double,
    val discountAmount: Double,
    val totalAmount: Double,
    val status: TransactionStatus,
    val paymentStatus: PaymentStatus,
    val paymentMethod: String,
    val paymentReference: String?,
    val shippingAddressSummary: String,
    val shippingTrackingInfo: String?,
    val customerNotes: String?,
    val internalNotes: String?,
    val items: List<PortalTransactionItem>
)

data class StaffSupportTicketRecord(
    val id: Long,
    val customerId: Long,
    val senderName: String,
    val senderEmail: String,
    val category: String,
    val subject: String,
    val message: String,
    val status: String,
    val resolutionNote: String = "",
    val handledBy: String = "",
    val createdAt: Long
)

data class ProductCatalogItem(
    val id: Long,
    val sku: String,
    val name: String,
    val unitPrice: Double,
    val stock: Int = 0
)

enum class CrmWorkspaceMode(val title: String, val subtitle: String) {
    B2C("B2C – Consumer Management", "Pelanggan individu & pesanan Magnum Store"),
    B2B("B2B – Business Management", "Prospek perusahaan, PIC & mitra resmi")
}

enum class LoyaltyTier(val label: String, val minOrders: Int, val nextTierLabel: String?, val nextTierMinOrders: Int?) {
    MEMBER_BARU("Member Baru", 0, "Bronze", 1),
    BRONZE("Bronze", 1, "Silver", 11),
    SILVER("Silver", 11, "Gold", 31),
    GOLD("Gold", 31, null, null);

    companion object {
        fun fromPaidOrderCount(paidOrders: Int): LoyaltyTier = when {
            paidOrders >= 31 -> GOLD
            paidOrders >= 11 -> SILVER
            paidOrders >= 1 -> BRONZE
            else -> MEMBER_BARU
        }
    }
}

enum class B2cCustomerSegment(val label: String) {
    HIGH_VALUE("High Value"),
    LOYAL("Loyal"),
    REGULAR("Regular"),
    NEW("New"),
    INACTIVE("Inactive")
}

data class B2cCustomerActivityRecord(
    val id: Long,
    val customerId: Long,
    val activityType: String,
    val channel: String,
    val title: String,
    val description: String,
    val followUpAt: Long?,
    val isFollowUpDone: Boolean,
    val createdBy: String,
    val createdAt: Long
)

data class B2cProductPurchaseStat(
    val productName: String,
    val quantityPurchased: Int,
    val spendIdr: Double
)

data class B2cCustomerProfileRecord(
    val customerId: Long,
    val userId: Long?,
    val customerCode: String,
    val fullName: String,
    val email: String,
    val phone: String,
    val whatsapp: String,
    val address: String,
    val city: String,
    val category: String,
    val crmStatus: String,
    val internalNotes: String,
    val registeredAt: Long,
    val lastPurchaseAt: Long?,
    val paidOrderCount: Int,
    val totalOrderCount: Int,
    val totalSpendIdr: Double,
    val totalItemsPurchased: Int,
    val favoriteProduct: String,
    val averageOrderValueIdr: Double,
    val loyaltyTier: LoyaltyTier,
    val nextTierProgressFraction: Float,
    val ordersNeededForNextTier: Int,
    val segment: B2cCustomerSegment,
    val purchasedProducts: List<B2cProductPurchaseStat>,
    val recentOrders: List<StaffTransactionRecord>,
    val tickets: List<StaffSupportTicketRecord>,
    val activities: List<B2cCustomerActivityRecord>
)

data class B2cCityMetric(
    val city: String,
    val customerCount: Int,
    val salesIdr: Double
)

data class B2cDashboardMetrics(
    val totalCustomers: Int = 0,
    val newCustomers30d: Int = 0,
    val totalPaidOrders: Int = 0,
    val totalSalesIdr: Double = 0.0,
    val averageOrderValueIdr: Double = 0.0,
    val activeCustomersCount: Int = 0,
    val singleOrderOrNoRepeatCount: Int = 0,
    val memberBaruCount: Int = 0,
    val bronzeCount: Int = 0,
    val silverCount: Int = 0,
    val goldCount: Int = 0,
    val segmentCounts: Map<B2cCustomerSegment, Int> = emptyMap(),
    val topProducts: List<B2cProductPurchaseStat> = emptyList(),
    val topCities: List<B2cCityMetric> = emptyList()
)

data class B2bPicInput(
    val fullName: String,
    val jobTitle: String,
    val department: String,
    val whatsappPhone: String,
    val email: String,
    val relationshipNotes: String,
    val isPrimary: Boolean = false
)

data class B2bPicRecord(
    val id: Long,
    val b2bCompanyId: Long,
    val fullName: String,
    val jobTitle: String,
    val department: String,
    val whatsappPhone: String,
    val email: String,
    val relationshipNotes: String,
    val isPrimary: Boolean,
    val createdAt: Long
)

data class B2bActivityRecord(
    val id: Long,
    val b2bCompanyId: Long,
    val activityType: String,
    val channel: String,
    val summary: String,
    val detail: String,
    val nextFollowUpAt: Long?,
    val isFollowUpDone: Boolean,
    val createdBy: String,
    val createdAt: Long
)

data class B2bCompanyInput(
    val ptName: String,
    val brandName: String,
    val industry: String,
    val address: String,
    val city: String,
    val country: String,
    val website: String,
    val companyPhone: String,
    val companyEmail: String,
    val npwp: String,
    val companySize: String,
    val leadSource: String,
    val interestedProduct: String,
    val businessNeeds: String,
    val estimatedValueIdr: Double,
    val cooperationNotes: String,
    val assignedStaff: String,
    val prospectStatus: String,
    val initialCommunicationNote: String,
    val pics: List<B2bPicInput>
)

data class B2bCompanyRecord(
    val id: Long,
    val ptName: String,
    val brandName: String,
    val industry: String,
    val address: String,
    val city: String,
    val country: String,
    val website: String,
    val companyPhone: String,
    val companyEmail: String,
    val npwp: String,
    val companySize: String,
    val leadSource: String,
    val interestedProduct: String,
    val businessNeeds: String,
    val estimatedValueIdr: Double,
    val cooperationNotes: String,
    val assignedStaff: String,
    val prospectStatus: String,
    val lifecycleStage: String,
    val initialCommunicationNote: String,
    val isArchived: Boolean,
    val convertedAt: Long?,
    val convertedBy: String?,
    val createdAt: Long,
    val updatedAt: Long,
    val pics: List<B2bPicRecord>,
    val activities: List<B2bActivityRecord>
) {
    val isCustomer: Boolean get() = lifecycleStage == "Customer"
    val primaryPic: B2bPicRecord? get() = pics.firstOrNull { it.isPrimary } ?: pics.firstOrNull()
    val missingConversionFields: List<String>
        get() = buildList {
            if (ptName.isBlank()) add("Nama PT/Perusahaan")
            if (industry.isBlank()) add("Bidang Industri")
            if (address.isBlank()) add("Alamat Perusahaan")
            if (city.isBlank()) add("Kota")
            if (companyPhone.isBlank() && companyEmail.isBlank()) add("Telepon/Email Perusahaan")
            if (pics.isEmpty() || pics.none { it.fullName.isNotBlank() && it.whatsappPhone.isNotBlank() }) {
                add("Minimal 1 PIC lengkap (Nama & WhatsApp/Telp)")
            }
        }
}

data class B2bDashboardMetrics(
    val totalActiveProspects: Int = 0,
    val totalActiveCustomers: Int = 0,
    val archivedCount: Int = 0,
    val pipelineEstimatedValueIdr: Double = 0.0,
    val customerEstimatedValueIdr: Double = 0.0,
    val pendingFollowUpsCount: Int = 0,
    val statusCounts: Map<String, Int> = emptyMap()
)

@Serializable
data class B2bPicDraft(
    val fullName: String = "",
    val jobTitle: String = "",
    val department: String = "",
    val whatsappPhone: String = "",
    val email: String = "",
    val relationshipNotes: String = "",
    val isPrimary: Boolean = false
) {
    fun toPicInput(): B2bPicInput = B2bPicInput(
        fullName = fullName,
        jobTitle = jobTitle,
        department = department,
        whatsappPhone = whatsappPhone,
        email = email,
        relationshipNotes = relationshipNotes,
        isPrimary = isPrimary
    )

    fun hasContent(): Boolean = listOf(
        fullName, jobTitle, department, whatsappPhone, email, relationshipNotes
    ).any { it.isNotBlank() }
}

@Serializable
data class B2bAddCompanyDraft(
    val ptName: String = "",
    val brandName: String = "",
    val industry: String = "",
    val address: String = "",
    val city: String = "",
    val country: String = "Indonesia",
    val website: String = "",
    val companyPhone: String = "",
    val companyEmail: String = "",
    val npwp: String = "",
    val companySize: String = "",
    val leadSource: String = "Outbound Sales",
    val interestedProduct: String = "",
    val businessNeeds: String = "",
    val estimatedValueText: String = "",
    val cooperationNotes: String = "",
    val assignedStaff: String = "",
    val prospectStatus: String = "New Lead",
    val initialCommunicationNote: String = "",
    val pics: List<B2bPicDraft> = listOf(B2bPicDraft(isPrimary = true)),
    val updatedAtEpochMs: Long = 0L
) {
    fun hasMeaningfulContent(defaultStaffIdentifier: String = ""): Boolean {
        val textFieldsModified = listOf(
            ptName,
            brandName,
            industry,
            address,
            city,
            website,
            companyPhone,
            companyEmail,
            npwp,
            companySize,
            interestedProduct,
            businessNeeds,
            estimatedValueText,
            cooperationNotes,
            initialCommunicationNote
        ).any { it.isNotBlank() }
        val nonDefaultChoices = (country.isNotBlank() && country != "Indonesia") ||
            (leadSource.isNotBlank() && leadSource != "Outbound Sales") ||
            (prospectStatus.isNotBlank() && prospectStatus != "New Lead") ||
            (defaultStaffIdentifier.isNotBlank() && assignedStaff.isNotBlank() && assignedStaff != defaultStaffIdentifier)
        val picModified = pics.size > 1 || pics.any { it.hasContent() }
        return textFieldsModified || nonDefaultChoices || picModified
    }

    fun sameFormValuesAs(other: B2bAddCompanyDraft?): Boolean {
        if (other == null) return false
        return copy(updatedAtEpochMs = 0L) == other.copy(updatedAtEpochMs = 0L)
    }
}

