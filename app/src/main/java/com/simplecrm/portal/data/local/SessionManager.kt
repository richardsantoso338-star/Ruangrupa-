package com.simplecrm.portal.data.local

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.simplecrm.portal.domain.B2bAddCompanyDraft
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

private val Context.portalSessionDataStore: DataStore<Preferences> by preferencesDataStore(
    name = "simple_crm_portal_session"
)

private val Context.b2bDraftDataStore: DataStore<Preferences> by preferencesDataStore(
    name = "simple_crm_b2b_draft"
)

data class PortalSession(
    val sessionToken: String,
    val userId: Long,
    val customerId: Long,
    val companyId: Long,
    val role: String = UserRole.CUSTOMER,
    val createdAt: Long,
    val expiresAt: Long
) {
    fun isExpired(nowEpochMs: Long = System.currentTimeMillis()): Boolean = nowEpochMs >= expiresAt
}

interface SessionStorage {
    val sessionFlow: Flow<PortalSession?>
    suspend fun getSession(): PortalSession?
    suspend fun saveSession(session: PortalSession)
    suspend fun clearSession()
}

class DataStoreSessionStorage(private val context: Context) : SessionStorage {
    private object Keys {
        val SESSION_TOKEN = stringPreferencesKey("session_token")
        val USER_ID = longPreferencesKey("user_id")
        val CUSTOMER_ID = longPreferencesKey("customer_id")
        val COMPANY_ID = longPreferencesKey("company_id")
        val ROLE = stringPreferencesKey("role")
        val CREATED_AT = longPreferencesKey("created_at")
        val EXPIRES_AT = longPreferencesKey("expires_at")
    }

    override val sessionFlow: Flow<PortalSession?> = context.portalSessionDataStore.data.map { prefs ->
        parseSession(prefs)
    }

    override suspend fun getSession(): PortalSession? {
        return parseSession(context.portalSessionDataStore.data.first())
    }

    override suspend fun saveSession(session: PortalSession) {
        context.portalSessionDataStore.edit { prefs ->
            prefs[Keys.SESSION_TOKEN] = session.sessionToken
            prefs[Keys.USER_ID] = session.userId
            prefs[Keys.CUSTOMER_ID] = session.customerId
            prefs[Keys.COMPANY_ID] = session.companyId
            prefs[Keys.ROLE] = session.role
            prefs[Keys.CREATED_AT] = session.createdAt
            prefs[Keys.EXPIRES_AT] = session.expiresAt
        }
    }

    override suspend fun clearSession() {
        context.portalSessionDataStore.edit { prefs ->
            prefs.remove(Keys.SESSION_TOKEN)
            prefs.remove(Keys.USER_ID)
            prefs.remove(Keys.CUSTOMER_ID)
            prefs.remove(Keys.COMPANY_ID)
            prefs.remove(Keys.ROLE)
            prefs.remove(Keys.CREATED_AT)
            prefs.remove(Keys.EXPIRES_AT)
        }
    }

    private fun parseSession(prefs: Preferences): PortalSession? {
        val token = prefs[Keys.SESSION_TOKEN] ?: return null
        val userId = prefs[Keys.USER_ID] ?: return null
        val customerId = prefs[Keys.CUSTOMER_ID] ?: 0L
        val companyId = prefs[Keys.COMPANY_ID] ?: return null
        val role = prefs[Keys.ROLE] ?: UserRole.CUSTOMER
        val createdAt = prefs[Keys.CREATED_AT] ?: return null
        val expiresAt = prefs[Keys.EXPIRES_AT] ?: return null
        if (token.isBlank() || userId <= 0L || companyId <= 0L) return null
        if (role == UserRole.CUSTOMER && customerId <= 0L) return null
        return PortalSession(
            sessionToken = token,
            userId = userId,
            customerId = customerId,
            companyId = companyId,
            role = role,
            createdAt = createdAt,
            expiresAt = expiresAt
        )
    }
}

class InMemorySessionStorage : SessionStorage {
    private val state = MutableStateFlow<PortalSession?>(null)
    override val sessionFlow: Flow<PortalSession?> = state

    override suspend fun getSession(): PortalSession? = state.value

    override suspend fun saveSession(session: PortalSession) {
        state.value = session
    }

    override suspend fun clearSession() {
        state.value = null
    }
}

interface B2bDraftStorage {
    val draftFlow: Flow<B2bAddCompanyDraft?>
    suspend fun getDraft(): B2bAddCompanyDraft?
    suspend fun saveDraft(draft: B2bAddCompanyDraft)
    suspend fun clearDraft()
}

class DataStoreB2bDraftStorage(private val context: Context) : B2bDraftStorage {
    private object Keys {
        val ADD_COMPANY_DRAFT_JSON = stringPreferencesKey("b2b_add_company_draft_json")
    }

    private val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
    }

    override val draftFlow: Flow<B2bAddCompanyDraft?> = context.b2bDraftDataStore.data.map { prefs ->
        decodeDraft(prefs[Keys.ADD_COMPANY_DRAFT_JSON])
    }

    override suspend fun getDraft(): B2bAddCompanyDraft? {
        return decodeDraft(context.b2bDraftDataStore.data.first()[Keys.ADD_COMPANY_DRAFT_JSON])
    }

    override suspend fun saveDraft(draft: B2bAddCompanyDraft) {
        val encoded = json.encodeToString(draft)
        context.b2bDraftDataStore.edit { prefs ->
            prefs[Keys.ADD_COMPANY_DRAFT_JSON] = encoded
        }
    }

    override suspend fun clearDraft() {
        context.b2bDraftDataStore.edit { prefs ->
            prefs.remove(Keys.ADD_COMPANY_DRAFT_JSON)
        }
    }

    private fun decodeDraft(raw: String?): B2bAddCompanyDraft? {
        if (raw.isNullOrBlank()) return null
        return runCatching {
            json.decodeFromString<B2bAddCompanyDraft>(raw)
        }.getOrNull()
    }
}

class InMemoryB2bDraftStorage : B2bDraftStorage {
    private val state = MutableStateFlow<B2bAddCompanyDraft?>(null)
    override val draftFlow: Flow<B2bAddCompanyDraft?> = state

    override suspend fun getDraft(): B2bAddCompanyDraft? = state.value

    override suspend fun saveDraft(draft: B2bAddCompanyDraft) {
        state.value = draft
    }

    override suspend fun clearDraft() {
        state.value = null
    }
}

