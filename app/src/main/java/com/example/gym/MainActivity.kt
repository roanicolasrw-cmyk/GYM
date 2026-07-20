package com.example.gym

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Surface
import androidx.compose.ui.Modifier
import com.example.gym.ui.navigation.GymNavigation
import com.example.gym.ui.theme.GYMTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val application = application as GymApplication
        setContent {
            GYMTheme {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                ) {
                    GymNavigation(application)
                }
            }
        }
    }
}
