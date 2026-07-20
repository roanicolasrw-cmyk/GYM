package com.example.gym.ui.navigation

import androidx.compose.runtime.Composable
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation3.runtime.NavBackStack
import androidx.navigation3.runtime.NavEntry
import androidx.navigation3.runtime.NavKey
import androidx.navigation3.runtime.rememberNavBackStack
import androidx.navigation3.ui.NavDisplay
import com.example.gym.GymApplication
import com.example.gym.ui.dashboard.DashboardScreen
import com.example.gym.ui.dashboard.DashboardViewModel
import kotlinx.serialization.Serializable

@Serializable
sealed interface GymRoute : NavKey {
    @Serializable
    data object Dashboard : GymRoute
}

@Composable
fun GymNavigation(application: GymApplication) {
    val backStack = rememberNavBackStack(GymRoute.Dashboard)
    
    NavDisplay(
        backStack = backStack,
        onBack = { if (backStack.size > 1) backStack.removeAt(backStack.size - 1) }
    ) { route ->
        NavEntry(route) {
            when (route) {
                is GymRoute.Dashboard -> {
                    val dashboardViewModel: DashboardViewModel = viewModel {
                        DashboardViewModel(application.repository)
                    }
                    DashboardScreen(
                        viewModel = dashboardViewModel,
                        onSlotClick = { /* Handle click */ }
                    )
                }
            }
        }
    }
}
