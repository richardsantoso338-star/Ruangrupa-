package com.simplecrm.portal

import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onAllNodesWithTag
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextClearance
import androidx.compose.ui.test.performTextInput
import androidx.test.core.app.ApplicationProvider
import com.simplecrm.portal.data.integration.InternalCrmIntegrationGateway
import com.simplecrm.portal.data.integration.InternalCrmOrderLine
import com.simplecrm.portal.data.local.CrmDatabase
import com.simplecrm.portal.data.local.InMemorySessionStorage
import com.simplecrm.portal.data.local.TransactionStatus
import com.simplecrm.portal.data.repository.CustomerPortalRepository
import com.simplecrm.portal.domain.PortalResult
import com.simplecrm.portal.ui.PortalViewModel
import com.simplecrm.portal.ui.SimpleCrmPortalApp
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35], qualifiers = "w390dp-h844dp-xhdpi")
class PortalUiJourneyTest {

    @get:Rule
    val composeRule = createComposeRule()

    private lateinit var database: CrmDatabase
    private lateinit var sessionStorage: InMemorySessionStorage
    private lateinit var repository: CustomerPortalRepository
    private lateinit var gateway: InternalCrmIntegrationGateway
    private lateinit var viewModel: PortalViewModel

    @Before
    fun setup() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        database = CrmDatabase.createInMemory(context)
        sessionStorage = InMemorySessionStorage()
        repository = CustomerPortalRepository(database, sessionStorage)
        gateway = InternalCrmIntegrationGateway(database)
        viewModel = PortalViewModel(repository)
    }

    @After
    fun tearDown() {
        database.close()
    }

    private fun waitForTag(tag: String, timeoutMs: Long = 8_000L) {
        composeRule.waitUntil(timeoutMs) {
            composeRule.onAllNodesWithTag(tag).fetchSemanticsNodes().isNotEmpty()
        }
    }

    private fun waitForText(text: String, timeoutMs: Long = 8_000L) {
        composeRule.waitUntil(timeoutMs) {
            composeRule.onAllNodesWithText(text, substring = true).fetchSemanticsNodes().isNotEmpty()
        }
    }

    @Test
    fun `alur lengkap registrasi, login, navigasi 4 menu, edit profil, transaksi, help, notifikasi, persistensi reload, dan logout`() {
        var activeVm by mutableStateOf(viewModel)
        composeRule.setContent {
            SimpleCrmPortalApp(viewModel = activeVm)
        }
        // App opens on Magnum Online Store without forced login; tap Account button to enter Auth/Portal
        waitForTag("header_account_button")
        composeRule.onNodeWithTag("header_account_button").performClick()
        waitForTag("login_button")

        // 1. Starts on Login screen (protected portal is inaccessible)
        composeRule.onNodeWithTag("login_button").assertIsDisplayed()

        // 2. Navigate to Register & create Customer account
        composeRule.onNodeWithTag("go_to_register_link").performClick()
        waitForTag("register_name_input")

        composeRule.onNodeWithTag("register_name_input").performTextInput("Dewi Lestari")
        composeRule.onNodeWithTag("register_email_input").performTextInput("dewi@example.com")
        composeRule.onNodeWithTag("register_phone_input").performTextInput("081234567890")
        composeRule.onNodeWithTag("register_password_input").performScrollTo().performTextInput("Dewi!Pass123")
        composeRule.onNodeWithTag("register_confirm_password_input").performScrollTo().performTextInput("Dewi!Pass123")
        composeRule.onNodeWithTag("register_button").performScrollTo().performClick()

        // Returned to Login with success banner
        waitForTag("success_banner")
        composeRule.onNodeWithTag("success_banner").assertIsDisplayed()

        // 3. Login with wrong password -> error banner
        composeRule.onNodeWithTag("login_email_input").performTextInput("dewi@example.com")
        composeRule.onNodeWithTag("login_password_input").performTextInput("Salah!Pass1")
        composeRule.onNodeWithTag("login_button").performClick()
        waitForTag("error_banner")
        composeRule.onNodeWithTag("error_banner").assertIsDisplayed()

        // 4. Login with correct password -> Home (/portal)
        composeRule.onNodeWithTag("login_password_input").performTextClearance()
        composeRule.onNodeWithTag("login_password_input").performTextInput("Dewi!Pass123")
        composeRule.onNodeWithTag("login_button").performClick()
        waitForTag("home_greeting_name")

        composeRule.onNodeWithTag("home_greeting_name").assertIsDisplayed()
        composeRule.onNodeWithText("Halo, Dewi Lestari").assertIsDisplayed()
        composeRule.onNodeWithTag("home_empty_transactions").assertIsDisplayed()

        // 5. Simulate Internal CRM creating a transaction for Dewi -> Home & Transactions update live
        runBlocking {
            val customer = database.customerDao().getCustomerByUserId(
                database.userDao().getUserByEmail("dewi@example.com")!!.id
            )!!
            val prod = gateway.createOrGetProduct(
                companyId = customer.companyId,
                sku = "CRM-UI-1",
                name = "Paket Magnum Gift Box",
                description = "Paket lengkap",
                unitPrice = 350_000.0
            )
            gateway.createTransactionForCustomer(
                companyId = customer.companyId,
                customerId = customer.id,
                transactionNumber = "TRX-UI-2026-01",
                lines = listOf(InternalCrmOrderLine(prod.id, 1)),
                status = TransactionStatus.PROCESSING,
                customerNotes = "Catatan aman untuk Dewi",
                internalNotes = "RAHASIA INTERNAL PERUSAHAAN"
            )
        }
        waitForText("TRX-UI-2026-01")

        // Navigate to My Transactions tab
        composeRule.onNodeWithTag("nav_transactions").performClick()
        waitForText("TRX-UI-2026-01")
        composeRule.onNodeWithText("TRX-UI-2026-01").assertIsDisplayed()

        // Open transaction detail
        composeRule.onNodeWithText("Lihat Detail").performClick()
        waitForText("Catatan aman untuk Dewi")
        composeRule.onNodeWithText("Catatan aman untuk Dewi").assertIsDisplayed()
        composeRule.onNodeWithTag("close_tx_detail_button").performClick()
        composeRule.waitForIdle()

        // 6. Navigate to My Profile & edit address
        composeRule.onNodeWithTag("nav_profile").performClick()
        waitForTag("profile_address_input")
        composeRule.onNodeWithTag("profile_address_input").performScrollTo().performTextInput("Jl. Sudirman No. 88")
        composeRule.onNodeWithTag("save_profile_button").performScrollTo().performClick()
        waitForTag("confirm_dialog_button")
        composeRule.onNodeWithTag("confirm_dialog_button").performClick()
        waitForTag("success_banner")
        composeRule.onNodeWithTag("success_banner").assertIsDisplayed()

        // 7. Navigate to Help & Contact and submit support message
        composeRule.onNodeWithTag("nav_help").performClick()
        waitForTag("support_subject_input")
        composeRule.onNodeWithTag("support_subject_input").performScrollTo().performTextInput("Konfirmasi Invoice")
        composeRule.onNodeWithTag("support_message_input").performScrollTo().performTextInput("Mohon kirimkan salinan invoice TRX-UI-2026-01.")
        composeRule.onNodeWithTag("submit_support_button").performScrollTo().performClick()
        waitForTag("confirm_dialog_button")
        composeRule.onNodeWithTag("confirm_dialog_button").performClick()
        waitForTag("success_banner")
        composeRule.onNodeWithTag("success_banner").assertIsDisplayed()

        // 8. Open Notifications sheet and mark all as read, then close cleanly
        composeRule.onNodeWithTag("header_notifications_button").performClick()
        waitForTag("mark_all_notifications_read_button")
        composeRule.onNodeWithTag("mark_all_notifications_read_button").performClick()
        composeRule.waitForIdle()
        composeRule.onNodeWithTag("close_notifications_sheet_button").performClick()
        composeRule.waitForIdle()

        // 9. Simulate page reload / ViewModel recreation -> session & DB data persist!
        activeVm = PortalViewModel(repository)
        waitForText("Halo, Dewi Lestari")
        composeRule.onNodeWithText("Halo, Dewi Lestari").assertIsDisplayed()
        composeRule.onNodeWithTag("home_latest_transaction_card").performScrollTo().assertIsDisplayed()
        composeRule.onNodeWithTag("nav_profile").performClick()
        waitForText("Jl. Sudirman No. 88")
        composeRule.onNodeWithText("Jl. Sudirman No. 88").assertIsDisplayed()

        // 10. Logout and verify user is returned to Login screen
        composeRule.onNodeWithTag("header_logout_button").performClick()
        waitForTag("confirm_dialog_button")
        composeRule.onNodeWithTag("confirm_dialog_button").performClick()
        waitForTag("login_button")
        composeRule.onNodeWithTag("login_button").assertIsDisplayed()
    }

    @Test
    @Config(sdk = [35], qualifiers = "w900dp-h1000dp-xhdpi")
    fun `tampilan tablet lebar menampilkan NavigationRail dan tabel transaksi`() {
        runBlocking {
            val reg = repository.registerCustomer(
                "Hendra Kusuma",
                "hendra@example.com",
                "08177778888",
                "Hendra!Pass1",
                "Hendra!Pass1"
            ) as PortalResult.Success
            val prod = gateway.createOrGetProduct(
                reg.data.companyId,
                "TAB-01",
                "Magnum Belgian Box",
                "6 Sticks",
                110_000.0
            )
            gateway.createTransactionForCustomer(
                companyId = reg.data.companyId,
                customerId = reg.data.customerId,
                transactionNumber = "TRX-TAB-001",
                lines = listOf(InternalCrmOrderLine(prod.id, 2)),
                status = TransactionStatus.COMPLETED
            )
            repository.login("hendra@example.com", "Hendra!Pass1")
        }

        val tabletVm = PortalViewModel(repository)
        composeRule.setContent {
            SimpleCrmPortalApp(viewModel = tabletVm)
        }
        waitForTag("header_account_button")
        composeRule.onNodeWithTag("header_account_button").performClick()
        waitForText("Halo, Hendra Kusuma")
        composeRule.onNodeWithText("Halo, Hendra Kusuma").assertIsDisplayed()
        composeRule.onNodeWithTag("nav_transactions").performClick()
        waitForText("TRX-TAB-001")
        composeRule.onNodeWithText("No. Transaksi").assertIsDisplayed()
        composeRule.onNodeWithText("TRX-TAB-001").assertIsDisplayed()
    }

    @Test
    fun `tampilan berbeda untuk @admin, #internal, dan penolakan simbol @ # untuk pengunjung`() {
        composeRule.setContent {
            SimpleCrmPortalApp(viewModel = viewModel)
        }
        waitForTag("header_account_button")
        composeRule.onNodeWithTag("header_account_button").performClick()
        waitForTag("login_button")

        // 1. Visitor tries registering with '@' or '#' -> rejected with visible error banner
        composeRule.onNodeWithTag("go_to_register_link").performClick()
        waitForTag("register_name_input")
        composeRule.onNodeWithTag("register_name_input").performTextInput("Tamu #1")
        composeRule.onNodeWithTag("register_email_input").performTextInput("tamu@example.com")
        composeRule.onNodeWithTag("register_phone_input").performTextInput("081234567890")
        composeRule.onNodeWithTag("register_password_input").performScrollTo().performTextInput("Tamu!Pass123")
        composeRule.onNodeWithTag("register_confirm_password_input").performScrollTo().performTextInput("Tamu!Pass123")
        composeRule.onNodeWithTag("register_button").performScrollTo().performClick()

        waitForTag("error_banner")
        composeRule.onNodeWithTag("error_banner").assertIsDisplayed()
        composeRule.onNodeWithTag("back_to_login_link").performScrollTo().performClick()
        waitForTag("login_button")

        // 2. Login as @admin / @admin -> Admin Control Center with Admin-only tabs
        composeRule.onNodeWithTag("login_email_input").performTextInput("@admin")
        composeRule.onNodeWithTag("login_password_input").performTextInput("@admin")
        composeRule.onNodeWithTag("login_button").performClick()

        waitForText("Admin Control Center")
        composeRule.onNodeWithText("Admin Control Center").assertIsDisplayed()
        composeRule.onNodeWithTag("admin_tab_company").assertIsDisplayed()
        composeRule.onNodeWithTag("staff_tab_catalog").assertIsDisplayed()
        composeRule.onNodeWithTag("admin_create_staff_button").assertIsDisplayed()

        // Logout Admin returns to Storefront -> re-open Account/Login
        composeRule.onNodeWithTag("staff_logout_button").performClick()
        waitForTag("confirm_dialog_button")
        composeRule.onNodeWithTag("confirm_dialog_button").performClick()
        waitForTag("header_account_button")
        composeRule.onNodeWithTag("header_account_button").performClick()
        waitForTag("login_button")

        // 3. Login as #internal / #internal -> Internal CRM Workspace without Admin-only company tab
        composeRule.onNodeWithTag("login_email_input").performTextInput("#internal")
        composeRule.onNodeWithTag("login_password_input").performTextInput("#internal")
        composeRule.onNodeWithTag("login_button").performClick()

        waitForText("Internal CRM Workspace")
        composeRule.onNodeWithText("Internal CRM Workspace").assertIsDisplayed()
        composeRule.onNodeWithTag("staff_tab_catalog").assertIsDisplayed()
        composeRule.onNodeWithTag("admin_tab_company").assertDoesNotExist()
        composeRule.onNodeWithTag("admin_create_staff_button").assertDoesNotExist()

        // Logout Internal returns to Storefront
        composeRule.onNodeWithTag("staff_logout_button").performClick()
        waitForTag("confirm_dialog_button")
        composeRule.onNodeWithTag("confirm_dialog_button").performClick()
        waitForTag("header_account_button")
        composeRule.onNodeWithTag("header_account_button").assertIsDisplayed()
    }

    @Test
    fun `alur belanja Magnum Store guest checkout tanpa login, pembayaran jujur, dan pelacakan pesanan`() {
        composeRule.setContent {
            SimpleCrmPortalApp(viewModel = viewModel)
        }
        waitForTag("store_hero_shop_now")
        composeRule.onNodeWithText("PT Mangun Magnum Indonesia").assertIsDisplayed()

        // 1. Tap Shop Now -> Products Catalog
        composeRule.onNodeWithTag("store_hero_shop_now").performScrollTo().performClick()
        waitForTag("catalog_search_input")

        // 2. Search "Almond" and open Magnum Almond detail
        composeRule.onNodeWithTag("catalog_search_input").performTextInput("Almond")
        waitForText("Magnum Almond")
        val almond = runBlocking {
            repository.observeStoreProducts(1L).first().first { it.sku == "MGN-ALM-02" }
        }
        composeRule.onNodeWithTag("catalog_card_${almond.id}").performScrollTo().performClick()
        waitForTag("detail_add_to_cart_button")

        // 3. Increase quantity to 2 and Add to Cart -> mini toast & header badge update to 2
        composeRule.onNodeWithTag("detail_qty_plus").performScrollTo().performClick()
        composeRule.onNodeWithTag("detail_add_to_cart_button").performScrollTo().performClick()
        composeRule.waitUntil(8_000L) {
            composeRule.onAllNodesWithTag("header_cart_badge", useUnmergedTree = true)
                .fetchSemanticsNodes().isNotEmpty()
        }
        composeRule.onNodeWithTag("header_cart_badge", useUnmergedTree = true).assertIsDisplayed()

        // 4. Open Cart & Proceed to Checkout (no login forced)
        composeRule.onNodeWithTag("header_cart_button").performClick()
        waitForTag("cart_checkout_button")
        composeRule.onNodeWithTag("cart_checkout_button").performScrollTo().performClick()
        waitForTag("checkout_name_input")

        // 5. Fill Checkout form & Place Order
        composeRule.onNodeWithTag("checkout_name_input").performScrollTo().performTextInput("Sari Pembeli")
        composeRule.onNodeWithTag("checkout_email_input").performScrollTo().performTextInput("sari@example.com")
        composeRule.onNodeWithTag("checkout_phone_input").performScrollTo().performTextInput("081288889999")
        composeRule.onNodeWithTag("checkout_city_input").performScrollTo().performTextInput("Jakarta Selatan")
        composeRule.onNodeWithTag("checkout_district_input").performScrollTo().performTextInput("Setiabudi")
        composeRule.onNodeWithTag("checkout_postal_input").performScrollTo().performTextInput("12910")
        composeRule.onNodeWithTag("checkout_address_input").performScrollTo().performTextInput("Jl. Kuningan Mulia No. 9")
        composeRule.onNodeWithTag("checkout_place_order_button").performScrollTo().performClick()

        // 6. Payment Screen opens; verifying without gateway credentials MUST NOT fake Order Success
        waitForTag("payment_order_number")
        composeRule.onNodeWithTag("payment_verify_status_button").performScrollTo().performClick()
        waitForTag("error_banner")
        composeRule.onNodeWithTag("error_banner").assertIsDisplayed()
        assertTrue(composeRule.onAllNodesWithTag("order_success_title").fetchSemanticsNodes().isEmpty())

        // 7. Navigate to My Orders tracking & verify order lookup works for Sari
        val createdOrderNumber = viewModel.activePaymentOrder.value!!.orderNumber
        composeRule.onNodeWithTag("payment_track_order_button").performScrollTo().performClick()
        waitForTag("track_order_number_input")
        composeRule.onNodeWithTag("track_order_number_input").performTextClearance()
        composeRule.onNodeWithTag("track_order_number_input").performTextInput(createdOrderNumber)
        composeRule.onNodeWithTag("track_order_contact_input").performTextInput("sari@example.com")
        composeRule.onNodeWithTag("track_order_submit_button").performClick()
        waitForTag("tracked_order_result_card")
        composeRule.onNodeWithTag("tracked_order_result_card").performScrollTo().assertIsDisplayed()
        assertTrue(composeRule.onAllNodesWithText(createdOrderNumber, substring = true).fetchSemanticsNodes().isNotEmpty())
    }

    @Test
    fun `produk stok habis menampilkan Sold Out dan menonaktifkan tombol pembelian`() {
        runBlocking {
            val company = repository.ensureCompanySeeded()
            val classic = repository.observeStoreProducts(company.id).first().first { it.sku == "MGN-CLS-01" }
            repository.login("@admin", "@admin")
            repository.staffUpdateCatalogProduct(
                productId = classic.id,
                stock = 0,
                unitPrice = classic.unitPrice,
                promoActive = false,
                promoDiscountPercent = 0,
                promoLabel = "",
                isActive = true
            )
            repository.logout()
        }

        val vm = PortalViewModel(repository)
        composeRule.setContent {
            SimpleCrmPortalApp(viewModel = vm)
        }
        waitForTag("nav_store_products")
        composeRule.onNodeWithTag("nav_store_products").performClick()
        waitForTag("catalog_search_input")
        composeRule.onNodeWithTag("catalog_search_input").performTextInput("Classic")

        val classicId = runBlocking {
            repository.observeStoreProducts(1L).first().first { it.sku == "MGN-CLS-01" }.id
        }
        waitForTag("catalog_card_$classicId")
        composeRule.onNodeWithTag("catalog_card_$classicId").performScrollTo().performClick()
        waitForTag("detail_stock_badge")
        composeRule.onNodeWithTag("detail_stock_badge").assertIsDisplayed()
        assertTrue(composeRule.onAllNodesWithText("Sold Out", substring = true).fetchSemanticsNodes().isNotEmpty())
        composeRule.onNodeWithTag("detail_add_to_cart_button").assertIsNotEnabled()
        composeRule.onNodeWithTag("detail_buy_now_button").assertIsNotEnabled()
    }

    @Test
    fun `internal dapat switch mode B2C ke B2B, tambah perusahaan B2B, dan konversi Jadikan Customer`() {
        composeRule.setContent {
            SimpleCrmPortalApp(viewModel = viewModel)
        }
        waitForTag("header_account_button")
        composeRule.onNodeWithTag("header_account_button").performClick()
        waitForTag("login_button")

        // 1. Login as #internal / #internal -> Internal CRM Workspace starts in B2C mode
        composeRule.onNodeWithTag("login_email_input").performTextInput("#internal")
        composeRule.onNodeWithTag("login_password_input").performTextInput("#internal")
        composeRule.onNodeWithTag("login_button").performClick()

        waitForText("Internal CRM Workspace")
        composeRule.onNodeWithTag("crm_mode_switch_toggle").assertIsDisplayed()
        composeRule.onNodeWithText("Mode: B2C – Consumer Management").assertIsDisplayed()
        composeRule.onNodeWithTag("staff_tab_users").assertIsDisplayed()

        // 2. Toggle dedicated switch button to B2B – Business Management
        composeRule.onNodeWithTag("crm_mode_switch_toggle").performClick()
        waitForText("Mode: B2B – Business Management")
        composeRule.onNodeWithTag("b2b_tab_prospects").assertIsDisplayed()
        composeRule.onNodeWithTag("b2b_tab_customers").assertIsDisplayed()

        // 3. Navigate to B2B Prospects and open Add Company form
        composeRule.onNodeWithTag("b2b_tab_prospects").performClick()
        waitForTag("b2b_add_company_button")
        composeRule.onNodeWithTag("b2b_add_company_button").performClick()
        waitForTag("b2b_form_pt_name")

        composeRule.onNodeWithTag("b2b_form_pt_name").performScrollTo().performTextInput("PT Surya Gelato Mandiri")
        composeRule.onNodeWithTag("b2b_form_brand_name").performScrollTo().performTextInput("Surya Gelato")
        composeRule.onNodeWithTag("b2b_form_industry").performScrollTo().performTextInput("Hospitality")
        composeRule.onNodeWithTag("b2b_form_address").performScrollTo().performTextInput("Jl. Asia Afrika No. 12")
        composeRule.onNodeWithTag("b2b_form_city").performScrollTo().performTextInput("Bandung")
        composeRule.onNodeWithTag("b2b_form_phone").performScrollTo().performTextInput("0224209988")
        composeRule.onNodeWithTag("b2b_form_email").performScrollTo().performTextInput("hello@suryagelato.co.id")
        composeRule.onNodeWithTag("b2b_form_pic_name_0").performScrollTo().performTextInput("Rama Wijaya")
        composeRule.onNodeWithTag("b2b_form_pic_phone_0").performScrollTo().performTextInput("081290908080")
        composeRule.onNodeWithTag("b2b_form_submit_button").performScrollTo().performClick()

        // 4. Verify new company appears in B2B Prospects and open its profile
        waitForText("PT Surya Gelato Mandiri")
        val createdCompanyId = runBlocking {
            repository.observeStaffB2bCompanies().first()
                .first { it.ptName == "PT Surya Gelato Mandiri" }.id
        }
        composeRule.onNodeWithTag("b2b_open_company_$createdCompanyId").performScrollTo().performClick()

        // 5. Convert Prospect -> Customer ("Jadikan Customer") with confirmation dialog
        waitForTag("b2b_convert_to_customer_button")
        composeRule.onNodeWithTag("b2b_convert_to_customer_button").performScrollTo().performClick()
        waitForTag("confirm_b2b_convert_button")
        composeRule.onNodeWithTag("confirm_b2b_convert_button").performClick()

        waitForTag("b2b_already_customer_badge")
        composeRule.onNodeWithTag("b2b_already_customer_badge").assertIsDisplayed()
        composeRule.onNodeWithText("Pelanggan Resmi B2B (Customer)").assertIsDisplayed()

        // 6. Close company detail dialog, verify company moved to B2B Customers, and switch back to B2C
        composeRule.onNodeWithContentDescription("Tutup profil perusahaan").performClick()
        composeRule.waitForIdle()
        composeRule.onNodeWithTag("b2b_tab_customers").performClick()
        waitForText("PT Surya Gelato Mandiri")
        composeRule.onNodeWithText("PT Surya Gelato Mandiri").assertIsDisplayed()

        composeRule.onNodeWithTag("crm_mode_b2c_button").performClick()
        waitForText("Mode: B2C – Consumer Management")
        composeRule.onNodeWithTag("staff_tab_users").assertIsDisplayed()
    }

    @Test
    fun `b2b Add Company auto-save memulihkan isian parsial setelah refresh dan terhapus setelah submit atau hapus draft`() {
        var activeVm by mutableStateOf(viewModel)
        composeRule.setContent {
            SimpleCrmPortalApp(viewModel = activeVm)
        }
        waitForTag("header_account_button")
        composeRule.onNodeWithTag("header_account_button").performClick()
        waitForTag("login_button")

        // 1. Login as #internal -> switch to B2B mode -> open Prospects -> Add Company
        composeRule.onNodeWithTag("login_email_input").performTextInput("#internal")
        composeRule.onNodeWithTag("login_password_input").performTextInput("#internal")
        composeRule.onNodeWithTag("login_button").performClick()

        waitForText("Internal CRM Workspace")
        composeRule.onNodeWithTag("crm_mode_switch_toggle").performClick()
        waitForText("Mode: B2B – Business Management")

        composeRule.onNodeWithTag("b2b_tab_prospects").performClick()
        waitForTag("b2b_add_company_button")
        composeRule.onNodeWithTag("b2b_add_company_button").performClick()
        waitForTag("b2b_form_pt_name")

        // 2. Partially fill Add Company fields (without submitting)
        composeRule.onNodeWithTag("b2b_form_pt_name").performScrollTo().performTextInput("PT Draft Persisten")
        composeRule.onNodeWithTag("b2b_form_city").performScrollTo().performTextInput("Surabaya")
        composeRule.onNodeWithTag("b2b_form_pic_name_0").performScrollTo().performTextInput("Rina Draft")
        waitForTag("b2b_draft_autosaved_badge")
        composeRule.onNodeWithTag("b2b_draft_autosaved_badge").assertIsDisplayed()

        // 3. Simulate page refresh / ViewModel recreation while logged in
        activeVm = PortalViewModel(repository)
        waitForText("Internal CRM Workspace")
        composeRule.onNodeWithTag("crm_mode_switch_toggle").performClick()
        waitForTag("b2b_saved_draft_banner")
        composeRule.onNodeWithTag("b2b_saved_draft_banner").assertIsDisplayed()
        assertTrue(composeRule.onAllNodesWithText("PT Draft Persisten", substring = true).fetchSemanticsNodes().isNotEmpty())

        // 4. Resume draft -> partially filled fields are pre-populated
        composeRule.onNodeWithTag("b2b_resume_draft_button").performClick()
        waitForTag("b2b_form_pt_name")
        waitForText("PT Draft Persisten")
        assertTrue(composeRule.onAllNodesWithText("PT Draft Persisten").fetchSemanticsNodes().isNotEmpty())
        assertTrue(composeRule.onAllNodesWithText("Surabaya").fetchSemanticsNodes().isNotEmpty())
        assertTrue(composeRule.onAllNodesWithText("Rina Draft").fetchSemanticsNodes().isNotEmpty())

        // 5. Complete remaining required fields & submit -> company created and draft banner cleared
        composeRule.onNodeWithTag("b2b_form_industry").performScrollTo().performTextInput("Hospitality")
        composeRule.onNodeWithTag("b2b_form_address").performScrollTo().performTextInput("Jl. Basuki Rahmat No. 77")
        composeRule.onNodeWithTag("b2b_form_phone").performScrollTo().performTextInput("0315310000")
        composeRule.onNodeWithTag("b2b_form_email").performScrollTo().performTextInput("draft@persisten.co.id")
        composeRule.onNodeWithTag("b2b_form_pic_phone_0").performScrollTo().performTextInput("081234560000")
        composeRule.onNodeWithTag("b2b_form_submit_button").performScrollTo().performClick()

        composeRule.onNodeWithTag("b2b_tab_prospects").performClick()
        waitForText("PT Draft Persisten")
        composeRule.onNodeWithText("PT Draft Persisten").assertIsDisplayed()
        composeRule.onNodeWithTag("b2b_saved_draft_banner").assertDoesNotExist()

        // 6. Create another partial draft, close dialog, and discard via banner button
        composeRule.onNodeWithTag("b2b_add_company_button").performClick()
        waitForTag("b2b_form_pt_name")
        composeRule.onNodeWithTag("b2b_form_pt_name").performScrollTo().performTextInput("PT Sementara")
        waitForTag("b2b_draft_autosaved_badge")
        composeRule.onNodeWithContentDescription("Tutup form").performClick()
        waitForTag("b2b_saved_draft_banner")
        composeRule.onNodeWithTag("b2b_discard_draft_button").performClick()
        composeRule.waitUntil(5_000L) {
            composeRule.onAllNodesWithTag("b2b_saved_draft_banner").fetchSemanticsNodes().isEmpty()
        }
        composeRule.onNodeWithTag("b2b_saved_draft_banner").assertDoesNotExist()
    }
}


