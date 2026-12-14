import {
  DashLockNativeInterface,
  MediaTransportAction,
  NativeChargingState,
  NativeMusicSession,
  NativeOrientationState,
  NativePermissionStatus,
  NativeSystemStatus,
} from './types';

type Listener<T> = (payload: T) => void;

/**
 * Mock Native Bridge for unit/integration tests and non-Android development
 * when Spotify / Apple Music / Android MediaSessionManager are unavailable.
 */
export class MockDashLockNativeBridge implements DashLockNativeInterface {
  private sessionListeners = new Set<Listener<NativeMusicSession | null>>();
  private chargingListeners = new Set<Listener<NativeChargingState>>();
  private orientationListeners = new Set<Listener<NativeOrientationState>>();
  private standByListeners = new Set<Listener<{reason: string}>>();

  private currentSession: NativeMusicSession | null = null;
  private chargingState: NativeChargingState = {
    isCharging: false,
    batteryLevel: 82,
    chargingType: 'none',
    temperatureCelsius: 29.5,
    isBatterySaverOn: false,
  };
  private orientationState: NativeOrientationState = {
    orientation: 'portrait',
    rotationDegrees: 0,
    isFlat: false,
  };
  private permissionStatus: NativePermissionStatus = {
    notificationListener: false,
    listenerConnected: false,
    location: false,
    postNotifications: true,
    batteryOptimizationExempt: false,
    overlayPermission: false,
  };

  async startMonitoring(): Promise<boolean> {
    return true;
  }

  async stopMonitoring(): Promise<boolean> {
    return true;
  }

  async getCurrentMusicSession(): Promise<NativeMusicSession | null> {
    return this.currentSession;
  }

  async dispatchMediaAction(
    action: MediaTransportAction,
    seekPositionMs = 0,
  ): Promise<boolean> {
    if (!this.currentSession) return false;
    const now = Date.now();
    switch (action) {
      case 'play':
        this.emitMusicSession({...this.currentSession, isPlaying: true, playbackState: 'playing', updatedAt: now});
        return true;
      case 'pause':
        this.emitMusicSession({...this.currentSession, isPlaying: false, playbackState: 'paused', updatedAt: now});
        return true;
      case 'seekTo':
        this.emitMusicSession({...this.currentSession, positionMs: Math.max(0, seekPositionMs), updatedAt: now});
        return true;
      case 'seekForward':
        this.emitMusicSession({
          ...this.currentSession,
          positionMs: Math.min(this.currentSession.durationMs, this.currentSession.positionMs + 10_000),
          updatedAt: now,
        });
        return true;
      case 'seekBackward':
        this.emitMusicSession({
          ...this.currentSession,
          positionMs: Math.max(0, this.currentSession.positionMs - 10_000),
          updatedAt: now,
        });
        return true;
      case 'next':
      case 'previous':
        this.emitMusicSession({...this.currentSession, positionMs: 0, updatedAt: now});
        return true;
      default:
        return false;
    }
  }

  async getSystemStatus(): Promise<NativeSystemStatus> {
    return {
      charging: this.chargingState,
      orientation: this.orientationState,
      isWifiConnected: true,
      isNetworkConnected: true,
    };
  }

  async getPermissionStatus(): Promise<NativePermissionStatus> {
    return this.permissionStatus;
  }

  async openNotificationListenerSettings(): Promise<boolean> {
    return true;
  }

  async openBatteryOptimizationSettings(): Promise<boolean> {
    return true;
  }

  async openOverlaySettings(): Promise<boolean> {
    return true;
  }

  async setStandByConfig(_enabled: boolean, _activationMode: string): Promise<boolean> {
    return true;
  }

  async setKeepScreenAwake(_keepAwake: boolean): Promise<boolean> {
    return true;
  }

  async setForegroundServiceEnabled(_enabled: boolean): Promise<boolean> {
    return true;
  }

  // Test helpers
  emitMusicSession(session: NativeMusicSession | null): void {
    this.currentSession = session;
    this.sessionListeners.forEach(fn => fn(session));
  }

  emitChargingState(state: NativeChargingState): void {
    this.chargingState = state;
    this.chargingListeners.forEach(fn => fn(state));
  }

  emitOrientationState(state: NativeOrientationState): void {
    this.orientationState = state;
    this.orientationListeners.forEach(fn => fn(state));
  }

  emitStandByTrigger(reason: string): void {
    this.standByListeners.forEach(fn => fn({reason}));
  }

  setMockPermissions(partial: Partial<NativePermissionStatus>): void {
    this.permissionStatus = {...this.permissionStatus, ...partial};
  }

  onMusicSessionChanged(cb: Listener<NativeMusicSession | null>): () => void {
    this.sessionListeners.add(cb);
    return () => this.sessionListeners.delete(cb);
  }

  onChargingStateChanged(cb: Listener<NativeChargingState>): () => void {
    this.chargingListeners.add(cb);
    return () => this.chargingListeners.delete(cb);
  }

  onOrientationChanged(cb: Listener<NativeOrientationState>): () => void {
    this.orientationListeners.add(cb);
    return () => this.orientationListeners.delete(cb);
  }

  onStandByTriggered(cb: Listener<{reason: string}>): () => void {
    this.standByListeners.add(cb);
    return () => this.standByListeners.delete(cb);
  }
}
