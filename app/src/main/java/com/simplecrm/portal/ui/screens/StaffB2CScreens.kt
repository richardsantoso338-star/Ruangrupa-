package com.simplecrm.portal.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AddComment
import androidx.compose.material.icons.filled.Analytics
import androidx.compose.material.icons.filled.Badge
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.simplecrm.portal.domain.B2bDashboardMetrics
import com.simplecrm.portal.domain.B2cCustomerProfileRecord
import com.simplecrm.portal.domain.B2cCustomerSegment
import com.simplecrm.portal.domain.B2cDashboardMetrics
import com.simplecrm.portal.domain.LoyaltyTier
import com.simplecrm.portal.ui.PortalFormatters
import com.simplecrm.portal.ui.components.PortalCard
import com.simplecrm.portal.ui.theme.MonoFontFamily

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun StaffB2cDashboardSection(
    isAdmin: Boolean,
    metrics: B2cDashboardMetrics,
    b2bMetrics: B2bDashboardMetrics
) {
    var expandedAnalytics by rememberSaveable { mutableStateOf(false) }

    if (isAdmin) {
        PortalCard(modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    text = "Ringkasan Gabungan Admin (B2C + B2B)",
                    style = MaterialTheme.typography.titleMedium,
                    color = MaterialTheme.colorScheme.primary
                )
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    MetricPill("Pelanggan B2C", metrics.totalCustomers.toString(), Modifier.weight(1f))
                    MetricPill("Prospek B2B", b2bMetrics.totalActiveProspects.toString(), Modifier.weight(1f))
                    MetricPill("Customer B2B", b2bMetrics.totalActiveCustomers.toString(), Modifier.weight(1f))
                }
                Text(
                    text = "Omzet B2C Lunas: ${PortalFormatters.formatCurrencyIdr(metrics.totalSalesIdr)} • Pipeline B2B: ${PortalFormatters.formatCurrencyIdr(b2bMetrics.pipelineEstimatedValueIdr)}",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
    }

    PortalCard(modifier = Modifier.fillMaxWidth()) {
        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Filled.Analytics, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("B2C Dashboard & Loyalty", style = MaterialTheme.typography.titleMedium)
                }
                TextButton(
                    onClick = { expandedAnalytics = !expandedAnalytics },
                    modifier = Modifier.testTag("b2c_toggle_analytics_button")
                ) {
                    Text(if (expandedAnalytics) "Tutup Analitik" else "Analitik & Laporan")
                }
            }

            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                MetricPill("Penjualan Lunas", PortalFormatters.formatCurrencyIdr(metrics.totalSalesIdr), Modifier.weight(1f))
                MetricPill("Rata-rata Order", PortalFormatters.formatCurrencyIdr(metrics.averageOrderValueIdr), Modifier.weight(1f))
            }
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                MetricPill("Baru (30h)", metrics.newCustomers30d.toString(), Modifier.weight(1f))
                MetricPill("Aktif", metrics.activeCustomersCount.toString(), Modifier.weight(1f))
                MetricPill("Belum Repeat", metrics.singleOrderOrNoRepeatCount.toString(), Modifier.weight(1f))
            }

            HorizontalDivider()
            Text("Distribusi Loyalty Level", style = MaterialTheme.typography.labelLarge)
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                LoyaltyBadgeCount("Member Baru", metrics.memberBaruCount, Color(0xFF64748B))
                LoyaltyBadgeCount("Bronze", metrics.bronzeCount, Color(0xFFB45309))
                LoyaltyBadgeCount("Silver", metrics.silverCount, Color(0xFF475569))
                LoyaltyBadgeCount("Gold", metrics.goldCount, Color(0xFFD97706))
            }

            if (expandedAnalytics) {
                HorizontalDivider()
                Text("Segmentasi Pelanggan B2C", style = MaterialTheme.typography.labelLarge)
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    B2cCustomerSegment.entries.forEach { seg ->
                        val count = metrics.segmentCounts[seg] ?: 0
                        Surface(
                            shape = RoundedCornerShape(8.dp),
                            color = MaterialTheme.colorScheme.secondaryContainer.copy(alpha = 0.6f)
                        ) {
                            Text(
                                text = "${seg.label}: $count",
                                style = MaterialTheme.typography.labelSmall,
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                            )
                        }
                    }
                }
                if (metrics.topProducts.isNotEmpty()) {
                    Text("Produk Terlaris B2C", style = MaterialTheme.typography.labelLarge)
                    metrics.topProducts.forEach { prod ->
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(prod.productName, style = MaterialTheme.typography.bodySmall, modifier = Modifier.weight(1f))
                            Text(
                                "${prod.quantityPurchased} pcs • ${PortalFormatters.formatCurrencyIdr(prod.spendIdr)}",
                                style = MaterialTheme.typography.bodySmall.copy(fontFamily = MonoFontFamily)
                            )
                        }
                    }
                }
                if (metrics.topCities.isNotEmpty()) {
                    Text("Sebaran Kota Pelanggan", style = MaterialTheme.typography.labelLarge)
                    metrics.topCities.forEach { city ->
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text("${city.city} (${city.customerCount})", style = MaterialTheme.typography.bodySmall)
                            Text(
                                PortalFormatters.formatCurrencyIdr(city.salesIdr),
                                style = MaterialTheme.typography.bodySmall.copy(fontFamily = MonoFontFamily)
                            )
                        }
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun StaffB2cCustomersDirectorySection(
    profiles: List<B2cCustomerProfileRecord>,
    isBusy: Boolean,
    onUpdateB2cProfile: (Long, String, String, String, String, String) -> Unit,
    onAddB2cActivity: (Long, String, String, String, String, Int?) -> Unit,
    onToggleB2cFollowUp: (Long, Boolean) -> Unit
) {
    var searchQuery by rememberSaveable { mutableStateOf("") }
    var selectedTier by remember { mutableStateOf<LoyaltyTier?>(null) }
    var selectedSegment by remember { mutableStateOf<B2cCustomerSegment?>(null) }
    var activeProfileId by remember { mutableStateOf<Long?>(null) }

    val activeProfile = profiles.firstOrNull { it.customerId == activeProfileId }
    if (activeProfile != null) {
        B2cCustomerProfileDialog(
            profile = activeProfile,
            isBusy = isBusy,
            onDismiss = { activeProfileId = null },
            onSaveProfile = { wa, city, cat, status, notes ->
                onUpdateB2cProfile(activeProfile.customerId, wa, city, cat, status, notes)
            },
            onAddActivity = { type, channel, title, desc, days ->
                onAddB2cActivity(activeProfile.customerId, type, channel, title, desc, days)
            },
            onToggleFollowUp = onToggleB2cFollowUp
        )
    }

    val filtered = remember(profiles, searchQuery, selectedTier, selectedSegment) {
        val q = searchQuery.trim().lowercase()
        profiles.filter { p ->
            val matchQ = q.isEmpty() ||
                p.fullName.lowercase().contains(q) ||
                p.email.lowercase().contains(q) ||
                p.phone.lowercase().contains(q) ||
                p.customerCode.lowercase().contains(q) ||
                p.city.lowercase().contains(q)
            val matchTier = selectedTier == null || p.loyaltyTier == selectedTier
            val matchSeg = selectedSegment == null || p.segment == selectedSegment
            matchQ && matchTier && matchSeg
        }
    }

    Text("B2C Customers Database (${filtered.size})", style = MaterialTheme.typography.titleLarge)

    OutlinedTextField(
        value = searchQuery,
        onValueChange = { searchQuery = it },
        leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null) },
        label = { Text("Cari nama, email, telepon, kota, atau ID CUST-B2C...") },
        singleLine = true,
        modifier = Modifier.fillMaxWidth().testTag("b2c_customer_search_input")
    )

    FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
        FilterChip(
            selected = selectedTier == null,
            onClick = { selectedTier = null },
            label = { Text("Semua Level") }
        )
        LoyaltyTier.entries.forEach { tier ->
            FilterChip(
                selected = selectedTier == tier,
                onClick = { selectedTier = if (selectedTier == tier) null else tier },
                label = { Text(tier.label) }
            )
        }
    }

    FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
        FilterChip(
            selected = selectedSegment == null,
            onClick = { selectedSegment = null },
            label = { Text("Semua Segmen") }
        )
        B2cCustomerSegment.entries.forEach { seg ->
            FilterChip(
                selected = selectedSegment == seg,
                onClick = { selectedSegment = if (selectedSegment == seg) null else seg },
                label = { Text(seg.label) }
            )
        }
    }

    if (filtered.isEmpty()) {
        PortalCard(modifier = Modifier.fillMaxWidth()) {
            Text(
                text = "Belum ada pelanggan B2C yang sesuai filter. Pelanggan otomatis tercatat saat checkout di Magnum Store.",
                style = MaterialTheme.typography.bodyMedium,
                modifier = Modifier.padding(16.dp)
            )
        }
    } else {
        filtered.forEach { profile ->
            PortalCard(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = profile.customerCode,
                                style = MaterialTheme.typography.labelSmall.copy(fontFamily = MonoFontFamily),
                                color = MaterialTheme.colorScheme.primary
                            )
                            Text(profile.fullName, style = MaterialTheme.typography.titleMedium)
                            Text(
                                text = "${profile.email.ifBlank { "-" }} • ${profile.phone}",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                        LoyaltyPill(profile.loyaltyTier)
                    }
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "Order Lunas: ${profile.paidOrderCount} • Total: ${PortalFormatters.formatCurrencyIdr(profile.totalSpendIdr)}",
                            style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.Medium)
                        )
                        Surface(
                            shape = RoundedCornerShape(999.dp),
                            color = MaterialTheme.colorScheme.secondaryContainer
                        ) {
                            Text(
                                text = profile.segment.label,
                                style = MaterialTheme.typography.labelSmall,
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                            )
                        }
                    }
                    if (profile.city.isNotBlank()) {
                        Text(
                            text = "Kota: ${profile.city} • Favorit: ${profile.favoriteProduct}",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    OutlinedButton(
                        onClick = { activeProfileId = profile.customerId },
                        modifier = Modifier.testTag("b2c_open_profile_${profile.customerId}")
                    ) {
                        Icon(Icons.Filled.Badge, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Buka Profil & Loyalty")
                    }
                }
            }
        }
    }
}

@Composable
private fun B2cCustomerProfileDialog(
    profile: B2cCustomerProfileRecord,
    isBusy: Boolean,
    onDismiss: () -> Unit,
    onSaveProfile: (String, String, String, String, String) -> Unit,
    onAddActivity: (String, String, String, String, Int?) -> Unit,
    onToggleFollowUp: (Long, Boolean) -> Unit
) {
    var whatsapp by remember(profile.customerId) { mutableStateOf(profile.whatsapp) }
    var city by remember(profile.customerId) { mutableStateOf(profile.city) }
    var category by remember(profile.customerId) { mutableStateOf(profile.category) }
    var crmStatus by remember(profile.customerId) { mutableStateOf(profile.crmStatus) }
    var notes by remember(profile.customerId) { mutableStateOf(profile.internalNotes) }

    var showAddActivity by remember { mutableStateOf(false) }
    var actType by remember { mutableStateOf("Follow-up") }
    var actChannel by remember { mutableStateOf("WhatsApp") }
    var actTitle by remember { mutableStateOf("") }
    var actDesc by remember { mutableStateOf("") }
    var actDays by remember { mutableStateOf("3") }

    if (showAddActivity) {
        AlertDialog(
            onDismissRequest = { showAddActivity = false },
            title = { Text("Tambah Aktivitas / Follow-up B2C") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf("Follow-up", "Communication", "Note").forEach { t ->
                            FilterChip(selected = actType == t, onClick = { actType = t }, label = { Text(t) })
                        }
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf("WhatsApp", "Email", "Phone").forEach { c ->
                            FilterChip(selected = actChannel == c, onClick = { actChannel = c }, label = { Text(c) })
                        }
                    }
                    OutlinedTextField(
                        value = actTitle,
                        onValueChange = { actTitle = it },
                        label = { Text("Judul / Ringkasan") },
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = actDesc,
                        onValueChange = { actDesc = it },
                        label = { Text("Detail Komunikasi") },
                        minLines = 2,
                        modifier = Modifier.fillMaxWidth()
                    )
                    if (actType == "Follow-up") {
                        OutlinedTextField(
                            value = actDays,
                            onValueChange = { actDays = it.filter { ch -> ch.isDigit() } },
                            label = { Text("Jadwal Follow-up (hari ke depan)") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }
            },
            confirmButton = {
                Button(onClick = {
                    val days = if (actType == "Follow-up") actDays.toIntOrNull() ?: 3 else null
                    onAddActivity(actType, actChannel, actTitle, actDesc, days)
                    showAddActivity = false
                    actTitle = ""
                    actDesc = ""
                }) { Text("Simpan") }
            },
            dismissButton = {
                TextButton(onClick = { showAddActivity = false }) { Text("Batal") }
            }
        )
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            modifier = Modifier
                .fillMaxWidth(0.95f)
                .padding(12.dp),
            shape = RoundedCornerShape(16.dp),
            color = MaterialTheme.colorScheme.surface
        ) {
            Column(
                modifier = Modifier
                    .verticalScroll(rememberScrollState())
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = profile.customerCode,
                            style = MaterialTheme.typography.labelSmall.copy(fontFamily = MonoFontFamily),
                            color = MaterialTheme.colorScheme.primary
                        )
                        Text(profile.fullName, style = MaterialTheme.typography.titleLarge)
                    }
                    IconButton(onClick = onDismiss) {
                        Icon(Icons.Filled.Close, contentDescription = "Tutup profil")
                    }
                }

                // Loyalty Progress Card
                PortalCard(modifier = Modifier.fillMaxWidth()) {
                    Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            LoyaltyPill(profile.loyaltyTier)
                            Text(
                                text = "${profile.paidOrderCount} Transaksi Berhasil",
                                style = MaterialTheme.typography.labelMedium
                            )
                        }
                        LinearProgressIndicator(
                            progress = { profile.nextTierProgressFraction },
                            modifier = Modifier.fillMaxWidth().height(8.dp)
                        )
                        val nextLabel = profile.loyaltyTier.nextTierLabel
                        Text(
                            text = if (nextLabel != null) {
                                "Butuh ${profile.ordersNeededForNextTier} transaksi lagi untuk naik ke level $nextLabel"
                            } else {
                                "Sudah mencapai level loyalty tertinggi (Gold)!"
                            },
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }

                // Purchase Summary
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    MetricPill("Total Belanja", PortalFormatters.formatCurrencyIdr(profile.totalSpendIdr), Modifier.weight(1f))
                    MetricPill("AOV", PortalFormatters.formatCurrencyIdr(profile.averageOrderValueIdr), Modifier.weight(1f))
                }
                Text(
                    text = "Produk dibeli: ${profile.totalItemsPurchased} pcs • Favorit: ${profile.favoriteProduct}",
                    style = MaterialTheme.typography.bodySmall
                )
                Text(
                    text = "Email: ${profile.email.ifBlank { "-" }} • Alamat: ${profile.address.ifBlank { "-" }}",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                // Editable CRM fields
                HorizontalDivider()
                Text("Kelola Informasi CRM", style = MaterialTheme.typography.titleMedium)
                OutlinedTextField(
                    value = whatsapp,
                    onValueChange = { whatsapp = it },
                    label = { Text("Nomor WhatsApp") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = city,
                    onValueChange = { city = it },
                    label = { Text("Kota") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = category,
                        onValueChange = { category = it },
                        label = { Text("Kategori") },
                        singleLine = true,
                        modifier = Modifier.weight(1f)
                    )
                    OutlinedTextField(
                        value = crmStatus,
                        onValueChange = { crmStatus = it },
                        label = { Text("Status CRM") },
                        singleLine = true,
                        modifier = Modifier.weight(1f)
                    )
                }
                OutlinedTextField(
                    value = notes,
                    onValueChange = { notes = it },
                    label = { Text("Catatan Admin / Staff") },
                    minLines = 2,
                    modifier = Modifier.fillMaxWidth()
                )
                Button(
                    onClick = { onSaveProfile(whatsapp, city, category, crmStatus, notes) },
                    enabled = !isBusy,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("Simpan Informasi Pelanggan")
                }

                // Orders history
                HorizontalDivider()
                Text("Riwayat Pesanan (${profile.recentOrders.size})", style = MaterialTheme.typography.titleMedium)
                if (profile.recentOrders.isEmpty()) {
                    Text("Belum ada pesanan.", style = MaterialTheme.typography.bodySmall)
                } else {
                    profile.recentOrders.take(5).forEach { tx ->
                        Text(
                            text = "• ${tx.transactionNumber} | ${tx.status.label} | ${tx.paymentStatus.label} | ${PortalFormatters.formatCurrencyIdr(tx.totalAmount)}",
                            style = MaterialTheme.typography.bodySmall
                        )
                    }
                }

                // Activities & Follow-ups
                HorizontalDivider()
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Aktivitas & Follow-up (${profile.activities.size})", style = MaterialTheme.typography.titleMedium)
                    TextButton(onClick = { showAddActivity = true }) {
                        Icon(Icons.Filled.AddComment, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text("Tambah")
                    }
                }
                profile.activities.take(8).forEach { act ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        if (act.followUpAt != null) {
                            Checkbox(
                                checked = act.isFollowUpDone,
                                onCheckedChange = { onToggleFollowUp(act.id, it) }
                            )
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "[${act.channel}] ${act.title}",
                                style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold)
                            )
                            if (act.description.isNotBlank()) {
                                Text(act.description, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun MetricPill(label: String, value: String, modifier: Modifier = Modifier) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(10.dp),
        color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.55f),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.35f))
    ) {
        Column(modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp)) {
            Text(label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Text(
                text = value,
                style = MaterialTheme.typography.titleSmall.copy(fontFamily = MonoFontFamily, fontWeight = FontWeight.Bold),
                color = MaterialTheme.colorScheme.onSurface
            )
        }
    }
}

@Composable
private fun LoyaltyBadgeCount(label: String, count: Int, tint: Color) {
    Surface(
        shape = RoundedCornerShape(999.dp),
        color = tint.copy(alpha = 0.14f),
        border = BorderStroke(1.dp, tint.copy(alpha = 0.35f))
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(Icons.Filled.Star, contentDescription = null, tint = tint, modifier = Modifier.size(14.dp))
            Spacer(modifier = Modifier.width(4.dp))
            Text(
                text = "$label: $count",
                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
                color = tint
            )
        }
    }
}

@Composable
private fun LoyaltyPill(tier: LoyaltyTier) {
    val tint = when (tier) {
        LoyaltyTier.GOLD -> Color(0xFFD97706)
        LoyaltyTier.SILVER -> Color(0xFF475569)
        LoyaltyTier.BRONZE -> Color(0xFFB45309)
        LoyaltyTier.MEMBER_BARU -> Color(0xFF64748B)
    }
    Surface(
        shape = RoundedCornerShape(999.dp),
        color = tint.copy(alpha = 0.14f),
        border = BorderStroke(1.dp, tint.copy(alpha = 0.4f))
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(Icons.Filled.Star, contentDescription = null, tint = tint, modifier = Modifier.size(13.dp))
            Spacer(modifier = Modifier.width(4.dp))
            Text(
                text = tier.label,
                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                color = tint
            )
        }
    }
}
