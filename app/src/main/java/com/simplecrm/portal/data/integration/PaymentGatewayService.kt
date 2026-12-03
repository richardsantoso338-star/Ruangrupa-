package com.simplecrm.portal.data.integration

import com.simplecrm.portal.domain.PaymentGatewayStatusInfo
import com.simplecrm.portal.security.SecurityUtils
import com.simplecrm.portal.BuildConfig
import java.security.MessageDigest
import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec

data class PaymentWebhookPayload(
    val orderNumber: String,
    val grossAmountIdr: Long,
    val transactionStatus: String,
    val paymentReference: String,
    val signatureKey: String
)

sealed class PaymentVerificationOutcome {
    data class VerifiedPaid(val paymentReference: String, val providerLabel: String) : PaymentVerificationOutcome()
    data class StillPending(val message: String) : PaymentVerificationOutcome()
    data class Rejected(val reason: String) : PaymentVerificationOutcome()
}

interface PaymentGatewayVerifier {
    fun getStatusInfo(): PaymentGatewayStatusInfo
    suspend fun verifyPaymentWithBackend(
        orderNumber: String,
        expectedAmountIdr: Long,
        selectedMethod: String,
        webhookPayload: PaymentWebhookPayload? = null
    ): PaymentVerificationOutcome
}

/**
 * Payment gateway configuration & cryptographic webhook signature verifier.
 * Never auto-approves payments without real merchant credentials & a valid signed confirmation.
 */
class BuildConfigPaymentGatewayVerifier(
    private val provider: String = BuildConfig.PAYMENT_GATEWAY_PROVIDER,
    private val merchantId: String = BuildConfig.PAYMENT_GATEWAY_MERCHANT_ID,
    private val clientKey: String = BuildConfig.PAYMENT_GATEWAY_CLIENT_KEY,
    private val serverKey: String = BuildConfig.PAYMENT_GATEWAY_SERVER_KEY
) : PaymentGatewayVerifier {

    private fun isPlaceholder(value: String): Boolean {
        val clean = value.trim()
        return clean.isEmpty() ||
            clean.equals("UNCONFIGURED", ignoreCase = true) ||
            clean.startsWith("YOUR_", ignoreCase = true)
    }

    fun isLiveGatewayConfigured(): Boolean {
        return !isPlaceholder(provider) &&
            !isPlaceholder(merchantId) &&
            !isPlaceholder(clientKey) &&
            !isPlaceholder(serverKey)
    }

    override fun getStatusInfo(): PaymentGatewayStatusInfo {
        val configured = isLiveGatewayConfigured()
        return if (configured) {
            PaymentGatewayStatusInfo(
                providerName = provider,
                isConfigured = true,
                availableMethods = listOf("QRIS", "Virtual Account Bank", "E-Wallet"),
                statusNotice = "Gateway $provider terhubung. Pembayaran dikonfirmasi otomatis setelah webhook settlement valid diterima."
            )
        } else {
            PaymentGatewayStatusInfo(
                providerName = "Belum Dikonfigurasi",
                isConfigured = false,
                availableMethods = listOf(
                    "Virtual Account Bank (Menunggu Gateway)",
                    "QRIS (Menunggu Gateway)",
                    "Konfirmasi Verifikasi Admin/Finance"
                ),
                statusNotice = "Kredensial Payment Gateway eksternal belum diatur di Secrets/Environment. Status pembayaran tetap Menunggu Verifikasi hingga konfirmasi valid dari backend/gateway atau verifikasi resmi tim Admin."
            )
        }
    }

    override suspend fun verifyPaymentWithBackend(
        orderNumber: String,
        expectedAmountIdr: Long,
        selectedMethod: String,
        webhookPayload: PaymentWebhookPayload?
    ): PaymentVerificationOutcome {
        if (!isLiveGatewayConfigured()) {
            return PaymentVerificationOutcome.StillPending(
                "Payment Gateway belum dikonfigurasi pada backend (kredensial merchant/server key belum tersedia). Pesanan dicatat dengan status Menunggu Verifikasi."
            )
        }

        if (webhookPayload == null) {
            return PaymentVerificationOutcome.StillPending(
                "Belum ada notifikasi settlement dari gateway $provider untuk pesanan $orderNumber."
            )
        }

        if (!webhookPayload.orderNumber.equals(orderNumber, ignoreCase = true)) {
            return PaymentVerificationOutcome.Rejected("Nomor pesanan pada webhook tidak cocok.")
        }
        if (webhookPayload.grossAmountIdr != expectedAmountIdr) {
            return PaymentVerificationOutcome.Rejected("Nominal pembayaran pada webhook tidak sesuai total pesanan.")
        }

        val expectedSig = computeWebhookSignature(
            orderNumber = webhookPayload.orderNumber,
            grossAmountIdr = webhookPayload.grossAmountIdr,
            serverKey = serverKey
        )
        val validSig = MessageDigest.isEqual(
            expectedSig.toByteArray(Charsets.UTF_8),
            webhookPayload.signatureKey.trim().lowercase().toByteArray(Charsets.UTF_8)
        )
        if (!validSig) {
            return PaymentVerificationOutcome.Rejected("Tanda tangan webhook payment gateway tidak valid.")
        }

        return when (webhookPayload.transactionStatus.lowercase()) {
            "settlement", "capture", "paid" -> PaymentVerificationOutcome.VerifiedPaid(
                paymentReference = webhookPayload.paymentReference.ifBlank { "$provider-$orderNumber" },
                providerLabel = provider
            )
            "pending" -> PaymentVerificationOutcome.StillPending("Pembayaran masih berstatus pending di gateway $provider.")
            else -> PaymentVerificationOutcome.Rejected("Status pembayaran ditolak gateway: ${webhookPayload.transactionStatus}.")
        }
    }

    companion object {
        fun computeWebhookSignature(orderNumber: String, grossAmountIdr: Long, serverKey: String): String {
            return SecurityUtils.sha256Hex("${orderNumber.uppercase()}:$grossAmountIdr:$serverKey").lowercase()
        }

        @Suppress("unused")
        fun computeHmacSha256(data: String, secret: String): String {
            val mac = Mac.getInstance("HmacSHA256")
            mac.init(SecretKeySpec(secret.toByteArray(Charsets.UTF_8), "HmacSHA256"))
            return mac.doFinal(data.toByteArray(Charsets.UTF_8))
                .joinToString("") { "%02x".format(it) }
        }
    }
}
