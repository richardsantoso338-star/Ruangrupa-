package com.simplecrm.portal.security

import com.simplecrm.portal.data.local.SupportCategories

sealed class ValidationResult {
    data object Valid : ValidationResult()
    data class Invalid(val message: String) : ValidationResult()

    val isValid: Boolean get() = this is Valid
    val errorOrNull: String? get() = (this as? Invalid)?.message
}

data class PasswordStrengthCheck(
    val hasMinLength: Boolean,
    val hasUppercase: Boolean,
    val hasLowercase: Boolean,
    val hasDigit: Boolean,
    val hasSpecialChar: Boolean
) {
    val isStrong: Boolean
        get() = hasMinLength && hasUppercase && hasLowercase && hasDigit && hasSpecialChar
}

object InputValidator {
    private val EMAIL_REGEX = Regex(
        "^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$"
    )
    private val PHONE_ALLOWED_REGEX = Regex("^[+]?[0-9\\s()-]{8,20}$")
    private val POSTAL_CODE_REGEX = Regex("^[0-9]{5}$")
    private val SPECIAL_CHAR_REGEX = Regex("[^A-Za-z0-9\\s]")

    fun normalizeEmail(email: String): String = email.trim().lowercase()

    fun normalizePhoneDigits(phone: String): String = phone.filter { it.isDigit() }

    fun validateFullName(name: String): ValidationResult {
        val trimmed = name.trim()
        return when {
            trimmed.isEmpty() -> ValidationResult.Invalid("Nama lengkap wajib diisi.")
            trimmed.length < 2 -> ValidationResult.Invalid("Nama lengkap minimal 2 karakter.")
            trimmed.length > 100 -> ValidationResult.Invalid("Nama lengkap maksimal 100 karakter.")
            trimmed.contains('@') || trimmed.contains('#') ->
                ValidationResult.Invalid("Pengunjung/Customer tidak diperbolehkan menggunakan karakter @ atau #.")
            else -> ValidationResult.Valid
        }
    }

    fun validateEmail(email: String): ValidationResult {
        val normalized = normalizeEmail(email)
        return when {
            normalized.isEmpty() -> ValidationResult.Invalid("Email wajib diisi.")
            normalized.startsWith("@") || normalized.startsWith("#") || normalized.contains("#") ->
                ValidationResult.Invalid("Pengunjung/Customer tidak diperbolehkan menggunakan fitur @ atau #.")
            normalized.length > 150 -> ValidationResult.Invalid("Email terlalu panjang.")
            !EMAIL_REGEX.matches(normalized) -> ValidationResult.Invalid("Format email tidak valid.")
            else -> ValidationResult.Valid
        }
    }

    fun validateLoginIdentifier(identifier: String): ValidationResult {
        val trimmed = identifier.trim()
        return when {
            trimmed.isEmpty() -> ValidationResult.Invalid("Username atau email wajib diisi.")
            trimmed.startsWith("@") || trimmed.startsWith("#") -> ValidationResult.Valid
            else -> validateEmail(trimmed)
        }
    }

    fun validatePhone(phone: String): ValidationResult {
        val trimmed = phone.trim()
        val digitsOnly = trimmed.filter { it.isDigit() }
        return when {
            trimmed.isEmpty() -> ValidationResult.Invalid("Nomor telepon wajib diisi.")
            !PHONE_ALLOWED_REGEX.matches(trimmed) || digitsOnly.length !in 8..15 ->
                ValidationResult.Invalid("Nomor telepon harus berisi 8–15 digit angka yang valid.")
            else -> ValidationResult.Valid
        }
    }

    fun validateAddress(address: String): ValidationResult {
        val trimmed = address.trim()
        return if (trimmed.length > 250) {
            ValidationResult.Invalid("Alamat maksimal 250 karakter.")
        } else {
            ValidationResult.Valid
        }
    }

    fun validateCheckoutShipping(
        province: String,
        city: String,
        district: String,
        postalCode: String,
        fullAddress: String
    ): ValidationResult {
        return when {
            province.trim().length < 2 -> ValidationResult.Invalid("Provinsi pengiriman wajib diisi.")
            city.trim().length < 2 -> ValidationResult.Invalid("Kota/Kabupaten wajib diisi.")
            district.trim().length < 2 -> ValidationResult.Invalid("Kecamatan wajib diisi.")
            !POSTAL_CODE_REGEX.matches(postalCode.trim()) ->
                ValidationResult.Invalid("Kode pos harus berupa 5 digit angka.")
            fullAddress.trim().length < 8 ->
                ValidationResult.Invalid("Alamat lengkap minimal 8 karakter.")
            fullAddress.trim().length > 250 ->
                ValidationResult.Invalid("Alamat lengkap maksimal 250 karakter.")
            else -> ValidationResult.Valid
        }
    }

    fun checkPasswordStrength(password: String): PasswordStrengthCheck {
        return PasswordStrengthCheck(
            hasMinLength = password.length >= 8,
            hasUppercase = password.any { it.isUpperCase() },
            hasLowercase = password.any { it.isLowerCase() },
            hasDigit = password.any { it.isDigit() },
            hasSpecialChar = SPECIAL_CHAR_REGEX.containsMatchIn(password)
        )
    }

    fun validatePassword(password: String): ValidationResult {
        if (password.isEmpty()) {
            return ValidationResult.Invalid("Password wajib diisi.")
        }
        val check = checkPasswordStrength(password)
        return if (!check.isStrong) {
            ValidationResult.Invalid(
                "Password minimal 8 karakter dan wajib mengandung huruf besar, huruf kecil, angka, serta simbol."
            )
        } else {
            ValidationResult.Valid
        }
    }

    fun validatePasswordConfirmation(password: String, confirmPassword: String): ValidationResult {
        return when {
            confirmPassword.isEmpty() -> ValidationResult.Invalid("Konfirmasi password wajib diisi.")
            password != confirmPassword -> ValidationResult.Invalid("Konfirmasi password tidak cocok.")
            else -> ValidationResult.Valid
        }
    }

    fun validateSupportMessage(
        senderName: String,
        senderEmail: String,
        category: String,
        subject: String,
        message: String
    ): ValidationResult {
        validateFullName(senderName).errorOrNull?.let { return ValidationResult.Invalid(it) }
        validateEmail(senderEmail).errorOrNull?.let { return ValidationResult.Invalid(it) }
        if (category !in SupportCategories.ALL) {
            return ValidationResult.Invalid("Kategori pertanyaan tidak valid.")
        }
        val cleanSubject = subject.trim()
        if (cleanSubject.length < 3) {
            return ValidationResult.Invalid("Subjek pesan minimal 3 karakter.")
        }
        if (cleanSubject.length > 120) {
            return ValidationResult.Invalid("Subjek pesan maksimal 120 karakter.")
        }
        val cleanMessage = message.trim()
        if (cleanMessage.length < 10) {
            return ValidationResult.Invalid("Isi pesan minimal 10 karakter.")
        }
        if (cleanMessage.length > 2000) {
            return ValidationResult.Invalid("Isi pesan maksimal 2000 karakter.")
        }
        return ValidationResult.Valid
    }
}
