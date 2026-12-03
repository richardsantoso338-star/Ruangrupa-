package com.simplecrm.portal.ui.screens

import androidx.compose.foundation.BorderStroke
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
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.DeleteOutline
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material.icons.filled.ShoppingBag
import androidx.compose.material.icons.outlined.AcUnit
import androidx.compose.material.icons.outlined.ShoppingCart
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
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
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.simplecrm.portal.domain.AuthenticatedCustomer
import com.simplecrm.portal.domain.CartItemDetail
import com.simplecrm.portal.security.InputValidator
import com.simplecrm.portal.ui.PortalFormatters
import com.simplecrm.portal.ui.components.MagnumProductImage
import com.simplecrm.portal.ui.components.PortalCard
import com.simplecrm.portal.ui.theme.MagnumGold
import com.simplecrm.portal.ui.theme.MagnumObsidian
import com.simplecrm.portal.ui.theme.StatusCompletedFg

private val INDONESIA_PROVINCES = listOf(
    "DKI Jakarta",
    "Jawa Barat",
    "Banten",
    "Jawa Tengah",
    "DI Yogyakarta",
    "Jawa Timur",
    "Bali",
    "Sumatera Utara",
    "Sulawesi Selatan",
    "Kalimantan Timur"
)

@Composable
fun ShoppingCartScreen(
    cartItems: List<CartItemDetail>,
    isBusy: Boolean,
    onUpdateQuantity: (Long, Int) -> Unit,
    onRemoveItem: (Long) -> Unit,
    onContinueShopping: () -> Unit,
    onProceedToCheckout: () -> Unit
) {
    val subtotal = remember(cartItems) { cartItems.sumOf { it.lineSubtotal } }
    val totalDiscount = remember(cartItems) { cartItems.sumOf { it.lineDiscount } }
    val estimatedTotal = remember(cartItems) { cartItems.sumOf { it.lineEffectiveTotal } }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Text(
            text = "Keranjang Belanja",
            style = MaterialTheme.typography.headlineMedium
        )

        if (cartItems.isEmpty()) {
            PortalCard(modifier = Modifier.fillMaxWidth()) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(28.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Icon(
                        imageVector = Icons.Outlined.ShoppingCart,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.size(44.dp)
                    )
                    Text("Keranjang Anda masih kosong", style = MaterialTheme.typography.titleMedium)
                    Text(
                        text = "Pilih varian Magnum favorit Anda di halaman Beranda atau Katalog.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Button(
                        onClick = onContinueShopping,
                        modifier = Modifier.testTag("cart_continue_shopping_empty")
                    ) {
                        Text("Continue Shopping")
                    }
                }
            }
        } else {
            cartItems.forEach { item ->
                PortalCard(
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("cart_item_${item.product.id}")
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(12.dp),
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        MagnumProductImage(
                            imageKey = item.product.imageKey,
                            contentDescription = item.product.name,
                            modifier = Modifier
                                .size(76.dp)
                                .clip(RoundedCornerShape(10.dp))
                        )
                        Column(
                            modifier = Modifier.weight(1f),
                            verticalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            Text(item.product.name, style = MaterialTheme.typography.titleMedium)
                            Text(
                                text = "${item.product.flavorVariant} • Stok: ${item.product.stock}",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                            Text(
                                text = "Harga satuan: ${PortalFormatters.formatCurrencyIdr(item.product.effectiveUnitPrice)}",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.primary
                            )

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    IconButton(
                                        onClick = { onUpdateQuantity(item.product.id, item.quantity - 1) },
                                        enabled = !isBusy,
                                        modifier = Modifier
                                            .size(48.dp)
                                            .testTag("cart_qty_minus_${item.product.id}")
                                    ) {
                                        Icon(Icons.Filled.Remove, contentDescription = "Kurangi jumlah")
                                    }
                                    Text(
                                        text = item.quantity.toString(),
                                        style = MaterialTheme.typography.titleMedium,
                                        modifier = Modifier
                                            .padding(horizontal = 6.dp)
                                            .testTag("cart_qty_value_${item.product.id}")
                                    )
                                    IconButton(
                                        onClick = { onUpdateQuantity(item.product.id, item.quantity + 1) },
                                        enabled = !isBusy && item.quantity < item.product.stock,
                                        modifier = Modifier
                                            .size(48.dp)
                                            .testTag("cart_qty_plus_${item.product.id}")
                                    ) {
                                        Icon(Icons.Filled.Add, contentDescription = "Tambah jumlah")
                                    }
                                }

                                IconButton(
                                    onClick = { onRemoveItem(item.product.id) },
                                    enabled = !isBusy,
                                    modifier = Modifier
                                        .size(48.dp)
                                        .testTag("cart_remove_${item.product.id}")
                                ) {
                                    Icon(
                                        imageVector = Icons.Filled.DeleteOutline,
                                        contentDescription = "Hapus ${item.product.name}",
                                        tint = MaterialTheme.colorScheme.error
                                    )
                                }
                            }

                            Text(
                                text = "Total item: ${PortalFormatters.formatCurrencyIdr(item.lineEffectiveTotal)}",
                                style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold)
                            )
                        }
                    }
                }
            }

            PortalCard(modifier = Modifier.fillMaxWidth()) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text("Ringkasan Keranjang", style = MaterialTheme.typography.titleMedium)
                    SummaryLineRow("Subtotal produk", PortalFormatters.formatCurrencyIdr(subtotal))
                    if (totalDiscount > 0.0) {
                        SummaryLineRow(
                            "Diskon promo aktif",
                            "-${PortalFormatters.formatCurrencyIdr(totalDiscount)}",
                            valueColor = StatusCompletedFg
                        )
                    }
                    SummaryLineRow(
                        "Biaya pengiriman rantai dingin",
                        "Mulai Rp 15.000 (dihitung di Checkout)"
                    )
                    HorizontalDivider(color = MaterialTheme.colorScheme.outline)
                    SummaryLineRow(
                        "Total sementara",
                        PortalFormatters.formatCurrencyIdr(estimatedTotal),
                        isBold = true
                    )
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                OutlinedButton(
                    onClick = onContinueShopping,
                    modifier = Modifier
                        .weight(1f)
                        .height(50.dp)
                        .testTag("cart_continue_shopping_button")
                ) {
                    Text("Continue Shopping")
                }
                Button(
                    onClick = onProceedToCheckout,
                    enabled = !isBusy,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = MagnumGold,
                        contentColor = MagnumObsidian
                    ),
                    modifier = Modifier
                        .weight(1f)
                        .height(50.dp)
                        .testTag("cart_checkout_button")
                ) {
                    Text("Proceed to Checkout", fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}

@Composable
fun CheckoutScreen(
    loggedInCustomer: AuthenticatedCustomer?,
    checkoutItems: List<CartItemDetail>,
    isDirectBuyNow: Boolean,
    isBusy: Boolean,
    calculateShippingCost: (String) -> Double,
    onBack: () -> Unit,
    onPlaceOrder: (
        fullName: String,
        email: String,
        phone: String,
        province: String,
        city: String,
        district: String,
        postalCode: String,
        fullAddress: String,
        notes: String
    ) -> Unit
) {
    var fullName by rememberSaveable(loggedInCustomer?.customerId) {
        mutableStateOf(loggedInCustomer?.fullName ?: "")
    }
    var email by rememberSaveable(loggedInCustomer?.customerId) {
        mutableStateOf(loggedInCustomer?.email ?: "")
    }
    var phone by rememberSaveable(loggedInCustomer?.customerId) {
        mutableStateOf(loggedInCustomer?.phone ?: "")
    }
    var province by rememberSaveable { mutableStateOf("DKI Jakarta") }
    var provinceMenuOpen by remember { mutableStateOf(false) }
    var city by rememberSaveable { mutableStateOf("") }
    var district by rememberSaveable { mutableStateOf("") }
    var postalCode by rememberSaveable { mutableStateOf("") }
    var fullAddress by rememberSaveable(loggedInCustomer?.customerId) {
        mutableStateOf(loggedInCustomer?.address ?: "")
    }
    var notes by rememberSaveable { mutableStateOf("") }

    val nameErr = remember(fullName) {
        if (fullName.isEmpty()) null else InputValidator.validateFullName(fullName).errorOrNull
    }
    val emailErr = remember(email) {
        if (email.isEmpty()) null else InputValidator.validateEmail(email).errorOrNull
    }
    val phoneErr = remember(phone) {
        if (phone.isEmpty()) null else InputValidator.validatePhone(phone).errorOrNull
    }

    val subtotal = remember(checkoutItems) { checkoutItems.sumOf { it.lineSubtotal } }
    val discount = remember(checkoutItems) { checkoutItems.sumOf { it.lineDiscount } }
    val shippingCost = remember(province) { calculateShippingCost(province) }
    val grandTotal = (subtotal - discount + shippingCost).coerceAtLeast(0.0)

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        TextButton(onClick = onBack) {
            Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Kembali")
            Spacer(modifier = Modifier.width(6.dp))
            Text(if (isDirectBuyNow) "Kembali ke Produk" else "Kembali ke Keranjang")
        }

        Text("Checkout Pesanan", style = MaterialTheme.typography.headlineMedium)

        if (checkoutItems.isEmpty()) {
            PortalCard(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Tidak ada produk untuk di-checkout.", style = MaterialTheme.typography.titleMedium)
                    OutlinedButton(onClick = onBack) { Text("Kembali") }
                }
            }
            return
        }

        // Customer info form
        PortalCard(modifier = Modifier.fillMaxWidth()) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text("1. Informasi Pelanggan", style = MaterialTheme.typography.titleMedium)
                Text(
                    text = if (loggedInCustomer != null) {
                        "Data akun Anda telah terisi otomatis. Pesanan juga akan muncul di Customer Portal."
                    } else {
                        "Checkout langsung tanpa wajib login. Gunakan nama, email, dan nomor telepon aktif."
                    },
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                OutlinedTextField(
                    value = fullName,
                    onValueChange = { fullName = it },
                    label = { Text("Nama lengkap") },
                    isError = nameErr != null,
                    supportingText = nameErr?.let { { Text(it) } },
                    singleLine = true,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("checkout_name_input")
                )
                OutlinedTextField(
                    value = email,
                    onValueChange = { email = it },
                    label = { Text("Email") },
                    isError = emailErr != null,
                    supportingText = emailErr?.let { { Text(it) } },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("checkout_email_input")
                )
                OutlinedTextField(
                    value = phone,
                    onValueChange = { phone = it },
                    label = { Text("Nomor telepon") },
                    placeholder = { Text("+62 812 3456 7890") },
                    isError = phoneErr != null,
                    supportingText = phoneErr?.let { { Text(it) } },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("checkout_phone_input")
                )
            }
        }

        // Shipping form
        PortalCard(modifier = Modifier.fillMaxWidth()) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text("2. Alamat Pengiriman Rantai Dingin", style = MaterialTheme.typography.titleMedium)

                Box {
                    OutlinedButton(
                        onClick = { provinceMenuOpen = true },
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("checkout_province_button")
                    ) {
                        Text("Provinsi: $province")
                    }
                    DropdownMenu(
                        expanded = provinceMenuOpen,
                        onDismissRequest = { provinceMenuOpen = false }
                    ) {
                        INDONESIA_PROVINCES.forEach { prov ->
                            DropdownMenuItem(
                                text = { Text(prov) },
                                onClick = {
                                    province = prov
                                    provinceMenuOpen = false
                                }
                            )
                        }
                    }
                }

                OutlinedTextField(
                    value = city,
                    onValueChange = { city = it },
                    label = { Text("Kota / Kabupaten") },
                    singleLine = true,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("checkout_city_input")
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OutlinedTextField(
                        value = district,
                        onValueChange = { district = it },
                        label = { Text("Kecamatan") },
                        singleLine = true,
                        modifier = Modifier
                            .weight(1.3f)
                            .testTag("checkout_district_input")
                    )
                    OutlinedTextField(
                        value = postalCode,
                        onValueChange = { postalCode = it.filter { ch -> ch.isDigit() }.take(5) },
                        label = { Text("Kode Pos") },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier
                            .weight(0.7f)
                            .testTag("checkout_postal_input")
                    )
                }
                OutlinedTextField(
                    value = fullAddress,
                    onValueChange = { fullAddress = it },
                    label = { Text("Alamat lengkap (Jalan, No. Rumah, Patokan)") },
                    minLines = 2,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("checkout_address_input")
                )
                OutlinedTextField(
                    value = notes,
                    onValueChange = { notes = it },
                    label = { Text("Catatan tambahan (opsional)") },
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("checkout_notes_input")
                )
            }
        }

        // Order Summary
        PortalCard(modifier = Modifier.fillMaxWidth()) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Filled.ShoppingBag, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("3. Ringkasan Pesanan", style = MaterialTheme.typography.titleMedium)
                }

                checkoutItems.forEach { item ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        MagnumProductImage(
                            imageKey = item.product.imageKey,
                            contentDescription = item.product.name,
                            modifier = Modifier
                                .size(52.dp)
                                .clip(RoundedCornerShape(8.dp))
                        )
                        Column(modifier = Modifier.weight(1f)) {
                            Text(item.product.name, style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold))
                            Text(
                                text = "${item.quantity} x ${PortalFormatters.formatCurrencyIdr(item.product.effectiveUnitPrice)}",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                        Text(
                            text = PortalFormatters.formatCurrencyIdr(item.lineEffectiveTotal),
                            style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold)
                        )
                    }
                }

                HorizontalDivider(color = MaterialTheme.colorScheme.outline)
                SummaryLineRow("Subtotal", PortalFormatters.formatCurrencyIdr(subtotal))
                SummaryLineRow(
                    "Biaya pengiriman ($province)",
                    PortalFormatters.formatCurrencyIdr(shippingCost)
                )
                if (discount > 0.0) {
                    SummaryLineRow(
                        "Diskon valid",
                        "-${PortalFormatters.formatCurrencyIdr(discount)}",
                        valueColor = StatusCompletedFg
                    )
                }
                HorizontalDivider(color = MaterialTheme.colorScheme.outline)
                SummaryLineRow(
                    "Total Pembayaran",
                    PortalFormatters.formatCurrencyIdr(grandTotal),
                    isBold = true
                )

                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.55f),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.padding(10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(Icons.Outlined.AcUnit, contentDescription = null, modifier = Modifier.size(16.dp))
                        Text(
                            text = "Stok & harga divalidasi ulang secara atomik di database CRM saat Anda menekan Place Order.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }
        }

        Button(
            onClick = {
                onPlaceOrder(
                    fullName,
                    email,
                    phone,
                    province,
                    city,
                    district,
                    postalCode,
                    fullAddress,
                    notes
                )
            },
            enabled = !isBusy,
            colors = ButtonDefaults.buttonColors(
                containerColor = MagnumGold,
                contentColor = MagnumObsidian
            ),
            modifier = Modifier
                .fillMaxWidth()
                .height(52.dp)
                .testTag("checkout_place_order_button")
        ) {
            if (isBusy) {
                CircularProgressIndicator(modifier = Modifier.size(20.dp), strokeWidth = 2.dp)
                Spacer(modifier = Modifier.width(8.dp))
            }
            Text("Place Order", fontWeight = FontWeight.Bold)
        }

        Spacer(modifier = Modifier.height(12.dp))
    }
}

@Composable
fun SummaryLineRow(
    label: String,
    value: String,
    isBold: Boolean = false,
    valueColor: androidx.compose.ui.graphics.Color? = null
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = label,
            style = if (isBold) MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold) else MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Text(
            text = value,
            style = if (isBold) MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold) else MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Medium),
            color = valueColor ?: if (isBold) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface
        )
    }
}
