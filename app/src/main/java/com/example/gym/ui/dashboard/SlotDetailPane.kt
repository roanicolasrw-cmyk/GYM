package com.example.gym.ui.dashboard

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.gym.R
import com.example.gym.data.Slot
import com.example.gym.data.SlotStatus
import com.example.gym.ui.theme.*

@Composable
fun SlotDetailPane(
    slot: Slot?,
    onBack: (() -> Unit)? = null,
    onReserve: (Slot, String) -> Unit,
    onCancel: (Slot, String) -> Unit
) {
    if (slot == null) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(PremiumBlack),
            contentAlignment = Alignment.Center
        ) {
            Image(
                painter = painterResource(id = R.drawable.logo),
                contentDescription = null,
                modifier = Modifier
                    .size(200.dp)
                    .alpha(0.05f)
            )
            Text(
                text = "Selecciona una clase",
                color = Color.White.copy(alpha = 0.5f),
                style = MaterialTheme.typography.bodyLarge
            )
        }
        return
    }

    val statusColor = when {
        slot.status == SlotStatus.DONE -> Color.Gray
        slot.isFull -> ErrorRed
        slot.occupancyPercentage > 0.8f -> WarningAmber
        else -> SuccessGreen
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(PremiumBlack)
    ) {
        Image(
            painter = painterResource(id = R.drawable.logo),
            contentDescription = null,
            modifier = Modifier
                .align(Alignment.BottomEnd)
                .size(300.dp)
                .offset(x = 100.dp, y = 100.dp)
                .alpha(0.05f),
            contentScale = ContentScale.Fit
        )

        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(24.dp)
                .verticalScroll(rememberScrollState())
        ) {
            if (onBack != null) {
                IconButton(
                    onClick = onBack,
                    modifier = Modifier.padding(bottom = 16.dp)
                ) {
                    Icon(
                        Icons.AutoMirrored.Filled.ArrowBack,
                        contentDescription = "Back",
                        tint = Color.White
                    )
                }
            }

            Text(
                text = slot.activityName,
                style = MaterialTheme.typography.headlineLarge.copy(fontWeight = FontWeight.Black),
                color = Color.White
            )
            Text(
                text = "${slot.startTime} · ${slot.instructorName}",
                style = MaterialTheme.typography.titleMedium,
                color = ElectricCyan
            )

            Spacer(modifier = Modifier.height(32.dp))

            // Premium Scoreboard
            Surface(
                color = Color.Black,
                shape = MaterialTheme.shapes.large,
                border = BorderStroke(2.dp, statusColor.copy(alpha = 0.3f)),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(32.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Text(
                        text = "LUGARES DISPONIBLES",
                        style = MaterialTheme.typography.labelLarge,
                        color = Color.White.copy(alpha = 0.5f)
                    )
                    Text(
                        text = "${slot.capacity - slot.bookings.size}",
                        style = MaterialTheme.typography.displayLarge.copy(
                            fontFamily = FontFamily.Monospace,
                            fontWeight = FontWeight.Black
                        ),
                        color = statusColor
                    )
                    Text(
                        text = if (slot.isFull) "Clase Completa" else "Cupos Libres",
                        style = MaterialTheme.typography.titleMedium,
                        color = Color.White
                    )
                }
            }

            Spacer(modifier = Modifier.height(32.dp))

            Text(
                text = "LISTA DE RESERVAS",
                style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                color = Color.White.copy(alpha = 0.7f)
            )

            Spacer(modifier = Modifier.height(16.dp))

            if (slot.bookings.isEmpty()) {
                Text(
                    text = "Aún no hay reservas.",
                    color = Color.White.copy(alpha = 0.3f),
                    style = MaterialTheme.typography.bodyMedium
                )
            } else {
                slot.bookings.forEach { booking ->
                    MemberChip(
                        name = booking.memberName,
                        onCancel = { onCancel(slot, booking.memberName) },
                        enabled = slot.status != SlotStatus.DONE
                    )
                    Spacer(modifier = Modifier.height(12.dp))
                }
            }

            Spacer(modifier = Modifier.height(32.dp))

            if (slot.status == SlotStatus.OPEN && !slot.isFull) {
                PremiumBookingForm(
                    slot = slot,
                    onReserve = onReserve
                )
            }
        }
    }
}

@Composable
fun PremiumBookingForm(
    slot: Slot,
    onReserve: (Slot, String) -> Unit
) {
    var memberName by remember { mutableStateOf("") }

    Card(
        colors = CardDefaults.cardColors(containerColor = PremiumSurface),
        shape = MaterialTheme.shapes.large
    ) {
        Column(modifier = Modifier.padding(24.dp)) {
            Text(
                text = "Nueva Reserva",
                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                color = Color.White
            )
            Spacer(modifier = Modifier.height(16.dp))
            OutlinedTextField(
                value = memberName,
                onValueChange = { memberName = it },
                modifier = Modifier.fillMaxWidth(),
                placeholder = { Text("Nombre del alumno") },
                singleLine = true,
                shape = CircleShape,
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = ElectricCyan,
                    unfocusedBorderColor = Color.White.copy(alpha = 0.1f),
                    cursorColor = ElectricCyan
                )
            )
            Spacer(modifier = Modifier.height(20.dp))
            Button(
                onClick = {
                    if (memberName.isNotBlank()) {
                        onReserve(slot, memberName)
                        memberName = ""
                    }
                },
                modifier = Modifier.fillMaxWidth(),
                colors = ButtonDefaults.buttonColors(containerColor = ElectricCyan),
                shape = CircleShape
            ) {
                Text(
                    "CONFIRMAR LUGAR",
                    color = Color.Black,
                    fontWeight = FontWeight.Bold
                )
            }
        }
    }
}
