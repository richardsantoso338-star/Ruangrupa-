package com.simplecrm.portal.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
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
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.AddBusiness
import androidx.compose.material.icons.filled.Archive
import androidx.compose.material.icons.filled.BusinessCenter
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.DeleteOutline
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.PersonAdd
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.TaskAlt
import androidx.compose.material.icons.filled.Unarchive
import androidx.compose.material.icons.filled.Verified
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.simplecrm.portal.data.local.B2bProspectStatuses
import com.simplecrm.portal.domain.B2bAddCompanyDraft
import com.simplecrm.portal.domain.B2bCompanyInput
import com.simplecrm.portal.domain.B2bCompanyRecord
import com.simplecrm.portal.domain.B2bDashboardMetrics
import com.simplecrm.portal.domain.B2bPicDraft
import com.simplecrm.portal.domain.B2bPicInput
import com.simplecrm.portal.domain.B2cDashboardMetrics
import com.simplecrm.portal.ui.PortalFormatters
import com.simplecrm.portal.ui.components.PortalCard
import com.simplecrm.portal.ui.theme.MonoFontFamily

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun B2bDashboardTab(
    isAdmin: Boolean,
    b2bMetrics: B2bDashboardMetrics,
    b2cMetrics: B2cDashboardMetrics,
    companies: List<B2bCompanyRecord>,
    onOpenAddCompany: () -> Unit,
    onOpenCompany: (Long) -> Unit
) {
    if (isAdmin) {
        PortalCard(modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    text = "Ringkasan Gabungan Admin (B2B + B2C)",
                    style = MaterialTheme.typography.titleMedium,
                    color = MaterialTheme.colorScheme.primary
                )
                Text(
                    text = "B2C Pelanggan: ${b2cMetrics.totalCustomers} (Omzet ${PortalFormatters.formatCurrencyIdr(b2cMetrics.totalSalesIdr)}) • B2B Customer Resmi: ${b2bMetrics.totalActiveCustomers} • Pipeline Prospek: ${PortalFormatters.formatCurrencyIdr(b2bMetrics.pipelineEstimatedValueIdr)}",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
    }

    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text("B2B Business Dashboard", style = MaterialTheme.typography.titleLarge)
        Button(
            onClick = onOpenAddCompany,
            modifier = Modifier.testTag("b2b_dashboard_add_company_button")
        ) {
            Icon(Icons.Filled.AddBusiness, contentDescription = null, modifier = Modifier.size(16.dp))
            Spacer(modifier = Modifier.width(6.dp))
            Text("Add Company")
        }
    }

    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        B2bStatBox("Total Prospects", b2bMetrics.totalActiveProspects.toString(), Modifier.weight(1f))
        B2bStatBox("B2B Customers", b2bMetrics.totalActiveCustomers.toString(), Modifier.weight(1f))
    }
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        B2bStatBox("Pipeline Estimasi", PortalFormatters.formatCurrencyIdr(b2bMetrics.pipelineEstimatedValueIdr), Modifier.weight(1f))
        B2bStatBox("Follow-up Terbuka", b2bMetrics.pendingFollowUpsCount.toString(), Modifier.weight(1f))
    }

    PortalCard(modifier = Modifier.fillMaxWidth()) {
        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Distribusi Status Prospek", style = MaterialTheme.typography.titleMedium)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                B2bProspectStatuses.ALL.forEach { st ->
                    val count = b2bMetrics.statusCounts[st] ?: 0
                    Surface(
                        shape = RoundedCornerShape(999.dp),
                        color = MaterialTheme.colorScheme.secondaryContainer.copy(alpha = 0.65f)
                    ) {
                        Text(
                            text = "$st: $count",
                            style = MaterialTheme.typography.labelSmall,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp)
                        )
                    }
                }
            }
        }
    }

    val recent = companies.filter { !it.isArchived }.take(4)
    if (recent.isNotEmpty()) {
        Text("Perusahaan B2B Terbaru", style = MaterialTheme.typography.titleMedium)
        recent.forEach { comp ->
            PortalCard(modifier = Modifier.fillMaxWidth(), onClick = { onOpenCompany(comp.id) }) {
                Row(
                    modifier = Modifier.fillMaxWidth().padding(12.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(comp.ptName, style = MaterialTheme.typography.titleSmall)
                        Text(
                            text = "${comp.industry} • ${comp.city} • PIC: ${comp.primaryPic?.fullName ?: "-"}",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    B2bStageBadge(isCustomer = comp.isCustomer, status = comp.prospectStatus)
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun B2bCompaniesListTab(
    isCustomersView: Boolean,
    isAdmin: Boolean,
    currentUserIdentifier: String,
    companies: List<B2bCompanyRecord>,
    isBusy: Boolean,
    onOpenAddCompany: () -> Unit,
    onSelectCompany: (Long) -> Unit
) {
    var searchQuery by rememberSaveable { mutableStateOf("") }
    var selectedStatus by remember { mutableStateOf<String?>(null) }
    var selectedIndustry by remember { mutableStateOf<String?>(null) }
    var selectedStaff by remember { mutableStateOf<String?>(null) }
    var showArchived by remember { mutableStateOf(false) }

    val baseList = remember(companies, isCustomersView, showArchived) {
        companies.filter { c ->
            val matchStage = if (isCustomersView) c.isCustomer else !c.isCustomer
            val matchArchive = if (showArchived) true else !c.isArchived
            matchStage && matchArchive
        }
    }

    val industries = remember(baseList) { baseList.map { it.industry }.filter { it.isNotBlank() }.distinct() }
    val staffList = remember(baseList) { baseList.map { it.assignedStaff }.filter { it.isNotBlank() }.distinct() }

    val filtered = remember(baseList, searchQuery, selectedStatus, selectedIndustry, selectedStaff) {
        val q = searchQuery.trim().lowercase()
        baseList.filter { c ->
            val matchQ = q.isEmpty() ||
                c.ptName.lowercase().contains(q) ||
                c.brandName.lowercase().contains(q) ||
                c.city.lowercase().contains(q) ||
                c.pics.any { it.fullName.lowercase().contains(q) }
            val matchStatus = isCustomersView || selectedStatus == null || c.prospectStatus == selectedStatus
            val matchIndustry = selectedIndustry == null || c.industry == selectedIndustry
            val matchStaff = selectedStaff == null || c.assignedStaff == selectedStaff
            matchQ && matchStatus && matchIndustry && matchStaff
        }
    }

    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = if (isCustomersView) "B2B Customers (${filtered.size})" else "B2B Prospects (${filtered.size})",
            style = MaterialTheme.typography.titleLarge
        )
        if (!isCustomersView) {
            Button(
                onClick = onOpenAddCompany,
                enabled = !isBusy,
                modifier = Modifier.testTag("b2b_add_company_button")
            ) {
                Icon(Icons.Filled.Add, contentDescription = null, modifier = Modifier.size(16.dp))
                Spacer(modifier = Modifier.width(4.dp))
                Text("Add Company")
            }
        }
    }

    OutlinedTextField(
        value = searchQuery,
        onValueChange = { searchQuery = it },
        leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null) },
        label = { Text("Cari nama PT/perusahaan, brand, kota, atau PIC...") },
        singleLine = true,
        modifier = Modifier.fillMaxWidth().testTag("b2b_company_search_input")
    )

    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text("Tampilkan Arsip", style = MaterialTheme.typography.bodySmall)
        Switch(checked = showArchived, onCheckedChange = { showArchived = it })
    }

    if (!isCustomersView) {
        FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            FilterChip(
                selected = selectedStatus == null,
                onClick = { selectedStatus = null },
                label = { Text("Semua Status") }
            )
            B2bProspectStatuses.ALL.forEach { st ->
                FilterChip(
                    selected = selectedStatus == st,
                    onClick = { selectedStatus = if (selectedStatus == st) null else st },
                    label = { Text(st) }
                )
            }
        }
    }

    if (industries.size > 1) {
        FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            FilterChip(
                selected = selectedIndustry == null,
                onClick = { selectedIndustry = null },
                label = { Text("Semua Industri") }
            )
            industries.forEach { ind ->
                FilterChip(
                    selected = selectedIndustry == ind,
                    onClick = { selectedIndustry = if (selectedIndustry == ind) null else ind },
                    label = { Text(ind) }
                )
            }
        }
    }

    if (staffList.size > 1) {
        FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            FilterChip(
                selected = selectedStaff == null,
                onClick = { selectedStaff = null },
                label = { Text("Semua PIC Staff") }
            )
            staffList.forEach { stf ->
                FilterChip(
                    selected = selectedStaff == stf,
                    onClick = { selectedStaff = if (selectedStaff == stf) null else stf },
                    label = { Text(stf) }
                )
            }
        }
    }

    if (filtered.isEmpty()) {
        PortalCard(modifier = Modifier.fillMaxWidth()) {
            Text(
                text = if (isCustomersView) {
                    "Belum ada B2B Customer resmi. Konversikan prospek dari B2B Prospects melalui tombol \"Jadikan Customer\"."
                } else {
                    "Belum ada perusahaan B2B Prospects yang sesuai filter. Tekan \"Add Company\" untuk menambahkan calon klien."
                },
                style = MaterialTheme.typography.bodyMedium,
                modifier = Modifier.padding(16.dp)
            )
        }
    } else {
        filtered.forEach { company ->
            PortalCard(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(company.ptName, style = MaterialTheme.typography.titleMedium)
                            if (company.brandName.isNotBlank()) {
                                Text(
                                    text = "Brand: ${company.brandName}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.primary
                                )
                            }
                        }
                        B2bStageBadge(isCustomer = company.isCustomer, status = company.prospectStatus)
                    }

                    Text(
                        text = "${company.industry} • ${company.city}, ${company.country}",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Text(
                        text = "PIC (${company.pics.size}): ${company.primaryPic?.fullName ?: "-"} (${company.primaryPic?.whatsappPhone ?: "-"})",
                        style = MaterialTheme.typography.bodySmall
                    )
                    Text(
                        text = "Estimasi Nilai: ${PortalFormatters.formatCurrencyIdr(company.estimatedValueIdr)} • Staff: ${company.assignedStaff}",
                        style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.Medium)
                    )
                    if (company.isCustomer && company.convertedAt != null) {
                        Text(
                            text = "Resmi Customer oleh ${company.convertedBy ?: "-"} • ${PortalFormatters.formatDate(company.convertedAt)}",
                            style = MaterialTheme.typography.labelSmall,
                            color = Color(0xFF047857)
                        )
                    }
                    if (company.isArchived) {
                        Text(
                            text = "Status: Diarsipkan",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.error
                        )
                    }
                    OutlinedButton(
                        onClick = { onSelectCompany(company.id) },
                        modifier = Modifier.testTag("b2b_open_company_${company.id}")
                    ) {
                        Icon(Icons.Filled.BusinessCenter, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Buka Profil Perusahaan")
                    }
                }
            }
        }
    }
}

@Composable
fun B2bFollowUpsTab(
    companies: List<B2bCompanyRecord>,
    onToggleFollowUpDone: (Long, Boolean) -> Unit,
    onOpenCompany: (Long) -> Unit
) {
    val followUps = remember(companies) {
        companies
            .filter { !it.isArchived }
            .flatMap { comp ->
                comp.activities
                    .filter { it.nextFollowUpAt != null || it.activityType == "Follow-up" }
                    .map { act -> comp to act }
            }
            .sortedWith(compareBy<Pair<B2bCompanyRecord, com.simplecrm.portal.domain.B2bActivityRecord>> { it.second.isFollowUpDone }.thenByDescending { it.second.createdAt })
    }

    Text("Jadwal Follow-up & Komunikasi B2B (${followUps.size})", style = MaterialTheme.typography.titleLarge)

    if (followUps.isEmpty()) {
        PortalCard(modifier = Modifier.fillMaxWidth()) {
            Text(
                text = "Belum ada catatan follow-up terjadwal.",
                style = MaterialTheme.typography.bodyMedium,
                modifier = Modifier.padding(16.dp)
            )
        }
    } else {
        followUps.forEach { (comp, act) ->
            PortalCard(modifier = Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier.fillMaxWidth().padding(12.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Checkbox(
                        checked = act.isFollowUpDone,
                        onCheckedChange = { onToggleFollowUpDone(act.id, it) }
                    )
                    Column(modifier = Modifier.weight(1f)) {
                        Text(comp.ptName, style = MaterialTheme.typography.titleSmall)
                        Text(
                            text = "[${act.channel}] ${act.summary}",
                            style = MaterialTheme.typography.bodyMedium
                        )
                        if (act.detail.isNotBlank()) {
                            Text(act.detail, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        act.nextFollowUpAt?.let { target ->
                            Text(
                                text = "Target Follow-up: ${PortalFormatters.formatDate(target)} • oleh ${act.createdBy}",
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.primary
                            )
                        }
                    }
                    TextButton(onClick = { onOpenCompany(comp.id) }) {
                        Text("Profil")
                    }
                }
            }
        }
    }
}

@Composable
fun B2bSavedDraftBanner(
    draft: B2bAddCompanyDraft,
    onResumeDraft: () -> Unit,
    onDiscardDraft: () -> Unit
) {
    Surface(
        shape = RoundedCornerShape(12.dp),
        color = Color(0xFFFEF3C7),
        border = BorderStroke(1.dp, Color(0xFFD97706).copy(alpha = 0.45f)),
        modifier = Modifier
            .fillMaxWidth()
            .testTag("b2b_saved_draft_banner")
    ) {
        Column(
            modifier = Modifier.padding(12.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Text(
                text = "Draft 'Add Company' tersimpan otomatis",
                style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                color = Color(0xFF92400E)
            )
            val preview = buildString {
                if (draft.ptName.isNotBlank()) append("Perusahaan: ${draft.ptName}") else append("Formulir terisi sebagian")
                if (draft.city.isNotBlank()) append(" • ${draft.city}")
                append(" (${draft.pics.count { it.fullName.isNotBlank() }} PIC)")
            }
            Text(
                text = preview,
                style = MaterialTheme.typography.bodySmall,
                color = Color(0xFF78350F)
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(
                    onClick = onResumeDraft,
                    modifier = Modifier.testTag("b2b_resume_draft_button")
                ) {
                    Text("Lanjutkan Draft")
                }
                OutlinedButton(
                    onClick = onDiscardDraft,
                    modifier = Modifier.testTag("b2b_discard_draft_button")
                ) {
                    Text("Hapus Draft")
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun AddOrEditB2bCompanyDialog(
    initialCompany: B2bCompanyRecord? = null,
    savedDraft: B2bAddCompanyDraft? = null,
    defaultStaffIdentifier: String,
    isBusy: Boolean,
    onDismiss: () -> Unit,
    onAutoSaveDraft: (B2bAddCompanyDraft) -> Unit = {},
    onClearDraft: () -> Unit = {},
    onSubmit: (B2bCompanyInput) -> Unit
) {
    val isCreateMode = initialCompany == null
    val seedDraft = if (isCreateMode) savedDraft else null

    var ptName by remember { mutableStateOf(initialCompany?.ptName ?: seedDraft?.ptName ?: "") }
    var brandName by remember { mutableStateOf(initialCompany?.brandName ?: seedDraft?.brandName ?: "") }
    var industry by remember { mutableStateOf(initialCompany?.industry ?: seedDraft?.industry ?: "") }
    var address by remember { mutableStateOf(initialCompany?.address ?: seedDraft?.address ?: "") }
    var city by remember { mutableStateOf(initialCompany?.city ?: seedDraft?.city ?: "") }
    var country by remember { mutableStateOf(initialCompany?.country ?: seedDraft?.country ?: "Indonesia") }
    var website by remember { mutableStateOf(initialCompany?.website ?: seedDraft?.website ?: "") }
    var companyPhone by remember { mutableStateOf(initialCompany?.companyPhone ?: seedDraft?.companyPhone ?: "") }
    var companyEmail by remember { mutableStateOf(initialCompany?.companyEmail ?: seedDraft?.companyEmail ?: "") }
    var npwp by remember { mutableStateOf(initialCompany?.npwp ?: seedDraft?.npwp ?: "") }
    var companySize by remember { mutableStateOf(initialCompany?.companySize ?: seedDraft?.companySize ?: "") }

    var leadSource by remember { mutableStateOf(initialCompany?.leadSource ?: seedDraft?.leadSource ?: "Outbound Sales") }
    var interestedProduct by remember { mutableStateOf(initialCompany?.interestedProduct ?: seedDraft?.interestedProduct ?: "") }
    var businessNeeds by remember { mutableStateOf(initialCompany?.businessNeeds ?: seedDraft?.businessNeeds ?: "") }
    var estimatedValueText by remember {
        mutableStateOf(
            when {
                initialCompany != null && initialCompany.estimatedValueIdr > 0.0 ->
                    initialCompany.estimatedValueIdr.toLong().toString()
                seedDraft != null -> seedDraft.estimatedValueText
                else -> ""
            }
        )
    }
    var cooperationNotes by remember { mutableStateOf(initialCompany?.cooperationNotes ?: seedDraft?.cooperationNotes ?: "") }

    var assignedStaff by remember {
        mutableStateOf(
            initialCompany?.assignedStaff
                ?: seedDraft?.assignedStaff?.takeIf { it.isNotBlank() }
                ?: defaultStaffIdentifier
        )
    }
    var prospectStatus by remember {
        mutableStateOf(initialCompany?.prospectStatus ?: seedDraft?.prospectStatus ?: B2bProspectStatuses.NEW_LEAD)
    }
    var initialCommunicationNote by remember {
        mutableStateOf(initialCompany?.initialCommunicationNote ?: seedDraft?.initialCommunicationNote ?: "")
    }

    // Multi-PIC entries for Add Company mode
    val picDrafts = remember {
        mutableStateListOf<B2bPicInput>().apply {
            val restored = seedDraft?.pics?.takeIf { it.isNotEmpty() }?.map { it.toPicInput() }
            if (restored != null) {
                addAll(restored)
            } else {
                add(B2bPicInput("", "", "", "", "", "", isPrimary = true))
            }
        }
    }

    var userHasEdited by remember { mutableStateOf(false) }
    var hydratedAsyncDraft by remember { mutableStateOf(seedDraft != null) }

    LaunchedEffect(savedDraft, isCreateMode) {
        if (isCreateMode && !userHasEdited && !hydratedAsyncDraft && savedDraft != null) {
            ptName = savedDraft.ptName
            brandName = savedDraft.brandName
            industry = savedDraft.industry
            address = savedDraft.address
            city = savedDraft.city
            country = savedDraft.country.ifBlank { "Indonesia" }
            website = savedDraft.website
            companyPhone = savedDraft.companyPhone
            companyEmail = savedDraft.companyEmail
            npwp = savedDraft.npwp
            companySize = savedDraft.companySize
            leadSource = savedDraft.leadSource.ifBlank { "Outbound Sales" }
            interestedProduct = savedDraft.interestedProduct
            businessNeeds = savedDraft.businessNeeds
            estimatedValueText = savedDraft.estimatedValueText
            cooperationNotes = savedDraft.cooperationNotes
            assignedStaff = savedDraft.assignedStaff.ifBlank { defaultStaffIdentifier }
            prospectStatus = savedDraft.prospectStatus.ifBlank { B2bProspectStatuses.NEW_LEAD }
            initialCommunicationNote = savedDraft.initialCommunicationNote
            if (savedDraft.pics.isNotEmpty()) {
                picDrafts.clear()
                picDrafts.addAll(savedDraft.pics.map { it.toPicInput() })
            }
            hydratedAsyncDraft = true
        }
    }

    val currentDraftSnapshot = B2bAddCompanyDraft(
        ptName = ptName,
        brandName = brandName,
        industry = industry,
        address = address,
        city = city,
        country = country,
        website = website,
        companyPhone = companyPhone,
        companyEmail = companyEmail,
        npwp = npwp,
        companySize = companySize,
        leadSource = leadSource,
        interestedProduct = interestedProduct,
        businessNeeds = businessNeeds,
        estimatedValueText = estimatedValueText,
        cooperationNotes = cooperationNotes,
        assignedStaff = assignedStaff,
        prospectStatus = prospectStatus,
        initialCommunicationNote = initialCommunicationNote,
        pics = picDrafts.map {
            B2bPicDraft(
                fullName = it.fullName,
                jobTitle = it.jobTitle,
                department = it.department,
                whatsappPhone = it.whatsappPhone,
                email = it.email,
                relationshipNotes = it.relationshipNotes,
                isPrimary = it.isPrimary
            )
        }
    )

    LaunchedEffect(isCreateMode, userHasEdited, currentDraftSnapshot) {
        if (isCreateMode && userHasEdited && !currentDraftSnapshot.sameFormValuesAs(savedDraft)) {
            onAutoSaveDraft(currentDraftSnapshot)
        }
    }

    fun resetFormToBlank() {
        userHasEdited = false
        hydratedAsyncDraft = true
        ptName = ""
        brandName = ""
        industry = ""
        address = ""
        city = ""
        country = "Indonesia"
        website = ""
        companyPhone = ""
        companyEmail = ""
        npwp = ""
        companySize = ""
        leadSource = "Outbound Sales"
        interestedProduct = ""
        businessNeeds = ""
        estimatedValueText = ""
        cooperationNotes = ""
        assignedStaff = defaultStaffIdentifier
        prospectStatus = B2bProspectStatuses.NEW_LEAD
        initialCommunicationNote = ""
        picDrafts.clear()
        picDrafts.add(B2bPicInput("", "", "", "", "", "", isPrimary = true))
        onClearDraft()
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            modifier = Modifier.fillMaxWidth(0.96f).padding(10.dp),
            shape = RoundedCornerShape(16.dp),
            color = MaterialTheme.colorScheme.surface
        ) {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()).padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = if (isCreateMode) "Add Company (B2B)" else "Edit Perusahaan B2B",
                        style = MaterialTheme.typography.titleLarge
                    )
                    IconButton(onClick = onDismiss) {
                        Icon(Icons.Filled.Close, contentDescription = "Tutup form")
                    }
                }

                if (isCreateMode && currentDraftSnapshot.hasMeaningfulContent(defaultStaffIdentifier)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Surface(
                            shape = RoundedCornerShape(999.dp),
                            color = Color(0xFFD1FAE5),
                            modifier = Modifier.testTag("b2b_draft_autosaved_badge")
                        ) {
                            Text(
                                text = "Draft tersimpan otomatis",
                                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
                                color = Color(0xFF065F46),
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                            )
                        }
                        TextButton(
                            onClick = { resetFormToBlank() },
                            modifier = Modifier.testTag("b2b_form_reset_draft_button")
                        ) {
                            Text("Reset Draft")
                        }
                    }
                }

                Text("A. Informasi Perusahaan", style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.primary)
                OutlinedTextField(value = ptName, onValueChange = { userHasEdited = true; ptName = it }, label = { Text("Nama PT / Perusahaan *") }, modifier = Modifier.fillMaxWidth().testTag("b2b_form_pt_name"))
                OutlinedTextField(value = brandName, onValueChange = { userHasEdited = true; brandName = it }, label = { Text("Nama Brand") }, modifier = Modifier.fillMaxWidth().testTag("b2b_form_brand_name"))
                OutlinedTextField(value = industry, onValueChange = { userHasEdited = true; industry = it }, label = { Text("Bidang Industri *") }, modifier = Modifier.fillMaxWidth().testTag("b2b_form_industry"))
                OutlinedTextField(value = address, onValueChange = { userHasEdited = true; address = it }, label = { Text("Alamat Perusahaan *") }, modifier = Modifier.fillMaxWidth().testTag("b2b_form_address"))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = city, onValueChange = { userHasEdited = true; city = it }, label = { Text("Kota *") }, modifier = Modifier.weight(1f).testTag("b2b_form_city"))
                    OutlinedTextField(value = country, onValueChange = { userHasEdited = true; country = it }, label = { Text("Negara") }, modifier = Modifier.weight(1f))
                }
                OutlinedTextField(value = website, onValueChange = { userHasEdited = true; website = it }, label = { Text("Website") }, modifier = Modifier.fillMaxWidth())
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = companyPhone, onValueChange = { userHasEdited = true; companyPhone = it }, label = { Text("Telepon Perusahaan *") }, modifier = Modifier.weight(1f).testTag("b2b_form_phone"))
                    OutlinedTextField(value = companyEmail, onValueChange = { userHasEdited = true; companyEmail = it }, label = { Text("Email Perusahaan *") }, modifier = Modifier.weight(1f).testTag("b2b_form_email"))
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = npwp, onValueChange = { userHasEdited = true; npwp = it }, label = { Text("NPWP (Opsional)") }, modifier = Modifier.weight(1f))
                    OutlinedTextField(value = companySize, onValueChange = { userHasEdited = true; companySize = it }, label = { Text("Ukuran Perusahaan (Opsional)") }, modifier = Modifier.weight(1f))
                }

                if (isCreateMode) {
                    HorizontalDivider()
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("B. Informasi PIC (${picDrafts.size})", style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.primary)
                        TextButton(
                            onClick = {
                                userHasEdited = true
                                picDrafts.add(B2bPicInput("", "", "", "", "", "", isPrimary = false))
                            },
                            modifier = Modifier.testTag("b2b_form_add_pic_row")
                        ) {
                            Icon(Icons.Filled.PersonAdd, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text("Tambah PIC")
                        }
                    }

                    picDrafts.forEachIndexed { idx, pic ->
                        PortalCard(modifier = Modifier.fillMaxWidth()) {
                            Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text("PIC #${idx + 1}", style = MaterialTheme.typography.labelLarge)
                                    if (picDrafts.size > 1) {
                                        IconButton(onClick = { userHasEdited = true; picDrafts.removeAt(idx) }) {
                                            Icon(Icons.Filled.DeleteOutline, contentDescription = "Hapus PIC")
                                        }
                                    }
                                }
                                OutlinedTextField(
                                    value = pic.fullName,
                                    onValueChange = { userHasEdited = true; picDrafts[idx] = pic.copy(fullName = it) },
                                    label = { Text("Nama Lengkap PIC *") },
                                    modifier = Modifier.fillMaxWidth().testTag("b2b_form_pic_name_$idx")
                                )
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    OutlinedTextField(
                                        value = pic.jobTitle,
                                        onValueChange = { userHasEdited = true; picDrafts[idx] = pic.copy(jobTitle = it) },
                                        label = { Text("Jabatan") },
                                        modifier = Modifier.weight(1f)
                                    )
                                    OutlinedTextField(
                                        value = pic.department,
                                        onValueChange = { userHasEdited = true; picDrafts[idx] = pic.copy(department = it) },
                                        label = { Text("Departemen") },
                                        modifier = Modifier.weight(1f)
                                    )
                                }
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    OutlinedTextField(
                                        value = pic.whatsappPhone,
                                        onValueChange = { userHasEdited = true; picDrafts[idx] = pic.copy(whatsappPhone = it) },
                                        label = { Text("No. WhatsApp / Telp *") },
                                        modifier = Modifier.weight(1f).testTag("b2b_form_pic_phone_$idx")
                                    )
                                    OutlinedTextField(
                                        value = pic.email,
                                        onValueChange = { userHasEdited = true; picDrafts[idx] = pic.copy(email = it) },
                                        label = { Text("Email PIC") },
                                        modifier = Modifier.weight(1f)
                                    )
                                }
                                OutlinedTextField(
                                    value = pic.relationshipNotes,
                                    onValueChange = { userHasEdited = true; picDrafts[idx] = pic.copy(relationshipNotes = it) },
                                    label = { Text("Keterangan Hubungan PIC dengan Perusahaan") },
                                    modifier = Modifier.fillMaxWidth()
                                )
                            }
                        }
                    }
                }

                HorizontalDivider()
                Text("C. Informasi Kerja Sama", style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.primary)
                OutlinedTextField(value = leadSource, onValueChange = { userHasEdited = true; leadSource = it }, label = { Text("Sumber Calon Klien") }, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = interestedProduct, onValueChange = { userHasEdited = true; interestedProduct = it }, label = { Text("Produk / Layanan Diminati") }, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = businessNeeds, onValueChange = { userHasEdited = true; businessNeeds = it }, label = { Text("Kebutuhan Perusahaan") }, minLines = 2, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(
                    value = estimatedValueText,
                    onValueChange = { userHasEdited = true; estimatedValueText = it.filter { ch -> ch.isDigit() } },
                    label = { Text("Estimasi Nilai Kerja Sama (IDR)") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(value = cooperationNotes, onValueChange = { userHasEdited = true; cooperationNotes = it }, label = { Text("Catatan Tambahan") }, modifier = Modifier.fillMaxWidth())

                HorizontalDivider()
                Text("D. Informasi Internal Magnum", style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.primary)
                OutlinedTextField(value = assignedStaff, onValueChange = { userHasEdited = true; assignedStaff = it }, label = { Text("Staff Penanggung Jawab") }, modifier = Modifier.fillMaxWidth())
                if (isCreateMode) {
                    Text("Status Prospek Awal:", style = MaterialTheme.typography.labelLarge)
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        B2bProspectStatuses.ALL.forEach { st ->
                            FilterChip(
                                selected = prospectStatus == st,
                                onClick = { userHasEdited = true; prospectStatus = st },
                                label = { Text(st) }
                            )
                        }
                    }
                }
                OutlinedTextField(
                    value = initialCommunicationNote,
                    onValueChange = { userHasEdited = true; initialCommunicationNote = it },
                    label = { Text("Catatan Komunikasi") },
                    minLines = 2,
                    modifier = Modifier.fillMaxWidth()
                )

                Button(
                    onClick = {
                        onSubmit(
                            B2bCompanyInput(
                                ptName = ptName,
                                brandName = brandName,
                                industry = industry,
                                address = address,
                                city = city,
                                country = country,
                                website = website,
                                companyPhone = companyPhone,
                                companyEmail = companyEmail,
                                npwp = npwp,
                                companySize = companySize,
                                leadSource = leadSource,
                                interestedProduct = interestedProduct,
                                businessNeeds = businessNeeds,
                                estimatedValueIdr = estimatedValueText.toDoubleOrNull() ?: 0.0,
                                cooperationNotes = cooperationNotes,
                                assignedStaff = assignedStaff,
                                prospectStatus = prospectStatus,
                                initialCommunicationNote = initialCommunicationNote,
                                pics = picDrafts.toList()
                            )
                        )
                    },
                    enabled = !isBusy,
                    modifier = Modifier.fillMaxWidth().testTag("b2b_form_submit_button")
                ) {
                    Text(if (isCreateMode) "Simpan ke B2B Prospects" else "Simpan Perubahan Perusahaan")
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun B2bCompanyDetailDialog(
    company: B2bCompanyRecord,
    isAdmin: Boolean,
    isBusy: Boolean,
    onDismiss: () -> Unit,
    onUpdateCompany: (Long, B2bCompanyInput) -> Unit,
    onUpdateStatus: (Long, String, String) -> Unit,
    onAddPic: (Long, B2bPicInput) -> Unit,
    onDeletePic: (Long, Long) -> Unit,
    onAddActivity: (Long, String, String, String, String, Int?) -> Unit,
    onToggleFollowUp: (Long, Boolean) -> Unit,
    onArchive: (Long, Boolean) -> Unit,
    onConvertToCustomer: (Long) -> Unit
) {
    var showEditDialog by remember { mutableStateOf(false) }
    var showAddPicDialog by remember { mutableStateOf(false) }
    var showAddActivityDialog by remember { mutableStateOf(false) }
    var showConvertConfirm by remember { mutableStateOf(false) }

    if (showEditDialog) {
        AddOrEditB2bCompanyDialog(
            initialCompany = company,
            defaultStaffIdentifier = company.assignedStaff,
            isBusy = isBusy,
            onDismiss = { showEditDialog = false },
            onSubmit = { input ->
                showEditDialog = false
                onUpdateCompany(company.id, input)
            }
        )
    }

    if (showAddPicDialog) {
        var name by remember { mutableStateOf("") }
        var job by remember { mutableStateOf("") }
        var dept by remember { mutableStateOf("") }
        var wa by remember { mutableStateOf("") }
        var email by remember { mutableStateOf("") }
        var rel by remember { mutableStateOf("") }
        AlertDialog(
            onDismissRequest = { showAddPicDialog = false },
            title = { Text("Tambah PIC Perusahaan") },
            text = {
                Column(modifier = Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("Nama Lengkap PIC *") }, modifier = Modifier.fillMaxWidth().testTag("b2b_new_pic_name"))
                    OutlinedTextField(value = job, onValueChange = { job = it }, label = { Text("Jabatan") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = dept, onValueChange = { dept = it }, label = { Text("Departemen") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = wa, onValueChange = { wa = it }, label = { Text("No. WhatsApp / Telepon *") }, modifier = Modifier.fillMaxWidth().testTag("b2b_new_pic_phone"))
                    OutlinedTextField(value = email, onValueChange = { email = it }, label = { Text("Email PIC") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = rel, onValueChange = { rel = it }, label = { Text("Keterangan Hubungan") }, modifier = Modifier.fillMaxWidth())
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        onAddPic(company.id, B2bPicInput(name, job, dept, wa, email, rel, isPrimary = false))
                        showAddPicDialog = false
                    },
                    modifier = Modifier.testTag("b2b_new_pic_submit")
                ) { Text("Tambah PIC") }
            },
            dismissButton = { TextButton(onClick = { showAddPicDialog = false }) { Text("Batal") } }
        )
    }

    if (showAddActivityDialog) {
        var type by remember { mutableStateOf("Follow-up") }
        var channel by remember { mutableStateOf("WhatsApp") }
        var summary by remember { mutableStateOf("") }
        var detail by remember { mutableStateOf("") }
        var days by remember { mutableStateOf("3") }
        AlertDialog(
            onDismissRequest = { showAddActivityDialog = false },
            title = { Text("Tambah Catatan / Follow-up B2B") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf("Follow-up", "Communication", "Note").forEach { t ->
                            FilterChip(selected = type == t, onClick = { type = t }, label = { Text(t) })
                        }
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf("WhatsApp", "Email", "Meeting", "Phone").forEach { c ->
                            FilterChip(selected = channel == c, onClick = { channel = c }, label = { Text(c) })
                        }
                    }
                    OutlinedTextField(value = summary, onValueChange = { summary = it }, label = { Text("Ringkasan *") }, modifier = Modifier.fillMaxWidth().testTag("b2b_activity_summary_input"))
                    OutlinedTextField(value = detail, onValueChange = { detail = it }, label = { Text("Catatan Komunikasi") }, minLines = 2, modifier = Modifier.fillMaxWidth())
                    if (type == "Follow-up") {
                        OutlinedTextField(
                            value = days,
                            onValueChange = { days = it.filter { ch -> ch.isDigit() } },
                            label = { Text("Jadwal Follow-up (hari ke depan)") },
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        val d = if (type == "Follow-up") days.toIntOrNull() ?: 3 else null
                        onAddActivity(company.id, type, channel, summary, detail, d)
                        showAddActivityDialog = false
                    },
                    modifier = Modifier.testTag("b2b_activity_submit_button")
                ) { Text("Simpan") }
            },
            dismissButton = { TextButton(onClick = { showAddActivityDialog = false }) { Text("Batal") } }
        )
    }

    if (showConvertConfirm) {
        val missing = company.missingConversionFields
        AlertDialog(
            onDismissRequest = { showConvertConfirm = false },
            title = { Text("Konfirmasi Konversi ke Customer") },
            text = {
                if (missing.isNotEmpty()) {
                    Text("Data wajib belum lengkap: ${missing.joinToString(", ")}. Lengkapi terlebih dahulu sebelum mengonversi.")
                } else {
                    Text("Yakin ingin mengonversi ${company.ptName} menjadi B2B Customer resmi? Record yang sama akan dipindahkan ke B2B Customers dengan seluruh PIC dan riwayat komunikasi tetap tersimpan.")
                }
            },
            confirmButton = {
                if (missing.isEmpty()) {
                    Button(
                        onClick = {
                            showConvertConfirm = false
                            onConvertToCustomer(company.id)
                        },
                        modifier = Modifier.testTag("confirm_b2b_convert_button")
                    ) {
                        Text("Ya, Jadikan Customer")
                    }
                }
            },
            dismissButton = {
                TextButton(onClick = { showConvertConfirm = false }) { Text("Batal") }
            }
        )
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            modifier = Modifier.fillMaxWidth(0.96f).padding(10.dp),
            shape = RoundedCornerShape(16.dp),
            color = MaterialTheme.colorScheme.surface
        ) {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()).padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(company.ptName, style = MaterialTheme.typography.titleLarge)
                        Text(
                            text = "${company.brandName.ifBlank { "-" }} • ${company.industry}",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    IconButton(onClick = onDismiss) {
                        Icon(Icons.Filled.Close, contentDescription = "Tutup profil perusahaan")
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    B2bStageBadge(isCustomer = company.isCustomer, status = company.prospectStatus)
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        OutlinedButton(onClick = { showEditDialog = true }, enabled = !isBusy) {
                            Icon(Icons.Filled.Edit, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text("Edit")
                        }
                        if (!company.isCustomer || isAdmin) {
                            OutlinedButton(
                                onClick = { onArchive(company.id, !company.isArchived) },
                                enabled = !isBusy,
                                modifier = Modifier.testTag("b2b_archive_button")
                            ) {
                                Icon(
                                    imageVector = if (company.isArchived) Icons.Filled.Unarchive else Icons.Filled.Archive,
                                    contentDescription = null,
                                    modifier = Modifier.size(16.dp)
                                )
                                Spacer(modifier = Modifier.width(4.dp))
                                Text(if (company.isArchived) "Pulihkan" else "Arsip")
                            }
                        }
                    }
                }

                // Conversion Banner / Action
                if (company.isCustomer) {
                    Surface(
                        shape = RoundedCornerShape(12.dp),
                        color = Color(0xFFD1FAE5),
                        border = BorderStroke(1.dp, Color(0xFF059669)),
                        modifier = Modifier.fillMaxWidth().testTag("b2b_already_customer_badge")
                    ) {
                        Row(
                            modifier = Modifier.padding(12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(Icons.Filled.Verified, contentDescription = null, tint = Color(0xFF065F46))
                            Column {
                                Text(
                                    text = "Pelanggan Resmi B2B (Customer)",
                                    style = MaterialTheme.typography.labelLarge,
                                    color = Color(0xFF065F46)
                                )
                                Text(
                                    text = "Dikonversi oleh ${company.convertedBy ?: "-"} pada ${company.convertedAt?.let { PortalFormatters.formatDate(it) } ?: "-"}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = Color(0xFF047857)
                                )
                            }
                        }
                    }
                } else {
                    Button(
                        onClick = { showConvertConfirm = true },
                        enabled = !isBusy,
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF047857), contentColor = Color.White),
                        modifier = Modifier.fillMaxWidth().testTag("b2b_convert_to_customer_button")
                    ) {
                        Icon(Icons.Filled.CheckCircle, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("Jadikan Customer")
                    }

                    Text("Perbarui Status Prospek:", style = MaterialTheme.typography.labelLarge)
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        B2bProspectStatuses.ALL.forEach { st ->
                            FilterChip(
                                selected = company.prospectStatus == st,
                                onClick = { if (!isBusy && company.prospectStatus != st) onUpdateStatus(company.id, st, "") },
                                label = { Text(st) }
                            )
                        }
                    }
                }

                HorizontalDivider()
                Text("Informasi Perusahaan & Kerja Sama", style = MaterialTheme.typography.titleMedium)
                Text("Alamat: ${company.address}, ${company.city}, ${company.country}", style = MaterialTheme.typography.bodySmall)
                Text("Kontak: ${company.companyPhone} • ${company.companyEmail}", style = MaterialTheme.typography.bodySmall)
                if (company.website.isNotBlank()) Text("Website: ${company.website}", style = MaterialTheme.typography.bodySmall)
                if (company.npwp.isNotBlank() || company.companySize.isNotBlank()) {
                    Text("NPWP: ${company.npwp.ifBlank { "-" }} • Ukuran: ${company.companySize.ifBlank { "-" }}", style = MaterialTheme.typography.bodySmall)
                }
                Text("Sumber: ${company.leadSource} • Produk: ${company.interestedProduct.ifBlank { "-" }}", style = MaterialTheme.typography.bodySmall)
                Text("Kebutuhan: ${company.businessNeeds.ifBlank { "-" }}", style = MaterialTheme.typography.bodySmall)
                Text("Estimasi Nilai: ${PortalFormatters.formatCurrencyIdr(company.estimatedValueIdr)} • Staff: ${company.assignedStaff}", style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold))
                if (company.cooperationNotes.isNotBlank()) Text("Catatan Kerja Sama: ${company.cooperationNotes}", style = MaterialTheme.typography.bodySmall)

                HorizontalDivider()
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Penanggung Jawab / PIC (${company.pics.size})", style = MaterialTheme.typography.titleMedium)
                    TextButton(
                        onClick = { showAddPicDialog = true },
                        modifier = Modifier.testTag("b2b_add_pic_button")
                    ) {
                        Icon(Icons.Filled.PersonAdd, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text("Tambah PIC")
                    }
                }
                company.pics.forEach { pic ->
                    PortalCard(modifier = Modifier.fillMaxWidth()) {
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(10.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = pic.fullName + if (pic.isPrimary) " (Utama)" else "",
                                    style = MaterialTheme.typography.titleSmall
                                )
                                Text("${pic.jobTitle.ifBlank { "-" }} • ${pic.department.ifBlank { "-" }}", style = MaterialTheme.typography.bodySmall)
                                Text("WA/Telp: ${pic.whatsappPhone} • ${pic.email.ifBlank { "-" }}", style = MaterialTheme.typography.bodySmall)
                                if (pic.relationshipNotes.isNotBlank()) {
                                    Text(pic.relationshipNotes, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                }
                            }
                            if (company.pics.size > 1) {
                                IconButton(onClick = { onDeletePic(company.id, pic.id) }) {
                                    Icon(Icons.Filled.DeleteOutline, contentDescription = "Hapus PIC")
                                }
                            }
                        }
                    }
                }

                HorizontalDivider()
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Riwayat Komunikasi & Aktivitas (${company.activities.size})", style = MaterialTheme.typography.titleMedium)
                    TextButton(
                        onClick = { showAddActivityDialog = true },
                        modifier = Modifier.testTag("b2b_add_activity_button")
                    ) {
                        Icon(Icons.Filled.TaskAlt, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text("Follow-up")
                    }
                }
                company.activities.forEach { act ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        if (act.nextFollowUpAt != null) {
                            Checkbox(
                                checked = act.isFollowUpDone,
                                onCheckedChange = { onToggleFollowUp(act.id, it) }
                            )
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "[${act.activityType} • ${act.channel}] ${act.summary}",
                                style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold)
                            )
                            if (act.detail.isNotBlank()) {
                                Text(act.detail, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                            Text(
                                text = "${act.createdBy} • ${PortalFormatters.formatDate(act.createdAt)}",
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun B2bStatBox(label: String, value: String, modifier: Modifier = Modifier) {
    PortalCard(modifier = modifier) {
        Column(modifier = Modifier.padding(12.dp)) {
            Text(label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Text(
                text = value,
                style = MaterialTheme.typography.titleMedium.copy(fontFamily = MonoFontFamily, fontWeight = FontWeight.Bold),
                color = MaterialTheme.colorScheme.primary
            )
        }
    }
}

@Composable
private fun B2bStageBadge(isCustomer: Boolean, status: String) {
    val bg = if (isCustomer) Color(0xFFD1FAE5) else MaterialTheme.colorScheme.primaryContainer
    val fg = if (isCustomer) Color(0xFF065F46) else MaterialTheme.colorScheme.onPrimaryContainer
    val label = if (isCustomer) "B2B Customer" else status
    Surface(shape = RoundedCornerShape(999.dp), color = bg) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
            color = fg,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
        )
    }
}
