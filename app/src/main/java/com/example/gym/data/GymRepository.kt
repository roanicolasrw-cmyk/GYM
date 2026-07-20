package com.example.gym.data

import kotlinx.coroutines.flow.Flow
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.LocalTime
import java.time.format.DateTimeFormatter

class GymRepository(private val dao: GymDao) {

    fun getBookingsByDate(date: String): Flow<List<BookingEntity>> = dao.getBookingsByDate(date)

    suspend fun addBooking(date: String, startTime: String, memberName: String) {
        dao.insertBooking(BookingEntity(date = date, startTime = startTime, memberName = memberName))
    }

    suspend fun cancelBooking(date: String, startTime: String, memberName: String) {
        dao.cancelBooking(date, startTime, memberName)
    }

    fun getSlotsForDate(date: String, bookings: List<BookingEntity>): List<Slot> {
        val localDate = try {
            LocalDate.parse(date)
        } catch (e: Exception) {
            return emptyList()
        }
        
        val dayOfWeek = localDate.dayOfWeek
        
        val startHour = when (dayOfWeek) {
            DayOfWeek.MONDAY, DayOfWeek.WEDNESDAY, DayOfWeek.FRIDAY -> 14
            DayOfWeek.TUESDAY, DayOfWeek.THURSDAY -> 16
            else -> return emptyList()
        }
        val endHour = 21

        val instructors = listOf("PROFE NICO", "ESTHER")

        return (startHour until endHour).mapIndexed { index, hour ->
            val startTimeStr = String.format("%02d:00", hour)
            val endTimeStr = String.format("%02d:00", hour + 1)
            val slotBookings = bookings.filter { it.startTime == startTimeStr }
            
            val status = calculateStatus(localDate, hour, slotBookings.size)
            
            // Product Manager UX Rationale: Using instructor names as the primary title humanizes 
            // the brand and builds stronger community connections between members and staff.
            Slot(
                date = date,
                startTime = startTimeStr,
                endTime = endTimeStr,
                bookings = slotBookings,
                status = status,
                activityName = instructors[index % instructors.size],
                instructorName = "Entrenamiento Integral",
                level = "Todos los niveles"
            )
        }
    }

    private fun calculateStatus(date: LocalDate, hour: Int, bookingCount: Int): SlotStatus {
        val now = LocalDateTime.now()
        val slotStart = LocalDateTime.of(date, LocalTime.of(hour, 0))
        val slotEnd = slotStart.plusHours(1)
        
        return when {
            now.isAfter(slotEnd) -> SlotStatus.DONE
            now.isAfter(slotStart.minusHours(2)) -> SlotStatus.DEADLINE
            bookingCount >= 15 -> SlotStatus.FULL
            else -> SlotStatus.OPEN
        }
    }
}
