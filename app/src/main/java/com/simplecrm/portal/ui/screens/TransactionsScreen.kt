package com.simplecrm.portal.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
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
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.outlined.CalendarToday
import androidx.compose.material.icons.outlined.SwapVert
import androidx.compose.material.icons.outlined.Visibility
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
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
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.simplecrm.portal.data.local.TransactionStatus
import com.simplecrm.portal.domain.DateRangeFilter
import com.simplecrm.portal.domain.PortalTransactionDetail
import com.simplecrm.portal.domain.PortalTransactionSummary
import com.simplecrm.portal.ui.PortalFormatters
import com.simplecrm.portal.ui.TransactionsUiState
import com.simplecrm.portal.ui.components.EmptyTransactionsState
import com.simplecrm.portal.ui.components.PortalCard
import com.simplecrm.portal.ui.components.TransactionStatusBadge
import com.simplecrm.portal.ui.theme.MonoFontFamily

@Composable
fun TransactionsScreen(
    uiState: TransactionsUiState,
    isWideScreen: Boolean,
    onSearchChange: (String) -> Unit,
    onStatusFilterChange: (TransactionStatus?) -> Unit,
    onDateRangeChange: (DateRangeFilter) -> Unit,
    onToggleSortOrder: () -> Unit,
    onPageChange: (Int) -> Unit,
    onResetFilters: () -> Unit,
    onOpenDetail: (Long) -> Unit,
    onCloseDetail: () -> Unit
) {
    val filter = uiState.filter
    val paginated = uiState.paginated
    var showDateMenu by remember { mutableStateOf(false) }

    if (uiState.isLoadingDetail || uiState.selectedDetail != null || uiState.detailError != null) {
        TransactionDetailDialog(
            detail = uiState.selectedDetail,
            isLoading = uiState.isLoadingDetail,
            error = uiState.detailError,
            onDismiss = onCloseDetail
        )
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Text(
            text = "My Transactions",
            style = MaterialTheme.typography.headlineMedium
        )
        Text(
            text = "Pantau riwayat transaksi resmi Anda secara real-time.",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )

        // Search & Filter Controls
        PortalCard(modifier = Modifier.fillMaxWidth()) {
            Column(
                modifier = Modifier.padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                OutlinedTextField(
                    value = filter.searchQuery,
                    onValueChange = onSearchChange,
                    placeholder = { Text("Cari nomor transaksi atau produk...") },
                    leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null) },
                    trailingIcon = {
                        if (filter.searchQuery.isNotEmpty()) {
                            IconButton(onClick = { onSearchChange("") }) {
                                Icon(Icons.Filled.Close, contentDescription = "Hapus pencarian")
                            }
                        }
                    },
                    singleLine = true,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("tx_search_input")
                )

                // Status chips
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    FilterChip(
                        selected = filter.status == null,
                        onClick = { onStatusFilterChange(null) },
                        label = { Text("Semua") },
                        modifier = Modifier.testTag("tx_filter_all")
                    )
                    TransactionStatus.entries.forEach { status ->
                        FilterChip(
                            selected = filter.status == status,
                            onClick = {
                                onStatusFilterChange(if (filter.status == status) null else status)
                            },
                            label = { Text(status.label) },
                            modifier = Modifier.testTag("tx_filter_${status.name.lowercase()}")
                        )
                    }
                }

                // Date filter + Date sort
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box {
                        OutlinedButton(
                            onClick = { showDateMenu = true },
                            modifier = Modifier.testTag("tx_date_filter_button")
                        ) {
                            Icon(
                                imageVector = Icons.Outlined.CalendarToday,
                                contentDescription = null,
                                modifier = Modifier.size(16.dp)
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(filter.dateRange.label)
                        }
                        DropdownMenu(
                            expanded = showDateMenu,
                            onDismissRequest = { showDateMenu = false }
                        ) {
                            DateRangeFilter.entries.forEach { range ->
                                DropdownMenuItem(
                                    text = { Text(range.label) },
                                    onClick = {
                                        showDateMenu = false
                                        onDateRangeChange(range)
                                    }
                                )
                            }
                        }
                    }

                    OutlinedButton(
                        onClick = onToggleSortOrder,
                        modifier = Modifier.testTag("tx_sort_button")
                    ) {
                        Icon(
                            imageVector = Icons.Outlined.SwapVert,
                            contentDescription = null,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(if (filter.sortAscending) "Terlama" else "Terbaru")
                    }
                }
            }
        }

        // Results
        if (paginated.totalAllCount == 0) {
            EmptyTransactionsState(
                title = "Belum ada transaksi",
                subtitle = "Anda belum memiliki transaksi yang tercatat pada sistem.",
                modifier = Modifier.testTag("tx_empty_state")
            )
        } else if (paginated.items.isEmpty()) {
            EmptyTransactionsState(
                title = "Transaksi tidak ditemukan",
                subtitle = "Tidak ada transaksi yang cocok dengan kata kunci atau filter yang dipilih.",
                actionLabel = "Reset Filter",
                onActionClick = onResetFilters,
                modifier = Modifier.testTag("tx_filtered_empty_state")
            )
        } else {
            Text(
                text = "Menampilkan ${paginated.items.size} dari ${paginated.totalFilteredCount} transaksi",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

            if (isWideScreen) {
                ResponsiveTransactionTable(
                    items = paginated.items,
                    onOpenDetail = onOpenDetail
                )
            } else {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    paginated.items.forEach { item ->
                        TransactionMobileCard(
                            item = item,
                            onOpenDetail = { onOpenDetail(item.id) }
                        )
                    }
                }
            }

            // Pagination Bar
            if (paginated.totalPages > 1 || paginated.totalFilteredCount > 0) {
                PortalCard(modifier = Modifier.fillMaxWidth()) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 14.dp, vertical = 10.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        OutlinedButton(
                            onClick = { onPageChange(paginated.currentPage - 1) },
                            enabled = paginated.currentPage > 1,
                            modifier = Modifier.testTag("tx_prev_page_button")
                        ) {
                            Icon(Icons.AutoMirrored.Filled.KeyboardArrowLeft, contentDescription = "Sebelumnya")
                            Text("Prev")
                        }

                        Text(
                            text = "Halaman ${paginated.currentPage} / ${paginated.totalPages}",
                            style = MaterialTheme.typography.labelLarge,
                            modifier = Modifier.testTag("tx_pagination_label")
                        )

                        OutlinedButton(
                            onClick = { onPageChange(paginated.currentPage + 1) },
                            enabled = paginated.currentPage < paginated.totalPages,
                            modifier = Modifier.testTag("tx_next_page_button")
                        ) {
                            Text("Next")
                            Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, contentDescription = "Berikutnya")
                        }
                    }
                }
            }
        }

        Spacer(modifier = Modifier.height(12.dp))
    }
}

@Composable
private fun ResponsiveTransactionTable(
    items: List<PortalTransactionSummary>,
    onOpenDetail: (Long) -> Unit
) {
    PortalCard(modifier = Modifier.fillMaxWidth()) {
        Column(modifier = Modifier.fillMaxWidth()) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(MaterialTheme.colorScheme.surfaceVariant)
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("No. Transaksi", style = MaterialTheme.typography.labelMedium, modifier = Modifier.weight(1.1f))
                Text("Tanggal", style = MaterialTheme.typography.labelMedium, modifier = Modifier.weight(0.9f))
                Text("Produk / Layanan", style = MaterialTheme.typography.labelMedium, modifier = Modifier.weight(1.4f))
                Text("Jml", style = MaterialTheme.typography.labelMedium, modifier = Modifier.weight(0.45f), textAlign = TextAlign.Center)
                Text("Total", style = MaterialTheme.typography.labelMedium, modifier = Modifier.weight(0.95f), textAlign = TextAlign.End)
                Text("Status", style = MaterialTheme.typography.labelMedium, modifier = Modifier.weight(0.9f), textAlign = TextAlign.Center)
                Text("Aksi", style = MaterialTheme.typography.labelMedium, modifier = Modifier.weight(0.7f), textAlign = TextAlign.End)
            }
            items.forEachIndexed { idx, item ->
                if (idx > 0) {
                    HorizontalDivider(color = MaterialTheme.colorScheme.outline)
                }
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 12.dp)
                        .testTag("tx_row_${item.id}"),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = item.transactionNumber,
                        style = MaterialTheme.typography.bodySmall.copy(
                            fontFamily = MonoFontFamily,
                            fontWeight = FontWeight.SemiBold
                        ),
                        color = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.weight(1.1f)
                    )
                    Text(
                        text = PortalFormatters.formatDate(item.transactionDate),
                        style = MaterialTheme.typography.bodySmall,
                        modifier = Modifier.weight(0.9f)
                    )
                    val productText = if (item.additionalItemsCount > 0) {
                        "${item.primaryProductName} (+${item.additionalItemsCount})"
                    } else {
                        item.primaryProductName
                    }
                    Text(
                        text = productText,
                        style = MaterialTheme.typography.bodySmall,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1.4f)
                    )
                    Text(
                        text = "${item.totalQuantity}",
                        style = MaterialTheme.typography.bodySmall,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.weight(0.45f)
                    )
                    Text(
                        text = PortalFormatters.formatCurrencyIdr(item.totalAmount),
                        style = MaterialTheme.typography.bodySmall.copy(
                            fontFamily = MonoFontFamily,
                            fontWeight = FontWeight.SemiBold
                        ),
                        textAlign = TextAlign.End,
                        modifier = Modifier.weight(0.95f)
                    )
                    Box(
                        modifier = Modifier.weight(0.9f),
                        contentAlignment = Alignment.Center
                    ) {
                        TransactionStatusBadge(status = item.status)
                    }
                    Box(
                        modifier = Modifier.weight(0.7f),
                        contentAlignment = Alignment.CenterEnd
                    ) {
                        TextButton(
                            onClick = { onOpenDetail(item.id) },
                            modifier = Modifier.testTag("tx_detail_btn_${item.id}")
                        ) {
                            Text("Detail")
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun TransactionMobileCard(
    item: PortalTransactionSummary,
    onOpenDetail: () -> Unit
) {
    PortalCard(
        modifier = Modifier
            .fillMaxWidth()
            .testTag("tx_card_${item.id}"),
        onClick = onOpenDetail
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = item.transactionNumber,
                    style = MaterialTheme.typography.titleMedium.copy(fontFamily = MonoFontFamily),
                    color = MaterialTheme.colorScheme.primary
                )
                TransactionStatusBadge(status = item.status)
            }
            Spacer(modifier = Modifier.height(8.dp))
            val productText = if (item.additionalItemsCount > 0) {
                "${item.primaryProductName} (+${item.additionalItemsCount} item)"
            } else {
                item.primaryProductName
            }
            Text(
                text = productText,
                style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.Medium),
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )
            Spacer(modifier = Modifier.height(6.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text(
                    text = PortalFormatters.formatDate(item.transactionDate),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Text(
                    text = "Jumlah: ${item.totalQuantity}",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            Spacer(modifier = Modifier.height(10.dp))
            HorizontalDivider(color = MaterialTheme.colorScheme.outline)
            Spacer(modifier = Modifier.height(8.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Text(
                        text = "Total Transaksi",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Text(
                        text = PortalFormatters.formatCurrencyIdr(item.totalAmount),
                        style = MaterialTheme.typography.titleMedium.copy(
                            fontFamily = MonoFontFamily,
                            fontWeight = FontWeight.Bold
                        )
                    )
                }
                OutlinedButton(
                    onClick = onOpenDetail,
                    modifier = Modifier.testTag("tx_detail_btn_${item.id}")
                ) {
                    Icon(
                        imageVector = Icons.Outlined.Visibility,
                        contentDescription = null,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text("Lihat Detail")
                }
            }
        }
    }
}

@Composable
fun TransactionDetailDialog(
    detail: PortalTransactionDetail?,
    isLoading: Boolean,
    error: String?,
    onDismiss: () -> Unit
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = detail?.transactionNumber ?: "Detail Transaksi",
                    style = MaterialTheme.typography.titleLarge.copy(
                        fontFamily = if (detail != null) MonoFontFamily else MaterialTheme.typography.titleLarge.fontFamily
                    )
                )
                detail?.let { TransactionStatusBadge(status = it.status) }
            }
        },
        text = {
            when {
                isLoading -> {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(120.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        CircularProgressIndicator()
                    }
                }
                error != null -> {
                    Text(
                        text = error,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.error
                    )
                }
                detail != null -> {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .verticalScroll(rememberScrollState()),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Text(
                            text = "Tanggal: ${PortalFormatters.formatDateTime(detail.transactionDate)}",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )

                        HorizontalDivider(color = MaterialTheme.colorScheme.outline)
                        Text(
                            text = "Rincian Produk / Layanan",
                            style = MaterialTheme.typography.titleSmall
                        )

                        detail.items.forEach { line ->
                            Surface(
                                shape = RoundedCornerShape(10.dp),
                                color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.6f),
                                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Column(modifier = Modifier.padding(10.dp)) {
                                    Text(
                                        text = line.productName,
                                        style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold)
                                    )
                                    Spacer(modifier = Modifier.height(4.dp))
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween
                                    ) {
                                        Text(
                                            text = "${line.quantity} x ${PortalFormatters.formatCurrencyIdr(line.unitPrice)}",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                        Text(
                                            text = PortalFormatters.formatCurrencyIdr(line.lineTotal),
                                            style = MaterialTheme.typography.bodySmall.copy(
                                                fontFamily = MonoFontFamily,
                                                fontWeight = FontWeight.SemiBold
                                            )
                                        )
                                    }
                                }
                            }
                        }

                        HorizontalDivider(color = MaterialTheme.colorScheme.outline)
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text("Total Transaksi", style = MaterialTheme.typography.titleMedium)
                            Text(
                                text = PortalFormatters.formatCurrencyIdr(detail.totalAmount),
                                style = MaterialTheme.typography.titleMedium.copy(
                                    fontFamily = MonoFontFamily,
                                    fontWeight = FontWeight.Bold
                                ),
                                color = MaterialTheme.colorScheme.primary
                            )
                        }

                        if (!detail.customerNotes.isNullOrBlank()) {
                            Surface(
                                shape = RoundedCornerShape(10.dp),
                                color = MaterialTheme.colorScheme.secondaryContainer.copy(alpha = 0.5f),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Column(modifier = Modifier.padding(10.dp)) {
                                    Text(
                                        text = "Catatan untuk Pelanggan",
                                        style = MaterialTheme.typography.labelLarge,
                                        color = MaterialTheme.colorScheme.onSecondaryContainer
                                    )
                                    Spacer(modifier = Modifier.height(4.dp))
                                    Text(
                                        text = detail.customerNotes,
                                        style = MaterialTheme.typography.bodySmall
                                    )
                                }
                            }
                        }
                    }
                }
            }
        },
        confirmButton = {
            TextButton(
                onClick = onDismiss,
                modifier = Modifier.testTag("close_tx_detail_button")
            ) {
                Text("Tutup")
            }
        }
    )
}
