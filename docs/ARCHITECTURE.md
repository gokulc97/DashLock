# DashLock (Android Smart StandBy) – Technical Architecture

## 1. System Architecture

DashLock is an Android-first React Native + TypeScript application paired with a dedicated Kotlin native integration layer. It follows a strict separation of concerns:

- **Native Kotlin Layer (`android/app/src/main/java/com/dashlock/native/`)**:
  - Owns all Android system integrations: `MediaSessionManager`, `NotificationListenerService`, `BatteryManager` / `ACTION_POWER_CONNECTED` / `ACTION_POWER_DISCONNECTED`, `OrientationEventListener` / `Display` rotation, `PowerManager` wake-lock / keep-screen-on coordination, and foreground service / notification trigger.
  - Emits typed, throttled, event-driven updates over React Native's `DeviceEventEmitter` / `RCTEventEmitter` (`DashLockEventEmitter`).
  - Exposes a Promise-based `ReactContextBaseJavaModule` (`DashLockNativeModule`) for commands (transport controls, permission checks, opening system settings, wake/keep-awake flags, manual StandBy launch, diagnostics).
- **Bridge & Typed Contract (`src/native/android/`)**:
  - Strict TypeScript interfaces (`NativeMusicSession`, `NativeChargingState`, `NativeOrientationState`, `NativePermissionStatus`, `NativeStandByTrigger`) with runtime validation and mock event emitter support for testing without Spotify/Apple Music installed.
- **State & Persistence Layer (`src/app/store/`, `src/database/`, `src/services/storage/`)**:
  - **MMKV (`react-native-mmkv`)** with JSON-serialized typed adapters for fast synchronous settings, theme profiles, dashboard layouts, and activation rules.
  - **SQLite (`react-native-quick-sqlite` / `react-native-sqlite-storage` abstraction)** for offline lyrics caching, word/syllable timing payloads, match confidence metadata, and diagnostics logs.
  - **Zustand** stores (`useMusicStore`, `useLyricsStore`, `useStandByStore`, `useSettingsStore`, `useWeatherStore`, `useSystemStore`) subscribing to native events and driving 60 FPS UI updates.
- **Lyrics Discovery & Synchronization Engine (`src/features/lyrics/`)**:
  - **Provider Adapter Pattern**: `ILyricsProvider` interface implemented by `LrclibProvider`, `EmbeddedLyricsProvider`, `GeniusMetadataProvider` (plain/metadata only when API token configured), and `CustomProvider`.
  - **Matching & Normalization Pipeline**: Strips featuring tags, remaster/live/deluxe suffixes, normalizes Unicode, and scores candidates against `(title, artist, album, duration)` with strict confidence thresholds to prevent false matches.
  - **Synchronization Hierarchy**:
    1. `syllable` (true syllable-level timestamps when provided by a licensed/capable source or alignment backend)
    2. `word` (word-level timestamps, e.g., enhanced LRC `<mm:ss.xx>`)
    3. `line` (standard LRC `[mm:ss.xx]`)
    4. `plain` (unsynchronized text)
  - **Language-Aware Syllabification**: Used for structural representation and optional alignment-backend prep; never fabricates fake timestamps when only line-level timing exists.
- **Presentation & Design System (`src/core/theme/`, `src/features/dashboard/`, `src/features/standby/`)**:
  - Token-based design system supporting AMOLED Black, Dark, Light, and Dynamic/Custom accents.
  - Reanimated-powered 60 FPS lyrics scrolling, progressive syllable/word highlighting, and AMOLED burn-in pixel-shift protection.

```mermaid
flowchart LR
  subgraph AndroidOS["Android OS"]
    MS["MediaSessionManager / MediaController"]
    NLS["NotificationListenerService"]
    BAT["BatteryManager / BroadcastReceiver"]
    ORI["Orientation / Sensor APIs"]
  end

  subgraph Kotlin["Native Kotlin Module"]
    MTracker["MediaSessionTracker"]
    SMonitor["StandByStateMonitor"]
    Bridge["DashLockNativeModule + EventEmitter"]
  end

  subgraph RN["React Native (TypeScript)"]
    Contract["Typed Native Bridge + Mock Adapter"]
    Stores["Zustand Stores"]
    Lyrics["Lyrics Discovery & Sync Engine"]
    DB["SQLite Lyrics Cache + MMKV Settings"]
    UI["StandBy Dashboards & Customization Studio"]
  end

  MS --> MTracker
  NLS --> MTracker
  BAT --> SMonitor
  ORI --> SMonitor
  MTracker --> Bridge
  SMonitor --> Bridge
  Bridge --> Contract
  Contract --> Stores
  Stores --> Lyrics
  Lyrics --> DB
  Stores --> UI
```

---

## 2. Complete Project Folder Structure

```text
DashLock/
├── android/
│   └── app/src/main/
│       ├── AndroidManifest.xml
│       └── java/com/dashlock/
│           ├── MainActivity.kt
│           ├── MainApplication.kt
│           └── native/
│               ├── DashLockPackage.kt
│               ├── DashLockNativeModule.kt
│               ├── DashLockNotificationListenerService.kt
│               ├── MediaSessionTracker.kt
│               ├── ChargingReceiver.kt
│               ├── OrientationMonitor.kt
│               ├── StandByCoordinator.kt
│               ├── StandByForegroundService.kt
│               └── models/
│                   ├── MusicSessionPayload.kt
│                   └── SystemStatePayload.kt
├── docs/
│   ├── ARCHITECTURE.md
│   ├── ANDROID_LIMITATIONS.md
│   └── PROVIDERS_AND_API.md
├── src/
│   ├── app/
│   │   ├── App.tsx
│   │   ├── navigation/
│   │   │   ├── RootNavigator.tsx
│   │   │   └── types.ts
│   │   ├── providers/
│   │   │   └── AppProviders.tsx
│   │   └── store/
│   │       ├── useMusicStore.ts
│   │       ├── useLyricsStore.ts
│   │       ├── useStandByStore.ts
│   │       ├── useSettingsStore.ts
│   │       ├── useWeatherStore.ts
│   │       └── useSystemStore.ts
│   ├── core/
│   │   ├── constants/
│   │   │   ├── musicApps.ts
│   │   │   └── defaults.ts
│   │   ├── theme/
│   │   │   ├── tokens.ts
│   │   │   ├── themes.ts
│   │   │   └── ThemeContext.tsx
│   │   ├── types/
│   │   │   └── index.ts
│   │   └── utils/
│   │       ├── formatTime.ts
│   │       ├── textNormalize.ts
│   │       └── syllabifier.ts
│   ├── database/
│   │   ├── sqliteClient.ts
│   │   ├── migrations/
│   │   │   └── 001_initial.ts
│   │   └── repositories/
│   │       └── LyricsCacheRepository.ts
│   ├── features/
│   │   ├── standby/
│   │   │   ├── components/
│   │   │   │   └── BurnInShiftContainer.tsx
│   │   │   ├── hooks/
│   │   │   │   └── useStandByLifecycle.ts
│   │   │   ├── screens/
│   │   │   │   ├── SplashScreen.tsx
│   │   │   │   ├── OnboardingScreen.tsx
│   │   │   │   ├── PermissionSetupScreen.tsx
│   │   │   │   ├── HomeDashboardScreen.tsx
│   │   │   │   └── StandByDashboardScreen.tsx
│   │   │   └── services/
│   │   │       └── standByActivationService.ts
│   │   ├── music/
│   │   │   ├── components/
│   │   │   │   ├── ArtworkCard.tsx
│   │   │   │   ├── PlaybackControls.tsx
│   │   │   │   └── MusicInfoPanel.tsx
│   │   │   ├── models/
│   │   │   │   └── music.ts
│   │   │   ├── screens/
│   │   │   │   ├── FullScreenMusicPlayerScreen.tsx
│   │   │   │   └── MusicSourcesScreen.tsx
│   │   │   └── services/
│   │   │       └── musicSessionService.ts
│   │   ├── lyrics/
│   │   │   ├── components/
│   │   │   │   ├── SynchronizedLyricsView.tsx
│   │   │   │   ├── SyllableText.tsx
│   │   │   │   └── LyricsStyleSelector.tsx
│   │   │   ├── engine/
│   │   │   │   ├── lrcParser.ts
│   │   │   │   ├── lyricsMatcher.ts
│   │   │   │   ├── lyricsDiscoveryEngine.ts
│   │   │   │   └── alignmentPipeline.ts
│   │   │   ├── models/
│   │   │   │   └── lyrics.ts
│   │   │   ├── providers/
│   │   │   │   ├── ILyricsProvider.ts
│   │   │   │   ├── LrclibProvider.ts
│   │   │   │   ├── EmbeddedLyricsProvider.ts
│   │   │   │   ├── GeniusProvider.ts
│   │   │   │   └── CustomProvider.ts
│   │   │   ├── screens/
│   │   │   │   ├── FullScreenLyricsScreen.tsx
│   │   │   │   ├── LyricsSearchScreen.tsx
│   │   │   │   └── LyricsDetailsScreen.tsx
│   │   │   └── synchronization/
│   │   │       └── syncEngine.ts
│   │   ├── dashboard/
│   │   │   ├── components/
│   │   │   │   └── DashboardRenderer.tsx
│   │   │   ├── editor/
│   │   │   │   ├── WidgetCustomizationScreen.tsx
│   │   │   │   └── DashboardLayoutEditorScreen.tsx
│   │   │   ├── layouts/
│   │   │   │   └── presets.ts
│   │   │   └── widgets/
│   │   │       ├── MusicPlayerWidget.tsx
│   │   │       ├── LyricsWidget.tsx
│   │   │       ├── ClockWidget.tsx
│   │   │       ├── WeatherWidget.tsx
│   │   │       ├── SystemInfoWidget.tsx
│   │   │       └── CalendarWidget.tsx
│   │   ├── weather/
│   │   │   ├── screens/WeatherSettingsScreen.tsx
│   │   │   └── services/weatherService.ts
│   │   ├── clock/
│   │   │   └── components/ClockFaces.tsx
│   │   ├── battery/
│   │   │   └── components/BatteryBadge.tsx
│   │   ├── customization/
│   │   │   └── screens/ThemeStudioScreen.tsx
│   │   └── settings/
│   │       └── screens/
│   │           ├── GeneralSettingsScreen.tsx
│   │           └── AboutDiagnosticsScreen.tsx
│   ├── native/
│   │   └── android/
│   │       ├── DashLockNative.ts
│   │       ├── mockNativeBridge.ts
│   │       └── types.ts
│   └── services/
│       ├── permissions/
│       │   └── permissionService.ts
│       └── storage/
│           └── mmkvStorage.ts
└── __tests__/
    ├── lrcParser.test.ts
    ├── lyricsMatcher.test.ts
    ├── syncEngine.test.ts
    ├── syllabifier.test.ts
    ├── musicSessionService.test.ts
    ├── lyricsCacheRepository.test.ts
    └── standByActivation.test.ts
```

---

## 3. Database & Data Models

### SQLite Schema (`001_initial.ts`)

1. **`lyrics_cache`**:
   - `id` TEXT PRIMARY KEY (`provider:trackKey`)
   - `track_key` TEXT NOT NULL (normalized `artist::title`)
   - `title` TEXT NOT NULL
   - `artist` TEXT NOT NULL
   - `album` TEXT
   - `duration_ms` INTEGER NOT NULL
   - `provider` TEXT NOT NULL
   - `sync_level` TEXT NOT NULL (`syllable | word | line | plain`)
   - `language` TEXT NOT NULL DEFAULT `'und'`
   - `confidence` REAL NOT NULL
   - `plain_lyrics` TEXT NOT NULL
   - `raw_synced_lyrics` TEXT
   - `lines_json` TEXT NOT NULL (JSON array of `LyricLine` with optional `words` and `syllables`)
   - `translation_json` TEXT
   - `romanized_json` TEXT
   - `is_instrumental` INTEGER NOT NULL DEFAULT 0
   - `retrieved_at` INTEGER NOT NULL
   - `last_accessed_at` INTEGER NOT NULL
   - Index on `track_key`, `retrieved_at`

2. **`provider_configs`**:
   - `id` TEXT PRIMARY KEY
   - `name` TEXT NOT NULL
   - `enabled` INTEGER NOT NULL
   - `priority` INTEGER NOT NULL
   - `base_url` TEXT
   - `has_credentials` INTEGER NOT NULL DEFAULT 0

### Core Domain Models

- `MusicSession`: `sessionId`, `packageName`, `appName`, `title`, `artist`, `album`, `artworkUri`, `durationMs`, `positionMs`, `isPlaying`, `playbackState`, `playbackSpeed`, `supportedActions`, `updatedAt`.
- `LyricSyllable`: `text`, `startTimeMs`, `endTimeMs`, `confidence`.
- `LyricWord`: `text`, `startTimeMs`, `endTimeMs`, `syllables?: LyricSyllable[]`.
- `LyricLine`: `index`, `text`, `startTimeMs`, `endTimeMs`, `isInstrumental?`, `words?: LyricWord[]`, `translation?: string`, `romanized?: string`.
- `LyricsDocument`: `id`, `title`, `artist`, `album`, `durationMs`, `provider`, `syncLevel` (`'syllable' | 'word' | 'line' | 'plain'`), `language`, `confidence`, `lines: LyricLine[]`, `plainLyrics`, `retrievedAt`.
- `DashboardProfile`: `id`, `name`, `layoutMode`, `widgets: WidgetConfig[]`, `themeId`, `lyricsStyle`.

---

## 4. Native Kotlin Integration Design

1. **`DashLockNotificationListenerService : NotificationListenerService`**:
   - Required by Android's `MediaSessionManager.getActiveSessions(ComponentName)` so DashLock can observe media sessions from Spotify, Apple Music, YouTube Music, Amazon Music, and any standard `MediaSession` player.
   - Calls `MediaSessionTracker.refreshActiveSessions()` on `onListenerConnected` and `onNotificationPosted`/`onNotificationRemoved` (debounced).
2. **`MediaSessionTracker`**:
   - Registers `MediaSessionManager.OnActiveSessionsChangedListener`.
   - Prioritizes currently playing sessions over paused ones, and known music packages over generic browsers.
   - Attaches `MediaController.Callback` (`onPlaybackStateChanged`, `onMetadataChanged`, `onSessionDestroyed`) to avoid polling.
   - Extracts `METADATA_KEY_TITLE`, `METADATA_KEY_ARTIST`, `METADATA_KEY_ALBUM`, `METADATA_KEY_DURATION`, and `METADATA_KEY_ALBUM_ART_URI` / `ART` bitmap (cached to app cache dir as `file://` URI if only bitmap is provided).
   - Computes interpolated position using `PlaybackState.position`, `PlaybackState.lastPositionUpdateTime`, and `PlaybackState.playbackSpeed`.
   - Exposes `dispatchTransportAction(action, seekMs)` using `MediaController.TransportControls` (`play`, `pause`, `skipToNext`, `skipToPrevious`, `seekTo`).
3. **`ChargingReceiver : BroadcastReceiver`** + **`OrientationMonitor`**:
   - Monitors `ACTION_POWER_CONNECTED`, `ACTION_POWER_DISCONNECTED`, `ACTION_BATTERY_CHANGED` (level, temperature, plug type: AC/USB/Wireless).
   - Monitors device rotation (`OrientationEventListener` + `Display.getRotation()` with hysteresis to prevent flicker at 45°).
4. **`StandByCoordinator` & Android Background Launch Compliance**:
   - On Android 10+ (API 29+), background activity starts are restricted (`BAL` restrictions).
   - **Compliant Activation Paths**:
     1. Foreground app / active session: immediate navigation to `StandByDashboard`.
     2. Persistent/high-priority notification (`StandByForegroundService`) with `fullScreenIntent` (requires `USE_FULL_SCREEN_INTENT` on Android 14+ when screen is locked) or tap-to-open StandBy action.
     3. Optional `SYSTEM_ALERT_WINDOW` ("Display over other apps") if explicitly granted by the user for automatic charger+landscape launch.
     4. Quick Settings `TileService` (`StandByTileService`) for one-tap manual activation.

---

## 5. Development Roadmap

- **Phase 1 – Foundation**: Project setup, strict TypeScript, theme tokens, MMKV, SQLite schema, navigation, typed native bridge + mock emitter.
- **Phase 2 – Android StandBy**: Charging/orientation Kotlin monitors, `StandByCoordinator`, `StandByForegroundService`, burn-in protection, keep-screen-on.
- **Phase 3 – Music Integration**: `DashLockNotificationListenerService`, `MediaSessionTracker`, artwork URI caching, transport controls, Zustand `useMusicStore`.
- **Phase 4 – Lyrics Engine**: `LrclibProvider`, `EmbeddedLyricsProvider`, `GeniusProvider`, `CustomProvider`, normalization & confidence scorer, LRC/ELRC parser, `Syllabifier`, `SyncEngine`, SQLite `LyricsCacheRepository`.
- **Phase 5 – Dashboard**: Music Player, Synchronized Lyrics (5 presentation styles + syllable highlighting), Clock (Digital/Analog/Flip/Minimal), Weather (Open-Meteo real API + manual/GPS location), System Info, Custom Dashboard grid.
- **Phase 6 – Customization**: Theme Studio, Widget Customization, Layout Editor, Profile switcher, Music Sources & Settings.
- **Phase 7 – Optimization & Verification**: Unit & integration tests (with mock MediaSession events), TypeScript strict check, documentation (`ANDROID_LIMITATIONS.md`, `PROVIDERS_AND_API.md`, `README.md`).
