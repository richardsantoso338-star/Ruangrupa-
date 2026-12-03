package com.simplecrm.portal.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.filled.AddShoppingCart
import androidx.compose.material.icons.filled.Bolt
import androidx.compose.material.icons.filled.LocalOffer
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.outlined.AcUnit
import androidx.compose.material.icons.outlined.Info
import androidx.compose.material.icons.outlined.Inventory2
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.simplecrm.portal.domain.CompanyInfo
import com.simplecrm.portal.domain.StoreProduct
import com.simplecrm.portal.ui.PortalFormatters
import com.simplecrm.portal.ui.components.MagnumProductImage
import com.simplecrm.portal.ui.components.PortalCard
import com.simplecrm.portal.ui.theme.MagnumGold
import com.simplecrm.portal.ui.theme.MagnumGoldDark
import com.simplecrm.portal.ui.theme.MagnumGoldSoft
import com.simplecrm.portal.ui.theme.MagnumObsidian
import com.simplecrm.portal.ui.theme.OnMagnumGoldSoft
import com.simplecrm.portal.ui.theme.StatusCompletedBg
import com.simplecrm.portal.ui.theme.StatusCompletedFg
import com.simplecrm.portal.ui.theme.StatusPendingBg
import com.simplecrm.portal.ui.theme.StatusPendingFg

@Composable
fun StoreHomeScreen(
    company: CompanyInfo?,
    products: List<StoreProduct>,
    isWideScreen: Boolean,
    isBusy: Boolean,
    onShopNow: () -> Unit,
    onSelectCategory: (String) -> Unit,
    onOpenProductDetail: (Long) -> Unit,
    onAddToCart: (Long) -> Unit,
    onBuyNow: (Long) -> Unit
) {
    val featuredProducts = remember(products) { products.filter { it.isFeatured } }
    val bestSellers = remember(products) {
        products.filter { it.totalSoldCount > 0 }
            .sortedByDescending { it.totalSoldCount }
    }
    val newestProducts = remember(products) {
        products.sortedByDescending { it.createdAt }
    }
    val activePromoProducts = remember(products) {
        products.filter { it.hasValidPromo }
    }
    val categories = remember(products) {
        products.map { it.category }.distinct()
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(18.dp)
    ) {
        // Magnum Hero Banner
        Surface(
            shape = RoundedCornerShape(20.dp),
            color = MagnumObsidian,
            modifier = Modifier.fillMaxWidth()
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(if (isWideScreen) 240.dp else 210.dp)
            ) {
                MagnumProductImage(
                    imageKey = "img_magnum_hero",
                    contentDescription = "Banner Magnum Belgian Chocolate",
                    modifier = Modifier.fillMaxSize()
                )
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(
                            Brush.horizontalGradient(
                                colors = listOf(
                                    MagnumObsidian.copy(alpha = 0.92f),
                                    MagnumObsidian.copy(alpha = 0.72f),
                                    Color.Transparent
                                )
                            )
                        )
                )
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(20.dp),
                    verticalArrangement = Arrangement.SpaceBetween
                ) {
                    Surface(
                        shape = RoundedCornerShape(999.dp),
                        color = MagnumGold.copy(alpha = 0.2f),
                        border = BorderStroke(1.dp, MagnumGold.copy(alpha = 0.65f))
                    ) {
                        Text(
                            text = (company?.name ?: "PT Mangun Magnum Indonesia").uppercase(),
                            style = MaterialTheme.typography.labelSmall,
                            color = MagnumGold,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                        )
                    }

                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(
                            text = "Pleasure Crafted with Belgian Chocolate",
                            style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold),
                            color = Color.White,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = company?.latestAnnouncement?.takeIf { it.isNotBlank() }
                                ?: "Pesan es krim Magnum resmi dengan pengiriman rantai dingin terjaga.",
                            style = MaterialTheme.typography.bodySmall,
                            color = Color.White.copy(alpha = 0.85f),
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis
                        )
                    }

                    Button(
                        onClick = onShopNow,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = MagnumGold,
                            contentColor = MagnumObsidian
                        ),
                        modifier = Modifier
                            .height(48.dp)
                            .testTag("store_hero_shop_now")
                    ) {
                        Text("Shop Now", fontWeight = FontWeight.Bold)
                        Spacer(modifier = Modifier.width(6.dp))
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.ArrowForward,
                            contentDescription = null,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }
            }
        }

        // Cold-chain guarantee strip
        Surface(
            shape = RoundedCornerShape(12.dp),
            color = MaterialTheme.colorScheme.surface,
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(
                modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Icon(
                    imageVector = Icons.Outlined.AcUnit,
                    contentDescription = null,
                    tint = MagnumGoldDark,
                    modifier = Modifier.size(20.dp)
                )
                Text(
                    text = "Katalog resmi tersinkron dengan CRM PT Mangun Magnum Indonesia • Stok real-time.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }

        // Categories Strip
        if (categories.isNotEmpty()) {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    text = "Kategori Produk",
                    style = MaterialTheme.typography.titleMedium
                )
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    categories.forEach { category ->
                        FilterChip(
                            selected = false,
                            onClick = { onSelectCategory(category) },
                            label = { Text(category) },
                            modifier = Modifier.testTag("home_category_${category.lowercase().replace(" ", "_")}")
                        )
                    }
                }
            }
        }

        // Active Promos — ONLY shown if genuine active promo exists in DB
        if (activePromoProducts.isNotEmpty()) {
            PortalCard(modifier = Modifier.fillMaxWidth()) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(MagnumGoldSoft.copy(alpha = 0.6f))
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            imageVector = Icons.Filled.LocalOffer,
                            contentDescription = null,
                            tint = OnMagnumGoldSoft,
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = "Promo Aktif Resmi (${activePromoProducts.size} Produk)",
                            style = MaterialTheme.typography.titleSmall,
                            color = OnMagnumGoldSoft
                        )
                    }
                    activePromoProducts.forEach { promoProd ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(10.dp))
                                .background(MaterialTheme.colorScheme.surface)
                                .clickable { onOpenProductDetail(promoProd.id) }
                                .padding(10.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = promoProd.name,
                                    style = MaterialTheme.typography.titleSmall
                                )
                                Text(
                                    text = "${promoProd.promoLabel.ifBlank { "Promo Spesial" }} • Hemat ${promoProd.promoDiscountPercent}%",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MagnumGoldDark
                                )
                            }
                            Text(
                                text = PortalFormatters.formatCurrencyIdr(promoProd.effectiveUnitPrice),
                                style = MaterialTheme.typography.titleSmall,
                                color = MaterialTheme.colorScheme.primary
                            )
                        }
                    }
                }
            }
        } else {
            Surface(
                shape = RoundedCornerShape(12.dp),
                color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.55f),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier.padding(12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Icon(
                        imageVector = Icons.Outlined.Info,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.size(18.dp)
                    )
                    Text(
                        text = "Saat ini belum ada promo diskon aktif. Semua harga yang ditampilkan adalah harga resmi reguler.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }

        // Featured Products
        if (featuredProducts.isNotEmpty()) {
            SectionHeaderRow(
                title = "Produk Unggulan",
                actionLabel = "Lihat Semua",
                onActionClick = onShopNow
            )
            LazyRow(
                horizontalArrangement = Arrangement.spacedBy(12.dp),
                contentPadding = PaddingValues(end = 4.dp)
            ) {
                items(featuredProducts, key = { "featured_${it.id}" }) { product ->
                    StoreProductCard(
                        product = product,
                        isBusy = isBusy,
                        tagPrefix = "home_featured",
                        modifier = Modifier.width(240.dp),
                        onOpenDetail = { onOpenProductDetail(product.id) },
                        onAddToCart = { onAddToCart(product.id) },
                        onBuyNow = { onBuyNow(product.id) }
                    )
                }
            }
        }

        // Best Sellers — ONLY shown if genuine non-cancelled order sales exist in DB
        if (bestSellers.isNotEmpty()) {
            SectionHeaderRow(
                title = "Produk Terlaris",
                actionLabel = "Katalog",
                onActionClick = onShopNow
            )
            LazyRow(
                horizontalArrangement = Arrangement.spacedBy(12.dp),
                contentPadding = PaddingValues(end = 4.dp)
            ) {
                items(bestSellers, key = { "bestseller_${it.id}" }) { product ->
                    StoreProductCard(
                        product = product,
                        isBusy = isBusy,
                        tagPrefix = "home_bestseller",
                        badgeLabel = "Terjual ${product.totalSoldCount}",
                        modifier = Modifier.width(240.dp),
                        onOpenDetail = { onOpenProductDetail(product.id) },
                        onAddToCart = { onAddToCart(product.id) },
                        onBuyNow = { onBuyNow(product.id) }
                    )
                }
            }
        }

        // Newest Products
        if (newestProducts.isNotEmpty()) {
            SectionHeaderRow(
                title = "Produk Terbaru",
                actionLabel = "Semua Produk",
                onActionClick = onShopNow
            )
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                newestProducts.take(4).chunked(if (isWideScreen) 2 else 1).forEach { rowItems ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        rowItems.forEach { product ->
                            StoreProductCard(
                                product = product,
                                isBusy = isBusy,
                                tagPrefix = "home_newest",
                                modifier = Modifier.weight(1f),
                                onOpenDetail = { onOpenProductDetail(product.id) },
                                onAddToCart = { onAddToCart(product.id) },
                                onBuyNow = { onBuyNow(product.id) }
                            )
                        }
                        if (isWideScreen && rowItems.size == 1) {
                            Spacer(modifier = Modifier.weight(1f))
                        }
                    }
                }
            }
        } else {
            PortalCard(modifier = Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier.padding(18.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Icon(Icons.Outlined.Inventory2, contentDescription = null)
                    Text("Katalog produk Magnum sedang dimuat dari database.")
                }
            }
        }

        Spacer(modifier = Modifier.height(12.dp))
    }
}

@Composable
private fun SectionHeaderRow(
    title: String,
    actionLabel: String,
    onActionClick: () -> Unit
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = title,
            style = MaterialTheme.typography.titleLarge,
            color = MaterialTheme.colorScheme.onBackground
        )
        TextButton(onClick = onActionClick) {
            Text(actionLabel)
        }
    }
}

@Composable
fun StoreProductCard(
    product: StoreProduct,
    isBusy: Boolean,
    tagPrefix: String,
    modifier: Modifier = Modifier,
    badgeLabel: String? = null,
    onOpenDetail: () -> Unit,
    onAddToCart: () -> Unit,
    onBuyNow: () -> Unit
) {
    val isSoldOut = !product.isInStock

    PortalCard(
        onClick = onOpenDetail,
        modifier = modifier.testTag("${tagPrefix}_card_${product.id}")
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(145.dp)
            ) {
                MagnumProductImage(
                    imageKey = product.imageKey,
                    contentDescription = product.name,
                    modifier = Modifier.fillMaxSize()
                )
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(8.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    if (product.hasValidPromo) {
                        Surface(
                            shape = RoundedCornerShape(999.dp),
                            color = MagnumGold
                        ) {
                            Text(
                                text = "-${product.promoDiscountPercent}%",
                                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                color = MagnumObsidian,
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                            )
                        }
                    } else if (badgeLabel != null) {
                        Surface(
                            shape = RoundedCornerShape(999.dp),
                            color = MagnumObsidian.copy(alpha = 0.85f)
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.Star,
                                    contentDescription = null,
                                    tint = MagnumGold,
                                    modifier = Modifier.size(12.dp)
                                )
                                Spacer(modifier = Modifier.width(4.dp))
                                Text(
                                    text = badgeLabel,
                                    style = MaterialTheme.typography.labelSmall,
                                    color = Color.White
                                )
                            }
                        }
                    } else {
                        Spacer(modifier = Modifier.width(1.dp))
                    }

                    Surface(
                        shape = RoundedCornerShape(999.dp),
                        color = if (isSoldOut) MaterialTheme.colorScheme.errorContainer else StatusCompletedBg
                    ) {
                        Text(
                            text = if (isSoldOut) "Sold Out" else "Stok: ${product.stock}",
                            style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
                            color = if (isSoldOut) MaterialTheme.colorScheme.onErrorContainer else StatusCompletedFg,
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                        )
                    }
                }
            }

            Column(
                modifier = Modifier.padding(12.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                Text(
                    text = product.category,
                    style = MaterialTheme.typography.labelSmall,
                    color = MagnumGoldDark,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = product.name,
                    style = MaterialTheme.typography.titleMedium,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = product.flavorVariant,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )

                Spacer(modifier = Modifier.height(2.dp))
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text(
                        text = PortalFormatters.formatCurrencyIdr(product.effectiveUnitPrice),
                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                        color = MaterialTheme.colorScheme.primary
                    )
                    if (product.hasValidPromo) {
                        Text(
                            text = PortalFormatters.formatCurrencyIdr(product.unitPrice),
                            style = MaterialTheme.typography.bodySmall.copy(textDecoration = TextDecoration.LineThrough),
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }

                if (product.stock in 1..5) {
                    Surface(
                        shape = RoundedCornerShape(6.dp),
                        color = StatusPendingBg
                    ) {
                        Text(
                            text = "Stok menipis: sisa ${product.stock}",
                            style = MaterialTheme.typography.labelSmall,
                            color = StatusPendingFg,
                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                        )
                    }
                }

                Spacer(modifier = Modifier.height(6.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OutlinedButton(
                        onClick = onAddToCart,
                        enabled = !isSoldOut && !isBusy,
                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 6.dp),
                        modifier = Modifier
                            .weight(1f)
                            .height(48.dp)
                            .testTag("${tagPrefix}_add_cart_${product.id}")
                    ) {
                        Icon(
                            imageVector = Icons.Filled.AddShoppingCart,
                            contentDescription = "Add to Cart ${product.name}",
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(4.dp))
                        Text("Keranjang", maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                    Button(
                        onClick = onBuyNow,
                        enabled = !isSoldOut && !isBusy,
                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 6.dp),
                        modifier = Modifier
                            .weight(1f)
                            .height(48.dp)
                            .testTag("${tagPrefix}_buy_now_${product.id}")
                    ) {
                        Icon(
                            imageVector = Icons.Filled.Bolt,
                            contentDescription = null,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(
                            text = if (isSoldOut) "Sold Out" else "Buy Now",
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
            }
        }
    }
}
