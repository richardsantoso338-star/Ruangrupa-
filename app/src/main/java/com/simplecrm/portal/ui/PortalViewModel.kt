package com.simplecrm.portal.ui

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.simplecrm.portal.data.integration.PaymentWebhookPayload
import com.simplecrm.portal.data.local.TransactionStatus
import com.simplecrm.portal.data.repository.CustomerPortalRepository
import com.simplecrm.portal.domain.AuthenticatedCustomer
import com.simplecrm.portal.domain.AuthorizedSessionUser
import com.simplecrm.portal.domain.B2bAddCompanyDraft
import com.simplecrm.portal.domain.B2bCompanyInput
import com.simplecrm.portal.domain.B2bCompanyRecord
import com.simplecrm.portal.domain.B2bDashboardMetrics
import com.simplecrm.portal.domain.B2bPicInput
import com.simplecrm.portal.domain.B2cCustomerProfileRecord
import com.simplecrm.portal.domain.B2cDashboardMetrics
import com.simplecrm.portal.domain.CartItemDetail
import com.simplecrm.portal.domain.CheckoutFormRequest
import com.simplecrm.portal.domain.CheckoutLineRequest
import com.simplecrm.portal.domain.CompanyInfo
import com.simplecrm.portal.domain.CrmWorkspaceMode
import com.simplecrm.portal.domain.DateRangeFilter
import com.simplecrm.portal.domain.HomeDashboardData
import com.simplecrm.portal.domain.PaginatedTransactions
import com.simplecrm.portal.domain.PaymentGatewayStatusInfo
import com.simplecrm.portal.domain.PortalNotification
import com.simplecrm.portal.domain.PortalResult
import com.simplecrm.portal.domain.PortalSupportMessage
import com.simplecrm.portal.domain.PortalTransactionDetail
import com.simplecrm.portal.domain.ProductCatalogItem
import com.simplecrm.portal.domain.SimulatedResetMail
import com.simplecrm.portal.domain.StaffSupportTicketRecord
import com.simplecrm.portal.domain.StaffTransactionRecord
import com.simplecrm.portal.domain.StaffUserCustomerRecord
import com.simplecrm.portal.domain.StoreOrderRecord
import com.simplecrm.portal.domain.StoreProduct
import com.simplecrm.portal.domain.TransactionQueryFilter
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

sealed class SessionAuthState {
    data object Checking : SessionAuthState()
    data object Unauthenticated : SessionAuthState()
    data class Authenticated(val customer: AuthenticatedCustomer) : SessionAuthState()
    data class AuthenticatedInternal(val staff: AuthorizedSessionUser.InternalStaff) : SessionAuthState()
    data class AuthenticatedAdmin(val admin: AuthorizedSessionUser.Admin) : SessionAuthState()
}

data class UiFeedbackMessage(
    val text: String,
    val isError: Boolean
)

enum class ProductSortOption(val label: String) {
    FEATURED("Unggulan"),
    PRICE_ASC("Harga Terendah"),
    PRICE_DESC("Harga Tertinggi"),
    NEWEST("Terbaru")
}

data class TransactionsUiState(
    val filter: TransactionQueryFilter = TransactionQueryFilter(),
    val paginated: PaginatedTransactions = PaginatedTransactions(
        items = emptyList(),
        totalFilteredCount = 0,
        totalAllCount = 0,
        currentPage = 1,
        totalPages = 1
    ),
    val selectedDetail: PortalTransactionDetail? = null,
    val isLoadingDetail: Boolean = false,
    val detailError: String? = null
)

class PortalViewModel(
    private val repository: CustomerPortalRepository
) : ViewModel() {

    private val _publicCompanyInfo = MutableStateFlow<CompanyInfo?>(null)
    val publicCompanyInfo: StateFlow<CompanyInfo?> = combine(
        _publicCompanyInfo,
        repository.observePublicCompanyInfo()
    ) { seeded, live -> live ?: seeded }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), null)

    private val _isAuthChecking = MutableStateFlow(true)

    val authState: StateFlow<SessionAuthState> = combine(
        _isAuthChecking,
        repository.observeAuthorizedSessionUser()
    ) { checking, sessionUser ->
        if (checking) {
            SessionAuthState.Checking
        } else {
            when (sessionUser) {
                null -> SessionAuthState.Unauthenticated
                is AuthorizedSessionUser.Customer -> SessionAuthState.Authenticated(sessionUser.profile)
                is AuthorizedSessionUser.InternalStaff -> SessionAuthState.AuthenticatedInternal(sessionUser)
                is AuthorizedSessionUser.Admin -> SessionAuthState.AuthenticatedAdmin(sessionUser)
            }
        }
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5_000),
        initialValue = SessionAuthState.Checking
    )

    // Storefront State
    val storeProducts: StateFlow<List<StoreProduct>> = repository.observeStoreProducts()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val cartItems: StateFlow<List<CartItemDetail>> = repository.observeCartItems()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val cartTotalQuantity: StateFlow<Int> = cartItems
        .map { items -> items.sumOf { it.quantity } }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), 0)

    private val _catalogSearchQuery = MutableStateFlow("")
    val catalogSearchQuery: StateFlow<String> = _catalogSearchQuery.asStateFlow()

    private val _catalogCategoryFilter = MutableStateFlow<String?>(null)
    val catalogCategoryFilter: StateFlow<String?> = _catalogCategoryFilter.asStateFlow()

    private val _catalogSortOption = MutableStateFlow(ProductSortOption.FEATURED)
    val catalogSortOption: StateFlow<ProductSortOption> = _catalogSortOption.asStateFlow()

    val filteredStoreProducts: StateFlow<List<StoreProduct>> = combine(
        storeProducts,
        _catalogSearchQuery,
        _catalogCategoryFilter,
        _catalogSortOption
    ) { products, query, category, sort ->
        val q = query.trim().lowercase()
        val filtered = products.filter { prod ->
            val matchQuery = q.isEmpty() ||
                prod.name.lowercase().contains(q) ||
                prod.flavorVariant.lowercase().contains(q) ||
                prod.category.lowercase().contains(q)
            val matchCat = category == null || prod.category.equals(category, ignoreCase = true)
            matchQuery && matchCat
        }
        when (sort) {
            ProductSortOption.FEATURED -> filtered.sortedWith(
                compareByDescending<StoreProduct> { it.isFeatured }.thenByDescending { it.createdAt }
            )
            ProductSortOption.PRICE_ASC -> filtered.sortedBy { it.effectiveUnitPrice }
            ProductSortOption.PRICE_DESC -> filtered.sortedByDescending { it.effectiveUnitPrice }
            ProductSortOption.NEWEST -> filtered.sortedByDescending { it.createdAt }
        }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    private val _directCheckoutItem = MutableStateFlow<CartItemDetail?>(null)
    val directCheckoutItem: StateFlow<CartItemDetail?> = _directCheckoutItem.asStateFlow()

    private val _activePaymentOrder = MutableStateFlow<StoreOrderRecord?>(null)
    val activePaymentOrder: StateFlow<StoreOrderRecord?> = _activePaymentOrder.asStateFlow()

    private val _verifiedSuccessOrder = MutableStateFlow<StoreOrderRecord?>(null)
    val verifiedSuccessOrder: StateFlow<StoreOrderRecord?> = _verifiedSuccessOrder.asStateFlow()

    private val _trackedOrder = MutableStateFlow<StoreOrderRecord?>(null)
    val trackedOrder: StateFlow<StoreOrderRecord?> = _trackedOrder.asStateFlow()

    private val _storeFeedback = MutableStateFlow<UiFeedbackMessage?>(null)
    val storeFeedback: StateFlow<UiFeedbackMessage?> = _storeFeedback.asStateFlow()

    private val _miniCartToast = MutableStateFlow<String?>(null)
    val miniCartToast: StateFlow<String?> = _miniCartToast.asStateFlow()

    val paymentGatewayStatus: PaymentGatewayStatusInfo
        get() = repository.getPaymentGatewayStatusInfo()

    // Customer Portal & Staff/Admin State
    val companyInfo: StateFlow<CompanyInfo?> = repository.observeCompanyInfo()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), null)

    val notifications: StateFlow<List<PortalNotification>> = repository.observeNotifications()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val unreadNotificationsCount: StateFlow<Int> = repository.observeUnreadNotificationCount()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), 0)

    val supportMessages: StateFlow<List<PortalSupportMessage>> = repository.observeSupportMessages()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val simulatedResetInbox: StateFlow<SimulatedResetMail?> = repository.simulatedResetInbox

    val staffUserDirectory: StateFlow<List<StaffUserCustomerRecord>> = repository.observeStaffUserDirectory()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val staffTransactions: StateFlow<List<StaffTransactionRecord>> = repository.observeStaffTransactions()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val staffSupportTickets: StateFlow<List<StaffSupportTicketRecord>> = repository.observeStaffSupportTickets()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val staffCatalogProducts: StateFlow<List<StoreProduct>> = repository.observeStaffProducts()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    private val _crmMode = MutableStateFlow(CrmWorkspaceMode.B2C)
    val crmMode: StateFlow<CrmWorkspaceMode> = _crmMode.asStateFlow()

    val staffB2cCustomers: StateFlow<List<B2cCustomerProfileRecord>> = repository.observeStaffB2cCustomers()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val staffB2cDashboard: StateFlow<B2cDashboardMetrics> = repository.observeStaffB2cDashboard()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), B2cDashboardMetrics())

    val staffB2bCompanies: StateFlow<List<B2bCompanyRecord>> = repository.observeStaffB2bCompanies()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val staffB2bDashboard: StateFlow<B2bDashboardMetrics> = repository.observeStaffB2bDashboard()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), B2bDashboardMetrics())

    val b2bCompanyDraft: StateFlow<B2bAddCompanyDraft?> = repository.b2bCompanyDraftFlow
        .stateIn(viewModelScope, SharingStarted.Eagerly, null)

    private val _companyProducts = MutableStateFlow<List<ProductCatalogItem>>(emptyList())
    val companyProducts: StateFlow<List<ProductCatalogItem>> = _companyProducts.asStateFlow()

    val homeDashboard: StateFlow<HomeDashboardData?> = combine(
        repository.observeAuthorizedCustomer(),
        repository.observeCompanyInfo(),
        repository.observeTransactions(),
        repository.observeNotifications(),
        repository.observeUnreadNotificationCount()
    ) { customer, company, txs, notifs, unreadCount ->
        if (customer == null || company == null) {
            null
        } else {
            HomeDashboardData(
                customer = customer,
                company = company,
                totalTransactionsCount = txs.size,
                latestTransaction = txs.firstOrNull(),
                recentNotifications = notifs.take(4),
                unreadNotificationsCount = unreadCount
            )
        }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), null)

    private val _txFilter = MutableStateFlow(TransactionQueryFilter())
    private val _selectedTxDetail = MutableStateFlow<PortalTransactionDetail?>(null)
    private val _isLoadingTxDetail = MutableStateFlow(false)
    private val _txDetailError = MutableStateFlow<String?>(null)

    val transactionsUiState: StateFlow<TransactionsUiState> = combine(
        repository.observeTransactionsRaw(),
        _txFilter,
        _selectedTxDetail,
        _isLoadingTxDetail,
        _txDetailError
    ) { rawList, filter, detail, loadingDetail, detailError ->
        val filtered = repository.filterAndSortTransactions(rawList, filter, System.currentTimeMillis())
        val pageSize = filter.pageSize.coerceAtLeast(1)
        val totalPages = if (filtered.isEmpty()) 1 else ((filtered.size + pageSize - 1) / pageSize)
        val safePage = filter.page.coerceIn(1, totalPages)
        val fromIdx = (safePage - 1) * pageSize
        val toIdx = (fromIdx + pageSize).coerceAtMost(filtered.size)
        val pageItems = if (fromIdx < filtered.size) filtered.subList(fromIdx, toIdx) else emptyList()

        val summaryList = with(repository) { pageItems.map { it.toSummary() } }
        TransactionsUiState(
            filter = filter.copy(page = safePage),
            paginated = PaginatedTransactions(
                items = summaryList,
                totalFilteredCount = filtered.size,
                totalAllCount = rawList.size,
                currentPage = safePage,
                totalPages = totalPages
            ),
            selectedDetail = detail,
            isLoadingDetail = loadingDetail,
            detailError = detailError
        )
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), TransactionsUiState())

    private val _isBusy = MutableStateFlow(false)
    val isBusy: StateFlow<Boolean> = _isBusy.asStateFlow()

    private val _authFeedback = MutableStateFlow<UiFeedbackMessage?>(null)
    val authFeedback: StateFlow<UiFeedbackMessage?> = _authFeedback.asStateFlow()

    private val _portalFeedback = MutableStateFlow<UiFeedbackMessage?>(null)
    val portalFeedback: StateFlow<UiFeedbackMessage?> = _portalFeedback.asStateFlow()

    init {
        viewModelScope.launch {
            _publicCompanyInfo.value = repository.ensureCompanySeeded()
            val sessionCheck = repository.validateActiveSession()
            if (sessionCheck is PortalResult.Success && sessionCheck.data !is AuthorizedSessionUser.Customer) {
                loadStaffProducts()
            }
            _isAuthChecking.value = false
        }
    }

    // Storefront actions
    fun clearStoreFeedback() {
        _storeFeedback.value = null
    }

    fun clearMiniCartToast() {
        _miniCartToast.value = null
    }

    fun updateCatalogSearch(query: String) {
        _catalogSearchQuery.value = query
    }

    fun updateCatalogCategory(category: String?) {
        _catalogCategoryFilter.value = category
    }

    fun updateCatalogSort(sortOption: ProductSortOption) {
        _catalogSortOption.value = sortOption
    }

    fun calculateShippingCost(province: String): Double = repository.calculateColdChainShippingCost(province)

    fun addToCart(productId: Long, quantity: Int = 1) {
        viewModelScope.launch {
            _storeFeedback.value = null
            when (val res = repository.addToCart(productId, quantity)) {
                is PortalResult.Success -> _miniCartToast.value = res.data
                is PortalResult.Error -> _storeFeedback.value = UiFeedbackMessage(res.message, isError = true)
                is PortalResult.Unauthorized -> _storeFeedback.value = UiFeedbackMessage(res.message, isError = true)
            }
        }
    }

    fun updateCartItemQuantity(productId: Long, newQuantity: Int) {
        viewModelScope.launch {
            _storeFeedback.value = null
            when (val res = repository.updateCartQuantity(productId, newQuantity)) {
                is PortalResult.Success -> Unit
                is PortalResult.Error -> _storeFeedback.value = UiFeedbackMessage(res.message, isError = true)
                is PortalResult.Unauthorized -> Unit
            }
        }
    }

    fun removeCartItem(productId: Long) {
        viewModelScope.launch {
            repository.removeFromCart(productId)
            _miniCartToast.value = "Produk dihapus dari keranjang."
        }
    }

    fun startBuyNow(productId: Long, quantity: Int = 1, onReady: () -> Unit) {
        if (_isBusy.value) return
        viewModelScope.launch {
            _isBusy.value = true
            _storeFeedback.value = null
            when (val res = repository.validateLinesAgainstBackend(listOf(CheckoutLineRequest(productId, quantity)))) {
                is PortalResult.Success -> {
                    _directCheckoutItem.value = res.data.firstOrNull()
                    onReady()
                }
                is PortalResult.Error -> _storeFeedback.value = UiFeedbackMessage(res.message, isError = true)
                is PortalResult.Unauthorized -> _storeFeedback.value = UiFeedbackMessage(res.message, isError = true)
            }
            _isBusy.value = false
        }
    }

    fun prepareCartCheckout(onReady: () -> Unit) {
        if (_isBusy.value) return
        viewModelScope.launch {
            _isBusy.value = true
            _storeFeedback.value = null
            val lines = cartItems.value.map { CheckoutLineRequest(it.product.id, it.quantity) }
            when (val res = repository.validateLinesAgainstBackend(lines)) {
                is PortalResult.Success -> {
                    _directCheckoutItem.value = null
                    onReady()
                }
                is PortalResult.Error -> _storeFeedback.value = UiFeedbackMessage(res.message, isError = true)
                is PortalResult.Unauthorized -> _storeFeedback.value = UiFeedbackMessage(res.message, isError = true)
            }
            _isBusy.value = false
        }
    }

    fun clearDirectCheckoutItem() {
        _directCheckoutItem.value = null
    }

    fun placeOrder(
        fullName: String,
        email: String,
        phone: String,
        province: String,
        city: String,
        district: String,
        postalCode: String,
        fullAddress: String,
        notes: String,
        onOrderCreated: (StoreOrderRecord) -> Unit
    ) {
        if (_isBusy.value) return
        viewModelScope.launch {
            _isBusy.value = true
            _storeFeedback.value = null
            val direct = _directCheckoutItem.value
            val lines = if (direct != null) {
                listOf(CheckoutLineRequest(direct.product.id, direct.quantity))
            } else {
                cartItems.value.map { CheckoutLineRequest(it.product.id, it.quantity) }
            }
            val request = CheckoutFormRequest(
                fullName = fullName,
                email = email,
                phone = phone,
                province = province,
                city = city,
                district = district,
                postalCode = postalCode,
                fullAddress = fullAddress,
                notes = notes,
                lines = lines,
                clearCartOnSuccess = direct == null
            )
            when (val res = repository.placeOrder(request)) {
                is PortalResult.Success -> {
                    _directCheckoutItem.value = null
                    _activePaymentOrder.value = res.data
                    _verifiedSuccessOrder.value = null
                    onOrderCreated(res.data)
                }
                is PortalResult.Error -> _storeFeedback.value = UiFeedbackMessage(res.message, isError = true)
                is PortalResult.Unauthorized -> _storeFeedback.value = UiFeedbackMessage(res.message, isError = true)
            }
            _isBusy.value = false
        }
    }

    fun loadPaymentOrder(orderNumber: String) {
        viewModelScope.launch {
            _activePaymentOrder.value = repository.getStoreOrderByNumber(orderNumber)
        }
    }

    fun verifyOrderPayment(
        orderNumber: String,
        selectedMethod: String,
        webhookPayload: PaymentWebhookPayload? = null,
        onVerifiedSuccess: (StoreOrderRecord) -> Unit
    ) {
        if (_isBusy.value) return
        viewModelScope.launch {
            _isBusy.value = true
            _storeFeedback.value = null
            when (val res = repository.verifyOrderPayment(orderNumber, selectedMethod, webhookPayload)) {
                is PortalResult.Success -> {
                    _activePaymentOrder.value = res.data
                    if (res.data.isPaymentVerified) {
                        _verifiedSuccessOrder.value = res.data
                        onVerifiedSuccess(res.data)
                    } else {
                        _storeFeedback.value = UiFeedbackMessage(
                            "Pembayaran belum terkonfirmasi dari backend.",
                            isError = true
                        )
                    }
                }
                is PortalResult.Error -> {
                    _activePaymentOrder.value = repository.getStoreOrderByNumber(orderNumber)
                    _storeFeedback.value = UiFeedbackMessage(res.message, isError = true)
                }
                is PortalResult.Unauthorized -> {
                    _storeFeedback.value = UiFeedbackMessage(res.message, isError = true)
                }
            }
            _isBusy.value = false
        }
    }

    fun trackOrder(orderNumber: String, emailOrPhone: String) {
        if (_isBusy.value) return
        viewModelScope.launch {
            _isBusy.value = true
            _storeFeedback.value = null
            when (val res = repository.trackOrder(orderNumber, emailOrPhone)) {
                is PortalResult.Success -> _trackedOrder.value = res.data
                is PortalResult.Error -> {
                    _trackedOrder.value = null
                    _storeFeedback.value = UiFeedbackMessage(res.message, isError = true)
                }
                is PortalResult.Unauthorized -> Unit
            }
            _isBusy.value = false
        }
    }

    fun submitStoreContactMessage(
        senderName: String,
        senderEmail: String,
        category: String,
        subject: String,
        message: String,
        onSubmitted: () -> Unit
    ) {
        if (_isBusy.value) return
        viewModelScope.launch {
            _isBusy.value = true
            _storeFeedback.value = null
            when (val res = repository.submitGuestOrCustomerContact(senderName, senderEmail, category, subject, message)) {
                is PortalResult.Success -> {
                    _storeFeedback.value = UiFeedbackMessage(
                        "Pesan Anda berhasil dikirim dengan nomor tiket #${res.data.id}.",
                        isError = false
                    )
                    onSubmitted()
                }
                is PortalResult.Error -> _storeFeedback.value = UiFeedbackMessage(res.message, isError = true)
                is PortalResult.Unauthorized -> _storeFeedback.value = UiFeedbackMessage(res.message, isError = true)
            }
            _isBusy.value = false
        }
    }

    // Part 1 & Staff/Admin actions
    fun loadStaffProducts() {
        viewModelScope.launch {
            val res = repository.getCompanyProducts()
            if (res is PortalResult.Success) {
                _companyProducts.value = res.data
            }
        }
    }

    fun clearAuthFeedback() {
        _authFeedback.value = null
    }

    fun clearPortalFeedback() {
        _portalFeedback.value = null
    }

    fun login(identifier: String, password: String) {
        if (_isBusy.value) return
        viewModelScope.launch {
            _isBusy.value = true
            _authFeedback.value = null
            when (val res = repository.login(identifier, password)) {
                is PortalResult.Success -> {
                    _authFeedback.value = null
                    if (res.data !is AuthorizedSessionUser.Customer) {
                        loadStaffProducts()
                    }
                }
                is PortalResult.Error -> _authFeedback.value = UiFeedbackMessage(res.message, isError = true)
                is PortalResult.Unauthorized -> _authFeedback.value = UiFeedbackMessage(res.message, isError = true)
            }
            _isBusy.value = false
        }
    }

    fun register(
        fullName: String,
        email: String,
        phone: String,
        password: String,
        confirmPassword: String,
        onSuccessNavigateToLogin: () -> Unit
    ) {
        if (_isBusy.value) return
        viewModelScope.launch {
            _isBusy.value = true
            _authFeedback.value = null
            when (val res = repository.registerCustomer(fullName, email, phone, password, confirmPassword)) {
                is PortalResult.Success -> {
                    _authFeedback.value = UiFeedbackMessage(
                        "Registrasi berhasil! Silakan login menggunakan email ${res.data.email}.",
                        isError = false
                    )
                    onSuccessNavigateToLogin()
                }
                is PortalResult.Error -> _authFeedback.value = UiFeedbackMessage(res.message, isError = true)
                is PortalResult.Unauthorized -> _authFeedback.value = UiFeedbackMessage(res.message, isError = true)
            }
            _isBusy.value = false
        }
    }

    fun requestPasswordReset(email: String, onCodePrepared: () -> Unit = {}) {
        if (_isBusy.value) return
        viewModelScope.launch {
            _isBusy.value = true
            _authFeedback.value = null
            when (val res = repository.requestPasswordReset(email)) {
                is PortalResult.Success -> {
                    _authFeedback.value = UiFeedbackMessage(res.data, isError = false)
                    onCodePrepared()
                }
                is PortalResult.Error -> _authFeedback.value = UiFeedbackMessage(res.message, isError = true)
                is PortalResult.Unauthorized -> _authFeedback.value = UiFeedbackMessage(res.message, isError = true)
            }
            _isBusy.value = false
        }
    }

    fun confirmPasswordReset(
        token: String,
        newPassword: String,
        confirmPassword: String,
        onResetSuccess: () -> Unit
    ) {
        if (_isBusy.value) return
        viewModelScope.launch {
            _isBusy.value = true
            _authFeedback.value = null
            when (val res = repository.confirmPasswordReset(token, newPassword, confirmPassword)) {
                is PortalResult.Success -> {
                    _authFeedback.value = UiFeedbackMessage(res.data, isError = false)
                    onResetSuccess()
                }
                is PortalResult.Error -> _authFeedback.value = UiFeedbackMessage(res.message, isError = true)
                is PortalResult.Unauthorized -> _authFeedback.value = UiFeedbackMessage(res.message, isError = true)
            }
            _isBusy.value = false
        }
    }

    fun logout() {
        viewModelScope.launch {
            repository.logout()
            _selectedTxDetail.value = null
            _txDetailError.value = null
            _portalFeedback.value = null
            _companyProducts.value = emptyList()
            _crmMode.value = CrmWorkspaceMode.B2C
            _authFeedback.value = UiFeedbackMessage("Anda telah keluar dari sistem.", isError = false)
        }
    }

    fun setCrmMode(mode: CrmWorkspaceMode) {
        _crmMode.value = mode
        _portalFeedback.value = null
    }

    fun toggleCrmMode() {
        _crmMode.value = if (_crmMode.value == CrmWorkspaceMode.B2C) CrmWorkspaceMode.B2B else CrmWorkspaceMode.B2C
        _portalFeedback.value = null
    }

    fun updateProfile(fullName: String, email: String, phone: String, address: String) {
        if (_isBusy.value) return
        viewModelScope.launch {
            _isBusy.value = true
            _portalFeedback.value = null
            when (val res = repository.updateProfile(fullName, email, phone, address)) {
                is PortalResult.Success -> _portalFeedback.value = UiFeedbackMessage("Profil berhasil diperbarui.", isError = false)
                is PortalResult.Error -> _portalFeedback.value = UiFeedbackMessage(res.message, isError = true)
                is PortalResult.Unauthorized -> _authFeedback.value = UiFeedbackMessage(res.message, isError = true)
            }
            _isBusy.value = false
        }
    }

    fun changePassword(
        currentPassword: String,
        newPassword: String,
        confirmNewPassword: String,
        onSuccess: () -> Unit = {}
    ) {
        if (_isBusy.value) return
        viewModelScope.launch {
            _isBusy.value = true
            _portalFeedback.value = null
            when (val res = repository.changePassword(currentPassword, newPassword, confirmNewPassword)) {
                is PortalResult.Success -> {
                    _portalFeedback.value = UiFeedbackMessage(res.data, isError = false)
                    onSuccess()
                }
                is PortalResult.Error -> _portalFeedback.value = UiFeedbackMessage(res.message, isError = true)
                is PortalResult.Unauthorized -> _authFeedback.value = UiFeedbackMessage(res.message, isError = true)
            }
            _isBusy.value = false
        }
    }

    fun updateTransactionSearch(query: String) {
        _txFilter.value = _txFilter.value.copy(searchQuery = query, page = 1)
    }

    fun updateTransactionStatusFilter(status: TransactionStatus?) {
        _txFilter.value = _txFilter.value.copy(status = status, page = 1)
    }

    fun updateTransactionDateRange(range: DateRangeFilter) {
        _txFilter.value = _txFilter.value.copy(
            dateRange = range,
            customStartEpochMs = null,
            customEndEpochMs = null,
            page = 1
        )
    }

    fun toggleTransactionSortOrder() {
        _txFilter.value = _txFilter.value.copy(sortAscending = !_txFilter.value.sortAscending, page = 1)
    }

    fun setTransactionPage(page: Int) {
        _txFilter.value = _txFilter.value.copy(page = page.coerceAtLeast(1))
    }

    fun resetTransactionFilters() {
        _txFilter.value = TransactionQueryFilter()
    }

    fun openTransactionDetail(transactionId: Long) {
        viewModelScope.launch {
            _isLoadingTxDetail.value = true
            _txDetailError.value = null
            when (val res = repository.getTransactionDetail(transactionId)) {
                is PortalResult.Success -> _selectedTxDetail.value = res.data
                is PortalResult.Error -> {
                    _selectedTxDetail.value = null
                    _txDetailError.value = res.message
                }
                is PortalResult.Unauthorized -> {
                    _selectedTxDetail.value = null
                    _authFeedback.value = UiFeedbackMessage(res.message, isError = true)
                }
            }
            _isLoadingTxDetail.value = false
        }
    }

    fun closeTransactionDetail() {
        _selectedTxDetail.value = null
        _txDetailError.value = null
    }

    fun submitSupportMessage(
        senderName: String,
        senderEmail: String,
        category: String,
        subject: String,
        message: String,
        onSubmitted: () -> Unit
    ) {
        if (_isBusy.value) return
        viewModelScope.launch {
            _isBusy.value = true
            _portalFeedback.value = null
            when (val res = repository.submitSupportMessage(senderName, senderEmail, category, subject, message)) {
                is PortalResult.Success -> {
                    _portalFeedback.value = UiFeedbackMessage(
                        "Pesan Anda berhasil dikirim dengan nomor tiket #${res.data.id}.",
                        isError = false
                    )
                    onSubmitted()
                }
                is PortalResult.Error -> _portalFeedback.value = UiFeedbackMessage(res.message, isError = true)
                is PortalResult.Unauthorized -> _authFeedback.value = UiFeedbackMessage(res.message, isError = true)
            }
            _isBusy.value = false
        }
    }

    fun markNotificationRead(notificationId: Long) {
        viewModelScope.launch { repository.markNotificationRead(notificationId) }
    }

    fun markAllNotificationsRead() {
        viewModelScope.launch { repository.markAllNotificationsRead() }
    }

    fun staffCreateTransaction(
        customerId: Long,
        productId: Long,
        quantity: Int,
        status: TransactionStatus,
        customerNotes: String,
        internalNotes: String
    ) {
        if (_isBusy.value) return
        viewModelScope.launch {
            _isBusy.value = true
            when (val res = repository.staffCreateTransaction(customerId, productId, quantity, status, customerNotes, internalNotes)) {
                is PortalResult.Success -> _portalFeedback.value = UiFeedbackMessage("Transaksi baru berhasil dibuat.", isError = false)
                is PortalResult.Error -> _portalFeedback.value = UiFeedbackMessage(res.message, isError = true)
                is PortalResult.Unauthorized -> _authFeedback.value = UiFeedbackMessage(res.message, isError = true)
            }
            _isBusy.value = false
        }
    }

    fun staffUpdateTransaction(
        transactionId: Long,
        newStatus: TransactionStatus,
        customerNotes: String,
        internalNotes: String,
        shippingTrackingInfo: String = ""
    ) {
        if (_isBusy.value) return
        viewModelScope.launch {
            _isBusy.value = true
            when (val res = repository.staffUpdateTransaction(transactionId, newStatus, customerNotes, internalNotes, shippingTrackingInfo)) {
                is PortalResult.Success -> _portalFeedback.value = UiFeedbackMessage("Pesanan/Transaksi berhasil diperbarui.", isError = false)
                is PortalResult.Error -> _portalFeedback.value = UiFeedbackMessage(res.message, isError = true)
                is PortalResult.Unauthorized -> _authFeedback.value = UiFeedbackMessage(res.message, isError = true)
            }
            _isBusy.value = false
        }
    }

    fun staffConfirmVerifiedPayment(
        transactionId: Long,
        paymentMethod: String,
        paymentReference: String
    ) {
        if (_isBusy.value) return
        viewModelScope.launch {
            _isBusy.value = true
            when (val res = repository.staffConfirmVerifiedPayment(transactionId, paymentMethod, paymentReference)) {
                is PortalResult.Success -> _portalFeedback.value = UiFeedbackMessage("Pembayaran resmi terkonfirmasi.", isError = false)
                is PortalResult.Error -> _portalFeedback.value = UiFeedbackMessage(res.message, isError = true)
                is PortalResult.Unauthorized -> _authFeedback.value = UiFeedbackMessage(res.message, isError = true)
            }
            _isBusy.value = false
        }
    }

    fun staffUpdateCatalogProduct(
        productId: Long,
        stock: Int,
        unitPrice: Double,
        promoActive: Boolean,
        promoDiscountPercent: Int,
        promoLabel: String,
        isActive: Boolean
    ) {
        if (_isBusy.value) return
        viewModelScope.launch {
            _isBusy.value = true
            when (val res = repository.staffUpdateCatalogProduct(productId, stock, unitPrice, promoActive, promoDiscountPercent, promoLabel, isActive)) {
                is PortalResult.Success -> {
                    loadStaffProducts()
                    _portalFeedback.value = UiFeedbackMessage("Katalog & stok produk berhasil diperbarui.", isError = false)
                }
                is PortalResult.Error -> _portalFeedback.value = UiFeedbackMessage(res.message, isError = true)
                is PortalResult.Unauthorized -> _authFeedback.value = UiFeedbackMessage(res.message, isError = true)
            }
            _isBusy.value = false
        }
    }

    fun staffUpdateSupportTicketStatus(
        messageId: Long,
        newStatus: String,
        resolutionNote: String = ""
    ) {
        if (_isBusy.value) return
        viewModelScope.launch {
            _isBusy.value = true
            when (val res = repository.staffUpdateSupportTicketStatus(messageId, newStatus, resolutionNote)) {
                is PortalResult.Success -> _portalFeedback.value = UiFeedbackMessage("Status tiket #$messageId diperbarui ke $newStatus.", isError = false)
                is PortalResult.Error -> _portalFeedback.value = UiFeedbackMessage(res.message, isError = true)
                is PortalResult.Unauthorized -> _authFeedback.value = UiFeedbackMessage(res.message, isError = true)
            }
            _isBusy.value = false
        }
    }

    fun staffUpdateB2cCustomerProfile(
        customerId: Long,
        whatsapp: String,
        city: String,
        category: String,
        crmStatus: String,
        internalNotes: String
    ) {
        if (_isBusy.value) return
        viewModelScope.launch {
            _isBusy.value = true
            when (val res = repository.staffUpdateB2cCustomerProfile(customerId, whatsapp, city, category, crmStatus, internalNotes)) {
                is PortalResult.Success -> _portalFeedback.value = UiFeedbackMessage("Profil pelanggan B2C diperbarui.", isError = false)
                is PortalResult.Error -> _portalFeedback.value = UiFeedbackMessage(res.message, isError = true)
                is PortalResult.Unauthorized -> _authFeedback.value = UiFeedbackMessage(res.message, isError = true)
            }
            _isBusy.value = false
        }
    }

    fun staffAddB2cCustomerActivity(
        customerId: Long,
        activityType: String,
        channel: String,
        title: String,
        description: String,
        followUpDaysOffset: Int? = null
    ) {
        if (_isBusy.value) return
        viewModelScope.launch {
            _isBusy.value = true
            when (val res = repository.staffAddB2cCustomerActivity(customerId, activityType, channel, title, description, followUpDaysOffset)) {
                is PortalResult.Success -> _portalFeedback.value = UiFeedbackMessage("Catatan/aktivitas B2C berhasil disimpan.", isError = false)
                is PortalResult.Error -> _portalFeedback.value = UiFeedbackMessage(res.message, isError = true)
                is PortalResult.Unauthorized -> _authFeedback.value = UiFeedbackMessage(res.message, isError = true)
            }
            _isBusy.value = false
        }
    }

    fun staffToggleB2cFollowUpDone(activityId: Long, done: Boolean) {
        viewModelScope.launch {
            repository.staffToggleB2cFollowUpDone(activityId, done)
        }
    }

    fun saveB2bCompanyDraft(draft: B2bAddCompanyDraft, defaultStaffIdentifier: String) {
        viewModelScope.launch {
            repository.saveB2bCompanyDraft(draft, defaultStaffIdentifier)
        }
    }

    fun clearB2bCompanyDraft() {
        viewModelScope.launch {
            repository.clearB2bCompanyDraft()
        }
    }

    fun staffCreateB2bCompany(input: B2bCompanyInput, onCreated: (B2bCompanyRecord) -> Unit = {}) {
        if (_isBusy.value) return
        viewModelScope.launch {
            _isBusy.value = true
            when (val res = repository.staffCreateB2bCompany(input)) {
                is PortalResult.Success -> {
                    _portalFeedback.value = UiFeedbackMessage("${res.data.ptName} berhasil disimpan ke B2B Prospects.", isError = false)
                    onCreated(res.data)
                }
                is PortalResult.Error -> _portalFeedback.value = UiFeedbackMessage(res.message, isError = true)
                is PortalResult.Unauthorized -> _authFeedback.value = UiFeedbackMessage(res.message, isError = true)
            }
            _isBusy.value = false
        }
    }

    fun staffUpdateB2bCompany(b2bCompanyId: Long, input: B2bCompanyInput, onSuccess: () -> Unit = {}) {
        if (_isBusy.value) return
        viewModelScope.launch {
            _isBusy.value = true
            when (val res = repository.staffUpdateB2bCompany(b2bCompanyId, input)) {
                is PortalResult.Success -> {
                    _portalFeedback.value = UiFeedbackMessage("Data perusahaan B2B berhasil diperbarui.", isError = false)
                    onSuccess()
                }
                is PortalResult.Error -> _portalFeedback.value = UiFeedbackMessage(res.message, isError = true)
                is PortalResult.Unauthorized -> _authFeedback.value = UiFeedbackMessage(res.message, isError = true)
            }
            _isBusy.value = false
        }
    }

    fun staffUpdateB2bProspectStatus(b2bCompanyId: Long, newStatus: String, note: String = "") {
        if (_isBusy.value) return
        viewModelScope.launch {
            _isBusy.value = true
            when (val res = repository.staffUpdateB2bProspectStatus(b2bCompanyId, newStatus, note)) {
                is PortalResult.Success -> _portalFeedback.value = UiFeedbackMessage("Status prospek diperbarui ke $newStatus.", isError = false)
                is PortalResult.Error -> _portalFeedback.value = UiFeedbackMessage(res.message, isError = true)
                is PortalResult.Unauthorized -> _authFeedback.value = UiFeedbackMessage(res.message, isError = true)
            }
            _isBusy.value = false
        }
    }

    fun staffAddB2bPic(b2bCompanyId: Long, pic: B2bPicInput, onSuccess: () -> Unit = {}) {
        if (_isBusy.value) return
        viewModelScope.launch {
            _isBusy.value = true
            when (val res = repository.staffAddB2bPic(b2bCompanyId, pic)) {
                is PortalResult.Success -> {
                    _portalFeedback.value = UiFeedbackMessage("PIC baru berhasil ditambahkan.", isError = false)
                    onSuccess()
                }
                is PortalResult.Error -> _portalFeedback.value = UiFeedbackMessage(res.message, isError = true)
                is PortalResult.Unauthorized -> _authFeedback.value = UiFeedbackMessage(res.message, isError = true)
            }
            _isBusy.value = false
        }
    }

    fun staffDeleteB2bPic(b2bCompanyId: Long, picId: Long) {
        if (_isBusy.value) return
        viewModelScope.launch {
            _isBusy.value = true
            when (val res = repository.staffDeleteB2bPic(b2bCompanyId, picId)) {
                is PortalResult.Success -> _portalFeedback.value = UiFeedbackMessage("PIC dihapus.", isError = false)
                is PortalResult.Error -> _portalFeedback.value = UiFeedbackMessage(res.message, isError = true)
                is PortalResult.Unauthorized -> _authFeedback.value = UiFeedbackMessage(res.message, isError = true)
            }
            _isBusy.value = false
        }
    }

    fun staffAddB2bActivity(
        b2bCompanyId: Long,
        activityType: String,
        channel: String,
        summary: String,
        detail: String,
        followUpDaysOffset: Int? = null
    ) {
        if (_isBusy.value) return
        viewModelScope.launch {
            _isBusy.value = true
            when (val res = repository.staffAddB2bActivity(b2bCompanyId, activityType, channel, summary, detail, followUpDaysOffset)) {
                is PortalResult.Success -> _portalFeedback.value = UiFeedbackMessage("Aktivitas & follow-up B2B berhasil dicatat.", isError = false)
                is PortalResult.Error -> _portalFeedback.value = UiFeedbackMessage(res.message, isError = true)
                is PortalResult.Unauthorized -> _authFeedback.value = UiFeedbackMessage(res.message, isError = true)
            }
            _isBusy.value = false
        }
    }

    fun staffToggleB2bFollowUpDone(activityId: Long, done: Boolean) {
        viewModelScope.launch {
            repository.staffToggleB2bFollowUpDone(activityId, done)
        }
    }

    fun staffArchiveB2bCompany(b2bCompanyId: Long, archived: Boolean) {
        if (_isBusy.value) return
        viewModelScope.launch {
            _isBusy.value = true
            when (val res = repository.staffArchiveB2bCompany(b2bCompanyId, archived)) {
                is PortalResult.Success -> _portalFeedback.value = UiFeedbackMessage(
                    if (archived) "Perusahaan diarsipkan." else "Perusahaan dipulihkan dari arsip.",
                    isError = false
                )
                is PortalResult.Error -> _portalFeedback.value = UiFeedbackMessage(res.message, isError = true)
                is PortalResult.Unauthorized -> _portalFeedback.value = UiFeedbackMessage(res.message, isError = true)
            }
            _isBusy.value = false
        }
    }

    fun staffConvertB2bProspectToCustomer(b2bCompanyId: Long, onConverted: (B2bCompanyRecord) -> Unit = {}) {
        if (_isBusy.value) return
        viewModelScope.launch {
            _isBusy.value = true
            when (val res = repository.staffConvertB2bProspectToCustomer(b2bCompanyId)) {
                is PortalResult.Success -> {
                    _portalFeedback.value = UiFeedbackMessage(
                        "${res.data.ptName} resmi dikonversi menjadi B2B Customer!",
                        isError = false
                    )
                    onConverted(res.data)
                }
                is PortalResult.Error -> _portalFeedback.value = UiFeedbackMessage(res.message, isError = true)
                is PortalResult.Unauthorized -> _authFeedback.value = UiFeedbackMessage(res.message, isError = true)
            }
            _isBusy.value = false
        }
    }

    fun adminToggleUserStatus(userId: Long) {
        if (_isBusy.value) return
        viewModelScope.launch {
            _isBusy.value = true
            when (val res = repository.adminToggleUserAccountStatus(userId)) {
                is PortalResult.Success -> _portalFeedback.value = UiFeedbackMessage(res.data, isError = false)
                is PortalResult.Error -> _portalFeedback.value = UiFeedbackMessage(res.message, isError = true)
                is PortalResult.Unauthorized -> _authFeedback.value = UiFeedbackMessage(res.message, isError = true)
            }
            _isBusy.value = false
        }
    }

    fun adminUpdateCompanySettings(
        name: String,
        email: String,
        phone: String,
        address: String,
        operatingHours: String,
        announcement: String
    ) {
        if (_isBusy.value) return
        viewModelScope.launch {
            _isBusy.value = true
            when (val res = repository.adminUpdateCompanySettings(name, email, phone, address, operatingHours, announcement)) {
                is PortalResult.Success -> {
                    _publicCompanyInfo.value = res.data
                    _portalFeedback.value = UiFeedbackMessage("Pengaturan perusahaan & pengumuman berhasil diperbarui.", isError = false)
                }
                is PortalResult.Error -> _portalFeedback.value = UiFeedbackMessage(res.message, isError = true)
                is PortalResult.Unauthorized -> _authFeedback.value = UiFeedbackMessage(res.message, isError = true)
            }
            _isBusy.value = false
        }
    }

    fun adminCreateInternalStaff(username: String, password: String) {
        if (_isBusy.value) return
        viewModelScope.launch {
            _isBusy.value = true
            when (val res = repository.adminCreateInternalStaffAccount(username, password)) {
                is PortalResult.Success -> _portalFeedback.value = UiFeedbackMessage(res.data, isError = false)
                is PortalResult.Error -> _portalFeedback.value = UiFeedbackMessage(res.message, isError = true)
                is PortalResult.Unauthorized -> _authFeedback.value = UiFeedbackMessage(res.message, isError = true)
            }
            _isBusy.value = false
        }
    }

    class Factory(private val repository: CustomerPortalRepository) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T {
            return PortalViewModel(repository) as T
        }
    }
}
