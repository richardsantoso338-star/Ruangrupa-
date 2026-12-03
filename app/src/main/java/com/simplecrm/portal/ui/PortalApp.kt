package com.simplecrm.portal.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.ReceiptLong
import androidx.compose.material.icons.automirrored.outlined.Logout
import androidx.compose.material.icons.automirrored.outlined.ReceiptLong
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Storefront
import androidx.compose.material.icons.filled.SupportAgent
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Notifications
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material.icons.outlined.SupportAgent
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationRail
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.VerticalDivider
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavDestination.Companion.hasRoute
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.toRoute
import com.simplecrm.portal.data.repository.CustomerPortalRepository
import com.simplecrm.portal.domain.AuthenticatedCustomer
import com.simplecrm.portal.domain.CompanyInfo
import com.simplecrm.portal.ui.components.CompanyLogoAvatar
import com.simplecrm.portal.ui.components.FeedbackBanner
import com.simplecrm.portal.ui.components.PortalConfirmDialog
import com.simplecrm.portal.ui.screens.ForgotPasswordScreen
import com.simplecrm.portal.ui.screens.HelpContactScreen
import com.simplecrm.portal.ui.screens.HomeScreen
import com.simplecrm.portal.ui.screens.LoginScreen
import com.simplecrm.portal.ui.screens.MagnumStoreShell
import com.simplecrm.portal.ui.screens.NotificationsBottomSheet
import com.simplecrm.portal.ui.screens.ProfileScreen
import com.simplecrm.portal.ui.screens.RegisterScreen
import com.simplecrm.portal.ui.screens.StaffAndAdminShellScreen
import com.simplecrm.portal.ui.screens.TransactionsScreen
import com.simplecrm.portal.ui.theme.SimpleCrmPortalTheme
import kotlinx.serialization.Serializable

@Serializable
object AuthLoginRoute

@Serializable
object AuthRegisterRoute

@Serializable
object AuthForgotPasswordRoute

@Serializable
object PortalHomeRoute

@Serializable
data class PortalProfileRoute(val focusSecurity: Boolean = false)

@Serializable
data class PortalTransactionsRoute(val openTransactionId: Long? = null)

@Serializable
object PortalHelpRoute

private enum class PortalNavItem(
    val label: String,
    val selectedIcon: ImageVector,
    val unselectedIcon: ImageVector,
    val tag: String
) {
    HOME("Home", Icons.Filled.Home, Icons.Outlined.Home, "nav_home"),
    PROFILE("My Profile", Icons.Filled.Person, Icons.Outlined.Person, "nav_profile"),
    TRANSACTIONS("My Transactions", Icons.AutoMirrored.Filled.ReceiptLong, Icons.AutoMirrored.Outlined.ReceiptLong, "nav_transactions"),
    HELP("Help & Contact", Icons.Filled.SupportAgent, Icons.Outlined.SupportAgent, "nav_help")
}

@Composable
fun SimpleCrmPortalApp(
    viewModel: PortalViewModel
) {
    SimpleCrmPortalTheme {
        val authState by viewModel.authState.collectAsStateWithLifecycle()
        val publicCompany by viewModel.publicCompanyInfo.collectAsStateWithLifecycle()
        var showAccountCrmArea by rememberSaveable { mutableStateOf(false) }

        when (val state = authState) {
            is SessionAuthState.Checking -> {
                Box(
                    modifier = Modifier.fillMaxSize(),
                    contentAlignment = Alignment.Center
                ) {
                    CircularProgressIndicator()
                }
            }
            is SessionAuthState.Unauthenticated -> {
                if (showAccountCrmArea) {
                    UnauthenticatedNavHost(
                        viewModel = viewModel,
                        company = publicCompany,
                        onBackToStore = {
                            viewModel.clearAuthFeedback()
                            showAccountCrmArea = false
                        }
                    )
                } else {
                    MagnumStoreShell(
                        viewModel = viewModel,
                        company = publicCompany,
                        loggedInCustomer = null,
                        onOpenAccountOrCrm = {
                            viewModel.clearAuthFeedback()
                            showAccountCrmArea = true
                        }
                    )
                }
            }
            is SessionAuthState.Authenticated -> {
                if (showAccountCrmArea) {
                    AuthenticatedPortalShell(
                        viewModel = viewModel,
                        customer = state.customer,
                        onBackToStore = {
                            viewModel.clearPortalFeedback()
                            showAccountCrmArea = false
                        }
                    )
                } else {
                    MagnumStoreShell(
                        viewModel = viewModel,
                        company = publicCompany,
                        loggedInCustomer = state.customer,
                        onOpenAccountOrCrm = {
                            viewModel.clearPortalFeedback()
                            showAccountCrmArea = true
                        }
                    )
                }
            }
            is SessionAuthState.AuthenticatedInternal -> {
                StaffAdminRouteShell(
                    viewModel = viewModel,
                    isAdmin = false,
                    identifier = state.staff.identifier,
                    onLogoutToStore = {
                        showAccountCrmArea = false
                        viewModel.logout()
                    }
                )
            }
            is SessionAuthState.AuthenticatedAdmin -> {
                StaffAdminRouteShell(
                    viewModel = viewModel,
                    isAdmin = true,
                    identifier = state.admin.identifier,
                    onLogoutToStore = {
                        showAccountCrmArea = false
                        viewModel.logout()
                    }
                )
            }
        }
    }
}

@Composable
private fun StaffAdminRouteShell(
    viewModel: PortalViewModel,
    isAdmin: Boolean,
    identifier: String,
    onLogoutToStore: () -> Unit
) {
    val crmMode by viewModel.crmMode.collectAsStateWithLifecycle()
    val company by viewModel.companyInfo.collectAsStateWithLifecycle()
    val directory by viewModel.staffUserDirectory.collectAsStateWithLifecycle()
    val transactions by viewModel.staffTransactions.collectAsStateWithLifecycle()
    val tickets by viewModel.staffSupportTickets.collectAsStateWithLifecycle()
    val products by viewModel.companyProducts.collectAsStateWithLifecycle()
    val catalogProducts by viewModel.staffCatalogProducts.collectAsStateWithLifecycle()
    val b2cCustomers by viewModel.staffB2cCustomers.collectAsStateWithLifecycle()
    val b2cDashboard by viewModel.staffB2cDashboard.collectAsStateWithLifecycle()
    val b2bCompanies by viewModel.staffB2bCompanies.collectAsStateWithLifecycle()
    val b2bDashboard by viewModel.staffB2bDashboard.collectAsStateWithLifecycle()
    val b2bCompanyDraft by viewModel.b2bCompanyDraft.collectAsStateWithLifecycle()
    val portalFeedback by viewModel.portalFeedback.collectAsStateWithLifecycle()
    val isBusy by viewModel.isBusy.collectAsStateWithLifecycle()

    StaffAndAdminShellScreen(
        isAdmin = isAdmin,
        identifier = identifier,
        crmMode = crmMode,
        company = company,
        directory = directory,
        transactions = transactions,
        tickets = tickets,
        products = products,
        catalogProducts = catalogProducts,
        b2cCustomers = b2cCustomers,
        b2cDashboard = b2cDashboard,
        b2bCompanies = b2bCompanies,
        b2bDashboard = b2bDashboard,
        b2bCompanyDraft = b2bCompanyDraft,
        feedback = portalFeedback,
        isBusy = isBusy,
        onDismissFeedback = viewModel::clearPortalFeedback,
        onSelectCrmMode = viewModel::setCrmMode,
        onToggleCrmMode = viewModel::toggleCrmMode,
        onCreateTransaction = viewModel::staffCreateTransaction,
        onUpdateTransaction = viewModel::staffUpdateTransaction,
        onConfirmPayment = viewModel::staffConfirmVerifiedPayment,
        onUpdateCatalogProduct = viewModel::staffUpdateCatalogProduct,
        onUpdateTicketStatus = viewModel::staffUpdateSupportTicketStatus,
        onUpdateB2cProfile = viewModel::staffUpdateB2cCustomerProfile,
        onAddB2cActivity = viewModel::staffAddB2cCustomerActivity,
        onToggleB2cFollowUp = viewModel::staffToggleB2cFollowUpDone,
        onSaveB2bDraft = { draft -> viewModel.saveB2bCompanyDraft(draft, identifier) },
        onClearB2bDraft = viewModel::clearB2bCompanyDraft,
        onCreateB2bCompany = { input, onCreated ->
            viewModel.staffCreateB2bCompany(input) { onCreated() }
        },
        onUpdateB2bCompany = { id, input ->
            viewModel.staffUpdateB2bCompany(id, input)
        },
        onUpdateB2bStatus = viewModel::staffUpdateB2bProspectStatus,
        onAddB2bPic = { id, pic ->
            viewModel.staffAddB2bPic(id, pic)
        },
        onDeleteB2bPic = viewModel::staffDeleteB2bPic,
        onAddB2bActivity = viewModel::staffAddB2bActivity,
        onToggleB2bFollowUp = viewModel::staffToggleB2bFollowUpDone,
        onArchiveB2bCompany = viewModel::staffArchiveB2bCompany,
        onConvertB2bToCustomer = { id ->
            viewModel.staffConvertB2bProspectToCustomer(id)
        },
        onToggleUserStatus = viewModel::adminToggleUserStatus,
        onUpdateCompanySettings = viewModel::adminUpdateCompanySettings,
        onCreateInternalStaff = viewModel::adminCreateInternalStaff,
        onLogout = onLogoutToStore
    )
}

@Composable
private fun UnauthenticatedNavHost(
    viewModel: PortalViewModel,
    company: CompanyInfo?,
    onBackToStore: () -> Unit
) {
    val navController = rememberNavController()
    val isBusy by viewModel.isBusy.collectAsStateWithLifecycle()
    val authFeedback by viewModel.authFeedback.collectAsStateWithLifecycle()
    val simulatedInbox by viewModel.simulatedResetInbox.collectAsStateWithLifecycle()

    NavHost(
        navController = navController,
        startDestination = AuthLoginRoute
    ) {
        composable<AuthLoginRoute> {
            BackHandler { onBackToStore() }
            Column(modifier = Modifier.fillMaxSize()) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 12.dp, vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    TextButton(
                        onClick = onBackToStore,
                        modifier = Modifier.testTag("back_to_store_button")
                    ) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Kembali ke Toko")
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Kembali ke Magnum Store")
                    }
                }
                Box(modifier = Modifier.weight(1f)) {
                    LoginScreen(
                        company = company,
                        isBusy = isBusy,
                        feedback = authFeedback,
                        onDismissFeedback = viewModel::clearAuthFeedback,
                        onLoginClick = viewModel::login,
                        onNavigateToRegister = {
                            viewModel.clearAuthFeedback()
                            navController.navigate(AuthRegisterRoute) {
                                launchSingleTop = true
                            }
                        },
                        onNavigateToForgotPassword = {
                            viewModel.clearAuthFeedback()
                            navController.navigate(AuthForgotPasswordRoute) {
                                launchSingleTop = true
                            }
                        }
                    )
                }
            }
        }

        composable<AuthRegisterRoute> {
            RegisterScreen(
                company = company,
                isBusy = isBusy,
                feedback = authFeedback,
                onDismissFeedback = viewModel::clearAuthFeedback,
                onRegisterClick = { name, email, phone, password, confirm ->
                    viewModel.register(name, email, phone, password, confirm) {
                        navController.popBackStack(AuthLoginRoute, inclusive = false)
                    }
                },
                onNavigateBackToLogin = {
                    viewModel.clearAuthFeedback()
                    navController.popBackStack(AuthLoginRoute, inclusive = false)
                }
            )
        }

        composable<AuthForgotPasswordRoute> {
            ForgotPasswordScreen(
                company = company,
                isBusy = isBusy,
                feedback = authFeedback,
                simulatedResetInbox = simulatedInbox,
                onDismissFeedback = viewModel::clearAuthFeedback,
                onRequestResetClick = { email -> viewModel.requestPasswordReset(email) },
                onConfirmResetClick = { token, newPass, confirmPass ->
                    viewModel.confirmPasswordReset(token, newPass, confirmPass) {
                        navController.popBackStack(AuthLoginRoute, inclusive = false)
                    }
                },
                onNavigateBackToLogin = {
                    viewModel.clearAuthFeedback()
                    navController.popBackStack(AuthLoginRoute, inclusive = false)
                }
            )
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun AuthenticatedPortalShell(
    viewModel: PortalViewModel,
    customer: AuthenticatedCustomer,
    onBackToStore: () -> Unit
) {
    BackHandler { onBackToStore() }
    val navController = rememberNavController()
    val navBackStackEntry by navController.currentBackStackEntryAsState()
    val currentDestination = navBackStackEntry?.destination

    val company by viewModel.companyInfo.collectAsStateWithLifecycle()
    val homeDashboard by viewModel.homeDashboard.collectAsStateWithLifecycle()
    val transactionsUiState by viewModel.transactionsUiState.collectAsStateWithLifecycle()
    val notifications by viewModel.notifications.collectAsStateWithLifecycle()
    val unreadCount by viewModel.unreadNotificationsCount.collectAsStateWithLifecycle()
    val supportMessages by viewModel.supportMessages.collectAsStateWithLifecycle()
    val portalFeedback by viewModel.portalFeedback.collectAsStateWithLifecycle()
    val isBusy by viewModel.isBusy.collectAsStateWithLifecycle()

    var showNotificationsSheet by remember { mutableStateOf(false) }
    var showLogoutConfirm by remember { mutableStateOf(false) }

    fun navigateTopLevel(item: PortalNavItem) {
        viewModel.clearPortalFeedback()
        when (item) {
            PortalNavItem.HOME -> navController.navigate(PortalHomeRoute) {
                popUpTo<PortalHomeRoute> { inclusive = false }
                launchSingleTop = true
            }
            PortalNavItem.PROFILE -> navController.navigate(PortalProfileRoute(focusSecurity = false)) {
                popUpTo<PortalHomeRoute> { inclusive = false }
                launchSingleTop = true
            }
            PortalNavItem.TRANSACTIONS -> navController.navigate(PortalTransactionsRoute()) {
                popUpTo<PortalHomeRoute> { inclusive = false }
                launchSingleTop = true
            }
            PortalNavItem.HELP -> navController.navigate(PortalHelpRoute) {
                popUpTo<PortalHomeRoute> { inclusive = false }
                launchSingleTop = true
            }
        }
    }

    fun isSelected(item: PortalNavItem): Boolean {
        return when (item) {
            PortalNavItem.HOME -> currentDestination?.hasRoute<PortalHomeRoute>() == true
            PortalNavItem.PROFILE -> currentDestination?.hasRoute<PortalProfileRoute>() == true
            PortalNavItem.TRANSACTIONS -> currentDestination?.hasRoute<PortalTransactionsRoute>() == true
            PortalNavItem.HELP -> currentDestination?.hasRoute<PortalHelpRoute>() == true
        }
    }

    if (showLogoutConfirm) {
        PortalConfirmDialog(
            title = "Keluar dari Customer Portal?",
            message = "Sesi Anda akan diakhiri dan Anda harus login kembali untuk mengakses portal.",
            confirmLabel = "Logout",
            isDestructive = true,
            onConfirm = {
                showLogoutConfirm = false
                viewModel.logout()
            },
            onDismiss = { showLogoutConfirm = false }
        )
    }

    if (showNotificationsSheet) {
        NotificationsBottomSheet(
            notifications = notifications,
            unreadCount = unreadCount,
            onDismiss = { showNotificationsSheet = false },
            onNotificationClick = { notif ->
                viewModel.markNotificationRead(notif.id)
                showNotificationsSheet = false
                when {
                    notif.targetRoute.startsWith(CustomerPortalRepository.ROUTE_TRANSACTIONS) -> {
                        val refId = notif.referenceId
                        navController.navigate(PortalTransactionsRoute(openTransactionId = refId)) {
                            popUpTo<PortalHomeRoute> { inclusive = false }
                            launchSingleTop = true
                        }
                    }
                    notif.targetRoute == CustomerPortalRepository.ROUTE_PROFILE -> {
                        navigateTopLevel(PortalNavItem.PROFILE)
                    }
                    notif.targetRoute == CustomerPortalRepository.ROUTE_HELP -> {
                        navigateTopLevel(PortalNavItem.HELP)
                    }
                    else -> {
                        navigateTopLevel(PortalNavItem.HOME)
                    }
                }
            },
            onMarkAllRead = viewModel::markAllNotificationsRead
        )
    }

    BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
        val isWideScreen = maxWidth >= 720.dp

        Scaffold(
            topBar = {
                Column {
                    TopAppBar(
                        colors = TopAppBarDefaults.topAppBarColors(
                            containerColor = MaterialTheme.colorScheme.surface,
                            titleContentColor = MaterialTheme.colorScheme.onSurface
                        ),
                        title = {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                CompanyLogoAvatar(size = 36.dp)
                                Spacer(modifier = Modifier.width(10.dp))
                                Column {
                                    Text(
                                        text = company?.name ?: "PT Mangun Magnum Indonesia",
                                        style = MaterialTheme.typography.titleMedium,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = "Customer Portal",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = MaterialTheme.colorScheme.primary
                                    )
                                }
                            }
                        },
                        actions = {
                            IconButton(
                                onClick = onBackToStore,
                                modifier = Modifier.testTag("portal_back_to_store_button")
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.Storefront,
                                    contentDescription = "Kembali ke Toko Magnum"
                                )
                            }

                            // Notifications
                            IconButton(
                                onClick = { showNotificationsSheet = true },
                                modifier = Modifier.testTag("header_notifications_button")
                            ) {
                                BadgedBox(
                                    badge = {
                                        if (unreadCount > 0) {
                                            Badge(modifier = Modifier.testTag("header_notifications_badge")) {
                                                Text(if (unreadCount > 99) "99+" else unreadCount.toString())
                                            }
                                        }
                                    }
                                ) {
                                    Icon(
                                        imageVector = Icons.Outlined.Notifications,
                                        contentDescription = "Notifikasi"
                                    )
                                }
                            }

                            // Customer profile
                            IconButton(
                                onClick = {
                                    navController.navigate(PortalProfileRoute(focusSecurity = false)) {
                                        popUpTo<PortalHomeRoute> { inclusive = false }
                                        launchSingleTop = true
                                    }
                                },
                                modifier = Modifier.testTag("header_profile_button")
                            ) {
                                Icon(
                                    imageVector = Icons.Outlined.Person,
                                    contentDescription = "Profil pelanggan"
                                )
                            }

                            // Account settings
                            IconButton(
                                onClick = {
                                    navController.navigate(PortalProfileRoute(focusSecurity = true)) {
                                        popUpTo<PortalHomeRoute> { inclusive = false }
                                        launchSingleTop = true
                                    }
                                },
                                modifier = Modifier.testTag("header_account_settings_button")
                            ) {
                                Icon(
                                    imageVector = Icons.Outlined.Settings,
                                    contentDescription = "Pengaturan akun"
                                )
                            }

                            // Logout
                            IconButton(
                                onClick = { showLogoutConfirm = true },
                                modifier = Modifier.testTag("header_logout_button")
                            ) {
                                Icon(
                                    imageVector = Icons.AutoMirrored.Outlined.Logout,
                                    contentDescription = "Logout"
                                )
                            }
                        }
                    )
                    HorizontalDivider(color = MaterialTheme.colorScheme.outline)
                }
            },
            bottomBar = {
                if (!isWideScreen) {
                    NavigationBar(
                        windowInsets = WindowInsets.navigationBars,
                        containerColor = MaterialTheme.colorScheme.surface
                    ) {
                        PortalNavItem.entries.forEach { item ->
                            val selected = isSelected(item)
                            NavigationBarItem(
                                selected = selected,
                                onClick = { navigateTopLevel(item) },
                                icon = {
                                    Icon(
                                        imageVector = if (selected) item.selectedIcon else item.unselectedIcon,
                                        contentDescription = item.label
                                    )
                                },
                                label = {
                                    Text(
                                        text = item.label,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                },
                                modifier = Modifier.testTag(item.tag)
                            )
                        }
                    }
                }
            }
        ) { innerPadding ->
            Row(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding)
            ) {
                if (isWideScreen) {
                    NavigationRail(
                        containerColor = MaterialTheme.colorScheme.surface,
                        modifier = Modifier.fillMaxHeight()
                    ) {
                        Spacer(modifier = Modifier.size(12.dp))
                        PortalNavItem.entries.forEach { item ->
                            val selected = isSelected(item)
                            NavigationRailItem(
                                selected = selected,
                                onClick = { navigateTopLevel(item) },
                                icon = {
                                    Icon(
                                        imageVector = if (selected) item.selectedIcon else item.unselectedIcon,
                                        contentDescription = item.label
                                    )
                                },
                                label = { Text(item.label) },
                                modifier = Modifier.testTag(item.tag)
                            )
                        }
                    }
                    VerticalDivider(color = MaterialTheme.colorScheme.outline)
                }

                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxHeight(),
                    contentAlignment = Alignment.TopCenter
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxSize()
                            .widthIn(max = 1040.dp)
                    ) {
                        FeedbackBanner(
                            feedback = portalFeedback,
                            onDismiss = viewModel::clearPortalFeedback,
                            modifier = Modifier.padding(start = 16.dp, end = 16.dp, top = 12.dp)
                        )

                        NavHost(
                            navController = navController,
                            startDestination = PortalHomeRoute,
                            modifier = Modifier.weight(1f)
                        ) {
                            composable<PortalHomeRoute> {
                                HomeScreen(
                                    dashboard = homeDashboard,
                                    isWideScreen = isWideScreen,
                                    onNavigateToTransactions = { navigateTopLevel(PortalNavItem.TRANSACTIONS) },
                                    onNavigateToTransactionDetail = { txId ->
                                        navController.navigate(PortalTransactionsRoute(openTransactionId = txId)) {
                                            popUpTo<PortalHomeRoute> { inclusive = false }
                                            launchSingleTop = true
                                        }
                                    },
                                    onNavigateToHelp = { navigateTopLevel(PortalNavItem.HELP) },
                                    onNavigateToProfile = { navigateTopLevel(PortalNavItem.PROFILE) },
                                    onOpenNotifications = { showNotificationsSheet = true },
                                    onNotificationClick = { notif ->
                                        viewModel.markNotificationRead(notif.id)
                                        when {
                                            notif.targetRoute.startsWith(CustomerPortalRepository.ROUTE_TRANSACTIONS) -> {
                                                navController.navigate(
                                                    PortalTransactionsRoute(openTransactionId = notif.referenceId)
                                                ) {
                                                    popUpTo<PortalHomeRoute> { inclusive = false }
                                                    launchSingleTop = true
                                                }
                                            }
                                            notif.targetRoute == CustomerPortalRepository.ROUTE_PROFILE -> {
                                                navigateTopLevel(PortalNavItem.PROFILE)
                                            }
                                            notif.targetRoute == CustomerPortalRepository.ROUTE_HELP -> {
                                                navigateTopLevel(PortalNavItem.HELP)
                                            }
                                            else -> showNotificationsSheet = true
                                        }
                                    }
                                )
                            }

                            composable<PortalProfileRoute> { backStackEntry ->
                                val args = backStackEntry.toRoute<PortalProfileRoute>()
                                ProfileScreen(
                                    customer = customer,
                                    company = company,
                                    isBusy = isBusy,
                                    focusSecuritySection = args.focusSecurity,
                                    onUpdateProfile = viewModel::updateProfile,
                                    onChangePassword = viewModel::changePassword
                                )
                            }

                            composable<PortalTransactionsRoute> { backStackEntry ->
                                val args = backStackEntry.toRoute<PortalTransactionsRoute>()
                                LaunchedEffect(args.openTransactionId) {
                                    args.openTransactionId?.let { id ->
                                        viewModel.openTransactionDetail(id)
                                    }
                                }
                                TransactionsScreen(
                                    uiState = transactionsUiState,
                                    isWideScreen = isWideScreen,
                                    onSearchChange = viewModel::updateTransactionSearch,
                                    onStatusFilterChange = viewModel::updateTransactionStatusFilter,
                                    onDateRangeChange = viewModel::updateTransactionDateRange,
                                    onToggleSortOrder = viewModel::toggleTransactionSortOrder,
                                    onPageChange = viewModel::setTransactionPage,
                                    onResetFilters = viewModel::resetTransactionFilters,
                                    onOpenDetail = viewModel::openTransactionDetail,
                                    onCloseDetail = viewModel::closeTransactionDetail
                                )
                            }

                            composable<PortalHelpRoute> {
                                HelpContactScreen(
                                    customer = customer,
                                    company = company,
                                    supportMessages = supportMessages,
                                    isBusy = isBusy,
                                    isWideScreen = isWideScreen,
                                    onSubmitMessage = viewModel::submitSupportMessage
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}
