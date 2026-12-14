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
  const requireLockScreen = useSettingsStore(s => s.requireLockScreen);
  const stabilityDurationMs = useSettingsStore(s => s.stabilityDurationMs);
  const foregroundServiceEnabled = useSettingsStore(s => s.foregroundServiceEnabled);
  const weatherCity = useSettingsStore(s => s.weatherCity);

  useEffect(() => {
    let mounted = true;
    let unsubMusic: (() => void) | undefined;

    DashLockNative.startMonitoring().catch(() => {});
    DashLockNative.setStandByConfig(
      standByEnabled,
      activationMode,
      requireLockScreen,
      stabilityDurationMs,
      foregroundServiceEnabled,
    ).catch(() => {});

    DashLockNative.getPendingStandByTrigger()
      .then(reason => {
        if (mounted && reason) {
          useStandByStore.getState().activate(reason);
        }
      })
      .catch(() => {});

    DashLockNative.getSystemStatus()
      .then(status => {
        if (!mounted) return;
        useSystemStore.getState().setCharging(status.charging);
        if (status.orientation) {
          useSystemStore.getState().setOrientation(status.orientation);
        }
        if (status.audioOutput) {
          useSystemStore.getState().setAudioOutput(status.audioOutput);
        }
        useSystemStore
          .getState()
          .setNetwork(
            status.isWifiConnected,
            status.isNetworkConnected,
            status.isBackgroundServiceRunning,
          );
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

    const unsubAudio = DashLockNative.onAudioOutputChanged(output => {
      useSystemStore.getState().setAudioOutput(output);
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
        const offset = useSettingsStore.getState().lyricsSyncOffsetMs;
        useLyricsStore
          .getState()
          .updatePosition(useMusicStore.getState().interpolatedPositionMs + offset);
      }
    }, 120);

    return () => {
      mounted = false;
      clearInterval(syncTimer);
      unsubMusic?.();
      unsubCharging();
      unsubOrientation();
      unsubAudio();
      unsubTrigger();
      DashLockNative.stopMonitoring().catch(() => {});
    };
  }, [
    standByEnabled,
    activationMode,
    requireLockScreen,
    stabilityDurationMs,
    foregroundServiceEnabled,
    weatherCity,
  ]);
}
