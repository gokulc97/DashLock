import {NativeEventEmitter, NativeModules, Platform} from 'react-native';
import {MockDashLockNativeBridge} from './mockNativeBridge';
import {
  DashLockNativeInterface,
  MediaTransportAction,
  NativeChargingState,
  NativeMusicSession,
  NativeOrientationState,
  NativePermissionStatus,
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
  onStandByTriggered(cb: (payload: {reason: string}) => void): () => void;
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

  setStandByConfig: (enabled: boolean, activationMode: string) =>
    isNativeAvailable && nativeModule
      ? nativeModule.setStandByConfig(enabled, activationMode)
      : mockBridge.setStandByConfig(enabled, activationMode),

  setKeepScreenAwake: (keepAwake: boolean) =>
    isNativeAvailable && nativeModule
      ? nativeModule.setKeepScreenAwake(keepAwake)
      : mockBridge.setKeepScreenAwake(keepAwake),

  setForegroundServiceEnabled: (enabled: boolean) =>
    isNativeAvailable && nativeModule
      ? nativeModule.setForegroundServiceEnabled(enabled)
      : mockBridge.setForegroundServiceEnabled(enabled),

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

  onStandByTriggered(cb) {
    if (emitter) {
      const sub = emitter.addListener('StandByTriggered', cb);
      return () => sub.remove();
    }
    return mockBridge.onStandByTriggered(cb);
  },
};
