package com.example.gym.data

enum class SlotStatus {
    OPEN, FULL, DEADLINE, DONE
}

data class Slot(
    val date: String, // yyyy-MM-dd
    val startTime: String, // HH:mm
    val endTime: String, // HH:mm
    val bookings: List<BookingEntity> = emptyList(),
    val capacity: Int = 15,
    val status: SlotStatus
) {
    val remainingSpots: Int
        get() = (capacity - bookings.size).coerceAtLeast(0)
    
    val isFull: Boolean
        get() = bookings.size >= capacity
}
