package com.simplecrm.portal.ui

import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

object PortalFormatters {
    private val indonesiaLocale = Locale("id", "ID")

    fun formatCurrencyIdr(amount: Double): String {
        val formatter = NumberFormat.getCurrencyInstance(indonesiaLocale)
        formatter.maximumFractionDigits = 0
        return formatter.format(amount)
    }

    fun formatDate(epochMs: Long): String {
        val sdf = SimpleDateFormat("dd MMM yyyy", indonesiaLocale)
        return sdf.format(Date(epochMs))
    }

    fun formatDateTime(epochMs: Long): String {
        val sdf = SimpleDateFormat("dd MMM yyyy, HH:mm", indonesiaLocale)
        return sdf.format(Date(epochMs))
    }
}
