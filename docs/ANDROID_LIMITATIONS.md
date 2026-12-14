# Android Limitations & Device-Specific Behavior

1. **Background Activity Launch (BAL) Restrictions (Android 10+ / API 29+)**:
   - Standard background services cannot silently call `startActivity()` when the app is in the background.
   - **DashLock's Compliant Solution**:
     - If DashLock is already in the foreground, StandBy activates immediately.
     - Otherwise, `StandByCoordinator` posts a high-priority "Smart StandBy Ready" notification, or launches directly only if the user explicitly grants `SYSTEM_ALERT_WINDOW` ("Display over other apps").
     - A Quick Settings Tile (`StandByTileService`) provides one-tap manual activation from anywhere.
2. **Notification Listener Access**:
   - Android's `MediaSessionManager.getActiveSessions()` requires `BIND_NOTIFICATION_LISTENER_SERVICE` to be granted by the user in System Settings.
   - OEMs (Xiaomi MIUI/HyperOS, Samsung OneUI, Oppo ColorOS) may kill background services aggressively; users can optionally grant Battery Optimization Exemption in **Permission Setup**.
3. **DRM & Protected Audio**:
   - DashLock never extracts or records protected audio from Spotify, Apple Music, or YouTube Music.
   - Syllable-level timestamps are only displayed when supplied by a capable lyrics provider or a user-configured forced-alignment backend operating on user-owned audio.
