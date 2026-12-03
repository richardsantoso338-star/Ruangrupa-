package com.simplecrm.portal

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import com.simplecrm.portal.data.integration.InternalCrmIntegrationGateway
import com.simplecrm.portal.data.integration.InternalCrmOrderLine
import com.simplecrm.portal.data.local.CompanyEntity
import com.simplecrm.portal.data.local.CrmDatabase
import com.simplecrm.portal.data.local.DataStoreB2bDraftStorage
import com.simplecrm.portal.data.local.InMemorySessionStorage
import com.simplecrm.portal.data.local.SupportCategories
import com.simplecrm.portal.data.local.TransactionStatus
import com.simplecrm.portal.data.local.UserRole
import com.simplecrm.portal.data.repository.CustomerPortalRepository
import com.simplecrm.portal.domain.B2bAddCompanyDraft
import com.simplecrm.portal.domain.B2bPicDraft
import com.simplecrm.portal.domain.DateRangeFilter
import com.simplecrm.portal.domain.PortalResult
import com.simplecrm.portal.domain.TransactionQueryFilter
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.runTest
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class CustomerPortalRepositoryTest {

    private lateinit var database: CrmDatabase
    private lateinit var sessionStorage: InMemorySessionStorage
    private var fakeClockMs = 1_760_000_000_000L
    private lateinit var repository: CustomerPortalRepository
    private lateinit var internalGateway: InternalCrmIntegrationGateway

    @Before
    fun setup() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        database = CrmDatabase.createInMemory(context)
        sessionStorage = InMemorySessionStorage()
        repository = CustomerPortalRepository(
            database = database,
            sessionStorage = sessionStorage,
            clock = { fakeClockMs }
        )
        internalGateway = InternalCrmIntegrationGateway(
            database = database,
            clock = { fakeClockMs }
        )
    }

    @After
    fun tearDown() {
        database.close()
    }

    @Test
    fun `registrasi customer berhasil dan role otomatis Customer dengan password ter-hash`() = runTest {
        val res = repository.registerCustomer(
            fullName = "Budi Santoso",
            email = "Budi.Santoso@Example.com",
            phone = "+62 812 3456 7890",
            password = "Password#123",
            confirmPassword = "Password#123"
        )
        assertTrue(res is PortalResult.Success)
        val customer = (res as PortalResult.Success).data
        assertEquals("budi.santoso@example.com", customer.email)
        assertEquals(UserRole.CUSTOMER, customer.role)

        val storedUser = database.userDao().getUserByEmail("budi.santoso@example.com")
        assertNotNull(storedUser)
        assertNotEquals("Password#123", storedUser!!.passwordHash)
    }

    @Test
    fun `registrasi dengan email duplikat ditolak`() = runTest {
        val first = repository.registerCustomer(
            fullName = "Budi Santoso",
            email = "budi@example.com",
            phone = "081234567890",
            password = "Password#123",
            confirmPassword = "Password#123"
        )
        assertTrue(first is PortalResult.Success)

        val duplicate = repository.registerCustomer(
            fullName = "Budi Lain",
            email = "BUDI@EXAMPLE.COM",
            phone = "081299998888",
            password = "Password#123",
            confirmPassword = "Password#123"
        )
        assertTrue(duplicate is PortalResult.Error)
    }

    @Test
    fun `login berhasil, password salah ditolak, dan rate limit mengunci setelah 5 kegagalan`() = runTest {
        repository.registerCustomer(
            fullName = "Siti Aminah",
            email = "siti@example.com",
            phone = "081311112222",
            password = "Secure!Pass9",
            confirmPassword = "Secure!Pass9"
        )

        val wrong = repository.login("siti@example.com", "WrongPass#1")
        assertTrue(wrong is PortalResult.Error)
        assertNull(sessionStorage.getSession())

        repeat(4) {
            repository.login("siti@example.com", "WrongPass#1")
        }

        // 6th attempt even with right password should be rate-limited
        val locked = repository.login("siti@example.com", "Secure!Pass9")
        assertTrue(locked is PortalResult.Error)
        assertTrue((locked as PortalResult.Error).isRateLimited)

        // Advance clock 6 minutes -> lock expires and login succeeds
        fakeClockMs += 6 * 60_000L
        val success = repository.login("siti@example.com", "Secure!Pass9")
        assertTrue(success is PortalResult.Success)
        assertNotNull(sessionStorage.getSession())
    }

    @Test
    fun `edit profil tersimpan, tolak email milik akun lain, dan ganti password verifikasi password lama`() = runTest {
        repository.registerCustomer(
            fullName = "Pelanggan Satu",
            email = "satu@example.com",
            phone = "081200001111",
            password = "Alpha!Pass1",
            confirmPassword = "Alpha!Pass1"
        )
        repository.registerCustomer(
            fullName = "Pelanggan Dua",
            email = "dua@example.com",
            phone = "081200002222",
            password = "Beta!Pass2",
            confirmPassword = "Beta!Pass2"
        )

        repository.login("satu@example.com", "Alpha!Pass1")

        // Reject duplicate email belonging to user 2
        val dupUpdate = repository.updateProfile(
            fullName = "Pelanggan Satu Updated",
            email = "dua@example.com",
            phone = "081200009999",
            address = "Jl. Merdeka No. 10"
        )
        assertTrue(dupUpdate is PortalResult.Error)

        // Valid update succeeds and persists
        val okUpdate = repository.updateProfile(
            fullName = "Pelanggan Satu Updated",
            email = "satu.baru@example.com",
            phone = "081200009999",
            address = "Jl. Merdeka No. 10"
        )
        assertTrue(okUpdate is PortalResult.Success)
        val updated = (okUpdate as PortalResult.Success).data
        assertEquals("Pelanggan Satu Updated", updated.fullName)
        assertEquals("satu.baru@example.com", updated.email)
        assertEquals("Jl. Merdeka No. 10", updated.address)
        assertEquals(UserRole.CUSTOMER, updated.role)

        // Change password rejects wrong old password
        val wrongOld = repository.changePassword("WrongOld!1", "NewPass#123", "NewPass#123")
        assertTrue(wrongOld is PortalResult.Error)

        // Change password succeeds with right old password
        val changed = repository.changePassword("Alpha!Pass1", "NewPass#123", "NewPass#123")
        assertTrue(changed is PortalResult.Success)

        repository.logout()
        assertTrue(repository.login("satu.baru@example.com", "Alpha!Pass1") is PortalResult.Error)
        assertTrue(repository.login("satu.baru@example.com", "NewPass#123") is PortalResult.Success)
    }

    @Test
    fun `password reset menggunakan token aman sekali pakai dan masa berlaku`() = runTest {
        repository.registerCustomer(
            fullName = "Andi Wijaya",
            email = "andi@example.com",
            phone = "081355556666",
            password = "OldPass!123",
            confirmPassword = "OldPass!123"
        )

        val req = repository.requestPasswordReset("andi@example.com")
        assertTrue(req is PortalResult.Success)
        val resetMail = repository.simulatedResetInbox.value
        assertNotNull(resetMail)

        // Advance 20 minutes -> expired
        fakeClockMs += 20 * 60_000L
        val expiredRes = repository.confirmPasswordReset(resetMail!!.token, "FreshPass!99", "FreshPass!99")
        assertTrue(expiredRes is PortalResult.Error)

        // Request fresh token and reset within window
        repository.requestPasswordReset("andi@example.com")
        val freshMail = repository.simulatedResetInbox.value!!
        val okRes = repository.confirmPasswordReset(freshMail.token, "FreshPass!99", "FreshPass!99")
        assertTrue(okRes is PortalResult.Success)

        // Reusing same token fails
        val reuseRes = repository.confirmPasswordReset(freshMail.token, "Another!99", "Another!99")
        assertTrue(reuseRes is PortalResult.Error)

        // Login with new password works
        assertTrue(repository.login("andi@example.com", "FreshPass!99") is PortalResult.Success)
    }

    @Test
    fun `customer hanya dapat melihat transaksi sendiri dan perubahan Internal CRM tersinkronisasi tanpa bocor catatan internal`() = runTest {
        val c1 = (repository.registerCustomer("Rina", "rina@example.com", "08111111111", "Pass!1234", "Pass!1234") as PortalResult.Success).data
        val c2 = (repository.registerCustomer("Doni", "doni@example.com", "08222222222", "Pass!1234", "Pass!1234") as PortalResult.Success).data
        val companyId = c1.companyId

        val product = internalGateway.createOrGetProduct(
            companyId = companyId,
            sku = "SVC-CRM-99",
            name = "Implementasi CRM Tahunan",
            description = "Paket lengkap",
            unitPrice = 2_000_000.0
        )

        val rinaTx1 = internalGateway.createTransactionForCustomer(
            companyId = companyId,
            customerId = c1.customerId,
            transactionNumber = "TRX-2026-0001",
            lines = listOf(InternalCrmOrderLine(product.id, 1)),
            status = TransactionStatus.PENDING,
            customerNotes = "Mohon diproses minggu ini",
            internalNotes = "RAHASIA INTERNAL: margin 45%, diskon khusus tidak ditampilkan",
            transactionDateEpochMs = fakeClockMs - 2L * 86_400_000L
        )
        val rinaTx2 = internalGateway.createTransactionForCustomer(
            companyId = companyId,
            customerId = c1.customerId,
            transactionNumber = "TRX-2026-0002",
            lines = listOf(InternalCrmOrderLine(product.id, 2)),
            status = TransactionStatus.COMPLETED,
            customerNotes = "Sudah lunas",
            internalNotes = "INTERNAL ONLY",
            transactionDateEpochMs = fakeClockMs - 40L * 86_400_000L
        )
        val doniTx = internalGateway.createTransactionForCustomer(
            companyId = companyId,
            customerId = c2.customerId,
            transactionNumber = "TRX-2026-9999",
            lines = listOf(InternalCrmOrderLine(product.id, 1)),
            status = TransactionStatus.PROCESSING,
            customerNotes = "Punya Doni",
            internalNotes = "Rahasia Doni",
            transactionDateEpochMs = fakeClockMs
        )

        // Login as Rina
        repository.login("rina@example.com", "Pass!1234")

        val allRina = repository.queryTransactions(TransactionQueryFilter())
        assertTrue(allRina is PortalResult.Success)
        val rinaData = (allRina as PortalResult.Success).data
        assertEquals(2, rinaData.totalAllCount)
        assertFalse(rinaData.items.any { it.transactionNumber == "TRX-2026-9999" })

        // Search filter
        val searched = (repository.queryTransactions(TransactionQueryFilter(searchQuery = "0001")) as PortalResult.Success).data
        assertEquals(1, searched.totalFilteredCount)
        assertEquals("TRX-2026-0001", searched.items.first().transactionNumber)

        // Status filter
        val completedOnly = (repository.queryTransactions(TransactionQueryFilter(status = TransactionStatus.COMPLETED)) as PortalResult.Success).data
        assertEquals(1, completedOnly.totalFilteredCount)
        assertEquals(rinaTx2, completedOnly.items.first().id)

        // Date filter (last 30 days should exclude 40-day-old tx2)
        val last30 = (repository.queryTransactions(TransactionQueryFilter(dateRange = DateRangeFilter.LAST_30_DAYS)) as PortalResult.Success).data
        assertEquals(1, last30.totalFilteredCount)
        assertEquals(rinaTx1, last30.items.first().id)

        // Pagination (pageSize = 1)
        val page2 = (repository.queryTransactions(TransactionQueryFilter(page = 2, pageSize = 1)) as PortalResult.Success).data
        assertEquals(2, page2.totalPages)
        assertEquals(1, page2.items.size)

        // Detail shows customerNotes and DTO has no internalNotes
        val detail = (repository.getTransactionDetail(rinaTx1) as PortalResult.Success).data
        assertEquals("Mohon diproses minggu ini", detail.customerNotes)

        // IDOR check: Rina CANNOT access Doni's transaction detail
        val idorAttempt = repository.getTransactionDetail(doniTx)
        assertTrue(idorAttempt is PortalResult.Error)

        // Internal CRM updates status -> Rina immediately sees updated status & receives notification
        internalGateway.updateTransactionStatus(companyId, rinaTx1, TransactionStatus.PROCESSING)
        val updatedDetail = (repository.getTransactionDetail(rinaTx1) as PortalResult.Success).data
        assertEquals(TransactionStatus.PROCESSING, updatedDetail.status)

        val notifs = repository.observeNotifications().first()
        assertTrue(notifs.any { it.title.contains("Status transaksi diperbarui") })
    }

    @Test
    fun `pesan bantuan tersimpan, anti-spam aktif, notifikasi dapat dibaca, dan logout melindungi endpoint`() = runTest {
        val c1 = (repository.registerCustomer("Lina", "lina@example.com", "08198887777", "Pass!1234", "Pass!1234") as PortalResult.Success).data
        repository.login("lina@example.com", "Pass!1234")

        val sent = repository.submitSupportMessage(
            senderName = c1.fullName,
            senderEmail = c1.email,
            category = SupportCategories.ALL[1],
            subject = "Pertanyaan Tagihan",
            message = "Mohon informasi mengenai status pembayaran saya."
        )
        assertTrue(sent is PortalResult.Success)

        // Immediate repeat fails cooldown rate limit
        val spamAttempt = repository.submitSupportMessage(
            senderName = c1.fullName,
            senderEmail = c1.email,
            category = SupportCategories.ALL[1],
            subject = "Spam cepat",
            message = "Mengirim pesan berulang tanpa jeda."
        )
        assertTrue(spamAttempt is PortalResult.Error)
        assertTrue((spamAttempt as PortalResult.Error).isRateLimited)

        // Notifications unread count and mark read
        val unreadBefore = repository.observeUnreadNotificationCount().first()
        assertTrue(unreadBefore >= 1)
        val firstNotif = repository.observeNotifications().first().first()
        repository.markNotificationRead(firstNotif.id)
        assertTrue(repository.observeNotifications().first().first { it.id == firstNotif.id }.isRead)

        repository.markAllNotificationsRead()
        assertEquals(0, repository.observeUnreadNotificationCount().first())

        // Logout terminates session and blocks protected backend operations
        repository.logout()
        assertNull(sessionStorage.getSession())
        assertTrue(repository.validateActiveSession() is PortalResult.Unauthorized)
        assertTrue(repository.queryTransactions(TransactionQueryFilter()) is PortalResult.Unauthorized)
        assertTrue(
            repository.updateProfile("Hacker", "lina@example.com", "08198887777", "Hack")
                is PortalResult.Unauthorized
        )
    }

    @Test
    fun `isolasi antarperusahaan menolak akses data perusahaan lain`() = runTest {
        val defaultCompany = repository.ensureCompanySeeded()
        val now = fakeClockMs
        val companyBId = database.companyDao().insertCompany(
            CompanyEntity(
                name = "PT Perusahaan Lain",
                email = "cs@lain.co.id",
                phone = "021999888",
                address = "Bandung",
                operatingHours = "09:00 - 17:00",
                latestAnnouncement = "Halo",
                announcementUpdatedAt = now,
                createdAt = now
            )
        )
        val c1 = (repository.registerCustomer("Tono", "tono@example.com", "08155556666", "Pass!1234", "Pass!1234") as PortalResult.Success).data
        assertEquals(defaultCompany.id, c1.companyId)
        assertNotEquals(companyBId, c1.companyId)
        repository.login("tono@example.com", "Pass!1234")
        val companyRes = (repository.getCompanyInfo() as PortalResult.Success).data
        assertEquals(c1.companyId, companyRes.id)
        assertNotEquals("PT Perusahaan Lain", companyRes.name)
    }

    @Test
    fun `customer dilarang menggunakan simbol @ atau # pada nama dan registrasi`() = runTest {
        val badNameAt = repository.registerCustomer(
            fullName = "@admin",
            email = "pengunjung1@example.com",
            phone = "081234567890",
            password = "Pass!1234",
            confirmPassword = "Pass!1234"
        )
        assertTrue(badNameAt is PortalResult.Error)

        val badNameHash = repository.registerCustomer(
            fullName = "Budi #internal",
            email = "pengunjung2@example.com",
            phone = "081234567890",
            password = "Pass!1234",
            confirmPassword = "Pass!1234"
        )
        assertTrue(badNameHash is PortalResult.Error)

        val badEmailHash = repository.registerCustomer(
            fullName = "Pengunjung Sah",
            email = "#internal@example.com",
            phone = "081234567890",
            password = "Pass!1234",
            confirmPassword = "Pass!1234"
        )
        assertTrue(badEmailHash is PortalResult.Error)

        val valid = repository.registerCustomer(
            fullName = "Pengunjung Bebas",
            email = "bebas@example.com",
            phone = "081234567890",
            password = "Pass!1234",
            confirmPassword = "Pass!1234"
        )
        assertTrue(valid is PortalResult.Success)

        repository.login("bebas@example.com", "Pass!1234")
        val updateForbiddenSymbol = repository.updateProfile(
            fullName = "Pengunjung @tag",
            email = "bebas@example.com",
            phone = "081234567890",
            address = "Jakarta"
        )
        assertTrue(updateForbiddenSymbol is PortalResult.Error)
    }

    @Test
    fun `akses @admin dan #internal terpisah sesuai jabatan dan customer ditolak dari endpoint staff`() = runTest {
        repository.ensureCompanySeeded()

        val regCustomer = (repository.registerCustomer(
            fullName = "Rudi Customer",
            email = "rudi@example.com",
            phone = "081299990000",
            password = "Rudi!Pass1",
            confirmPassword = "Rudi!Pass1"
        ) as PortalResult.Success).data

        // 1. Customer login & verify unauthorized on staff/admin endpoints
        val custLogin = repository.login("rudi@example.com", "Rudi!Pass1")
        assertTrue(custLogin is PortalResult.Success)
        assertTrue((custLogin as PortalResult.Success).data is com.simplecrm.portal.domain.AuthorizedSessionUser.Customer)

        assertTrue(
            repository.submitSupportMessage("Rudi", "rudi@example.com", SupportCategories.ALL[0], "Butuh Bantuan", "Mohon cek akun saya.")
                is PortalResult.Success
        )
        val ticketId = repository.observeSupportMessages().first().first().id

        assertTrue(repository.getCompanyProducts() is PortalResult.Unauthorized)
        assertTrue(repository.staffCreateTransaction(regCustomer.customerId, 1L, 1, TransactionStatus.PENDING, "", "") is PortalResult.Unauthorized)
        assertTrue(repository.adminToggleUserAccountStatus(regCustomer.userId) is PortalResult.Unauthorized)
        assertTrue(repository.adminCreateInternalStaffAccount("#staffbaru", "Staff!Pass1") is PortalResult.Unauthorized)
        assertTrue(
            repository.adminUpdateCompanySettings("PT Hack", "hack@example.com", "021123", "Jakarta", "09-17", "Hack")
                is PortalResult.Unauthorized
        )
        repository.logout()

        // 2. Login #internal / #internal -> InternalStaff privileges only
        val internalLogin = repository.login("#internal", "#internal")
        assertTrue(internalLogin is PortalResult.Success)
        assertTrue((internalLogin as PortalResult.Success).data is com.simplecrm.portal.domain.AuthorizedSessionUser.InternalStaff)

        val products = (repository.getCompanyProducts() as PortalResult.Success).data
        assertTrue(products.isNotEmpty())

        val txRes = repository.staffCreateTransaction(
            customerId = regCustomer.customerId,
            productId = products.first().id,
            quantity = 2,
            status = TransactionStatus.PROCESSING,
            customerNotes = "Catatan untuk Rudi",
            internalNotes = "Catatan rahasia tim internal"
        )
        assertTrue(txRes is PortalResult.Success)
        val createdTxId = (txRes as PortalResult.Success).data

        assertTrue(
            repository.staffUpdateTransaction(createdTxId, TransactionStatus.COMPLETED, "Selesai diproses", "Margin aman")
                is PortalResult.Success
        )
        assertTrue(repository.staffUpdateSupportTicketStatus(ticketId, "Selesai") is PortalResult.Success)

        // Internal staff MUST be denied Admin-only actions
        assertTrue(repository.adminToggleUserAccountStatus(regCustomer.userId) is PortalResult.Unauthorized)
        assertTrue(repository.adminCreateInternalStaffAccount("#staff2", "Staff!Pass1") is PortalResult.Unauthorized)
        assertTrue(
            repository.adminUpdateCompanySettings("PT Ubah", "cs@ubah.com", "021999", "Bandung", "08-17", "Info")
                is PortalResult.Unauthorized
        )
        repository.logout()

        // 3. Login @admin / @admin -> Full Admin privileges
        val adminLogin = repository.login("@admin", "@admin")
        assertTrue(adminLogin is PortalResult.Success)
        assertTrue((adminLogin as PortalResult.Success).data is com.simplecrm.portal.domain.AuthorizedSessionUser.Admin)

        val createStaffRes = repository.adminCreateInternalStaffAccount("#staff1", "Staff1!Pass")
        assertTrue(createStaffRes is PortalResult.Success)

        val companyUpdateRes = repository.adminUpdateCompanySettings(
            name = "PT Mangun Magnum Indonesia",
            email = "support@mangun-magnum.co.id",
            phone = "+62 21 5550 8899",
            address = "Jakarta Selatan",
            operatingHours = "Senin - Minggu, 08:00 - 21:00 WIB",
            announcement = "Pembaruan resmi dari Admin"
        )
        assertTrue(companyUpdateRes is PortalResult.Success)
        assertEquals("PT Mangun Magnum Indonesia", (companyUpdateRes as PortalResult.Success).data.name)

        // Suspend customer account -> suspended customer cannot login
        val suspendRes = repository.adminToggleUserAccountStatus(regCustomer.userId)
        assertTrue(suspendRes is PortalResult.Success)
        repository.logout()

        val suspendedLogin = repository.login("rudi@example.com", "Rudi!Pass1")
        assertTrue(suspendedLogin is PortalResult.Error)

        // Newly created #staff1 can login as InternalStaff
        val newStaffLogin = repository.login("#staff1", "Staff1!Pass")
        assertTrue(newStaffLogin is PortalResult.Success)
        assertTrue((newStaffLogin as PortalResult.Success).data is com.simplecrm.portal.domain.AuthorizedSessionUser.InternalStaff)
    }

    @Test
    fun `katalog Magnum Store menggunakan PT Mangun Magnum Indonesia tanpa promo atau best seller fiktif`() = runTest {
        val company = repository.ensureCompanySeeded()
        assertEquals("PT Mangun Magnum Indonesia", company.name)
        assertEquals("support@mangun-magnum.co.id", company.email)

        val products = repository.observeStoreProducts(company.id).first()
        assertEquals(6, products.size)
        assertTrue(products.all { !it.promoActive && !it.hasValidPromo })
        assertTrue(products.all { it.totalSoldCount == 0 })
    }

    @Test
    fun `keranjang belanja persisten, validasi batas stok, dan penolakan item sold out`() = runTest {
        val company = repository.ensureCompanySeeded()
        val products = repository.observeStoreProducts(company.id).first()
        val classic = products.first { it.sku == "MGN-CLS-01" }

        val added = repository.addToCart(classic.id, 2)
        assertTrue(added is PortalResult.Success)
        assertEquals(2, repository.observeCartItems(company.id).first().first().quantity)

        val overStock = repository.addToCart(classic.id, classic.stock)
        assertTrue(overStock is PortalResult.Error)

        assertTrue(repository.updateCartQuantity(classic.id, 3) is PortalResult.Success)
        assertEquals(3, repository.observeCartItems(company.id).first().first().quantity)

        // Admin sets another product stock to 0 (Sold Out)
        val almond = products.first { it.sku == "MGN-ALM-02" }
        assertTrue(repository.login("@admin", "@admin") is PortalResult.Success)
        assertTrue(
            repository.staffUpdateCatalogProduct(
                productId = almond.id,
                stock = 0,
                unitPrice = almond.unitPrice,
                promoActive = false,
                promoDiscountPercent = 0,
                promoLabel = "",
                isActive = true
            ) is PortalResult.Success
        )
        repository.logout()

        val soldOutAttempt = repository.addToCart(almond.id, 1)
        assertTrue(soldOutAttempt is PortalResult.Error)
        assertTrue((soldOutAttempt as PortalResult.Error).message.contains("Sold Out", ignoreCase = true))

        repository.removeFromCart(classic.id)
        assertTrue(repository.observeCartItems(company.id).first().isEmpty())
    }

    @Test
    fun `guest checkout mengurangi stok atomik, membuat customer CRM tanpa login, dan terhubung saat registrasi`() = runTest {
        val company = repository.ensureCompanySeeded()
        val classic = repository.observeStoreProducts(company.id).first().first { it.sku == "MGN-CLS-01" }
        val initialStock = classic.stock

        assertTrue(repository.addToCart(classic.id, 3) is PortalResult.Success)
        val checkoutRes = repository.placeOrder(
            com.simplecrm.portal.domain.CheckoutFormRequest(
                fullName = "Nadia Guest",
                email = "nadia.guest@example.com",
                phone = "081277778888",
                province = "DKI Jakarta",
                city = "Jakarta Selatan",
                district = "Kebayoran Baru",
                postalCode = "12190",
                fullAddress = "Jl. Senopati No. 15",
                notes = "Kirim sore dengan dry ice ekstra",
                lines = listOf(com.simplecrm.portal.domain.CheckoutLineRequest(classic.id, 3)),
                clearCartOnSuccess = true
            )
        )
        assertTrue(checkoutRes is PortalResult.Success)
        val order = (checkoutRes as PortalResult.Success).data
        assertTrue(order.orderNumber.startsWith("MGN-"))
        assertEquals(com.simplecrm.portal.data.local.PaymentStatus.UNPAID, order.paymentStatus)
        assertFalse(order.isPaymentVerified)
        assertEquals(15_000.0, order.shippingCost, 0.01)
        assertEquals(classic.unitPrice * 3 + 15_000.0, order.totalAmount, 0.01)

        // Stock decremented & cart cleared
        val updatedClassic = repository.observeStoreProducts(company.id).first().first { it.id == classic.id }
        assertEquals(initialStock - 3, updatedClassic.stock)
        assertTrue(repository.observeCartItems(company.id).first().isEmpty())

        // Guest customer exists in CRM without userId yet
        val guestEntity = database.customerDao().getCustomerByEmailAndCompany(company.id, "nadia.guest@example.com")
        assertNotNull(guestEntity)
        assertNull(guestEntity!!.userId)

        // Guest later registers with same email -> past order becomes visible in Customer Portal
        val regRes = repository.registerCustomer("Nadia Guest", "nadia.guest@example.com", "081277778888", "Nadia!Pass1", "Nadia!Pass1")
        assertTrue(regRes is PortalResult.Success)
        assertTrue(repository.login("nadia.guest@example.com", "Nadia!Pass1") is PortalResult.Success)
        val portalTx = (repository.queryTransactions(TransactionQueryFilter()) as PortalResult.Success).data
        assertEquals(1, portalTx.totalAllCount)
        assertEquals(order.orderNumber, portalTx.items.first().transactionNumber)
    }

    @Test
    fun `payment gateway jujur menolak konfirmasi tanpa webhook valid dan menerima webhook terverifikasi atau verifikasi admin`() = runTest {
        val company = repository.ensureCompanySeeded()
        val classic = repository.observeStoreProducts(company.id).first().first { it.sku == "MGN-CLS-01" }

        val orderRes = repository.placeOrder(
            com.simplecrm.portal.domain.CheckoutFormRequest(
                fullName = "Fajar Pembeli",
                email = "fajar@example.com",
                phone = "081344445555",
                province = "Jawa Barat",
                city = "Bandung",
                district = "Coblong",
                postalCode = "40132",
                fullAddress = "Jl. Dago No. 22",
                notes = "",
                lines = listOf(com.simplecrm.portal.domain.CheckoutLineRequest(classic.id, 1)),
                clearCartOnSuccess = false
            )
        )
        val order = (orderRes as PortalResult.Success).data

        // 1. Default unconfigured verifier MUST NOT mark PAID
        val unconfiguredCheck = repository.verifyOrderPayment(order.orderNumber, "Virtual Account Bank")
        assertTrue(unconfiguredCheck is PortalResult.Error)
        val reloadedPending = repository.getStoreOrderByNumber(order.orderNumber)!!
        assertFalse(reloadedPending.isPaymentVerified)
        assertEquals(com.simplecrm.portal.data.local.PaymentStatus.PENDING_VERIFICATION, reloadedPending.paymentStatus)

        // 2. Configured verifier rejects forged signature and accepts valid HMAC/SHA256 signature
        val configuredRepo = CustomerPortalRepository(
            database = database,
            sessionStorage = sessionStorage,
            paymentGatewayVerifier = com.simplecrm.portal.data.integration.BuildConfigPaymentGatewayVerifier(
                provider = "Midtrans",
                merchantId = "M-999",
                clientKey = "CK-TEST",
                serverKey = "SK-TEST-SECRET"
            ),
            clock = { fakeClockMs }
        )
        val forged = configuredRepo.verifyOrderPayment(
            orderNumber = order.orderNumber,
            selectedMethod = "QRIS",
            webhookPayload = com.simplecrm.portal.data.integration.PaymentWebhookPayload(
                orderNumber = order.orderNumber,
                grossAmountIdr = order.totalAmount.toLong(),
                transactionStatus = "settlement",
                paymentReference = "PAY-FAKE",
                signatureKey = "bad-signature"
            )
        )
        assertTrue(forged is PortalResult.Error)
        assertFalse(configuredRepo.getStoreOrderByNumber(order.orderNumber)!!.isPaymentVerified)

        val validSig = com.simplecrm.portal.data.integration.BuildConfigPaymentGatewayVerifier.computeWebhookSignature(
            orderNumber = order.orderNumber,
            grossAmountIdr = order.totalAmount.toLong(),
            serverKey = "SK-TEST-SECRET"
        )
        val verified = configuredRepo.verifyOrderPayment(
            orderNumber = order.orderNumber,
            selectedMethod = "QRIS",
            webhookPayload = com.simplecrm.portal.data.integration.PaymentWebhookPayload(
                orderNumber = order.orderNumber,
                grossAmountIdr = order.totalAmount.toLong(),
                transactionStatus = "settlement",
                paymentReference = "MID-SETTLE-001",
                signatureKey = validSig
            )
        )
        assertTrue(verified is PortalResult.Success)
        val paidOrder = (verified as PortalResult.Success).data
        assertTrue(paidOrder.isPaymentVerified)
        assertEquals(com.simplecrm.portal.data.local.PaymentStatus.PAID, paidOrder.paymentStatus)
        assertEquals(TransactionStatus.PROCESSING, paidOrder.orderStatus)
    }

    @Test
    fun `pelacakan pesanan (My Orders) melindungi kepemilikan dan mendukung promo real CRM`() = runTest {
        val company = repository.ensureCompanySeeded()
        val almond = repository.observeStoreProducts(company.id).first().first { it.sku == "MGN-ALM-02" }

        // Internal staff sets real 20% promo on Almond (unitPrice = 20000 -> effective 16000)
        assertTrue(repository.login("#internal", "#internal") is PortalResult.Success)
        assertTrue(
            repository.staffUpdateCatalogProduct(
                productId = almond.id,
                stock = 15,
                unitPrice = 20_000.0,
                promoActive = true,
                promoDiscountPercent = 20,
                promoLabel = "Hemat 20%",
                isActive = true
            ) is PortalResult.Success
        )
        repository.logout()

        val orderRes = repository.placeOrder(
            com.simplecrm.portal.domain.CheckoutFormRequest(
                fullName = "Tania Pembeli",
                email = "tania@example.com",
                phone = "081912345678",
                province = "DKI Jakarta",
                city = "Jakarta Pusat",
                district = "Menteng",
                postalCode = "10310",
                fullAddress = "Jl. Teuku Umar No. 4",
                notes = "",
                lines = listOf(com.simplecrm.portal.domain.CheckoutLineRequest(almond.id, 2)),
                clearCartOnSuccess = false
            )
        )
        val order = (orderRes as PortalResult.Success).data
        assertEquals(40_000.0, order.subtotalAmount, 0.01)
        assertEquals(8_000.0, order.discountAmount, 0.01)
        assertEquals(15_000.0, order.shippingCost, 0.01)
        assertEquals(47_000.0, order.totalAmount, 0.01)

        // Wrong contact is denied
        assertTrue(repository.trackOrder(order.orderNumber, "orang.lain@example.com") is PortalResult.Error)

        // Email or phone matching owner succeeds
        val byEmail = repository.trackOrder(order.orderNumber, "tania@example.com")
        assertTrue(byEmail is PortalResult.Success)
        assertEquals(order.orderNumber, (byEmail as PortalResult.Success).data.orderNumber)

        val byPhone = repository.trackOrder(order.orderNumber, "0819-1234-5678")
        assertTrue(byPhone is PortalResult.Success)

        // Admin verifies official payment & sets shipping resi -> trackOrder reflects it
        assertTrue(repository.login("@admin", "@admin") is PortalResult.Success)
        assertTrue(repository.staffConfirmVerifiedPayment(order.id, "Transfer Bank Resmi", "REF-BCA-7788") is PortalResult.Success)
        assertTrue(
            repository.staffUpdateTransaction(
                transactionId = order.id,
                newStatus = TransactionStatus.SHIPPED,
                customerNotes = "Dikirim dengan ice pack",
                internalNotes = "Kurir internal cold-chain",
                shippingTrackingInfo = "MGN-COLD-9988"
            ) is PortalResult.Success
        )

        val trackedAfterShip = (repository.trackOrder(order.orderNumber, "tania@example.com") as PortalResult.Success).data
        assertTrue(trackedAfterShip.isPaymentVerified)
        assertEquals(TransactionStatus.SHIPPED, trackedAfterShip.orderStatus)
        assertEquals("MGN-COLD-9988", trackedAfterShip.shippingTrackingInfo)
    }

    @Test
    fun `b2b internal staff dapat membuat prospek multi-PIC, follow-up, dan konversi Jadikan Customer tanpa duplikasi`() = runTest {
        repository.ensureCompanySeeded()
        assertTrue(repository.login("#internal", "#internal") is PortalResult.Success)

        val createdRes = repository.staffCreateB2bCompany(
            com.simplecrm.portal.domain.B2bCompanyInput(
                ptName = "PT Bintang Kuliner Nusantara",
                brandName = "Bintang Catering",
                industry = "Food & Beverage",
                address = "Jl. Gatot Subroto Kav. 21",
                city = "Jakarta Selatan",
                country = "Indonesia",
                website = "https://bintangcatering.co.id",
                companyPhone = "0215551234",
                companyEmail = "procurement@bintangcatering.co.id",
                npwp = "01.234.567.8-901.000",
                companySize = "50-200 karyawan",
                leadSource = "Website Inquiry",
                interestedProduct = "Magnum Classic Bulk 500 pcs",
                businessNeeds = "Suplai dessert acara korporat bulanan",
                estimatedValueIdr = 75_000_000.0,
                cooperationNotes = "Butuh pengiriman cold-chain pagi",
                assignedStaff = "#internal",
                prospectStatus = com.simplecrm.portal.data.local.B2bProspectStatuses.NEW_LEAD,
                initialCommunicationNote = "Telepon awal dengan tim procurement",
                pics = listOf(
                    com.simplecrm.portal.domain.B2bPicInput(
                        fullName = "Andi Pratama",
                        jobTitle = "Procurement Manager",
                        department = "Purchasing",
                        whatsappPhone = "081211112222",
                        email = "andi@bintangcatering.co.id",
                        relationshipNotes = "Pengambil keputusan utama",
                        isPrimary = true
                    ),
                    com.simplecrm.portal.domain.B2bPicInput(
                        fullName = "Sinta Dewi",
                        jobTitle = "Event Coordinator",
                        department = "Operations",
                        whatsappPhone = "081233334444",
                        email = "sinta@bintangcatering.co.id",
                        relationshipNotes = "Koordinator pengiriman",
                        isPrimary = false
                    )
                )
            )
        )
        assertTrue(createdRes is PortalResult.Success)
        val companyRecord = (createdRes as PortalResult.Success).data
        assertEquals("Prospect", companyRecord.lifecycleStage)
        assertFalse(companyRecord.isCustomer)
        assertEquals(2, companyRecord.pics.size)

        // Update prospect status & add follow-up
        assertTrue(
            repository.staffUpdateB2bProspectStatus(
                companyRecord.id,
                com.simplecrm.portal.data.local.B2bProspectStatuses.QUOTATION_SENT,
                "Penawaran harga terkirim via email"
            ) is PortalResult.Success
        )
        assertTrue(
            repository.staffAddB2bActivity(
                b2bCompanyId = companyRecord.id,
                activityType = "Follow-up",
                channel = "WhatsApp",
                summary = "Konfirmasi persetujuan PO",
                detail = "PIC menyetujui quotation",
                followUpDaysOffset = 2
            ) is PortalResult.Success
        )

        val beforeConvertList = repository.observeStaffB2bCompanies().first()
        val countBefore = beforeConvertList.size

        // Convert to Customer ("Jadikan Customer") -> same record ID, preserves PIC & history
        val convertedRes = repository.staffConvertB2bProspectToCustomer(companyRecord.id)
        assertTrue(convertedRes is PortalResult.Success)
        val converted = (convertedRes as PortalResult.Success).data
        assertEquals(companyRecord.id, converted.id)
        assertTrue(converted.isCustomer)
        assertEquals("Customer", converted.lifecycleStage)
        assertEquals("#internal", converted.convertedBy)
        assertNotNull(converted.convertedAt)
        assertEquals(2, converted.pics.size)
        assertTrue(converted.activities.size >= 3)

        // No duplicate record created
        val afterConvertList = repository.observeStaffB2bCompanies().first()
        assertEquals(countBefore, afterConvertList.size)

        // Double conversion MUST be rejected
        val doubleConvert = repository.staffConvertB2bProspectToCustomer(companyRecord.id)
        assertTrue(doubleConvert is PortalResult.Error)
    }

    @Test
    fun `b2c automatic registration dari checkout mencegah duplikasi pelanggan dan menghitung loyalty`() = runTest {
        val company = repository.ensureCompanySeeded()
        val classic = repository.observeStoreProducts(company.id).first().first { it.sku == "MGN-CLS-01" }

        // Checkout 1 for Dina (new customer auto-registered)
        val order1 = (repository.placeOrder(
            com.simplecrm.portal.domain.CheckoutFormRequest(
                fullName = "Dina Kusuma",
                email = "dina.b2c@example.com",
                phone = "081800001111",
                province = "DKI Jakarta",
                city = "Jakarta Barat",
                district = "Kembangan",
                postalCode = "11610",
                fullAddress = "Jl. Puri Indah No. 1",
                notes = "",
                lines = listOf(com.simplecrm.portal.domain.CheckoutLineRequest(classic.id, 1)),
                clearCartOnSuccess = false
            )
        ) as PortalResult.Success).data

        // Checkout 2 for same person matched via phone with different casing/spacing email
        val order2 = (repository.placeOrder(
            com.simplecrm.portal.domain.CheckoutFormRequest(
                fullName = "Dina Kusuma",
                email = "DINA.B2C@example.com",
                phone = "0818-0000-1111",
                province = "DKI Jakarta",
                city = "Jakarta Barat",
                district = "Kembangan",
                postalCode = "11610",
                fullAddress = "Jl. Puri Indah No. 1",
                notes = "",
                lines = listOf(com.simplecrm.portal.domain.CheckoutLineRequest(classic.id, 2)),
                clearCartOnSuccess = false
            )
        ) as PortalResult.Success).data

        // Login #internal -> inspect B2C CRM profiles & verify Admin verifies payment -> Bronze loyalty
        assertTrue(repository.login("#internal", "#internal") is PortalResult.Success)
        assertTrue(repository.staffConfirmVerifiedPayment(order1.id, "Transfer Bank", "REF-DINA-1") is PortalResult.Success)
        assertTrue(repository.staffConfirmVerifiedPayment(order2.id, "Transfer Bank", "REF-DINA-2") is PortalResult.Success)

        val b2cProfiles = repository.observeStaffB2cCustomers().first()
        val dinaMatches = b2cProfiles.filter { it.email.equals("dina.b2c@example.com", ignoreCase = true) }
        assertEquals(1, dinaMatches.size)
        val dina = dinaMatches.first()
        assertTrue(dina.customerCode.startsWith("CUST-B2C-"))
        assertEquals(2, dina.paidOrderCount)
        assertEquals(com.simplecrm.portal.domain.LoyaltyTier.BRONZE, dina.loyaltyTier)
        assertEquals("Jakarta Barat", dina.city)
    }

    @Test
    fun `draft Add Company B2B tersimpan di DataStore across reload dan otomatis terhapus saat submit`() = runTest {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val persistentStorage = DataStoreB2bDraftStorage(context)
        persistentStorage.clearDraft()

        val partialDraft = B2bAddCompanyDraft(
            ptName = "PT Auto Save Nusantara",
            city = "Semarang",
            estimatedValueText = "45000000",
            pics = listOf(
                B2bPicDraft(
                    fullName = "Bagus Pratama",
                    whatsappPhone = "081399990000",
                    isPrimary = true
                )
            ),
            updatedAtEpochMs = fakeClockMs
        )
        persistentStorage.saveDraft(partialDraft)

        // Simulate app/page reload with a fresh DataStoreB2bDraftStorage instance & repository
        val reloadedStorage = DataStoreB2bDraftStorage(context)
        val restored = reloadedStorage.getDraft()
        assertNotNull(restored)
        assertEquals("PT Auto Save Nusantara", restored!!.ptName)
        assertEquals("Semarang", restored.city)
        assertEquals("Bagus Pratama", restored.pics.first().fullName)

        val repoWithPersistentDraft = CustomerPortalRepository(
            database = database,
            sessionStorage = sessionStorage,
            b2bDraftStorage = reloadedStorage,
            clock = { fakeClockMs }
        )
        repoWithPersistentDraft.ensureCompanySeeded()
        assertTrue(repoWithPersistentDraft.login("#internal", "#internal") is PortalResult.Success)
        assertEquals("PT Auto Save Nusantara", repoWithPersistentDraft.b2bCompanyDraftFlow.first()?.ptName)

        // Saving an empty draft automatically clears it instead of storing blank noise
        repoWithPersistentDraft.saveB2bCompanyDraft(B2bAddCompanyDraft(), defaultStaffIdentifier = "#internal")
        assertNull(repoWithPersistentDraft.b2bCompanyDraftFlow.first())

        // Re-save partial draft, then submit valid B2B company -> draft MUST clear on submit
        repoWithPersistentDraft.saveB2bCompanyDraft(partialDraft, defaultStaffIdentifier = "#internal")
        assertNotNull(repoWithPersistentDraft.b2bCompanyDraftFlow.first())

        val createdRes = repoWithPersistentDraft.staffCreateB2bCompany(
            com.simplecrm.portal.domain.B2bCompanyInput(
                ptName = "PT Auto Save Nusantara",
                brandName = "AutoSave",
                industry = "Retail",
                address = "Jl. Pandanaran No. 10",
                city = "Semarang",
                country = "Indonesia",
                website = "",
                companyPhone = "0248310000",
                companyEmail = "biz@autosave.co.id",
                npwp = "",
                companySize = "",
                leadSource = "Outbound Sales",
                interestedProduct = "Magnum Bulk",
                businessNeeds = "Suplai bulanan",
                estimatedValueIdr = 45_000_000.0,
                cooperationNotes = "",
                assignedStaff = "#internal",
                prospectStatus = com.simplecrm.portal.data.local.B2bProspectStatuses.NEW_LEAD,
                initialCommunicationNote = "",
                pics = listOf(
                    com.simplecrm.portal.domain.B2bPicInput(
                        fullName = "Bagus Pratama",
                        jobTitle = "Manager",
                        department = "Procurement",
                        whatsappPhone = "081399990000",
                        email = "bagus@autosave.co.id",
                        relationshipNotes = "",
                        isPrimary = true
                    )
                )
            )
        )
        assertTrue(createdRes is PortalResult.Success)
        assertNull(repoWithPersistentDraft.b2bCompanyDraftFlow.first())
    }
}



