import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {LyricsPresentationStyle} from '@/core/types';
import {LyricWord} from '../models/lyrics';

interface SyllableTextProps {
  word: LyricWord;
  isActiveWord: boolean;
  isPastWord: boolean;
  activeSyllableIndex: number;
  syllableProgress: number;
  activeSyllableColor: string;
  activeWordColor: string;
  completedSyllableColor: string;
  inactiveColor: string;
  fontSize: number;
  fontFamily?: string;
  enableGlow: boolean;
  presentation: LyricsPresentationStyle;
}

export const SyllableText: React.FC<SyllableTextProps> = ({
  word,
  isActiveWord,
  isPastWord,
  activeSyllableIndex,
  syllableProgress,
  activeSyllableColor,
  activeWordColor,
  completedSyllableColor,
  inactiveColor,
  fontSize,
  fontFamily,
  enableGlow,
  presentation,
}) => {
  const syllables = word.syllables;
  const isWordTracking = presentation === 'floating';

  if (!syllables || syllables.length === 0) {
    const color = isPastWord
      ? completedSyllableColor
      : isActiveWord
      ? activeSyllableColor
      : inactiveColor;
    return (
      <Text
        style={[
          styles.wordText,
          {
            fontSize,
            fontFamily,
            color,
            fontWeight: isActiveWord ? '800' : '600',
            textShadowColor: enableGlow && isActiveWord ? activeSyllableColor : 'transparent',
            textShadowOffset: {width: 0, height: 0},
            textShadowRadius: enableGlow && isActiveWord ? 10 : 0,
          },
        ]}>
        {word.text}{' '}
      </Text>
    );
  }

  return (
    <View
      style={[
        styles.wordRow,
        isWordTracking && isActiveWord
          ? {
              backgroundColor: 'rgba(255,255,255,0.08)',
              borderRadius: 6,
              paddingHorizontal: 3,
            }
          : undefined,
      ]}>
      {syllables.map((syl, idx) => {
        const isPastSyl = isPastWord || (isActiveWord && idx < activeSyllableIndex);
        const isCurrentSyl = isActiveWord && idx === activeSyllableIndex;
        const color = isCurrentSyl
          ? activeSyllableColor
          : isPastSyl
          ? completedSyllableColor
          : isWordTracking && isActiveWord
          ? activeWordColor
          : inactiveColor;

        return (
          <Text
            key={`${syl.text}-${idx}`}
            style={[
              styles.wordText,
              {
                fontSize,
                fontFamily,
                color,
                fontWeight: isCurrentSyl ? '900' : isPastSyl ? '700' : '500',
                opacity: isCurrentSyl ? 0.88 + 0.12 * syllableProgress : 1,
                textShadowColor: enableGlow && isCurrentSyl ? activeSyllableColor : 'transparent',
                textShadowOffset: {width: 0, height: 0},
                textShadowRadius: enableGlow && isCurrentSyl ? 12 : 0,
              },
            ]}>
            {syl.text}
          </Text>
        );
      })}
      <Text style={{fontSize}}> </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  wordRow: {
    flexDirection: 'row',
    flexWrap: 'nowrap',
    alignItems: 'baseline',
  },
  wordText: {
    includeFontPadding: false,
  },
});
