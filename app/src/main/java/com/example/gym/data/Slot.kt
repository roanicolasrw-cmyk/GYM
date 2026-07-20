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
    val status: SlotStatus,
    val activityName: String = "Funcional",
    val instructorName: String = "Prof. Franco",
    val level: String = "Intermedio"
) {
    val remainingSpots: Int
        get() = (capacity - bookings.size).coerceAtLeast(0)
    
    val isFull: Boolean
        get() = bookings.size >= capacity
    
    val occupancyPercentage: Float
        get() = (bookings.size.toFloat() / capacity.toFloat()).coerceIn(0f, 1f)
}
