import {
  DashLockNativeInterface,
  LocalAudioLoadedPayload,
  LocalAudioStatePayload,
  LocalLyricsFileResult,
  LocalLyricsIndexNative,
  MediaTransportAction,
  NativeAudioOutput,
  NativeChargingState,
  NativeMusicSession,
  NativeOrientationState,
  NativePermissionStatus,
  NativeStandByDiagnostics,
  NativeStandByTrigger,
  NativeSystemStatus,
} from './types';

type Listener<T> = (payload: T) => void;

export class MockDashLockNativeBridge implements DashLockNativeInterface {
  private sessionListeners = new Set<Listener<NativeMusicSession | null>>();
  private chargingListeners = new Set<Listener<NativeChargingState>>();
  private orientationListeners = new Set<Listener<NativeOrientationState>>();
  private audioOutputListeners = new Set<Listener<NativeAudioOutput>>();
  private standByListeners = new Set<Listener<NativeStandByTrigger>>();
  private standBySuspendedListeners = new Set<Listener<{reason: string}>>();
  private standByStateListeners = new Set<Listener<NativeStandByDiagnostics>>();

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
    physicalState: 'portrait',
    rotationDegrees: 0,
    isFlat: false,
    isStable: true,
  };
  private audioOutputState: NativeAudioOutput = {
    category: 'phone_speaker',
    deviceName: 'Phone Speaker',
    isExternal: false,
    connectionType: 'Built-in',
    bluetoothCodec: null,
    codecStateLabel: 'Native PCM',
    sampleRateHz: 48000,
    bitsPerSample: 24,
    channelMode: 'Stereo',
    maxSupportedSampleRateHz: 48000,
    isLossyBluetooth: false,
    transferBitrateNote: 'Direct internal DAC',
  };
  private permissionStatus: NativePermissionStatus = {
    notificationListener: false,
    listenerConnected: false,
    location: false,
    postNotifications: true,
    bluetoothConnect: true,
    batteryOptimizationExempt: false,
    overlayPermission: false,
    fullScreenIntent: true,
  };
  private mockFiles = new Map<string, string>();
  private mockAudioState: LocalAudioStatePayload = {
    loaded: false,
    uri: null,
    isPlaying: false,
    positionMs: 0,
    durationMs: 0,
    speed: 1,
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

  async getAudioOutput(): Promise<NativeAudioOutput> {
    return this.audioOutputState;
  }

  async getStandByDiagnostics(): Promise<NativeStandByDiagnostics> {
    return {
      managerState: 'MONITORING',
      rejectionReason: 'Mock bridge active',
      isCharging: this.chargingState.isCharging,
      chargingType: this.chargingState.chargingType,
      placement: {
        classification: this.orientationState.orientation === 'landscape' ? 'STABLE_PLACED' : 'PORTRAIT',
        orientation: this.orientationState.orientation,
        isLandscape: this.orientationState.orientation === 'landscape',
        isStablePlaced: this.orientationState.orientation === 'landscape',
        isMoving: false,
        confidence: this.orientationState.orientation === 'landscape' ? 0.95 : 0,
        rotationDegrees: this.orientationState.rotationDegrees,
        angularVelocityRms: 0.01,
        linearAccelVariance: 0.01,
        timestampMs: Date.now(),
      },
      screenLock: {
        isScreenOn: true,
        isKeyguardLocked: false,
        isDeviceSecurelyLocked: false,
        lockStateLabel: 'unlocked',
      },
      isBackgroundServiceRunning: true,
      recentLogs: ['[mock] StandByMonitoring initialized'],
    };
  }

  async getPendingStandByTrigger(): Promise<NativeStandByTrigger | null> {
    return null;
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
      audioOutput: this.audioOutputState,
      isWifiConnected: true,
      isNetworkConnected: true,
      isBackgroundServiceRunning: true,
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

  async setStandByConfig(): Promise<boolean> {
    return true;
  }

  async setStandByVisible(): Promise<boolean> {
    return true;
  }

  async markStandByExited(): Promise<boolean> {
    return true;
  }

  async setForceLandscape(): Promise<boolean> {
    return true;
  }

  async setKeepScreenAwake(): Promise<boolean> {
    return true;
  }

  async setForegroundServiceEnabled(): Promise<boolean> {
    return true;
  }

  async saveLyricsJson(
    category: 'Downloads' | 'Created' | 'Exports',
    artist: string,
    songTitle: string,
    customFilename: string | null,
    jsonContent: string,
  ): Promise<LocalLyricsFileResult> {
    const base = customFilename?.trim() || songTitle.trim() || 'Untitled';
    const filename = base.toLowerCase().endsWith('.json') ? base : `${base}.json`;
    const filePath = `Dashlock/Lyrics/${category}/${artist || 'Unknown Artist'}/${filename}`;
    this.mockFiles.set(filePath, jsonContent);
    return {filePath, filename, category};
  }

  async checkLyricsFileExists(
    category: 'Downloads' | 'Created' | 'Exports',
    artist: string,
    songTitle: string,
    customFilename: string | null,
  ): Promise<boolean> {
    const base = customFilename?.trim() || songTitle.trim() || 'Untitled';
    const filename = base.toLowerCase().endsWith('.json') ? base : `${base}.json`;
    const filePath = `Dashlock/Lyrics/${category}/${artist || 'Unknown Artist'}/${filename}`;
    return this.mockFiles.has(filePath);
  }

  async listLocalLyrics(): Promise<LocalLyricsIndexNative[]> {
    const list: LocalLyricsIndexNative[] = [];
    this.mockFiles.forEach((raw, filePath) => {
      try {
        const parsed = JSON.parse(raw) as {
          documentId?: string;
          metadata?: {title?: string; artist?: string; album?: string; provider?: string; updatedAt?: string};
          sync?: {status?: string; timingSource?: string};
        };
        const parts = filePath.split('/');
        const category = (parts[2] as 'Downloads' | 'Created' | 'Exports') || 'Downloads';
        const filename = parts[parts.length - 1] ?? 'lyrics.json';
        const status = parsed.sync?.status ?? 'not_synchronized';
        const timingSource = parsed.sync?.timingSource ?? 'none';
        list.push({
          documentId: parsed.documentId ?? filename,
          filePath,
          category,
          filename,
          title: parsed.metadata?.title ?? filename,
          artist: parsed.metadata?.artist ?? 'Unknown',
          album: parsed.metadata?.album ?? '',
          provider: parsed.metadata?.provider ?? 'manual',
          syncStatus: status,
          hasEstimatedTiming: status.includes('estimated') || timingSource === 'estimated',
          hasVerifiedTiming:
            status.includes('verified') || timingSource === 'manually_verified' || timingSource === 'provider',
          updatedAt: parsed.metadata?.updatedAt ?? '',
        });
      } catch {
        // Ignore invalid mock entry
      }
    });
    return list;
  }

  async readLyricsJson(filePath: string): Promise<string | null> {
    return this.mockFiles.get(filePath) ?? null;
  }

  async deleteLyricsJson(filePath: string): Promise<boolean> {
    return this.mockFiles.delete(filePath);
  }

  async renameLyricsJson(filePath: string, newFilename: string): Promise<LocalLyricsFileResult | null> {
    const raw = this.mockFiles.get(filePath);
    if (!raw) return null;
    const parts = filePath.split('/');
    const base = newFilename.replace(/\.json$/i, '').trim() || 'Lyrics';
    const filename = `${base}.json`;
    parts[parts.length - 1] = filename;
    const nextPath = parts.join('/');
    this.mockFiles.delete(filePath);
    this.mockFiles.set(nextPath, raw);
    return {filePath: nextPath, filename};
  }

  async exportLyricsWithSaf(suggestedFilename: string, jsonContent: string): Promise<string | null> {
    const path = `content://mock-saf/${suggestedFilename}`;
    this.mockFiles.set(path, jsonContent);
    return path;
  }

  async exportFileWithSaf(
    suggestedFilename: string,
    content: string,
    _mimeType: string,
  ): Promise<string | null> {
    const path = `content://mock-saf/${suggestedFilename}`;
    this.mockFiles.set(path, content);
    return path;
  }

  async importLyricsWithSaf(): Promise<string | null> {
    return null;
  }

  async pickLocalAudioWithSaf(): Promise<LocalAudioLoadedPayload | null> {
    return null;
  }

  async localAudioControl(
    action: 'play' | 'pause' | 'seekTo' | 'speed' | 'release',
    value = 0,
  ): Promise<LocalAudioStatePayload> {
    if (action === 'play') this.mockAudioState = {...this.mockAudioState, isPlaying: true};
    if (action === 'pause') this.mockAudioState = {...this.mockAudioState, isPlaying: false};
    if (action === 'seekTo') this.mockAudioState = {...this.mockAudioState, positionMs: Math.max(0, value)};
    if (action === 'speed') this.mockAudioState = {...this.mockAudioState, speed: value};
    if (action === 'release') {
      this.mockAudioState = {loaded: false, uri: null, isPlaying: false, positionMs: 0, durationMs: 0, speed: 1};
    }
    return this.mockAudioState;
  }

  async getLocalAudioState(): Promise<LocalAudioStatePayload> {
    return this.mockAudioState;
  }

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

  emitAudioOutput(output: NativeAudioOutput): void {
    this.audioOutputState = output;
    this.audioOutputListeners.forEach(fn => fn(output));
  }

  emitStandByTrigger(reason: string, source: 'Automatic' | 'Manual' = 'Automatic'): void {
    this.standByListeners.forEach(fn => fn({reason, source}));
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

  onAudioOutputChanged(cb: Listener<NativeAudioOutput>): () => void {
    this.audioOutputListeners.add(cb);
    return () => this.audioOutputListeners.delete(cb);
  }

  onStandByTriggered(cb: Listener<NativeStandByTrigger>): () => void {
    this.standByListeners.add(cb);
    return () => this.standByListeners.delete(cb);
  }

  onStandBySuspended(cb: Listener<{reason: string}>): () => void {
    this.standBySuspendedListeners.add(cb);
    return () => this.standBySuspendedListeners.delete(cb);
  }

  onStandByStateChanged(cb: Listener<NativeStandByDiagnostics>): () => void {
    this.standByStateListeners.add(cb);
    return () => this.standByStateListeners.delete(cb);
  }
}
