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
import androidx.compose.material.icons.filled.ArrowDropDown
import androidx.compose.material.icons.filled.Email
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.outlined.AccessTime
import androidx.compose.material.icons.outlined.Email
import androidx.compose.material.icons.outlined.LocationOn
import androidx.compose.material.icons.outlined.Phone
import androidx.compose.material.icons.outlined.Send
import androidx.compose.material.icons.outlined.SupportAgent
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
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
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.simplecrm.portal.data.local.SupportCategories
import com.simplecrm.portal.domain.AuthenticatedCustomer
import com.simplecrm.portal.domain.CompanyInfo
import com.simplecrm.portal.domain.PortalSupportMessage
import com.simplecrm.portal.ui.PortalFormatters
import com.simplecrm.portal.ui.components.CompanyLogoAvatar
import com.simplecrm.portal.ui.components.PortalCard
import com.simplecrm.portal.ui.components.PortalConfirmDialog

@Composable
fun HelpContactScreen(
    customer: AuthenticatedCustomer,
    company: CompanyInfo?,
    supportMessages: List<PortalSupportMessage>,
    isBusy: Boolean,
    isWideScreen: Boolean,
    onSubmitMessage: (String, String, String, String, String, () -> Unit) -> Unit
) {
    var senderName by rememberSaveable(customer.customerId) { mutableStateOf(customer.fullName) }
    var senderEmail by rememberSaveable(customer.customerId) { mutableStateOf(customer.email) }
    var category by rememberSaveable { mutableStateOf(SupportCategories.ALL.first()) }
    var subject by rememberSaveable { mutableStateOf("") }
    var message by rememberSaveable { mutableStateOf("") }
    var categoryDropdownOpen by remember { mutableStateOf(false) }
    var showConfirmDialog by remember { mutableStateOf(false) }

    if (showConfirmDialog) {
        PortalConfirmDialog(
            title = "Kirim Pesan Bantuan?",
            message = "Pesan Anda akan diteruskan ke tim dukungan ${company?.name ?: "perusahaan"}.",
            confirmLabel = "Kirim Pesan",
            onConfirm = {
                showConfirmDialog = false
                onSubmitMessage(senderName, senderEmail, category, subject, message) {
                    subject = ""
                    message = ""
                }
            },
            onDismiss = { showConfirmDialog = false }
        )
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Text(
            text = "Help & Contact",
            style = MaterialTheme.typography.headlineMedium
        )
        Text(
            text = "Lihat informasi kontak perusahaan atau kirimkan pertanyaan langsung ke tim kami.",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )

        if (isWideScreen) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(16.dp),
                verticalAlignment = Alignment.Top
            ) {
                CompanyInfoCard(company = company, modifier = Modifier.weight(0.9f))
                SupportFormCard(
                    senderName = senderName,
                    onSenderNameChange = { senderName = it },
                    senderEmail = senderEmail,
                    onSenderEmailChange = { senderEmail = it },
                    category = category,
                    onCategoryChange = { category = it },
                    categoryDropdownOpen = categoryDropdownOpen,
                    onToggleCategoryDropdown = { categoryDropdownOpen = it },
                    subject = subject,
                    onSubjectChange = { subject = it },
                    message = message,
                    onMessageChange = { message = it },
                    isBusy = isBusy,
                    onSubmitClick = { showConfirmDialog = true },
                    modifier = Modifier.weight(1.1f)
                )
            }
        } else {
            CompanyInfoCard(company = company, modifier = Modifier.fillMaxWidth())
            SupportFormCard(
                senderName = senderName,
                onSenderNameChange = { senderName = it },
                senderEmail = senderEmail,
                onSenderEmailChange = { senderEmail = it },
                category = category,
                onCategoryChange = { category = it },
                categoryDropdownOpen = categoryDropdownOpen,
                onToggleCategoryDropdown = { categoryDropdownOpen = it },
                subject = subject,
                onSubjectChange = { subject = it },
                message = message,
                onMessageChange = { message = it },
                isBusy = isBusy,
                onSubmitClick = { showConfirmDialog = true },
                modifier = Modifier.fillMaxWidth()
            )
        }

        // Submitted messages history
        PortalCard(modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(18.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        imageVector = Icons.Outlined.SupportAgent,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.primary
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Riwayat Pesan Bantuan Anda", style = MaterialTheme.typography.titleLarge)
                }
                Spacer(modifier = Modifier.height(10.dp))
                if (supportMessages.isEmpty()) {
                    Text(
                        text = "Anda belum pernah mengirim pesan bantuan.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                } else {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        supportMessages.forEach { item ->
                            Surface(
                                shape = RoundedCornerShape(12.dp),
                                color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.45f),
                                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .testTag("support_history_item_${item.id}")
                            ) {
                                Column(modifier = Modifier.padding(12.dp)) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Text(
                                            text = item.subject,
                                            style = MaterialTheme.typography.titleSmall,
                                            modifier = Modifier.weight(1f)
                                        )
                                        Surface(
                                            shape = RoundedCornerShape(999.dp),
                                            color = MaterialTheme.colorScheme.primaryContainer
                                        ) {
                                            Text(
                                                text = item.status,
                                                style = MaterialTheme.typography.labelSmall,
                                                color = MaterialTheme.colorScheme.onPrimaryContainer,
                                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                                            )
                                        }
                                    }
                                    Spacer(modifier = Modifier.height(4.dp))
                                    Text(
                                        text = "${item.category} • ${PortalFormatters.formatDateTime(item.createdAt)}",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                    Spacer(modifier = Modifier.height(6.dp))
                                    Text(
                                        text = item.message,
                                        style = MaterialTheme.typography.bodySmall
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        Spacer(modifier = Modifier.height(12.dp))
    }
}

@Composable
private fun CompanyInfoCard(
    company: CompanyInfo?,
    modifier: Modifier = Modifier
) {
    PortalCard(modifier = modifier) {
        Column(modifier = Modifier.padding(18.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                CompanyLogoAvatar(size = 52.dp)
                Spacer(modifier = Modifier.width(12.dp))
                Column {
                    Text(
                        text = company?.name ?: "PT Mangun Magnum Indonesia",
                        style = MaterialTheme.typography.titleLarge
                    )
                    Text(
                        text = "Informasi Resmi Perusahaan",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
            Spacer(modifier = Modifier.height(14.dp))
            HorizontalDivider(color = MaterialTheme.colorScheme.outline)
            Spacer(modifier = Modifier.height(12.dp))

            CompanyInfoRow(
                icon = Icons.Outlined.Email,
                label = "Email Perusahaan",
                value = company?.email ?: "-"
            )
            CompanyInfoRow(
                icon = Icons.Outlined.Phone,
                label = "Nomor Telepon",
                value = company?.phone ?: "-"
            )
            CompanyInfoRow(
                icon = Icons.Outlined.LocationOn,
                label = "Alamat Perusahaan",
                value = company?.address ?: "-"
            )
            if (!company?.operatingHours.isNullOrBlank()) {
                CompanyInfoRow(
                    icon = Icons.Outlined.AccessTime,
                    label = "Jam Operasional",
                    value = company!!.operatingHours
                )
            }
        }
    }
}

@Composable
private fun CompanyInfoRow(
    icon: ImageVector,
    label: String,
    value: String
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 6.dp),
        verticalAlignment = Alignment.Top
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = MaterialTheme.colorScheme.primary,
            modifier = Modifier
                .padding(top = 2.dp)
                .size(18.dp)
        )
        Spacer(modifier = Modifier.width(10.dp))
        Column {
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Text(
                text = value,
                style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Medium)
            )
        }
    }
}

@Composable
private fun SupportFormCard(
    senderName: String,
    onSenderNameChange: (String) -> Unit,
    senderEmail: String,
    onSenderEmailChange: (String) -> Unit,
    category: String,
    onCategoryChange: (String) -> Unit,
    categoryDropdownOpen: Boolean,
    onToggleCategoryDropdown: (Boolean) -> Unit,
    subject: String,
    onSubjectChange: (String) -> Unit,
    message: String,
    onMessageChange: (String) -> Unit,
    isBusy: Boolean,
    onSubmitClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    PortalCard(modifier = modifier) {
        Column(modifier = Modifier.padding(18.dp)) {
            Text(
                text = "Kirim Pesan Bantuan",
                style = MaterialTheme.typography.titleLarge
            )
            Text(
                text = "Formulir ini terhubung langsung dengan akun Customer Anda.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Spacer(modifier = Modifier.height(14.dp))

            OutlinedTextField(
                value = senderName,
                onValueChange = onSenderNameChange,
                label = { Text("Nama pelanggan") },
                leadingIcon = { Icon(Icons.Filled.Person, contentDescription = null) },
                singleLine = true,
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("support_name_input")
            )
            Spacer(modifier = Modifier.height(10.dp))

            OutlinedTextField(
                value = senderEmail,
                onValueChange = onSenderEmailChange,
                label = { Text("Email") },
                leadingIcon = { Icon(Icons.Filled.Email, contentDescription = null) },
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("support_email_input")
            )
            Spacer(modifier = Modifier.height(10.dp))

            Box(modifier = Modifier.fillMaxWidth()) {
                OutlinedTextField(
                    value = category,
                    onValueChange = {},
                    readOnly = true,
                    label = { Text("Kategori pertanyaan") },
                    trailingIcon = {
                        Icon(Icons.Filled.ArrowDropDown, contentDescription = "Pilih kategori")
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("support_category_input")
                )
                // Overlay clickable box to open dropdown cleanly
                Box(
                    modifier = Modifier
                        .matchParentSize()
                        .padding(top = 6.dp)
                ) {
                    androidx.compose.material3.Surface(
                        color = androidx.compose.ui.graphics.Color.Transparent,
                        onClick = { onToggleCategoryDropdown(true) },
                        modifier = Modifier
                            .fillMaxSize()
                            .testTag("support_category_dropdown_trigger")
                    ) {}
                }
                DropdownMenu(
                    expanded = categoryDropdownOpen,
                    onDismissRequest = { onToggleCategoryDropdown(false) }
                ) {
                    SupportCategories.ALL.forEach { cat ->
                        DropdownMenuItem(
                            text = { Text(cat) },
                            onClick = {
                                onCategoryChange(cat)
                                onToggleCategoryDropdown(false)
                            }
                        )
                    }
                }
            }
            Spacer(modifier = Modifier.height(10.dp))

            OutlinedTextField(
                value = subject,
                onValueChange = onSubjectChange,
                label = { Text("Subjek") },
                placeholder = { Text("Ringkasan pertanyaan atau kendala") },
                singleLine = true,
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("support_subject_input")
            )
            Spacer(modifier = Modifier.height(10.dp))

            OutlinedTextField(
                value = message,
                onValueChange = onMessageChange,
                label = { Text("Isi pesan") },
                placeholder = { Text("Tuliskan detail pertanyaan atau kebutuhan Anda...") },
                minLines = 4,
                maxLines = 7,
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("support_message_input")
            )
            Spacer(modifier = Modifier.height(16.dp))

            Button(
                onClick = onSubmitClick,
                enabled = !isBusy,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(50.dp)
                    .testTag("submit_support_button")
            ) {
                if (isBusy) {
                    CircularProgressIndicator(
                        modifier = Modifier.size(18.dp),
                        strokeWidth = 2.dp,
                        color = MaterialTheme.colorScheme.onPrimary
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                } else {
                    Icon(
                        imageVector = Icons.Outlined.Send,
                        contentDescription = null,
                        modifier = Modifier.size(18.dp)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                }
                Text("Submit Message")
            }
        }
    }
}
