import React, {useEffect, useMemo, useRef} from 'react';
import {ScrollView, StyleSheet, Text, View} from 'react-native';
import Animated, {useAnimatedStyle, withTiming} from 'react-native-reanimated';
import {useTheme} from '@/core/theme/ThemeContext';
import {
  LyricsDisplayMode,
  LyricsPresentationStyle,
  LyricsStyleSettings,
} from '@/core/types';
import {ActiveSyncState, LyricLine, LyricsDocument} from '../models/lyrics';
import {resolveLyricsHierarchyForDisplay} from '../synchronization/lyricsHierarchyResolver';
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

const AnimatedLyricLine: React.FC<{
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
  onMeasureY: (idx: number, y: number) => void;
}> = ({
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
  onMeasureY,
}) => {
  const isMinimal = presentation === 'minimal_centered';
  const enableGlow =
    presentation === 'classic_karaoke' ||
    presentation === 'fullscreen_immersive' ||
    presentation === 'apple_music';
  const animDuration = isMinimal ? 140 : styleSettings.scrollSpeedMs;

  // In LINE mode, dim entire non-active lines directly; in segmented modes, words/syllables/phonemes style their own states.
  const lineTargetOpacity =
    displayMode === 'line'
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

  const targetScale = isActive && !isMinimal ? 1.03 : 0.97;

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: withTiming(lineTargetOpacity, {duration: animDuration}),
    transform: [{scale: withTiming(targetScale, {duration: animDuration})}],
  }));

  const shouldRenderSegments =
    displayMode !== 'line' && Boolean(line.words && line.words.length > 0);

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
      {shouldRenderSegments ? (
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

  const resolved = useMemo(
    () => resolveLyricsHierarchyForDisplay(document, displayMode),
    [document, displayMode],
  );
  const activeDoc = resolved.resolvedDoc;

  useEffect(() => {
    if (syncState.lineIndex >= 0 && scrollRef.current) {
      const y = lineOffsets.current[syncState.lineIndex];
      if (y !== undefined) {
        scrollRef.current.scrollTo({
          y: Math.max(0, y - (compact ? 36 : 110)),
          animated: true,
        });
      }
    }
  }, [syncState.lineIndex, compact, displayMode]);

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

  const fontSize = compact ? Math.max(16, styleSettings.fontSize - 8) : styleSettings.fontSize;
  const fontFamily =
    styleSettings.fontFamily === 'serif'
      ? 'serif'
      : styleSettings.fontFamily === 'mono'
      ? 'monospace'
      : undefined;

  const isMinimal = presentation === 'minimal_centered';
  const showWindowedLines = compact || isMinimal;
  const windowRadius = displayMode === 'phoneme' && compact ? 1 : compact ? 2 : 1;

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.scroll}
      contentContainerStyle={[
        styles.contentContainer,
        showWindowedLines && styles.minimalContent,
      ]}
      showsVerticalScrollIndicator={false}>
      {activeDoc.lines.map((line, idx) => {
        if (showWindowedLines) {
          if (syncState.lineIndex >= 0) {
            if (Math.abs(idx - syncState.lineIndex) > windowRadius) return null;
          } else if (idx > (displayMode === 'phoneme' && compact ? 2 : 4)) {
            return null;
          }
        }
        return (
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
            onMeasureY={(i, y) => {
              lineOffsets.current[i] = y;
            }}
          />
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  contentContainer: {
    paddingVertical: 20,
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
