import {NativeEventEmitter, NativeModules, Platform} from 'react-native';
import {MockDashLockNativeBridge} from './mockNativeBridge';
import {
  DashLockNativeInterface,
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

const nativeModule = NativeModules.DashLockNative as
  | (DashLockNativeInterface & {
      addListener: (eventName: string) => void;
      removeListeners: (count: number) => void;
    })
  | undefined;

const isNativeAvailable = Platform.OS === 'android' && Boolean(nativeModule);
const emitter = isNativeAvailable && nativeModule ? new NativeEventEmitter(nativeModule) : null;

export const mockBridge = new MockDashLockNativeBridge();

export const DashLockNative: DashLockNativeInterface & {
  isNativeAvailable: boolean;
  onMusicSessionChanged(cb: (session: NativeMusicSession | null) => void): () => void;
  onChargingStateChanged(cb: (state: NativeChargingState) => void): () => void;
  onOrientationChanged(cb: (state: NativeOrientationState) => void): () => void;
  onAudioOutputChanged(cb: (output: NativeAudioOutput) => void): () => void;
  onStandByTriggered(cb: (payload: NativeStandByTrigger) => void): () => void;
  onStandBySuspended(cb: (payload: {reason: string}) => void): () => void;
  onStandByStateChanged(cb: (diag: NativeStandByDiagnostics) => void): () => void;
} = {
  isNativeAvailable,

  startMonitoring: () =>
    isNativeAvailable && nativeModule ? nativeModule.startMonitoring() : mockBridge.startMonitoring(),

  stopMonitoring: () =>
    isNativeAvailable && nativeModule ? nativeModule.stopMonitoring() : mockBridge.stopMonitoring(),

  getCurrentMusicSession: () =>
    isNativeAvailable && nativeModule
      ? nativeModule.getCurrentMusicSession()
      : mockBridge.getCurrentMusicSession(),

  getAudioOutput: () =>
    isNativeAvailable && nativeModule ? nativeModule.getAudioOutput() : mockBridge.getAudioOutput(),

  getStandByDiagnostics: () =>
    isNativeAvailable && nativeModule
      ? nativeModule.getStandByDiagnostics()
      : mockBridge.getStandByDiagnostics(),

  getPendingStandByTrigger: () =>
    isNativeAvailable && nativeModule
      ? nativeModule.getPendingStandByTrigger()
      : mockBridge.getPendingStandByTrigger(),

  dispatchMediaAction: (action: MediaTransportAction, seekPositionMs = 0) =>
    isNativeAvailable && nativeModule
      ? nativeModule.dispatchMediaAction(action, seekPositionMs)
      : mockBridge.dispatchMediaAction(action, seekPositionMs),

  getSystemStatus: (): Promise<NativeSystemStatus> =>
    isNativeAvailable && nativeModule ? nativeModule.getSystemStatus() : mockBridge.getSystemStatus(),

  getPermissionStatus: (): Promise<NativePermissionStatus> =>
    isNativeAvailable && nativeModule
      ? nativeModule.getPermissionStatus()
      : mockBridge.getPermissionStatus(),

  openNotificationListenerSettings: () =>
    isNativeAvailable && nativeModule
      ? nativeModule.openNotificationListenerSettings()
      : mockBridge.openNotificationListenerSettings(),

  openBatteryOptimizationSettings: () =>
    isNativeAvailable && nativeModule
      ? nativeModule.openBatteryOptimizationSettings()
      : mockBridge.openBatteryOptimizationSettings(),

  openOverlaySettings: () =>
    isNativeAvailable && nativeModule
      ? nativeModule.openOverlaySettings()
      : mockBridge.openOverlaySettings(),

  setStandByConfig: (
    enabled: boolean,
    activationMode: string,
    requireLockScreen: boolean,
    stabilityDurationMs: number,
    backgroundMonitoringEnabled: boolean,
    exitOnPickup: boolean,
    reactivationDelayMs: number,
    movementSensitivity: string,
    orientationToleranceDeg: number,
  ) =>
    isNativeAvailable && nativeModule
      ? nativeModule.setStandByConfig(
          enabled,
          activationMode,
          requireLockScreen,
          stabilityDurationMs,
          backgroundMonitoringEnabled,
          exitOnPickup,
          reactivationDelayMs,
          movementSensitivity,
          orientationToleranceDeg,
        )
      : mockBridge.setStandByConfig(),

  setStandByVisible: (visible: boolean) =>
    isNativeAvailable && nativeModule
      ? nativeModule.setStandByVisible(visible)
      : mockBridge.setStandByVisible(),

  markStandByExited: () =>
    isNativeAvailable && nativeModule
      ? nativeModule.markStandByExited()
      : mockBridge.markStandByExited(),

  setForceLandscape: (force: boolean) =>
    isNativeAvailable && nativeModule
      ? nativeModule.setForceLandscape(force)
      : mockBridge.setForceLandscape(),

  setKeepScreenAwake: (keepAwake: boolean) =>
    isNativeAvailable && nativeModule
      ? nativeModule.setKeepScreenAwake(keepAwake)
      : mockBridge.setKeepScreenAwake(),

  setForegroundServiceEnabled: (enabled: boolean) =>
    isNativeAvailable && nativeModule
      ? nativeModule.setForegroundServiceEnabled(enabled)
      : mockBridge.setForegroundServiceEnabled(),

  saveLyricsJson: (category, artist, songTitle, customFilename, jsonContent) =>
    isNativeAvailable && nativeModule
      ? nativeModule.saveLyricsJson(category, artist, songTitle, customFilename, jsonContent)
      : mockBridge.saveLyricsJson(category, artist, songTitle, customFilename, jsonContent),

  checkLyricsFileExists: (category, artist, songTitle, customFilename) =>
    isNativeAvailable && nativeModule
      ? nativeModule.checkLyricsFileExists(category, artist, songTitle, customFilename)
      : mockBridge.checkLyricsFileExists(category, artist, songTitle, customFilename),

  listLocalLyrics: () =>
    isNativeAvailable && nativeModule ? nativeModule.listLocalLyrics() : mockBridge.listLocalLyrics(),

  readLyricsJson: filePath =>
    isNativeAvailable && nativeModule
      ? nativeModule.readLyricsJson(filePath)
      : mockBridge.readLyricsJson(filePath),

  deleteLyricsJson: filePath =>
    isNativeAvailable && nativeModule
      ? nativeModule.deleteLyricsJson(filePath)
      : mockBridge.deleteLyricsJson(filePath),

  renameLyricsJson: (filePath, newFilename) =>
    isNativeAvailable && nativeModule
      ? nativeModule.renameLyricsJson(filePath, newFilename)
      : mockBridge.renameLyricsJson(filePath, newFilename),

  exportLyricsWithSaf: (suggestedFilename, jsonContent) =>
    isNativeAvailable && nativeModule
      ? nativeModule.exportLyricsWithSaf(suggestedFilename, jsonContent)
      : mockBridge.exportLyricsWithSaf(suggestedFilename, jsonContent),

  exportFileWithSaf: (suggestedFilename, content, mimeType) =>
    isNativeAvailable && nativeModule && typeof nativeModule.exportFileWithSaf === 'function'
      ? nativeModule.exportFileWithSaf(suggestedFilename, content, mimeType)
      : isNativeAvailable && nativeModule && mimeType === 'application/json'
      ? nativeModule.exportLyricsWithSaf(suggestedFilename, content)
      : mockBridge.exportFileWithSaf(suggestedFilename, content, mimeType),

  importLyricsWithSaf: () =>
    isNativeAvailable && nativeModule
      ? nativeModule.importLyricsWithSaf()
      : mockBridge.importLyricsWithSaf(),

  pickLocalAudioWithSaf: () =>
    isNativeAvailable && nativeModule
      ? nativeModule.pickLocalAudioWithSaf()
      : mockBridge.pickLocalAudioWithSaf(),

  localAudioControl: (action, value = 0) =>
    isNativeAvailable && nativeModule
      ? nativeModule.localAudioControl(action, value)
      : mockBridge.localAudioControl(action, value),

  getLocalAudioState: () =>
    isNativeAvailable && nativeModule
      ? nativeModule.getLocalAudioState()
      : mockBridge.getLocalAudioState(),

  onMusicSessionChanged(cb) {
    if (emitter) {
      const sub = emitter.addListener('MusicSessionChanged', cb);
      return () => sub.remove();
    }
    return mockBridge.onMusicSessionChanged(cb);
  },

  onChargingStateChanged(cb) {
    if (emitter) {
      const sub = emitter.addListener('ChargingStateChanged', cb);
      return () => sub.remove();
    }
    return mockBridge.onChargingStateChanged(cb);
  },

  onOrientationChanged(cb) {
    if (emitter) {
      const sub = emitter.addListener('OrientationChanged', cb);
      return () => sub.remove();
    }
    return mockBridge.onOrientationChanged(cb);
  },

  onAudioOutputChanged(cb) {
    if (emitter) {
      const sub = emitter.addListener('AudioOutputChanged', cb);
      return () => sub.remove();
    }
    return mockBridge.onAudioOutputChanged(cb);
  },

  onStandByTriggered(cb) {
    if (emitter) {
      const sub = emitter.addListener('StandByTriggered', cb);
      return () => sub.remove();
    }
    return mockBridge.onStandByTriggered(cb);
  },

  onStandBySuspended(cb) {
    if (emitter) {
      const sub = emitter.addListener('StandBySuspended', cb);
      return () => sub.remove();
    }
    return mockBridge.onStandBySuspended(cb);
  },

  onStandByStateChanged(cb) {
    if (emitter) {
      const sub = emitter.addListener('StandByStateChanged', cb);
      return () => sub.remove();
    }
    return mockBridge.onStandByStateChanged(cb);
  },
};
