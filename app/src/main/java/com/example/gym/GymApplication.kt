package com.example.gym

import android.app.Application
import com.example.gym.data.GymDatabase
import com.example.gym.data.GymRepository

class GymApplication : Application() {
    val database by lazy { GymDatabase.getDatabase(this) }
    val repository by lazy { GymRepository(database.gymDao()) }
}
