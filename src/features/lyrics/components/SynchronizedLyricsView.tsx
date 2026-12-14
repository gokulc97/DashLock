import React, {useEffect, useRef} from 'react';
import {ScrollView, StyleSheet, Text, View} from 'react-native';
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
          y: Math.max(0, y - (compact ? 48 : 110)),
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

  const renderLine = (line: LyricLine, idx: number) => {
    const isActive = idx === syncState.lineIndex;
    const isPast = syncState.lineIndex >= 0 && idx < syncState.lineIndex;

    if (isMinimal && Math.abs(idx - Math.max(0, syncState.lineIndex)) > 1) {
      return null;
    }

    const lineOpacity = isActive
      ? 1
      : isPast
      ? Math.max(0.22, styleSettings.inactiveOpacity * 0.75)
      : styleSettings.inactiveOpacity;

    return (
      <View
        key={`${idx}-${line.startTimeMs}`}
        onLayout={e => {
          lineOffsets.current[idx] = e.nativeEvent.layout.y;
        }}
        style={[
          styles.lineContainer,
          {
            marginBottom: fontSize * (styleSettings.lineSpacing - 0.8),
            opacity: lineOpacity,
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
                inactiveColor={theme.textSecondary}
                fontSize={fontSize}
                fontFamily={fontFamily}
              />
            ))}
          </View>
        ) : (
          <Text
            style={{
              fontSize: isActive ? fontSize * 1.06 : fontSize,
              fontFamily,
              fontWeight: isActive ? '800' : '600',
              color: isActive ? styleSettings.activeWordColor : theme.textSecondary,
              textAlign: styleSettings.textAlign,
            }}>
            {line.text}
          </Text>
        )}

        {styleSettings.showRomanized && line.romanized ? (
          <Text style={[styles.subText, {color: theme.textMuted}]}>{line.romanized}</Text>
        ) : null}

        {styleSettings.showTranslation && line.translation ? (
          <Text style={[styles.subText, {color: theme.accent}]}>{line.translation}</Text>
        ) : null}
      </View>
    );
  };

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.scroll}
      contentContainerStyle={[
        styles.contentContainer,
        isMinimal && styles.minimalContent,
      ]}
      showsVerticalScrollIndicator={false}>
      {document.lines.map(renderLine)}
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
