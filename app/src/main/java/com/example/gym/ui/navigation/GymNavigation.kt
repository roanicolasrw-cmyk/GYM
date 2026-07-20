package com.example.gym.ui.navigation

import androidx.compose.animation.*
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation3.runtime.NavEntry
import androidx.navigation3.runtime.NavKey
import androidx.navigation3.runtime.rememberNavBackStack
import androidx.navigation3.ui.NavDisplay
import com.example.gym.GymApplication
import com.example.gym.data.Slot
import com.example.gym.ui.dashboard.DashboardScreen
import com.example.gym.ui.dashboard.DashboardViewModel
import com.example.gym.ui.theme.*
import kotlinx.coroutines.delay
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

    var successSlot by remember { mutableStateOf<Slot?>(null) }
    
    LaunchedEffect(dashboardViewModel) {
        dashboardViewModel.bookingSuccess.collect { slot ->
            successSlot = slot
            delay(3000)
            successSlot = null
        }
    }

    Box(modifier = Modifier.fillMaxSize()) {
        Scaffold(
            bottomBar = {
                NavigationBar(
                    containerColor = PremiumBlack,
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
                            selectedIconColor = ElectricCyan,
                            selectedTextColor = ElectricCyan,
                            indicatorColor = ElectricCyan.copy(alpha = 0.1f),
                            unselectedIconColor = Color.White.copy(alpha = 0.5f),
                            unselectedTextColor = Color.White.copy(alpha = 0.5f)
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
                            selectedIconColor = ElectricCyan,
                            selectedTextColor = ElectricCyan,
                            indicatorColor = ElectricCyan.copy(alpha = 0.1f),
                            unselectedIconColor = Color.White.copy(alpha = 0.5f),
                            unselectedTextColor = Color.White.copy(alpha = 0.5f)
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
                            selectedIconColor = ElectricCyan,
                            selectedTextColor = ElectricCyan,
                            indicatorColor = ElectricCyan.copy(alpha = 0.1f),
                            unselectedIconColor = Color.White.copy(alpha = 0.5f),
                            unselectedTextColor = Color.White.copy(alpha = 0.5f)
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
                            selectedIconColor = ElectricCyan,
                            selectedTextColor = ElectricCyan,
                            indicatorColor = ElectricCyan.copy(alpha = 0.1f),
                            unselectedIconColor = Color.White.copy(alpha = 0.5f),
                            unselectedTextColor = Color.White.copy(alpha = 0.5f)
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
                        is GymRoute.Progreso -> ProgressScreen(dashboardViewModel)
                        is GymRoute.Perfil -> PlaceholderScreen("Perfil")
                    }
                }
            }
        }

        // Animated Confirmation Overlay
        AnimatedVisibility(
            visible = successSlot != null,
            enter = fadeIn(tween(400)) + scaleIn(tween(400), initialScale = 0.8f),
            exit = fadeOut(tween(400)) + scaleOut(tween(400), targetScale = 1.2f),
            modifier = Modifier.align(Alignment.Center)
        ) {
            successSlot?.let { slot ->
                BookingSuccessOverlay(slot)
            }
        }
    }
}

@Composable
fun BookingSuccessOverlay(slot: Slot) {
    Surface(
        modifier = Modifier
            .padding(32.dp)
            .wrapContentSize(),
        shape = MaterialTheme.shapes.extraLarge,
        color = DeepPurpleBrand,
        tonalElevation = 8.dp
    ) {
        Column(
            modifier = Modifier.padding(32.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            Surface(
                modifier = Modifier.size(80.dp),
                shape = CircleShape,
                color = ElectricCyan
            ) {
                Icon(
                    Icons.Rounded.Check,
                    contentDescription = null,
                    modifier = Modifier.padding(16.dp),
                    tint = Color.Black
                )
            }
            Spacer(modifier = Modifier.height(24.dp))
            Text(
                text = "¡Reserva Confirmada!",
                style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Black),
                color = Color.White
            )
            Spacer(modifier = Modifier.height(8.dp))
            Text(
                text = "Nos vemos hoy a las ${slot.startTime} en ${slot.activityName}",
                style = MaterialTheme.typography.bodyLarge,
                color = Color.White.copy(alpha = 0.8f),
                textAlign = androidx.compose.ui.text.style.TextAlign.Center
            )
        }
    }
}

@Composable
fun PlaceholderScreen(name: String) {
    Surface(modifier = Modifier.fillMaxSize(), color = PremiumBlack) {
        Box(contentAlignment = Alignment.Center) {
            Text(
                text = "$name Screen (Próximamente)",
                style = MaterialTheme.typography.headlineSmall,
                color = Color.White.copy(alpha = 0.5f)
            )
        }
    }
}
