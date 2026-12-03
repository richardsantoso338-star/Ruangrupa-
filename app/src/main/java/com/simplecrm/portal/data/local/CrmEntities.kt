package com.simplecrm.portal.data.local

import androidx.room.ColumnInfo
import androidx.room.Entity
import androidx.room.ForeignKey
import androidx.room.Index
import androidx.room.PrimaryKey

object UserRole {
    const val CUSTOMER = "Customer"
    const val INTERNAL = "Internal"
    const val ADMIN = "Admin"
}

object AccountStatus {
    const val ACTIVE = "Active"
    const val SUSPENDED = "Suspended"
}

enum class TransactionStatus(val label: String) {
    PENDING("Pending"),
    PROCESSING("Processing"),
    SHIPPED("Shipped"),
    COMPLETED("Completed"),
    CANCELLED("Cancelled");

    companion object {
        fun fromString(raw: String): TransactionStatus {
            return entries.firstOrNull {
                it.label.equals(raw, ignoreCase = true) || it.name.equals(raw, ignoreCase = true)
            } ?: PENDING
        }
    }
}

enum class PaymentStatus(val label: String) {
    UNPAID("Belum Dibayar"),
    PENDING_VERIFICATION("Menunggu Verifikasi"),
    PAID("Terverifikasi / Lunas"),
    FAILED("Pembayaran Gagal"),
    EXPIRED("Kedaluwarsa");

    companion object {
        fun fromString(raw: String?): PaymentStatus {
            if (raw.isNullOrBlank()) return UNPAID
            return entries.firstOrNull {
                it.name.equals(raw, ignoreCase = true) || it.label.equals(raw, ignoreCase = true)
            } ?: UNPAID
        }
    }
}

object NotificationEventType {
    const val TRANSACTION_CREATED = "TRANSACTION_CREATED"
    const val TRANSACTION_STATUS_CHANGED = "TRANSACTION_STATUS_CHANGED"
    const val COMPANY_INFO = "COMPANY_INFO"
    const val SUPPORT_UPDATE = "SUPPORT_UPDATE"
}

object SupportCategories {
    val ALL = listOf(
        "Pertanyaan umum",
        "Transaksi",
        "Keluhan",
        "Bantuan akun",
        "Lainnya"
    )
}

object B2bProspectStatuses {
    const val NEW_LEAD = "New Lead"
    const val CONTACTED = "Contacted"
    const val INTERESTED = "Interested"
    const val NEGOTIATION = "Negotiation"
    const val QUOTATION_SENT = "Quotation Sent"
    const val FOLLOW_UP = "Follow-up"
    const val APPROVED = "Approved"
    const val REJECTED = "Rejected"

    val ALL = listOf(
        NEW_LEAD,
        CONTACTED,
        INTERESTED,
        NEGOTIATION,
        QUOTATION_SENT,
        FOLLOW_UP,
        APPROVED,
        REJECTED
    )
}

object B2bLifecycleStage {
    const val PROSPECT = "Prospect"
    const val CUSTOMER = "Customer"
}

object B2cSupportStatuses {
    val ALL = listOf(
        "Terkirim",
        "Baru",
        "Diproses",
        "Menunggu Pelanggan",
        "Selesai",
        "Ditutup"
    )
}

@Entity(tableName = "companies")
data class CompanyEntity(
    @PrimaryKey(autoGenerate = true)
    val id: Long = 0,
    val name: String,
    @ColumnInfo(name = "logo_key")
    val logoKey: String = "img_company_logo",
    val email: String,
    val phone: String,
    val address: String,
    @ColumnInfo(name = "operating_hours")
    val operatingHours: String,
    @ColumnInfo(name = "latest_announcement")
    val latestAnnouncement: String,
    @ColumnInfo(name = "announcement_updated_at")
    val announcementUpdatedAt: Long,
    @ColumnInfo(name = "created_at")
    val createdAt: Long
)

@Entity(
    tableName = "users",
    foreignKeys = [
        ForeignKey(
            entity = CompanyEntity::class,
            parentColumns = ["id"],
            childColumns = ["company_id"],
            onDelete = ForeignKey.RESTRICT
        )
    ],
    indices = [
        Index(value = ["email"], unique = true),
        Index(value = ["company_id"])
    ]
)
data class UserEntity(
    @PrimaryKey(autoGenerate = true)
    val id: Long = 0,
    @ColumnInfo(name = "company_id")
    val companyId: Long,
    val email: String,
    @ColumnInfo(name = "password_hash")
    val passwordHash: String,
    @ColumnInfo(name = "password_salt")
    val passwordSalt: String,
    val role: String = UserRole.CUSTOMER,
    val status: String = AccountStatus.ACTIVE,
    @ColumnInfo(name = "failed_login_attempts")
    val failedLoginAttempts: Int = 0,
    @ColumnInfo(name = "locked_until_epoch_ms")
    val lockedUntilEpochMs: Long = 0L,
    @ColumnInfo(name = "created_at")
    val createdAt: Long,
    @ColumnInfo(name = "updated_at")
    val updatedAt: Long
)

@Entity(
    tableName = "customers",
    foreignKeys = [
        ForeignKey(
            entity = UserEntity::class,
            parentColumns = ["id"],
            childColumns = ["user_id"],
            onDelete = ForeignKey.CASCADE
        ),
        ForeignKey(
            entity = CompanyEntity::class,
            parentColumns = ["id"],
            childColumns = ["company_id"],
            onDelete = ForeignKey.RESTRICT
        )
    ],
    indices = [
        Index(value = ["user_id"], unique = true),
        Index(value = ["company_id"]),
        Index(value = ["company_id", "email"])
    ]
)
data class CustomerEntity(
    @PrimaryKey(autoGenerate = true)
    val id: Long = 0,
    @ColumnInfo(name = "user_id")
    val userId: Long? = null,
    @ColumnInfo(name = "company_id")
    val companyId: Long,
    @ColumnInfo(name = "customer_code")
    val customerCode: String = "",
    val email: String = "",
    @ColumnInfo(name = "full_name")
    val fullName: String,
    val phone: String,
    val whatsapp: String = "",
    val address: String = "",
    val city: String = "",
    val category: String = "Retail",
    @ColumnInfo(name = "crm_status")
    val crmStatus: String = "Aktif",
    @ColumnInfo(name = "internal_notes")
    val internalNotes: String = "",
    @ColumnInfo(name = "registered_at")
    val registeredAt: Long,
    @ColumnInfo(name = "updated_at")
    val updatedAt: Long
)

@Entity(
    tableName = "products",
    foreignKeys = [
        ForeignKey(
            entity = CompanyEntity::class,
            parentColumns = ["id"],
            childColumns = ["company_id"],
            onDelete = ForeignKey.RESTRICT
        )
    ],
    indices = [
        Index(value = ["company_id"]),
        Index(value = ["company_id", "sku"], unique = true)
    ]
)
data class ProductEntity(
    @PrimaryKey(autoGenerate = true)
    val id: Long = 0,
    @ColumnInfo(name = "company_id")
    val companyId: Long,
    val sku: String,
    val name: String,
    @ColumnInfo(name = "flavor_variant")
    val flavorVariant: String = "",
    val category: String = "Classic Stick",
    @ColumnInfo(name = "package_size")
    val packageSize: String = "",
    val description: String = "",
    @ColumnInfo(name = "image_key")
    val imageKey: String = "img_magnum_classic",
    @ColumnInfo(name = "unit_price")
    val unitPrice: Double,
    val stock: Int = 0,
    @ColumnInfo(name = "is_featured")
    val isFeatured: Boolean = false,
    @ColumnInfo(name = "promo_active")
    val promoActive: Boolean = false,
    @ColumnInfo(name = "promo_discount_percent")
    val promoDiscountPercent: Int = 0,
    @ColumnInfo(name = "promo_label")
    val promoLabel: String = "",
    @ColumnInfo(name = "is_active")
    val isActive: Boolean = true,
    @ColumnInfo(name = "created_at")
    val createdAt: Long
)

@Entity(
    tableName = "cart_items",
    foreignKeys = [
        ForeignKey(
            entity = CompanyEntity::class,
            parentColumns = ["id"],
            childColumns = ["company_id"],
            onDelete = ForeignKey.RESTRICT
        ),
        ForeignKey(
            entity = ProductEntity::class,
            parentColumns = ["id"],
            childColumns = ["product_id"],
            onDelete = ForeignKey.CASCADE
        )
    ],
    indices = [
        Index(value = ["company_id", "product_id"], unique = true),
        Index(value = ["product_id"])
    ]
)
data class CartItemEntity(
    @PrimaryKey(autoGenerate = true)
    val id: Long = 0,
    @ColumnInfo(name = "company_id")
    val companyId: Long,
    @ColumnInfo(name = "product_id")
    val productId: Long,
    val quantity: Int,
    @ColumnInfo(name = "added_at")
    val addedAt: Long,
    @ColumnInfo(name = "updated_at")
    val updatedAt: Long
)

@Entity(
    tableName = "transactions",
    foreignKeys = [
        ForeignKey(
            entity = CompanyEntity::class,
            parentColumns = ["id"],
            childColumns = ["company_id"],
            onDelete = ForeignKey.RESTRICT
        ),
        ForeignKey(
            entity = CustomerEntity::class,
            parentColumns = ["id"],
            childColumns = ["customer_id"],
            onDelete = ForeignKey.CASCADE
        )
    ],
    indices = [
        Index(value = ["transaction_number"], unique = true),
        Index(value = ["company_id", "customer_id", "transaction_date"]),
        Index(value = ["customer_id"]),
        Index(value = ["company_id", "transaction_number"])
    ]
)
data class TransactionEntity(
    @PrimaryKey(autoGenerate = true)
    val id: Long = 0,
    @ColumnInfo(name = "company_id")
    val companyId: Long,
    @ColumnInfo(name = "customer_id")
    val customerId: Long,
    @ColumnInfo(name = "transaction_number")
    val transactionNumber: String,
    @ColumnInfo(name = "transaction_date")
    val transactionDate: Long,
    @ColumnInfo(name = "subtotal_amount")
    val subtotalAmount: Double = 0.0,
    @ColumnInfo(name = "shipping_cost")
    val shippingCost: Double = 0.0,
    @ColumnInfo(name = "discount_amount")
    val discountAmount: Double = 0.0,
    @ColumnInfo(name = "total_amount")
    val totalAmount: Double,
    val status: String,
    @ColumnInfo(name = "payment_method")
    val paymentMethod: String = "",
    @ColumnInfo(name = "payment_status")
    val paymentStatus: String = PaymentStatus.UNPAID.name,
    @ColumnInfo(name = "payment_reference")
    val paymentReference: String? = null,
    @ColumnInfo(name = "payment_deadline_epoch_ms")
    val paymentDeadlineEpochMs: Long = 0L,
    @ColumnInfo(name = "paid_at_epoch_ms")
    val paidAtEpochMs: Long? = null,
    @ColumnInfo(name = "guest_name")
    val guestName: String = "",
    @ColumnInfo(name = "guest_email")
    val guestEmail: String = "",
    @ColumnInfo(name = "guest_phone")
    val guestPhone: String = "",
    @ColumnInfo(name = "shipping_province")
    val shippingProvince: String = "",
    @ColumnInfo(name = "shipping_city")
    val shippingCity: String = "",
    @ColumnInfo(name = "shipping_district")
    val shippingDistrict: String = "",
    @ColumnInfo(name = "shipping_postal_code")
    val shippingPostalCode: String = "",
    @ColumnInfo(name = "shipping_address")
    val shippingAddress: String = "",
    @ColumnInfo(name = "shipping_tracking_info")
    val shippingTrackingInfo: String? = null,
    @ColumnInfo(name = "customer_notes")
    val customerNotes: String? = null,
    @ColumnInfo(name = "internal_notes")
    val internalNotes: String? = null,
    @ColumnInfo(name = "created_at")
    val createdAt: Long,
    @ColumnInfo(name = "updated_at")
    val updatedAt: Long
)

@Entity(
    tableName = "transaction_items",
    foreignKeys = [
        ForeignKey(
            entity = TransactionEntity::class,
            parentColumns = ["id"],
            childColumns = ["transaction_id"],
            onDelete = ForeignKey.CASCADE
        ),
        ForeignKey(
            entity = ProductEntity::class,
            parentColumns = ["id"],
            childColumns = ["product_id"],
            onDelete = ForeignKey.RESTRICT
        )
    ],
    indices = [
        Index(value = ["transaction_id"]),
        Index(value = ["product_id"])
    ]
)
data class TransactionItemEntity(
    @PrimaryKey(autoGenerate = true)
    val id: Long = 0,
    @ColumnInfo(name = "transaction_id")
    val transactionId: Long,
    @ColumnInfo(name = "product_id")
    val productId: Long,
    @ColumnInfo(name = "product_name_snapshot")
    val productNameSnapshot: String,
    val quantity: Int,
    @ColumnInfo(name = "unit_price")
    val unitPrice: Double,
    @ColumnInfo(name = "line_total")
    val lineTotal: Double
)

@Entity(
    tableName = "notifications",
    foreignKeys = [
        ForeignKey(
            entity = CompanyEntity::class,
            parentColumns = ["id"],
            childColumns = ["company_id"],
            onDelete = ForeignKey.RESTRICT
        ),
        ForeignKey(
            entity = CustomerEntity::class,
            parentColumns = ["id"],
            childColumns = ["customer_id"],
            onDelete = ForeignKey.CASCADE
        )
    ],
    indices = [
        Index(value = ["company_id", "customer_id", "created_at"]),
        Index(value = ["customer_id", "is_read"])
    ]
)
data class NotificationEntity(
    @PrimaryKey(autoGenerate = true)
    val id: Long = 0,
    @ColumnInfo(name = "company_id")
    val companyId: Long,
    @ColumnInfo(name = "customer_id")
    val customerId: Long,
    @ColumnInfo(name = "event_type")
    val eventType: String,
    val title: String,
    val message: String,
    @ColumnInfo(name = "target_route")
    val targetRoute: String,
    @ColumnInfo(name = "reference_id")
    val referenceId: Long? = null,
    @ColumnInfo(name = "is_read")
    val isRead: Boolean = false,
    @ColumnInfo(name = "created_at")
    val createdAt: Long
)

@Entity(
    tableName = "support_messages",
    foreignKeys = [
        ForeignKey(
            entity = CompanyEntity::class,
            parentColumns = ["id"],
            childColumns = ["company_id"],
            onDelete = ForeignKey.RESTRICT
        ),
        ForeignKey(
            entity = CustomerEntity::class,
            parentColumns = ["id"],
            childColumns = ["customer_id"],
            onDelete = ForeignKey.CASCADE
        )
    ],
    indices = [
        Index(value = ["company_id", "customer_id", "created_at"]),
        Index(value = ["customer_id"])
    ]
)
data class SupportMessageEntity(
    @PrimaryKey(autoGenerate = true)
    val id: Long = 0,
    @ColumnInfo(name = "company_id")
    val companyId: Long,
    @ColumnInfo(name = "customer_id")
    val customerId: Long,
    @ColumnInfo(name = "sender_name")
    val senderName: String,
    @ColumnInfo(name = "sender_email")
    val senderEmail: String,
    val category: String,
    val subject: String,
    val message: String,
    val status: String = "Terkirim",
    @ColumnInfo(name = "resolution_note")
    val resolutionNote: String = "",
    @ColumnInfo(name = "handled_by")
    val handledBy: String = "",
    @ColumnInfo(name = "created_at")
    val createdAt: Long,
    @ColumnInfo(name = "updated_at")
    val updatedAt: Long
)

@Entity(
    tableName = "password_reset_tokens",
    foreignKeys = [
        ForeignKey(
            entity = UserEntity::class,
            parentColumns = ["id"],
            childColumns = ["user_id"],
            onDelete = ForeignKey.CASCADE
        )
    ],
    indices = [
        Index(value = ["user_id"]),
        Index(value = ["token_hash"])
    ]
)
data class PasswordResetTokenEntity(
    @PrimaryKey(autoGenerate = true)
    val id: Long = 0,
    @ColumnInfo(name = "user_id")
    val userId: Long,
    @ColumnInfo(name = "token_hash")
    val tokenHash: String,
    @ColumnInfo(name = "expires_at")
    val expiresAt: Long,
    @ColumnInfo(name = "used_at")
    val usedAt: Long? = null,
    @ColumnInfo(name = "created_at")
    val createdAt: Long
)

@Entity(
    tableName = "b2c_customer_activities",
    foreignKeys = [
        ForeignKey(
            entity = CompanyEntity::class,
            parentColumns = ["id"],
            childColumns = ["company_id"],
            onDelete = ForeignKey.RESTRICT
        ),
        ForeignKey(
            entity = CustomerEntity::class,
            parentColumns = ["id"],
            childColumns = ["customer_id"],
            onDelete = ForeignKey.CASCADE
        )
    ],
    indices = [
        Index(value = ["company_id", "customer_id", "created_at"]),
        Index(value = ["customer_id"])
    ]
)
data class B2cCustomerActivityEntity(
    @PrimaryKey(autoGenerate = true)
    val id: Long = 0,
    @ColumnInfo(name = "company_id")
    val companyId: Long,
    @ColumnInfo(name = "customer_id")
    val customerId: Long,
    @ColumnInfo(name = "activity_type")
    val activityType: String,
    val channel: String,
    val title: String,
    val description: String,
    @ColumnInfo(name = "follow_up_at")
    val followUpAt: Long? = null,
    @ColumnInfo(name = "is_follow_up_done")
    val isFollowUpDone: Boolean = false,
    @ColumnInfo(name = "created_by")
    val createdBy: String,
    @ColumnInfo(name = "created_at")
    val createdAt: Long
)

@Entity(
    tableName = "b2b_companies",
    foreignKeys = [
        ForeignKey(
            entity = CompanyEntity::class,
            parentColumns = ["id"],
            childColumns = ["company_id"],
            onDelete = ForeignKey.RESTRICT
        )
    ],
    indices = [
        Index(value = ["company_id", "lifecycle_stage", "is_archived"]),
        Index(value = ["company_id", "pt_name"])
    ]
)
data class B2bCompanyEntity(
    @PrimaryKey(autoGenerate = true)
    val id: Long = 0,
    @ColumnInfo(name = "company_id")
    val companyId: Long,
    @ColumnInfo(name = "pt_name")
    val ptName: String,
    @ColumnInfo(name = "brand_name")
    val brandName: String = "",
    val industry: String,
    val address: String,
    val city: String,
    val country: String = "Indonesia",
    val website: String = "",
    @ColumnInfo(name = "company_phone")
    val companyPhone: String,
    @ColumnInfo(name = "company_email")
    val companyEmail: String,
    val npwp: String = "",
    @ColumnInfo(name = "company_size")
    val companySize: String = "",
    @ColumnInfo(name = "lead_source")
    val leadSource: String = "",
    @ColumnInfo(name = "interested_product")
    val interestedProduct: String = "",
    @ColumnInfo(name = "business_needs")
    val businessNeeds: String = "",
    @ColumnInfo(name = "estimated_value_idr")
    val estimatedValueIdr: Double = 0.0,
    @ColumnInfo(name = "cooperation_notes")
    val cooperationNotes: String = "",
    @ColumnInfo(name = "assigned_staff")
    val assignedStaff: String,
    @ColumnInfo(name = "prospect_status")
    val prospectStatus: String = B2bProspectStatuses.NEW_LEAD,
    @ColumnInfo(name = "lifecycle_stage")
    val lifecycleStage: String = B2bLifecycleStage.PROSPECT,
    @ColumnInfo(name = "initial_communication_note")
    val initialCommunicationNote: String = "",
    @ColumnInfo(name = "is_archived")
    val isArchived: Boolean = false,
    @ColumnInfo(name = "converted_at")
    val convertedAt: Long? = null,
    @ColumnInfo(name = "converted_by")
    val convertedBy: String? = null,
    @ColumnInfo(name = "created_at")
    val createdAt: Long,
    @ColumnInfo(name = "updated_at")
    val updatedAt: Long
)

@Entity(
    tableName = "b2b_pics",
    foreignKeys = [
        ForeignKey(
            entity = CompanyEntity::class,
            parentColumns = ["id"],
            childColumns = ["company_id"],
            onDelete = ForeignKey.RESTRICT
        ),
        ForeignKey(
            entity = B2bCompanyEntity::class,
            parentColumns = ["id"],
            childColumns = ["b2b_company_id"],
            onDelete = ForeignKey.CASCADE
        )
    ],
    indices = [
        Index(value = ["b2b_company_id"]),
        Index(value = ["company_id"])
    ]
)
data class B2bPicEntity(
    @PrimaryKey(autoGenerate = true)
    val id: Long = 0,
    @ColumnInfo(name = "company_id")
    val companyId: Long,
    @ColumnInfo(name = "b2b_company_id")
    val b2bCompanyId: Long,
    @ColumnInfo(name = "full_name")
    val fullName: String,
    @ColumnInfo(name = "job_title")
    val jobTitle: String = "",
    val department: String = "",
    @ColumnInfo(name = "whatsapp_phone")
    val whatsappPhone: String,
    val email: String = "",
    @ColumnInfo(name = "relationship_notes")
    val relationshipNotes: String = "",
    @ColumnInfo(name = "is_primary")
    val isPrimary: Boolean = false,
    @ColumnInfo(name = "created_at")
    val createdAt: Long
)

@Entity(
    tableName = "b2b_activities",
    foreignKeys = [
        ForeignKey(
            entity = CompanyEntity::class,
            parentColumns = ["id"],
            childColumns = ["company_id"],
            onDelete = ForeignKey.RESTRICT
        ),
        ForeignKey(
            entity = B2bCompanyEntity::class,
            parentColumns = ["id"],
            childColumns = ["b2b_company_id"],
            onDelete = ForeignKey.CASCADE
        )
    ],
    indices = [
        Index(value = ["b2b_company_id", "created_at"]),
        Index(value = ["company_id", "created_at"])
    ]
)
data class B2bActivityEntity(
    @PrimaryKey(autoGenerate = true)
    val id: Long = 0,
    @ColumnInfo(name = "company_id")
    val companyId: Long,
    @ColumnInfo(name = "b2b_company_id")
    val b2bCompanyId: Long,
    @ColumnInfo(name = "activity_type")
    val activityType: String,
    val channel: String,
    val summary: String,
    val detail: String = "",
    @ColumnInfo(name = "next_follow_up_at")
    val nextFollowUpAt: Long? = null,
    @ColumnInfo(name = "is_follow_up_done")
    val isFollowUpDone: Boolean = false,
    @ColumnInfo(name = "created_by")
    val createdBy: String,
    @ColumnInfo(name = "created_at")
    val createdAt: Long
)
