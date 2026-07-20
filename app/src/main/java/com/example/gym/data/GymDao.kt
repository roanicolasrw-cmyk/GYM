package com.example.gym.data

import androidx.room.*
import kotlinx.coroutines.flow.Flow

@Dao
interface GymDao {
    @Query("SELECT * FROM bookings WHERE date = :date")
    fun getBookingsByDate(date: String): Flow<List<BookingEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertBooking(booking: BookingEntity)

    @Delete
    suspend fun deleteBooking(booking: BookingEntity)

    @Query("DELETE FROM bookings WHERE date = :date AND startTime = :startTime AND memberName = :memberName")
    suspend fun cancelBooking(date: String, startTime: String, memberName: String)
    
    @Query("SELECT * FROM bookings WHERE date = :date AND startTime = :startTime")
    suspend fun getBookingsForSlot(date: String, startTime: String): List<BookingEntity>
}
