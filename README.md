# INFINIT LIFE GYM 🏋️🐾

A high-energy, kiosk-inspired fitness management application. **INFINIT LIFE GYM** is designed for high-visibility gym slot booking, featuring a bold dark aesthetic with sleek panther branding and professional Material 3 components.

## 🚀 Features

*   **Dynamic Slot Management:** Automatically generates hourly booking slots based on the gym's weekly schedule.
*   **Real-time Status Tracking:** Monitors slot occupancy with statuses like *Open*, *Full*, *Deadline* (2-hour cutoff), or *Done*.
*   **Interactive Scoreboard:** High-contrast counters showing remaining spots with an integrated inline form for reservations.
*   **Kiosk Dashboard:** Centralized display with a real-time clock, date picker, and adaptive multi-pane layout for tablets and kiosks.
*   **Cross-Platform Prototype:** Includes a web-based HTML prototype for quick previews and administrative tracking.

## 🛠️ Technical Stack (Android)

*   **Language:** Kotlin
*   **UI Framework:** Jetpack Compose (Material Design 3, Expressive Design)
*   **Navigation:** Jetpack Navigation 3 (State-driven architecture)
*   **Adaptive Strategy:** Compose Material Adaptive library for responsive, multi-pane layouts.
*   **Persistence:** Room Database with Flow for reactive UI updates.
*   **Architecture:** MVVM with Repository pattern.

## 🌐 Web Prototype

The project includes a standalone HTML/JavaScript prototype for the slot booking system, hosted via GitHub Pages.

## 🎨 Visual Identity

*   **Theme:** Deep Dark Mode inspired by the "Panther" motif.
*   **Color Palette:** Sleek purple and cyan/teal accents.
*   **Iconography:** Custom adaptive app icon featuring geometric panther branding.

---

## 🔧 Setup Instructions

### Android App
1. Clone the repository.
2. Open in Android Studio (Ladybug or newer).
3. Build and run on an emulator or physical device.

### Local Development
To set up a remote and push to GitHub:
```bash
git remote add origin <your-repo-url>
git branch -M main
git push -u origin main
```

### GitHub Pages Deployment
The web prototype is located in the `docs/` folder. To host it:
1. Go to your repository settings on GitHub.
2. Select **Pages** from the sidebar.
3. Under **Build and deployment**, set the source to **Deploy from a branch**.
4. Select the `main` branch and the `/docs` folder.
5. Click **Save**.

---

*Built with ❤️ for INFINIT LIFE GYM.*
