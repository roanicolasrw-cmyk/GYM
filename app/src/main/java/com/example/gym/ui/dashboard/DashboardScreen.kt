package com.example.gym.ui.dashboard

import androidx.compose.foundation.Image
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.*
import androidx.compose.material3.adaptive.ExperimentalMaterial3AdaptiveApi
import androidx.compose.material3.adaptive.layout.ListDetailPaneScaffold
import androidx.compose.material3.adaptive.layout.ListDetailPaneScaffoldRole
import androidx.compose.material3.adaptive.navigation.rememberListDetailPaneScaffoldNavigator
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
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
import com.example.gym.ui.theme.CyanAccent
import com.example.gym.ui.theme.DeepPurple
import com.example.gym.ui.theme.SurfaceDark
import kotlinx.coroutines.launch
import java.time.LocalDate
import java.time.format.DateTimeFormatter

@OptIn(ExperimentalMaterial3AdaptiveApi::class)
@Composable
fun DashboardScreen(
    viewModel: DashboardViewModel,
    onSlotClick: (Slot) -> Unit
) {
    val currentTime by viewModel.currentTime.collectAsState()
    val selectedDate by viewModel.selectedDate.collectAsState()
    val slots by viewModel.slots.collectAsState()
    
    val navigator = rememberListDetailPaneScaffoldNavigator<Slot>()
    val scope = rememberCoroutineScope()

    ListDetailPaneScaffold(
        directive = navigator.scaffoldDirective,
        value = navigator.scaffoldValue,
        listPane = {
            Box(modifier = Modifier.fillMaxSize()) {
                Image(
                    painter = painterResource(id = R.drawable.logo),
                    contentDescription = null,
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(40.dp)
                        .alpha(0.05f),
                    contentScale = ContentScale.Fit
                )

                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .statusBarsPadding()
                        .navigationBarsPadding()
                ) {
                    HeaderSection(currentTime)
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
fun SlotGrid(
    slots: List<Slot>,
    onReserve: (Slot, String) -> Unit,
    onCancel: (Slot, String) -> Unit,
    onSelectSlot: (Slot) -> Unit
) {
    if (slots.isEmpty()) {
        Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            Text(
                text = "GYM IS CLOSED TODAY",
                style = MaterialTheme.typography.headlineMedium.copy(fontWeight = FontWeight.Bold),
                color = Color.White.copy(alpha = 0.3f)
            )
        }
    } else {
        LazyVerticalGrid(
            columns = GridCells.Adaptive(minSize = 300.dp),
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(16.dp),
            horizontalArrangement = Arrangement.spacedBy(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            items(slots) { slot ->
                SlotCard(slot, onReserve, onCancel, onSelectSlot)
            }
        }
    }
}

@Composable
fun SlotCard(
    slot: Slot,
    onReserve: (Slot, String) -> Unit,
    onCancel: (Slot, String) -> Unit,
    onSelectSlot: (Slot) -> Unit
) {
    var isReserving by remember { mutableStateOf(false) }
    var memberName by remember { mutableStateOf("") }

    val statusColor = when (slot.status) {
        SlotStatus.OPEN -> CyanAccent
        SlotStatus.FULL -> Color.Red
        SlotStatus.DEADLINE -> Color(0xFFFFA000) // Orange
        SlotStatus.DONE -> Color.Gray
    }

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onSelectSlot(slot) },
        colors = CardDefaults.cardColors(containerColor = SurfaceDark),
        shape = RoundedCornerShape(20.dp),
        elevation = CardDefaults.cardElevation(defaultElevation = 4.dp)
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Text(
                        text = "${slot.startTime} - ${slot.endTime}",
                        style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
                        color = Color.White
                    )
                    Surface(
                        color = statusColor.copy(alpha = 0.2f),
                        shape = RoundedCornerShape(4.dp),
                        modifier = Modifier.padding(top = 4.dp)
                    ) {
                        Text(
                            text = slot.status.name,
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp),
                            style = MaterialTheme.typography.labelSmall,
                            color = statusColor
                        )
                    }
                }

                Surface(
                    color = Color.Black,
                    shape = RoundedCornerShape(8.dp),
                    border = androidx.compose.foundation.BorderStroke(1.dp, statusColor.copy(alpha = 0.5f))
                ) {
                    Text(
                        text = "${slot.bookings.size} / ${slot.capacity}",
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                        style = MaterialTheme.typography.headlineSmall.copy(
                            fontFamily = FontFamily.Monospace,
                            fontWeight = FontWeight.Black
                        ),
                        color = if (slot.isFull) Color.Red else CyanAccent
                    )
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            if (slot.bookings.isNotEmpty()) {
                Text(
                    text = "MEMBERS",
                    style = MaterialTheme.typography.labelSmall,
                    color = Color.White.copy(alpha = 0.5f)
                )
                FlowRow(
                    modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    slot.bookings.forEach { booking ->
                        MemberChip(
                            name = booking.memberName,
                            onCancel = { onCancel(slot, booking.memberName) },
                            enabled = slot.status != SlotStatus.DONE
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(8.dp))

            if (slot.status == SlotStatus.OPEN && !slot.isFull) {
                if (isReserving) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        OutlinedTextField(
                            value = memberName,
                            onValueChange = { memberName = it },
                            modifier = Modifier.weight(1f),
                            placeholder = { Text("Enter Name") },
                            singleLine = true,
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedBorderColor = CyanAccent,
                                cursorColor = CyanAccent
                            ),
                            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done)
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Button(
                            onClick = {
                                if (memberName.isNotBlank()) {
                                    onReserve(slot, memberName)
                                    memberName = ""
                                    isReserving = false
                                }
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = CyanAccent)
                        ) {
                            Text("ADD", color = Color.Black, fontWeight = FontWeight.Bold)
                        }
                        IconButton(onClick = { isReserving = false }) {
                            Icon(Icons.Default.Close, contentDescription = "Cancel", tint = Color.White)
                        }
                    }
                } else {
                    Button(
                        onClick = { isReserving = true },
                        modifier = Modifier.fillMaxWidth(),
                        colors = ButtonDefaults.buttonColors(containerColor = DeepPurple),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("RESERVE SLOT", fontWeight = FontWeight.Bold)
                    }
                }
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

@androidx.compose.ui.tooling.preview.Preview(showBackground = true, backgroundColor = 0xFF000000)
@Composable
fun DashboardPreview() {
    com.example.gym.ui.theme.GYMTheme {
        Column(modifier = Modifier.fillMaxSize()) {
            HeaderSection("12:34:56")
            DateSelector(LocalDate.now(), {})
        }
    }
}

@Composable
fun HeaderSection(currentTime: String) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(24.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Image(
                painter = painterResource(id = R.drawable.logo),
                contentDescription = null,
                modifier = Modifier.size(80.dp),
                contentScale = ContentScale.Fit
            )
            Spacer(modifier = Modifier.width(12.dp))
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
                    modifier = Modifier.padding(top = 2.dp).fillMaxWidth(0.7f)
                )
            }
        }
        
        Card(
            colors = CardDefaults.cardColors(containerColor = DeepPurple),
            shape = RoundedCornerShape(12.dp)
        ) {
            Text(
                text = currentTime,
                modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp),
                style = MaterialTheme.typography.headlineMedium.copy(
                    fontFamily = FontFamily.Monospace,
                    fontWeight = FontWeight.Bold
                ),
                color = CyanAccent
            )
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
        horizontalArrangement = Arrangement.spacedBy(12.dp)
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

    Card(
        modifier = Modifier
            .width(70.dp)
            .height(90.dp)
            .clickable { onClick() },
        colors = CardDefaults.cardColors(
            containerColor = if (isSelected) CyanAccent else Color.White.copy(alpha = 0.1f)
        ),
        shape = RoundedCornerShape(16.dp)
    ) {
        Column(
            modifier = Modifier.fillMaxSize(),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            Text(
                text = dayName,
                style = MaterialTheme.typography.labelMedium,
                color = if (isSelected) Color.Black else Color.White.copy(alpha = 0.6f)
            )
            Text(
                text = dayNumber,
                style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
                color = if (isSelected) Color.Black else Color.White
            )
        }
    }
}
