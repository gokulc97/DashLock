# DashLock – Android Smart StandBy

An Android-first React Native + Kotlin Smart StandBy dashboard inspired by Apple's StandBy Mode, built for music lovers with real `MediaSessionManager` detection, multi-provider lyrics discovery, syllable-level synchronization, AMOLED burn-in protection, and customizable dashboard widgets.

## Key Capabilities

- **Smart StandBy Activation**: Detects charging state (`BatteryManager` / `ChargingReceiver`) and landscape orientation (`OrientationMonitor` with hysteresis), respecting Android 10+ Background Activity Launch (BAL) restrictions.
- **Real Music Detection**: Kotlin `DashLockNotificationListenerService` + `MediaSessionTracker` (`MediaSessionManager` & `MediaController.Callback`) supporting Spotify, Apple Music, YouTube Music, Amazon Music, TIDAL, Deezer, and SoundCloud without polling or DRM bypass.
- **Lyrics Discovery & Sync Engine**:
  - Provider adapter pattern: `EmbeddedLyricsProvider`, `CustomProvider`, `LrclibProvider` (no key required), and `GeniusProvider` (metadata, optional token).
  - Strict matching & normalization (`feat.`, remasters, duration delta checks).
  - Hierarchy: **Syllable-level → Word-level (Enhanced LRC) → Line-level (LRC) → Plain**.
  - Offline SQLite cache (`LyricsCacheRepository`).
- **Customizable Dashboards**: Music Player, Synchronized Lyrics (5 styles), Clock (Digital, Analog, Flip, Minimal), Weather (Open-Meteo), System Info, Calendar, and Profile/Layout Editor.

## Setup & Development

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Typecheck & Unit/Integration Tests**:
   ```bash
   npm run typecheck
   npm test
   ```
3. **Android Build** (requires Android Studio / Android SDK 34+ & JDK 17):
   - Link/initialize the standard React Native `android/` Gradle wrapper if not already generated via `npx @react-native-community/cli` template, keeping `android/app/src/main/AndroidManifest.xml` and `android/app/src/main/java/com/dashlock/...`.
   - Run:
     ```bash
     npm run android
     ```

## Documentation

- [Architecture & Data Models](docs/ARCHITECTURE.md)
- [Android Limitations & Background Launch Behavior](docs/ANDROID_LIMITATIONS.md)
- [Lyrics & Weather Provider Configuration](docs/PROVIDERS_AND_API.md)
