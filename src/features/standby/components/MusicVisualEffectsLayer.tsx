import React, {useEffect, useId, useMemo, useState} from 'react';
import {LayoutChangeEvent, StyleSheet, View} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Polygon,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import {useLyricsStore} from '@/app/store/useLyricsStore';
import {useMusicStore} from '@/app/store/useMusicStore';
import {useSettingsStore} from '@/app/store/useSettingsStore';
import {useSystemStore} from '@/app/store/useSystemStore';
import {useTheme} from '@/core/theme/ThemeContext';
import {VisualEffectType} from '@/core/types';
import {
  computeLyricsCadence,
  hexWithBudgetAlpha,
  normalizeVisualEffectType,
} from '../utils/lyricsEnergy';

export type VisualEffectsVariant = 'fullscreen' | 'card' | 'ambient';

interface MusicVisualEffectsLayerProps {
  variant?: VisualEffectsVariant;
  previewEffectType?: VisualEffectType;
  forceEnable?: boolean;
}

const DEFAULT_WIDTH = 420;
const DEFAULT_HEIGHT = 280;

/**
 * Cadence-Reactive Music Visual Effects Layer (Strict 70% Black / 30% Color balance).
 * Supports distinct non-overlapping visual compositions across Full Lyrics and Dashboard Lyrics Card:
 * - fluid_flow: smooth curved Bezier gradient ribbons
 * - moving_grid: scrolling orthographic grid lines accelerating with fast lyric cadence
 * - solid_prism: solid matte color geometric facets & rails on 70% black
 * - chromatic_horizon: bottom/edge horizon light sweep
 * - neon_scanlines: word-beat spectrum bars & central pulse ring
 * - vector_lattice: rotating isometric geometric lattice
 * - none: disabled
 */
export const MusicVisualEffectsLayer: React.FC<MusicVisualEffectsLayerProps> = ({
  variant = 'fullscreen',
  previewEffectType,
  forceEnable = false,
}) => {
  const uid = useId().replace(/[^a-zA-Z0-9_]/g, '_');
  const theme = useTheme();
  const session = useMusicStore(s => s.session);
  const lyricsDoc = useLyricsStore(s => s.document);
  const syncState = useLyricsStore(s => s.syncState);
  const effects = useSettingsStore(s => s.visualEffects);
  const lowPowerMode = useSettingsStore(s => s.lowPowerMode);
  const disableOnBatterySaver = useSettingsStore(s => s.disableEffectsOnBatterySaver);
  const batterySaverOn = useSystemStore(s => s.charging.isBatterySaverOn);

  const [size, setSize] = useState({width: DEFAULT_WIDTH, height: DEFAULT_HEIGHT});

  const effectType = normalizeVisualEffectType(previewEffectType ?? effects.effectType);
  const shouldRender =
    (forceEnable || effects.enabled) &&
    effectType !== 'none' &&
    (forceEnable || (variant === 'card' ? effects.showOnLyricsCard !== false : true)) &&
    (forceEnable || !lowPowerMode) &&
    (forceEnable || !(disableOnBatterySaver && batterySaverOn));

  const isPlaying = Boolean(session?.isPlaying);
  const cadence = useMemo(
    () =>
      effects.reactToLyricsSpeed === false
        ? {speedEnergy: isPlaying ? 0.35 : 0.12, wordBeatKey: 'static', isFastPassage: false}
        : computeLyricsCadence(
            lyricsDoc,
            syncState,
            isPlaying || forceEnable,
            session?.playbackSpeed ?? 1,
          ),
    [
      effects.reactToLyricsSpeed,
      lyricsDoc,
      syncState,
      isPlaying,
      forceEnable,
      session?.playbackSpeed,
    ],
  );

  // Fast lyrics shorten cycle period and boost reactive beat surge
  const speedMultiplier = Math.max(
    0.45,
    effects.animationSpeed * (0.75 + cadence.speedEnergy * 1.45),
  );
  const cycleMs = Math.max(1200, Math.round(4200 / speedMultiplier));
  const fastCycleMs = Math.max(850, Math.round(cycleMs * 0.62));

  const drift = useSharedValue(0);
  const pulse = useSharedValue(0);
  const beatSurge = useSharedValue(0);

  useEffect(() => {
    if (!shouldRender) return;

    drift.value = withRepeat(
      withTiming(1, {
        duration: cycleMs,
        easing: Easing.inOut(Easing.sin),
      }),
      -1,
      true,
    );

    pulse.value = withRepeat(
      withTiming(1, {
        duration: fastCycleMs,
        easing: Easing.inOut(Easing.quad),
      }),
      -1,
      true,
    );
  }, [shouldRender, cycleMs, fastCycleMs, drift, pulse]);

  // Trigger a crisp scale/brightness kick when fast words advance
  useEffect(() => {
    if (!shouldRender || cadence.wordBeatKey === 'paused' || cadence.wordBeatKey === 'static') {
      beatSurge.value = withTiming(0, {duration: 240, easing: Easing.inOut(Easing.quad)});
      return;
    }
    const peak = cadence.isFastPassage ? 1.0 : 0.55;
    beatSurge.value = peak;
    beatSurge.value = withTiming(0, {
      duration: cadence.isFastPassage ? 220 : 380,
      easing: Easing.inOut(Easing.quad),
    });
  }, [shouldRender, cadence.wordBeatKey, cadence.isFastPassage, beatSurge]);

  const colors = useMemo(() => {
    const useArt = effects.useArtworkColors && session?.artworkPrimaryColor;
    const primary = (useArt ? session?.artworkPrimaryColor : null) || theme.accent || '#FF5E7E';
    const secondary = (useArt ? session?.artworkSecondaryColor : null) || '#38BDF8';
    const accent = (useArt ? session?.artworkAccentColor : null) || '#A78BFA';
    return {primary, secondary, accent};
  }, [effects.useArtworkColors, session, theme.accent]);

  // Strict 70% black + 30% color intensity budget
  const colorBudget =
    Math.min(1, Math.max(0.25, effects.colorIntensity)) *
    Math.min(1, Math.max(0.35, effects.backgroundOpacity)) *
    (variant === 'ambient' ? 0.55 : variant === 'card' ? 0.88 : 1.0);

  const layerDriftStyle = useAnimatedStyle(() => {
    const travel = variant === 'card' ? 18 : 34;
    const speedLift = 1 + beatSurge.value * (cadence.isFastPassage ? 0.08 : 0.03);
    return {
      transform: [
        {translateX: (drift.value - 0.5) * travel},
        {translateY: (pulse.value - 0.5) * (travel * 0.55)},
        {scale: speedLift},
      ],
      opacity: 0.72 + (0.18 + beatSurge.value * 0.1) * colorBudget,
    };
  });

  const counterDriftStyle = useAnimatedStyle(() => {
    const travel = variant === 'card' ? 14 : 26;
    return {
      transform: [
        {translateX: (0.5 - drift.value) * travel},
        {translateY: (0.5 - pulse.value) * (travel * 0.65)},
      ],
      opacity: 0.65 + (0.2 + beatSurge.value * 0.15) * colorBudget,
    };
  });

  const gridScrollStyle = useAnimatedStyle(() => {
    const step = variant === 'card' ? 28 : 42;
    return {
      transform: [
        {translateX: -drift.value * step},
        {translateY: (pulse.value - 0.5) * (step * 0.65)},
      ],
      opacity: 0.62 + (0.25 + beatSurge.value * 0.13) * colorBudget,
    };
  });

  const latticeSpinStyle = useAnimatedStyle(() => {
    const deg = (drift.value - 0.5) * (cadence.isFastPassage ? 34 : 18);
    const sc = 0.94 + pulse.value * 0.08 + beatSurge.value * 0.06;
    return {
      transform: [{rotate: `${deg}deg`}, {scale: sc}],
      opacity: 0.68 + (0.22 + beatSurge.value * 0.1) * colorBudget,
    };
  });

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    const h = Math.round(e.nativeEvent.layout.height);
    if (w > 20 && h > 20 && (Math.abs(w - size.width) > 4 || Math.abs(h - size.height) > 4)) {
      setSize({width: w, height: h});
    }
  };

  if (!shouldRender) return null;

  const w = size.width;
  const h = size.height;

  // 70% black floor
  return (
    <View
      testID={`music-effects-${variant}-${effectType}`}
      pointerEvents="none"
      onLayout={handleLayout}
      style={[StyleSheet.absoluteFill, styles.blackCanvas]}>
      {effectType === 'fluid_flow' && (
        <>
          <Animated.View style={[styles.overscanLayer, layerDriftStyle]}>
            <Svg width={w + 80} height={h + 60} viewBox={`0 0 ${w + 80} ${h + 60}`}>
              <Defs>
                <LinearGradient id={`${uid}_flow1`} x1="0%" y1="0%" x2="100%" y2="60%">
                  <Stop offset="0%" stopColor={colors.primary} stopOpacity={0.38 * colorBudget} />
                  <Stop offset="45%" stopColor={colors.secondary} stopOpacity={0.22 * colorBudget} />
                  <Stop offset="100%" stopColor="#000000" stopOpacity={0} />
                </LinearGradient>
              </Defs>
              {/* Top wave capped to ~30% band leaving core 70% black */}
              <Path
                d={`M 0 0 L ${w + 80} 0 L ${w + 80} ${Math.round(h * 0.28)} C ${Math.round(w * 0.72)} ${Math.round(h * 0.42)}, ${Math.round(w * 0.34)} ${Math.round(h * 0.14)}, 0 ${Math.round(h * 0.34)} Z`}
                fill={`url(#${uid}_flow1)`}
              />
            </Svg>
          </Animated.View>
          <Animated.View style={[styles.overscanLayer, counterDriftStyle]}>
            <Svg width={w + 80} height={h + 60} viewBox={`0 0 ${w + 80} ${h + 60}`}>
              <Defs>
                <LinearGradient id={`${uid}_flow2`} x1="100%" y1="100%" x2="0%" y2="40%">
                  <Stop offset="0%" stopColor={colors.accent} stopOpacity={0.40 * colorBudget} />
                  <Stop offset="50%" stopColor={colors.primary} stopOpacity={0.20 * colorBudget} />
                  <Stop offset="100%" stopColor="#000000" stopOpacity={0} />
                </LinearGradient>
              </Defs>
              <Path
                d={`M 0 ${h + 60} L ${w + 80} ${h + 60} L ${w + 80} ${Math.round(h * 0.74)} C ${Math.round(w * 0.68)} ${Math.round(h * 0.62)}, ${Math.round(w * 0.30)} ${Math.round(h * 0.88)}, 0 ${Math.round(h * 0.70)} Z`}
                fill={`url(#${uid}_flow2)`}
              />
            </Svg>
          </Animated.View>
        </>
      )}

      {effectType === 'moving_grid' && (
        <>
          <Animated.View style={[styles.overscanLayer, gridScrollStyle]}>
            <GridMeshSvg
              width={w}
              height={h}
              cellSize={variant === 'card' ? 28 : 42}
              lineColor={hexWithBudgetAlpha(colors.primary, 0.32 * colorBudget)}
              accentColor={hexWithBudgetAlpha(colors.secondary, 0.22 * colorBudget)}
            />
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, counterDriftStyle]}>
            <Svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
              <Defs>
                <RadialGradient id={`${uid}_gridglow`} cx="50%" cy="88%" rx="65%" ry="34%">
                  <Stop offset="0%" stopColor={colors.primary} stopOpacity={0.34 * colorBudget} />
                  <Stop offset="55%" stopColor={colors.secondary} stopOpacity={0.14 * colorBudget} />
                  <Stop offset="100%" stopColor="#000000" stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Rect x={0} y={0} width={w} height={h} fill={`url(#${uid}_gridglow)`} />
              <Line
                x1={0}
                y1={Math.round(h * 0.82)}
                x2={w}
                y2={Math.round(h * 0.82)}
                stroke={hexWithBudgetAlpha(colors.primary, (cadence.isFastPassage ? 0.55 : 0.34) * colorBudget)}
                strokeWidth={cadence.isFastPassage ? 2 : 1.2}
              />
            </Svg>
          </Animated.View>
        </>
      )}

      {effectType === 'solid_prism' && (
        <>
          {/* Solid color geometric edge facets covering ~30% while core 70% stays pure black */}
          <Animated.View style={[StyleSheet.absoluteFill, layerDriftStyle]}>
            <Svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
              <Polygon
                points={`${Math.round(w * 0.68)},0 ${w},0 ${w},${Math.round(h * 0.38)}`}
                fill={hexWithBudgetAlpha(colors.primary, 0.36 * colorBudget)}
              />
              <Polygon
                points={`0,${Math.round(h * 0.66)} 0,${h} ${Math.round(w * 0.34)},${h}`}
                fill={hexWithBudgetAlpha(colors.secondary, 0.32 * colorBudget)}
              />
              <Rect
                x={0}
                y={0}
                width={variant === 'card' ? 4 : 6}
                height={Math.round(h * 0.30)}
                fill={colors.primary}
              />
              <Rect
                x={w - (variant === 'card' ? 4 : 6)}
                y={Math.round(h * 0.70)}
                width={variant === 'card' ? 4 : 6}
                height={Math.round(h * 0.30)}
                fill={colors.accent}
              />
            </Svg>
          </Animated.View>
        </>
      )}

      {effectType === 'chromatic_horizon' && (
        <Animated.View style={[StyleSheet.absoluteFill, layerDriftStyle]}>
          <Svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
            <Defs>
              <LinearGradient id={`${uid}_horz`} x1="0%" y1="100%" x2="100%" y2="0%">
                <Stop offset="0%" stopColor={colors.primary} stopOpacity={0.44 * colorBudget} />
                <Stop offset="32%" stopColor={colors.secondary} stopOpacity={0.22 * colorBudget} />
                <Stop offset="55%" stopColor="#000000" stopOpacity={0} />
              </LinearGradient>
            </Defs>
            {/* Bottom 30% horizon sweep, upper 70% pure black */}
            <Rect x={0} y={Math.round(h * 0.66)} width={w} height={Math.round(h * 0.34)} fill={`url(#${uid}_horz)`} />
            <Line
              x1={Math.round(w * 0.08)}
              y1={Math.round(h * 0.92)}
              x2={Math.round(w * 0.92)}
              y2={Math.round(h * 0.92)}
              stroke={hexWithBudgetAlpha(colors.primary, 0.5 * colorBudget)}
              strokeWidth={1.5}
            />
          </Svg>
        </Animated.View>
      )}

      {effectType === 'neon_scanlines' && (
        <Animated.View style={[StyleSheet.absoluteFill, counterDriftStyle]}>
          <Svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
            {Array.from({length: effects.performanceMode ? 6 : 10}, (_, i) => {
              const barCount = effects.performanceMode ? 6 : 10;
              const spacingX = w / (barCount + 1);
              const x = Math.round(spacingX * (i + 1));
              const phase = ((i * 37) % 100) / 100;
              const amp = 0.10 + 0.16 * Math.abs(Math.sin((phase + cadence.speedEnergy) * Math.PI));
              const barH = Math.round(h * amp);
              const barColor = i % 2 === 0 ? colors.primary : colors.secondary;
              return (
                <React.Fragment key={i}>
                  <Rect
                    x={x - 2}
                    y={0}
                    width={4}
                    height={Math.round(barH * 0.45)}
                    rx={2}
                    fill={hexWithBudgetAlpha(barColor, 0.55 * colorBudget)}
                  />
                  <Rect
                    x={x - 2}
                    y={h - barH}
                    width={4}
                    height={barH}
                    rx={2}
                    fill={hexWithBudgetAlpha(barColor, 0.65 * colorBudget)}
                  />
                </React.Fragment>
              );
            })}
            <Circle
              cx={Math.round(w / 2)}
              cy={Math.round(h / 2)}
              r={Math.round(Math.min(w, h) * (0.28 + cadence.speedEnergy * 0.08))}
              stroke={hexWithBudgetAlpha(colors.accent, 0.22 * colorBudget)}
              strokeWidth={1.25}
              fill="none"
            />
          </Svg>
        </Animated.View>
      )}

      {effectType === 'vector_lattice' && (
        <Animated.View style={[StyleSheet.absoluteFill, latticeSpinStyle]}>
          <Svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
            {[0.24, 0.34].map((scaleFrac, idx) => {
              const rx = Math.round((Math.min(w, h) * scaleFrac) / 1);
              const cx = Math.round(w / 2);
              const cy = Math.round(h / 2);
              const strokeCol =
                idx === 0
                  ? hexWithBudgetAlpha(colors.primary, 0.34 * colorBudget)
                  : hexWithBudgetAlpha(colors.secondary, 0.24 * colorBudget);
              return (
                <Polygon
                  key={idx}
                  points={`${cx},${cy - rx} ${cx + rx},${cy} ${cx},${cy + rx} ${cx - rx},${cy}`}
                  stroke={strokeCol}
                  strokeWidth={idx === 0 ? 1.5 : 1}
                  fill="none"
                />
              );
            })}
            <Circle
              cx={Math.round(w / 2)}
              cy={Math.round(h / 2)}
              r={Math.round(Math.min(w, h) * 0.38)}
              stroke={hexWithBudgetAlpha(colors.accent, 0.18 * colorBudget)}
              strokeWidth={1}
              strokeDasharray="6 8"
              fill="none"
            />
          </Svg>
        </Animated.View>
      )}
    </View>
  );
};

interface GridMeshSvgProps {
  width: number;
  height: number;
  cellSize: number;
  lineColor: string;
  accentColor: string;
}

const GridMeshSvg: React.FC<GridMeshSvgProps> = React.memo(
  ({width, height, cellSize, lineColor, accentColor}) => {
    const extW = width + cellSize * 2;
    const extH = height + cellSize * 2;
    const verticalLines: string[] = [];
    for (let x = 0; x <= extW; x += cellSize) {
      verticalLines.push(`M ${x} 0 L ${x} ${extH}`);
    }
    const horizontalLines: string[] = [];
    for (let y = 0; y <= extH; y += cellSize) {
      horizontalLines.push(`M 0 ${y} L ${extW} ${y}`);
    }

    return (
      <Svg width={extW} height={extH} viewBox={`0 0 ${extW} ${extH}`}>
        <Path d={verticalLines.join(' ')} stroke={lineColor} strokeWidth={1} fill="none" />
        <Path d={horizontalLines.join(' ')} stroke={accentColor} strokeWidth={1} fill="none" />
      </Svg>
    );
  },
);

const styles = StyleSheet.create({
  blackCanvas: {
    backgroundColor: '#000000',
    overflow: 'hidden',
  },
  overscanLayer: {
    position: 'absolute',
    top: -28,
    left: -28,
    right: -28,
    bottom: -28,
  },
});
