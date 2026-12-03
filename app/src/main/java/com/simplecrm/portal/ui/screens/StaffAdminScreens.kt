package com.simplecrm.portal.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ReceiptLong
import androidx.compose.material.icons.automirrored.outlined.Logout
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.AdminPanelSettings
import androidx.compose.material.icons.filled.Apartment
import androidx.compose.material.icons.filled.Business
import androidx.compose.material.icons.filled.Dashboard
import androidx.compose.material.icons.filled.DomainVerification
import androidx.compose.material.icons.filled.EventNote
import androidx.compose.material.icons.filled.Group
import androidx.compose.material.icons.filled.Inventory2
import androidx.compose.material.icons.filled.Storefront
import androidx.compose.material.icons.filled.SupportAgent
import androidx.compose.material.icons.filled.SwapHoriz
import androidx.compose.material.icons.outlined.VerifiedUser
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.simplecrm.portal.data.local.AccountStatus
import com.simplecrm.portal.data.local.B2cSupportStatuses
import com.simplecrm.portal.data.local.PaymentStatus
import com.simplecrm.portal.data.local.TransactionStatus
import com.simplecrm.portal.data.local.UserRole
import com.simplecrm.portal.domain.B2bAddCompanyDraft
import com.simplecrm.portal.domain.B2bCompanyInput
import com.simplecrm.portal.domain.B2bCompanyRecord
import com.simplecrm.portal.domain.B2bDashboardMetrics
import com.simplecrm.portal.domain.B2bPicInput
import com.simplecrm.portal.domain.B2cCustomerProfileRecord
import com.simplecrm.portal.domain.B2cDashboardMetrics
import com.simplecrm.portal.domain.CompanyInfo
import com.simplecrm.portal.domain.CrmWorkspaceMode
import com.simplecrm.portal.domain.ProductCatalogItem
import com.simplecrm.portal.domain.StaffSupportTicketRecord
import com.simplecrm.portal.domain.StaffTransactionRecord
import com.simplecrm.portal.domain.StaffUserCustomerRecord
import com.simplecrm.portal.domain.StoreProduct
import com.simplecrm.portal.ui.PortalFormatters
import com.simplecrm.portal.ui.UiFeedbackMessage
import com.simplecrm.portal.ui.components.AccountStatusBadge
import com.simplecrm.portal.ui.components.FeedbackBanner
import com.simplecrm.portal.ui.components.MagnumProductImage
import com.simplecrm.portal.ui.components.PortalCard
import com.simplecrm.portal.ui.components.PortalConfirmDialog
import com.simplecrm.portal.ui.components.TransactionStatusBadge
import com.simplecrm.portal.ui.theme.MonoFontFamily

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun StaffAndAdminShellScreen(
    isAdmin: Boolean,
    identifier: String,
    crmMode: CrmWorkspaceMode,
    company: CompanyInfo?,
    directory: List<StaffUserCustomerRecord>,
    transactions: List<StaffTransactionRecord>,
    tickets: List<StaffSupportTicketRecord>,
    products: List<ProductCatalogItem>,
    catalogProducts: List<StoreProduct>,
    b2cCustomers: List<B2cCustomerProfileRecord>,
    b2cDashboard: B2cDashboardMetrics,
    b2bCompanies: List<B2bCompanyRecord>,
    b2bDashboard: B2bDashboardMetrics,
    b2bCompanyDraft: B2bAddCompanyDraft?,
    feedback: UiFeedbackMessage?,
    isBusy: Boolean,
    onDismissFeedback: () -> Unit,
    onSelectCrmMode: (CrmWorkspaceMode) -> Unit,
    onToggleCrmMode: () -> Unit,
    onCreateTransaction: (Long, Long, Int, TransactionStatus, String, String) -> Unit,
    onUpdateTransaction: (Long, TransactionStatus, String, String, String) -> Unit,
    onConfirmPayment: (Long, String, String) -> Unit,
    onUpdateCatalogProduct: (Long, Int, Double, Boolean, Int, String, Boolean) -> Unit,
    onUpdateTicketStatus: (Long, String, String) -> Unit,
    onUpdateB2cProfile: (Long, String, String, String, String, String) -> Unit,
    onAddB2cActivity: (Long, String, String, String, String, Int?) -> Unit,
    onToggleB2cFollowUp: (Long, Boolean) -> Unit,
    onSaveB2bDraft: (B2bAddCompanyDraft) -> Unit,
    onClearB2bDraft: () -> Unit,
    onCreateB2bCompany: (B2bCompanyInput, () -> Unit) -> Unit,
    onUpdateB2bCompany: (Long, B2bCompanyInput) -> Unit,
    onUpdateB2bStatus: (Long, String, String) -> Unit,
    onAddB2bPic: (Long, B2bPicInput) -> Unit,
    onDeleteB2bPic: (Long, Long) -> Unit,
    onAddB2bActivity: (Long, String, String, String, String, Int?) -> Unit,
    onToggleB2bFollowUp: (Long, Boolean) -> Unit,
    onArchiveB2bCompany: (Long, Boolean) -> Unit,
    onConvertB2bToCustomer: (Long) -> Unit,
    onToggleUserStatus: (Long) -> Unit,
    onUpdateCompanySettings: (String, String, String, String, String, String) -> Unit,
    onCreateInternalStaff: (String, String) -> Unit,
    onLogout: () -> Unit
) {
    var selectedB2cTab by rememberSaveable { mutableIntStateOf(0) }
    var selectedB2bTab by rememberSaveable { mutableIntStateOf(0) }
    var showLogoutConfirm by remember { mutableStateOf(false) }
    var showAddB2bCompanyDialog by rememberSaveable { mutableStateOf(false) }
    var activeB2bCompanyId by rememberSaveable { mutableStateOf<Long?>(null) }

    val customersOnly = remember(directory) {
        directory.filter { it.role == UserRole.CUSTOMER && it.customerId != null }
    }

    if (showLogoutConfirm) {
        PortalConfirmDialog(
            title = "Keluar dari Dashboard ${if (isAdmin) "Admin" else "Tim Internal"}?",
            message = "Sesi kerja Anda akan diakhiri.",
            confirmLabel = "Logout",
            isDestructive = true,
            onConfirm = {
                showLogoutConfirm = false
                onLogout()
            },
            onDismiss = { showLogoutConfirm = false }
        )
    }

    if (showAddB2bCompanyDialog) {
        AddOrEditB2bCompanyDialog(
            initialCompany = null,
            savedDraft = b2bCompanyDraft,
            defaultStaffIdentifier = identifier,
            isBusy = isBusy,
            onDismiss = { showAddB2bCompanyDialog = false },
            onAutoSaveDraft = onSaveB2bDraft,
            onClearDraft = onClearB2bDraft,
            onSubmit = { input ->
                onCreateB2bCompany(input) {
                    showAddB2bCompanyDialog = false
                    selectedB2bTab = 1
                }
            }
        )
    }

    val activeB2bCompany = remember(b2bCompanies, activeB2bCompanyId) {
        b2bCompanies.firstOrNull { it.id == activeB2bCompanyId }
    }
    if (activeB2bCompany != null) {
        B2bCompanyDetailDialog(
            company = activeB2bCompany,
            isAdmin = isAdmin,
            isBusy = isBusy,
            onDismiss = { activeB2bCompanyId = null },
            onUpdateCompany = onUpdateB2bCompany,
            onUpdateStatus = onUpdateB2bStatus,
            onAddPic = onAddB2bPic,
            onDeletePic = onDeleteB2bPic,
            onAddActivity = onAddB2bActivity,
            onToggleFollowUp = onToggleB2bFollowUp,
            onArchive = onArchiveB2bCompany,
            onConvertToCustomer = onConvertB2bToCustomer
        )
    }

    val accentBg = if (isAdmin) Color(0xFF4C1D95) else Color(0xFF0F766E)
    val roleTitle = if (isAdmin) "Admin Control Center" else "Internal CRM Workspace"

    Scaffold(
        topBar = {
            TopAppBar(
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = accentBg,
                    titleContentColor = Color.White,
                    actionIconContentColor = Color.White
                ),
                title = {
                    Column {
                        Text(roleTitle, style = MaterialTheme.typography.titleMedium)
                        Text(
                            text = "$identifier • ${company?.name ?: "PT Mangun Magnum Indonesia"}",
                            style = MaterialTheme.typography.labelSmall,
                            color = Color.White.copy(alpha = 0.85f),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                },
                actions = {
                    IconButton(
                        onClick = { showLogoutConfirm = true },
                        modifier = Modifier.testTag("staff_logout_button")
                    ) {
                        Icon(Icons.AutoMirrored.Outlined.Logout, contentDescription = "Logout")
                    }
                }
            )
        },
        bottomBar = {
            NavigationBar(windowInsets = WindowInsets.navigationBars) {
                if (crmMode == CrmWorkspaceMode.B2C) {
                    NavigationBarItem(
                        selected = selectedB2cTab == 0,
                        onClick = { selectedB2cTab = 0 },
                        icon = { Icon(Icons.Filled.Group, contentDescription = null) },
                        label = { Text(if (isAdmin) "Pengguna" else "Pelanggan", maxLines = 1, overflow = TextOverflow.Ellipsis) },
                        modifier = Modifier.testTag("staff_tab_users")
                    )
                    NavigationBarItem(
                        selected = selectedB2cTab == 1,
                        onClick = { selectedB2cTab = 1 },
                        icon = { Icon(Icons.AutoMirrored.Filled.ReceiptLong, contentDescription = null) },
                        label = { Text("Pesanan", maxLines = 1, overflow = TextOverflow.Ellipsis) },
                        modifier = Modifier.testTag("staff_tab_transactions")
                    )
                    NavigationBarItem(
                        selected = selectedB2cTab == 2,
                        onClick = { selectedB2cTab = 2 },
                        icon = { Icon(Icons.Filled.Inventory2, contentDescription = null) },
                        label = { Text("Katalog", maxLines = 1, overflow = TextOverflow.Ellipsis) },
                        modifier = Modifier.testTag("staff_tab_catalog")
                    )
                    NavigationBarItem(
                        selected = selectedB2cTab == 3,
                        onClick = { selectedB2cTab = 3 },
                        icon = { Icon(Icons.Filled.SupportAgent, contentDescription = null) },
                        label = { Text("Tiket", maxLines = 1, overflow = TextOverflow.Ellipsis) },
                        modifier = Modifier.testTag("staff_tab_tickets")
                    )
                    if (isAdmin) {
                        NavigationBarItem(
                            selected = selectedB2cTab == 4,
                            onClick = { selectedB2cTab = 4 },
                            icon = { Icon(Icons.Filled.Business, contentDescription = null) },
                            label = { Text("Perusahaan", maxLines = 1, overflow = TextOverflow.Ellipsis) },
                            modifier = Modifier.testTag("admin_tab_company")
                        )
                    }
                } else {
                    NavigationBarItem(
                        selected = selectedB2bTab == 0,
                        onClick = { selectedB2bTab = 0 },
                        icon = { Icon(Icons.Filled.Dashboard, contentDescription = null) },
                        label = { Text("Dashboard", maxLines = 1, overflow = TextOverflow.Ellipsis) },
                        modifier = Modifier.testTag("b2b_tab_dashboard")
                    )
                    NavigationBarItem(
                        selected = selectedB2bTab == 1,
                        onClick = { selectedB2bTab = 1 },
                        icon = { Icon(Icons.Filled.Apartment, contentDescription = null) },
                        label = { Text("Prospects", maxLines = 1, overflow = TextOverflow.Ellipsis) },
                        modifier = Modifier.testTag("b2b_tab_prospects")
                    )
                    NavigationBarItem(
                        selected = selectedB2bTab == 2,
                        onClick = { selectedB2bTab = 2 },
                        icon = { Icon(Icons.Filled.DomainVerification, contentDescription = null) },
                        label = { Text("Customers", maxLines = 1, overflow = TextOverflow.Ellipsis) },
                        modifier = Modifier.testTag("b2b_tab_customers")
                    )
                    NavigationBarItem(
                        selected = selectedB2bTab == 3,
                        onClick = { selectedB2bTab = 3 },
                        icon = { Icon(Icons.Filled.EventNote, contentDescription = null) },
                        label = { Text("Follow-up", maxLines = 1, overflow = TextOverflow.Ellipsis) },
                        modifier = Modifier.testTag("b2b_tab_followups")
                    )
                    if (isAdmin) {
                        NavigationBarItem(
                            selected = selectedB2bTab == 4,
                            onClick = { selectedB2bTab = 4 },
                            icon = { Icon(Icons.Filled.Business, contentDescription = null) },
                            label = { Text("Perusahaan", maxLines = 1, overflow = TextOverflow.Ellipsis) },
                            modifier = Modifier.testTag("admin_tab_company")
                        )
                    }
                }
            }
        }
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
        ) {
            CrmModeSwitcherBar(
                crmMode = crmMode,
                accentBg = accentBg,
                onSelectMode = onSelectCrmMode,
                onToggleMode = onToggleCrmMode
            )

            if (feedback != null) {
                Box(modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp)) {
                    FeedbackBanner(feedback = feedback, onDismiss = onDismissFeedback)
                }
            }

            Column(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                if (crmMode == CrmWorkspaceMode.B2C) {
                    // B2C Mode Summary KPI Strip
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        KpiMiniCard("Pelanggan", b2cDashboard.totalCustomers.toString(), Modifier.weight(1f))
                        KpiMiniCard("Transaksi", transactions.size.toString(), Modifier.weight(1f))
                        KpiMiniCard("Tiket", tickets.size.toString(), Modifier.weight(1f))
                    }

                    when (selectedB2cTab) {
                        0 -> StaffUsersTab(
                            isAdmin = isAdmin,
                            directory = directory,
                            b2cCustomers = b2cCustomers,
                            b2cDashboard = b2cDashboard,
                            b2bDashboard = b2bDashboard,
                            isBusy = isBusy,
                            onToggleUserStatus = onToggleUserStatus,
                            onCreateInternalStaff = onCreateInternalStaff,
                            onUpdateB2cProfile = onUpdateB2cProfile,
                            onAddB2cActivity = onAddB2cActivity,
                            onToggleB2cFollowUp = onToggleB2cFollowUp
                        )
                        1 -> StaffTransactionsTab(
                            customers = customersOnly,
                            products = products,
                            transactions = transactions,
                            isBusy = isBusy,
                            onCreateTransaction = onCreateTransaction,
                            onUpdateTransaction = onUpdateTransaction,
                            onConfirmPayment = onConfirmPayment
                        )
                        2 -> StaffCatalogTab(
                            catalogProducts = catalogProducts,
                            isBusy = isBusy,
                            onUpdateCatalogProduct = onUpdateCatalogProduct
                        )
                        3 -> StaffTicketsTab(
                            tickets = tickets,
                            isBusy = isBusy,
                            onUpdateTicketStatus = onUpdateTicketStatus
                        )
                        4 -> if (isAdmin) {
                            AdminCompanySettingsTab(
                                company = company,
                                isBusy = isBusy,
                                onSave = onUpdateCompanySettings
                            )
                        }
                    }
                } else {
                    // B2B Mode Summary KPI Strip
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        KpiMiniCard("Prospek", b2bDashboard.totalActiveProspects.toString(), Modifier.weight(1f))
                        KpiMiniCard("Customer", b2bDashboard.totalActiveCustomers.toString(), Modifier.weight(1f))
                        KpiMiniCard("Follow-up", b2bDashboard.pendingFollowUpsCount.toString(), Modifier.weight(1f))
                    }

                    if (b2bCompanyDraft != null && b2bCompanyDraft.hasMeaningfulContent(identifier) && selectedB2bTab != 4) {
                        B2bSavedDraftBanner(
                            draft = b2bCompanyDraft,
                            onResumeDraft = { showAddB2bCompanyDialog = true },
                            onDiscardDraft = onClearB2bDraft
                        )
                    }

                    when (selectedB2bTab) {
                        0 -> B2bDashboardTab(
                            isAdmin = isAdmin,
                            b2bMetrics = b2bDashboard,
                            b2cMetrics = b2cDashboard,
                            companies = b2bCompanies,
                            onOpenAddCompany = { showAddB2bCompanyDialog = true },
                            onOpenCompany = { activeB2bCompanyId = it }
                        )
                        1 -> B2bCompaniesListTab(
                            isCustomersView = false,
                            isAdmin = isAdmin,
                            currentUserIdentifier = identifier,
                            companies = b2bCompanies,
                            isBusy = isBusy,
                            onOpenAddCompany = { showAddB2bCompanyDialog = true },
                            onSelectCompany = { activeB2bCompanyId = it }
                        )
                        2 -> B2bCompaniesListTab(
                            isCustomersView = true,
                            isAdmin = isAdmin,
                            currentUserIdentifier = identifier,
                            companies = b2bCompanies,
                            isBusy = isBusy,
                            onOpenAddCompany = { showAddB2bCompanyDialog = true },
                            onSelectCompany = { activeB2bCompanyId = it }
                        )
                        3 -> B2bFollowUpsTab(
                            companies = b2bCompanies,
                            onToggleFollowUpDone = onToggleB2bFollowUp,
                            onOpenCompany = { activeB2bCompanyId = it }
                        )
                        4 -> if (isAdmin) {
                            AdminCompanySettingsTab(
                                company = company,
                                isBusy = isBusy,
                                onSave = onUpdateCompanySettings
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun CrmModeSwitcherBar(
    crmMode: CrmWorkspaceMode,
    accentBg: Color,
    onSelectMode: (CrmWorkspaceMode) -> Unit,
    onToggleMode: () -> Unit
) {
    val isB2b = crmMode == CrmWorkspaceMode.B2B
    Surface(
        color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.65f),
        tonalElevation = 2.dp,
        modifier = Modifier
            .fillMaxWidth()
            .testTag("crm_mode_switcher_bar")
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 10.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    modifier = Modifier.weight(1f),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Surface(
                        shape = RoundedCornerShape(8.dp),
                        color = if (isB2b) Color(0xFF1D4ED8) else accentBg
                    ) {
                        Icon(
                            imageVector = if (isB2b) Icons.Filled.Business else Icons.Filled.Storefront,
                            contentDescription = null,
                            tint = Color.White,
                            modifier = Modifier.padding(6.dp).size(16.dp)
                        )
                    }
                    Column {
                        Text(
                            text = if (isB2b) "Mode: B2B – Business Management" else "Mode: B2C – Consumer Management",
                            style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = if (isB2b) {
                                "Prospek Perusahaan, Multi-PIC & Konversi Customer"
                            } else {
                                "Pelanggan Retail Otomatis, Loyalty & Transaksi"
                            },
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text(
                        text = if (isB2b) "B2B" else "B2C",
                        style = MaterialTheme.typography.labelMedium.copy(
                            fontFamily = MonoFontFamily,
                            fontWeight = FontWeight.Bold
                        ),
                        color = if (isB2b) Color(0xFF1D4ED8) else accentBg
                    )
                    Switch(
                        checked = isB2b,
                        onCheckedChange = { onToggleMode() },
                        colors = SwitchDefaults.colors(
                            checkedThumbColor = Color.White,
                            checkedTrackColor = Color(0xFF1D4ED8)
                        ),
                        modifier = Modifier.testTag("crm_mode_switch_toggle")
                    )
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                FilterChip(
                    selected = !isB2b,
                    onClick = { onSelectMode(CrmWorkspaceMode.B2C) },
                    leadingIcon = {
                        Icon(Icons.Filled.Storefront, contentDescription = null, modifier = Modifier.size(16.dp))
                    },
                    label = { Text("B2C – Consumer Management", maxLines = 1, overflow = TextOverflow.Ellipsis) },
                    modifier = Modifier.weight(1f).testTag("crm_mode_b2c_button")
                )
                FilterChip(
                    selected = isB2b,
                    onClick = { onSelectMode(CrmWorkspaceMode.B2B) },
                    leadingIcon = {
                        Icon(Icons.Filled.SwapHoriz, contentDescription = null, modifier = Modifier.size(16.dp))
                    },
                    label = { Text("B2B – Business Management", maxLines = 1, overflow = TextOverflow.Ellipsis) },
                    modifier = Modifier.weight(1f).testTag("crm_mode_b2b_button")
                )
            }
        }
    }
    HorizontalDivider(color = MaterialTheme.colorScheme.outline.copy(alpha = 0.4f))
}

@Composable
private fun KpiMiniCard(label: String, value: String, modifier: Modifier = Modifier) {
    PortalCard(modifier = modifier) {
        Column(modifier = Modifier.padding(12.dp)) {
            Text(label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Text(
                text = value,
                style = MaterialTheme.typography.headlineSmall.copy(fontFamily = MonoFontFamily),
                color = MaterialTheme.colorScheme.primary
            )
        }
    }
}

@Composable
private fun StaffUsersTab(
    isAdmin: Boolean,
    directory: List<StaffUserCustomerRecord>,
    b2cCustomers: List<B2cCustomerProfileRecord>,
    b2cDashboard: B2cDashboardMetrics,
    b2bDashboard: B2bDashboardMetrics,
    isBusy: Boolean,
    onToggleUserStatus: (Long) -> Unit,
    onCreateInternalStaff: (String, String) -> Unit,
    onUpdateB2cProfile: (Long, String, String, String, String, String) -> Unit,
    onAddB2cActivity: (Long, String, String, String, String, Int?) -> Unit,
    onToggleB2cFollowUp: (Long, Boolean) -> Unit
) {
    var newStaffUsername by rememberSaveable { mutableStateOf("") }
    var newStaffPassword by rememberSaveable { mutableStateOf("") }

    if (isAdmin) {
        PortalCard(modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Filled.AdminPanelSettings, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Tambah Akun Tim Internal (#...)", style = MaterialTheme.typography.titleMedium)
                }
                OutlinedTextField(
                    value = newStaffUsername,
                    onValueChange = { newStaffUsername = it },
                    label = { Text("Username (#staff1)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth().testTag("admin_new_staff_username")
                )
                OutlinedTextField(
                    value = newStaffPassword,
                    onValueChange = { newStaffPassword = it },
                    label = { Text("Password") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth().testTag("admin_new_staff_password")
                )
                Button(
                    onClick = {
                        onCreateInternalStaff(newStaffUsername, newStaffPassword)
                        newStaffUsername = ""
                        newStaffPassword = ""
                    },
                    enabled = !isBusy,
                    modifier = Modifier.fillMaxWidth().testTag("admin_create_staff_button")
                ) {
                    Text("Buat Akun Tim Internal")
                }
            }
        }
    }

    StaffB2cDashboardSection(
        isAdmin = isAdmin,
        metrics = b2cDashboard,
        b2bMetrics = b2bDashboard
    )

    StaffB2cCustomersDirectorySection(
        profiles = b2cCustomers,
        isBusy = isBusy,
        onUpdateB2cProfile = onUpdateB2cProfile,
        onAddB2cActivity = onAddB2cActivity,
        onToggleB2cFollowUp = onToggleB2cFollowUp
    )

    if (isAdmin) {
        HorizontalDivider()
        Text("Manajemen Akun Sistem (${directory.size})", style = MaterialTheme.typography.titleLarge)
        directory.forEach { record ->
            PortalCard(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(record.fullName, style = MaterialTheme.typography.titleMedium)
                            Text(
                                text = "${record.identifier} • Role: ${record.role}",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                        AccountStatusBadge(status = record.status)
                    }
                    if (record.phone != "-") {
                        Text("Telp: ${record.phone}", style = MaterialTheme.typography.bodySmall)
                    }
                    if (record.role != UserRole.ADMIN) {
                        OutlinedButton(
                            onClick = { onToggleUserStatus(record.userId) },
                            enabled = !isBusy,
                            modifier = Modifier.testTag("admin_toggle_user_${record.userId}")
                        ) {
                            Text(if (record.status == AccountStatus.ACTIVE) "Nonaktifkan Akun" else "Aktifkan Akun")
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun StaffTransactionsTab(
    customers: List<StaffUserCustomerRecord>,
    products: List<ProductCatalogItem>,
    transactions: List<StaffTransactionRecord>,
    isBusy: Boolean,
    onCreateTransaction: (Long, Long, Int, TransactionStatus, String, String) -> Unit,
    onUpdateTransaction: (Long, TransactionStatus, String, String, String) -> Unit,
    onConfirmPayment: (Long, String, String) -> Unit
) {
    var showCreateDialog by remember { mutableStateOf(false) }
    var editingTx by remember { mutableStateOf<StaffTransactionRecord?>(null) }
    var confirmingPaymentTx by remember { mutableStateOf<StaffTransactionRecord?>(null) }

    if (showCreateDialog && customers.isNotEmpty() && products.isNotEmpty()) {
        CreateTransactionDialog(
            customers = customers,
            products = products,
            onDismiss = { showCreateDialog = false },
            onSubmit = { custId, prodId, qty, status, custNote, intNote ->
                showCreateDialog = false
                onCreateTransaction(custId, prodId, qty, status, custNote, intNote)
            }
        )
    }

    editingTx?.let { tx ->
        EditTransactionDialog(
            tx = tx,
            onDismiss = { editingTx = null },
            onSave = { status, custNote, intNote, trackingInfo ->
                editingTx = null
                onUpdateTransaction(tx.id, status, custNote, intNote, trackingInfo)
            }
        )
    }

    confirmingPaymentTx?.let { tx ->
        ConfirmPaymentDialog(
            tx = tx,
            onDismiss = { confirmingPaymentTx = null },
            onConfirm = { method, ref ->
                confirmingPaymentTx = null
                onConfirmPayment(tx.id, method, ref)
            }
        )
    }

    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text("Manajemen Pesanan & Transaksi (${transactions.size})", style = MaterialTheme.typography.titleLarge)
        Button(
            onClick = { showCreateDialog = true },
            enabled = customers.isNotEmpty() && products.isNotEmpty() && !isBusy,
            modifier = Modifier.testTag("staff_new_transaction_button")
        ) {
            Icon(Icons.Filled.Add, contentDescription = null, modifier = Modifier.size(16.dp))
            Spacer(modifier = Modifier.width(4.dp))
            Text("Buat")
        }
    }

    if (transactions.isEmpty()) {
        PortalCard(modifier = Modifier.fillMaxWidth()) {
            Text(
                text = if (customers.isEmpty()) "Belum ada pelanggan untuk dibuatkan transaksi." else "Belum ada pesanan / transaksi.",
                style = MaterialTheme.typography.bodyMedium,
                modifier = Modifier.padding(16.dp)
            )
        }
    } else {
        transactions.forEach { tx ->
            PortalCard(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = tx.transactionNumber,
                            style = MaterialTheme.typography.titleMedium.copy(fontFamily = MonoFontFamily),
                            color = MaterialTheme.colorScheme.primary
                        )
                        TransactionStatusBadge(status = tx.status)
                    }
                    Text("Pelanggan: ${tx.customerName}", style = MaterialTheme.typography.bodyMedium)
                    if (tx.customerEmail.isNotBlank() || tx.customerPhone.isNotBlank()) {
                        Text(
                            text = "Kontak: ${tx.customerEmail} • ${tx.customerPhone}",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    Text(
                        text = "Total: ${PortalFormatters.formatCurrencyIdr(tx.totalAmount)} • ${PortalFormatters.formatDate(tx.transactionDate)}",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "Pembayaran: ${tx.paymentMethod.ifBlank { "-" }}",
                            style = MaterialTheme.typography.bodySmall
                        )
                        PaymentStatusBadge(status = tx.paymentStatus)
                    }
                    if (!tx.paymentReference.isNullOrBlank()) {
                        Text(
                            text = "Ref Pembayaran: ${tx.paymentReference}",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.primary
                        )
                    }
                    if (tx.shippingAddressSummary.isNotBlank()) {
                        Text(
                            text = "Kirim ke: ${tx.shippingAddressSummary}",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    if (!tx.shippingTrackingInfo.isNullOrBlank()) {
                        Text(
                            text = "Resi: ${tx.shippingTrackingInfo}",
                            style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold),
                            color = MaterialTheme.colorScheme.primary
                        )
                    }
                    if (!tx.internalNotes.isNullOrBlank()) {
                        Surface(
                            shape = RoundedCornerShape(8.dp),
                            color = MaterialTheme.colorScheme.errorContainer.copy(alpha = 0.45f),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                text = "Catatan Internal (Rahasia): ${tx.internalNotes}",
                                style = MaterialTheme.typography.bodySmall,
                                modifier = Modifier.padding(8.dp)
                            )
                        }
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(
                            onClick = { editingTx = tx },
                            modifier = Modifier.testTag("staff_edit_tx_${tx.id}")
                        ) {
                            Text("Ubah Status & Resi")
                        }
                        if (tx.paymentStatus != PaymentStatus.PAID && tx.status != TransactionStatus.CANCELLED) {
                            Button(
                                onClick = { confirmingPaymentTx = tx },
                                enabled = !isBusy,
                                modifier = Modifier.testTag("staff_verify_payment_${tx.id}")
                            ) {
                                Icon(Icons.Outlined.VerifiedUser, contentDescription = null, modifier = Modifier.size(16.dp))
                                Spacer(modifier = Modifier.width(4.dp))
                                Text("Verifikasi Bayar")
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun CreateTransactionDialog(
    customers: List<StaffUserCustomerRecord>,
    products: List<ProductCatalogItem>,
    onDismiss: () -> Unit,
    onSubmit: (Long, Long, Int, TransactionStatus, String, String) -> Unit
) {
    var selectedCustomer by remember { mutableStateOf(customers.first()) }
    var selectedProduct by remember { mutableStateOf(products.first()) }
    var qtyText by remember { mutableStateOf("1") }
    var status by remember { mutableStateOf(TransactionStatus.PENDING) }
    var customerNotes by remember { mutableStateOf("") }
    var internalNotes by remember { mutableStateOf("") }
    var custMenu by remember { mutableStateOf(false) }
    var prodMenu by remember { mutableStateOf(false) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Buat Transaksi Pelanggan") },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Box {
                    OutlinedButton(onClick = { custMenu = true }, modifier = Modifier.fillMaxWidth()) {
                        Text("Pelanggan: ${selectedCustomer.fullName}")
                    }
                    DropdownMenu(expanded = custMenu, onDismissRequest = { custMenu = false }) {
                        customers.forEach { c ->
                            DropdownMenuItem(
                                text = { Text("${c.fullName} (${c.identifier})") },
                                onClick = { selectedCustomer = c; custMenu = false }
                            )
                        }
                    }
                }
                Box {
                    OutlinedButton(onClick = { prodMenu = true }, modifier = Modifier.fillMaxWidth()) {
                        Text("Produk: ${selectedProduct.name}")
                    }
                    DropdownMenu(expanded = prodMenu, onDismissRequest = { prodMenu = false }) {
                        products.forEach { p ->
                            DropdownMenuItem(
                                text = { Text("${p.name} - ${PortalFormatters.formatCurrencyIdr(p.unitPrice)}") },
                                onClick = { selectedProduct = p; prodMenu = false }
                            )
                        }
                    }
                }
                OutlinedTextField(
                    value = qtyText,
                    onValueChange = { qtyText = it.filter { ch -> ch.isDigit() } },
                    label = { Text("Jumlah") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    TransactionStatus.entries.take(2).forEach { st ->
                        FilterChip(
                            selected = status == st,
                            onClick = { status = st },
                            label = { Text(st.label) }
                        )
                    }
                }
                OutlinedTextField(
                    value = customerNotes,
                    onValueChange = { customerNotes = it },
                    label = { Text("Catatan untuk Pelanggan") },
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = internalNotes,
                    onValueChange = { internalNotes = it },
                    label = { Text("Catatan Internal (Tidak dilihat Customer)") },
                    modifier = Modifier.fillMaxWidth()
                )
            }
        },
        confirmButton = {
            Button(onClick = {
                val cid = selectedCustomer.customerId ?: return@Button
                onSubmit(cid, selectedProduct.id, qtyText.toIntOrNull() ?: 1, status, customerNotes, internalNotes)
            }) {
                Text("Simpan Transaksi")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Batal") }
        }
    )
}

@Composable
private fun EditTransactionDialog(
    tx: StaffTransactionRecord,
    onDismiss: () -> Unit,
    onSave: (TransactionStatus, String, String, String) -> Unit
) {
    var status by remember { mutableStateOf(tx.status) }
    var custNotes by remember { mutableStateOf(tx.customerNotes ?: "") }
    var intNotes by remember { mutableStateOf(tx.internalNotes ?: "") }
    var trackingInfo by remember { mutableStateOf(tx.shippingTrackingInfo ?: "") }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Edit ${tx.transactionNumber}") },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text("Status Pemrosesan Pesanan:", style = MaterialTheme.typography.labelLarge)
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    TransactionStatus.entries.chunked(2).forEach { pair ->
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            pair.forEach { st ->
                                FilterChip(
                                    selected = status == st,
                                    onClick = { status = st },
                                    label = { Text(st.label) }
                                )
                            }
                        }
                    }
                }
                OutlinedTextField(
                    value = trackingInfo,
                    onValueChange = { trackingInfo = it },
                    label = { Text("Info Kurir / Nomor Resi Cold-Chain") },
                    modifier = Modifier.fillMaxWidth().testTag("staff_edit_tracking_input")
                )
                OutlinedTextField(
                    value = custNotes,
                    onValueChange = { custNotes = it },
                    label = { Text("Catatan untuk Pelanggan") },
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = intNotes,
                    onValueChange = { intNotes = it },
                    label = { Text("Catatan Internal Perusahaan") },
                    modifier = Modifier.fillMaxWidth()
                )
            }
        },
        confirmButton = {
            Button(onClick = { onSave(status, custNotes, intNotes, trackingInfo) }) { Text("Simpan") }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Batal") }
        }
    )
}

@Composable
private fun ConfirmPaymentDialog(
    tx: StaffTransactionRecord,
    onDismiss: () -> Unit,
    onConfirm: (String, String) -> Unit
) {
    var method by remember { mutableStateOf(tx.paymentMethod.ifBlank { "Transfer Bank / Mutasi Rekening Resmi" }) }
    var reference by remember { mutableStateOf(tx.paymentReference ?: "") }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Verifikasi Pembayaran Resmi") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = "Pesanan ${tx.transactionNumber} • Total ${PortalFormatters.formatCurrencyIdr(tx.totalAmount)}",
                    style = MaterialTheme.typography.bodyMedium
                )
                OutlinedTextField(
                    value = method,
                    onValueChange = { method = it },
                    label = { Text("Metode Pembayaran") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth().testTag("confirm_payment_method_input")
                )
                OutlinedTextField(
                    value = reference,
                    onValueChange = { reference = it },
                    label = { Text("Nomor Referensi Mutasi / Gateway") },
                    placeholder = { Text("TRX-BANK-20261127-01") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth().testTag("confirm_payment_reference_input")
                )
            }
        },
        confirmButton = {
            Button(
                onClick = { onConfirm(method, reference) },
                modifier = Modifier.testTag("confirm_payment_submit_button")
            ) {
                Text("Konfirmasi Lunas")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Batal") }
        }
    )
}

@Composable
private fun StaffCatalogTab(
    catalogProducts: List<StoreProduct>,
    isBusy: Boolean,
    onUpdateCatalogProduct: (Long, Int, Double, Boolean, Int, String, Boolean) -> Unit
) {
    var editingProduct by remember { mutableStateOf<StoreProduct?>(null) }

    editingProduct?.let { prod ->
        EditCatalogProductDialog(
            product = prod,
            onDismiss = { editingProduct = null },
            onSave = { stock, price, promoActive, discountPct, promoLabel, isActive ->
                editingProduct = null
                onUpdateCatalogProduct(prod.id, stock, price, promoActive, discountPct, promoLabel, isActive)
            }
        )
    }

    Text("Katalog, Stok & Promo Magnum (${catalogProducts.size})", style = MaterialTheme.typography.titleLarge)

    catalogProducts.forEach { prod ->
        PortalCard(modifier = Modifier.fillMaxWidth()) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(14.dp),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                MagnumProductImage(
                    imageKey = prod.imageKey,
                    contentDescription = prod.name,
                    modifier = Modifier.size(64.dp)
                )
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                    Text(prod.name, style = MaterialTheme.typography.titleMedium)
                    Text(
                        text = "${prod.sku} • ${prod.category}",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Text(
                        text = "Harga: ${PortalFormatters.formatCurrencyIdr(prod.unitPrice)} • Stok: ${prod.stock} • Terjual: ${prod.totalSoldCount}",
                        style = MaterialTheme.typography.bodySmall
                    )
                    if (prod.hasValidPromo) {
                        Text(
                            text = "Promo Aktif: ${prod.promoLabel} (-${prod.promoDiscountPercent}%)",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.primary
                        )
                    }
                    OutlinedButton(
                        onClick = { editingProduct = prod },
                        enabled = !isBusy,
                        modifier = Modifier.testTag("staff_edit_product_${prod.id}")
                    ) {
                        Text("Atur Stok, Harga & Promo")
                    }
                }
            }
        }
    }
}

@Composable
private fun EditCatalogProductDialog(
    product: StoreProduct,
    onDismiss: () -> Unit,
    onSave: (Int, Double, Boolean, Int, String, Boolean) -> Unit
) {
    var stockText by remember { mutableStateOf(product.stock.toString()) }
    var priceText by remember { mutableStateOf(product.unitPrice.toLong().toString()) }
    var promoActive by remember { mutableStateOf(product.promoActive) }
    var discountText by remember { mutableStateOf(product.promoDiscountPercent.toString()) }
    var promoLabel by remember { mutableStateOf(product.promoLabel) }
    var isActive by remember { mutableStateOf(product.isActive) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Kelola ${product.name}") },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                OutlinedTextField(
                    value = stockText,
                    onValueChange = { stockText = it.filter { ch -> ch.isDigit() } },
                    label = { Text("Stok Gudang") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth().testTag("staff_product_stock_input")
                )
                OutlinedTextField(
                    value = priceText,
                    onValueChange = { priceText = it.filter { ch -> ch.isDigit() } },
                    label = { Text("Harga Satuan (IDR)") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth().testTag("staff_product_price_input")
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Tampilkan di Katalog", style = MaterialTheme.typography.bodyMedium)
                    Switch(checked = isActive, onCheckedChange = { isActive = it })
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Aktifkan Promo Resmi", style = MaterialTheme.typography.bodyMedium)
                    Switch(
                        checked = promoActive,
                        onCheckedChange = { promoActive = it },
                        modifier = Modifier.testTag("staff_product_promo_switch")
                    )
                }
                if (promoActive) {
                    OutlinedTextField(
                        value = discountText,
                        onValueChange = { discountText = it.filter { ch -> ch.isDigit() } },
                        label = { Text("Diskon (%) 1-90") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth().testTag("staff_product_discount_input")
                    )
                    OutlinedTextField(
                        value = promoLabel,
                        onValueChange = { promoLabel = it },
                        label = { Text("Label Promo") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth().testTag("staff_product_promo_label_input")
                    )
                }
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    onSave(
                        stockText.toIntOrNull() ?: product.stock,
                        priceText.toDoubleOrNull() ?: product.unitPrice,
                        promoActive,
                        discountText.toIntOrNull() ?: 0,
                        promoLabel,
                        isActive
                    )
                },
                modifier = Modifier.testTag("staff_product_save_button")
            ) {
                Text("Simpan Produk")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Batal") }
        }
    )
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun StaffTicketsTab(
    tickets: List<StaffSupportTicketRecord>,
    isBusy: Boolean,
    onUpdateTicketStatus: (Long, String, String) -> Unit
) {
    Text("Antrean Tiket & Keluhan B2C (${tickets.size})", style = MaterialTheme.typography.titleLarge)
    if (tickets.isEmpty()) {
        PortalCard(modifier = Modifier.fillMaxWidth()) {
            Text(
                text = "Belum ada pesan bantuan dari pelanggan.",
                style = MaterialTheme.typography.bodyMedium,
                modifier = Modifier.padding(16.dp)
            )
        }
    } else {
        tickets.forEach { ticket ->
            var selectedStatus by remember(ticket.id, ticket.status) { mutableStateOf(ticket.status) }
            var resolutionNote by remember(ticket.id, ticket.resolutionNote) { mutableStateOf(ticket.resolutionNote) }

            PortalCard(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(ticket.subject, style = MaterialTheme.typography.titleMedium, modifier = Modifier.weight(1f))
                        Surface(
                            shape = RoundedCornerShape(999.dp),
                            color = MaterialTheme.colorScheme.primaryContainer
                        ) {
                            Text(
                                text = ticket.status,
                                style = MaterialTheme.typography.labelSmall,
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                            )
                        }
                    }
                    Text(
                        text = "${ticket.senderName} (${ticket.senderEmail}) • ${ticket.category}",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Text(ticket.message, style = MaterialTheme.typography.bodyMedium)
                    if (ticket.handledBy.isNotBlank()) {
                        Text(
                            text = "Ditangani oleh: ${ticket.handledBy}",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.primary
                        )
                    }
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        B2cSupportStatuses.ALL.forEach { st ->
                            FilterChip(
                                selected = selectedStatus == st,
                                onClick = { selectedStatus = st },
                                label = { Text(st) }
                            )
                        }
                    }
                    OutlinedTextField(
                        value = resolutionNote,
                        onValueChange = { resolutionNote = it },
                        label = { Text("Catatan Tindak Lanjut / Resolusi") },
                        minLines = 2,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = { onUpdateTicketStatus(ticket.id, selectedStatus, resolutionNote) },
                            enabled = !isBusy,
                            modifier = Modifier.testTag("staff_save_ticket_${ticket.id}")
                        ) {
                            Text("Simpan Status & Resolusi")
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun AdminCompanySettingsTab(
    company: CompanyInfo?,
    isBusy: Boolean,
    onSave: (String, String, String, String, String, String) -> Unit
) {
    var name by rememberSaveable { mutableStateOf(company?.name ?: "") }
    var email by rememberSaveable { mutableStateOf(company?.email ?: "") }
    var phone by rememberSaveable { mutableStateOf(company?.phone ?: "") }
    var address by rememberSaveable { mutableStateOf(company?.address ?: "") }
    var hours by rememberSaveable { mutableStateOf(company?.operatingHours ?: "") }
    var announcement by rememberSaveable { mutableStateOf(company?.latestAnnouncement ?: "") }

    LaunchedEffect(company) {
        company?.let {
            name = it.name
            email = it.email
            phone = it.phone
            address = it.address
            hours = it.operatingHours
            announcement = it.latestAnnouncement
        }
    }

    PortalCard(modifier = Modifier.fillMaxWidth()) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text("Pengaturan Perusahaan & Pengumuman (Khusus Admin)", style = MaterialTheme.typography.titleMedium)
            OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("Nama Perusahaan") }, modifier = Modifier.fillMaxWidth())
            OutlinedTextField(value = email, onValueChange = { email = it }, label = { Text("Email Perusahaan") }, modifier = Modifier.fillMaxWidth())
            OutlinedTextField(value = phone, onValueChange = { phone = it }, label = { Text("Telepon") }, modifier = Modifier.fillMaxWidth())
            OutlinedTextField(value = address, onValueChange = { address = it }, label = { Text("Alamat") }, modifier = Modifier.fillMaxWidth())
            OutlinedTextField(value = hours, onValueChange = { hours = it }, label = { Text("Jam Operasional") }, modifier = Modifier.fillMaxWidth())
            OutlinedTextField(
                value = announcement,
                onValueChange = { announcement = it },
                label = { Text("Pengumuman Terbaru untuk Pelanggan") },
                minLines = 3,
                modifier = Modifier.fillMaxWidth()
            )
            Button(
                onClick = { onSave(name, email, phone, address, hours, announcement) },
                enabled = !isBusy,
                modifier = Modifier.fillMaxWidth().testTag("admin_save_company_button")
            ) {
                Text("Simpan & Publikasikan ke Portal")
            }
        }
    }
}
