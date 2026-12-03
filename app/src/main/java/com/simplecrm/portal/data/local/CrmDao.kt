package com.simplecrm.portal.data.local

import androidx.room.Dao
import androidx.room.Embedded
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Relation
import androidx.room.Transaction
import androidx.room.Update
import kotlinx.coroutines.flow.Flow

data class TransactionWithItems(
    @Embedded val transaction: TransactionEntity,
    @Relation(
        parentColumn = "id",
        entityColumn = "transaction_id"
    )
    val items: List<TransactionItemEntity>
)

data class ProductSalesStat(
    val productId: Long,
    val totalSold: Int
)

data class B2bCompanyWithRelations(
    @Embedded val company: B2bCompanyEntity,
    @Relation(
        parentColumn = "id",
        entityColumn = "b2b_company_id"
    )
    val pics: List<B2bPicEntity>,
    @Relation(
        parentColumn = "id",
        entityColumn = "b2b_company_id"
    )
    val activities: List<B2bActivityEntity>
)

@Dao
interface CompanyDao {
    @Insert(onConflict = OnConflictStrategy.ABORT)
    suspend fun insertCompany(company: CompanyEntity): Long

    @Update
    suspend fun updateCompany(company: CompanyEntity)

    @Query("SELECT * FROM companies WHERE id = :companyId LIMIT 1")
    suspend fun getCompanyById(companyId: Long): CompanyEntity?

    @Query("SELECT * FROM companies WHERE id = :companyId LIMIT 1")
    fun observeCompanyById(companyId: Long): Flow<CompanyEntity?>

    @Query("SELECT * FROM companies ORDER BY id ASC LIMIT 1")
    suspend fun getDefaultCompany(): CompanyEntity?

    @Query("SELECT * FROM companies ORDER BY id ASC LIMIT 1")
    fun observeDefaultCompany(): Flow<CompanyEntity?>

    @Query("SELECT COUNT(*) FROM companies")
    suspend fun countCompanies(): Int
}

@Dao
interface UserDao {
    @Insert(onConflict = OnConflictStrategy.ABORT)
    suspend fun insertUser(user: UserEntity): Long

    @Query("SELECT * FROM users WHERE email = :email LIMIT 1")
    suspend fun getUserByEmail(email: String): UserEntity?

    @Query("SELECT * FROM users WHERE email = :email AND id != :excludeUserId LIMIT 1")
    suspend fun getUserByEmailExcludingId(email: String, excludeUserId: Long): UserEntity?

    @Query("SELECT * FROM users WHERE id = :userId LIMIT 1")
    suspend fun getUserById(userId: Long): UserEntity?

    @Query("SELECT * FROM users WHERE id = :userId AND company_id = :companyId LIMIT 1")
    suspend fun getUserByIdAndCompany(userId: Long, companyId: Long): UserEntity?

    @Query("SELECT * FROM users WHERE id = :userId AND company_id = :companyId LIMIT 1")
    fun observeUserByIdAndCompany(userId: Long, companyId: Long): Flow<UserEntity?>

    @Query(
        "UPDATE users SET failed_login_attempts = :attempts, locked_until_epoch_ms = :lockedUntil, updated_at = :updatedAt " +
            "WHERE id = :userId"
    )
    suspend fun updateLoginAttempts(userId: Long, attempts: Int, lockedUntil: Long, updatedAt: Long)

    @Query(
        "UPDATE users SET email = :newEmail, updated_at = :updatedAt " +
            "WHERE id = :userId AND company_id = :companyId"
    )
    suspend fun updateEmail(userId: Long, companyId: Long, newEmail: String, updatedAt: Long): Int

    @Query(
        "UPDATE users SET password_hash = :passwordHash, password_salt = :passwordSalt, " +
            "failed_login_attempts = 0, locked_until_epoch_ms = 0, updated_at = :updatedAt " +
            "WHERE id = :userId AND company_id = :companyId"
    )
    suspend fun updatePassword(
        userId: Long,
        companyId: Long,
        passwordHash: String,
        passwordSalt: String,
        updatedAt: Long
    ): Int

    @Query("UPDATE users SET status = :status, updated_at = :updatedAt WHERE id = :userId AND company_id = :companyId")
    suspend fun updateStatus(userId: Long, companyId: Long, status: String, updatedAt: Long): Int

    @Query("SELECT * FROM users WHERE company_id = :companyId ORDER BY created_at DESC")
    fun observeUsersByCompany(companyId: Long): Flow<List<UserEntity>>
}

@Dao
interface CustomerDao {
    @Insert(onConflict = OnConflictStrategy.ABORT)
    suspend fun insertCustomer(customer: CustomerEntity): Long

    @Query("SELECT * FROM customers WHERE user_id = :userId LIMIT 1")
    suspend fun getCustomerByUserId(userId: Long): CustomerEntity?

    @Query("SELECT * FROM customers WHERE company_id = :companyId AND email = :email LIMIT 1")
    suspend fun getCustomerByEmailAndCompany(companyId: Long, email: String): CustomerEntity?

    @Query("SELECT * FROM customers WHERE company_id = :companyId AND phone = :phone LIMIT 1")
    suspend fun getCustomerByPhoneAndCompany(companyId: Long, phone: String): CustomerEntity?

    @Query("UPDATE customers SET user_id = :userId, full_name = :fullName, phone = :phone, updated_at = :updatedAt WHERE id = :customerId")
    suspend fun linkUserToGuestCustomer(
        customerId: Long,
        userId: Long,
        fullName: String,
        phone: String,
        updatedAt: Long
    ): Int

    @Query("SELECT * FROM customers WHERE id = :customerId AND company_id = :companyId LIMIT 1")
    suspend fun getCustomerByIdAndCompany(customerId: Long, companyId: Long): CustomerEntity?

    @Query("SELECT * FROM customers WHERE id = :customerId AND company_id = :companyId LIMIT 1")
    fun observeCustomerByIdAndCompany(customerId: Long, companyId: Long): Flow<CustomerEntity?>

    @Query("SELECT * FROM customers WHERE company_id = :companyId")
    suspend fun getCustomersByCompany(companyId: Long): List<CustomerEntity>

    @Query("SELECT * FROM customers WHERE company_id = :companyId ORDER BY registered_at DESC")
    fun observeCustomersByCompany(companyId: Long): Flow<List<CustomerEntity>>

    @Query(
        "UPDATE customers SET full_name = :fullName, phone = :phone, address = :address, updated_at = :updatedAt " +
            "WHERE id = :customerId AND user_id = :userId AND company_id = :companyId"
    )
    suspend fun updateProfileFields(
        customerId: Long,
        userId: Long,
        companyId: Long,
        fullName: String,
        phone: String,
        address: String,
        updatedAt: Long
    ): Int

    @Query("UPDATE customers SET email = :email, updated_at = :updatedAt WHERE id = :customerId AND company_id = :companyId")
    suspend fun updateCustomerEmail(customerId: Long, companyId: Long, email: String, updatedAt: Long): Int

    @Query(
        "UPDATE customers SET whatsapp = :whatsapp, city = :city, category = :category, " +
            "crm_status = :crmStatus, internal_notes = :internalNotes, updated_at = :updatedAt " +
            "WHERE id = :customerId AND company_id = :companyId"
    )
    suspend fun updateB2cCrmProfile(
        customerId: Long,
        companyId: Long,
        whatsapp: String,
        city: String,
        category: String,
        crmStatus: String,
        internalNotes: String,
        updatedAt: Long
    ): Int

    @Query(
        "UPDATE customers SET customer_code = :customerCode, city = CASE WHEN city = '' THEN :city ELSE city END, " +
            "whatsapp = CASE WHEN whatsapp = '' THEN :whatsapp ELSE whatsapp END, updated_at = :updatedAt " +
            "WHERE id = :customerId AND company_id = :companyId"
    )
    suspend fun enrichCustomerMetadataIfBlank(
        customerId: Long,
        companyId: Long,
        customerCode: String,
        city: String,
        whatsapp: String,
        updatedAt: Long
    ): Int
}

@Dao
interface ProductDao {
    @Insert(onConflict = OnConflictStrategy.ABORT)
    suspend fun insertProduct(product: ProductEntity): Long

    @Update
    suspend fun updateProduct(product: ProductEntity)

    @Query("SELECT * FROM products WHERE company_id = :companyId AND is_active = 1 ORDER BY created_at DESC, id ASC")
    suspend fun getActiveProductsByCompany(companyId: Long): List<ProductEntity>

    @Query("SELECT * FROM products WHERE company_id = :companyId AND is_active = 1 ORDER BY created_at DESC, id ASC")
    fun observeActiveProductsByCompany(companyId: Long): Flow<List<ProductEntity>>

    @Query("SELECT * FROM products WHERE company_id = :companyId ORDER BY id ASC")
    fun observeAllProductsByCompany(companyId: Long): Flow<List<ProductEntity>>

    @Query("SELECT * FROM products WHERE id = :productId AND company_id = :companyId LIMIT 1")
    suspend fun getProductByIdAndCompany(productId: Long, companyId: Long): ProductEntity?

    @Query("SELECT * FROM products WHERE company_id = :companyId AND sku = :sku LIMIT 1")
    suspend fun getProductBySkuAndCompany(companyId: Long, sku: String): ProductEntity?

    @Query("UPDATE products SET stock = stock - :qty WHERE id = :productId AND company_id = :companyId AND stock >= :qty")
    suspend fun decrementStockIfAvailable(productId: Long, companyId: Long, qty: Int): Int

    @Query(
        "UPDATE products SET stock = :stock, unit_price = :unitPrice, promo_active = :promoActive, " +
            "promo_discount_percent = :promoDiscountPercent, promo_label = :promoLabel, is_active = :isActive " +
            "WHERE id = :productId AND company_id = :companyId"
    )
    suspend fun updateCatalogProduct(
        productId: Long,
        companyId: Long,
        stock: Int,
        unitPrice: Double,
        promoActive: Boolean,
        promoDiscountPercent: Int,
        promoLabel: String,
        isActive: Boolean
    ): Int
}

@Dao
interface CartDao {
    @Query("SELECT * FROM cart_items WHERE company_id = :companyId ORDER BY added_at ASC, id ASC")
    fun observeCartItems(companyId: Long): Flow<List<CartItemEntity>>

    @Query("SELECT * FROM cart_items WHERE company_id = :companyId ORDER BY added_at ASC, id ASC")
    suspend fun getCartItems(companyId: Long): List<CartItemEntity>

    @Query("SELECT * FROM cart_items WHERE company_id = :companyId AND product_id = :productId LIMIT 1")
    suspend fun getCartItem(companyId: Long, productId: Long): CartItemEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertCartItem(item: CartItemEntity): Long

    @Query("UPDATE cart_items SET quantity = :quantity, updated_at = :updatedAt WHERE company_id = :companyId AND product_id = :productId")
    suspend fun updateQuantity(companyId: Long, productId: Long, quantity: Int, updatedAt: Long): Int

    @Query("DELETE FROM cart_items WHERE company_id = :companyId AND product_id = :productId")
    suspend fun deleteCartItem(companyId: Long, productId: Long): Int

    @Query("DELETE FROM cart_items WHERE company_id = :companyId")
    suspend fun clearCart(companyId: Long): Int
}

@Dao
interface TransactionDao {
    @Insert(onConflict = OnConflictStrategy.ABORT)
    suspend fun insertTransaction(transaction: TransactionEntity): Long

    @Insert(onConflict = OnConflictStrategy.ABORT)
    suspend fun insertTransactionItems(items: List<TransactionItemEntity>): List<Long>

    @Query(
        "SELECT ti.product_id AS productId, SUM(ti.quantity) AS totalSold " +
            "FROM transaction_items ti " +
            "INNER JOIN transactions t ON t.id = ti.transaction_id " +
            "WHERE t.company_id = :companyId AND UPPER(t.status) != 'CANCELLED' " +
            "GROUP BY ti.product_id " +
            "ORDER BY totalSold DESC"
    )
    fun observeProductSalesStats(companyId: Long): Flow<List<ProductSalesStat>>

    @Transaction
    @Query(
        "SELECT * FROM transactions WHERE customer_id = :customerId AND company_id = :companyId " +
            "ORDER BY transaction_date DESC, id DESC"
    )
    fun observeTransactionsForCustomer(customerId: Long, companyId: Long): Flow<List<TransactionWithItems>>

    @Transaction
    @Query(
        "SELECT * FROM transactions WHERE customer_id = :customerId AND company_id = :companyId " +
            "ORDER BY transaction_date DESC, id DESC"
    )
    suspend fun getTransactionsForCustomer(customerId: Long, companyId: Long): List<TransactionWithItems>

    @Transaction
    @Query(
        "SELECT * FROM transactions WHERE id = :transactionId AND customer_id = :customerId AND company_id = :companyId LIMIT 1"
    )
    suspend fun getTransactionDetailForCustomer(
        transactionId: Long,
        customerId: Long,
        companyId: Long
    ): TransactionWithItems?

    @Transaction
    @Query(
        "SELECT * FROM transactions WHERE UPPER(transaction_number) = UPPER(:orderNumber) AND company_id = :companyId LIMIT 1"
    )
    suspend fun getTransactionByOrderNumber(
        orderNumber: String,
        companyId: Long
    ): TransactionWithItems?

    @Transaction
    @Query(
        "SELECT * FROM transactions WHERE UPPER(transaction_number) = UPPER(:orderNumber) AND company_id = :companyId LIMIT 1"
    )
    fun observeTransactionByOrderNumber(
        orderNumber: String,
        companyId: Long
    ): Flow<TransactionWithItems?>

    @Query("SELECT * FROM transactions WHERE id = :transactionId AND company_id = :companyId LIMIT 1")
    suspend fun getTransactionByIdAndCompany(transactionId: Long, companyId: Long): TransactionEntity?

    @Query(
        "UPDATE transactions SET status = :newStatus, updated_at = :updatedAt " +
            "WHERE id = :transactionId AND company_id = :companyId"
    )
    suspend fun updateTransactionStatusForInternalCrm(
        transactionId: Long,
        companyId: Long,
        newStatus: String,
        updatedAt: Long
    ): Int

    @Transaction
    @Query(
        "SELECT * FROM transactions WHERE company_id = :companyId " +
            "ORDER BY transaction_date DESC, id DESC"
    )
    fun observeAllTransactionsByCompany(companyId: Long): Flow<List<TransactionWithItems>>

    @Query(
        "UPDATE transactions SET status = :newStatus, customer_notes = :customerNotes, " +
            "internal_notes = :internalNotes, shipping_tracking_info = :shippingTrackingInfo, " +
            "updated_at = :updatedAt " +
            "WHERE id = :transactionId AND company_id = :companyId"
    )
    suspend fun updateTransactionByStaff(
        transactionId: Long,
        companyId: Long,
        newStatus: String,
        customerNotes: String?,
        internalNotes: String?,
        shippingTrackingInfo: String?,
        updatedAt: Long
    ): Int

    @Query(
        "UPDATE transactions SET payment_method = :paymentMethod, payment_status = :paymentStatus, " +
            "payment_reference = :paymentReference, paid_at_epoch_ms = :paidAtEpochMs, " +
            "status = :orderStatus, updated_at = :updatedAt " +
            "WHERE id = :transactionId AND company_id = :companyId"
    )
    suspend fun updatePaymentDetails(
        transactionId: Long,
        companyId: Long,
        paymentMethod: String,
        paymentStatus: String,
        paymentReference: String?,
        paidAtEpochMs: Long?,
        orderStatus: String,
        updatedAt: Long
    ): Int
}

@Dao
interface NotificationDao {
    @Insert(onConflict = OnConflictStrategy.ABORT)
    suspend fun insertNotification(notification: NotificationEntity): Long

    @Query(
        "SELECT * FROM notifications WHERE customer_id = :customerId AND company_id = :companyId " +
            "ORDER BY created_at DESC, id DESC"
    )
    fun observeNotificationsForCustomer(customerId: Long, companyId: Long): Flow<List<NotificationEntity>>

    @Query(
        "SELECT * FROM notifications WHERE customer_id = :customerId AND company_id = :companyId " +
            "ORDER BY created_at DESC, id DESC"
    )
    suspend fun getNotificationsForCustomer(customerId: Long, companyId: Long): List<NotificationEntity>

    @Query(
        "SELECT COUNT(*) FROM notifications WHERE customer_id = :customerId AND company_id = :companyId AND is_read = 0"
    )
    fun observeUnreadCount(customerId: Long, companyId: Long): Flow<Int>

    @Query(
        "UPDATE notifications SET is_read = 1 " +
            "WHERE id = :notificationId AND customer_id = :customerId AND company_id = :companyId"
    )
    suspend fun markAsRead(notificationId: Long, customerId: Long, companyId: Long): Int

    @Query(
        "UPDATE notifications SET is_read = 1 " +
            "WHERE customer_id = :customerId AND company_id = :companyId AND is_read = 0"
    )
    suspend fun markAllAsRead(customerId: Long, companyId: Long): Int
}

@Dao
interface SupportMessageDao {
    @Insert(onConflict = OnConflictStrategy.ABORT)
    suspend fun insertMessage(message: SupportMessageEntity): Long

    @Query(
        "SELECT * FROM support_messages WHERE customer_id = :customerId AND company_id = :companyId " +
            "ORDER BY created_at DESC, id DESC"
    )
    fun observeMessagesForCustomer(customerId: Long, companyId: Long): Flow<List<SupportMessageEntity>>

    @Query(
        "SELECT * FROM support_messages WHERE customer_id = :customerId AND company_id = :companyId " +
            "ORDER BY created_at DESC, id DESC"
    )
    suspend fun getMessagesForCustomer(customerId: Long, companyId: Long): List<SupportMessageEntity>

    @Query(
        "SELECT COUNT(*) FROM support_messages " +
            "WHERE customer_id = :customerId AND company_id = :companyId AND created_at >= :sinceEpochMs"
    )
    suspend fun countRecentMessages(customerId: Long, companyId: Long, sinceEpochMs: Long): Int

    @Query(
        "SELECT MAX(created_at) FROM support_messages " +
            "WHERE customer_id = :customerId AND company_id = :companyId"
    )
    suspend fun getLastMessageTimestamp(customerId: Long, companyId: Long): Long?

    @Query("SELECT * FROM support_messages WHERE id = :messageId AND company_id = :companyId LIMIT 1")
    suspend fun getMessageByIdAndCompany(messageId: Long, companyId: Long): SupportMessageEntity?

    @Query(
        "UPDATE support_messages SET status = :status, updated_at = :updatedAt " +
            "WHERE id = :messageId AND company_id = :companyId"
    )
    suspend fun updateMessageStatusForInternalCrm(
        messageId: Long,
        companyId: Long,
        status: String,
        updatedAt: Long
    ): Int

    @Query(
        "UPDATE support_messages SET status = :status, resolution_note = :resolutionNote, " +
            "handled_by = :handledBy, updated_at = :updatedAt " +
            "WHERE id = :messageId AND company_id = :companyId"
    )
    suspend fun updateMessageResolutionForInternalCrm(
        messageId: Long,
        companyId: Long,
        status: String,
        resolutionNote: String,
        handledBy: String,
        updatedAt: Long
    ): Int

    @Query("SELECT * FROM support_messages WHERE company_id = :companyId ORDER BY created_at DESC, id DESC")
    fun observeAllMessagesByCompany(companyId: Long): Flow<List<SupportMessageEntity>>
}

@Dao
interface PasswordResetTokenDao {
    @Insert(onConflict = OnConflictStrategy.ABORT)
    suspend fun insertToken(token: PasswordResetTokenEntity): Long

    @Query("UPDATE password_reset_tokens SET used_at = :usedAt WHERE user_id = :userId AND used_at IS NULL")
    suspend fun invalidateActiveTokensForUser(userId: Long, usedAt: Long)

    @Query(
        "SELECT * FROM password_reset_tokens " +
            "WHERE token_hash = :tokenHash AND used_at IS NULL AND expires_at >= :nowEpochMs LIMIT 1"
    )
    suspend fun findValidTokenByHash(tokenHash: String, nowEpochMs: Long): PasswordResetTokenEntity?

    @Query("UPDATE password_reset_tokens SET used_at = :usedAt WHERE id = :tokenId AND used_at IS NULL")
    suspend fun markTokenUsed(tokenId: Long, usedAt: Long): Int
}

@Dao
interface B2cCustomerActivityDao {
    @Insert(onConflict = OnConflictStrategy.ABORT)
    suspend fun insertActivity(activity: B2cCustomerActivityEntity): Long

    @Query(
        "SELECT * FROM b2c_customer_activities WHERE company_id = :companyId " +
            "ORDER BY created_at DESC, id DESC"
    )
    fun observeAllByCompany(companyId: Long): Flow<List<B2cCustomerActivityEntity>>

    @Query(
        "UPDATE b2c_customer_activities SET is_follow_up_done = :done " +
            "WHERE id = :activityId AND company_id = :companyId"
    )
    suspend fun setFollowUpDone(activityId: Long, companyId: Long, done: Boolean): Int
}

@Dao
interface B2bDao {
    @Insert(onConflict = OnConflictStrategy.ABORT)
    suspend fun insertCompany(company: B2bCompanyEntity): Long

    @Update
    suspend fun updateCompany(company: B2bCompanyEntity)

    @Insert(onConflict = OnConflictStrategy.ABORT)
    suspend fun insertPic(pic: B2bPicEntity): Long

    @Update
    suspend fun updatePic(pic: B2bPicEntity)

    @Query("DELETE FROM b2b_pics WHERE id = :picId AND company_id = :companyId")
    suspend fun deletePic(picId: Long, companyId: Long): Int

    @Insert(onConflict = OnConflictStrategy.ABORT)
    suspend fun insertActivity(activity: B2bActivityEntity): Long

    @Query(
        "UPDATE b2b_activities SET is_follow_up_done = :done " +
            "WHERE id = :activityId AND company_id = :companyId"
    )
    suspend fun setActivityFollowUpDone(activityId: Long, companyId: Long, done: Boolean): Int

    @Query("SELECT COUNT(*) FROM b2b_companies WHERE company_id = :companyId")
    suspend fun countB2bCompanies(companyId: Long): Int

    @Query("SELECT * FROM b2b_companies WHERE id = :b2bCompanyId AND company_id = :companyId LIMIT 1")
    suspend fun getB2bCompanyById(b2bCompanyId: Long, companyId: Long): B2bCompanyEntity?

    @Query("SELECT * FROM b2b_pics WHERE b2b_company_id = :b2bCompanyId AND company_id = :companyId ORDER BY is_primary DESC, id ASC")
    suspend fun getPicsForB2bCompany(b2bCompanyId: Long, companyId: Long): List<B2bPicEntity>

    @Query("SELECT * FROM b2b_activities WHERE b2b_company_id = :b2bCompanyId AND company_id = :companyId ORDER BY created_at DESC, id DESC")
    suspend fun getActivitiesForB2bCompany(b2bCompanyId: Long, companyId: Long): List<B2bActivityEntity>

    @Transaction
    @Query("SELECT * FROM b2b_companies WHERE company_id = :companyId ORDER BY updated_at DESC, id DESC")
    fun observeAllB2bCompaniesWithRelations(companyId: Long): Flow<List<B2bCompanyWithRelations>>
}
