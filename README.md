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

### Web App / PWA en Tiempo Real (Recomendado)
La app liviana mobile-first está en la carpeta `docs/` (lista para desplegar en **Vercel** o **GitHub Pages** y ser instalada como PWA en Android e iPhone):
- **Acceso rápido**: Nombre + Teléfono + PIN de 4 dígitos (Firebase Auth).
- **Reservas y bajas al instante**: Cupo de 15 personas por turno sincronizado en tiempo real con **Cloud Firestore** (si un alumno se baja, el lugar se libera en el momento y avisa a quienes activaron la alerta).
- **Panel Profesor**: Vista para Profe Nico & Esther con lista de alumnos por horario, enlace directo a WhatsApp, altas/bajas manuales, ajuste de cupos y cierre de feriados.
- **Modo Demo Local**: Funciona sin configurar nada para probar en vivo; para activar Firebase gratis seguí la guía [FIREBASE_SETUP.md](FIREBASE_SETUP.md).

---

*INFINIT LIFE GYM - High Energy Fitness Management.*
