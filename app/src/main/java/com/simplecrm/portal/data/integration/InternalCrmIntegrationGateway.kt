package com.simplecrm.portal.data.integration

import androidx.room.withTransaction
import com.simplecrm.portal.data.local.CrmDatabase
import com.simplecrm.portal.data.local.NotificationEntity
import com.simplecrm.portal.data.local.NotificationEventType
import com.simplecrm.portal.data.local.ProductEntity
import com.simplecrm.portal.data.local.TransactionEntity
import com.simplecrm.portal.data.local.TransactionItemEntity
import com.simplecrm.portal.data.local.TransactionStatus
import com.simplecrm.portal.data.repository.CustomerPortalRepository

data class InternalCrmOrderLine(
    val productId: Long,
    val quantity: Int
)

/**
 * Shared-database integration contract for Internal CRM.
 * No Internal CRM UI is built in this stage; this service defines the exact
 * relational write paths so future Internal CRM modules stay synchronized
 * with the Customer Portal (transactions, status changes, company info, support updates).
 */
class InternalCrmIntegrationGateway(
    private val database: CrmDatabase,
    private val clock: () -> Long = { System.currentTimeMillis() }
) {
    private val companyDao = database.companyDao()
    private val customerDao = database.customerDao()
    private val productDao = database.productDao()
    private val transactionDao = database.transactionDao()
    private val notificationDao = database.notificationDao()
    private val supportMessageDao = database.supportMessageDao()

    suspend fun createOrGetProduct(
        companyId: Long,
        sku: String,
        name: String,
        description: String,
        unitPrice: Double,
        flavorVariant: String = "Signature",
        category: String = "Classic Stick",
        packageSize: String = "90 ml",
        imageKey: String = "img_magnum_classic",
        stock: Int = 25,
        isFeatured: Boolean = false
    ): ProductEntity {
        productDao.getProductBySkuAndCompany(companyId, sku)?.let { return it }
        val now = clock()
        val id = productDao.insertProduct(
            ProductEntity(
                companyId = companyId,
                sku = sku,
                name = name,
                flavorVariant = flavorVariant,
                category = category,
                packageSize = packageSize,
                description = description,
                imageKey = imageKey,
                unitPrice = unitPrice,
                stock = stock,
                isFeatured = isFeatured,
                isActive = true,
                createdAt = now
            )
        )
        return productDao.getProductByIdAndCompany(id, companyId)!!
    }

    suspend fun createTransactionForCustomer(
        companyId: Long,
        customerId: Long,
        transactionNumber: String,
        lines: List<InternalCrmOrderLine>,
        status: TransactionStatus = TransactionStatus.PENDING,
        customerNotes: String? = null,
        internalNotes: String? = null,
        transactionDateEpochMs: Long = clock()
    ): Long {
        val now = clock()
        return database.withTransaction {
            val customer = customerDao.getCustomerByIdAndCompany(customerId, companyId)
                ?: throw IllegalArgumentException("Customer $customerId tidak ditemukan pada perusahaan $companyId")

            val itemEntities = lines.map { line ->
                require(line.quantity > 0) { "Quantity harus lebih dari 0" }
                val product = productDao.getProductByIdAndCompany(line.productId, companyId)
                    ?: throw IllegalArgumentException("Product ${line.productId} tidak ditemukan")
                val lineTotal = product.unitPrice * line.quantity
                TransactionItemEntity(
                    transactionId = 0L,
                    productId = product.id,
                    productNameSnapshot = product.name,
                    quantity = line.quantity,
                    unitPrice = product.unitPrice,
                    lineTotal = lineTotal
                )
            }

            val totalAmount = itemEntities.sumOf { it.lineTotal }
            val txId = transactionDao.insertTransaction(
                TransactionEntity(
                    companyId = companyId,
                    customerId = customer.id,
                    transactionNumber = transactionNumber,
                    transactionDate = transactionDateEpochMs,
                    totalAmount = totalAmount,
                    status = status.label,
                    customerNotes = customerNotes,
                    internalNotes = internalNotes,
                    createdAt = now,
                    updatedAt = now
                )
            )

            transactionDao.insertTransactionItems(itemEntities.map { it.copy(transactionId = txId) })

            notificationDao.insertNotification(
                NotificationEntity(
                    companyId = companyId,
                    customerId = customer.id,
                    eventType = NotificationEventType.TRANSACTION_CREATED,
                    title = "Transaksi baru $transactionNumber",
                    message = "Transaksi baru dengan status ${status.label} telah dicatat pada akun Anda.",
                    targetRoute = "${CustomerPortalRepository.ROUTE_TRANSACTIONS}/$txId",
                    referenceId = txId,
                    isRead = false,
                    createdAt = now
                )
            )
            txId
        }
    }

    suspend fun updateTransactionStatus(
        companyId: Long,
        transactionId: Long,
        newStatus: TransactionStatus
    ) {
        val now = clock()
        database.withTransaction {
            val existing = transactionDao.getTransactionByIdAndCompany(transactionId, companyId)
                ?: throw IllegalArgumentException("Transaksi tidak ditemukan")

            transactionDao.updateTransactionStatusForInternalCrm(
                transactionId = transactionId,
                companyId = companyId,
                newStatus = newStatus.label,
                updatedAt = now
            )

            notificationDao.insertNotification(
                NotificationEntity(
                    companyId = companyId,
                    customerId = existing.customerId,
                    eventType = NotificationEventType.TRANSACTION_STATUS_CHANGED,
                    title = "Status transaksi diperbarui",
                    message = "Transaksi ${existing.transactionNumber} kini berstatus ${newStatus.label}.",
                    targetRoute = "${CustomerPortalRepository.ROUTE_TRANSACTIONS}/$transactionId",
                    referenceId = transactionId,
                    isRead = false,
                    createdAt = now
                )
            )
        }
    }

    suspend fun updateSupportMessageStatus(
        companyId: Long,
        messageId: Long,
        newStatus: String
    ) {
        val now = clock()
        database.withTransaction {
            val msg = supportMessageDao.getMessageByIdAndCompany(messageId, companyId)
                ?: throw IllegalArgumentException("Pesan bantuan tidak ditemukan")
            supportMessageDao.updateMessageStatusForInternalCrm(messageId, companyId, newStatus, now)
            notificationDao.insertNotification(
                NotificationEntity(
                    companyId = companyId,
                    customerId = msg.customerId,
                    eventType = NotificationEventType.SUPPORT_UPDATE,
                    title = "Pembaruan pesan bantuan",
                    message = "Status tiket \"${msg.subject}\" kini: $newStatus.",
                    targetRoute = CustomerPortalRepository.ROUTE_HELP,
                    referenceId = messageId,
                    isRead = false,
                    createdAt = now
                )
            )
        }
    }

    suspend fun publishCompanyAnnouncement(
        companyId: Long,
        announcement: String
    ) {
        val now = clock()
        database.withTransaction {
            val company = companyDao.getCompanyById(companyId)
                ?: throw IllegalArgumentException("Perusahaan tidak ditemukan")
            companyDao.updateCompany(
                company.copy(
                    latestAnnouncement = announcement,
                    announcementUpdatedAt = now
                )
            )
            val customers = customerDao.getCustomersByCompany(companyId)
            customers.forEach { customer ->
                notificationDao.insertNotification(
                    NotificationEntity(
                        companyId = companyId,
                        customerId = customer.id,
                        eventType = NotificationEventType.COMPANY_INFO,
                        title = "Informasi terbaru dari ${company.name}",
                        message = announcement,
                        targetRoute = CustomerPortalRepository.ROUTE_HOME,
                        referenceId = null,
                        isRead = false,
                        createdAt = now
                    )
                )
            }
        }
    }
}
