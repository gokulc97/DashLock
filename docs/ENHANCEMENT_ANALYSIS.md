# DashLock Enhancement & Root-Cause Analysis

## Root Causes Identified in Existing Codebase

1. **Physical Orientation & Samsung Portrait-Lock Bug**:
   - `OrientationMonitor.kt` relied on `OrientationEventListener` without stability duration debouncing, did not classify `face_up` / `face_down` / `landscape_left` / `landscape_right`, and was never started by `StandByForegroundService.kt`.
   - Fix: Use `SensorManager` (`TYPE_ACCELEROMETER` + `TYPE_ROTATION_VECTOR`) with gravity-vector pitch/roll classification and configurable stability duration (`stabilityDurationMs`), completely independent of Samsung's Auto-Rotate setting.

2. **StandBy Dashboard Follows Portrait Orientation**:
   - `MainActivity.kt` and `StandByDashboardScreen.tsx` never requested `SCREEN_ORIENTATION_SENSOR_LANDSCAPE` when entering StandBy or restored `SCREEN_ORIENTATION_UNSPECIFIED` on exit.
   - Fix: Add `setForceLandscape(force: Boolean)` to `DashLockNativeModule.kt` and handle `dashlock_standby_trigger` intent extras in `MainActivity.kt`.

3. **Background StandBy Fails When App Is Closed**:
   - `StandByForegroundService.kt` only registered `ChargingReceiver` (no `OrientationMonitor`, no `MediaSessionTracker`, no persisted config), `useStandByLifecycle.ts` called `stopMonitoring()` on unmount, and `foregroundServiceEnabled` defaulted to `false`.
   - Fix: Move all system monitoring (`ChargingReceiver`, `OrientationMonitor`, `MediaSessionTracker`, `AudioOutputMonitor`) into `StandByForegroundService`, persist config in `SharedPreferences`, add `BootReceiver` (`RECEIVE_BOOT_COMPLETED`), and use `setFullScreenIntent` when `KeyguardManager.isKeyguardLocked` is true.

4. **Automatic Lyrics Discovery Delay / Manual Search Requirement**:
   - `lyricsDiscoveryEngine.ts` queried providers sequentially without per-provider timeouts, and `useLyricsStore.ts` did not clear previous track lyrics immediately on track change.
   - Fix: Clear stale lyrics immediately on track change, query all enabled providers in parallel with `AbortController` timeouts, improve normalization/matching, and add `syncOffsetMs` support.

5. **Missing Audio Output Device Detection**:
   - Fix: Implement `AudioOutputMonitor.kt` using `AudioManager` + `AudioDeviceCallback` + `AudioDeviceInfo` to emit `AudioOutputChanged` with category and actual device name.

6. **Missing Music Visual Effects & Album Artwork Glow**:
   - Fix: Extract dominant artwork palette colors natively in `MediaSessionTracker.kt` (`artworkColors`) and build `MusicVisualEffectsLayer.tsx` with 10 configurable effects and AMOLED/battery-saver optimizations.
