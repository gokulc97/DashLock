import {useEffect} from 'react';
import {useLyricsStore} from '@/app/store/useLyricsStore';
import {useMusicStore} from '@/app/store/useMusicStore';
import {useSettingsStore} from '@/app/store/useSettingsStore';
import {useStandByStore} from '@/app/store/useStandByStore';
import {useSystemStore} from '@/app/store/useSystemStore';
import {useWeatherStore} from '@/app/store/useWeatherStore';
import {lyricsPlaybackSynchronizer} from '@/features/lyrics/synchronization/lyricsPlaybackSynchronizer';
import {initializeMusicSessionBridge} from '@/features/music/services/musicSessionService';
import {DashLockNative} from '@/native/android/DashLockNative';

export function useStandByLifecycle(): void {
  const standByEnabled = useSettingsStore(s => s.standByEnabled);
  const activationMode = useSettingsStore(s => s.activationMode);
  const requireLockScreen = useSettingsStore(s => s.requireLockScreen);
  const stabilityDurationMs = useSettingsStore(s => s.stabilityDurationMs);
  const foregroundServiceEnabled = useSettingsStore(s => s.foregroundServiceEnabled);
  const exitOnPickup = useSettingsStore(s => s.exitOnPickup);
  const reactivationDelayMs = useSettingsStore(s => s.reactivationDelayMs);
  const movementSensitivity = useSettingsStore(s => s.movementSensitivity);
  const orientationToleranceDeg = useSettingsStore(s => s.orientationToleranceDeg);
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
      exitOnPickup,
      reactivationDelayMs,
      movementSensitivity,
      orientationToleranceDeg,
    ).catch(() => {});

    DashLockNative.getPendingStandByTrigger()
      .then(trigger => {
        if (mounted && trigger) {
          useStandByStore.getState().activate(trigger.reason, trigger.source);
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

    DashLockNative.getStandByDiagnostics()
      .then(diag => {
        if (mounted) useSystemStore.getState().setDiagnostics(diag);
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
    });

    const unsubOrientation = DashLockNative.onOrientationChanged(o => {
      useSystemStore.getState().setOrientation(o);
    });

    const unsubAudio = DashLockNative.onAudioOutputChanged(output => {
      useSystemStore.getState().setAudioOutput(output);
    });

    const unsubTrigger = DashLockNative.onStandByTriggered(({reason, source}) => {
      useStandByStore.getState().activate(reason, source);
    });

    const unsubSuspended = DashLockNative.onStandBySuspended(() => {
      useStandByStore.getState().deactivate();
    });

    const unsubState = DashLockNative.onStandByStateChanged(diag => {
      useSystemStore.getState().setDiagnostics(diag);
      useSystemStore.getState().setOrientation({
        orientation: diag.placement.orientation,
        physicalState: diag.placement.classification,
        rotationDegrees: diag.placement.rotationDegrees,
        isFlat: diag.placement.classification === 'FACE_UP' || diag.placement.classification === 'FACE_DOWN',
        isStable: diag.placement.isStablePlaced,
      });
    });

    useWeatherStore.getState().fetchWeatherByCity(weatherCity).catch(() => {});

    const syncTimer = setInterval(() => {
      const music = useMusicStore.getState();
      if (music.session?.isPlaying) {
        music.tickPosition();
        const {lyricsSyncOffsetMs, lyricsDisplayMode} = useSettingsStore.getState();
        const lyricsState = useLyricsStore.getState();
        const evalRes = lyricsPlaybackSynchronizer.evaluateForMode(
          lyricsState.document,
          lyricsDisplayMode,
          {
            positionMs: music.session.positionMs,
            isPlaying: music.session.isPlaying,
            playbackSpeed: music.session.playbackSpeed,
            updatedAt: music.session.updatedAt,
            syncOffsetMs: lyricsSyncOffsetMs,
          },
        );
        if (evalRes.changed) {
          lyricsState.updatePosition(evalRes.positionMs, lyricsDisplayMode);
        }
      }
    }, 100);

    return () => {
      mounted = false;
      clearInterval(syncTimer);
      unsubMusic?.();
      unsubCharging();
      unsubOrientation();
      unsubAudio();
      unsubTrigger();
      unsubSuspended();
      unsubState();
      DashLockNative.stopMonitoring().catch(() => {});
    };
  }, [
    standByEnabled,
    activationMode,
    requireLockScreen,
    stabilityDurationMs,
    foregroundServiceEnabled,
    exitOnPickup,
    reactivationDelayMs,
    movementSensitivity,
    orientationToleranceDeg,
    weatherCity,
  ]);
}
