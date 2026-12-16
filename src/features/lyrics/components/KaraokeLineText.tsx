import React, {useMemo} from 'react';
import {
  Platform,
  requireNativeComponent,
  StyleSheet,
  Text,
  UIManager,
  View,
  ViewStyle,
} from 'react-native';
import {useTheme} from '@/core/theme/ThemeContext';
import {LyricLine} from '../models/lyrics';
import {
  buildKaraokeLineSpec,
  computeSyllableHighlightFrame,
  SyllableRangeSpec,
} from '../synchronization/karaokeLineSpec';

interface NativeKaraokeLineViewProps {
  style?: ViewStyle;
  text: string;
  syllables: Array<{
    startChar: number;
    endChar: number;
    startMs: number;
    endMs: number;
  }>;
  fontSize: number;
  fontFamily?: string;
  lineSpacing: number;
  textAlign: 'left' | 'center' | 'right';
  lineFlags: [boolean, boolean];
  playbackSnapshot: [number, number, number, number];
  palette: [string, string, string, string];
}

const COMPONENT_NAME = 'DashLockKaraokeLineView';

export function isNativeKaraokeViewAvailable(): boolean {
  return (
    Platform.OS === 'android' &&
    Boolean(UIManager.getViewManagerConfig?.(COMPONENT_NAME))
  );
}

const NativeKaraokeLineView = isNativeKaraokeViewAvailable()
  ? requireNativeComponent<NativeKaraokeLineViewProps>(COMPONENT_NAME)
  : null;

interface KaraokeLineTextProps {
  line: LyricLine;
  isActive: boolean;
  isPast: boolean;
  fontSize: number;
  fontFamily?: string;
  lineSpacing: number;
  textAlign: 'left' | 'center' | 'right';
  enableGlow: boolean;
  basePositionMs: number;
  baseUpdatedAtMs: number;
  isPlaying: boolean;
  playbackSpeed: number;
  fallbackPositionMs: number;
}

function interpolateHexGray(startAlpha: number, endAlpha: number, t: number, lightMode: boolean): string {
  const a = (startAlpha + (endAlpha - startAlpha) * t).toFixed(3);
  return lightMode ? `rgba(15, 23, 42, ${a})` : `rgba(255, 255, 255, ${a})`;
}

/**
 * Renders natural, unbroken words where each internal syllable range receives
 * progressive liquid highlighting + soft white luminous glow aligned to playback timestamps.
 * Never displays hyphens, boxes, borders, or background highlight blocks.
 */
export const KaraokeLineText: React.FC<KaraokeLineTextProps> = ({
  line,
  isActive,
  isPast,
  fontSize,
  fontFamily,
  lineSpacing,
  textAlign,
  enableGlow,
  basePositionMs,
  baseUpdatedAtMs,
  isPlaying,
  playbackSpeed,
  fallbackPositionMs,
}) => {
  const theme = useTheme();
  const isLight = theme.mode === 'light';

  const spec = useMemo(() => buildKaraokeLineSpec(line), [line]);

  const nativeSyllables = useMemo(
    () =>
      spec.ranges.map(r => ({
        startChar: r.startChar,
        endChar: r.endChar,
        startMs: r.startMs,
        endMs: r.endMs,
      })),
    [spec.ranges],
  );

  const palette = useMemo<[string, string, string, string]>(() => {
    if (isLight) {
      return [
        '#0F172A',
        'rgba(15, 23, 42, 0.56)',
        'rgba(15, 23, 42, 0.30)',
        enableGlow ? 'rgba(15, 23, 42, 0.18)' : 'rgba(15, 23, 42, 0.0)',
      ];
    }
    return [
      '#FFFFFF',
      'rgba(255, 255, 255, 0.56)',
      'rgba(255, 255, 255, 0.30)',
      enableGlow ? 'rgba(255, 255, 255, 0.58)' : 'rgba(255, 255, 255, 0.0)',
    ];
  }, [isLight, enableGlow]);

  const lineFlags = useMemo<[boolean, boolean]>(
    () => [isActive, isPast],
    [isActive, isPast],
  );

  const playbackSnapshot = useMemo<[number, number, number, number]>(
    () => [basePositionMs, baseUpdatedAtMs, isPlaying ? 1 : 0, playbackSpeed],
    [basePositionMs, baseUpdatedAtMs, isPlaying, playbackSpeed],
  );

  if (NativeKaraokeLineView) {
    return (
      <View style={styles.nativeContainer}>
        <NativeKaraokeLineView
          style={styles.nativeView}
          text={spec.fullText}
          syllables={nativeSyllables}
          fontSize={fontSize}
          fontFamily={fontFamily}
          lineSpacing={lineSpacing}
          textAlign={textAlign}
          lineFlags={lineFlags}
          playbackSnapshot={playbackSnapshot}
          palette={palette}
        />
      </View>
    );
  }

  // Inline React Native single-<Text> rich span fallback (used in Jest / headless environments)
  // Renders natural joined words cleanly without hyphens, gaps, or boxes.
  const activeTextColor = palette[0];
  const completedTextColor = palette[1];
  const upcomingTextColor = palette[2];
  const subtleGlowColor = palette[3];

  // Build sequential text fragments covering every character index in spec.fullText
  const tokens: Array<{key: string; text: string; range?: SyllableRangeSpec}> = [];
  let cursor = 0;
  spec.ranges.forEach((r, idx) => {
    if (r.startChar > cursor) {
      tokens.push({
        key: `sp_${idx}`,
        text: spec.fullText.slice(cursor, r.startChar),
      });
    }
    tokens.push({
      key: r.id,
      text: spec.fullText.slice(r.startChar, r.endChar),
      range: r,
    });
    cursor = r.endChar;
  });
  if (cursor < spec.fullText.length) {
    tokens.push({
      key: 'tail',
      text: spec.fullText.slice(cursor),
    });
  }

  if (tokens.length === 0) {
    tokens.push({key: 'raw', text: line.text});
  }

  const lineHeight = Math.round(fontSize * Math.max(1.15, lineSpacing));

  return (
    <Text
      style={[
        styles.fallbackLine,
        {
          fontSize,
          lineHeight,
          fontFamily,
          textAlign,
          color: isActive
            ? activeTextColor
            : isPast
            ? completedTextColor
            : upcomingTextColor,
        },
      ]}>
      {tokens.map(tk => {
        if (!tk.range || !isActive) {
          return (
            <Text
              key={tk.key}
              style={{
                fontWeight: '700',
                color: isActive
                  ? activeTextColor
                  : isPast
                  ? completedTextColor
                  : upcomingTextColor,
              }}>
              {tk.text}
            </Text>
          );
        }

        const frame = computeSyllableHighlightFrame(tk.range, fallbackPositionMs);
        let spanColor = upcomingTextColor;
        let shadowRadius = 0;
        let shadowColor = 'transparent';

        if (frame.state === 'active') {
          const luminanceAlpha = isLight
            ? 0.45 + 0.55 * frame.progress
            : 0.42 + 0.58 * frame.progress;
          spanColor = interpolateHexGray(
            0.34,
            1.0,
            Math.max(0.25, luminanceAlpha),
            isLight,
          );
          if (enableGlow && frame.progress > 0.05) {
            shadowColor = subtleGlowColor;
            shadowRadius = 4 + 4 * frame.progress;
          }
        } else if (frame.state === 'completed') {
          spanColor = interpolateHexGray(0.56, 1.0, frame.completedWarmth, isLight);
          if (enableGlow && frame.completedWarmth > 0.1) {
            shadowColor = subtleGlowColor;
            shadowRadius = 4 * frame.completedWarmth;
          }
        } else {
          spanColor = upcomingTextColor;
        }

        return (
          <Text
            key={tk.key}
            style={{
              fontWeight: '800',
              color: spanColor,
              textShadowColor: shadowColor,
              textShadowOffset: {width: 0, height: 0},
              textShadowRadius: shadowRadius,
            }}>
            {tk.text}
          </Text>
        );
      })}
    </Text>
  );
};

const styles = StyleSheet.create({
  nativeContainer: {
    width: '100%',
  },
  nativeView: {
    width: '100%',
  },
  fallbackLine: {
    width: '100%',
    fontWeight: '700',
    includeFontPadding: false,
  },
});
