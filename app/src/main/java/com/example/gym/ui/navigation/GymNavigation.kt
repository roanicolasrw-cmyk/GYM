package com.example.gym.ui.navigation

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AccountCircle
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.BarChart
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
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
    @Serializable data object Inicio : GymRoute
    @Serializable data object Reservas : GymRoute
    @Serializable data object Progreso : GymRoute
    @Serializable data object Perfil : GymRoute
}

@Composable
fun GymNavigation(application: GymApplication) {
    val backStack = rememberNavBackStack(GymRoute.Inicio)
    val currentRoute = backStack.lastOrNull() ?: GymRoute.Inicio
    
    val dashboardViewModel: DashboardViewModel = viewModel {
        DashboardViewModel(application.repository)
    }

    Scaffold(
        bottomBar = {
            NavigationBar(
                containerColor = MaterialTheme.colorScheme.background,
                tonalElevation = 0.dp
            ) {
                NavigationBarItem(
                    selected = currentRoute is GymRoute.Inicio,
                    onClick = { 
                        backStack.clear()
                        backStack.add(GymRoute.Inicio) 
                    },
                    icon = { Icon(Icons.Rounded.Home, contentDescription = "Inicio") },
                    label = { Text("Inicio") },
                    colors = NavigationBarItemDefaults.colors(
                        selectedIconColor = MaterialTheme.colorScheme.secondary,
                        selectedTextColor = MaterialTheme.colorScheme.secondary,
                        indicatorColor = MaterialTheme.colorScheme.secondary.copy(alpha = 0.1f)
                    )
                )
                NavigationBarItem(
                    selected = currentRoute is GymRoute.Reservas,
                    onClick = { 
                        backStack.clear()
                        backStack.add(GymRoute.Reservas) 
                    },
                    icon = { Icon(Icons.Rounded.CalendarMonth, contentDescription = "Reservas") },
                    label = { Text("Reservas") },
                    colors = NavigationBarItemDefaults.colors(
                        selectedIconColor = MaterialTheme.colorScheme.secondary,
                        selectedTextColor = MaterialTheme.colorScheme.secondary,
                        indicatorColor = MaterialTheme.colorScheme.secondary.copy(alpha = 0.1f)
                    )
                )
                NavigationBarItem(
                    selected = currentRoute is GymRoute.Progreso,
                    onClick = { 
                        backStack.clear()
                        backStack.add(GymRoute.Progreso) 
                    },
                    icon = { Icon(Icons.Rounded.BarChart, contentDescription = "Progreso") },
                    label = { Text("Progreso") },
                    colors = NavigationBarItemDefaults.colors(
                        selectedIconColor = MaterialTheme.colorScheme.secondary,
                        selectedTextColor = MaterialTheme.colorScheme.secondary,
                        indicatorColor = MaterialTheme.colorScheme.secondary.copy(alpha = 0.1f)
                    )
                )
                NavigationBarItem(
                    selected = currentRoute is GymRoute.Perfil,
                    onClick = { 
                        backStack.clear()
                        backStack.add(GymRoute.Perfil) 
                    },
                    icon = { Icon(Icons.Rounded.AccountCircle, contentDescription = "Perfil") },
                    label = { Text("Perfil") },
                    colors = NavigationBarItemDefaults.colors(
                        selectedIconColor = MaterialTheme.colorScheme.secondary,
                        selectedTextColor = MaterialTheme.colorScheme.secondary,
                        indicatorColor = MaterialTheme.colorScheme.secondary.copy(alpha = 0.1f)
                    )
                )
            }
        }
    ) { paddingValues ->
        NavDisplay(
            backStack = backStack,
            modifier = Modifier.padding(paddingValues),
            onBack = { if (backStack.size > 1) backStack.removeAt(backStack.size - 1) }
        ) { route ->
            NavEntry(route) {
                when (route) {
                    is GymRoute.Inicio -> HomeScreen(dashboardViewModel)
                    is GymRoute.Reservas -> DashboardScreen(dashboardViewModel, onSlotClick = {})
                    is GymRoute.Progreso -> PlaceholderScreen("Progreso")
                    is GymRoute.Perfil -> PlaceholderScreen("Perfil")
                }
            }
        }
    }
}

@Composable
fun PlaceholderScreen(name: String) {
    Surface(modifier = Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
        Box(contentAlignment = Alignment.Center) {
            Text(text = "$name Screen (Próximamente)", style = MaterialTheme.typography.headlineSmall)
        }
    }
}
