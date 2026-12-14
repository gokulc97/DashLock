import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {LyricWord} from '../models/lyrics';

interface SyllableTextProps {
  word: LyricWord;
  isActiveWord: boolean;
  isPastWord: boolean;
  activeSyllableIndex: number;
  syllableProgress: number;
  activeSyllableColor: string;
  activeWordColor: string;
  inactiveColor: string;
  fontSize: number;
  fontFamily?: string;
}

export const SyllableText: React.FC<SyllableTextProps> = ({
  word,
  isActiveWord,
  isPastWord,
  activeSyllableIndex,
  syllableProgress,
  activeSyllableColor,
  activeWordColor,
  inactiveColor,
  fontSize,
  fontFamily,
}) => {
  const syllables = word.syllables;

  if (!syllables || syllables.length === 0) {
    return (
      <Text
        style={[
          styles.wordText,
          {
            fontSize,
            fontFamily,
            color: isPastWord || isActiveWord ? activeWordColor : inactiveColor,
            fontWeight: isActiveWord ? '800' : '600',
          },
        ]}>
        {word.text}{' '}
      </Text>
    );
  }

  return (
    <View style={styles.wordRow}>
      {syllables.map((syl, idx) => {
        const isPastSyl = isPastWord || (isActiveWord && idx < activeSyllableIndex);
        const isCurrentSyl = isActiveWord && idx === activeSyllableIndex;
        const color = isCurrentSyl
          ? activeSyllableColor
          : isPastSyl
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
                opacity: isCurrentSyl ? 0.85 + 0.15 * syllableProgress : 1,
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
