package com.simplecrm.portal.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.AddShoppingCart
import androidx.compose.material.icons.filled.Bolt
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.outlined.Inventory2
import androidx.compose.material.icons.outlined.Sort
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import com.simplecrm.portal.domain.StoreProduct
import com.simplecrm.portal.ui.PortalFormatters
import com.simplecrm.portal.ui.ProductSortOption
import com.simplecrm.portal.ui.components.MagnumProductImage
import com.simplecrm.portal.ui.components.PortalCard
import com.simplecrm.portal.ui.theme.MagnumGold
import com.simplecrm.portal.ui.theme.MagnumGoldDark
import com.simplecrm.portal.ui.theme.MagnumObsidian
import com.simplecrm.portal.ui.theme.StatusCompletedBg
import com.simplecrm.portal.ui.theme.StatusCompletedFg

@Composable
fun StoreProductsScreen(
    allProducts: List<StoreProduct>,
    filteredProducts: List<StoreProduct>,
    searchQuery: String,
    selectedCategory: String?,
    sortOption: ProductSortOption,
    isWideScreen: Boolean,
    isBusy: Boolean,
    onSearchChange: (String) -> Unit,
    onCategoryChange: (String?) -> Unit,
    onSortChange: (ProductSortOption) -> Unit,
    onOpenDetail: (Long) -> Unit,
    onAddToCart: (Long) -> Unit,
    onBuyNow: (Long) -> Unit
) {
    val categories = remember(allProducts) {
        allProducts.map { it.category }.distinct()
    }
    var sortMenuExpanded by remember { mutableStateOf(false) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text(
            text = "Katalog Magnum",
            style = MaterialTheme.typography.headlineMedium
        )
        Text(
            text = "Seluruh produk resmi tersinkron dengan inventaris database PT Mangun Magnum Indonesia.",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )

        OutlinedTextField(
            value = searchQuery,
            onValueChange = onSearchChange,
            label = { Text("Cari nama produk atau varian rasa...") },
            leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null) },
            trailingIcon = {
                if (searchQuery.isNotEmpty()) {
                    IconButton(onClick = { onSearchChange("") }) {
                        Icon(Icons.Filled.Close, contentDescription = "Hapus pencarian")
                    }
                }
            },
            singleLine = true,
            modifier = Modifier
                .fillMaxWidth()
                .testTag("catalog_search_input")
        )

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "Menampilkan ${filteredProducts.size} produk",
                style = MaterialTheme.typography.labelLarge,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

            Box {
                OutlinedButton(
                    onClick = { sortMenuExpanded = true },
                    modifier = Modifier.testTag("catalog_sort_button")
                ) {
                    Icon(Icons.Outlined.Sort, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(sortOption.label)
                }
                DropdownMenu(
                    expanded = sortMenuExpanded,
                    onDismissRequest = { sortMenuExpanded = false }
                ) {
                    ProductSortOption.entries.forEach { opt ->
                        DropdownMenuItem(
                            text = { Text(opt.label) },
                            onClick = {
                                onSortChange(opt)
                                sortMenuExpanded = false
                            },
                            modifier = Modifier.testTag("catalog_sort_${opt.name.lowercase()}")
                        )
                    }
                }
            }
        }

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            FilterChip(
                selected = selectedCategory == null,
                onClick = { onCategoryChange(null) },
                label = { Text("Semua") },
                modifier = Modifier.testTag("catalog_filter_all")
            )
            categories.forEach { category ->
                FilterChip(
                    selected = selectedCategory == category,
                    onClick = { onCategoryChange(if (selectedCategory == category) null else category) },
                    label = { Text(category) },
                    modifier = Modifier.testTag("catalog_filter_${category.lowercase().replace(" ", "_")}")
                )
            }
        }

        if (filteredProducts.isEmpty()) {
            PortalCard(modifier = Modifier.fillMaxWidth()) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(24.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Icon(
                        imageVector = Icons.Outlined.Inventory2,
                        contentDescription = null,
                        modifier = Modifier.size(36.dp),
                        tint = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Text(
                        text = "Produk tidak ditemukan",
                        style = MaterialTheme.typography.titleMedium
                    )
                    Text(
                        text = "Coba ubah kata kunci pencarian atau pilih kategori lain.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    OutlinedButton(onClick = {
                        onSearchChange("")
                        onCategoryChange(null)
                    }) {
                        Text("Reset Filter")
                    }
                }
            }
        } else {
            val columns = if (isWideScreen) 3 else 2
            filteredProducts.chunked(columns).forEach { rowItems ->
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    rowItems.forEach { product ->
                        StoreProductCard(
                            product = product,
                            isBusy = isBusy,
                            tagPrefix = "catalog",
                            modifier = Modifier.weight(1f),
                            onOpenDetail = { onOpenDetail(product.id) },
                            onAddToCart = { onAddToCart(product.id) },
                            onBuyNow = { onBuyNow(product.id) }
                        )
                    }
                    repeat(columns - rowItems.size) {
                        Spacer(modifier = Modifier.weight(1f))
                    }
                }
            }
        }

        Spacer(modifier = Modifier.height(12.dp))
    }
}

@Composable
fun ProductDetailScreen(
    product: StoreProduct?,
    isBusy: Boolean,
    onBack: () -> Unit,
    onAddToCart: (Long, Int) -> Unit,
    onBuyNow: (Long, Int) -> Unit
) {
    if (product == null) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            TextButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Kembali")
                Spacer(modifier = Modifier.width(6.dp))
                Text("Kembali ke Katalog")
            }
            PortalCard(modifier = Modifier.fillMaxWidth()) {
                Text(
                    text = "Produk tidak ditemukan atau tidak tersedia.",
                    style = MaterialTheme.typography.bodyMedium,
                    modifier = Modifier.padding(18.dp)
                )
            }
        }
        return
    }

    val isSoldOut = !product.isInStock
    var quantity by rememberSaveable(product.id) { mutableIntStateOf(1) }
    val safeQuantity = if (isSoldOut) 0 else quantity.coerceIn(1, product.stock)

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        TextButton(
            onClick = onBack,
            modifier = Modifier.testTag("detail_back_button")
        ) {
            Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Kembali")
            Spacer(modifier = Modifier.width(6.dp))
            Text("Kembali")
        }

        PortalCard(modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.fillMaxWidth()) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(260.dp)
                ) {
                    MagnumProductImage(
                        imageKey = product.imageKey,
                        contentDescription = product.name,
                        modifier = Modifier
                            .fillMaxSize()
                            .clip(RoundedCornerShape(topStart = 16.dp, topEnd = 16.dp))
                    )
                    if (product.hasValidPromo) {
                        Surface(
                            shape = RoundedCornerShape(999.dp),
                            color = MagnumGold,
                            modifier = Modifier
                                .align(Alignment.TopStart)
                                .padding(12.dp)
                        ) {
                            Text(
                                text = "${product.promoLabel.ifBlank { "Promo" }} (-${product.promoDiscountPercent}%)",
                                style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
                                color = MagnumObsidian,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                            )
                        }
                    }
                }

                Column(
                    modifier = Modifier.padding(18.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "${product.category} • SKU ${product.sku}",
                            style = MaterialTheme.typography.labelMedium,
                            color = MagnumGoldDark
                        )
                        Surface(
                            shape = RoundedCornerShape(999.dp),
                            color = if (isSoldOut) MaterialTheme.colorScheme.errorContainer else StatusCompletedBg
                        ) {
                            Text(
                                text = if (isSoldOut) "Sold Out" else "Stok Tersedia: ${product.stock}",
                                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
                                color = if (isSoldOut) MaterialTheme.colorScheme.onErrorContainer else StatusCompletedFg,
                                modifier = Modifier
                                    .padding(horizontal = 10.dp, vertical = 4.dp)
                                    .testTag("detail_stock_badge")
                            )
                        }
                    }

                    Text(
                        text = product.name,
                        style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold)
                    )
                    Text(
                        text = "Varian Rasa: ${product.flavorVariant}",
                        style = MaterialTheme.typography.titleSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )

                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Text(
                            text = PortalFormatters.formatCurrencyIdr(product.effectiveUnitPrice),
                            style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold),
                            color = MaterialTheme.colorScheme.primary
                        )
                        if (product.hasValidPromo) {
                            Text(
                                text = PortalFormatters.formatCurrencyIdr(product.unitPrice),
                                style = MaterialTheme.typography.bodyMedium.copy(textDecoration = TextDecoration.LineThrough),
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }

                    Surface(
                        shape = RoundedCornerShape(10.dp),
                        color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.6f),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier.padding(12.dp),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text("Ukuran / Kemasan", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            Text(product.packageSize, style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold))
                        }
                    }

                    Text(
                        text = "Deskripsi Produk",
                        style = MaterialTheme.typography.titleSmall
                    )
                    Text(
                        text = product.description,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )

                    // Quantity Selector
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Jumlah Pembelian", style = MaterialTheme.typography.titleSmall)
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            IconButton(
                                onClick = { if (safeQuantity > 1) quantity = safeQuantity - 1 },
                                enabled = !isSoldOut && safeQuantity > 1,
                                modifier = Modifier
                                    .size(48.dp)
                                    .testTag("detail_qty_minus")
                            ) {
                                Icon(Icons.Filled.Remove, contentDescription = "Kurangi jumlah")
                            }
                            Text(
                                text = safeQuantity.toString(),
                                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                modifier = Modifier
                                    .padding(horizontal = 12.dp)
                                    .testTag("detail_qty_value")
                            )
                            IconButton(
                                onClick = { if (safeQuantity < product.stock) quantity = safeQuantity + 1 },
                                enabled = !isSoldOut && safeQuantity < product.stock,
                                modifier = Modifier
                                    .size(48.dp)
                                    .testTag("detail_qty_plus")
                            ) {
                                Icon(Icons.Filled.Add, contentDescription = "Tambah jumlah")
                            }
                        }
                    }

                    if (isSoldOut) {
                        Surface(
                            shape = RoundedCornerShape(10.dp),
                            color = MaterialTheme.colorScheme.errorContainer,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                text = "Sold Out — Stok produk ini sedang habis dan tombol pembelian dinonaktifkan.",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onErrorContainer,
                                modifier = Modifier.padding(12.dp)
                            )
                        }
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        OutlinedButton(
                            onClick = { onAddToCart(product.id, safeQuantity) },
                            enabled = !isSoldOut && !isBusy,
                            modifier = Modifier
                                .weight(1f)
                                .height(50.dp)
                                .testTag("detail_add_to_cart_button")
                        ) {
                            Icon(Icons.Filled.AddShoppingCart, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(if (isSoldOut) "Sold Out" else "Add to Cart")
                        }
                        Button(
                            onClick = { onBuyNow(product.id, safeQuantity) },
                            enabled = !isSoldOut && !isBusy,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = MagnumGold,
                                contentColor = MagnumObsidian
                            ),
                            modifier = Modifier
                                .weight(1f)
                                .height(50.dp)
                                .testTag("detail_buy_now_button")
                        ) {
                            Icon(Icons.Filled.Bolt, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = if (isSoldOut) "Sold Out" else "Buy Now",
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }
            }
        }
    }
}
