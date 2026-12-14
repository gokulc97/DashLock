# Intelligent StandBy Activation Architecture (iPhone-Style)

## Root-Cause Analysis of Previous Implementation
1. **Held-Phone False Triggers**: `OrientationMonitor` only evaluated instantaneous accelerometer gravity angles + a simple timer. It did not measure gyroscope angular velocity or linear acceleration variance over a rolling window, so holding a phone steadily in landscape triggered StandBy.
2. **Missing Event-Driven Lock Verification**: `StandByCoordinator` only checked `KeyguardManager.isKeyguardLocked` on-demand and defaulted `requireLockScreen = false`, without listening to `ACTION_SCREEN_OFF`, `ACTION_SCREEN_ON`, and `ACTION_USER_PRESENT`.
3. **No Pickup / Suspend Handling**: Picking up the phone while StandBy was active did not detect motion or suspend/exit StandBy.
4. **No Adaptive Sensor Power Management**: Sensors ran at a fixed rate regardless of whether the charger was connected.

## Native Kotlin Component Architecture
- `StandByStateRepository`: Persistent `SharedPreferences` config + live state & diagnostic event log.
- `PhysicalPlacementDetector`: Multi-sensor fusion (`ACCELEROMETER`, `GYROSCOPE`, `LINEAR_ACCELERATION`, `GRAVITY`) with rolling-window variance, angular velocity RMS, confidence scoring (`0..1`), adaptive sampling, and pickup detection.
- `ScreenLockMonitor`: `BroadcastReceiver` for `ACTION_SCREEN_OFF` / `ACTION_SCREEN_ON` / `ACTION_USER_PRESENT` + `KeyguardManager` verification.
- `StandByActivationManager`: 10-state machine (`DISABLED`, `MONITORING`, `CHARGING_DETECTED`, `LANDSCAPE_DETECTED`, `DEVICE_MOVING`, `STABILITY_CHECK`, `LOCKED_CONFIRMED`, `STANDBY_ACTIVE`, `STANDBY_SUSPENDED`, `ERROR`).
- `StandByForegroundService`: Owns all native monitors independently of React Native JS.
