# DashLock Diagnostic Report & Implementation Plan

## 1. Root Causes Identified

1. **Automatic Lyrics Discovery Failure (`"No matching lyrics found"` on Apple Music)**:
   - `LrclibProvider.ts` used `new URLSearchParams(object)` which can fail or mis-encode on React Native Hermes, passed unnormalized multi-artist strings (e.g. `"Artist A & Artist B"`) to `/api/search`, and lacked a multi-query fallback (`/get` → `/search` with primary artist → `/search?q=` free-text) and secondary public provider fallback (`LyricsOvhProvider`).
   - `musicSessionService.ts` did not re-fetch when `durationMs` arrived slightly after initial metadata.

2. **Missing Album Artwork (Black Square + Red Glow)**:
   - `MediaSessionTracker.kt` returned `content://` URIs from `METADATA_KEY_ALBUM_ART_URI` directly to React Native `<Image>`. Android `ContentProvider` URI permissions are not readable by RN's Fresco/Image loader in background/cross-app contexts, while Kotlin's `loadBitmapFromUri` *could* read them to extract glow colors—causing a black square with a red glow.
   - Fix: Always cache `content://` artwork streams to local `file://` JPEGs in `cacheDir/artwork/` in Kotlin, and render glow strictly behind the foreground `<Image>`.

3. **StandBy Activation Event-Order Dependency**:
   - `PhysicalPlacementDetector` entered `IDLE` whenever `!isCharging`, so `Landscape → Lock → Charger` had 0 sensor samples on charger connect and failed to reconcile cleanly.
   - Fix: Unified `reconcileStandByState()` in `StandByActivationManager` reading live `ChargingReceiver`, `PhysicalPlacementDetector`, and `ScreenLockMonitor` states regardless of event order.

4. **Background Monitoring Stopping After Closing App**:
   - `useStandByLifecycle.ts` called `stopMonitoring()` on unmount, and `StandByForegroundService` was decoupled from `DashLockNativeModule` listeners.
   - Fix: Single native pipeline owned by `StandByForegroundService`, never stopped on React Native UI unmount.

5. **Exit StandBy Button Shown in Automatic Mode**:
   - `StandByDashboardScreen.tsx` unconditionally rendered the Exit button without tracking `StandByActivationSource` (`Automatic` vs `Manual`).

6. **Audiophile Audio Information**:
   - `AudioDeviceInfo` provides output device name, supported sample rates, channel counts, and encodings.
   - `BluetoothA2dp` + `BluetoothCodecStatus` (API 26+, with `BLUETOOTH_CONNECT`) provides negotiated codec (`SBC`, `AAC`, `aptX`, `aptX HD`, `LDAC`), sample rate, bits per sample, and channel mode.
   - Standard `MediaSession` does not expose original file bitrate/codec from Spotify/Apple Music; missing source specs are explicitly reported as `"Source quality unavailable"`.
