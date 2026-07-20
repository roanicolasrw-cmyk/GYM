# INFINIT LIFE GYM

A high-energy fitness management application designed for kiosk-style gym slot booking. Featuring a bold design language with deep purple and cyan accents, the app provides real-time visibility into gym occupancy and session management.

## Features

*   **Dynamic Slot Management**: Automated generation of hourly booking slots based on configurable weekly schedules.
*   **Real-time Availability**: Live tracking of slot occupancy (Open, Full, Deadline, Done) with visual "scoreboard" counters.
*   **Adaptive Layouts**: Seamlessly transitions between single-pane and multi-pane views to support mobile devices, tablets, and dedicated kiosks.
*   **Edge-to-Edge Experience**: Modern, immersive UI that utilizes the full display area.
*   **Persistent Data**: Local storage using Room for reliable offline-first booking management.
*   **Cross-Platform Prototype**: Includes a web-based administrative preview for quick accessibility.

## Technical Stack

*   **UI**: Jetpack Compose (Material 3)
*   **Architecture**: MVVM with Repository pattern
*   **Navigation**: Jetpack Navigation 3 (State-driven)
*   **Database**: Room with Kotlin Coroutines and Flow
*   **Adaptive UI**: Compose Material Adaptive library

## Setup Instructions

### Android Application
1.  Open the project in Android Studio.
2.  Build and deploy the `:app` module to an Android device or emulator (minSdk 24).
3.  The app uses Core Library Desugaring to support modern `java.time` APIs on older Android versions.

### Web Prototype
The web version is located in the `docs/` directory and can be hosted via GitHub Pages or any static web server.

---

*INFINIT LIFE GYM - High Energy Fitness Management.*
