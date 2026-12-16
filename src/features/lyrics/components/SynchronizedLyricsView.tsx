import React, {useEffect, useMemo, useRef, useState} from 'react';
import {ScrollView, StyleSheet, Text, View} from 'react-native';
import Animated, {useAnimatedStyle, withTiming} from 'react-native-reanimated';
import {useLyricsStore} from '@/app/store/useLyricsStore';
import {useMusicStore} from '@/app/store/useMusicStore';
import {useSettingsStore} from '@/app/store/useSettingsStore';
import {useTheme} from '@/core/theme/ThemeContext';
import {
  LyricsDisplayMode,
  LyricsPresentationStyle,
  LyricsStyleSettings,
} from '@/core/types';
import {ActiveSyncState, LyricLine, LyricsDocument} from '../models/lyrics';
import {resolveLyricsHierarchyForDisplay} from '../synchronization/lyricsHierarchyResolver';
import {isNativeKaraokeViewAvailable, KaraokeLineText} from './KaraokeLineText';
import {SyllableText} from './SyllableText';

interface SynchronizedLyricsViewProps {
  document: LyricsDocument | null;
  syncState: ActiveSyncState;
  styleSettings: LyricsStyleSettings;
  presentation: LyricsPresentationStyle;
  displayMode?: LyricsDisplayMode;
  isLoading?: boolean;
  error?: string | null;
  compact?: boolean;
}

interface AnimatedLyricLineProps {
  line: LyricLine;
  idx: number;
  displayMode: LyricsDisplayMode;
  isActive: boolean;
  isPast: boolean;
  syncState: ActiveSyncState;
  styleSettings: LyricsStyleSettings;
  presentation: LyricsPresentationStyle;
  fontSize: number;
  fontFamily?: string;
  secondaryColor: string;
  mutedColor: string;
  accentColor: string;
  basePositionMs: number;
  baseUpdatedAtMs: number;
  isPlaying: boolean;
  playbackSpeed: number;
  fallbackPositionMs: number;
  onMeasureY: (idx: number, y: number) => void;
}

const useNativeKaraoke = isNativeKaraokeViewAvailable();

const AnimatedLyricLineInner: React.FC<AnimatedLyricLineProps> = ({
  line,
  idx,
  displayMode,
  isActive,
  isPast,
  syncState,
  styleSettings,
  presentation,
  fontSize,
  fontFamily,
  secondaryColor,
  mutedColor,
  accentColor,
  basePositionMs,
  baseUpdatedAtMs,
  isPlaying,
  playbackSpeed,
  fallbackPositionMs,
  onMeasureY,
}) => {
  const isMinimal = presentation === 'minimal_centered';
  const enableGlow =
    presentation === 'classic_karaoke' ||
    presentation === 'fullscreen_immersive' ||
    presentation === 'apple_music';
  const animDuration = isMinimal ? 140 : Math.min(280, styleSettings.scrollSpeedMs);

  // In SYLLABLE mode, KaraokeLineText manages internal dim/bright luminance directly without double-dimming.
  const lineTargetOpacity =
    displayMode === 'syllable'
      ? 1
      : displayMode === 'line'
      ? isActive
        ? 1
        : isPast
        ? Math.max(0.28, styleSettings.inactiveOpacity * 0.8)
        : styleSettings.inactiveOpacity
      : isActive
      ? 1
      : isPast
      ? 0.62
      : 0.5;

  const targetScale =
    displayMode === 'syllable'
      ? isActive && !isMinimal
        ? 1.02
        : 0.99
      : isActive && !isMinimal
      ? 1.03
      : 0.97;

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: withTiming(lineTargetOpacity, {duration: animDuration}),
    transform: [{scale: withTiming(targetScale, {duration: animDuration})}],
  }));

  const shouldRenderSegmentedWords =
    (displayMode === 'word' || displayMode === 'phoneme') &&
    Boolean(line.words && line.words.length > 0);

  return (
    <Animated.View
      onLayout={e => onMeasureY(idx, e.nativeEvent.layout.y)}
      style={[
        styles.lineContainer,
        animatedStyle,
        {
          marginBottom: fontSize * (styleSettings.lineSpacing - 0.8),
          alignItems:
            styleSettings.textAlign === 'center'
              ? 'center'
              : styleSettings.textAlign === 'right'
              ? 'flex-end'
              : 'flex-start',
        },
      ]}>
      {displayMode === 'syllable' ? (
        <KaraokeLineText
          line={line}
          isActive={isActive}
          isPast={isPast}
          fontSize={fontSize}
          fontFamily={fontFamily}
          lineSpacing={styleSettings.lineSpacing}
          textAlign={styleSettings.textAlign}
          enableGlow={enableGlow}
          basePositionMs={basePositionMs}
          baseUpdatedAtMs={baseUpdatedAtMs}
          isPlaying={isPlaying}
          playbackSpeed={playbackSpeed}
          fallbackPositionMs={fallbackPositionMs}
        />
      ) : shouldRenderSegmentedWords ? (
        <View
          style={[
            styles.wordsWrap,
            {
              justifyContent:
                styleSettings.textAlign === 'center'
                  ? 'center'
                  : styleSettings.textAlign === 'right'
                  ? 'flex-end'
                  : 'flex-start',
            },
          ]}>
          {line.words!.map((word, wIdx) => {
            const isPastWord =
              isPast ||
              (isActive && syncState.wordIndex >= 0 && wIdx < syncState.wordIndex);
            const isActiveWord = isActive && wIdx === syncState.wordIndex;
            return (
              <SyllableText
                key={`${word.id ?? wIdx}-${word.text}`}
                word={word}
                displayMode={displayMode}
                isActiveWord={isActiveWord}
                isPastWord={isPastWord}
                activeSyllableIndex={isActiveWord ? syncState.syllableIndex : -1}
                activePhonemeIndex={isActiveWord ? syncState.phonemeIndex : -1}
                syllableProgress={syncState.syllableProgress}
                phonemeProgress={syncState.phonemeProgress}
                activeSyllableColor={styleSettings.activeSyllableColor}
                activeWordColor={styleSettings.activeWordColor}
                completedSyllableColor={styleSettings.completedSyllableColor}
                inactiveColor={secondaryColor}
                inactiveOpacity={styleSettings.inactiveOpacity}
                fontSize={fontSize}
                fontFamily={fontFamily}
                enableGlow={enableGlow}
                presentation={presentation}
              />
            );
          })}
        </View>
      ) : (
        <Text
          style={{
            fontSize: isActive ? fontSize * 1.05 : fontSize,
            fontFamily,
            fontWeight: isActive ? '800' : isPast ? '600' : '500',
            color: isActive
              ? styleSettings.activeWordColor
              : isPast
              ? styleSettings.completedSyllableColor
              : secondaryColor,
            textAlign: styleSettings.textAlign,
            textShadowColor:
              enableGlow && isActive ? styleSettings.activeSyllableColor : 'transparent',
            textShadowOffset: {width: 0, height: 0},
            textShadowRadius: enableGlow && isActive ? 10 : 0,
          }}>
          {line.text}
        </Text>
      )}

      {styleSettings.showRomanized && line.romanized ? (
        <Text style={[styles.subText, {color: mutedColor}]}>{line.romanized}</Text>
      ) : null}

      {styleSettings.showTranslation && line.translation ? (
        <Text style={[styles.subText, {color: accentColor}]}>{line.translation}</Text>
      ) : null}
    </Animated.View>
  );
};

const AnimatedLyricLine = React.memo(AnimatedLyricLineInner, (prev, next) => {
  if (
    prev.line !== next.line ||
    prev.displayMode !== next.displayMode ||
    prev.isActive !== next.isActive ||
    prev.isPast !== next.isPast ||
    prev.fontSize !== next.fontSize ||
    prev.fontFamily !== next.fontFamily ||
    prev.presentation !== next.presentation ||
    prev.styleSettings !== next.styleSettings ||
    prev.secondaryColor !== next.secondaryColor ||
    prev.accentColor !== next.accentColor
  ) {
    return false;
  }

  // Native KaraokeLineView drives 60fps sweeps via Choreographer when playbackSnapshot matches
  if (next.displayMode === 'syllable') {
    if (useNativeKaraoke) {
      return (
        prev.basePositionMs === next.basePositionMs &&
        prev.baseUpdatedAtMs === next.baseUpdatedAtMs &&
        prev.isPlaying === next.isPlaying &&
        prev.playbackSpeed === next.playbackSpeed
      );
    }
    if (!next.isActive && !prev.isActive) return true;
    return prev.fallbackPositionMs === next.fallbackPositionMs;
  }

  // In WORD / PHONEME / LINE modes, non-active lines never change mid-line
  if (!next.isActive && !prev.isActive) return true;
  return prev.syncState === next.syncState;
});

export const SynchronizedLyricsView: React.FC<SynchronizedLyricsViewProps> = ({
  document,
  syncState,
  styleSettings,
  presentation,
  displayMode = 'word',
  isLoading,
  error,
  compact = false,
}) => {
  const theme = useTheme();
  const scrollRef = useRef<ScrollView>(null);
  const lineOffsets = useRef<Record<number, number>>({});
  const [viewportHeight, setViewportHeight] = useState(0);

  const session = useMusicStore(s => s.session);
  const lyricsSyncOffsetMs = useSettingsStore(s => s.lyricsSyncOffsetMs);
  const lastPositionMs = useLyricsStore(s =>
    useNativeKaraoke && displayMode === 'syllable' && session ? 0 : s.lastPositionMs,
  );

  const resolved = useMemo(
    () => resolveLyricsHierarchyForDisplay(document, displayMode),
    [document, displayMode],
  );
  const activeDoc = resolved.resolvedDoc;

  const basePositionMs = session
    ? Math.max(0, session.positionMs + lyricsSyncOffsetMs)
    : lastPositionMs;
  const baseUpdatedAtMs = session?.updatedAt ?? 0;
  const isPlaying = Boolean(session?.isPlaying);
  const playbackSpeed = session?.playbackSpeed || 1;

  useEffect(() => {
    if (syncState.lineIndex >= 0 && scrollRef.current) {
      const y = lineOffsets.current[syncState.lineIndex];
      if (y !== undefined) {
        const anchor = viewportHeight > 0 ? Math.round(viewportHeight * 0.34) : compact ? 42 : 120;
        scrollRef.current.scrollTo({
          y: Math.max(0, y - anchor),
          animated: true,
        });
      }
    }
  }, [syncState.lineIndex, compact, displayMode, viewportHeight]);

  if (isLoading) {
    return (
      <View style={styles.centerBox}>
        <Text style={[styles.statusText, {color: theme.accent}]}>
          Searching lyrics providers…
        </Text>
      </View>
    );
  }

  if (!activeDoc || activeDoc.lines.length === 0) {
    return (
      <View style={styles.centerBox}>
        <Text style={[styles.statusText, {color: theme.textSecondary}]}>
          {error || 'Detecting song… Play music to view synchronized lyrics'}
        </Text>
      </View>
    );
  }

  if (resolved.modeUnavailableReason) {
    return (
      <View style={styles.centerBox}>
        <Text style={[styles.statusText, {color: theme.warning}]}>
          {resolved.modeUnavailableReason}
        </Text>
        <Text style={[styles.subStatusText, {color: theme.textMuted}]}>
          Switch to LINE mode to view unsynchronized lyrics text.
        </Text>
      </View>
    );
  }

  const fontSize = compact ? Math.max(17, styleSettings.fontSize - 7) : styleSettings.fontSize;
  const fontFamily =
    styleSettings.fontFamily === 'serif'
      ? 'serif'
      : styleSettings.fontFamily === 'mono'
      ? 'monospace'
      : undefined;

  const isMinimal = presentation === 'minimal_centered';
  const topPad = viewportHeight > 0 ? Math.max(16, Math.round(viewportHeight * 0.16)) : 20;
  const bottomPad = viewportHeight > 0 ? Math.max(40, Math.round(viewportHeight * 0.48)) : 48;

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.scroll}
      onLayout={e => setViewportHeight(e.nativeEvent.layout.height)}
      contentContainerStyle={[
        styles.contentContainer,
        {paddingTop: topPad, paddingBottom: bottomPad},
        isMinimal && styles.minimalContent,
      ]}
      removeClippedSubviews
      showsVerticalScrollIndicator={false}>
      {activeDoc.lines.map((line, idx) => (
        <AnimatedLyricLine
          key={`${line.id ?? idx}-${line.startTimeMs}`}
          line={line}
          idx={idx}
          displayMode={displayMode}
          isActive={idx === syncState.lineIndex}
          isPast={syncState.lineIndex >= 0 && idx < syncState.lineIndex}
          syncState={syncState}
          styleSettings={styleSettings}
          presentation={presentation}
          fontSize={fontSize}
          fontFamily={fontFamily}
          secondaryColor={theme.textSecondary}
          mutedColor={theme.textMuted}
          accentColor={theme.accent}
          basePositionMs={basePositionMs}
          baseUpdatedAtMs={baseUpdatedAtMs}
          isPlaying={isPlaying}
          playbackSpeed={playbackSpeed}
          fallbackPositionMs={lastPositionMs}
          onMeasureY={(i, y) => {
            lineOffsets.current[i] = y;
          }}
        />
      ))}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: 14,
  },
  minimalContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    gap: 8,
  },
  statusText: {
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  subStatusText: {
    fontSize: 12,
    textAlign: 'center',
  },
  lineContainer: {
    width: '100%',
  },
  wordsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
  },
  subText: {
    fontSize: 13,
    marginTop: 4,
    fontWeight: '500',
  },
});
