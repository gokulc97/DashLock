import {useEffect} from 'react';
import {useLyricsStore} from '@/app/store/useLyricsStore';
import {useMusicStore} from '@/app/store/useMusicStore';
import {useSettingsStore} from '@/app/store/useSettingsStore';
import {useStandByStore} from '@/app/store/useStandByStore';
import {useSystemStore} from '@/app/store/useSystemStore';
import {useWeatherStore} from '@/app/store/useWeatherStore';
import {initializeMusicSessionBridge} from '@/features/music/services/musicSessionService';
import {DashLockNative} from '@/native/android/DashLockNative';
import {shouldTriggerStandBy} from '../services/standByActivationService';

export function useStandByLifecycle(): void {
  const standByEnabled = useSettingsStore(s => s.standByEnabled);
  const activationMode = useSettingsStore(s => s.activationMode);
  const weatherCity = useSettingsStore(s => s.weatherCity);

  useEffect(() => {
    let mounted = true;
    let unsubMusic: (() => void) | undefined;

    DashLockNative.startMonitoring().catch(() => {});
    DashLockNative.setStandByConfig(standByEnabled, activationMode).catch(() => {});

    DashLockNative.getSystemStatus()
      .then(status => {
        if (!mounted) return;
        useSystemStore.getState().setCharging(status.charging);
        if (status.orientation) {
          useSystemStore.getState().setOrientation(status.orientation);
        }
        useSystemStore.getState().setNetwork(status.isWifiConnected, status.isNetworkConnected);
      })
      .catch(() => {});

    DashLockNative.getPermissionStatus()
      .then(perms => {
        if (mounted) useSystemStore.getState().setPermissions(perms);
      })
      .catch(() => {});

    initializeMusicSessionBridge().then(unsub => {
      if (mounted) unsubMusic = unsub;
      else unsub();
    });

    const unsubCharging = DashLockNative.onChargingStateChanged(c => {
      useSystemStore.getState().setCharging(c);
      const {orientation} = useSystemStore.getState();
      const s = useSettingsStore.getState();
      if (
        shouldTriggerStandBy({
          enabled: s.standByEnabled,
          mode: s.activationMode,
          charging: c,
          orientation,
        })
      ) {
        useStandByStore.getState().activate('charging_changed');
      }
    });

    const unsubOrientation = DashLockNative.onOrientationChanged(o => {
      useSystemStore.getState().setOrientation(o);
      const {charging} = useSystemStore.getState();
      const s = useSettingsStore.getState();
      if (
        shouldTriggerStandBy({
          enabled: s.standByEnabled,
          mode: s.activationMode,
          charging,
          orientation: o,
        })
      ) {
        useStandByStore.getState().activate('orientation_changed');
      }
    });

    const unsubTrigger = DashLockNative.onStandByTriggered(({reason}) => {
      useStandByStore.getState().activate(reason);
    });

    useWeatherStore.getState().fetchWeatherByCity(weatherCity).catch(() => {});

    // Efficient 120ms UI sync tick ONLY while music is actively playing
    const syncTimer = setInterval(() => {
      const music = useMusicStore.getState();
      if (music.session?.isPlaying) {
        music.tickPosition();
        useLyricsStore.getState().updatePosition(useMusicStore.getState().interpolatedPositionMs);
      }
    }, 120);

    return () => {
      mounted = false;
      clearInterval(syncTimer);
      unsubMusic?.();
      unsubCharging();
      unsubOrientation();
      unsubTrigger();
      DashLockNative.stopMonitoring().catch(() => {});
    };
  }, [standByEnabled, activationMode, weatherCity]);
}
