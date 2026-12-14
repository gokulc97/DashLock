import {PermissionsAndroid, Platform} from 'react-native';
import {DashLockNative} from '@/native/android/DashLockNative';
import {NativePermissionStatus} from '@/native/android/types';

export const permissionService = {
  async getStatus(): Promise<NativePermissionStatus> {
    return DashLockNative.getPermissionStatus();
  },

  async requestLocationPermission(): Promise<boolean> {
    if (Platform.OS !== 'android') return true;
    const perm = PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION;
    if (!perm) return false;
    const result = await PermissionsAndroid.request(
      perm,
      {
        title: 'Weather Location Access',
        message: 'DashLock uses approximate location only when Weather is set to Automatic.',
        buttonPositive: 'Allow',
        buttonNegative: 'Use Manual City',
      },
    );
    return result === PermissionsAndroid.RESULTS.GRANTED;
  },

  async requestPostNotificationsPermission(): Promise<boolean> {
    if (Platform.OS !== 'android' || Platform.Version < 33) return true;
    const perm = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;
    if (!perm) return false;
    const result = await PermissionsAndroid.request(
      perm,
      {
        title: 'StandBy Notification',
        message: 'Allows DashLock to show a quick-launch notification when charging horizontally.',
        buttonPositive: 'Allow',
        buttonNegative: 'Not Now',
      },
    );
    return result === PermissionsAndroid.RESULTS.GRANTED;
  },

  openNotificationListenerSettings(): Promise<boolean> {
    return DashLockNative.openNotificationListenerSettings();
  },

  openBatteryOptimizationSettings(): Promise<boolean> {
    return DashLockNative.openBatteryOptimizationSettings();
  },

  openOverlaySettings(): Promise<boolean> {
    return DashLockNative.openOverlaySettings();
  },
};
