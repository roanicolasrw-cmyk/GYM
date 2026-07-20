package com.example.gym.ui.dashboard

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.gym.data.BookingEntity
import com.example.gym.data.GymRepository
import com.example.gym.data.Slot
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import java.time.LocalDate
import java.time.LocalTime
import java.time.format.DateTimeFormatter

class DashboardViewModel(private val repository: GymRepository) : ViewModel() {

    private val _currentTime = MutableStateFlow(LocalTime.now().format(DateTimeFormatter.ofPattern("HH:mm:ss")))
    val currentTime: StateFlow<String> = _currentTime.asStateFlow()

    private val _selectedDate = MutableStateFlow(LocalDate.now())
    val selectedDate: StateFlow<LocalDate> = _selectedDate.asStateFlow()

    private val _bookingSuccess = MutableSharedFlow<Slot?>()
    val bookingSuccess: SharedFlow<Slot?> = _bookingSuccess.asSharedFlow()

    val slots: StateFlow<List<Slot>> = combine(
        _selectedDate,
        _currentTime
    ) { date, _ ->
        date
    }.flatMapLatest { date ->
        repository.getBookingsByDate(date.toString()).map { bookings ->
            repository.getSlotsForDate(date.toString(), bookings)
        }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    init {
        viewModelScope.launch {
            while (true) {
                _currentTime.value = LocalTime.now().format(DateTimeFormatter.ofPattern("HH:mm:ss"))
                delay(1000)
            }
        }
    }

    fun selectDate(date: LocalDate) {
        _selectedDate.value = date
    }

    fun bookSlot(slot: Slot, memberName: String) {
        viewModelScope.launch {
            try {
                repository.addBooking(slot.date, slot.startTime, memberName)
                _bookingSuccess.emit(slot)
            } catch (e: Exception) {
                // Handle error
            }
        }
    }

    fun cancelBooking(slot: Slot, memberName: String) {
        viewModelScope.launch {
            repository.cancelBooking(slot.date, slot.startTime, memberName)
        }
    }
}
