package com.simplecrm.portal

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.lifecycle.viewmodel.compose.viewModel
import com.simplecrm.portal.data.local.CrmDatabase
import com.simplecrm.portal.data.local.DataStoreB2bDraftStorage
import com.simplecrm.portal.data.local.DataStoreSessionStorage
import com.simplecrm.portal.data.repository.CustomerPortalRepository
import com.simplecrm.portal.ui.PortalViewModel
import com.simplecrm.portal.ui.SimpleCrmPortalApp

class PortalMainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        val database = CrmDatabase.getInstance(applicationContext)
        val sessionStorage = DataStoreSessionStorage(applicationContext)
        val b2bDraftStorage = DataStoreB2bDraftStorage(applicationContext)
        val repository = CustomerPortalRepository(
            database = database,
            sessionStorage = sessionStorage,
            b2bDraftStorage = b2bDraftStorage
        )

        setContent {
            val portalViewModel: PortalViewModel = viewModel(
                factory = PortalViewModel.Factory(repository)
            )
            SimpleCrmPortalApp(viewModel = portalViewModel)
        }
    }
}
