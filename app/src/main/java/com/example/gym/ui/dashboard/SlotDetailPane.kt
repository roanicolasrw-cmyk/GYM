package com.example.gym.ui.dashboard

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.gym.data.Slot
import com.example.gym.data.SlotStatus
import com.example.gym.ui.theme.CyanAccent
import com.example.gym.ui.theme.SurfaceDark

import androidx.compose.foundation.Image
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import com.example.gym.R

@Composable
fun SlotDetailPane(
    slot: Slot?,
    onBack: (() -> Unit)? = null,
    onReserve: (Slot, String) -> Unit,
    onCancel: (Slot, String) -> Unit
) {
    if (slot == null) {
        Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            Image(
                painter = painterResource(id = R.drawable.logo),
                contentDescription = null,
                modifier = Modifier.size(200.dp).alpha(0.05f)
            )
            Text(
                text = "Select a slot to view details",
                color = Color.White.copy(alpha = 0.5f),
                style = MaterialTheme.typography.bodyLarge
            )
        }
        return
    }

    val statusColor = when (slot.status) {
        SlotStatus.OPEN -> CyanAccent
        SlotStatus.FULL -> Color.Red
        SlotStatus.DEADLINE -> Color(0xFFFFA000)
        SlotStatus.DONE -> Color.Gray
    }

    Box(modifier = Modifier.fillMaxSize()) {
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
            IconButton(onClick = onBack, modifier = Modifier.padding(bottom = 16.dp)) {
                Icon(Icons.Default.ArrowBack, contentDescription = "Back", tint = Color.White)
            }
        }

        Text(
            text = "Slot Details",
            style = MaterialTheme.typography.labelLarge,
            color = CyanAccent
        )
        Text(
            text = "${slot.startTime} - ${slot.endTime}",
            style = MaterialTheme.typography.headlineLarge.copy(fontWeight = FontWeight.Black),
            color = Color.White
        )
        
        Spacer(modifier = Modifier.height(24.dp))

        // Large Scoreboard
        Surface(
            color = Color.Black,
            shape = RoundedCornerShape(16.dp),
            border = BorderStroke(2.dp, statusColor.copy(alpha = 0.5f)),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier.padding(24.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Text(
                    text = "REMAINING SPOTS",
                    style = MaterialTheme.typography.labelMedium,
                    color = Color.White.copy(alpha = 0.6f)
                )
                Text(
                    text = "${slot.bookings.size} / ${slot.capacity}",
                    style = MaterialTheme.typography.displayLarge.copy(
                        fontFamily = androidx.compose.ui.text.font.FontFamily.Monospace,
                        fontWeight = FontWeight.Black
                    ),
                    color = if (slot.isFull) Color.Red else CyanAccent
                )
                Text(
                    text = slot.status.name,
                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                    color = statusColor
                )
            }
        }

        Spacer(modifier = Modifier.height(32.dp))

        Text(
            text = "BOOKED MEMBERS",
            style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
            color = Color.White
        )
        
        Spacer(modifier = Modifier.height(16.dp))

        if (slot.bookings.isEmpty()) {
            Text(
                text = "No reservations yet.",
                color = Color.White.copy(alpha = 0.4f),
                style = MaterialTheme.typography.bodyMedium
            )
        } else {
            slot.bookings.forEach { booking ->
                MemberChip(
                    name = booking.memberName,
                    onCancel = { onCancel(slot, booking.memberName) },
                    enabled = slot.status != SlotStatus.DONE
                )
                Spacer(modifier = Modifier.height(8.dp))
            }
        }

        Spacer(modifier = Modifier.height(32.dp))

        // Booking Form (Expanded)
        if (slot.status == SlotStatus.OPEN && !slot.isFull) {
            SlotBookingForm(
                slot = slot,
                onReserve = onReserve
            )
        }
    }
}
}

@Composable
fun SlotBookingForm(
    slot: Slot,
    onReserve: (Slot, String) -> Unit
) {
    var memberName by remember { mutableStateOf("") }
    
    Card(
        colors = CardDefaults.cardColors(containerColor = SurfaceDark),
        shape = RoundedCornerShape(16.dp)
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Text(
                text = "Quick Reservation",
                style = MaterialTheme.typography.titleSmall,
                color = CyanAccent
            )
            Spacer(modifier = Modifier.height(12.dp))
            OutlinedTextField(
                value = memberName,
                onValueChange = { memberName = it },
                modifier = Modifier.fillMaxWidth(),
                placeholder = { Text("Enter Member Name") },
                singleLine = true,
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = CyanAccent,
                    unfocusedBorderColor = Color.White.copy(alpha = 0.2f),
                    cursorColor = CyanAccent
                )
            )
            Spacer(modifier = Modifier.height(12.dp))
            Button(
                onClick = {
                    if (memberName.isNotBlank()) {
                        onReserve(slot, memberName)
                        memberName = ""
                    }
                },
                modifier = Modifier.fillMaxWidth(),
                colors = ButtonDefaults.buttonColors(containerColor = CyanAccent),
                shape = RoundedCornerShape(8.dp)
            ) {
                Text("CONFIRM BOOKING", color = Color.Black, fontWeight = FontWeight.Bold)
            }
        }
    }
}
