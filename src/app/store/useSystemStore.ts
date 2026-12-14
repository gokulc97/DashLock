import {
  NativeAudioOutput,
  NativeChargingState,
  NativeOrientationState,
  NativePermissionStatus,
  NativeStandByDiagnostics,
} from '@/native/android/types';
import {create} from 'zustand';

interface SystemStore {
  charging: NativeChargingState;
  orientation: NativeOrientationState;
  audioOutput: NativeAudioOutput;
  diagnostics: NativeStandByDiagnostics | null;
  isWifiConnected: boolean;
  isNetworkConnected: boolean;
  isBackgroundServiceRunning: boolean;
  permissions: NativePermissionStatus;
  setCharging: (c: NativeChargingState) => void;
  setOrientation: (o: NativeOrientationState) => void;
  setAudioOutput: (a: NativeAudioOutput) => void;
  setDiagnostics: (d: NativeStandByDiagnostics) => void;
  setNetwork: (wifi: boolean, connected: boolean, bgRunning?: boolean) => void;
  setPermissions: (p: NativePermissionStatus) => void;
}

export const useSystemStore = create<SystemStore>(set => ({
  charging: {
    isCharging: false,
    batteryLevel: 100,
    chargingType: 'none',
    temperatureCelsius: 28,
    isBatterySaverOn: false,
  },
  orientation: {
    orientation: 'portrait',
    physicalState: 'portrait',
    rotationDegrees: 0,
    isFlat: false,
    isStable: true,
  },
  audioOutput: {
    category: 'phone_speaker',
    deviceName: 'Phone Speaker',
    isExternal: false,
  },
  diagnostics: null,
  isWifiConnected: true,
  isNetworkConnected: true,
  isBackgroundServiceRunning: false,
  permissions: {
    notificationListener: false,
    listenerConnected: false,
    location: false,
    postNotifications: true,
    bluetoothConnect: true,
    batteryOptimizationExempt: false,
    overlayPermission: false,
    fullScreenIntent: true,
  },
  setCharging: charging => set({charging}),
  setOrientation: orientation => set({orientation}),
  setAudioOutput: audioOutput => set({audioOutput}),
  setDiagnostics: diagnostics => set({diagnostics}),
  setNetwork: (isWifiConnected, isNetworkConnected, bgRunning) =>
    set(s => ({
      isWifiConnected,
      isNetworkConnected,
      isBackgroundServiceRunning: bgRunning ?? s.isBackgroundServiceRunning,
    })),
  setPermissions: permissions => set({permissions}),
}));
