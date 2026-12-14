export type PlaybackStateType = 'playing' | 'paused' | 'buffering' | 'stopped' | 'none';

export interface NativeMusicSession {
  sessionId: string;
  packageName: string;
  appName: string;
  title: string;
  artist: string;
  album: string;
  artworkUri: string | null;
  durationMs: number;
  positionMs: number;
  isPlaying: boolean;
  playbackState: PlaybackStateType;
  playbackSpeed: number;
  canPlay: boolean;
  canPause: boolean;
  canSkipNext: boolean;
  canSkipPrevious: boolean;
  canSeek: boolean;
  updatedAt: number;
}

export interface NativeChargingState {
  isCharging: boolean;
  batteryLevel: number;
  chargingType: 'ac' | 'usb' | 'wireless' | 'none';
  temperatureCelsius: number;
  isBatterySaverOn: boolean;
}

export interface NativeOrientationState {
  orientation: 'landscape' | 'portrait';
  rotationDegrees: number;
  isFlat: boolean;
}

export interface NativeSystemStatus {
  charging: NativeChargingState;
  orientation?: NativeOrientationState;
  isWifiConnected: boolean;
  isNetworkConnected: boolean;
}

export interface NativePermissionStatus {
  notificationListener: boolean;
  listenerConnected: boolean;
  location: boolean;
  postNotifications: boolean;
  batteryOptimizationExempt: boolean;
  overlayPermission: boolean;
}

export type MediaTransportAction =
  | 'play'
  | 'pause'
  | 'next'
  | 'previous'
  | 'seekTo'
  | 'seekForward'
  | 'seekBackward';

export interface DashLockNativeInterface {
  startMonitoring(): Promise<boolean>;
  stopMonitoring(): Promise<boolean>;
  getCurrentMusicSession(): Promise<NativeMusicSession | null>;
  dispatchMediaAction(action: MediaTransportAction, seekPositionMs?: number): Promise<boolean>;
  getSystemStatus(): Promise<NativeSystemStatus>;
  getPermissionStatus(): Promise<NativePermissionStatus>;
  openNotificationListenerSettings(): Promise<boolean>;
  openBatteryOptimizationSettings(): Promise<boolean>;
  openOverlaySettings(): Promise<boolean>;
  setStandByConfig(enabled: boolean, activationMode: string): Promise<boolean>;
  setKeepScreenAwake(keepAwake: boolean): Promise<boolean>;
  setForegroundServiceEnabled(enabled: boolean): Promise<boolean>;
}
