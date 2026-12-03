package com.simplecrm.portal.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.LocalShipping
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Payment
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.outlined.Business
import androidx.compose.material.icons.outlined.Email
import androidx.compose.material.icons.outlined.LocationOn
import androidx.compose.material.icons.outlined.Phone
import androidx.compose.material.icons.outlined.Schedule
import androidx.compose.material.icons.outlined.SupportAgent
import androidx.compose.material.icons.outlined.VerifiedUser
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.simplecrm.portal.data.integration.PaymentWebhookPayload
import com.simplecrm.portal.data.local.PaymentStatus
import com.simplecrm.portal.data.local.SupportCategories
import com.simplecrm.portal.domain.AuthenticatedCustomer
import com.simplecrm.portal.domain.CompanyInfo
import com.simplecrm.portal.domain.PaymentGatewayStatusInfo
import com.simplecrm.portal.domain.StoreOrderRecord
import com.simplecrm.portal.ui.PortalFormatters
import com.simplecrm.portal.ui.components.PortalCard
import com.simplecrm.portal.ui.components.TransactionStatusBadge
import com.simplecrm.portal.ui.theme.MagnumGold
import com.simplecrm.portal.ui.theme.MagnumObsidian
import com.simplecrm.portal.ui.theme.MonoFontFamily
import com.simplecrm.portal.ui.theme.StatusCancelledBg
import com.simplecrm.portal.ui.theme.StatusCancelledFg
import com.simplecrm.portal.ui.theme.StatusCompletedBg
import com.simplecrm.portal.ui.theme.StatusCompletedFg
import com.simplecrm.portal.ui.theme.StatusPendingBg
import com.simplecrm.portal.ui.theme.StatusPendingFg

@Composable
fun PaymentScreen(
    order: StoreOrderRecord?,
    gatewayInfo: PaymentGatewayStatusInfo,
    isBusy: Boolean,
    onRefreshAndVerifyPayment: (String, String, PaymentWebhookPayload?) -> Unit,
    onGoToOrderTracking: (String) -> Unit,
    onContinueShopping: () -> Unit
) {
    if (order == null) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            PortalCard(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Data pesanan pembayaran tidak ditemukan.", style = MaterialTheme.typography.titleMedium)
                    OutlinedButton(onClick = onContinueShopping) {
                        Text("Kembali ke Toko")
                    }
                }
            }
        }
        return
    }

    var selectedMethod by rememberSaveable(order.orderNumber) {
        mutableStateOf(
            order.paymentMethod.ifBlank {
                gatewayInfo.availableMethods.firstOrNull() ?: "Transfer Bank / Payment Gateway"
            }
        )
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Text("Pembayaran Pesanan", style = MaterialTheme.typography.headlineMedium)

        PortalCard(modifier = Modifier.fillMaxWidth()) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text("Nomor Pesanan", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text(
                            text = order.orderNumber,
                            style = MaterialTheme.typography.titleLarge.copy(fontFamily = MonoFontFamily),
                            color = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.testTag("payment_order_number")
                        )
                    }
                    PaymentStatusBadge(status = order.paymentStatus)
                }

                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Icon(Icons.Filled.Schedule, contentDescription = null, modifier = Modifier.size(16.dp), tint = StatusPendingFg)
                    Text(
                        text = "Batas waktu pembayaran: ${PortalFormatters.formatDateTime(order.paymentDeadlineEpochMs)}",
                        style = MaterialTheme.typography.bodySmall,
                        color = StatusPendingFg
                    )
                }

                HorizontalDivider(color = MaterialTheme.colorScheme.outline)
                order.items.forEach { item ->
                    SummaryLineRow(
                        "${item.productName} (${item.quantity}x)",
                        PortalFormatters.formatCurrencyIdr(item.lineTotal)
                    )
                }
                SummaryLineRow("Subtotal", PortalFormatters.formatCurrencyIdr(order.subtotalAmount))
                SummaryLineRow("Ongkos Kirim (${order.shippingProvince})", PortalFormatters.formatCurrencyIdr(order.shippingCost))
                if (order.discountAmount > 0.0) {
                    SummaryLineRow("Diskon", "-${PortalFormatters.formatCurrencyIdr(order.discountAmount)}", valueColor = StatusCompletedFg)
                }
                HorizontalDivider(color = MaterialTheme.colorScheme.outline)
                SummaryLineRow("Total Pembayaran", PortalFormatters.formatCurrencyIdr(order.totalAmount), isBold = true)
            }
        }

        // Available Payment Methods
        PortalCard(modifier = Modifier.fillMaxWidth()) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Filled.Payment, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Metode Pembayaran (${gatewayInfo.providerName})", style = MaterialTheme.typography.titleMedium)
                }

                gatewayInfo.availableMethods.forEach { method ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        RadioButton(
                            selected = selectedMethod == method,
                            onClick = { selectedMethod = method }
                        )
                        Text(method, style = MaterialTheme.typography.bodyMedium)
                    }
                }

                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = if (gatewayInfo.isConfigured) StatusCompletedBg else StatusPendingBg,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.padding(12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Filled.Lock,
                            contentDescription = null,
                            tint = if (gatewayInfo.isConfigured) StatusCompletedFg else StatusPendingFg,
                            modifier = Modifier.size(18.dp)
                        )
                        Text(
                            text = gatewayInfo.statusNotice,
                            style = MaterialTheme.typography.bodySmall,
                            color = if (gatewayInfo.isConfigured) StatusCompletedFg else StatusPendingFg
                        )
                    }
                }
            }
        }

        Button(
            onClick = { onRefreshAndVerifyPayment(order.orderNumber, selectedMethod, null) },
            enabled = !isBusy,
            colors = ButtonDefaults.buttonColors(
                containerColor = MagnumGold,
                contentColor = MagnumObsidian
            ),
            modifier = Modifier
                .fillMaxWidth()
                .height(50.dp)
                .testTag("payment_verify_status_button")
        ) {
            if (isBusy) {
                CircularProgressIndicator(modifier = Modifier.size(20.dp), strokeWidth = 2.dp)
                Spacer(modifier = Modifier.width(8.dp))
            }
            Text("Periksa Status Pembayaran (Backend)", fontWeight = FontWeight.Bold)
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            OutlinedButton(
                onClick = { onGoToOrderTracking(order.orderNumber) },
                modifier = Modifier
                    .weight(1f)
                    .height(48.dp)
                    .testTag("payment_track_order_button")
            ) {
                Text("Lacak di My Orders")
            }
            OutlinedButton(
                onClick = onContinueShopping,
                modifier = Modifier
                    .weight(1f)
                    .height(48.dp)
            ) {
                Text("Continue Shopping")
            }
        }
    }
}

@Composable
fun OrderSuccessScreen(
    order: StoreOrderRecord?,
    onTrackOrder: (String) -> Unit,
    onContinueShopping: () -> Unit,
    onBackToPayment: (String) -> Unit
) {
    if (order == null || !order.isPaymentVerified) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            PortalCard(modifier = Modifier.fillMaxWidth()) {
                Column(
                    modifier = Modifier.padding(20.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Text(
                        text = "Pembayaran Belum Terverifikasi",
                        style = MaterialTheme.typography.titleLarge,
                        color = MaterialTheme.colorScheme.error
                    )
                    Text(
                        text = "Halaman konfirmasi pesanan hanya dapat ditampilkan setelah status pembayaran benar-benar terverifikasi lunas oleh backend / payment gateway.",
                        style = MaterialTheme.typography.bodyMedium
                    )
                    if (order != null) {
                        Button(onClick = { onBackToPayment(order.orderNumber) }) {
                            Text("Kembali ke Halaman Pembayaran")
                        }
                    } else {
                        OutlinedButton(onClick = onContinueShopping) {
                            Text("Continue Shopping")
                        }
                    }
                }
            }
        }
        return
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        PortalCard(modifier = Modifier.fillMaxWidth()) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(20.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Icon(
                    imageVector = Icons.Filled.CheckCircle,
                    contentDescription = "Pembayaran terverifikasi",
                    tint = StatusCompletedFg,
                    modifier = Modifier.size(56.dp)
                )
                Text(
                    text = "Pesanan Berhasil Dibuat & Terverifikasi",
                    style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold),
                    modifier = Modifier.testTag("order_success_title")
                )
                Text(
                    text = order.orderNumber,
                    style = MaterialTheme.typography.titleMedium.copy(fontFamily = MonoFontFamily),
                    color = MaterialTheme.colorScheme.primary
                )
                PaymentStatusBadge(status = order.paymentStatus)
                order.paymentReference?.let { ref ->
                    Text(
                        text = "Referensi Pembayaran: $ref",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }

        PortalCard(modifier = Modifier.fillMaxWidth()) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text("Daftar Produk", style = MaterialTheme.typography.titleMedium)
                order.items.forEach { item ->
                    SummaryLineRow(
                        "${item.productName} (${item.quantity}x)",
                        PortalFormatters.formatCurrencyIdr(item.lineTotal)
                    )
                }
                HorizontalDivider(color = MaterialTheme.colorScheme.outline)
                SummaryLineRow("Total Pembayaran", PortalFormatters.formatCurrencyIdr(order.totalAmount), isBold = true)
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Button(
                onClick = { onTrackOrder(order.orderNumber) },
                modifier = Modifier
                    .weight(1f)
                    .height(50.dp)
                    .testTag("order_success_track_button")
            ) {
                Text("Track Order")
            }
            OutlinedButton(
                onClick = onContinueShopping,
                modifier = Modifier
                    .weight(1f)
                    .height(50.dp)
                    .testTag("order_success_continue_button")
            ) {
                Text("Continue Shopping")
            }
        }
    }
}

@Composable
fun OrderTrackingScreen(
    trackedOrder: StoreOrderRecord?,
    initialOrderNumber: String = "",
    isBusy: Boolean,
    onTrackOrder: (String, String) -> Unit,
    onContinueToPayment: (String) -> Unit
) {
    var orderNumber by rememberSaveable(initialOrderNumber) { mutableStateOf(initialOrderNumber) }
    var emailOrPhone by rememberSaveable { mutableStateOf("") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Text("My Orders — Lacak Pesanan", style = MaterialTheme.typography.headlineMedium)
        Text(
            text = "Masukkan Nomor Pesanan beserta Email atau Nomor Telepon saat checkout untuk verifikasi kepemilikan pesanan.",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )

        PortalCard(modifier = Modifier.fillMaxWidth()) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                OutlinedTextField(
                    value = orderNumber,
                    onValueChange = { orderNumber = it.uppercase() },
                    label = { Text("Nomor Pesanan") },
                    placeholder = { Text("ORD-20261127-XXXX") },
                    singleLine = true,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("track_order_number_input")
                )
                OutlinedTextField(
                    value = emailOrPhone,
                    onValueChange = { emailOrPhone = it },
                    label = { Text("Email atau Nomor Telepon Checkout") },
                    singleLine = true,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("track_order_contact_input")
                )
                Button(
                    onClick = { onTrackOrder(orderNumber, emailOrPhone) },
                    enabled = !isBusy,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = MagnumGold,
                        contentColor = MagnumObsidian
                    ),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(50.dp)
                        .testTag("track_order_submit_button")
                ) {
                    Icon(Icons.Filled.Search, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(6.dp))
                    Text("Periksa Pesanan", fontWeight = FontWeight.Bold)
                }
            }
        }

        trackedOrder?.let { order ->
            PortalCard(
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("tracked_order_result_card")
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column {
                            Text(
                                text = order.orderNumber,
                                style = MaterialTheme.typography.titleMedium.copy(fontFamily = MonoFontFamily),
                                color = MaterialTheme.colorScheme.primary
                            )
                            Text(
                                text = "Tanggal: ${PortalFormatters.formatDateTime(order.orderDate)}",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                        TransactionStatusBadge(status = order.orderStatus)
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Status Pembayaran", style = MaterialTheme.typography.bodySmall)
                        PaymentStatusBadge(status = order.paymentStatus)
                    }

                    HorizontalDivider(color = MaterialTheme.colorScheme.outline)
                    Text("Produk Dibeli", style = MaterialTheme.typography.titleSmall)
                    order.items.forEach { item ->
                        SummaryLineRow(
                            "${item.productName} (${item.quantity}x)",
                            PortalFormatters.formatCurrencyIdr(item.lineTotal)
                        )
                    }
                    HorizontalDivider(color = MaterialTheme.colorScheme.outline)
                    SummaryLineRow("Total Pembayaran", PortalFormatters.formatCurrencyIdr(order.totalAmount), isBold = true)

                    Surface(
                        shape = RoundedCornerShape(10.dp),
                        color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.55f),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(
                            modifier = Modifier.padding(12.dp),
                            verticalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                Icon(Icons.Filled.LocalShipping, contentDescription = null, modifier = Modifier.size(16.dp))
                                Text("Informasi Pengiriman", style = MaterialTheme.typography.labelLarge)
                            }
                            Text(
                                text = "${order.customerName} (${order.customerPhone})",
                                style = MaterialTheme.typography.bodySmall
                            )
                            Text(
                                text = "${order.shippingAddress}, ${order.shippingDistrict}, ${order.shippingCity}, ${order.shippingProvince} ${order.shippingPostalCode}",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                            if (!order.shippingTrackingInfo.isNullOrBlank()) {
                                Text(
                                    text = "Resi / Kurir: ${order.shippingTrackingInfo}",
                                    style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold),
                                    color = MaterialTheme.colorScheme.primary
                                )
                            } else {
                                Text(
                                    text = "Nomor resi akan muncul setelah pesanan dikirim oleh tim gudang.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                    }

                    if (!order.isPaymentVerified) {
                        OutlinedButton(
                            onClick = { onContinueToPayment(order.orderNumber) },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text("Buka Halaman Pembayaran")
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun StoreContactScreen(
    company: CompanyInfo?,
    loggedInCustomer: AuthenticatedCustomer?,
    isBusy: Boolean,
    onSubmitContactMessage: (
        senderName: String,
        senderEmail: String,
        category: String,
        subject: String,
        message: String,
        onSubmitted: () -> Unit
    ) -> Unit
) {
    var senderName by rememberSaveable(loggedInCustomer?.customerId) {
        mutableStateOf(loggedInCustomer?.fullName ?: "")
    }
    var senderEmail by rememberSaveable(loggedInCustomer?.customerId) {
        mutableStateOf(loggedInCustomer?.email ?: "")
    }
    var category by rememberSaveable { mutableStateOf(SupportCategories.ALL.first()) }
    var categoryMenuOpen by remember { mutableStateOf(false) }
    var subject by rememberSaveable { mutableStateOf("") }
    var message by rememberSaveable { mutableStateOf("") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Text("Hubungi ${company?.name ?: "PT Mangun Magnum Indonesia"}", style = MaterialTheme.typography.headlineMedium)

        PortalCard(modifier = Modifier.fillMaxWidth()) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Icon(Icons.Outlined.Business, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                    Text(company?.name ?: "PT Mangun Magnum Indonesia", style = MaterialTheme.typography.titleMedium)
                }
                ContactDetailRow(Icons.Outlined.Email, company?.email ?: "support@mangun-magnum.co.id")
                ContactDetailRow(Icons.Outlined.Phone, company?.phone ?: "+62 21 5550 8899")
                ContactDetailRow(Icons.Outlined.LocationOn, company?.address ?: "Mangun Culinary Tower Lt. 8, Jakarta Selatan")
                ContactDetailRow(Icons.Outlined.Schedule, company?.operatingHours ?: "Senin - Minggu, 08:00 - 21:00 WIB")
            }
        }

        PortalCard(modifier = Modifier.fillMaxWidth()) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Icon(Icons.Outlined.SupportAgent, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                    Text("Kirim Pesan ke Layanan Pelanggan", style = MaterialTheme.typography.titleMedium)
                }
                Text(
                    text = "Pesan Anda otomatis masuk ke antrean tiket tim internal CRM.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                OutlinedTextField(
                    value = senderName,
                    onValueChange = { senderName = it },
                    label = { Text("Nama pengirim") },
                    singleLine = true,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("store_contact_name_input")
                )
                OutlinedTextField(
                    value = senderEmail,
                    onValueChange = { senderEmail = it },
                    label = { Text("Email pengirim") },
                    singleLine = true,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("store_contact_email_input")
                )
                Column {
                    OutlinedButton(
                        onClick = { categoryMenuOpen = true },
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("Kategori: $category")
                    }
                    DropdownMenu(expanded = categoryMenuOpen, onDismissRequest = { categoryMenuOpen = false }) {
                        SupportCategories.ALL.forEach { item ->
                            DropdownMenuItem(
                                text = { Text(item) },
                                onClick = {
                                    category = item
                                    categoryMenuOpen = false
                                }
                            )
                        }
                    }
                }
                OutlinedTextField(
                    value = subject,
                    onValueChange = { subject = it },
                    label = { Text("Subjek pesan") },
                    singleLine = true,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("store_contact_subject_input")
                )
                OutlinedTextField(
                    value = message,
                    onValueChange = { message = it },
                    label = { Text("Isi pesan") },
                    minLines = 3,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("store_contact_message_input")
                )

                Button(
                    onClick = {
                        onSubmitContactMessage(senderName, senderEmail, category, subject, message) {
                            subject = ""
                            message = ""
                        }
                    },
                    enabled = !isBusy,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(50.dp)
                        .testTag("store_contact_submit_button")
                ) {
                    Text("Kirim Pesan")
                }
            }
        }
    }
}

@Composable
private fun ContactDetailRow(icon: androidx.compose.ui.graphics.vector.ImageVector, text: String) {
    Row(verticalAlignment = Alignment.Top, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Icon(icon, contentDescription = null, modifier = Modifier.size(18.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(text, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
fun PaymentStatusBadge(status: PaymentStatus, modifier: Modifier = Modifier) {
    val (bg, fg) = when (status) {
        PaymentStatus.PAID -> StatusCompletedBg to StatusCompletedFg
        PaymentStatus.PENDING_VERIFICATION, PaymentStatus.UNPAID -> StatusPendingBg to StatusPendingFg
        PaymentStatus.FAILED, PaymentStatus.EXPIRED -> StatusCancelledBg to StatusCancelledFg
    }
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(999.dp),
        color = bg
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(
                imageVector = if (status == PaymentStatus.PAID) Icons.Outlined.VerifiedUser else Icons.Filled.Schedule,
                contentDescription = null,
                tint = fg,
                modifier = Modifier.size(13.dp)
            )
            Spacer(modifier = Modifier.width(5.dp))
            Text(
                text = status.label,
                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
                color = fg
            )
        }
    }
}
