import React, {useEffect, useRef} from 'react';
import {ScrollView, StyleSheet, Text, View} from 'react-native';
import Animated, {useAnimatedStyle, withTiming} from 'react-native-reanimated';
import {useTheme} from '@/core/theme/ThemeContext';
import {LyricsPresentationStyle, LyricsStyleSettings} from '@/core/types';
import {ActiveSyncState, LyricLine, LyricsDocument} from '../models/lyrics';
import {SyllableText} from './SyllableText';

interface SynchronizedLyricsViewProps {
  document: LyricsDocument | null;
  syncState: ActiveSyncState;
  styleSettings: LyricsStyleSettings;
  presentation: LyricsPresentationStyle;
  isLoading?: boolean;
  error?: string | null;
  compact?: boolean;
}

const AnimatedLyricLine: React.FC<{
  line: LyricLine;
  idx: number;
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
  const enableGlow = presentation === 'classic_karaoke' || presentation === 'fullscreen_immersive';
  const animDuration = isMinimal ? 140 : styleSettings.scrollSpeedMs;

  const targetOpacity = isActive
    ? 1
    : isPast
    ? Math.max(0.18, styleSettings.inactiveOpacity * 0.68)
    : styleSettings.inactiveOpacity;

  const targetScale = isActive && !isMinimal ? 1.04 : 0.96;

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: withTiming(targetOpacity, {duration: animDuration}),
    transform: [{scale: withTiming(targetScale, {duration: animDuration})}],
  }));

  return (
    <Animated.View
      onLayout={e => onMeasureY(idx, e.nativeEvent.layout.y)}
      style={[
        styles.lineContainer,
        animatedStyle,
        {
          marginBottom: fontSize * (styleSettings.lineSpacing - 0.78),
          alignItems:
            styleSettings.textAlign === 'center'
              ? 'center'
              : styleSettings.textAlign === 'right'
              ? 'flex-end'
              : 'flex-start',
        },
      ]}>
      {line.words && line.words.length > 0 && isActive ? (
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
          {line.words.map((word, wIdx) => (
            <SyllableText
              key={`${wIdx}-${word.text}`}
              word={word}
              isActiveWord={wIdx === syncState.wordIndex}
              isPastWord={syncState.wordIndex >= 0 && wIdx < syncState.wordIndex}
              activeSyllableIndex={syncState.syllableIndex}
              syllableProgress={syncState.syllableProgress}
              activeSyllableColor={styleSettings.activeSyllableColor}
              activeWordColor={styleSettings.activeWordColor}
              completedSyllableColor={styleSettings.completedSyllableColor}
              inactiveColor={secondaryColor}
              fontSize={fontSize}
              fontFamily={fontFamily}
              enableGlow={enableGlow}
              presentation={presentation}
            />
          ))}
        </View>
      ) : (
        <Text
          style={{
            fontSize: isActive ? fontSize * 1.05 : fontSize,
            fontFamily,
            fontWeight: isActive ? '800' : '600',
            color: isActive ? styleSettings.activeWordColor : secondaryColor,
            textAlign: styleSettings.textAlign,
            textShadowColor: enableGlow && isActive ? styleSettings.activeSyllableColor : 'transparent',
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
  isLoading,
  error,
  compact = false,
}) => {
  const theme = useTheme();
  const scrollRef = useRef<ScrollView>(null);
  const lineOffsets = useRef<Record<number, number>>({});

  useEffect(() => {
    if (syncState.lineIndex >= 0 && scrollRef.current) {
      const y = lineOffsets.current[syncState.lineIndex];
      if (y !== undefined) {
        scrollRef.current.scrollTo({
          y: Math.max(0, y - (compact ? 42 : 110)),
          animated: true,
        });
      }
    }
  }, [syncState.lineIndex, compact]);

  if (isLoading) {
    return (
      <View style={styles.centerBox}>
        <Text style={[styles.statusText, {color: theme.accent}]}>
          Searching lyrics providers…
        </Text>
      </View>
    );
  }

  if (!document || document.lines.length === 0) {
    return (
      <View style={styles.centerBox}>
        <Text style={[styles.statusText, {color: theme.textSecondary}]}>
          {error || 'Detecting song… Play music to view synchronized lyrics'}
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

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.scroll}
      contentContainerStyle={[
        styles.contentContainer,
        showWindowedLines && styles.minimalContent,
      ]}
      showsVerticalScrollIndicator={false}>
      {document.lines.map((line, idx) => {
        // In compact StandBy card or Minimal mode, spotlight previous, current, and upcoming lines
        if (
          showWindowedLines &&
          syncState.lineIndex >= 0 &&
          Math.abs(idx - syncState.lineIndex) > (compact ? 2 : 1)
        ) {
          return null;
        }
        return (
          <AnimatedLyricLine
            key={`${idx}-${line.startTimeMs}`}
            line={line}
            idx={idx}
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
    paddingVertical: 32,
    paddingHorizontal: 16,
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
  },
  statusText: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  lineContainer: {
    width: '100%',
  },
  wordsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  subText: {
    fontSize: 13,
    marginTop: 4,
    fontWeight: '500',
  },
});
