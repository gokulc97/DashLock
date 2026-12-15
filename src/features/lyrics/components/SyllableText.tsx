import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {LyricsDisplayMode, LyricsPresentationStyle} from '@/core/types';
import {LyricPhoneme, LyricWord} from '../models/lyrics';

interface SyllableTextProps {
  word: LyricWord;
  displayMode: LyricsDisplayMode;
  isActiveWord: boolean;
  isPastWord: boolean;
  activeSyllableIndex: number;
  activePhonemeIndex: number;
  syllableProgress: number;
  phonemeProgress: number;
  activeSyllableColor: string;
  activeWordColor: string;
  completedSyllableColor: string;
  inactiveColor: string;
  inactiveOpacity: number;
  fontSize: number;
  fontFamily?: string;
  enableGlow: boolean;
  presentation: LyricsPresentationStyle;
}

type SegmentState = 'active' | 'completed' | 'upcoming';

function hexWithAlpha(hex: string, alphaHex: string): string {
  if (/^#[0-9A-Fa-f]{6}$/.test(hex)) {
    return `${hex}${alphaHex}`;
  }
  return 'rgba(255, 94, 126, 0.24)';
}

function getSegmentTextStyle(
  state: SegmentState,
  activeColor: string,
  completedColor: string,
  inactiveColor: string,
  inactiveOpacity: number,
  enableGlow: boolean,
  glowColor: string,
) {
  if (state === 'active') {
    return {
      color: activeColor,
      opacity: 1,
      fontWeight: '900' as const,
      textShadowColor: enableGlow ? glowColor : 'transparent',
      textShadowOffset: {width: 0, height: 0},
      textShadowRadius: enableGlow ? 10 : 0,
    };
  }
  if (state === 'completed') {
    return {
      color: completedColor,
      opacity: 0.72,
      fontWeight: '600' as const,
      textShadowColor: 'transparent',
      textShadowOffset: {width: 0, height: 0},
      textShadowRadius: 0,
    };
  }
  return {
    color: inactiveColor,
    opacity: Math.max(0.28, Math.min(0.55, inactiveOpacity)),
    fontWeight: '500' as const,
    textShadowColor: 'transparent',
    textShadowOffset: {width: 0, height: 0},
    textShadowRadius: 0,
  };
}

export const SyllableText: React.FC<SyllableTextProps> = ({
  word,
  displayMode,
  isActiveWord,
  isPastWord,
  activeSyllableIndex,
  activePhonemeIndex,
  syllableProgress,
  phonemeProgress,
  activeSyllableColor,
  activeWordColor,
  completedSyllableColor,
  inactiveColor,
  inactiveOpacity,
  fontSize,
  fontFamily,
  enableGlow,
  presentation,
}) => {
  const isWordTracking = presentation === 'floating';
  const wordState: SegmentState = isPastWord
    ? 'completed'
    : isActiveWord
    ? 'active'
    : 'upcoming';

  // MODE 4: PHONEME (/k/ /æ/ /t/ grouped by parent word)
  if (displayMode === 'phoneme') {
    const flatPhonemes: Array<{
      phoneme: LyricPhoneme;
      sIdx: number;
      pIdx: number;
    }> = [];

    (word.syllables ?? []).forEach((syl, sIdx) => {
      (syl.phonemes ?? []).forEach((phoneme, pIdx) => {
        flatPhonemes.push({phoneme, sIdx, pIdx});
      });
    });

    if (flatPhonemes.length === 0) {
      const segStyle = getSegmentTextStyle(
        wordState,
        activeWordColor,
        completedSyllableColor,
        inactiveColor,
        inactiveOpacity,
        enableGlow,
        activeSyllableColor,
      );
      return (
        <View style={styles.wordGroupPill}>
          <Text style={[styles.wordText, {fontSize: Math.max(13, fontSize * 0.78), fontFamily}, segStyle]}>
            {word.text}
          </Text>
        </View>
      );
    }

    return (
      <View
        style={[
          styles.phonemeWordBox,
          isActiveWord
            ? {
                borderColor: hexWithAlpha(activeSyllableColor, '66'),
                backgroundColor: hexWithAlpha(activeSyllableColor, '1A'),
              }
            : {borderColor: 'rgba(255,255,255,0.08)'},
        ]}>
        <View style={styles.phonemeRow}>
          {flatPhonemes.map(({phoneme, sIdx, pIdx}, idx) => {
            const isPastPhn =
              isPastWord ||
              (isActiveWord &&
                (sIdx < activeSyllableIndex ||
                  (sIdx === activeSyllableIndex && pIdx < activePhonemeIndex)));
            const isCurrentPhn =
              isActiveWord && sIdx === activeSyllableIndex && pIdx === activePhonemeIndex;
            const phnState: SegmentState = isCurrentPhn
              ? 'active'
              : isPastPhn
              ? 'completed'
              : 'upcoming';

            const segStyle = getSegmentTextStyle(
              phnState,
              '#FFFFFF',
              completedSyllableColor,
              inactiveColor,
              inactiveOpacity,
              enableGlow,
              activeSyllableColor,
            );

            return (
              <View
                key={`${phoneme.id ?? phoneme.ipa}-${idx}`}
                style={[
                  styles.phonemeChip,
                  isCurrentPhn && {
                    backgroundColor: activeSyllableColor,
                    opacity: 0.9 + 0.1 * phonemeProgress,
                  },
                ]}>
                <Text
                  style={[
                    styles.phonemeText,
                    {fontSize: Math.max(12, Math.round(fontSize * 0.68)), fontFamily},
                    segStyle,
                    isCurrentPhn && {color: '#FFFFFF'},
                  ]}>
                  /{phoneme.ipa}/
                </Text>
              </View>
            );
          })}
        </View>
        <Text
          style={[
            styles.parentWordCaption,
            {
              color: isActiveWord
                ? activeSyllableColor
                : isPastWord
                ? completedSyllableColor
                : inactiveColor,
              opacity: isActiveWord ? 0.95 : isPastWord ? 0.6 : 0.4,
            },
          ]}>
          {word.text}
        </Text>
      </View>
    );
  }

  // MODE 3: SYLLABLE (beau-ti-ful)
  if (displayMode === 'syllable' && word.syllables && word.syllables.length > 0) {
    const syllables = word.syllables;
    return (
      <View
        style={[
          styles.wordRow,
          styles.syllableWordSlot,
          isWordTracking &&
            isActiveWord && {
              backgroundColor: 'rgba(255,255,255,0.08)',
              borderRadius: 6,
            },
        ]}>
        {syllables.map((syl, idx) => {
          const isPastSyl =
            isPastWord || (isActiveWord && activeSyllableIndex >= 0 && idx < activeSyllableIndex);
          const isCurrentSyl = isActiveWord && idx === activeSyllableIndex;
          const sylState: SegmentState = isCurrentSyl
            ? 'active'
            : isPastSyl
            ? 'completed'
            : 'upcoming';

          const segStyle = getSegmentTextStyle(
            sylState,
            activeSyllableColor,
            completedSyllableColor,
            inactiveColor,
            inactiveOpacity,
            enableGlow,
            activeSyllableColor,
          );

          return (
            <React.Fragment key={`${syl.id ?? syl.text}-${idx}`}>
              <View
                style={[
                  styles.segmentPad,
                  isCurrentSyl && {
                    backgroundColor: hexWithAlpha(activeSyllableColor, '30'),
                    borderRadius: 6,
                  },
                ]}>
                <Text
                  style={[
                    styles.wordText,
                    {fontSize, fontFamily},
                    segStyle,
                    isCurrentSyl && {
                      color: activeWordColor,
                      opacity: 0.9 + 0.1 * syllableProgress,
                    },
                  ]}>
                  {syl.text}
                </Text>
              </View>
              {idx < syllables.length - 1 ? (
                <Text
                  style={[
                    styles.sylSep,
                    {
                      fontSize: Math.max(12, fontSize * 0.8),
                      color: inactiveColor,
                      opacity: isPastSyl ? 0.45 : 0.3,
                    },
                  ]}>
                  -
                </Text>
              ) : null}
            </React.Fragment>
          );
        })}
        <Text style={{fontSize}}> </Text>
      </View>
    );
  }

  // MODE 2: WORD (DEFAULT)
  const segStyle = getSegmentTextStyle(
    wordState,
    activeWordColor,
    completedSyllableColor,
    inactiveColor,
    inactiveOpacity,
    enableGlow,
    activeSyllableColor,
  );

  return (
    <View style={styles.wordRow}>
      <View
        style={[
          styles.segmentPad,
          isActiveWord && {
            backgroundColor: hexWithAlpha(activeSyllableColor, '38'),
            borderRadius: 7,
          },
        ]}>
        <Text style={[styles.wordText, {fontSize, fontFamily}, segStyle]}>
          {word.text}
        </Text>
      </View>
      <Text style={{fontSize}}> </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  wordRow: {
    flexDirection: 'row',
    flexWrap: 'nowrap',
    alignItems: 'baseline',
    marginVertical: 1,
  },
  syllableWordSlot: {
    alignItems: 'center',
  },
  segmentPad: {
    paddingHorizontal: 3,
    paddingVertical: 1,
  },
  wordText: {
    includeFontPadding: false,
  },
  sylSep: {
    fontWeight: '600',
    marginHorizontal: -1,
  },
  wordGroupPill: {
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  phonemeWordBox: {
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 5,
    paddingVertical: 3,
    marginHorizontal: 3,
    marginVertical: 2,
  },
  phonemeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 2,
  },
  phonemeChip: {
    borderRadius: 5,
    paddingHorizontal: 3,
    paddingVertical: 1,
  },
  phonemeText: {
    includeFontPadding: false,
  },
  parentWordCaption: {
    fontSize: 9.5,
    fontWeight: '700',
    marginTop: 1,
  },
});
