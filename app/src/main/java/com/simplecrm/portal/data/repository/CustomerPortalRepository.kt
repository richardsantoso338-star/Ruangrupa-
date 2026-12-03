package com.simplecrm.portal.data.repository

import androidx.room.withTransaction
import com.simplecrm.portal.data.integration.BuildConfigPaymentGatewayVerifier
import com.simplecrm.portal.data.integration.PaymentGatewayVerifier
import com.simplecrm.portal.data.integration.PaymentVerificationOutcome
import com.simplecrm.portal.data.integration.PaymentWebhookPayload
import com.simplecrm.portal.data.local.AccountStatus
import com.simplecrm.portal.data.local.B2bActivityEntity
import com.simplecrm.portal.data.local.B2bCompanyEntity
import com.simplecrm.portal.data.local.B2bDraftStorage
import com.simplecrm.portal.data.local.B2bLifecycleStage
import com.simplecrm.portal.data.local.B2bPicEntity
import com.simplecrm.portal.data.local.B2bProspectStatuses
import com.simplecrm.portal.data.local.B2cCustomerActivityEntity
import com.simplecrm.portal.data.local.CartItemEntity
import com.simplecrm.portal.data.local.CompanyEntity
import com.simplecrm.portal.data.local.CrmDatabase
import com.simplecrm.portal.data.local.CustomerEntity
import com.simplecrm.portal.data.local.InMemoryB2bDraftStorage
import com.simplecrm.portal.data.local.NotificationEntity
import com.simplecrm.portal.data.local.NotificationEventType
import com.simplecrm.portal.data.local.PasswordResetTokenEntity
import com.simplecrm.portal.data.local.PaymentStatus
import com.simplecrm.portal.data.local.PortalSession
import com.simplecrm.portal.data.local.ProductEntity
import com.simplecrm.portal.data.local.SessionStorage
import com.simplecrm.portal.data.local.SupportMessageEntity
import com.simplecrm.portal.data.local.TransactionEntity
import com.simplecrm.portal.data.local.TransactionItemEntity
import com.simplecrm.portal.data.local.TransactionStatus
import com.simplecrm.portal.data.local.TransactionWithItems
import com.simplecrm.portal.data.local.UserEntity
import com.simplecrm.portal.data.local.UserRole
import com.simplecrm.portal.domain.AuthenticatedCustomer
import com.simplecrm.portal.domain.AuthorizedSessionUser
import com.simplecrm.portal.domain.B2bActivityRecord
import com.simplecrm.portal.domain.B2bAddCompanyDraft
import com.simplecrm.portal.domain.B2bCompanyInput
import com.simplecrm.portal.domain.B2bCompanyRecord
import com.simplecrm.portal.domain.B2bDashboardMetrics
import com.simplecrm.portal.domain.B2bPicInput
import com.simplecrm.portal.domain.B2bPicRecord
import com.simplecrm.portal.domain.B2cCityMetric
import com.simplecrm.portal.domain.B2cCustomerActivityRecord
import com.simplecrm.portal.domain.B2cCustomerProfileRecord
import com.simplecrm.portal.domain.B2cCustomerSegment
import com.simplecrm.portal.domain.B2cDashboardMetrics
import com.simplecrm.portal.domain.B2cProductPurchaseStat
import com.simplecrm.portal.domain.CartItemDetail
import com.simplecrm.portal.domain.CheckoutFormRequest
import com.simplecrm.portal.domain.CheckoutLineRequest
import com.simplecrm.portal.domain.CompanyInfo
import com.simplecrm.portal.domain.DateRangeFilter
import com.simplecrm.portal.domain.LoyaltyTier
import com.simplecrm.portal.domain.PaginatedTransactions
import com.simplecrm.portal.domain.PaymentGatewayStatusInfo
import com.simplecrm.portal.domain.PortalNotification
import com.simplecrm.portal.domain.PortalResult
import com.simplecrm.portal.domain.PortalSupportMessage
import com.simplecrm.portal.domain.PortalTransactionDetail
import com.simplecrm.portal.domain.PortalTransactionItem
import com.simplecrm.portal.domain.PortalTransactionSummary
import com.simplecrm.portal.domain.ProductCatalogItem
import com.simplecrm.portal.domain.SimulatedResetMail
import com.simplecrm.portal.domain.StaffSupportTicketRecord
import com.simplecrm.portal.domain.StaffTransactionRecord
import com.simplecrm.portal.domain.StaffUserCustomerRecord
import com.simplecrm.portal.domain.StoreOrderRecord
import com.simplecrm.portal.domain.StoreProduct
import com.simplecrm.portal.domain.TransactionQueryFilter
import com.simplecrm.portal.security.InputValidator
import com.simplecrm.portal.security.SecurityUtils
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.withContext
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap
import kotlin.math.roundToLong

class CustomerPortalRepository(
    private val database: CrmDatabase,
    private val sessionStorage: SessionStorage,
    private val paymentGatewayVerifier: PaymentGatewayVerifier = BuildConfigPaymentGatewayVerifier(),
    private val clock: () -> Long = { System.currentTimeMillis() },
    private val b2bDraftStorage: B2bDraftStorage = InMemoryB2bDraftStorage()
) {
    private val companyDao = database.companyDao()
    private val userDao = database.userDao()
    private val customerDao = database.customerDao()
    private val productDao = database.productDao()
    private val cartDao = database.cartDao()
    private val transactionDao = database.transactionDao()
    private val notificationDao = database.notificationDao()
    private val supportMessageDao = database.supportMessageDao()
    private val resetTokenDao = database.passwordResetTokenDao()
    private val b2cActivityDao = database.b2cActivityDao()
    private val b2bDao = database.b2bDao()

    private data class AttemptBucket(var count: Int, var lockedUntil: Long)
    private val nonExistentLoginAttempts = ConcurrentHashMap<String, AttemptBucket>()
    private val guestSupportAttempts = ConcurrentHashMap<String, Long>()

    private val _simulatedResetInbox = MutableStateFlow<SimulatedResetMail?>(null)
    val simulatedResetInbox = _simulatedResetInbox.asStateFlow()

    val sessionFlow: Flow<PortalSession?> = sessionStorage.sessionFlow
    val b2bCompanyDraftFlow: Flow<B2bAddCompanyDraft?> = b2bDraftStorage.draftFlow

    suspend fun saveB2bCompanyDraft(draft: B2bAddCompanyDraft, defaultStaffIdentifier: String = "") {
        if (draft.hasMeaningfulContent(defaultStaffIdentifier)) {
            b2bDraftStorage.saveDraft(draft.copy(updatedAtEpochMs = clock()))
        } else {
            b2bDraftStorage.clearDraft()
        }
    }

    suspend fun clearB2bCompanyDraft() {
        b2bDraftStorage.clearDraft()
    }

    suspend fun ensureCompanySeeded(): CompanyInfo {
        val companyId = withContext(Dispatchers.Default) {
            CrmDatabase.seedInitialCompanySettingsIfEmpty(database)
        }
        val company = companyDao.getCompanyById(companyId) ?: companyDao.getDefaultCompany()!!
        return company.toDomain()
    }

    fun observePublicCompanyInfo(): Flow<CompanyInfo?> {
        return companyDao.observeDefaultCompany().map { it?.toDomain() }
    }

    // =========================================================================
    // MAGNUM ONLINE STORE: CATALOG, CART, CHECKOUT, PAYMENT & ORDER TRACKING
    // =========================================================================

    fun getPaymentGatewayStatusInfo(): PaymentGatewayStatusInfo {
        return paymentGatewayVerifier.getStatusInfo()
    }

    fun calculateColdChainShippingCost(province: String): Double {
        val p = province.trim().lowercase()
        return when {
            p.contains("jakarta") || p.contains("banten") || p.contains("jawa barat") || p.contains("bogor") || p.contains("depok") || p.contains("bekasi") -> 15_000.0
            p.contains("jawa tengah") || p.contains("jawa timur") || p.contains("yogyakarta") || p.contains("diy") -> 22_000.0
            else -> 35_000.0
        }
    }

    fun observeStoreProducts(companyId: Long = 1L): Flow<List<StoreProduct>> {
        return combine(
            productDao.observeActiveProductsByCompany(companyId),
            transactionDao.observeProductSalesStats(companyId)
        ) { products, stats ->
            val salesMap = stats.associate { it.productId to it.totalSold }
            products.map { it.toStoreProduct(salesMap[it.id] ?: 0) }
        }
    }

    fun observeCartItems(companyId: Long = 1L): Flow<List<CartItemDetail>> {
        return combine(
            cartDao.observeCartItems(companyId),
            observeStoreProducts(companyId)
        ) { cartRows, products ->
            val productMap = products.associateBy { it.id }
            cartRows.mapNotNull { row ->
                val prod = productMap[row.productId] ?: return@mapNotNull null
                CartItemDetail(product = prod, quantity = row.quantity.coerceAtLeast(1))
            }
        }
    }

    suspend fun addToCart(productId: Long, quantity: Int = 1): PortalResult<String> {
        if (quantity <= 0) return PortalResult.Error("Jumlah pembelian minimal 1.")
        val companyId = withContext(Dispatchers.Default) {
            CrmDatabase.seedInitialCompanySettingsIfEmpty(database)
        }
        val product = productDao.getProductByIdAndCompany(productId, companyId)
            ?: return PortalResult.Error("Produk tidak ditemukan.")
        if (!product.isActive) {
            return PortalResult.Error("Produk ${product.name} sedang tidak tersedia.")
        }
        if (product.stock <= 0) {
            return PortalResult.Error("Maaf, stok ${product.name} sedang habis (Sold Out).")
        }

        val existing = cartDao.getCartItem(companyId, productId)
        val nextQty = (existing?.quantity ?: 0) + quantity
        if (nextQty > product.stock) {
            return PortalResult.Error("Stok ${product.name} hanya tersisa ${product.stock} item.")
        }

        val now = clock()
        if (existing == null) {
            cartDao.upsertCartItem(
                CartItemEntity(
                    companyId = companyId,
                    productId = productId,
                    quantity = nextQty,
                    addedAt = now,
                    updatedAt = now
                )
            )
        } else {
            cartDao.updateQuantity(companyId, productId, nextQty, now)
        }
        return PortalResult.Success("${product.name} ditambahkan ke keranjang.")
    }

    suspend fun updateCartQuantity(productId: Long, newQuantity: Int): PortalResult<Unit> {
        val companyId = withContext(Dispatchers.Default) {
            CrmDatabase.seedInitialCompanySettingsIfEmpty(database)
        }
        if (newQuantity <= 0) {
            cartDao.deleteCartItem(companyId, productId)
            return PortalResult.Success(Unit)
        }
        val product = productDao.getProductByIdAndCompany(productId, companyId)
            ?: return PortalResult.Error("Produk tidak ditemukan.")
        if (newQuantity > product.stock) {
            return PortalResult.Error("Stok ${product.name} tersisa ${product.stock} item.")
        }
        cartDao.updateQuantity(companyId, productId, newQuantity, clock())
        return PortalResult.Success(Unit)
    }

    suspend fun removeFromCart(productId: Long) {
        val companyId = withContext(Dispatchers.Default) {
            CrmDatabase.seedInitialCompanySettingsIfEmpty(database)
        }
        cartDao.deleteCartItem(companyId, productId)
    }

    suspend fun validateLinesAgainstBackend(lines: List<CheckoutLineRequest>): PortalResult<List<CartItemDetail>> {
        if (lines.isEmpty()) {
            return PortalResult.Error("Keranjang atau daftar produk pesanan masih kosong.")
        }
        val companyId = withContext(Dispatchers.Default) {
            CrmDatabase.seedInitialCompanySettingsIfEmpty(database)
        }
        val details = mutableListOf<CartItemDetail>()
        for (line in lines) {
            if (line.quantity <= 0) {
                return PortalResult.Error("Jumlah pembelian minimal 1 item.")
            }
            val prod = productDao.getProductByIdAndCompany(line.productId, companyId)
                ?: return PortalResult.Error("Salah satu produk sudah tidak ditemukan di katalog.")
            if (!prod.isActive) {
                return PortalResult.Error("Produk ${prod.name} saat ini tidak aktif.")
            }
            if (prod.stock <= 0) {
                return PortalResult.Error("Produk ${prod.name} sudah Sold Out.")
            }
            if (line.quantity > prod.stock) {
                return PortalResult.Error("Stok ${prod.name} tidak mencukupi (tersisa ${prod.stock}).")
            }
            details += CartItemDetail(product = prod.toStoreProduct(0), quantity = line.quantity)
        }
        return PortalResult.Success(details)
    }

    suspend fun placeOrder(request: CheckoutFormRequest): PortalResult<StoreOrderRecord> {
        InputValidator.validateFullName(request.fullName).errorOrNull?.let { return PortalResult.Error(it) }
        InputValidator.validateEmail(request.email).errorOrNull?.let { return PortalResult.Error(it) }
        InputValidator.validatePhone(request.phone).errorOrNull?.let { return PortalResult.Error(it) }
        InputValidator.validateCheckoutShipping(
            province = request.province,
            city = request.city,
            district = request.district,
            postalCode = request.postalCode,
            fullAddress = request.fullAddress
        ).errorOrNull?.let { return PortalResult.Error(it) }

        if (request.lines.isEmpty()) {
            return PortalResult.Error("Tidak ada produk yang dipesan.")
        }

        val companyId = withContext(Dispatchers.Default) {
            CrmDatabase.seedInitialCompanySettingsIfEmpty(database)
        }
        val cleanName = request.fullName.trim()
        val cleanEmail = InputValidator.normalizeEmail(request.email)
        val cleanPhone = request.phone.trim()
        val cleanProvince = request.province.trim()
        val cleanCity = request.city.trim()
        val cleanDistrict = request.district.trim()
        val cleanPostal = request.postalCode.trim()
        val cleanAddress = request.fullAddress.trim()
        val cleanNotes = request.notes.trim().takeIf { it.isNotEmpty() }
        val formattedAddress = "$cleanAddress, Kec. $cleanDistrict, $cleanCity, $cleanProvince $cleanPostal"
        val shippingCost = calculateColdChainShippingCost(cleanProvince)
        val now = clock()
        val activeSession = sessionStorage.getSession()?.takeIf { !it.isExpired(now) && it.role == UserRole.CUSTOMER }

        return try {
            val createdOrder = database.withTransaction {
                val mergedLines = request.lines
                    .groupBy { it.productId }
                    .map { (productId, list) -> CheckoutLineRequest(productId, list.sumOf { it.quantity }) }

                var subtotalAmount = 0.0
                var discountAmount = 0.0
                val txItems = mutableListOf<TransactionItemEntity>()

                for (line in mergedLines) {
                    if (line.quantity <= 0) {
                        throw IllegalArgumentException("Jumlah produk minimal 1.")
                    }
                    val product = productDao.getProductByIdAndCompany(line.productId, companyId)
                        ?: throw IllegalArgumentException("Produk tidak ditemukan di database.")
                    if (!product.isActive) {
                        throw IllegalArgumentException("Produk ${product.name} sedang tidak dijual.")
                    }
                    if (product.stock < line.quantity) {
                        throw IllegalArgumentException(
                            if (product.stock <= 0) "${product.name} sudah Sold Out."
                            else "Stok ${product.name} tidak mencukupi (tersisa ${product.stock})."
                        )
                    }

                    val decremented = productDao.decrementStockIfAvailable(product.id, companyId, line.quantity)
                    if (decremented == 0) {
                        throw IllegalArgumentException("Stok ${product.name} berubah, silakan muat ulang keranjang.")
                    }

                    val storeProd = product.toStoreProduct(0)
                    val lineGross = storeProd.unitPrice * line.quantity
                    val lineDisc = storeProd.unitDiscountAmount * line.quantity
                    val lineEffective = storeProd.effectiveUnitPrice * line.quantity

                    subtotalAmount += lineGross
                    discountAmount += lineDisc

                    txItems += TransactionItemEntity(
                        transactionId = 0L,
                        productId = product.id,
                        productNameSnapshot = "${product.name} (${product.flavorVariant.ifBlank { product.packageSize }})",
                        quantity = line.quantity,
                        unitPrice = storeProd.effectiveUnitPrice,
                        lineTotal = lineEffective
                    )
                }

                val totalAmount = (subtotalAmount - discountAmount + shippingCost).coerceAtLeast(0.0)

                // Resolve or create CRM Customer record without requiring login
                val customerId: Long = if (activeSession != null && activeSession.customerId > 0L) {
                    val existingCust = customerDao.getCustomerByIdAndCompany(activeSession.customerId, companyId)
                    if (existingCust != null) {
                        if (existingCust.address.isBlank()) {
                            customerDao.updateProfileFields(
                                customerId = existingCust.id,
                                userId = activeSession.userId,
                                companyId = companyId,
                                fullName = existingCust.fullName,
                                phone = existingCust.phone,
                                address = formattedAddress,
                                updatedAt = now
                            )
                        }
                        existingCust.id
                    } else {
                        findOrCreateGuestCustomer(companyId, cleanName, cleanEmail, cleanPhone, formattedAddress, now)
                    }
                } else {
                    findOrCreateGuestCustomer(companyId, cleanName, cleanEmail, cleanPhone, formattedAddress, now)
                }

                val dateTag = SimpleDateFormat("yyyyMMdd", Locale.US).format(Date(now))
                val randomSuffix = SecurityUtils.generateResetToken().replace("-", "").take(6)
                val orderNumber = "MGN-$dateTag-$randomSuffix"
                val paymentDeadline = now + 24L * 60L * 60L * 1000L

                val txEntity = TransactionEntity(
                    companyId = companyId,
                    customerId = customerId,
                    transactionNumber = orderNumber,
                    transactionDate = now,
                    subtotalAmount = subtotalAmount,
                    shippingCost = shippingCost,
                    discountAmount = discountAmount,
                    totalAmount = totalAmount,
                    status = TransactionStatus.PENDING.label,
                    paymentMethod = "",
                    paymentStatus = PaymentStatus.UNPAID.name,
                    paymentReference = null,
                    paymentDeadlineEpochMs = paymentDeadline,
                    paidAtEpochMs = null,
                    guestName = cleanName,
                    guestEmail = cleanEmail,
                    guestPhone = cleanPhone,
                    shippingProvince = cleanProvince,
                    shippingCity = cleanCity,
                    shippingDistrict = cleanDistrict,
                    shippingPostalCode = cleanPostal,
                    shippingAddress = cleanAddress,
                    shippingTrackingInfo = null,
                    customerNotes = cleanNotes,
                    internalNotes = null,
                    createdAt = now,
                    updatedAt = now
                )

                val txId = transactionDao.insertTransaction(txEntity)
                transactionDao.insertTransactionItems(txItems.map { it.copy(transactionId = txId) })

                val customerCode = "CUST-B2C-${customerId.toString().padStart(4, '0')}"
                customerDao.enrichCustomerMetadataIfBlank(
                    customerId = customerId,
                    companyId = companyId,
                    customerCode = customerCode,
                    city = cleanCity,
                    whatsapp = cleanPhone,
                    updatedAt = now
                )
                b2cActivityDao.insertActivity(
                    B2cCustomerActivityEntity(
                        companyId = companyId,
                        customerId = customerId,
                        activityType = "Order",
                        channel = "Magnum Store",
                        title = "Checkout Pesanan $orderNumber",
                        description = "Pesanan otomatis tersinkron ke B2C CRM (${txItems.sumOf { it.quantity }} item, Rp ${totalAmount.toLong()}).",
                        createdBy = "System Auto-Sync",
                        createdAt = now
                    )
                )

                notificationDao.insertNotification(
                    NotificationEntity(
                        companyId = companyId,
                        customerId = customerId,
                        eventType = NotificationEventType.TRANSACTION_CREATED,
                        title = "Pesanan baru $orderNumber dibuat",
                        message = "Pesanan Magnum Anda senilai Rp ${totalAmount.toLong()} menunggu konfirmasi pembayaran.",
                        targetRoute = "$ROUTE_TRANSACTIONS/$txId",
                        referenceId = txId,
                        isRead = false,
                        createdAt = now
                    )
                )

                if (request.clearCartOnSuccess) {
                    cartDao.clearCart(companyId)
                }

                transactionDao.getTransactionByOrderNumber(orderNumber, companyId)!!.toStoreOrder(
                    fallbackCustomer = customerDao.getCustomerByIdAndCompany(customerId, companyId)
                )
            }
            PortalResult.Success(createdOrder)
        } catch (e: Exception) {
            PortalResult.Error(e.message ?: "Gagal membuat pesanan. Silakan periksa kembali.")
        }
    }

    private suspend fun findOrCreateGuestCustomer(
        companyId: Long,
        fullName: String,
        email: String,
        phone: String,
        address: String,
        now: Long
    ): Long {
        val existingUser = userDao.getUserByEmail(email)
        if (existingUser != null) {
            customerDao.getCustomerByUserId(existingUser.id)?.let { return it.id }
        }
        val existingGuest = customerDao.getCustomerByEmailAndCompany(companyId, email)
        if (existingGuest != null) {
            return existingGuest.id
        }
        val targetDigits = InputValidator.normalizePhoneDigits(phone)
        if (targetDigits.length >= 8) {
            val matchedByPhone = customerDao.getCustomersByCompany(companyId).firstOrNull { c ->
                InputValidator.normalizePhoneDigits(c.phone) == targetDigits
            }
            if (matchedByPhone != null) {
                return matchedByPhone.id
            }
        }
        val newId = customerDao.insertCustomer(
            CustomerEntity(
                userId = existingUser?.id,
                companyId = companyId,
                email = email,
                fullName = fullName,
                phone = phone,
                whatsapp = if (phone != "-") phone else "",
                address = address,
                registeredAt = now,
                updatedAt = now
            )
        )
        customerDao.enrichCustomerMetadataIfBlank(
            customerId = newId,
            companyId = companyId,
            customerCode = "CUST-B2C-${newId.toString().padStart(4, '0')}",
            city = "",
            whatsapp = if (phone != "-") phone else "",
            updatedAt = now
        )
        return newId
    }

    suspend fun getStoreOrderByNumber(orderNumber: String): StoreOrderRecord? {
        val companyId = withContext(Dispatchers.Default) {
            CrmDatabase.seedInitialCompanySettingsIfEmpty(database)
        }
        val found = transactionDao.getTransactionByOrderNumber(orderNumber.trim(), companyId) ?: return null
        val customer = customerDao.getCustomerByIdAndCompany(found.transaction.customerId, companyId)
        return found.toStoreOrder(customer)
    }

    fun observeStoreOrderByNumber(orderNumber: String, companyId: Long = 1L): Flow<StoreOrderRecord?> {
        return transactionDao.observeTransactionByOrderNumber(orderNumber.trim(), companyId).map { entry ->
            entry?.toStoreOrder(null)
        }
    }

    suspend fun verifyOrderPayment(
        orderNumber: String,
        selectedMethod: String,
        webhookPayload: PaymentWebhookPayload? = null
    ): PortalResult<StoreOrderRecord> {
        val method = selectedMethod.trim()
        if (method.isEmpty()) {
            return PortalResult.Error("Silakan pilih metode pembayaran yang tersedia.")
        }
        val companyId = withContext(Dispatchers.Default) {
            CrmDatabase.seedInitialCompanySettingsIfEmpty(database)
        }
        val entry = transactionDao.getTransactionByOrderNumber(orderNumber.trim(), companyId)
            ?: return PortalResult.Error("Pesanan tidak ditemukan.")
        val tx = entry.transaction
        val now = clock()

        if (PaymentStatus.fromString(tx.paymentStatus) == PaymentStatus.PAID) {
            val cust = customerDao.getCustomerByIdAndCompany(tx.customerId, companyId)
            return PortalResult.Success(entry.toStoreOrder(cust))
        }

        if (tx.paymentDeadlineEpochMs > 0L && now > tx.paymentDeadlineEpochMs) {
            transactionDao.updatePaymentDetails(
                transactionId = tx.id,
                companyId = companyId,
                paymentMethod = method,
                paymentStatus = PaymentStatus.EXPIRED.name,
                paymentReference = tx.paymentReference,
                paidAtEpochMs = null,
                orderStatus = tx.status,
                updatedAt = now
            )
            return PortalResult.Error("Batas waktu pembayaran telah kedaluwarsa.")
        }

        val outcome = paymentGatewayVerifier.verifyPaymentWithBackend(
            orderNumber = tx.transactionNumber,
            expectedAmountIdr = tx.totalAmount.roundToLong(),
            selectedMethod = method,
            webhookPayload = webhookPayload
        )

        return when (outcome) {
            is PaymentVerificationOutcome.VerifiedPaid -> {
                database.withTransaction {
                    val nextOrderStatus = if (TransactionStatus.fromString(tx.status) == TransactionStatus.PENDING) {
                        TransactionStatus.PROCESSING.label
                    } else {
                        tx.status
                    }
                    transactionDao.updatePaymentDetails(
                        transactionId = tx.id,
                        companyId = companyId,
                        paymentMethod = method,
                        paymentStatus = PaymentStatus.PAID.name,
                        paymentReference = outcome.paymentReference,
                        paidAtEpochMs = now,
                        orderStatus = nextOrderStatus,
                        updatedAt = now
                    )
                    notificationDao.insertNotification(
                        NotificationEntity(
                            companyId = companyId,
                            customerId = tx.customerId,
                            eventType = NotificationEventType.TRANSACTION_STATUS_CHANGED,
                            title = "Pembayaran terverifikasi (${tx.transactionNumber})",
                            message = "Pembayaran melalui $method telah terkonfirmasi (${outcome.paymentReference}). Pesanan sedang diproses.",
                            targetRoute = "$ROUTE_TRANSACTIONS/${tx.id}",
                            referenceId = tx.id,
                            isRead = false,
                            createdAt = now
                        )
                    )
                }
                val updated = transactionDao.getTransactionByOrderNumber(tx.transactionNumber, companyId)!!
                val cust = customerDao.getCustomerByIdAndCompany(tx.customerId, companyId)
                PortalResult.Success(updated.toStoreOrder(cust))
            }
            is PaymentVerificationOutcome.StillPending -> {
                transactionDao.updatePaymentDetails(
                    transactionId = tx.id,
                    companyId = companyId,
                    paymentMethod = method,
                    paymentStatus = PaymentStatus.PENDING_VERIFICATION.name,
                    paymentReference = tx.paymentReference,
                    paidAtEpochMs = null,
                    orderStatus = tx.status,
                    updatedAt = now
                )
                PortalResult.Error(outcome.message)
            }
            is PaymentVerificationOutcome.Rejected -> {
                PortalResult.Error(outcome.reason)
            }
        }
    }

    suspend fun trackOrder(orderNumber: String, emailOrPhone: String): PortalResult<StoreOrderRecord> {
        val cleanOrderNo = orderNumber.trim()
        val cleanContact = emailOrPhone.trim()
        if (cleanOrderNo.isEmpty()) {
            return PortalResult.Error("Nomor pesanan wajib diisi.")
        }
        if (cleanContact.isEmpty()) {
            return PortalResult.Error("Email atau nomor telepon wajib diisi untuk verifikasi pemilik pesanan.")
        }

        val companyId = withContext(Dispatchers.Default) {
            CrmDatabase.seedInitialCompanySettingsIfEmpty(database)
        }
        val found = transactionDao.getTransactionByOrderNumber(cleanOrderNo, companyId)
            ?: return PortalResult.Error("Pesanan tidak ditemukan atau data verifikasi tidak sesuai.")
        val tx = found.transaction
        val customer = customerDao.getCustomerByIdAndCompany(tx.customerId, companyId)
        val user = customer?.userId?.let { userDao.getUserById(it) }

        val normalizedEmailInput = InputValidator.normalizeEmail(cleanContact)
        val normalizedPhoneInput = InputValidator.normalizePhoneDigits(cleanContact)

        val candidateEmails = listOfNotNull(
            tx.guestEmail.takeIf { it.isNotBlank() }?.let { InputValidator.normalizeEmail(it) },
            customer?.email?.takeIf { it.isNotBlank() }?.let { InputValidator.normalizeEmail(it) },
            user?.email?.takeIf { it.isNotBlank() }?.let { InputValidator.normalizeEmail(it) }
        )
        val candidatePhones = listOfNotNull(
            tx.guestPhone.takeIf { it.isNotBlank() }?.let { InputValidator.normalizePhoneDigits(it) },
            customer?.phone?.takeIf { it.isNotBlank() }?.let { InputValidator.normalizePhoneDigits(it) }
        )

        val emailMatch = normalizedEmailInput.contains("@") && candidateEmails.any { it == normalizedEmailInput }
        val phoneMatch = normalizedPhoneInput.length >= 8 && candidatePhones.any { it == normalizedPhoneInput }

        if (!emailMatch && !phoneMatch) {
            return PortalResult.Error("Pesanan tidak ditemukan atau data verifikasi tidak sesuai.")
        }

        return PortalResult.Success(found.toStoreOrder(customer))
    }

    suspend fun submitGuestOrCustomerContact(
        senderName: String,
        senderEmail: String,
        category: String,
        subject: String,
        message: String
    ): PortalResult<PortalSupportMessage> {
        val authUser = validateActiveSession()
        if (authUser is PortalResult.Success && authUser.data is AuthorizedSessionUser.Customer) {
            return submitSupportMessage(senderName, senderEmail, category, subject, message)
        }

        InputValidator.validateSupportMessage(
            senderName = senderName,
            senderEmail = senderEmail,
            category = category,
            subject = subject,
            message = message
        ).errorOrNull?.let { return PortalResult.Error(it) }

        val cleanEmail = InputValidator.normalizeEmail(senderEmail)
        val now = clock()
        val lastSent = guestSupportAttempts[cleanEmail]
        if (lastSent != null && (now - lastSent) < SUPPORT_COOLDOWN_MS) {
            return PortalResult.Error("Mohon tunggu 30 detik sebelum mengirim pesan berikutnya.", isRateLimited = true)
        }

        val companyId = withContext(Dispatchers.Default) {
            CrmDatabase.seedInitialCompanySettingsIfEmpty(database)
        }
        val cleanName = senderName.trim()
        val cleanSubject = subject.trim()
        val cleanMessage = message.trim()

        val saved = database.withTransaction {
            val customerId = findOrCreateGuestCustomer(companyId, cleanName, cleanEmail, "-", "", now)
            val entity = SupportMessageEntity(
                companyId = companyId,
                customerId = customerId,
                senderName = cleanName,
                senderEmail = cleanEmail,
                category = category,
                subject = cleanSubject,
                message = cleanMessage,
                status = "Terkirim",
                createdAt = now,
                updatedAt = now
            )
            val id = supportMessageDao.insertMessage(entity)
            entity.copy(id = id)
        }
        guestSupportAttempts[cleanEmail] = now
        return PortalResult.Success(saved.toDomain())
    }

    // =========================================================================
    // PART 1 CUSTOMER PORTAL AUTHENTICATION & PROFILE
    // =========================================================================

    suspend fun registerCustomer(
        fullName: String,
        email: String,
        phone: String,
        password: String,
        confirmPassword: String
    ): PortalResult<AuthenticatedCustomer> {
        InputValidator.validateFullName(fullName).errorOrNull?.let { return PortalResult.Error(it) }
        InputValidator.validateEmail(email).errorOrNull?.let { return PortalResult.Error(it) }
        InputValidator.validatePhone(phone).errorOrNull?.let { return PortalResult.Error(it) }
        InputValidator.validatePassword(password).errorOrNull?.let { return PortalResult.Error(it) }
        InputValidator.validatePasswordConfirmation(password, confirmPassword).errorOrNull?.let {
            return PortalResult.Error(it)
        }

        val normalizedEmail = InputValidator.normalizeEmail(email)
        if (normalizedEmail.startsWith("@") || normalizedEmail.startsWith("#") || normalizedEmail.contains("#")) {
            return PortalResult.Error("Pengunjung/Customer tidak diperbolehkan menggunakan simbol @ atau #.")
        }

        val cleanName = fullName.trim()
        val cleanPhone = phone.trim()
        val now = clock()
        val companyId = withContext(Dispatchers.Default) {
            CrmDatabase.seedInitialCompanySettingsIfEmpty(database)
        }

        return try {
            val (salt, hash) = withContext(Dispatchers.Default) {
                val s = SecurityUtils.generateSalt()
                s to SecurityUtils.hashPassword(password, s)
            }

            val created = database.withTransaction {
                if (userDao.getUserByEmail(normalizedEmail) != null) {
                    return@withTransaction null
                }

                val userId = userDao.insertUser(
                    UserEntity(
                        companyId = companyId,
                        email = normalizedEmail,
                        passwordHash = hash,
                        passwordSalt = salt,
                        role = UserRole.CUSTOMER,
                        status = AccountStatus.ACTIVE,
                        failedLoginAttempts = 0,
                        lockedUntilEpochMs = 0L,
                        createdAt = now,
                        updatedAt = now
                    )
                )

                val existingGuestCustomer = customerDao.getCustomerByEmailAndCompany(companyId, normalizedEmail)
                val customerId = if (existingGuestCustomer != null && existingGuestCustomer.userId == null) {
                    customerDao.linkUserToGuestCustomer(
                        customerId = existingGuestCustomer.id,
                        userId = userId,
                        fullName = cleanName,
                        phone = cleanPhone,
                        updatedAt = now
                    )
                    existingGuestCustomer.id
                } else {
                    customerDao.insertCustomer(
                        CustomerEntity(
                            userId = userId,
                            companyId = companyId,
                            email = normalizedEmail,
                            fullName = cleanName,
                            phone = cleanPhone,
                            address = "",
                            registeredAt = now,
                            updatedAt = now
                        )
                    )
                }

                notificationDao.insertNotification(
                    NotificationEntity(
                        companyId = companyId,
                        customerId = customerId,
                        eventType = NotificationEventType.COMPANY_INFO,
                        title = "Selamat datang di Magnum Store",
                        message = "Akun Customer Portal Anda telah aktif. Lengkapi alamat di My Profile atau hubungi kami melalui Contact.",
                        targetRoute = ROUTE_PROFILE,
                        referenceId = null,
                        isRead = false,
                        createdAt = now
                    )
                )

                val freshCustomer = customerDao.getCustomerByIdAndCompany(customerId, companyId)!!
                AuthenticatedCustomer(
                    userId = userId,
                    customerId = customerId,
                    companyId = companyId,
                    email = normalizedEmail,
                    fullName = freshCustomer.fullName,
                    phone = freshCustomer.phone,
                    address = freshCustomer.address,
                    role = UserRole.CUSTOMER,
                    status = AccountStatus.ACTIVE,
                    registeredAt = freshCustomer.registeredAt
                )
            }

            if (created == null) {
                PortalResult.Error("Email sudah terdaftar. Silakan login atau gunakan email lain.")
            } else {
                PortalResult.Success(created)
            }
        } catch (_: Exception) {
            PortalResult.Error("Gagal membuat akun. Email mungkin sudah terdaftar.")
        }
    }

    suspend fun login(identifier: String, password: String): PortalResult<AuthorizedSessionUser> {
        InputValidator.validateLoginIdentifier(identifier).errorOrNull?.let { return PortalResult.Error(it) }
        if (password.isEmpty()) {
            return PortalResult.Error("Password wajib diisi.")
        }

        withContext(Dispatchers.Default) {
            CrmDatabase.seedInitialCompanySettingsIfEmpty(database)
        }

        val normalizedIdentifier = InputValidator.normalizeEmail(identifier)
        val now = clock()
        val keyHash = SecurityUtils.sha256Hex(normalizedIdentifier)
        val user = userDao.getUserByEmail(normalizedIdentifier)

        if (user == null) {
            val bucket = nonExistentLoginAttempts.getOrPut(keyHash) { AttemptBucket(0, 0L) }
            if (bucket.lockedUntil > now) {
                return PortalResult.Error(
                    "Terlalu banyak percobaan login gagal. Silakan coba lagi beberapa menit lagi.",
                    isRateLimited = true
                )
            }
            bucket.count += 1
            if (bucket.count >= MAX_LOGIN_ATTEMPTS) {
                bucket.lockedUntil = now + LOCKOUT_DURATION_MS
                bucket.count = 0
                return PortalResult.Error(
                    "Terlalu banyak percobaan login gagal. Silakan coba lagi dalam 5 menit.",
                    isRateLimited = true
                )
            }
            return PortalResult.Error(GENERIC_LOGIN_ERROR)
        }

        if (user.lockedUntilEpochMs > now) {
            return PortalResult.Error(
                "Terlalu banyak percobaan login gagal. Silakan coba lagi beberapa menit lagi.",
                isRateLimited = true
            )
        }

        val passwordValid = withContext(Dispatchers.Default) {
            SecurityUtils.verifyPassword(password, user.passwordSalt, user.passwordHash)
        }
        if (!passwordValid) {
            val nextAttempts = user.failedLoginAttempts + 1
            val lockUntil = if (nextAttempts >= MAX_LOGIN_ATTEMPTS) now + LOCKOUT_DURATION_MS else 0L
            val storedAttempts = if (nextAttempts >= MAX_LOGIN_ATTEMPTS) 0 else nextAttempts
            userDao.updateLoginAttempts(user.id, storedAttempts, lockUntil, now)
            return if (lockUntil > 0L) {
                PortalResult.Error(
                    "Terlalu banyak percobaan login gagal. Akun dikunci sementara selama 5 menit.",
                    isRateLimited = true
                )
            } else {
                PortalResult.Error(GENERIC_LOGIN_ERROR)
            }
        }

        if (user.status != AccountStatus.ACTIVE) {
            return PortalResult.Error("Status akun Anda saat ini ${user.status}. Silakan hubungi dukungan perusahaan.")
        }

        userDao.updateLoginAttempts(user.id, 0, 0L, now)
        nonExistentLoginAttempts.remove(keyHash)

        return when (user.role) {
            UserRole.CUSTOMER -> {
                if (normalizedIdentifier.startsWith("@") || normalizedIdentifier.startsWith("#")) {
                    return PortalResult.Error("Pengunjung/Customer tidak diperbolehkan menggunakan fitur @ atau #.")
                }
                val customer = customerDao.getCustomerByUserId(user.id)
                    ?: return PortalResult.Error("Profil pelanggan tidak ditemukan.")
                val session = PortalSession(
                    sessionToken = SecurityUtils.generateSessionToken(),
                    userId = user.id,
                    customerId = customer.id,
                    companyId = user.companyId,
                    role = UserRole.CUSTOMER,
                    createdAt = now,
                    expiresAt = now + SESSION_TTL_MS
                )
                sessionStorage.saveSession(session)
                PortalResult.Success(AuthorizedSessionUser.Customer(toAuthenticatedCustomer(user, customer)))
            }
            UserRole.INTERNAL -> {
                val session = PortalSession(
                    sessionToken = SecurityUtils.generateSessionToken(),
                    userId = user.id,
                    customerId = 0L,
                    companyId = user.companyId,
                    role = UserRole.INTERNAL,
                    createdAt = now,
                    expiresAt = now + SESSION_TTL_MS
                )
                sessionStorage.saveSession(session)
                PortalResult.Success(
                    AuthorizedSessionUser.InternalStaff(
                        userId = user.id,
                        companyId = user.companyId,
                        identifier = user.email,
                        role = user.role
                    )
                )
            }
            UserRole.ADMIN -> {
                val session = PortalSession(
                    sessionToken = SecurityUtils.generateSessionToken(),
                    userId = user.id,
                    customerId = 0L,
                    companyId = user.companyId,
                    role = UserRole.ADMIN,
                    createdAt = now,
                    expiresAt = now + SESSION_TTL_MS
                )
                sessionStorage.saveSession(session)
                PortalResult.Success(
                    AuthorizedSessionUser.Admin(
                        userId = user.id,
                        companyId = user.companyId,
                        identifier = user.email,
                        role = user.role
                    )
                )
            }
            else -> PortalResult.Error("Role akun tidak dikenali.")
        }
    }

    suspend fun logout() {
        sessionStorage.clearSession()
    }

    suspend fun requestPasswordReset(email: String): PortalResult<String> {
        InputValidator.validateEmail(email).errorOrNull?.let { return PortalResult.Error(it) }
        val normalizedEmail = InputValidator.normalizeEmail(email)
        val now = clock()

        val user = userDao.getUserByEmail(normalizedEmail)
        if (user != null && user.role == UserRole.CUSTOMER && user.status == AccountStatus.ACTIVE) {
            val rawToken = SecurityUtils.generateResetToken()
            val tokenHash = SecurityUtils.sha256Hex(rawToken)
            val expiresAt = now + RESET_TOKEN_TTL_MS

            database.withTransaction {
                resetTokenDao.invalidateActiveTokensForUser(user.id, now)
                resetTokenDao.insertToken(
                    PasswordResetTokenEntity(
                        userId = user.id,
                        tokenHash = tokenHash,
                        expiresAt = expiresAt,
                        usedAt = null,
                        createdAt = now
                    )
                )
            }

            _simulatedResetInbox.value = SimulatedResetMail(
                recipientEmailMasked = maskEmail(normalizedEmail),
                token = rawToken,
                expiresAtEpochMs = expiresAt
            )
        }

        return PortalResult.Success(
            "Jika email terdaftar pada sistem kami, kode reset password yang berlaku 15 menit telah disiapkan."
        )
    }

    suspend fun confirmPasswordReset(
        token: String,
        newPassword: String,
        confirmPassword: String
    ): PortalResult<String> {
        val cleanToken = token.trim().uppercase()
        if (cleanToken.isEmpty()) {
            return PortalResult.Error("Kode reset password wajib diisi.")
        }
        InputValidator.validatePassword(newPassword).errorOrNull?.let { return PortalResult.Error(it) }
        InputValidator.validatePasswordConfirmation(newPassword, confirmPassword).errorOrNull?.let {
            return PortalResult.Error(it)
        }

        val now = clock()
        val tokenHash = SecurityUtils.sha256Hex(cleanToken)
        val tokenEntity = resetTokenDao.findValidTokenByHash(tokenHash, now)
            ?: return PortalResult.Error("Kode reset tidak valid atau sudah kedaluwarsa.")

        val user = userDao.getUserById(tokenEntity.userId)
            ?: return PortalResult.Error("Kode reset tidak valid atau sudah kedaluwarsa.")

        if (user.role != UserRole.CUSTOMER || user.status != AccountStatus.ACTIVE) {
            return PortalResult.Error("Akun tidak memenuhi syarat untuk reset password.")
        }

        val (newSalt, newHash) = withContext(Dispatchers.Default) {
            val s = SecurityUtils.generateSalt()
            s to SecurityUtils.hashPassword(newPassword, s)
        }

        database.withTransaction {
            resetTokenDao.markTokenUsed(tokenEntity.id, now)
            userDao.updatePassword(
                userId = user.id,
                companyId = user.companyId,
                passwordHash = newHash,
                passwordSalt = newSalt,
                updatedAt = now
            )
        }
        _simulatedResetInbox.value = null
        return PortalResult.Success("Password berhasil direset. Silakan login menggunakan password baru Anda.")
    }

    suspend fun validateActiveSession(): PortalResult<AuthorizedSessionUser> {
        val session = sessionStorage.getSession()
        val now = clock()
        if (session == null || session.isExpired(now)) {
            sessionStorage.clearSession()
            return PortalResult.Unauthorized()
        }
        val user = userDao.getUserByIdAndCompany(session.userId, session.companyId)
        if (user == null || user.status != AccountStatus.ACTIVE || user.role != session.role) {
            sessionStorage.clearSession()
            return PortalResult.Unauthorized()
        }
        return when (user.role) {
            UserRole.CUSTOMER -> {
                val customer = customerDao.getCustomerByIdAndCompany(session.customerId, session.companyId)
                if (customer == null || customer.userId != user.id || customer.companyId != user.companyId) {
                    sessionStorage.clearSession()
                    PortalResult.Unauthorized()
                } else {
                    PortalResult.Success(AuthorizedSessionUser.Customer(toAuthenticatedCustomer(user, customer)))
                }
            }
            UserRole.INTERNAL -> PortalResult.Success(
                AuthorizedSessionUser.InternalStaff(user.id, user.companyId, user.email, user.role)
            )
            UserRole.ADMIN -> PortalResult.Success(
                AuthorizedSessionUser.Admin(user.id, user.companyId, user.email, user.role)
            )
            else -> {
                sessionStorage.clearSession()
                PortalResult.Unauthorized()
            }
        }
    }

    suspend fun getCompanyInfo(): PortalResult<CompanyInfo> {
        val auth = when (val check = requireAuthorizedCustomer()) {
            is PortalResult.Success -> check.data
            is PortalResult.Error -> return check
            is PortalResult.Unauthorized -> return check
        }
        val company = companyDao.getCompanyById(auth.companyId)
            ?: return PortalResult.Error("Informasi perusahaan tidak ditemukan.")
        return PortalResult.Success(company.toDomain())
    }

    suspend fun updateProfile(
        fullName: String,
        email: String,
        phone: String,
        address: String
    ): PortalResult<AuthenticatedCustomer> {
        val auth = when (val check = requireAuthorizedCustomer()) {
            is PortalResult.Success -> check.data
            is PortalResult.Error -> return check
            is PortalResult.Unauthorized -> return check
        }

        InputValidator.validateFullName(fullName).errorOrNull?.let { return PortalResult.Error(it) }
        InputValidator.validateEmail(email).errorOrNull?.let { return PortalResult.Error(it) }
        InputValidator.validatePhone(phone).errorOrNull?.let { return PortalResult.Error(it) }
        InputValidator.validateAddress(address).errorOrNull?.let { return PortalResult.Error(it) }

        val normalizedEmail = InputValidator.normalizeEmail(email)
        val cleanName = fullName.trim()
        val cleanPhone = phone.trim()
        val cleanAddress = address.trim()
        val now = clock()

        val updated = database.withTransaction {
            val existingOther = userDao.getUserByEmailExcludingId(normalizedEmail, auth.userId)
            if (existingOther != null) {
                return@withTransaction null
            }

            userDao.updateEmail(
                userId = auth.userId,
                companyId = auth.companyId,
                newEmail = normalizedEmail,
                updatedAt = now
            )
            customerDao.updateCustomerEmail(
                customerId = auth.customerId,
                companyId = auth.companyId,
                email = normalizedEmail,
                updatedAt = now
            )
            customerDao.updateProfileFields(
                customerId = auth.customerId,
                userId = auth.userId,
                companyId = auth.companyId,
                fullName = cleanName,
                phone = cleanPhone,
                address = cleanAddress,
                updatedAt = now
            )

            val freshUser = userDao.getUserByIdAndCompany(auth.userId, auth.companyId)!!
            val freshCustomer = customerDao.getCustomerByIdAndCompany(auth.customerId, auth.companyId)!!
            toAuthenticatedCustomer(freshUser, freshCustomer)
        }

        return if (updated == null) {
            PortalResult.Error("Email sudah digunakan oleh akun lain.")
        } else {
            PortalResult.Success(updated)
        }
    }

    suspend fun changePassword(
        currentPassword: String,
        newPassword: String,
        confirmNewPassword: String
    ): PortalResult<String> {
        val auth = when (val check = requireAuthorizedCustomer()) {
            is PortalResult.Success -> check.data
            is PortalResult.Error -> return check
            is PortalResult.Unauthorized -> return check
        }

        if (currentPassword.isEmpty()) {
            return PortalResult.Error("Password lama wajib diisi.")
        }
        InputValidator.validatePassword(newPassword).errorOrNull?.let { return PortalResult.Error(it) }
        InputValidator.validatePasswordConfirmation(newPassword, confirmNewPassword).errorOrNull?.let {
            return PortalResult.Error(it)
        }

        val user = userDao.getUserByIdAndCompany(auth.userId, auth.companyId)
            ?: return PortalResult.Unauthorized()

        val oldOk = withContext(Dispatchers.Default) {
            SecurityUtils.verifyPassword(currentPassword, user.passwordSalt, user.passwordHash)
        }
        if (!oldOk) {
            return PortalResult.Error("Password lama tidak sesuai.")
        }

        if (currentPassword == newPassword) {
            return PortalResult.Error("Password baru harus berbeda dari password lama.")
        }

        val (newSalt, newHash) = withContext(Dispatchers.Default) {
            val s = SecurityUtils.generateSalt()
            s to SecurityUtils.hashPassword(newPassword, s)
        }
        userDao.updatePassword(
            userId = user.id,
            companyId = user.companyId,
            passwordHash = newHash,
            passwordSalt = newSalt,
            updatedAt = clock()
        )
        return PortalResult.Success("Password berhasil diperbarui.")
    }

    suspend fun queryTransactions(filter: TransactionQueryFilter): PortalResult<PaginatedTransactions> {
        val auth = when (val check = requireAuthorizedCustomer()) {
            is PortalResult.Success -> check.data
            is PortalResult.Error -> return check
            is PortalResult.Unauthorized -> return check
        }

        val allRecords = transactionDao.getTransactionsForCustomer(auth.customerId, auth.companyId)
        val filtered = filterAndSortTransactions(allRecords, filter, clock())
        val pageSize = filter.pageSize.coerceAtLeast(1)
        val totalPages = if (filtered.isEmpty()) 1 else ((filtered.size + pageSize - 1) / pageSize)
        val safePage = filter.page.coerceIn(1, totalPages)
        val fromIdx = (safePage - 1) * pageSize
        val toIdx = (fromIdx + pageSize).coerceAtMost(filtered.size)
        val pageItems = if (fromIdx < filtered.size) filtered.subList(fromIdx, toIdx) else emptyList()

        return PortalResult.Success(
            PaginatedTransactions(
                items = pageItems.map { it.toSummary() },
                totalFilteredCount = filtered.size,
                totalAllCount = allRecords.size,
                currentPage = safePage,
                totalPages = totalPages
            )
        )
    }

    suspend fun getTransactionDetail(transactionId: Long): PortalResult<PortalTransactionDetail> {
        val auth = when (val check = requireAuthorizedCustomer()) {
            is PortalResult.Success -> check.data
            is PortalResult.Error -> return check
            is PortalResult.Unauthorized -> return check
        }

        val detail = transactionDao.getTransactionDetailForCustomer(
            transactionId = transactionId,
            customerId = auth.customerId,
            companyId = auth.companyId
        ) ?: return PortalResult.Error("Transaksi tidak ditemukan atau Anda tidak memiliki akses.")

        return PortalResult.Success(detail.toDetail())
    }

    suspend fun submitSupportMessage(
        senderName: String,
        senderEmail: String,
        category: String,
        subject: String,
        message: String
    ): PortalResult<PortalSupportMessage> {
        val auth = when (val check = requireAuthorizedCustomer()) {
            is PortalResult.Success -> check.data
            is PortalResult.Error -> return check
            is PortalResult.Unauthorized -> return check
        }

        InputValidator.validateSupportMessage(
            senderName = senderName,
            senderEmail = senderEmail,
            category = category,
            subject = subject,
            message = message
        ).errorOrNull?.let { return PortalResult.Error(it) }

        val now = clock()
        val cleanName = senderName.trim()
        val cleanEmail = InputValidator.normalizeEmail(senderEmail)
        val cleanSubject = subject.trim()
        val cleanMessage = message.trim()

        val lastTimestamp = supportMessageDao.getLastMessageTimestamp(auth.customerId, auth.companyId)
        if (lastTimestamp != null && (now - lastTimestamp) < SUPPORT_COOLDOWN_MS) {
            return PortalResult.Error(
                "Mohon tunggu 30 detik sebelum mengirim pesan bantuan berikutnya.",
                isRateLimited = true
            )
        }

        val recentCount = supportMessageDao.countRecentMessages(
            customerId = auth.customerId,
            companyId = auth.companyId,
            sinceEpochMs = now - ONE_HOUR_MS
        )
        if (recentCount >= MAX_SUPPORT_MESSAGES_PER_HOUR) {
            return PortalResult.Error(
                "Batas pengiriman pesan bantuan tercapai (maksimal $MAX_SUPPORT_MESSAGES_PER_HOUR pesan per jam).",
                isRateLimited = true
            )
        }

        val existingRecent = supportMessageDao.getMessagesForCustomer(auth.customerId, auth.companyId)
            .firstOrNull { (now - it.createdAt) < DUPLICATE_WINDOW_MS }
        if (existingRecent != null &&
            existingRecent.subject.equals(cleanSubject, ignoreCase = true) &&
            existingRecent.message.equals(cleanMessage, ignoreCase = true)
        ) {
            return PortalResult.Error("Pesan yang sama baru saja Anda kirimkan.")
        }

        val savedEntity = database.withTransaction {
            val entity = SupportMessageEntity(
                companyId = auth.companyId,
                customerId = auth.customerId,
                senderName = cleanName,
                senderEmail = cleanEmail,
                category = category,
                subject = cleanSubject,
                message = cleanMessage,
                status = "Terkirim",
                createdAt = now,
                updatedAt = now
            )
            val id = supportMessageDao.insertMessage(entity)

            notificationDao.insertNotification(
                NotificationEntity(
                    companyId = auth.companyId,
                    customerId = auth.customerId,
                    eventType = NotificationEventType.SUPPORT_UPDATE,
                    title = "Pesan bantuan terkirim",
                    message = "Pesan \"$cleanSubject\" telah diterima dan diteruskan ke tim dukungan kami.",
                    targetRoute = ROUTE_HELP,
                    referenceId = id,
                    isRead = false,
                    createdAt = now
                )
            )
            entity.copy(id = id)
        }

        return PortalResult.Success(savedEntity.toDomain())
    }

    suspend fun markNotificationRead(notificationId: Long): PortalResult<Unit> {
        val auth = when (val check = requireAuthorizedCustomer()) {
            is PortalResult.Success -> check.data
            is PortalResult.Error -> return check
            is PortalResult.Unauthorized -> return check
        }
        val updatedRows = notificationDao.markAsRead(notificationId, auth.customerId, auth.companyId)
        return if (updatedRows > 0) {
            PortalResult.Success(Unit)
        } else {
            PortalResult.Error("Notifikasi tidak ditemukan.")
        }
    }

    suspend fun markAllNotificationsRead(): PortalResult<Unit> {
        val auth = when (val check = requireAuthorizedCustomer()) {
            is PortalResult.Success -> check.data
            is PortalResult.Error -> return check
            is PortalResult.Unauthorized -> return check
        }
        notificationDao.markAllAsRead(auth.customerId, auth.companyId)
        return PortalResult.Success(Unit)
    }

    // =========================================================================
    // INTERNAL STAFF (#internal) & ADMIN (@admin) BACKEND METHODS
    // =========================================================================

    private suspend fun requireStaffOrAdmin(): PortalResult<AuthorizedSessionUser> {
        val check = validateActiveSession()
        if (check !is PortalResult.Success) return check
        val user = check.data
        return if (user is AuthorizedSessionUser.InternalStaff || user is AuthorizedSessionUser.Admin) {
            PortalResult.Success(user)
        } else {
            PortalResult.Unauthorized("Akses ditolak. Fitur ini hanya untuk Tim Internal atau Admin.")
        }
    }

    private suspend fun requireAdminOnly(): PortalResult<AuthorizedSessionUser.Admin> {
        return when (val check = validateActiveSession()) {
            is PortalResult.Error -> check
            is PortalResult.Unauthorized -> check
            is PortalResult.Success -> {
                val user = check.data
                if (user is AuthorizedSessionUser.Admin) {
                    PortalResult.Success(user)
                } else {
                    PortalResult.Unauthorized("Akses ditolak. Fitur ini khusus untuk Admin (@admin).")
                }
            }
        }
    }

    suspend fun getCompanyProducts(): PortalResult<List<ProductCatalogItem>> {
        val auth = when (val check = requireStaffOrAdmin()) {
            is PortalResult.Success -> check.data
            is PortalResult.Error -> return check
            is PortalResult.Unauthorized -> return check
        }
        val items = productDao.getActiveProductsByCompany(auth.companyId).map {
            ProductCatalogItem(it.id, it.sku, it.name, it.unitPrice, it.stock)
        }
        return PortalResult.Success(items)
    }

    @OptIn(ExperimentalCoroutinesApi::class)
    fun observeStaffProducts(): Flow<List<StoreProduct>> {
        return observeAuthorizedSessionUser().flatMapLatest { auth ->
            if (auth !is AuthorizedSessionUser.InternalStaff && auth !is AuthorizedSessionUser.Admin) {
                flowOf(emptyList())
            } else {
                combine(
                    productDao.observeAllProductsByCompany(auth.companyId),
                    transactionDao.observeProductSalesStats(auth.companyId)
                ) { products, stats ->
                    val salesMap = stats.associate { it.productId to it.totalSold }
                    products.map { it.toStoreProduct(salesMap[it.id] ?: 0) }
                }
            }
        }
    }

    suspend fun staffUpdateCatalogProduct(
        productId: Long,
        stock: Int,
        unitPrice: Double,
        promoActive: Boolean,
        promoDiscountPercent: Int,
        promoLabel: String,
        isActive: Boolean
    ): PortalResult<Unit> {
        val auth = when (val check = requireStaffOrAdmin()) {
            is PortalResult.Success -> check.data
            is PortalResult.Error -> return check
            is PortalResult.Unauthorized -> return check
        }
        if (stock < 0) return PortalResult.Error("Stok produk tidak boleh negatif.")
        if (unitPrice <= 0.0) return PortalResult.Error("Harga satuan harus lebih dari 0.")
        if (promoActive && promoDiscountPercent !in 1..90) {
            return PortalResult.Error("Persentase promo aktif harus antara 1% - 90%.")
        }
        val rows = productDao.updateCatalogProduct(
            productId = productId,
            companyId = auth.companyId,
            stock = stock,
            unitPrice = unitPrice,
            promoActive = promoActive,
            promoDiscountPercent = if (promoActive) promoDiscountPercent else 0,
            promoLabel = if (promoActive) promoLabel.trim().ifBlank { "Promo Resmi" } else "",
            isActive = isActive
        )
        return if (rows > 0) PortalResult.Success(Unit) else PortalResult.Error("Produk tidak ditemukan.")
    }

    suspend fun staffCreateTransaction(
        customerId: Long,
        productId: Long,
        quantity: Int,
        status: TransactionStatus,
        customerNotes: String?,
        internalNotes: String?
    ): PortalResult<Long> {
        val auth = when (val check = requireStaffOrAdmin()) {
            is PortalResult.Success -> check.data
            is PortalResult.Error -> return check
            is PortalResult.Unauthorized -> return check
        }
        if (quantity <= 0) return PortalResult.Error("Jumlah item minimal 1.")

        val now = clock()
        return try {
            val txId = database.withTransaction {
                val customer = customerDao.getCustomerByIdAndCompany(customerId, auth.companyId)
                    ?: throw IllegalArgumentException("Pelanggan tidak ditemukan.")
                val product = productDao.getProductByIdAndCompany(productId, auth.companyId)
                    ?: throw IllegalArgumentException("Produk tidak ditemukan.")

                val lineTotal = product.unitPrice * quantity
                val txNumber = "TRX-${(now / 1000L) % 100000L}-${customer.id}"
                val newTxId = transactionDao.insertTransaction(
                    TransactionEntity(
                        companyId = auth.companyId,
                        customerId = customer.id,
                        transactionNumber = txNumber,
                        transactionDate = now,
                        subtotalAmount = lineTotal,
                        shippingCost = 0.0,
                        discountAmount = 0.0,
                        totalAmount = lineTotal,
                        status = status.label,
                        paymentMethod = "CRM Manual",
                        paymentStatus = PaymentStatus.UNPAID.name,
                        guestName = customer.fullName,
                        guestEmail = customer.email,
                        guestPhone = customer.phone,
                        customerNotes = customerNotes?.trim()?.takeIf { it.isNotEmpty() },
                        internalNotes = internalNotes?.trim()?.takeIf { it.isNotEmpty() },
                        createdAt = now,
                        updatedAt = now
                    )
                )
                transactionDao.insertTransactionItems(
                    listOf(
                        TransactionItemEntity(
                            transactionId = newTxId,
                            productId = product.id,
                            productNameSnapshot = product.name,
                            quantity = quantity,
                            unitPrice = product.unitPrice,
                            lineTotal = lineTotal
                        )
                    )
                )
                notificationDao.insertNotification(
                    NotificationEntity(
                        companyId = auth.companyId,
                        customerId = customer.id,
                        eventType = NotificationEventType.TRANSACTION_CREATED,
                        title = "Transaksi baru $txNumber",
                        message = "Transaksi baru dengan status ${status.label} telah dicatat pada akun Anda.",
                        targetRoute = "$ROUTE_TRANSACTIONS/$newTxId",
                        referenceId = newTxId,
                        isRead = false,
                        createdAt = now
                    )
                )
                newTxId
            }
            PortalResult.Success(txId)
        } catch (e: Exception) {
            PortalResult.Error(e.message ?: "Gagal membuat transaksi.")
        }
    }

    suspend fun staffUpdateTransaction(
        transactionId: Long,
        newStatus: TransactionStatus,
        customerNotes: String?,
        internalNotes: String?,
        shippingTrackingInfo: String? = null
    ): PortalResult<Unit> {
        val auth = when (val check = requireStaffOrAdmin()) {
            is PortalResult.Success -> check.data
            is PortalResult.Error -> return check
            is PortalResult.Unauthorized -> return check
        }
        val now = clock()
        val existing = transactionDao.getTransactionByIdAndCompany(transactionId, auth.companyId)
            ?: return PortalResult.Error("Transaksi tidak ditemukan.")

        database.withTransaction {
            transactionDao.updateTransactionByStaff(
                transactionId = transactionId,
                companyId = auth.companyId,
                newStatus = newStatus.label,
                customerNotes = customerNotes?.trim()?.takeIf { it.isNotEmpty() },
                internalNotes = internalNotes?.trim()?.takeIf { it.isNotEmpty() },
                shippingTrackingInfo = shippingTrackingInfo?.trim()?.takeIf { it.isNotEmpty() } ?: existing.shippingTrackingInfo,
                updatedAt = now
            )
            notificationDao.insertNotification(
                NotificationEntity(
                    companyId = auth.companyId,
                    customerId = existing.customerId,
                    eventType = NotificationEventType.TRANSACTION_STATUS_CHANGED,
                    title = "Status transaksi diperbarui",
                    message = "Transaksi ${existing.transactionNumber} kini berstatus ${newStatus.label}.",
                    targetRoute = "$ROUTE_TRANSACTIONS/$transactionId",
                    referenceId = transactionId,
                    isRead = false,
                    createdAt = now
                )
            )
        }
        return PortalResult.Success(Unit)
    }

    suspend fun staffConfirmVerifiedPayment(
        transactionId: Long,
        paymentMethod: String,
        paymentReference: String
    ): PortalResult<Unit> {
        val auth = when (val check = requireStaffOrAdmin()) {
            is PortalResult.Success -> check.data
            is PortalResult.Error -> return check
            is PortalResult.Unauthorized -> return check
        }
        val cleanRef = paymentReference.trim()
        if (cleanRef.length < 4) {
            return PortalResult.Error("Nomor referensi pembayaran resmi wajib diisi (minimal 4 karakter).")
        }
        val now = clock()
        val existing = transactionDao.getTransactionByIdAndCompany(transactionId, auth.companyId)
            ?: return PortalResult.Error("Pesanan tidak ditemukan.")

        database.withTransaction {
            val nextStatus = if (TransactionStatus.fromString(existing.status) == TransactionStatus.PENDING) {
                TransactionStatus.PROCESSING.label
            } else {
                existing.status
            }
            transactionDao.updatePaymentDetails(
                transactionId = existing.id,
                companyId = auth.companyId,
                paymentMethod = paymentMethod.trim().ifBlank { existing.paymentMethod.ifBlank { "Verifikasi Resmi CRM" } },
                paymentStatus = PaymentStatus.PAID.name,
                paymentReference = cleanRef,
                paidAtEpochMs = now,
                orderStatus = nextStatus,
                updatedAt = now
            )
            notificationDao.insertNotification(
                NotificationEntity(
                    companyId = auth.companyId,
                    customerId = existing.customerId,
                    eventType = NotificationEventType.TRANSACTION_STATUS_CHANGED,
                    title = "Pembayaran pesanan terkonfirmasi",
                    message = "Pembayaran ${existing.transactionNumber} ($cleanRef) telah diverifikasi tim kami.",
                    targetRoute = "$ROUTE_TRANSACTIONS/${existing.id}",
                    referenceId = existing.id,
                    isRead = false,
                    createdAt = now
                )
            )
        }
        return PortalResult.Success(Unit)
    }

    suspend fun staffUpdateSupportTicketStatus(
        messageId: Long,
        newStatus: String,
        resolutionNote: String = ""
    ): PortalResult<Unit> {
        val auth = when (val check = requireStaffOrAdmin()) {
            is PortalResult.Success -> check.data
            is PortalResult.Error -> return check
            is PortalResult.Unauthorized -> return check
        }
        val cleanStatus = newStatus.trim()
        if (cleanStatus.isEmpty()) return PortalResult.Error("Status tiket wajib diisi.")
        val now = clock()
        val msg = supportMessageDao.getMessageByIdAndCompany(messageId, auth.companyId)
            ?: return PortalResult.Error("Tiket bantuan tidak ditemukan.")
        val finalNote = resolutionNote.trim().ifBlank { msg.resolutionNote }

        database.withTransaction {
            supportMessageDao.updateMessageResolutionForInternalCrm(
                messageId = messageId,
                companyId = auth.companyId,
                status = cleanStatus,
                resolutionNote = finalNote,
                handledBy = auth.identifier,
                updatedAt = now
            )
            notificationDao.insertNotification(
                NotificationEntity(
                    companyId = auth.companyId,
                    customerId = msg.customerId,
                    eventType = NotificationEventType.SUPPORT_UPDATE,
                    title = "Pembaruan pesan bantuan",
                    message = "Tiket \"${msg.subject}\" kini berstatus: $cleanStatus.",
                    targetRoute = ROUTE_HELP,
                    referenceId = messageId,
                    isRead = false,
                    createdAt = now
                )
            )
        }
        return PortalResult.Success(Unit)
    }

    // =========================================================================
    // INTERNAL STAFF (#internal) & ADMIN (@admin) B2C CRM OPERATIONS
    // =========================================================================

    suspend fun staffUpdateB2cCustomerProfile(
        customerId: Long,
        whatsapp: String,
        city: String,
        category: String,
        crmStatus: String,
        internalNotes: String
    ): PortalResult<Unit> {
        val auth = when (val check = requireStaffOrAdmin()) {
            is PortalResult.Success -> check.data
            is PortalResult.Error -> return check
            is PortalResult.Unauthorized -> return check
        }
        val customer = customerDao.getCustomerByIdAndCompany(customerId, auth.companyId)
            ?: return PortalResult.Error("Pelanggan B2C tidak ditemukan.")
        val now = clock()
        database.withTransaction {
            customerDao.updateB2cCrmProfile(
                customerId = customer.id,
                companyId = auth.companyId,
                whatsapp = whatsapp.trim(),
                city = city.trim(),
                category = category.trim().ifBlank { "Retail" },
                crmStatus = crmStatus.trim().ifBlank { "Aktif" },
                internalNotes = internalNotes.trim(),
                updatedAt = now
            )
            b2cActivityDao.insertActivity(
                B2cCustomerActivityEntity(
                    companyId = auth.companyId,
                    customerId = customer.id,
                    activityType = "Profile Update",
                    channel = "CRM Internal",
                    title = "Profil B2C Diperbarui",
                    description = "Kategori: ${category.trim().ifBlank { "Retail" }} • Status: ${crmStatus.trim().ifBlank { "Aktif" }}",
                    createdBy = auth.identifier,
                    createdAt = now
                )
            )
        }
        return PortalResult.Success(Unit)
    }

    suspend fun staffAddB2cCustomerActivity(
        customerId: Long,
        activityType: String,
        channel: String,
        title: String,
        description: String,
        followUpDaysOffset: Int? = null
    ): PortalResult<Unit> {
        val auth = when (val check = requireStaffOrAdmin()) {
            is PortalResult.Success -> check.data
            is PortalResult.Error -> return check
            is PortalResult.Unauthorized -> return check
        }
        if (title.trim().length < 2) return PortalResult.Error("Judul aktivitas/follow-up wajib diisi.")
        customerDao.getCustomerByIdAndCompany(customerId, auth.companyId)
            ?: return PortalResult.Error("Pelanggan B2C tidak ditemukan.")
        val now = clock()
        val followUpAt = followUpDaysOffset?.takeIf { it >= 0 }?.let { now + it.toLong() * DAY_MS }
        b2cActivityDao.insertActivity(
            B2cCustomerActivityEntity(
                companyId = auth.companyId,
                customerId = customerId,
                activityType = activityType.trim().ifBlank { "Communication" },
                channel = channel.trim().ifBlank { "WhatsApp" },
                title = title.trim(),
                description = description.trim(),
                followUpAt = followUpAt,
                isFollowUpDone = false,
                createdBy = auth.identifier,
                createdAt = now
            )
        )
        return PortalResult.Success(Unit)
    }

    suspend fun staffToggleB2cFollowUpDone(activityId: Long, done: Boolean): PortalResult<Unit> {
        val auth = when (val check = requireStaffOrAdmin()) {
            is PortalResult.Success -> check.data
            is PortalResult.Error -> return check
            is PortalResult.Unauthorized -> return check
        }
        b2cActivityDao.setFollowUpDone(activityId, auth.companyId, done)
        return PortalResult.Success(Unit)
    }

    // =========================================================================
    // INTERNAL STAFF (#internal) & ADMIN (@admin) B2B CRM OPERATIONS
    // =========================================================================

    suspend fun staffCreateB2bCompany(input: B2bCompanyInput): PortalResult<B2bCompanyRecord> {
        val auth = when (val check = requireStaffOrAdmin()) {
            is PortalResult.Success -> check.data
            is PortalResult.Error -> return check
            is PortalResult.Unauthorized -> return check
        }
        if (input.ptName.trim().length < 2) return PortalResult.Error("Nama PT/Perusahaan wajib diisi.")
        if (input.industry.trim().length < 2) return PortalResult.Error("Bidang industri wajib diisi.")
        if (input.address.trim().length < 3) return PortalResult.Error("Alamat perusahaan wajib diisi.")
        if (input.city.trim().length < 2) return PortalResult.Error("Kota perusahaan wajib diisi.")
        if (input.companyPhone.trim().isEmpty() && input.companyEmail.trim().isEmpty()) {
            return PortalResult.Error("Nomor telepon atau email perusahaan wajib diisi.")
        }
        val validPics = input.pics.filter { it.fullName.trim().isNotEmpty() }
        if (validPics.isEmpty()) {
            return PortalResult.Error("Minimal 1 Penanggung Jawab (PIC) perusahaan wajib diisi.")
        }
        if (validPics.any { it.whatsappPhone.trim().length < 6 }) {
            return PortalResult.Error("Nomor WhatsApp/telepon setiap PIC wajib valid (minimal 6 digit).")
        }

        val now = clock()
        val chosenStatus = input.prospectStatus.trim().takeIf { it in B2bProspectStatuses.ALL }
            ?: B2bProspectStatuses.NEW_LEAD

        val newId = database.withTransaction {
            val companyIdB2b = b2bDao.insertCompany(
                B2bCompanyEntity(
                    companyId = auth.companyId,
                    ptName = input.ptName.trim(),
                    brandName = input.brandName.trim(),
                    industry = input.industry.trim(),
                    address = input.address.trim(),
                    city = input.city.trim(),
                    country = input.country.trim().ifBlank { "Indonesia" },
                    website = input.website.trim(),
                    companyPhone = input.companyPhone.trim(),
                    companyEmail = input.companyEmail.trim(),
                    npwp = input.npwp.trim(),
                    companySize = input.companySize.trim(),
                    leadSource = input.leadSource.trim().ifBlank { "Manual Entry" },
                    interestedProduct = input.interestedProduct.trim(),
                    businessNeeds = input.businessNeeds.trim(),
                    estimatedValueIdr = input.estimatedValueIdr.coerceAtLeast(0.0),
                    cooperationNotes = input.cooperationNotes.trim(),
                    assignedStaff = input.assignedStaff.trim().ifBlank { auth.identifier },
                    prospectStatus = chosenStatus,
                    lifecycleStage = B2bLifecycleStage.PROSPECT,
                    initialCommunicationNote = input.initialCommunicationNote.trim(),
                    isArchived = false,
                    convertedAt = null,
                    convertedBy = null,
                    createdAt = now,
                    updatedAt = now
                )
            )

            validPics.forEachIndexed { idx, pic ->
                b2bDao.insertPic(
                    B2bPicEntity(
                        companyId = auth.companyId,
                        b2bCompanyId = companyIdB2b,
                        fullName = pic.fullName.trim(),
                        jobTitle = pic.jobTitle.trim(),
                        department = pic.department.trim(),
                        whatsappPhone = pic.whatsappPhone.trim(),
                        email = pic.email.trim(),
                        relationshipNotes = pic.relationshipNotes.trim(),
                        isPrimary = pic.isPrimary || idx == 0,
                        createdAt = now
                    )
                )
            }

            b2bDao.insertActivity(
                B2bActivityEntity(
                    companyId = auth.companyId,
                    b2bCompanyId = companyIdB2b,
                    activityType = "Lead Created",
                    channel = "CRM Internal",
                    summary = "Perusahaan ditambahkan ke B2B Prospects ($chosenStatus)",
                    detail = input.initialCommunicationNote.trim().ifBlank {
                        "Prospek dibuat oleh ${auth.identifier} dengan ${validPics.size} PIC."
                    },
                    nextFollowUpAt = now + 2L * DAY_MS,
                    isFollowUpDone = false,
                    createdBy = auth.identifier,
                    createdAt = now
                )
            )
            companyIdB2b
        }

        val createdEntity = b2bDao.getB2bCompanyById(newId, auth.companyId)!!
        val pics = b2bDao.getPicsForB2bCompany(newId, auth.companyId)
        val activities = b2bDao.getActivitiesForB2bCompany(newId, auth.companyId)
        b2bDraftStorage.clearDraft()
        return PortalResult.Success(createdEntity.toB2bDomain(pics, activities))
    }

    suspend fun staffUpdateB2bCompany(
        b2bCompanyId: Long,
        input: B2bCompanyInput
    ): PortalResult<Unit> {
        val auth = when (val check = requireStaffOrAdmin()) {
            is PortalResult.Success -> check.data
            is PortalResult.Error -> return check
            is PortalResult.Unauthorized -> return check
        }
        val existing = b2bDao.getB2bCompanyById(b2bCompanyId, auth.companyId)
            ?: return PortalResult.Error("Perusahaan B2B tidak ditemukan.")
        if (input.ptName.trim().length < 2) return PortalResult.Error("Nama PT/Perusahaan wajib diisi.")
        if (input.industry.trim().length < 2) return PortalResult.Error("Bidang industri wajib diisi.")
        if (input.address.trim().length < 3) return PortalResult.Error("Alamat perusahaan wajib diisi.")

        val now = clock()
        database.withTransaction {
            b2bDao.updateCompany(
                existing.copy(
                    ptName = input.ptName.trim(),
                    brandName = input.brandName.trim(),
                    industry = input.industry.trim(),
                    address = input.address.trim(),
                    city = input.city.trim(),
                    country = input.country.trim().ifBlank { "Indonesia" },
                    website = input.website.trim(),
                    companyPhone = input.companyPhone.trim(),
                    companyEmail = input.companyEmail.trim(),
                    npwp = input.npwp.trim(),
                    companySize = input.companySize.trim(),
                    leadSource = input.leadSource.trim(),
                    interestedProduct = input.interestedProduct.trim(),
                    businessNeeds = input.businessNeeds.trim(),
                    estimatedValueIdr = input.estimatedValueIdr.coerceAtLeast(0.0),
                    cooperationNotes = input.cooperationNotes.trim(),
                    assignedStaff = input.assignedStaff.trim().ifBlank { existing.assignedStaff },
                    initialCommunicationNote = input.initialCommunicationNote.trim(),
                    updatedAt = now
                )
            )
            b2bDao.insertActivity(
                B2bActivityEntity(
                    companyId = auth.companyId,
                    b2bCompanyId = b2bCompanyId,
                    activityType = "Note",
                    channel = "CRM Internal",
                    summary = "Data Perusahaan Diperbarui",
                    detail = "Informasi perusahaan & kerja sama diperbarui oleh ${auth.identifier}.",
                    createdBy = auth.identifier,
                    createdAt = now
                )
            )
        }
        return PortalResult.Success(Unit)
    }

    suspend fun staffUpdateB2bProspectStatus(
        b2bCompanyId: Long,
        newStatus: String,
        note: String = ""
    ): PortalResult<Unit> {
        val auth = when (val check = requireStaffOrAdmin()) {
            is PortalResult.Success -> check.data
            is PortalResult.Error -> return check
            is PortalResult.Unauthorized -> return check
        }
        if (newStatus !in B2bProspectStatuses.ALL) {
            return PortalResult.Error("Status prospek B2B tidak valid.")
        }
        val existing = b2bDao.getB2bCompanyById(b2bCompanyId, auth.companyId)
            ?: return PortalResult.Error("Perusahaan B2B tidak ditemukan.")
        val now = clock()
        database.withTransaction {
            b2bDao.updateCompany(
                existing.copy(
                    prospectStatus = newStatus,
                    updatedAt = now
                )
            )
            b2bDao.insertActivity(
                B2bActivityEntity(
                    companyId = auth.companyId,
                    b2bCompanyId = b2bCompanyId,
                    activityType = "Status Change",
                    channel = "CRM Internal",
                    summary = "Status diubah: ${existing.prospectStatus} → $newStatus",
                    detail = note.trim().ifBlank { "Diperbarui oleh ${auth.identifier}." },
                    createdBy = auth.identifier,
                    createdAt = now
                )
            )
        }
        return PortalResult.Success(Unit)
    }

    suspend fun staffAddB2bPic(b2bCompanyId: Long, pic: B2bPicInput): PortalResult<Unit> {
        val auth = when (val check = requireStaffOrAdmin()) {
            is PortalResult.Success -> check.data
            is PortalResult.Error -> return check
            is PortalResult.Unauthorized -> return check
        }
        b2bDao.getB2bCompanyById(b2bCompanyId, auth.companyId)
            ?: return PortalResult.Error("Perusahaan B2B tidak ditemukan.")
        if (pic.fullName.trim().length < 2) return PortalResult.Error("Nama lengkap PIC wajib diisi.")
        if (pic.whatsappPhone.trim().length < 6) return PortalResult.Error("Nomor WhatsApp/telepon PIC wajib valid.")
        val now = clock()
        database.withTransaction {
            b2bDao.insertPic(
                B2bPicEntity(
                    companyId = auth.companyId,
                    b2bCompanyId = b2bCompanyId,
                    fullName = pic.fullName.trim(),
                    jobTitle = pic.jobTitle.trim(),
                    department = pic.department.trim(),
                    whatsappPhone = pic.whatsappPhone.trim(),
                    email = pic.email.trim(),
                    relationshipNotes = pic.relationshipNotes.trim(),
                    isPrimary = pic.isPrimary,
                    createdAt = now
                )
            )
            b2bDao.insertActivity(
                B2bActivityEntity(
                    companyId = auth.companyId,
                    b2bCompanyId = b2bCompanyId,
                    activityType = "Note",
                    channel = "CRM Internal",
                    summary = "PIC baru ditambahkan: ${pic.fullName.trim()}",
                    detail = "${pic.jobTitle.trim()} (${pic.department.trim()}) • ${pic.whatsappPhone.trim()}",
                    createdBy = auth.identifier,
                    createdAt = now
                )
            )
        }
        return PortalResult.Success(Unit)
    }

    suspend fun staffDeleteB2bPic(b2bCompanyId: Long, picId: Long): PortalResult<Unit> {
        val auth = when (val check = requireStaffOrAdmin()) {
            is PortalResult.Success -> check.data
            is PortalResult.Error -> return check
            is PortalResult.Unauthorized -> return check
        }
        val pics = b2bDao.getPicsForB2bCompany(b2bCompanyId, auth.companyId)
        if (pics.size <= 1) {
            return PortalResult.Error("Perusahaan harus memiliki minimal 1 PIC aktif.")
        }
        b2bDao.deletePic(picId, auth.companyId)
        return PortalResult.Success(Unit)
    }

    suspend fun staffAddB2bActivity(
        b2bCompanyId: Long,
        activityType: String,
        channel: String,
        summary: String,
        detail: String,
        followUpDaysOffset: Int? = null
    ): PortalResult<Unit> {
        val auth = when (val check = requireStaffOrAdmin()) {
            is PortalResult.Success -> check.data
            is PortalResult.Error -> return check
            is PortalResult.Unauthorized -> return check
        }
        b2bDao.getB2bCompanyById(b2bCompanyId, auth.companyId)
            ?: return PortalResult.Error("Perusahaan B2B tidak ditemukan.")
        if (summary.trim().length < 2) return PortalResult.Error("Ringkasan catatan/aktivitas wajib diisi.")
        val now = clock()
        val nextFollowUp = followUpDaysOffset?.takeIf { it >= 0 }?.let { now + it.toLong() * DAY_MS }
        database.withTransaction {
            b2bDao.insertActivity(
                B2bActivityEntity(
                    companyId = auth.companyId,
                    b2bCompanyId = b2bCompanyId,
                    activityType = activityType.trim().ifBlank { "Communication" },
                    channel = channel.trim().ifBlank { "WhatsApp" },
                    summary = summary.trim(),
                    detail = detail.trim(),
                    nextFollowUpAt = nextFollowUp,
                    isFollowUpDone = false,
                    createdBy = auth.identifier,
                    createdAt = now
                )
            )
            b2bDao.getB2bCompanyById(b2bCompanyId, auth.companyId)?.let { comp ->
                b2bDao.updateCompany(comp.copy(updatedAt = now))
            }
        }
        return PortalResult.Success(Unit)
    }

    suspend fun staffToggleB2bFollowUpDone(activityId: Long, done: Boolean): PortalResult<Unit> {
        val auth = when (val check = requireStaffOrAdmin()) {
            is PortalResult.Success -> check.data
            is PortalResult.Error -> return check
            is PortalResult.Unauthorized -> return check
        }
        b2bDao.setActivityFollowUpDone(activityId, auth.companyId, done)
        return PortalResult.Success(Unit)
    }

    suspend fun staffArchiveB2bCompany(b2bCompanyId: Long, archived: Boolean): PortalResult<Unit> {
        val auth = when (val check = requireStaffOrAdmin()) {
            is PortalResult.Success -> check.data
            is PortalResult.Error -> return check
            is PortalResult.Unauthorized -> return check
        }
        val existing = b2bDao.getB2bCompanyById(b2bCompanyId, auth.companyId)
            ?: return PortalResult.Error("Perusahaan B2B tidak ditemukan.")
        if (existing.lifecycleStage == B2bLifecycleStage.CUSTOMER && auth !is AuthorizedSessionUser.Admin) {
            return PortalResult.Unauthorized("Hanya Admin (@admin) yang dapat mengarsipkan data B2B Customer resmi.")
        }
        val now = clock()
        database.withTransaction {
            b2bDao.updateCompany(existing.copy(isArchived = archived, updatedAt = now))
            b2bDao.insertActivity(
                B2bActivityEntity(
                    companyId = auth.companyId,
                    b2bCompanyId = b2bCompanyId,
                    activityType = "Archive",
                    channel = "CRM Internal",
                    summary = if (archived) "Perusahaan diarsipkan" else "Arsip perusahaan dipulihkan",
                    detail = "Aksi dilakukan oleh ${auth.identifier}.",
                    createdBy = auth.identifier,
                    createdAt = now
                )
            )
        }
        return PortalResult.Success(Unit)
    }

    suspend fun staffConvertB2bProspectToCustomer(b2bCompanyId: Long): PortalResult<B2bCompanyRecord> {
        val auth = when (val check = requireStaffOrAdmin()) {
            is PortalResult.Success -> check.data
            is PortalResult.Error -> return check
            is PortalResult.Unauthorized -> return check
        }
        val existing = b2bDao.getB2bCompanyById(b2bCompanyId, auth.companyId)
            ?: return PortalResult.Error("Perusahaan B2B tidak ditemukan.")
        if (existing.lifecycleStage == B2bLifecycleStage.CUSTOMER) {
            return PortalResult.Error("Perusahaan ini sudah berstatus Customer resmi dan tidak dapat dikonversi berulang kali.")
        }
        val pics = b2bDao.getPicsForB2bCompany(b2bCompanyId, auth.companyId)
        val domainPreview = existing.toB2bDomain(pics, emptyList())
        val missing = domainPreview.missingConversionFields
        if (missing.isNotEmpty()) {
            return PortalResult.Error("Lengkapi data wajib sebelum konversi: ${missing.joinToString(", ")}.")
        }

        val now = clock()
        database.withTransaction {
            b2bDao.updateCompany(
                existing.copy(
                    lifecycleStage = B2bLifecycleStage.CUSTOMER,
                    prospectStatus = B2bProspectStatuses.APPROVED,
                    isArchived = false,
                    convertedAt = now,
                    convertedBy = auth.identifier,
                    updatedAt = now
                )
            )
            b2bDao.insertActivity(
                B2bActivityEntity(
                    companyId = auth.companyId,
                    b2bCompanyId = b2bCompanyId,
                    activityType = "Conversion",
                    channel = "System",
                    summary = "Resmi dikonversi menjadi B2B Customer",
                    detail = "Prospek ${existing.ptName} disetujui menjadi Customer oleh ${auth.identifier}. Seluruh PIC dan riwayat dipertahankan.",
                    nextFollowUpAt = null,
                    isFollowUpDone = true,
                    createdBy = auth.identifier,
                    createdAt = now
                )
            )
        }
        val updated = b2bDao.getB2bCompanyById(b2bCompanyId, auth.companyId)!!
        val activities = b2bDao.getActivitiesForB2bCompany(b2bCompanyId, auth.companyId)
        return PortalResult.Success(updated.toB2bDomain(pics, activities))
    }

    suspend fun adminToggleUserAccountStatus(targetUserId: Long): PortalResult<String> {
        val admin = when (val check = requireAdminOnly()) {
            is PortalResult.Success -> check.data
            is PortalResult.Error -> return check
            is PortalResult.Unauthorized -> return check
        }
        if (targetUserId == admin.userId) {
            return PortalResult.Error("Akun Admin aktif tidak dapat dinonaktifkan sendiri.")
        }
        val target = userDao.getUserByIdAndCompany(targetUserId, admin.companyId)
            ?: return PortalResult.Error("Pengguna tidak ditemukan.")
        val nextStatus = if (target.status == AccountStatus.ACTIVE) AccountStatus.SUSPENDED else AccountStatus.ACTIVE
        userDao.updateStatus(targetUserId, admin.companyId, nextStatus, clock())
        return PortalResult.Success("Status akun ${target.email} diubah menjadi $nextStatus.")
    }

    suspend fun adminUpdateCompanySettings(
        name: String,
        email: String,
        phone: String,
        address: String,
        operatingHours: String,
        announcement: String
    ): PortalResult<CompanyInfo> {
        val admin = when (val check = requireAdminOnly()) {
            is PortalResult.Success -> check.data
            is PortalResult.Error -> return check
            is PortalResult.Unauthorized -> return check
        }
        if (name.trim().length < 2) return PortalResult.Error("Nama perusahaan wajib diisi.")
        InputValidator.validateEmail(email).errorOrNull?.let { return PortalResult.Error(it) }
        InputValidator.validatePhone(phone).errorOrNull?.let { return PortalResult.Error(it) }
        if (address.trim().isEmpty()) return PortalResult.Error("Alamat perusahaan wajib diisi.")
        if (announcement.trim().isEmpty()) return PortalResult.Error("Pengumuman tidak boleh kosong.")

        val now = clock()
        val updated = database.withTransaction {
            val current = companyDao.getCompanyById(admin.companyId)
                ?: throw IllegalStateException("Perusahaan tidak ditemukan")
            val next = current.copy(
                name = name.trim(),
                email = InputValidator.normalizeEmail(email),
                phone = phone.trim(),
                address = address.trim(),
                operatingHours = operatingHours.trim(),
                latestAnnouncement = announcement.trim(),
                announcementUpdatedAt = now
            )
            companyDao.updateCompany(next)

            customerDao.getCustomersByCompany(admin.companyId).forEach { customer ->
                notificationDao.insertNotification(
                    NotificationEntity(
                        companyId = admin.companyId,
                        customerId = customer.id,
                        eventType = NotificationEventType.COMPANY_INFO,
                        title = "Informasi terbaru dari ${next.name}",
                        message = next.latestAnnouncement,
                        targetRoute = ROUTE_HOME,
                        referenceId = null,
                        isRead = false,
                        createdAt = now
                    )
                )
            }
            next
        }
        return PortalResult.Success(updated.toDomain())
    }

    suspend fun adminCreateInternalStaffAccount(
        username: String,
        password: String
    ): PortalResult<String> {
        val admin = when (val check = requireAdminOnly()) {
            is PortalResult.Success -> check.data
            is PortalResult.Error -> return check
            is PortalResult.Unauthorized -> return check
        }
        val cleanUsername = InputValidator.normalizeEmail(username)
        if (!cleanUsername.startsWith("#") || cleanUsername.length < 3 || cleanUsername.contains(" ")) {
            return PortalResult.Error("Username Tim Internal wajib diawali # tanpa spasi (contoh: #staff1).")
        }
        if (password.length < 6) {
            return PortalResult.Error("Password Tim Internal minimal 6 karakter.")
        }
        if (userDao.getUserByEmail(cleanUsername) != null) {
            return PortalResult.Error("Username $cleanUsername sudah terdaftar.")
        }
        val now = clock()
        val (salt, hash) = withContext(Dispatchers.Default) {
            val s = SecurityUtils.generateSalt()
            s to SecurityUtils.hashPassword(password, s)
        }
        userDao.insertUser(
            UserEntity(
                companyId = admin.companyId,
                email = cleanUsername,
                passwordHash = hash,
                passwordSalt = salt,
                role = UserRole.INTERNAL,
                status = AccountStatus.ACTIVE,
                createdAt = now,
                updatedAt = now
            )
        )
        return PortalResult.Success("Akun Tim Internal $cleanUsername berhasil dibuat.")
    }

    // =========================================================================
    // REACTIVE OBSERVERS
    // =========================================================================

    @OptIn(ExperimentalCoroutinesApi::class)
    fun observeAuthorizedSessionUser(): Flow<AuthorizedSessionUser?> {
        return sessionFlow.flatMapLatest { session ->
            if (session == null || session.isExpired(clock())) {
                flowOf(null)
            } else {
                userDao.observeUserByIdAndCompany(session.userId, session.companyId)
                    .flatMapLatest { user ->
                        if (user == null || user.status != AccountStatus.ACTIVE || user.role != session.role) {
                            flowOf(null)
                        } else {
                            when (user.role) {
                                UserRole.CUSTOMER -> {
                                    customerDao.observeCustomerByIdAndCompany(session.customerId, session.companyId)
                                        .map { customer ->
                                            if (customer == null || customer.userId != user.id || customer.companyId != user.companyId) {
                                                null
                                            } else {
                                                AuthorizedSessionUser.Customer(toAuthenticatedCustomer(user, customer))
                                            }
                                        }
                                }
                                UserRole.INTERNAL -> flowOf(
                                    AuthorizedSessionUser.InternalStaff(user.id, user.companyId, user.email, user.role)
                                )
                                UserRole.ADMIN -> flowOf(
                                    AuthorizedSessionUser.Admin(user.id, user.companyId, user.email, user.role)
                                )
                                else -> flowOf(null)
                            }
                        }
                    }
            }
        }
    }

    fun observeAuthorizedCustomer(): Flow<AuthenticatedCustomer?> {
        return observeAuthorizedSessionUser().map { (it as? AuthorizedSessionUser.Customer)?.profile }
    }

    @OptIn(ExperimentalCoroutinesApi::class)
    fun observeCompanyInfo(): Flow<CompanyInfo?> {
        return sessionFlow.flatMapLatest { session ->
            if (session == null || session.isExpired(clock())) {
                companyDao.observeDefaultCompany().map { it?.toDomain() }
            } else {
                companyDao.observeCompanyById(session.companyId).map { it?.toDomain() }
            }
        }
    }

    @OptIn(ExperimentalCoroutinesApi::class)
    fun observeTransactions(): Flow<List<PortalTransactionSummary>> {
        return observeAuthorizedCustomer().flatMapLatest { auth ->
            if (auth == null) {
                flowOf(emptyList())
            } else {
                transactionDao.observeTransactionsForCustomer(auth.customerId, auth.companyId)
                    .map { list -> list.map { it.toSummary() } }
            }
        }
    }

    @OptIn(ExperimentalCoroutinesApi::class)
    fun observeTransactionsRaw(): Flow<List<TransactionWithItems>> {
        return observeAuthorizedCustomer().flatMapLatest { auth ->
            if (auth == null) {
                flowOf(emptyList())
            } else {
                transactionDao.observeTransactionsForCustomer(auth.customerId, auth.companyId)
            }
        }
    }

    @OptIn(ExperimentalCoroutinesApi::class)
    fun observeNotifications(): Flow<List<PortalNotification>> {
        return observeAuthorizedCustomer().flatMapLatest { auth ->
            if (auth == null) {
                flowOf(emptyList())
            } else {
                notificationDao.observeNotificationsForCustomer(auth.customerId, auth.companyId)
                    .map { list -> list.map { it.toDomain() } }
            }
        }
    }

    @OptIn(ExperimentalCoroutinesApi::class)
    fun observeUnreadNotificationCount(): Flow<Int> {
        return observeAuthorizedCustomer().flatMapLatest { auth ->
            if (auth == null) {
                flowOf(0)
            } else {
                notificationDao.observeUnreadCount(auth.customerId, auth.companyId)
            }
        }
    }

    @OptIn(ExperimentalCoroutinesApi::class)
    fun observeSupportMessages(): Flow<List<PortalSupportMessage>> {
        return observeAuthorizedCustomer().flatMapLatest { auth ->
            if (auth == null) {
                flowOf(emptyList())
            } else {
                supportMessageDao.observeMessagesForCustomer(auth.customerId, auth.companyId)
                    .map { list -> list.map { it.toDomain() } }
            }
        }
    }

    @OptIn(ExperimentalCoroutinesApi::class)
    fun observeStaffUserDirectory(): Flow<List<StaffUserCustomerRecord>> {
        return observeAuthorizedSessionUser().flatMapLatest { auth ->
            if (auth !is AuthorizedSessionUser.InternalStaff && auth !is AuthorizedSessionUser.Admin) {
                flowOf(emptyList())
            } else {
                combine(
                    userDao.observeUsersByCompany(auth.companyId),
                    customerDao.observeCustomersByCompany(auth.companyId)
                ) { users, customers ->
                    val customerByUserId = customers.filter { it.userId != null }.associateBy { it.userId!! }
                    val registeredRecords = users.map { u ->
                        val c = customerByUserId[u.id]
                        StaffUserCustomerRecord(
                            userId = u.id,
                            customerId = c?.id,
                            identifier = u.email,
                            fullName = c?.fullName ?: when (u.role) {
                                UserRole.ADMIN -> "Administrator"
                                UserRole.INTERNAL -> "Tim Internal (${u.email})"
                                else -> u.email
                            },
                            phone = c?.phone ?: "-",
                            address = c?.address ?: "",
                            role = u.role,
                            status = u.status,
                            createdAt = u.createdAt
                        )
                    }
                    val guestRecords = customers.filter { it.userId == null }.map { guest ->
                        StaffUserCustomerRecord(
                            userId = -guest.id,
                            customerId = guest.id,
                            identifier = guest.email.ifBlank { "Guest Checkout" },
                            fullName = "${guest.fullName} (Guest)",
                            phone = guest.phone,
                            address = guest.address,
                            role = "Guest Customer",
                            status = AccountStatus.ACTIVE,
                            createdAt = guest.registeredAt
                        )
                    }
                    registeredRecords + guestRecords
                }
            }
        }
    }

    @OptIn(ExperimentalCoroutinesApi::class)
    fun observeStaffTransactions(): Flow<List<StaffTransactionRecord>> {
        return observeAuthorizedSessionUser().flatMapLatest { auth ->
            if (auth !is AuthorizedSessionUser.InternalStaff && auth !is AuthorizedSessionUser.Admin) {
                flowOf(emptyList())
            } else {
                combine(
                    transactionDao.observeAllTransactionsByCompany(auth.companyId),
                    customerDao.observeCustomersByCompany(auth.companyId)
                ) { txs, customers ->
                    val custMap = customers.associateBy { it.id }
                    txs.map { entry ->
                        val tx = entry.transaction
                        val cust = custMap[tx.customerId]
                        val shipSummary = listOf(
                            tx.shippingAddress,
                            tx.shippingDistrict,
                            tx.shippingCity,
                            tx.shippingProvince,
                            tx.shippingPostalCode
                        ).filter { it.isNotBlank() }.joinToString(", ")
                        StaffTransactionRecord(
                            id = tx.id,
                            customerId = tx.customerId,
                            customerName = tx.guestName.ifBlank { cust?.fullName ?: "Customer #${tx.customerId}" },
                            customerEmail = tx.guestEmail.ifBlank { cust?.email ?: "-" },
                            customerPhone = tx.guestPhone.ifBlank { cust?.phone ?: "-" },
                            transactionNumber = tx.transactionNumber,
                            transactionDate = tx.transactionDate,
                            subtotalAmount = tx.subtotalAmount,
                            shippingCost = tx.shippingCost,
                            discountAmount = tx.discountAmount,
                            totalAmount = tx.totalAmount,
                            status = TransactionStatus.fromString(tx.status),
                            paymentStatus = PaymentStatus.fromString(tx.paymentStatus),
                            paymentMethod = tx.paymentMethod.ifBlank { "-" },
                            paymentReference = tx.paymentReference,
                            shippingAddressSummary = shipSummary.ifBlank { cust?.address ?: "-" },
                            shippingTrackingInfo = tx.shippingTrackingInfo,
                            customerNotes = tx.customerNotes,
                            internalNotes = tx.internalNotes,
                            items = entry.items.sortedBy { it.id }.map {
                                PortalTransactionItem(
                                    id = it.id,
                                    productId = it.productId,
                                    productName = it.productNameSnapshot,
                                    quantity = it.quantity,
                                    unitPrice = it.unitPrice,
                                    lineTotal = it.lineTotal
                                )
                            }
                        )
                    }
                }
            }
        }
    }

    @OptIn(ExperimentalCoroutinesApi::class)
    fun observeStaffSupportTickets(): Flow<List<StaffSupportTicketRecord>> {
        return observeAuthorizedSessionUser().flatMapLatest { auth ->
            if (auth !is AuthorizedSessionUser.InternalStaff && auth !is AuthorizedSessionUser.Admin) {
                flowOf(emptyList())
            } else {
                supportMessageDao.observeAllMessagesByCompany(auth.companyId).map { list ->
                    list.map {
                        StaffSupportTicketRecord(
                            id = it.id,
                            customerId = it.customerId,
                            senderName = it.senderName,
                            senderEmail = it.senderEmail,
                            category = it.category,
                            subject = it.subject,
                            message = it.message,
                            status = it.status,
                            resolutionNote = it.resolutionNote,
                            handledBy = it.handledBy,
                            createdAt = it.createdAt
                        )
                    }
                }
            }
        }
    }

    @OptIn(ExperimentalCoroutinesApi::class)
    fun observeStaffB2cCustomers(): Flow<List<B2cCustomerProfileRecord>> {
        return observeAuthorizedSessionUser().flatMapLatest { auth ->
            if (auth !is AuthorizedSessionUser.InternalStaff && auth !is AuthorizedSessionUser.Admin) {
                flowOf(emptyList())
            } else {
                combine(
                    customerDao.observeCustomersByCompany(auth.companyId),
                    observeStaffTransactions(),
                    observeStaffSupportTickets(),
                    b2cActivityDao.observeAllByCompany(auth.companyId)
                ) { customers, transactions, tickets, activities ->
                    val txByCust = transactions.groupBy { it.customerId }
                    val ticketsByCust = tickets.groupBy { it.customerId }
                    val actsByCust = activities.groupBy { it.customerId }
                    val now = clock()

                    customers.map { cust ->
                        val custTxs = txByCust[cust.id].orEmpty()
                        val paidTxs = custTxs.filter {
                            it.paymentStatus == PaymentStatus.PAID && it.status != TransactionStatus.CANCELLED
                        }
                        val paidCount = paidTxs.size
                        val totalSpend = paidTxs.sumOf { it.totalAmount }
                        val allItems = paidTxs.flatMap { it.items }
                        val totalItems = allItems.sumOf { it.quantity }
                        val productStats = allItems
                            .groupBy { it.productName }
                            .map { (name, items) ->
                                B2cProductPurchaseStat(
                                    productName = name,
                                    quantityPurchased = items.sumOf { it.quantity },
                                    spendIdr = items.sumOf { it.lineTotal }
                                )
                            }
                            .sortedByDescending { it.quantityPurchased }

                        val tier = LoyaltyTier.fromPaidOrderCount(paidCount)
                        val (progressFraction, neededForNext) = when (tier) {
                            LoyaltyTier.MEMBER_BARU -> (paidCount.toFloat() / 1f).coerceIn(0f, 1f) to (1 - paidCount).coerceAtLeast(0)
                            LoyaltyTier.BRONZE -> ((paidCount - 1).toFloat() / 10f).coerceIn(0f, 1f) to (11 - paidCount).coerceAtLeast(0)
                            LoyaltyTier.SILVER -> ((paidCount - 11).toFloat() / 20f).coerceIn(0f, 1f) to (31 - paidCount).coerceAtLeast(0)
                            LoyaltyTier.GOLD -> 1f to 0
                        }
                        val lastPurchase = paidTxs.maxOfOrNull { it.transactionDate }
                            ?: custTxs.maxOfOrNull { it.transactionDate }
                        val daysSinceLast = lastPurchase?.let { (now - it) / DAY_MS }
                        val segment = when {
                            totalSpend >= 1_000_000.0 || tier == LoyaltyTier.GOLD -> B2cCustomerSegment.HIGH_VALUE
                            paidCount >= 5 || tier == LoyaltyTier.SILVER -> B2cCustomerSegment.LOYAL
                            daysSinceLast != null && daysSinceLast > 60L -> B2cCustomerSegment.INACTIVE
                            paidCount == 0 && (now - cust.registeredAt) > 60L * DAY_MS -> B2cCustomerSegment.INACTIVE
                            paidCount >= 2 -> B2cCustomerSegment.REGULAR
                            else -> B2cCustomerSegment.NEW
                        }
                        val inferredCity = cust.city.ifBlank {
                            custTxs.firstOrNull { it.shippingAddressSummary.isNotBlank() && it.shippingAddressSummary != "-" }
                                ?.shippingAddressSummary?.split(",")?.getOrNull(2)?.trim().orEmpty()
                        }

                        B2cCustomerProfileRecord(
                            customerId = cust.id,
                            userId = cust.userId,
                            customerCode = cust.customerCode.ifBlank { "CUST-B2C-${cust.id.toString().padStart(4, '0')}" },
                            fullName = cust.fullName,
                            email = cust.email,
                            phone = cust.phone,
                            whatsapp = cust.whatsapp.ifBlank { cust.phone },
                            address = cust.address,
                            city = inferredCity,
                            category = cust.category.ifBlank { if (paidCount >= 2) "Repeat Buyer" else "Retail" },
                            crmStatus = cust.crmStatus.ifBlank { "Aktif" },
                            internalNotes = cust.internalNotes,
                            registeredAt = cust.registeredAt,
                            lastPurchaseAt = lastPurchase,
                            paidOrderCount = paidCount,
                            totalOrderCount = custTxs.size,
                            totalSpendIdr = totalSpend,
                            totalItemsPurchased = totalItems,
                            favoriteProduct = productStats.firstOrNull()?.productName ?: "-",
                            averageOrderValueIdr = if (paidCount > 0) totalSpend / paidCount else 0.0,
                            loyaltyTier = tier,
                            nextTierProgressFraction = progressFraction,
                            ordersNeededForNextTier = neededForNext,
                            segment = segment,
                            purchasedProducts = productStats,
                            recentOrders = custTxs,
                            tickets = ticketsByCust[cust.id].orEmpty(),
                            activities = actsByCust[cust.id].orEmpty().map { act ->
                                B2cCustomerActivityRecord(
                                    id = act.id,
                                    customerId = act.customerId,
                                    activityType = act.activityType,
                                    channel = act.channel,
                                    title = act.title,
                                    description = act.description,
                                    followUpAt = act.followUpAt,
                                    isFollowUpDone = act.isFollowUpDone,
                                    createdBy = act.createdBy,
                                    createdAt = act.createdAt
                                )
                            }
                        )
                    }
                }
            }
        }
    }

    fun observeStaffB2cDashboard(): Flow<B2cDashboardMetrics> {
        return observeStaffB2cCustomers().map { profiles ->
            val now = clock()
            val thirtyDaysAgo = now - 30L * DAY_MS
            val totalPaidOrders = profiles.sumOf { it.paidOrderCount }
            val totalSales = profiles.sumOf { it.totalSpendIdr }
            val aov = if (totalPaidOrders > 0) totalSales / totalPaidOrders else 0.0

            val topProducts = profiles
                .flatMap { it.purchasedProducts }
                .groupBy { it.productName }
                .map { (name, stats) ->
                    B2cProductPurchaseStat(
                        productName = name,
                        quantityPurchased = stats.sumOf { it.quantityPurchased },
                        spendIdr = stats.sumOf { it.spendIdr }
                    )
                }
                .sortedByDescending { it.spendIdr }
                .take(5)

            val topCities = profiles
                .groupBy { it.city.ifBlank { "Belum Terdata" } }
                .map { (city, list) ->
                    B2cCityMetric(
                        city = city,
                        customerCount = list.size,
                        salesIdr = list.sumOf { it.totalSpendIdr }
                    )
                }
                .sortedByDescending { it.salesIdr }
                .take(5)

            B2cDashboardMetrics(
                totalCustomers = profiles.size,
                newCustomers30d = profiles.count { it.registeredAt >= thirtyDaysAgo },
                totalPaidOrders = totalPaidOrders,
                totalSalesIdr = totalSales,
                averageOrderValueIdr = aov,
                activeCustomersCount = profiles.count { it.segment != B2cCustomerSegment.INACTIVE && it.crmStatus != "Tidak Aktif" },
                singleOrderOrNoRepeatCount = profiles.count { it.paidOrderCount <= 1 },
                memberBaruCount = profiles.count { it.loyaltyTier == LoyaltyTier.MEMBER_BARU },
                bronzeCount = profiles.count { it.loyaltyTier == LoyaltyTier.BRONZE },
                silverCount = profiles.count { it.loyaltyTier == LoyaltyTier.SILVER },
                goldCount = profiles.count { it.loyaltyTier == LoyaltyTier.GOLD },
                segmentCounts = B2cCustomerSegment.entries.associateWith { seg -> profiles.count { it.segment == seg } },
                topProducts = topProducts,
                topCities = topCities
            )
        }
    }

    @OptIn(ExperimentalCoroutinesApi::class)
    fun observeStaffB2bCompanies(): Flow<List<B2bCompanyRecord>> {
        return observeAuthorizedSessionUser().flatMapLatest { auth ->
            if (auth !is AuthorizedSessionUser.InternalStaff && auth !is AuthorizedSessionUser.Admin) {
                flowOf(emptyList())
            } else {
                b2bDao.observeAllB2bCompaniesWithRelations(auth.companyId).map { list ->
                    list.map { rel ->
                        rel.company.toB2bDomain(
                            pics = rel.pics.sortedWith(compareByDescending<B2bPicEntity> { it.isPrimary }.thenBy { it.id }),
                            activities = rel.activities.sortedByDescending { it.createdAt }
                        )
                    }
                }
            }
        }
    }

    fun observeStaffB2bDashboard(): Flow<B2bDashboardMetrics> {
        return observeStaffB2bCompanies().map { companies ->
            val activeProspects = companies.filter { !it.isArchived && !it.isCustomer }
            val activeCustomers = companies.filter { !it.isArchived && it.isCustomer }
            val pendingFollowUps = companies
                .filter { !it.isArchived }
                .flatMap { it.activities }
                .count { it.nextFollowUpAt != null && !it.isFollowUpDone }
            val statusCounts = B2bProspectStatuses.ALL.associateWith { st ->
                activeProspects.count { it.prospectStatus == st }
            }
            B2bDashboardMetrics(
                totalActiveProspects = activeProspects.size,
                totalActiveCustomers = activeCustomers.size,
                archivedCount = companies.count { it.isArchived },
                pipelineEstimatedValueIdr = activeProspects.sumOf { it.estimatedValueIdr },
                customerEstimatedValueIdr = activeCustomers.sumOf { it.estimatedValueIdr },
                pendingFollowUpsCount = pendingFollowUps,
                statusCounts = statusCounts
            )
        }
    }

    private suspend fun requireAuthorizedCustomer(): PortalResult<AuthenticatedCustomer> {
        val check = validateActiveSession()
        return when (check) {
            is PortalResult.Success -> {
                val user = check.data
                if (user is AuthorizedSessionUser.Customer) {
                    PortalResult.Success(user.profile)
                } else {
                    PortalResult.Unauthorized("Fitur ini hanya untuk akun Customer.")
                }
            }
            is PortalResult.Error -> check
            is PortalResult.Unauthorized -> check
        }
    }

    fun filterAndSortTransactions(
        source: List<TransactionWithItems>,
        filter: TransactionQueryFilter,
        nowEpochMs: Long
    ): List<TransactionWithItems> {
        val search = filter.searchQuery.trim().lowercase()
        val startMs = when {
            filter.customStartEpochMs != null -> filter.customStartEpochMs
            filter.dateRange == DateRangeFilter.LAST_7_DAYS -> nowEpochMs - 7L * DAY_MS
            filter.dateRange == DateRangeFilter.LAST_30_DAYS -> nowEpochMs - 30L * DAY_MS
            filter.dateRange == DateRangeFilter.LAST_90_DAYS -> nowEpochMs - 90L * DAY_MS
            else -> null
        }
        val endMs = filter.customEndEpochMs

        val filtered = source.filter { entry ->
            val tx = entry.transaction
            val matchesQuery = if (search.isEmpty()) {
                true
            } else {
                tx.transactionNumber.lowercase().contains(search) ||
                    entry.items.any { it.productNameSnapshot.lowercase().contains(search) }
            }
            val matchesStatus = if (filter.status == null) {
                true
            } else {
                TransactionStatus.fromString(tx.status) == filter.status
            }
            val matchesStart = startMs == null || tx.transactionDate >= startMs
            val matchesEnd = endMs == null || tx.transactionDate <= endMs

            matchesQuery && matchesStatus && matchesStart && matchesEnd
        }

        return if (filter.sortAscending) {
            filtered.sortedWith(compareBy<TransactionWithItems> { it.transaction.transactionDate }.thenBy { it.transaction.id })
        } else {
            filtered.sortedWith(compareByDescending<TransactionWithItems> { it.transaction.transactionDate }.thenByDescending { it.transaction.id })
        }
    }

    private fun toAuthenticatedCustomer(user: UserEntity, customer: CustomerEntity): AuthenticatedCustomer {
        return AuthenticatedCustomer(
            userId = user.id,
            customerId = customer.id,
            companyId = user.companyId,
            email = user.email,
            fullName = customer.fullName,
            phone = customer.phone,
            address = customer.address,
            role = user.role,
            status = user.status,
            registeredAt = customer.registeredAt
        )
    }

    private fun CompanyEntity.toDomain() = CompanyInfo(
        id = id,
        name = name,
        logoKey = logoKey,
        email = email,
        phone = phone,
        address = address,
        operatingHours = operatingHours,
        latestAnnouncement = latestAnnouncement,
        announcementUpdatedAt = announcementUpdatedAt
    )

    private fun ProductEntity.toStoreProduct(soldCount: Int) = StoreProduct(
        id = id,
        sku = sku,
        name = name,
        flavorVariant = flavorVariant,
        category = category,
        packageSize = packageSize,
        description = description,
        imageKey = imageKey,
        unitPrice = unitPrice,
        stock = stock,
        isFeatured = isFeatured,
        promoActive = promoActive,
        promoDiscountPercent = promoDiscountPercent,
        promoLabel = promoLabel,
        isActive = isActive,
        createdAt = createdAt,
        totalSoldCount = soldCount
    )

    private fun TransactionWithItems.toStoreOrder(fallbackCustomer: CustomerEntity?): StoreOrderRecord {
        val tx = transaction
        return StoreOrderRecord(
            id = tx.id,
            orderNumber = tx.transactionNumber,
            orderDate = tx.transactionDate,
            customerId = tx.customerId,
            customerName = tx.guestName.ifBlank { fallbackCustomer?.fullName ?: "Pelanggan" },
            customerEmail = tx.guestEmail.ifBlank { fallbackCustomer?.email ?: "" },
            customerPhone = tx.guestPhone.ifBlank { fallbackCustomer?.phone ?: "" },
            shippingProvince = tx.shippingProvince,
            shippingCity = tx.shippingCity,
            shippingDistrict = tx.shippingDistrict,
            shippingPostalCode = tx.shippingPostalCode,
            shippingAddress = tx.shippingAddress.ifBlank { fallbackCustomer?.address ?: "" },
            shippingTrackingInfo = tx.shippingTrackingInfo,
            customerNotes = tx.customerNotes,
            subtotalAmount = if (tx.subtotalAmount > 0.0) tx.subtotalAmount else tx.totalAmount,
            shippingCost = tx.shippingCost,
            discountAmount = tx.discountAmount,
            totalAmount = tx.totalAmount,
            paymentMethod = tx.paymentMethod,
            paymentStatus = PaymentStatus.fromString(tx.paymentStatus),
            paymentReference = tx.paymentReference,
            paymentDeadlineEpochMs = tx.paymentDeadlineEpochMs,
            paidAtEpochMs = tx.paidAtEpochMs,
            orderStatus = TransactionStatus.fromString(tx.status),
            items = items.sortedBy { it.id }.map {
                PortalTransactionItem(
                    id = it.id,
                    productId = it.productId,
                    productName = it.productNameSnapshot,
                    quantity = it.quantity,
                    unitPrice = it.unitPrice,
                    lineTotal = it.lineTotal
                )
            }
        )
    }

    fun TransactionWithItems.toSummary(): PortalTransactionSummary {
        val sortedItems = items.sortedBy { it.id }
        val firstProduct = sortedItems.firstOrNull()?.productNameSnapshot ?: "Produk Magnum"
        val extraCount = (sortedItems.size - 1).coerceAtLeast(0)
        val totalQty = sortedItems.sumOf { it.quantity }.coerceAtLeast(if (sortedItems.isEmpty()) 0 else 1)
        return PortalTransactionSummary(
            id = transaction.id,
            transactionNumber = transaction.transactionNumber,
            transactionDate = transaction.transactionDate,
            primaryProductName = firstProduct,
            additionalItemsCount = extraCount,
            totalQuantity = totalQty,
            totalAmount = transaction.totalAmount,
            status = TransactionStatus.fromString(transaction.status),
            paymentStatus = PaymentStatus.fromString(transaction.paymentStatus)
        )
    }

    private fun TransactionWithItems.toDetail(): PortalTransactionDetail {
        val shipFull = listOf(
            transaction.shippingAddress,
            transaction.shippingDistrict,
            transaction.shippingCity,
            transaction.shippingProvince,
            transaction.shippingPostalCode
        ).filter { it.isNotBlank() }.joinToString(", ")
        return PortalTransactionDetail(
            id = transaction.id,
            transactionNumber = transaction.transactionNumber,
            transactionDate = transaction.transactionDate,
            subtotalAmount = if (transaction.subtotalAmount > 0.0) transaction.subtotalAmount else transaction.totalAmount,
            shippingCost = transaction.shippingCost,
            discountAmount = transaction.discountAmount,
            totalAmount = transaction.totalAmount,
            status = TransactionStatus.fromString(transaction.status),
            paymentStatus = PaymentStatus.fromString(transaction.paymentStatus),
            paymentMethod = transaction.paymentMethod,
            shippingAddress = shipFull,
            shippingTrackingInfo = transaction.shippingTrackingInfo,
            customerNotes = transaction.customerNotes,
            items = items.sortedBy { it.id }.map {
                PortalTransactionItem(
                    id = it.id,
                    productId = it.productId,
                    productName = it.productNameSnapshot,
                    quantity = it.quantity,
                    unitPrice = it.unitPrice,
                    lineTotal = it.lineTotal
                )
            }
        )
    }

    private fun NotificationEntity.toDomain() = PortalNotification(
        id = id,
        eventType = eventType,
        title = title,
        message = message,
        targetRoute = targetRoute,
        referenceId = referenceId,
        isRead = isRead,
        createdAt = createdAt
    )

    private fun SupportMessageEntity.toDomain() = PortalSupportMessage(
        id = id,
        senderName = senderName,
        senderEmail = senderEmail,
        category = category,
        subject = subject,
        message = message,
        status = status,
        createdAt = createdAt
    )

    private fun B2bCompanyEntity.toB2bDomain(
        pics: List<B2bPicEntity>,
        activities: List<B2bActivityEntity>
    ) = B2bCompanyRecord(
        id = id,
        ptName = ptName,
        brandName = brandName,
        industry = industry,
        address = address,
        city = city,
        country = country,
        website = website,
        companyPhone = companyPhone,
        companyEmail = companyEmail,
        npwp = npwp,
        companySize = companySize,
        leadSource = leadSource,
        interestedProduct = interestedProduct,
        businessNeeds = businessNeeds,
        estimatedValueIdr = estimatedValueIdr,
        cooperationNotes = cooperationNotes,
        assignedStaff = assignedStaff,
        prospectStatus = prospectStatus,
        lifecycleStage = lifecycleStage,
        initialCommunicationNote = initialCommunicationNote,
        isArchived = isArchived,
        convertedAt = convertedAt,
        convertedBy = convertedBy,
        createdAt = createdAt,
        updatedAt = updatedAt,
        pics = pics.map {
            B2bPicRecord(
                id = it.id,
                b2bCompanyId = it.b2bCompanyId,
                fullName = it.fullName,
                jobTitle = it.jobTitle,
                department = it.department,
                whatsappPhone = it.whatsappPhone,
                email = it.email,
                relationshipNotes = it.relationshipNotes,
                isPrimary = it.isPrimary,
                createdAt = it.createdAt
            )
        },
        activities = activities.map {
            B2bActivityRecord(
                id = it.id,
                b2bCompanyId = it.b2bCompanyId,
                activityType = it.activityType,
                channel = it.channel,
                summary = it.summary,
                detail = it.detail,
                nextFollowUpAt = it.nextFollowUpAt,
                isFollowUpDone = it.isFollowUpDone,
                createdBy = it.createdBy,
                createdAt = it.createdAt
            )
        }
    )

    private fun maskEmail(email: String): String {
        val parts = email.split("@")
        if (parts.size != 2) return "***"
        val local = parts[0]
        val maskedLocal = if (local.length <= 2) "${local.firstOrNull() ?: '*'}***" else "${local.take(2)}***"
        return "$maskedLocal@${parts[1]}"
    }

    companion object {
        const val ROUTE_HOME = "/portal"
        const val ROUTE_PROFILE = "/portal/profile"
        const val ROUTE_TRANSACTIONS = "/portal/transactions"
        const val ROUTE_HELP = "/portal/help"

        private const val MAX_LOGIN_ATTEMPTS = 5
        private const val LOCKOUT_DURATION_MS = 5 * 60_000L
        private const val SESSION_TTL_MS = 24 * 60 * 60_000L
        private const val RESET_TOKEN_TTL_MS = 15 * 60_000L
        private const val SUPPORT_COOLDOWN_MS = 30_000L
        private const val ONE_HOUR_MS = 60 * 60_000L
        private const val DUPLICATE_WINDOW_MS = 5 * 60_000L
        private const val MAX_SUPPORT_MESSAGES_PER_HOUR = 5
        private const val DAY_MS = 24L * 60L * 60L * 1000L
        private const val GENERIC_LOGIN_ERROR = "Email atau password tidak sesuai. Silakan periksa kembali."
    }
}
