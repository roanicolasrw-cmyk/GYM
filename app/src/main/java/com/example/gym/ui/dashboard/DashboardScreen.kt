package com.example.gym.ui.dashboard

import androidx.compose.animation.animateContentSize
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material3.*
import androidx.compose.material3.adaptive.ExperimentalMaterial3AdaptiveApi
import androidx.compose.material3.adaptive.layout.ListDetailPaneScaffold
import androidx.compose.material3.adaptive.layout.ListDetailPaneScaffoldRole
import androidx.compose.material3.adaptive.navigation.rememberListDetailPaneScaffoldNavigator
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.gym.R
import com.example.gym.data.Slot
import com.example.gym.data.SlotStatus
import com.example.gym.ui.theme.*
import kotlinx.coroutines.launch
import java.time.LocalDate
import java.time.format.DateTimeFormatter

import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.rounded.Bolt
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.text.style.TextAlign
import com.example.gym.ui.theme.ElectricCyan
import com.example.gym.ui.theme.DeepPurpleBrand

@OptIn(ExperimentalMaterial3AdaptiveApi::class)
@Composable
fun DashboardScreen(
    viewModel: DashboardViewModel,
    onSlotClick: (Slot) -> Unit
) {
    val slots by viewModel.slots.collectAsState()
    val selectedDate by viewModel.selectedDate.collectAsState()
    
    val navigator = rememberListDetailPaneScaffoldNavigator<Slot>()
    val scope = rememberCoroutineScope()

    ListDetailPaneScaffold(
        directive = navigator.scaffoldDirective,
        value = navigator.scaffoldValue,
        listPane = {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .background(MaterialTheme.colorScheme.background)
                    .statusBarsPadding()
            ) {
                // Header with Logo, Title and Clock
                ReservaHeader(viewModel.currentTime.collectAsState().value)
                
                // Behavioral trigger: Animated motivational banner to reduce friction and drive action
                MotivationalBanner()

                DateSelector(
                    selectedDate = selectedDate,
                    onDateSelected = { viewModel.selectDate(it) }
                )
                
                SlotGrid(
                    slots = slots,
                    onReserve = { slot, name -> viewModel.bookSlot(slot, name) },
                    onCancel = { slot, name -> viewModel.cancelBooking(slot, name) },
                    onSelectSlot = { slot ->
                        scope.launch {
                            navigator.navigateTo(ListDetailPaneScaffoldRole.Detail, slot)
                        }
                    }
                )
            }
        },
        detailPane = {
            val content = navigator.currentDestination?.contentKey
            SlotDetailPane(
                slot = content,
                onBack = if (navigator.canNavigateBack()) {
                    { scope.launch { navigator.navigateBack() } }
                } else null,
                onReserve = { slot, name -> viewModel.bookSlot(slot, name) },
                onCancel = { slot, name -> viewModel.cancelBooking(slot, name) }
            )
        }
    )
}

@Composable
fun ReservaHeader(currentTime: String) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(24.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
            Image(
                painter = painterResource(id = R.drawable.logo),
                contentDescription = null,
                modifier = Modifier.size(80.dp),
                contentScale = ContentScale.Fit
            )
            Spacer(modifier = Modifier.width(16.dp))
            Column {
                Text(
                    text = "Reserva tu Lugar",
                    style = MaterialTheme.typography.headlineMedium.copy(
                        fontWeight = FontWeight.Black,
                        letterSpacing = 1.sp
                    ),
                    color = CyanAccent
                )
                Text(
                    text = "Entrenamiento integral, para todas las edades, objetivos y necesidades de cada persona.",
                    style = MaterialTheme.typography.labelSmall,
                    color = Color.White.copy(alpha = 0.8f),
                    lineHeight = 14.sp,
                    modifier = Modifier.padding(top = 2.dp)
                )
            }
        }
        
        Card(
            colors = CardDefaults.cardColors(containerColor = DeepPurpleBrand),
            shape = MaterialTheme.shapes.medium
        ) {
            Text(
                text = currentTime,
                modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp),
                style = MaterialTheme.typography.titleMedium.copy(
                    fontFamily = FontFamily.Monospace,
                    fontWeight = FontWeight.Bold
                ),
                color = ElectricCyan
            )
        }
    }
}

@Composable
fun MotivationalBanner() {
    val infiniteTransition = rememberInfiniteTransition(label = "pulse")
    val scale by infiniteTransition.animateFloat(
        initialValue = 1f,
        targetValue = 1.05f,
        animationSpec = infiniteRepeatable(
            animation = tween(1200),
            repeatMode = RepeatMode.Reverse
        ),
        label = "scale"
    )

    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 24.dp)
            .graphicsLayer {
                scaleX = scale
                scaleY = scale
            },
        shape = MaterialTheme.shapes.large,
        color = DeepPurpleBrand,
        tonalElevation = 8.dp
    ) {
        Box(
            modifier = Modifier
                .background(
                    Brush.horizontalGradient(
                        colors = listOf(DeepPurpleBrand, ElectricCyan.copy(alpha = 0.3f))
                    )
                )
                .padding(16.dp)
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(
                    Icons.Rounded.Bolt,
                    contentDescription = null,
                    tint = ElectricCyan,
                    modifier = Modifier.size(32.dp)
                )
                Spacer(modifier = Modifier.width(12.dp))
                Text(
                    text = "¡Vamos a Entrenar hoy, Reserva tu lugar!",
                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Black),
                    color = Color.White,
                    textAlign = TextAlign.Center
                )
            }
        }
    }
}

@Composable
fun SlotGrid(
    slots: List<Slot>,
    onReserve: (Slot, String) -> Unit,
    onCancel: (Slot, String) -> Unit,
    onSelectSlot: (Slot) -> Unit
) {
    if (slots.isEmpty()) {
        Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            Text(
                text = "Cerrado hoy",
                style = MaterialTheme.typography.bodyLarge,
                color = Color.White.copy(alpha = 0.5f)
            )
        }
    } else {
        LazyVerticalGrid(
            columns = GridCells.Adaptive(minSize = 340.dp),
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(16.dp),
            horizontalArrangement = Arrangement.spacedBy(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            items(slots) { slot ->
                PremiumSlotCard(slot, onReserve, onCancel, onSelectSlot)
            }
        }
    }
}

@Composable
fun PremiumSlotCard(
    slot: Slot,
    onReserve: (Slot, String) -> Unit,
    onCancel: (Slot, String) -> Unit,
    onSelectSlot: (Slot) -> Unit
) {
    val statusColor = when {
        slot.status == SlotStatus.DONE -> Color.Gray
        slot.isFull -> ErrorRed
        slot.occupancyPercentage > 0.8f -> WarningAmber
        else -> SuccessGreen
    }

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .clip(MaterialTheme.shapes.large)
            .clickable { onSelectSlot(slot) },
        colors = CardDefaults.cardColors(containerColor = PremiumSurface),
        shape = MaterialTheme.shapes.large
    ) {
        Column(modifier = Modifier.padding(20.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Text(
                        text = slot.activityName,
                        style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Black),
                        color = Color.White
                    )
                    Text(
                        text = "${slot.startTime} · ${slot.instructorName}",
                        style = MaterialTheme.typography.bodyMedium,
                        color = Color.White.copy(alpha = 0.6f)
                    )
                }
                
                Surface(
                    color = statusColor.copy(alpha = 0.1f),
                    shape = CircleShape,
                    border = androidx.compose.foundation.BorderStroke(1.dp, statusColor.copy(alpha = 0.5f))
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Box(modifier = Modifier.size(8.dp).background(statusColor, CircleShape))
                        Text(
                            text = if (slot.isFull) "Lleno" else if (slot.occupancyPercentage > 0.8f) "Bajo" else "Libre",
                            style = MaterialTheme.typography.labelMedium,
                            color = statusColor
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(20.dp))

            Row(verticalAlignment = Alignment.CenterVertically) {
                LinearProgressIndicator(
                    progress = { slot.occupancyPercentage },
                    modifier = Modifier
                        .weight(1f)
                        .height(8.dp)
                        .clip(CircleShape),
                    color = statusColor,
                    trackColor = Color.White.copy(alpha = 0.1f)
                )
                Spacer(modifier = Modifier.width(12.dp))
                Text(
                    text = "${(slot.occupancyPercentage * 100).toInt()}%",
                    style = MaterialTheme.typography.labelLarge.copy(fontFamily = FontFamily.Monospace),
                    color = Color.White
                )
            }
            
            Spacer(modifier = Modifier.height(20.dp))
            
            Button(
                onClick = { onSelectSlot(slot) },
                modifier = Modifier.fillMaxWidth(),
                shape = MaterialTheme.shapes.medium,
                colors = ButtonDefaults.buttonColors(containerColor = if (slot.isFull) Color.DarkGray else DeepPurpleBrand)
            ) {
                Text(
                    text = if (slot.isFull) "Ver Lista" else "Reservar Lugar",
                    fontWeight = FontWeight.Bold
                )
            }
        }
    }
}

@Composable
fun MemberChip(name: String, onCancel: () -> Unit, enabled: Boolean) {
    Surface(
        color = Color.White.copy(alpha = 0.1f),
        shape = RoundedCornerShape(8.dp)
    ) {
        Row(
            modifier = Modifier.padding(start = 12.dp, end = 4.dp, top = 4.dp, bottom = 4.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = name,
                style = MaterialTheme.typography.bodyMedium,
                color = Color.White
            )
            if (enabled) {
                IconButton(
                    onClick = onCancel,
                    modifier = Modifier.size(24.dp)
                ) {
                    Icon(
                        Icons.Default.Close,
                        contentDescription = "Cancel",
                        modifier = Modifier.size(14.dp),
                        tint = Color.White.copy(alpha = 0.6f)
                    )
                }
            } else {
                Spacer(modifier = Modifier.width(8.dp))
            }
        }
    }
}

@Composable
fun DateSelector(selectedDate: LocalDate, onDateSelected: (LocalDate) -> Unit) {
    val days = remember {
        (0..14).map { LocalDate.now().plusDays(it.toLong()) }
    }

    LazyRow(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 16.dp),
        contentPadding = PaddingValues(horizontal = 24.dp),
        horizontalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        items(days) { date ->
            DateItem(
                date = date,
                isSelected = date == selectedDate,
                onClick = { onDateSelected(date) }
            )
        }
    }
}

@Composable
fun DateItem(date: LocalDate, isSelected: Boolean, onClick: () -> Unit) {
    val dayName = date.dayOfWeek.name.take(3).lowercase().replaceFirstChar { it.uppercase() }
    val dayNumber = date.dayOfMonth.toString()

    Surface(
        modifier = Modifier
            .width(64.dp)
            .height(84.dp)
            .clickable { onClick() },
        color = if (isSelected) ElectricCyan else Color.White.copy(alpha = 0.05f),
        shape = MaterialTheme.shapes.medium
    ) {
        Column(
            modifier = Modifier.fillMaxSize(),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            Text(
                text = dayName,
                style = MaterialTheme.typography.labelMedium,
                color = if (isSelected) Color.Black else Color.White.copy(alpha = 0.5f)
            )
            Text(
                text = dayNumber,
                style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
                color = if (isSelected) Color.Black else Color.White
            )
        }
    }
}
