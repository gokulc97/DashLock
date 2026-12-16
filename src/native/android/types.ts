export type PlaybackStateType = 'playing' | 'paused' | 'buffering' | 'stopped' | 'none';

export interface NativeMusicSession {
  sessionId: string;
  packageName: string;
  appName: string;
  title: string;
  artist: string;
  album: string;
  artworkUri: string | null;
  artworkPrimaryColor?: string | null;
  artworkSecondaryColor?: string | null;
  artworkAccentColor?: string | null;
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

export type PlacementClassification =
  | 'PORTRAIT'
  | 'LANDSCAPE_LEFT'
  | 'LANDSCAPE_RIGHT'
  | 'MOVING'
  | 'STABLE_PLACED'
  | 'FACE_UP'
  | 'FACE_DOWN'
  | 'UNKNOWN';

export interface NativePlacementState {
  classification: PlacementClassification;
  orientation: 'landscape' | 'portrait';
  isLandscape: boolean;
  isStablePlaced: boolean;
  isMoving: boolean;
  confidence: number;
  rotationDegrees: number;
  angularVelocityRms: number;
  linearAccelVariance: number;
  timestampMs: number;
}

export interface NativeScreenLockState {
  isScreenOn: boolean;
  isKeyguardLocked: boolean;
  isDeviceSecurelyLocked: boolean;
  lockStateLabel: string;
}

export interface NativeStandByDiagnostics {
  managerState: string;
  rejectionReason: string;
  isCharging: boolean;
  chargingType: string;
  placement: NativePlacementState;
  screenLock: NativeScreenLockState;
  isBackgroundServiceRunning: boolean;
  recentLogs: string[];
}

export type AudioOutputCategory =
  | 'phone_speaker'
  | 'wired_headphones'
  | 'bluetooth_headphones'
  | 'bluetooth_speaker'
  | 'usb_dac'
  | 'external'
  | 'unavailable';

export interface NativeAudioOutput {
  category: AudioOutputCategory;
  deviceName: string;
  isExternal: boolean;
  connectionType?: string;
  bluetoothCodec?: string | null;
  codecStateLabel?: string;
  sampleRateHz?: number | null;
  bitsPerSample?: number | null;
  channelMode?: string | null;
  maxSupportedSampleRateHz?: number | null;
  isLossyBluetooth?: boolean;
  transferBitrateNote?: string;
}

export interface NativeStandByTrigger {
  reason: string;
  source: 'Automatic' | 'Manual';
}

export interface NativeSystemStatus {
  charging: NativeChargingState;
  orientation?: NativeOrientationState;
  placement?: NativePlacementState;
  audioOutput?: NativeAudioOutput;
  isWifiConnected: boolean;
  isNetworkConnected: boolean;
  isBackgroundServiceRunning?: boolean;
}

export interface NativeOrientationState {
  orientation: 'landscape' | 'portrait';
  physicalState: string;
  rotationDegrees: number;
  isFlat: boolean;
  isStable: boolean;
}

export interface NativePermissionStatus {
  notificationListener: boolean;
  listenerConnected: boolean;
  location: boolean;
  postNotifications: boolean;
  bluetoothConnect: boolean;
  batteryOptimizationExempt: boolean;
  overlayPermission: boolean;
  fullScreenIntent: boolean;
}

export type MediaTransportAction =
  | 'play'
  | 'pause'
  | 'next'
  | 'previous'
  | 'seekTo'
  | 'seekForward'
  | 'seekBackward';

export interface LocalLyricsFileResult {
  filePath: string;
  filename: string;
  category?: string;
}

export interface LocalLyricsIndexNative {
  documentId: string;
  filePath: string;
  category: 'Downloads' | 'Created' | 'Exports';
  filename: string;
  title: string;
  artist: string;
  album: string;
  provider: string;
  syncStatus: string;
  hasEstimatedTiming: boolean;
  hasVerifiedTiming: boolean;
  updatedAt: string;
}

export interface LocalAudioLoadedPayload {
  uri: string;
  durationMs: number;
  peaks: number[];
}

export interface LocalAudioStatePayload {
  loaded: boolean;
  uri: string | null;
  isPlaying: boolean;
  positionMs: number;
  durationMs: number;
  speed: number;
}

export interface DashLockNativeInterface {
  startMonitoring(): Promise<boolean>;
  stopMonitoring(): Promise<boolean>;
  getCurrentMusicSession(): Promise<NativeMusicSession | null>;
  getAudioOutput(): Promise<NativeAudioOutput>;
  getStandByDiagnostics(): Promise<NativeStandByDiagnostics>;
  getPendingStandByTrigger(): Promise<NativeStandByTrigger | null>;
  dispatchMediaAction(action: MediaTransportAction, seekPositionMs?: number): Promise<boolean>;
  getSystemStatus(): Promise<NativeSystemStatus>;
  getPermissionStatus(): Promise<NativePermissionStatus>;
  openNotificationListenerSettings(): Promise<boolean>;
  openBatteryOptimizationSettings(): Promise<boolean>;
  openOverlaySettings(): Promise<boolean>;
  setStandByConfig(
    enabled: boolean,
    activationMode: string,
    requireLockScreen: boolean,
    stabilityDurationMs: number,
    backgroundMonitoringEnabled: boolean,
    exitOnPickup: boolean,
    reactivationDelayMs: number,
    movementSensitivity: string,
    orientationToleranceDeg: number,
  ): Promise<boolean>;
  setStandByVisible(visible: boolean): Promise<boolean>;
  markStandByExited(): Promise<boolean>;
  setForceLandscape(force: boolean): Promise<boolean>;
  setKeepScreenAwake(keepAwake: boolean): Promise<boolean>;
  setForegroundServiceEnabled(enabled: boolean): Promise<boolean>;
  saveLyricsJson(
    category: 'Downloads' | 'Created' | 'Exports',
    artist: string,
    songTitle: string,
    customFilename: string | null,
    jsonContent: string,
  ): Promise<LocalLyricsFileResult>;
  checkLyricsFileExists(
    category: 'Downloads' | 'Created' | 'Exports',
    artist: string,
    songTitle: string,
    customFilename: string | null,
  ): Promise<boolean>;
  listLocalLyrics(): Promise<LocalLyricsIndexNative[]>;
  readLyricsJson(filePath: string): Promise<string | null>;
  deleteLyricsJson(filePath: string): Promise<boolean>;
  renameLyricsJson(filePath: string, newFilename: string): Promise<LocalLyricsFileResult | null>;
  exportLyricsWithSaf(suggestedFilename: string, jsonContent: string): Promise<string | null>;
  exportFileWithSaf(suggestedFilename: string, content: string, mimeType: string): Promise<string | null>;
  importLyricsWithSaf(): Promise<string | null>;
  pickLocalAudioWithSaf(): Promise<LocalAudioLoadedPayload | null>;
  localAudioControl(
    action: 'play' | 'pause' | 'seekTo' | 'speed' | 'release',
    value?: number,
  ): Promise<LocalAudioStatePayload>;
  getLocalAudioState(): Promise<LocalAudioStatePayload>;
}
