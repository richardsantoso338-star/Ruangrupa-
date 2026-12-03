package com.simplecrm.portal.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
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
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.outlined.Business
import androidx.compose.material.icons.outlined.Campaign
import androidx.compose.material.icons.outlined.NotificationsActive
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.ReceiptLong
import androidx.compose.material.icons.outlined.SupportAgent
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.foundation.background
import com.simplecrm.portal.domain.HomeDashboardData
import com.simplecrm.portal.domain.PortalNotification
import com.simplecrm.portal.ui.PortalFormatters
import com.simplecrm.portal.ui.components.AccountStatusBadge
import com.simplecrm.portal.ui.components.CompanyLogoAvatar
import com.simplecrm.portal.ui.components.EmptyTransactionsState
import com.simplecrm.portal.ui.components.PortalCard
import com.simplecrm.portal.ui.components.TransactionStatusBadge
import com.simplecrm.portal.ui.theme.MonoFontFamily
import com.simplecrm.portal.ui.theme.NavyDark
import com.simplecrm.portal.ui.theme.NavyPrimary

@Composable
fun HomeScreen(
    dashboard: HomeDashboardData?,
    isWideScreen: Boolean,
    onNavigateToTransactions: () -> Unit,
    onNavigateToTransactionDetail: (Long) -> Unit,
    onNavigateToHelp: () -> Unit,
    onNavigateToProfile: () -> Unit,
    onOpenNotifications: () -> Unit,
    onNotificationClick: (PortalNotification) -> Unit
) {
    if (dashboard == null) {
        Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            CircularProgressIndicator()
        }
        return
    }

    val customer = dashboard.customer
    val company = dashboard.company

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        // Hero Greeting Banner
        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .testTag("home_greeting_card"),
            shape = MaterialTheme.shapes.large,
            color = Color.Transparent
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(
                        Brush.linearGradient(listOf(NavyPrimary, NavyDark))
                    )
                    .padding(22.dp)
            ) {
                Column {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.Top
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "Selamat datang kembali,",
                                style = MaterialTheme.typography.bodyMedium,
                                color = Color.White.copy(alpha = 0.82f)
                            )
                            Spacer(modifier = Modifier.height(4.dp))
                            Text(
                                text = "Halo, ${customer.fullName}",
                                style = MaterialTheme.typography.headlineMedium,
                                color = Color.White,
                                modifier = Modifier.testTag("home_greeting_name")
                            )
                        }
                        AccountStatusBadge(status = customer.status)
                    }

                    Spacer(modifier = Modifier.height(14.dp))

                    Row(
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Button(
                            onClick = onNavigateToTransactions,
                            colors = androidx.compose.material3.ButtonDefaults.buttonColors(
                                containerColor = Color.White,
                                contentColor = NavyPrimary
                            ),
                            modifier = Modifier
                                .weight(1f)
                                .testTag("home_to_transactions_button")
                        ) {
                            Icon(
                                imageVector = Icons.Outlined.ReceiptLong,
                                contentDescription = null,
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("My Transactions", maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }

                        OutlinedButton(
                            onClick = onNavigateToHelp,
                            border = BorderStroke(1.dp, Color.White.copy(alpha = 0.65f)),
                            colors = androidx.compose.material3.ButtonDefaults.outlinedButtonColors(
                                contentColor = Color.White
                            ),
                            modifier = Modifier
                                .weight(1f)
                                .testTag("home_to_help_button")
                        ) {
                            Icon(
                                imageVector = Icons.Outlined.SupportAgent,
                                contentDescription = null,
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("Help & Contact", maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                    }
                }
            }
        }

        // Account Summary & Transaction KPI row
        if (isWideScreen) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                AccountSummaryCard(
                    dashboard = dashboard,
                    onProfileClick = onNavigateToProfile,
                    modifier = Modifier.weight(1f)
                )
                TransactionStatsCard(
                    dashboard = dashboard,
                    onTransactionsClick = onNavigateToTransactions,
                    onDetailClick = onNavigateToTransactionDetail,
                    modifier = Modifier.weight(1f)
                )
            }
        } else {
            AccountSummaryCard(
                dashboard = dashboard,
                onProfileClick = onNavigateToProfile,
                modifier = Modifier.fillMaxWidth()
            )
            TransactionStatsCard(
                dashboard = dashboard,
                onTransactionsClick = onNavigateToTransactions,
                onDetailClick = onNavigateToTransactionDetail,
                modifier = Modifier.fillMaxWidth()
            )
        }

        // Latest transaction or empty state
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "Transaksi Terbaru",
                    style = MaterialTheme.typography.titleLarge
                )
                TextButton(onClick = onNavigateToTransactions) {
                    Text("Lihat semua")
                    Spacer(modifier = Modifier.width(4.dp))
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.ArrowForward,
                        contentDescription = null,
                        modifier = Modifier.size(16.dp)
                    )
                }
            }

            val latest = dashboard.latestTransaction
            if (latest == null) {
                EmptyTransactionsState(
                    title = "Belum ada transaksi",
                    subtitle = "Transaksi Anda akan tampil di sini setelah dicatat oleh perusahaan.",
                    actionLabel = "Hubungi Perusahaan",
                    onActionClick = onNavigateToHelp,
                    modifier = Modifier.testTag("home_empty_transactions")
                )
            } else {
                PortalCard(
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("home_latest_transaction_card"),
                    onClick = { onNavigateToTransactionDetail(latest.id) }
                ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = latest.transactionNumber,
                                style = MaterialTheme.typography.titleMedium.copy(fontFamily = MonoFontFamily),
                                color = MaterialTheme.colorScheme.primary
                            )
                            TransactionStatusBadge(status = latest.status)
                        }
                        Spacer(modifier = Modifier.height(8.dp))
                        val productLabel = if (latest.additionalItemsCount > 0) {
                            "${latest.primaryProductName} (+${latest.additionalItemsCount} item)"
                        } else {
                            latest.primaryProductName
                        }
                        Text(
                            text = productLabel,
                            style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.Medium)
                        )
                        Spacer(modifier = Modifier.height(8.dp))
                        HorizontalDivider(color = MaterialTheme.colorScheme.outline)
                        Spacer(modifier = Modifier.height(8.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "${PortalFormatters.formatDate(latest.transactionDate)} • ${latest.totalQuantity} item",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                            Text(
                                text = PortalFormatters.formatCurrencyIdr(latest.totalAmount),
                                style = MaterialTheme.typography.titleMedium.copy(
                                    fontFamily = MonoFontFamily,
                                    fontWeight = FontWeight.Bold
                                ),
                                color = MaterialTheme.colorScheme.onSurface
                            )
                        }
                    }
                }
            }
        }

        // Company info & latest announcement + Recent notifications
        if (isWideScreen) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                CompanyInfoAndNewsCard(
                    dashboard = dashboard,
                    onHelpClick = onNavigateToHelp,
                    modifier = Modifier.weight(1f)
                )
                RecentNotificationsCard(
                    dashboard = dashboard,
                    onOpenAll = onOpenNotifications,
                    onNotificationClick = onNotificationClick,
                    modifier = Modifier.weight(1f)
                )
            }
        } else {
            CompanyInfoAndNewsCard(
                dashboard = dashboard,
                onHelpClick = onNavigateToHelp,
                modifier = Modifier.fillMaxWidth()
            )
            RecentNotificationsCard(
                dashboard = dashboard,
                onOpenAll = onOpenNotifications,
                onNotificationClick = onNotificationClick,
                modifier = Modifier.fillMaxWidth()
            )
        }

        Spacer(modifier = Modifier.height(12.dp))
    }
}

@Composable
private fun AccountSummaryCard(
    dashboard: HomeDashboardData,
    onProfileClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val customer = dashboard.customer
    PortalCard(modifier = modifier) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        imageVector = Icons.Outlined.Person,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.primary
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Ringkasan Akun", style = MaterialTheme.typography.titleMedium)
                }
                TextButton(onClick = onProfileClick) {
                    Text("Kelola")
                }
            }
            Spacer(modifier = Modifier.height(8.dp))
            SummaryRow("Email", customer.email)
            SummaryRow("Telepon", customer.phone)
            SummaryRow("Terdaftar", PortalFormatters.formatDate(customer.registeredAt))
            SummaryRow("Perusahaan", dashboard.company.name)
        }
    }
}

@Composable
private fun TransactionStatsCard(
    dashboard: HomeDashboardData,
    onTransactionsClick: () -> Unit,
    onDetailClick: (Long) -> Unit,
    modifier: Modifier = Modifier
) {
    PortalCard(modifier = modifier) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        imageVector = Icons.Outlined.ReceiptLong,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.secondary
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Aktivitas Transaksi", style = MaterialTheme.typography.titleMedium)
                }
                TextButton(onClick = onTransactionsClick) {
                    Text("Detail")
                }
            }
            Spacer(modifier = Modifier.height(10.dp))
            Text(
                text = dashboard.totalTransactionsCount.toString(),
                style = MaterialTheme.typography.headlineLarge.copy(fontFamily = MonoFontFamily),
                color = MaterialTheme.colorScheme.primary,
                modifier = Modifier.testTag("home_transaction_count")
            )
            Text(
                text = "Total transaksi tercatat pada akun Anda",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Spacer(modifier = Modifier.height(12.dp))
            val latest = dashboard.latestTransaction
            if (latest != null) {
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = MaterialTheme.colorScheme.surfaceVariant,
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(10.dp))
                        .clickable { onDetailClick(latest.id) }
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column {
                            Text(
                                text = "Status Terbaru",
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                            Text(
                                text = latest.transactionNumber,
                                style = MaterialTheme.typography.labelLarge.copy(fontFamily = MonoFontFamily)
                            )
                        }
                        TransactionStatusBadge(status = latest.status)
                    }
                }
            } else {
                Text(
                    text = "Status transaksi terbaru belum tersedia.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
    }
}

@Composable
private fun CompanyInfoAndNewsCard(
    dashboard: HomeDashboardData,
    onHelpClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val company = dashboard.company
    PortalCard(modifier = modifier) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                CompanyLogoAvatar(size = 40.dp)
                Spacer(modifier = Modifier.width(12.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = company.name,
                        style = MaterialTheme.typography.titleMedium
                    )
                    Text(
                        text = company.operatingHours,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
            Spacer(modifier = Modifier.height(12.dp))
            Surface(
                shape = RoundedCornerShape(10.dp),
                color = MaterialTheme.colorScheme.secondaryContainer.copy(alpha = 0.55f),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(12.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            imageVector = Icons.Outlined.Campaign,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.secondary,
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = "Informasi Terbaru",
                            style = MaterialTheme.typography.labelLarge,
                            color = MaterialTheme.colorScheme.onSecondaryContainer
                        )
                    }
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(
                        text = company.latestAnnouncement,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                }
            }
            Spacer(modifier = Modifier.height(10.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(
                    imageVector = Icons.Outlined.Business,
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.size(16.dp)
                )
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = "${company.email} • ${company.phone}",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.weight(1f)
                )
                TextButton(onClick = onHelpClick) {
                    Text("Kontak")
                }
            }
        }
    }
}

@Composable
private fun RecentNotificationsCard(
    dashboard: HomeDashboardData,
    onOpenAll: () -> Unit,
    onNotificationClick: (PortalNotification) -> Unit,
    modifier: Modifier = Modifier
) {
    PortalCard(modifier = modifier) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        imageVector = Icons.Outlined.NotificationsActive,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.primary
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Notifikasi Terbaru", style = MaterialTheme.typography.titleMedium)
                    if (dashboard.unreadNotificationsCount > 0) {
                        Spacer(modifier = Modifier.width(8.dp))
                        Surface(
                            shape = RoundedCornerShape(999.dp),
                            color = MaterialTheme.colorScheme.primary
                        ) {
                            Text(
                                text = "${dashboard.unreadNotificationsCount} baru",
                                style = MaterialTheme.typography.labelSmall,
                                color = Color.White,
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp)
                            )
                        }
                    }
                }
                TextButton(onClick = onOpenAll) {
                    Text("Semua")
                }
            }

            Spacer(modifier = Modifier.height(8.dp))
            if (dashboard.recentNotifications.isEmpty()) {
                Text(
                    text = "Belum ada notifikasi baru.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            } else {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    dashboard.recentNotifications.forEach { notif ->
                        Surface(
                            shape = RoundedCornerShape(10.dp),
                            color = if (notif.isRead) {
                                MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.45f)
                            } else {
                                MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.4f)
                            },
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(10.dp))
                                .clickable { onNotificationClick(notif) }
                        ) {
                            Column(modifier = Modifier.padding(10.dp)) {
                                Text(
                                    text = notif.title,
                                    style = MaterialTheme.typography.labelLarge,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = notif.message,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SummaryRow(label: String, value: String) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 4.dp),
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Spacer(modifier = Modifier.width(12.dp))
        Text(
            text = value,
            style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.Medium),
            color = MaterialTheme.colorScheme.onSurface,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}
