import React, {useEffect, useMemo} from 'react';
import {StyleSheet, View} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import {useMusicStore} from '@/app/store/useMusicStore';
import {useSettingsStore} from '@/app/store/useSettingsStore';
import {useSystemStore} from '@/app/store/useSystemStore';
import {useTheme} from '@/core/theme/ThemeContext';

/**
 * Ambient Music Visual Effects & Album Artwork Glow Engine.
 * Uses playback state, album artwork colors extracted natively, and smooth
 * Reanimated time-based animations (never touches protected audio streams).
 */
export const MusicVisualEffectsLayer: React.FC = () => {
  const theme = useTheme();
  const session = useMusicStore(s => s.session);
  const effects = useSettingsStore(s => s.visualEffects);
  const lowPowerMode = useSettingsStore(s => s.lowPowerMode);
  const disableOnBatterySaver = useSettingsStore(s => s.disableEffectsOnBatterySaver);
  const batterySaverOn = useSystemStore(s => s.charging.isBatterySaverOn);

  const pulse = useSharedValue(0);
  const drift = useSharedValue(0);

  const shouldRender =
    effects.enabled &&
    effects.effectType !== 'none' &&
    !lowPowerMode &&
    !(disableOnBatterySaver && batterySaverOn);

  const isPlaying = Boolean(session?.isPlaying);
  const durationMs = Math.max(1800, Math.round(5200 / Math.max(0.4, effects.animationSpeed)));

  useEffect(() => {
    if (!shouldRender) return;

    pulse.value = withRepeat(
      withTiming(1, {
        duration: isPlaying ? durationMs : durationMs * 1.8,
        easing: Easing.inOut(Easing.sin),
      }),
      -1,
      true,
    );

    drift.value = withRepeat(
      withTiming(1, {
        duration: Math.round(durationMs * 2.2),
        easing: Easing.inOut(Easing.quad),
      }),
      -1,
      true,
    );
  }, [shouldRender, isPlaying, durationMs, pulse, drift]);

  const colors = useMemo(() => {
    const useArt = effects.useArtworkColors && session?.artworkPrimaryColor;
    return {
      primary: (useArt ? session?.artworkPrimaryColor : null) || theme.accent,
      secondary: (useArt ? session?.artworkSecondaryColor : null) || theme.surfaceElevated,
      accent: (useArt ? session?.artworkAccentColor : null) || theme.accent,
    };
  }, [effects.useArtworkColors, session, theme]);

  const blobOneStyle = useAnimatedStyle(() => {
    const scale = 1 + pulse.value * (isPlaying ? 0.16 : 0.05) * effects.glowIntensity;
    const translateX = (drift.value - 0.5) * 44;
    const translateY = (pulse.value - 0.5) * 26;
    return {
      transform: [{translateX}, {translateY}, {scale}],
      opacity:
        (0.14 + pulse.value * 0.18) *
        effects.colorIntensity *
        effects.backgroundOpacity *
        (effects.amoledOptimized ? 0.8 : 1),
    };
  });

  const blobTwoStyle = useAnimatedStyle(() => {
    const scale = 1.05 + (1 - pulse.value) * (isPlaying ? 0.14 : 0.04) * effects.glowIntensity;
    const translateX = (0.5 - drift.value) * 38;
    const translateY = (0.5 - pulse.value) * 30;
    return {
      transform: [{translateX}, {translateY}, {scale}],
      opacity:
        (0.12 + (1 - pulse.value) * 0.16) *
        effects.colorIntensity *
        effects.backgroundOpacity *
        (effects.amoledOptimized ? 0.78 : 1),
    };
  });

  const particleCount = effects.performanceMode
    ? 4
    : Math.max(3, Math.round(effects.particleDensity * 10));

  const particles = useMemo(
    () =>
      Array.from({length: particleCount}, (_, i) => ({
        id: i,
        leftPct: `${8 + ((i * 19) % 84)}%` as const,
        topPct: `${12 + ((i * 23) % 74)}%` as const,
        size: 4 + (i % 3) * 3,
      })),
    [particleCount],
  );

  const particleStyle = useAnimatedStyle(() => ({
    opacity: (0.2 + pulse.value * 0.35) * effects.colorIntensity,
    transform: [{translateY: (drift.value - 0.5) * -18}],
  }));

  if (!shouldRender) return null;

  const showParticles =
    effects.effectType === 'floating_particles' ||
    effects.effectType === 'dust_particles' ||
    effects.effectType === 'aurora';

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View
        style={[
          styles.orbPrimary,
          {backgroundColor: colors.primary},
          blobOneStyle,
        ]}
      />
      <Animated.View
        style={[
          styles.orbSecondary,
          {backgroundColor: colors.accent},
          blobTwoStyle,
        ]}
      />
      {showParticles &&
        particles.map(p => (
          <Animated.View
            key={p.id}
            style={[
              styles.particle,
              {
                left: p.leftPct,
                top: p.topPct,
                width: p.size,
                height: p.size,
                borderRadius: p.size / 2,
                backgroundColor: p.id % 2 === 0 ? colors.accent : colors.primary,
              },
              particleStyle,
            ]}
          />
        ))}
    </View>
  );
};

const styles = StyleSheet.create({
  orbPrimary: {
    position: 'absolute',
    width: 340,
    height: 340,
    borderRadius: 170,
    top: -90,
    left: -70,
  },
  orbSecondary: {
    position: 'absolute',
    width: 300,
    height: 300,
    borderRadius: 150,
    bottom: -90,
    right: -60,
  },
  particle: {
    position: 'absolute',
  },
});
