package com.simplecrm.portal.ui.screens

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
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Email
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material.icons.outlined.Badge
import androidx.compose.material.icons.outlined.Security
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import com.simplecrm.portal.domain.AuthenticatedCustomer
import com.simplecrm.portal.domain.CompanyInfo
import com.simplecrm.portal.security.InputValidator
import com.simplecrm.portal.ui.PortalFormatters
import com.simplecrm.portal.ui.components.AccountStatusBadge
import com.simplecrm.portal.ui.components.PortalCard
import com.simplecrm.portal.ui.components.PortalConfirmDialog

@Composable
fun ProfileScreen(
    customer: AuthenticatedCustomer,
    company: CompanyInfo?,
    isBusy: Boolean,
    focusSecuritySection: Boolean,
    onUpdateProfile: (String, String, String, String) -> Unit,
    onChangePassword: (String, String, String, () -> Unit) -> Unit
) {
    var fullName by rememberSaveable(customer.customerId) { mutableStateOf(customer.fullName) }
    var email by rememberSaveable(customer.customerId) { mutableStateOf(customer.email) }
    var phone by rememberSaveable(customer.customerId) { mutableStateOf(customer.phone) }
    var address by rememberSaveable(customer.customerId) { mutableStateOf(customer.address) }

    LaunchedEffect(customer) {
        fullName = customer.fullName
        email = customer.email
        phone = customer.phone
        address = customer.address
    }

    var currentPassword by rememberSaveable { mutableStateOf("") }
    var newPassword by rememberSaveable { mutableStateOf("") }
    var confirmNewPassword by rememberSaveable { mutableStateOf("") }
    var showPasswords by rememberSaveable { mutableStateOf(false) }

    var showSaveProfileConfirm by remember { mutableStateOf(false) }
    var showChangePasswordConfirm by remember { mutableStateOf(false) }

    val scrollState = rememberScrollState()
    LaunchedEffect(focusSecuritySection) {
        if (focusSecuritySection) {
            scrollState.animateScrollTo(scrollState.maxValue)
        }
    }

    val passwordStrength = remember(newPassword) { InputValidator.checkPasswordStrength(newPassword) }

    if (showSaveProfileConfirm) {
        PortalConfirmDialog(
            title = "Simpan Perubahan Profil?",
            message = "Pastikan nama lengkap, email, nomor telepon, dan alamat yang Anda masukkan sudah benar.",
            confirmLabel = "Simpan",
            onConfirm = {
                showSaveProfileConfirm = false
                onUpdateProfile(fullName, email, phone, address)
            },
            onDismiss = { showSaveProfileConfirm = false }
        )
    }

    if (showChangePasswordConfirm) {
        PortalConfirmDialog(
            title = "Ubah Password Akun?",
            message = "Password baru akan langsung aktif untuk sesi login berikutnya.",
            confirmLabel = "Ubah Password",
            onConfirm = {
                showChangePasswordConfirm = false
                onChangePassword(currentPassword, newPassword, confirmNewPassword) {
                    currentPassword = ""
                    newPassword = ""
                    confirmNewPassword = ""
                }
            },
            onDismiss = { showChangePasswordConfirm = false }
        )
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(scrollState)
            .padding(horizontal = 16.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        // Account metadata (read-only)
        PortalCard(modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(18.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            imageVector = Icons.Outlined.Badge,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.primary
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("Informasi Akun", style = MaterialTheme.typography.titleLarge)
                    }
                    AccountStatusBadge(status = customer.status)
                }
                Spacer(modifier = Modifier.height(12.dp))
                MetadataLine("Role Akun", "${customer.role} (Tidak dapat diubah)")
                MetadataLine("Perusahaan", company?.name ?: "-")
                MetadataLine("Tanggal Pendaftaran", PortalFormatters.formatDateTime(customer.registeredAt))
            }
        }

        // Personal Information Edit Card
        PortalCard(modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(18.dp)) {
                Text(
                    text = "Data Pribadi",
                    style = MaterialTheme.typography.titleLarge
                )
                Text(
                    text = "Perbarui informasi kontak pribadi Anda.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Spacer(modifier = Modifier.height(14.dp))

                OutlinedTextField(
                    value = fullName,
                    onValueChange = { fullName = it },
                    label = { Text("Nama lengkap") },
                    leadingIcon = { Icon(Icons.Filled.Person, contentDescription = null) },
                    singleLine = true,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("profile_name_input")
                )
                Spacer(modifier = Modifier.height(10.dp))

                OutlinedTextField(
                    value = email,
                    onValueChange = { email = it },
                    label = { Text("Email") },
                    leadingIcon = { Icon(Icons.Filled.Email, contentDescription = null) },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("profile_email_input")
                )
                Spacer(modifier = Modifier.height(10.dp))

                OutlinedTextField(
                    value = phone,
                    onValueChange = { phone = it },
                    label = { Text("Nomor telepon") },
                    leadingIcon = { Icon(Icons.Filled.Phone, contentDescription = null) },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("profile_phone_input")
                )
                Spacer(modifier = Modifier.height(10.dp))

                OutlinedTextField(
                    value = address,
                    onValueChange = { address = it },
                    label = { Text("Alamat") },
                    placeholder = { Text("Masukkan alamat lengkap Anda") },
                    leadingIcon = { Icon(Icons.Filled.Home, contentDescription = null) },
                    minLines = 2,
                    maxLines = 4,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("profile_address_input")
                )

                Spacer(modifier = Modifier.height(16.dp))
                Button(
                    onClick = { showSaveProfileConfirm = true },
                    enabled = !isBusy,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp)
                        .testTag("save_profile_button")
                ) {
                    if (isBusy) {
                        CircularProgressIndicator(
                            modifier = Modifier.size(18.dp),
                            strokeWidth = 2.dp,
                            color = MaterialTheme.colorScheme.onPrimary
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                    }
                    Text("Simpan Perubahan Profil")
                }
            }
        }

        // Security / Change Password Card
        PortalCard(modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(18.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        imageVector = Icons.Outlined.Security,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.primary
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Pengaturan Akun & Password", style = MaterialTheme.typography.titleLarge)
                }
                Text(
                    text = "Verifikasi password lama Anda sebelum menetapkan password baru.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Spacer(modifier = Modifier.height(14.dp))

                OutlinedTextField(
                    value = currentPassword,
                    onValueChange = { currentPassword = it },
                    label = { Text("Password lama") },
                    leadingIcon = { Icon(Icons.Filled.Lock, contentDescription = null) },
                    trailingIcon = {
                        IconButton(onClick = { showPasswords = !showPasswords }) {
                            Icon(
                                imageVector = if (showPasswords) Icons.Filled.VisibilityOff else Icons.Filled.Visibility,
                                contentDescription = if (showPasswords) "Sembunyikan" else "Tampilkan"
                            )
                        }
                    },
                    visualTransformation = if (showPasswords) VisualTransformation.None else PasswordVisualTransformation(),
                    singleLine = true,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("profile_current_password_input")
                )
                Spacer(modifier = Modifier.height(10.dp))

                OutlinedTextField(
                    value = newPassword,
                    onValueChange = { newPassword = it },
                    label = { Text("Password baru") },
                    leadingIcon = { Icon(Icons.Filled.Lock, contentDescription = null) },
                    visualTransformation = if (showPasswords) VisualTransformation.None else PasswordVisualTransformation(),
                    singleLine = true,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("profile_new_password_input")
                )
                Spacer(modifier = Modifier.height(8.dp))
                PasswordRequirementChecklist(strength = passwordStrength)
                Spacer(modifier = Modifier.height(10.dp))

                OutlinedTextField(
                    value = confirmNewPassword,
                    onValueChange = { confirmNewPassword = it },
                    label = { Text("Konfirmasi password baru") },
                    leadingIcon = { Icon(Icons.Filled.Lock, contentDescription = null) },
                    visualTransformation = if (showPasswords) VisualTransformation.None else PasswordVisualTransformation(),
                    singleLine = true,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("profile_confirm_password_input")
                )

                Spacer(modifier = Modifier.height(16.dp))
                OutlinedButton(
                    onClick = { showChangePasswordConfirm = true },
                    enabled = !isBusy,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp)
                        .testTag("change_password_button")
                ) {
                    Text("Ubah Password")
                }
            }
        }

        Spacer(modifier = Modifier.height(12.dp))
    }
}

@Composable
private fun MetadataLine(label: String, value: String) {
    Column(modifier = Modifier.padding(vertical = 4.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Text(
                text = label,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Text(
                text = value,
                style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold),
                color = MaterialTheme.colorScheme.onSurface
            )
        }
        Spacer(modifier = Modifier.height(4.dp))
        HorizontalDivider(color = MaterialTheme.colorScheme.outline.copy(alpha = 0.6f))
    }
}
