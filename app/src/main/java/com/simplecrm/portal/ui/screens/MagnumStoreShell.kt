package com.simplecrm.portal.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountCircle
import androidx.compose.material.icons.filled.Code
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Icecream
import androidx.compose.material.icons.filled.LocalShipping
import androidx.compose.material.icons.filled.ShoppingCart
import androidx.compose.material.icons.filled.SupportAgent
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Icecream
import androidx.compose.material.icons.outlined.LocalShipping
import androidx.compose.material.icons.outlined.ShoppingCart
import androidx.compose.material.icons.outlined.SupportAgent
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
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
import androidx.compose.material3.Surface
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
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavDestination.Companion.hasRoute
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.toRoute
import com.simplecrm.portal.domain.AuthenticatedCustomer
import com.simplecrm.portal.domain.CompanyInfo
import com.simplecrm.portal.ui.PortalViewModel
import com.simplecrm.portal.ui.components.CompanyLogoAvatar
import com.simplecrm.portal.ui.components.FeedbackBanner
import com.simplecrm.portal.ui.components.SourceCodeExportDialog
import com.simplecrm.portal.ui.theme.MagnumGold
import com.simplecrm.portal.ui.theme.MagnumObsidian
import kotlinx.coroutines.delay
import kotlinx.serialization.Serializable

@Serializable
object StoreHomeRoute

@Serializable
object StoreProductsRoute

@Serializable
data class StoreProductDetailRoute(val productId: Long)

@Serializable
object StoreCartRoute

@Serializable
data class StoreCheckoutRoute(val isDirectBuyNow: Boolean = false)

@Serializable
data class StorePaymentRoute(val orderNumber: String)

@Serializable
data class StoreOrderSuccessRoute(val orderNumber: String)

@Serializable
data class StoreOrderTrackingRoute(val initialOrderNumber: String = "")

@Serializable
object StoreContactRoute

private enum class StoreNavItem(
    val label: String,
    val selectedIcon: ImageVector,
    val unselectedIcon: ImageVector,
    val tag: String
) {
    HOME("Home", Icons.Filled.Home, Icons.Outlined.Home, "nav_store_home"),
    PRODUCTS("Products", Icons.Filled.Icecream, Icons.Outlined.Icecream, "nav_store_products"),
    MY_ORDERS("My Orders", Icons.Filled.LocalShipping, Icons.Outlined.LocalShipping, "nav_store_orders"),
    CONTACT("Contact", Icons.Filled.SupportAgent, Icons.Outlined.SupportAgent, "nav_store_contact")
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MagnumStoreShell(
    viewModel: PortalViewModel,
    company: CompanyInfo?,
    loggedInCustomer: AuthenticatedCustomer?,
    onOpenAccountOrCrm: () -> Unit
) {
    val navController = rememberNavController()
    val navBackStackEntry by navController.currentBackStackEntryAsState()
    val currentDestination = navBackStackEntry?.destination

    val storeProducts by viewModel.storeProducts.collectAsStateWithLifecycle()
    val filteredProducts by viewModel.filteredStoreProducts.collectAsStateWithLifecycle()
    val searchQuery by viewModel.catalogSearchQuery.collectAsStateWithLifecycle()
    val selectedCategory by viewModel.catalogCategoryFilter.collectAsStateWithLifecycle()
    val sortOption by viewModel.catalogSortOption.collectAsStateWithLifecycle()
    val cartItems by viewModel.cartItems.collectAsStateWithLifecycle()
    val cartTotalQuantity by viewModel.cartTotalQuantity.collectAsStateWithLifecycle()
    val directCheckoutItem by viewModel.directCheckoutItem.collectAsStateWithLifecycle()
    val activePaymentOrder by viewModel.activePaymentOrder.collectAsStateWithLifecycle()
    val verifiedSuccessOrder by viewModel.verifiedSuccessOrder.collectAsStateWithLifecycle()
    val trackedOrder by viewModel.trackedOrder.collectAsStateWithLifecycle()
    val storeFeedback by viewModel.storeFeedback.collectAsStateWithLifecycle()
    val miniCartToast by viewModel.miniCartToast.collectAsStateWithLifecycle()
    val isBusy by viewModel.isBusy.collectAsStateWithLifecycle()
    var showSourceCodeDialog by remember { mutableStateOf(false) }

    LaunchedEffect(miniCartToast) {
        if (miniCartToast != null) {
            delay(2500L)
            viewModel.clearMiniCartToast()
        }
    }

    fun navigateTopLevel(item: StoreNavItem) {
        viewModel.clearStoreFeedback()
        when (item) {
            StoreNavItem.HOME -> navController.navigate(StoreHomeRoute) {
                popUpTo<StoreHomeRoute> { inclusive = false }
                launchSingleTop = true
            }
            StoreNavItem.PRODUCTS -> navController.navigate(StoreProductsRoute) {
                popUpTo<StoreHomeRoute> { inclusive = false }
                launchSingleTop = true
            }
            StoreNavItem.MY_ORDERS -> navController.navigate(StoreOrderTrackingRoute()) {
                popUpTo<StoreHomeRoute> { inclusive = false }
                launchSingleTop = true
            }
            StoreNavItem.CONTACT -> navController.navigate(StoreContactRoute) {
                popUpTo<StoreHomeRoute> { inclusive = false }
                launchSingleTop = true
            }
        }
    }

    fun isSelected(item: StoreNavItem): Boolean {
        return when (item) {
            StoreNavItem.HOME -> currentDestination?.hasRoute<StoreHomeRoute>() == true
            StoreNavItem.PRODUCTS -> currentDestination?.hasRoute<StoreProductsRoute>() == true ||
                currentDestination?.hasRoute<StoreProductDetailRoute>() == true
            StoreNavItem.MY_ORDERS -> currentDestination?.hasRoute<StoreOrderTrackingRoute>() == true
            StoreNavItem.CONTACT -> currentDestination?.hasRoute<StoreContactRoute>() == true
        }
    }

    BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
        val isWideScreen = maxWidth >= 720.dp

        Scaffold(
            topBar = {
                Column {
                    TopAppBar(
                        colors = TopAppBarDefaults.topAppBarColors(
                            containerColor = MagnumObsidian,
                            titleContentColor = Color.White,
                            actionIconContentColor = Color.White
                        ),
                        title = {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                CompanyLogoAvatar(size = 34.dp, contentDescription = "Logo Magnum Store")
                                Spacer(modifier = Modifier.width(10.dp))
                                Column {
                                    Text(
                                        text = "MAGNUM STORE",
                                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                        color = MagnumGold,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = company?.name ?: "PT Mangun Magnum Indonesia",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = Color.White.copy(alpha = 0.8f),
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                            }
                        },
                        actions = {
                            // Persistent Shopping Cart button across ALL store pages
                            IconButton(
                                onClick = {
                                    viewModel.clearStoreFeedback()
                                    navController.navigate(StoreCartRoute) {
                                        launchSingleTop = true
                                    }
                                },
                                modifier = Modifier.testTag("header_cart_button")
                            ) {
                                BadgedBox(
                                    badge = {
                                        if (cartTotalQuantity > 0) {
                                            Badge(
                                                containerColor = MagnumGold,
                                                contentColor = MagnumObsidian,
                                                modifier = Modifier.testTag("header_cart_badge")
                                            ) {
                                                Text(if (cartTotalQuantity > 99) "99+" else cartTotalQuantity.toString())
                                            }
                                        }
                                    }
                                ) {
                                    Icon(
                                        imageVector = Icons.Outlined.ShoppingCart,
                                        contentDescription = "Shopping Cart"
                                    )
                                }
                            }

                            IconButton(
                                onClick = { showSourceCodeDialog = true },
                                modifier = Modifier.testTag("header_export_code_button")
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Code,
                                    contentDescription = "Salin Kode ke HP",
                                    tint = MagnumGold
                                )
                            }

                            TextButton(
                                onClick = onOpenAccountOrCrm,
                                modifier = Modifier.testTag("header_account_button")
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.AccountCircle,
                                    contentDescription = "Akun / CRM",
                                    tint = MagnumGold,
                                    modifier = Modifier.size(18.dp)
                                )
                                Spacer(modifier = Modifier.width(4.dp))
                                Text(
                                    text = if (loggedInCustomer != null) "Portal" else "Akun / CRM",
                                    color = MagnumGold,
                                    maxLines = 1
                                )
                            }
                        }
                    )
                    HorizontalDivider(color = MagnumGold.copy(alpha = 0.3f))
                }
            },
            bottomBar = {
                if (!isWideScreen) {
                    NavigationBar(
                        windowInsets = WindowInsets.navigationBars,
                        containerColor = MaterialTheme.colorScheme.surface
                    ) {
                        StoreNavItem.entries.forEach { item ->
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
                        StoreNavItem.entries.forEach { item ->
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
                        AnimatedVisibility(visible = miniCartToast != null) {
                            miniCartToast?.let { msg ->
                                Surface(
                                    shape = RoundedCornerShape(12.dp),
                                    color = MagnumObsidian,
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(horizontal = 16.dp, vertical = 8.dp)
                                        .testTag("store_mini_cart_toast")
                                ) {
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(horizontal = 14.dp, vertical = 10.dp),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Row(
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                                            modifier = Modifier.weight(1f)
                                        ) {
                                            Icon(
                                                imageVector = Icons.Filled.ShoppingCart,
                                                contentDescription = null,
                                                tint = MagnumGold,
                                                modifier = Modifier.size(18.dp)
                                            )
                                            Text(
                                                text = msg,
                                                style = MaterialTheme.typography.bodySmall,
                                                color = Color.White
                                            )
                                        }
                                        TextButton(
                                            onClick = {
                                                viewModel.clearMiniCartToast()
                                                navController.navigate(StoreCartRoute) {
                                                    launchSingleTop = true
                                                }
                                            }
                                        ) {
                                            Text("Lihat", color = MagnumGold)
                                        }
                                    }
                                }
                            }
                        }

                        FeedbackBanner(
                            feedback = storeFeedback,
                            onDismiss = viewModel::clearStoreFeedback,
                            modifier = Modifier.padding(horizontal = 16.dp, vertical = 6.dp)
                        )

                        NavHost(
                            navController = navController,
                            startDestination = StoreHomeRoute,
                            modifier = Modifier.weight(1f)
                        ) {
                            composable<StoreHomeRoute> {
                                StoreHomeScreen(
                                    company = company,
                                    products = storeProducts,
                                    isWideScreen = isWideScreen,
                                    isBusy = isBusy,
                                    onShopNow = {
                                        viewModel.updateCatalogCategory(null)
                                        navigateTopLevel(StoreNavItem.PRODUCTS)
                                    },
                                    onSelectCategory = { cat ->
                                        viewModel.updateCatalogCategory(cat)
                                        navigateTopLevel(StoreNavItem.PRODUCTS)
                                    },
                                    onOpenProductDetail = { prodId ->
                                        navController.navigate(StoreProductDetailRoute(prodId))
                                    },
                                    onAddToCart = { prodId ->
                                        viewModel.addToCart(prodId, 1)
                                    },
                                    onBuyNow = { prodId ->
                                        viewModel.startBuyNow(prodId, 1) {
                                            navController.navigate(StoreCheckoutRoute(isDirectBuyNow = true))
                                        }
                                    }
                                )
                            }

                            composable<StoreProductsRoute> {
                                StoreProductsScreen(
                                    allProducts = storeProducts,
                                    filteredProducts = filteredProducts,
                                    searchQuery = searchQuery,
                                    selectedCategory = selectedCategory,
                                    sortOption = sortOption,
                                    isWideScreen = isWideScreen,
                                    isBusy = isBusy,
                                    onSearchChange = viewModel::updateCatalogSearch,
                                    onCategoryChange = viewModel::updateCatalogCategory,
                                    onSortChange = viewModel::updateCatalogSort,
                                    onOpenDetail = { prodId ->
                                        navController.navigate(StoreProductDetailRoute(prodId))
                                    },
                                    onAddToCart = { prodId ->
                                        viewModel.addToCart(prodId, 1)
                                    },
                                    onBuyNow = { prodId ->
                                        viewModel.startBuyNow(prodId, 1) {
                                            navController.navigate(StoreCheckoutRoute(isDirectBuyNow = true))
                                        }
                                    }
                                )
                            }

                            composable<StoreProductDetailRoute> { backStackEntry ->
                                val args = backStackEntry.toRoute<StoreProductDetailRoute>()
                                val product = storeProducts.firstOrNull { it.id == args.productId }
                                ProductDetailScreen(
                                    product = product,
                                    isBusy = isBusy,
                                    onBack = { navController.popBackStack() },
                                    onAddToCart = { id, qty -> viewModel.addToCart(id, qty) },
                                    onBuyNow = { id, qty ->
                                        viewModel.startBuyNow(id, qty) {
                                            navController.navigate(StoreCheckoutRoute(isDirectBuyNow = true))
                                        }
                                    }
                                )
                            }

                            composable<StoreCartRoute> {
                                ShoppingCartScreen(
                                    cartItems = cartItems,
                                    isBusy = isBusy,
                                    onUpdateQuantity = viewModel::updateCartItemQuantity,
                                    onRemoveItem = viewModel::removeCartItem,
                                    onContinueShopping = { navigateTopLevel(StoreNavItem.PRODUCTS) },
                                    onProceedToCheckout = {
                                        viewModel.prepareCartCheckout {
                                            navController.navigate(StoreCheckoutRoute(isDirectBuyNow = false))
                                        }
                                    }
                                )
                            }

                            composable<StoreCheckoutRoute> { backStackEntry ->
                                val args = backStackEntry.toRoute<StoreCheckoutRoute>()
                                val itemsToCheckout = if (args.isDirectBuyNow) {
                                    listOfNotNull(directCheckoutItem)
                                } else {
                                    cartItems
                                }
                                CheckoutScreen(
                                    loggedInCustomer = loggedInCustomer,
                                    checkoutItems = itemsToCheckout,
                                    isDirectBuyNow = args.isDirectBuyNow,
                                    isBusy = isBusy,
                                    calculateShippingCost = viewModel::calculateShippingCost,
                                    onBack = {
                                        if (args.isDirectBuyNow) {
                                            viewModel.clearDirectCheckoutItem()
                                        }
                                        navController.popBackStack()
                                    },
                                    onPlaceOrder = { name, email, phone, prov, city, dist, postal, addr, notes ->
                                        viewModel.placeOrder(
                                            fullName = name,
                                            email = email,
                                            phone = phone,
                                            province = prov,
                                            city = city,
                                            district = dist,
                                            postalCode = postal,
                                            fullAddress = addr,
                                            notes = notes
                                        ) { order ->
                                            navController.navigate(StorePaymentRoute(order.orderNumber)) {
                                                popUpTo<StoreHomeRoute> { inclusive = false }
                                            }
                                        }
                                    }
                                )
                            }

                            composable<StorePaymentRoute> { backStackEntry ->
                                val args = backStackEntry.toRoute<StorePaymentRoute>()
                                LaunchedEffect(args.orderNumber) {
                                    viewModel.loadPaymentOrder(args.orderNumber)
                                }
                                val order = activePaymentOrder?.takeIf { it.orderNumber == args.orderNumber }
                                PaymentScreen(
                                    order = order,
                                    gatewayInfo = viewModel.paymentGatewayStatus,
                                    isBusy = isBusy,
                                    onRefreshAndVerifyPayment = { orderNo, method, webhook ->
                                        viewModel.verifyOrderPayment(orderNo, method, webhook) { verified ->
                                            navController.navigate(StoreOrderSuccessRoute(verified.orderNumber)) {
                                                popUpTo<StoreHomeRoute> { inclusive = false }
                                            }
                                        }
                                    },
                                    onGoToOrderTracking = { orderNo ->
                                        navController.navigate(StoreOrderTrackingRoute(orderNo)) {
                                            popUpTo<StoreHomeRoute> { inclusive = false }
                                        }
                                    },
                                    onContinueShopping = { navigateTopLevel(StoreNavItem.HOME) }
                                )
                            }

                            composable<StoreOrderSuccessRoute> { backStackEntry ->
                                val args = backStackEntry.toRoute<StoreOrderSuccessRoute>()
                                val order = verifiedSuccessOrder?.takeIf { it.orderNumber == args.orderNumber }
                                    ?: activePaymentOrder?.takeIf { it.orderNumber == args.orderNumber }
                                OrderSuccessScreen(
                                    order = order,
                                    onTrackOrder = { orderNo ->
                                        navController.navigate(StoreOrderTrackingRoute(orderNo)) {
                                            popUpTo<StoreHomeRoute> { inclusive = false }
                                        }
                                    },
                                    onContinueShopping = { navigateTopLevel(StoreNavItem.HOME) },
                                    onBackToPayment = { orderNo ->
                                        navController.navigate(StorePaymentRoute(orderNo)) {
                                            popUpTo<StoreHomeRoute> { inclusive = false }
                                        }
                                    }
                                )
                            }

                            composable<StoreOrderTrackingRoute> { backStackEntry ->
                                val args = backStackEntry.toRoute<StoreOrderTrackingRoute>()
                                OrderTrackingScreen(
                                    trackedOrder = trackedOrder,
                                    initialOrderNumber = args.initialOrderNumber,
                                    isBusy = isBusy,
                                    onTrackOrder = viewModel::trackOrder,
                                    onContinueToPayment = { orderNo ->
                                        navController.navigate(StorePaymentRoute(orderNo))
                                    }
                                )
                            }

                            composable<StoreContactRoute> {
                                StoreContactScreen(
                                    company = company,
                                    loggedInCustomer = loggedInCustomer,
                                    isBusy = isBusy,
                                    onSubmitContactMessage = viewModel::submitStoreContactMessage
                                )
                            }
                        }
                    }
                }
            }
        }

        if (showSourceCodeDialog) {
            SourceCodeExportDialog(
                onDismiss = { showSourceCodeDialog = false }
            )
        }
    }
}
