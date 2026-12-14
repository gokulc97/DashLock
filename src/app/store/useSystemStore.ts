import {NativeChargingState, NativeOrientationState, NativePermissionStatus} from '@/native/android/types';
import {create} from 'zustand';

interface SystemStore {
  charging: NativeChargingState;
  orientation: NativeOrientationState;
  isWifiConnected: boolean;
  isNetworkConnected: boolean;
  permissions: NativePermissionStatus;
  setCharging: (c: NativeChargingState) => void;
  setOrientation: (o: NativeOrientationState) => void;
  setNetwork: (wifi: boolean, connected: boolean) => void;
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
    rotationDegrees: 0,
    isFlat: false,
  },
  isWifiConnected: true,
  isNetworkConnected: true,
  permissions: {
    notificationListener: false,
    listenerConnected: false,
    location: false,
    postNotifications: true,
    batteryOptimizationExempt: false,
    overlayPermission: false,
  },
  setCharging: charging => set({charging}),
  setOrientation: orientation => set({orientation}),
  setNetwork: (isWifiConnected, isNetworkConnected) => set({isWifiConnected, isNetworkConnected}),
  setPermissions: permissions => set({permissions}),
}));
