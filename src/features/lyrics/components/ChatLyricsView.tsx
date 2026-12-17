import React, {useCallback, useEffect, useId, useMemo, useRef, useState} from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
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
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import {useLyricsStore} from '@/app/store/useLyricsStore';
import {useMusicStore} from '@/app/store/useMusicStore';
import {useSettingsStore} from '@/app/store/useSettingsStore';
import {useSystemStore} from '@/app/store/useSystemStore';
import {useSafeInsets} from '@/core/hooks/useSafeInsets';
import {useTheme} from '@/core/theme/ThemeContext';
import {LyricsDisplayMode, LyricsStyleSettings} from '@/core/types';
import {ActiveSyncState, LyricsDocument, LyricWord} from '../models/lyrics';
import {resolveLyricsColorsForMode} from '../synchronization/lyricsColorResolver';
import {resolveLyricsFontFamily} from '../synchronization/lyricsFontResolver';
import {resolveLyricsHierarchyForDisplay} from '../synchronization/lyricsHierarchyResolver';
import {lyricsPlaybackSynchronizer} from '../synchronization/lyricsPlaybackSynchronizer';
import {computeSyncState} from '../synchronization/syncEngine';
import {
  buildChatConversation,
  ChatBubbleDescriptor,
  findNextChatBoundaryMs,
  formatChatDayTimeStamp,
  formatMusicSourceLabel,
  formatPlaybackMmSs,
  getRevealedWordCount,
  resolveBubbleWords,
} from './chatConversationModel';

interface ChatLyricsViewProps {
  document: LyricsDocument | null;
  syncState: ActiveSyncState;
  styleSettings: LyricsStyleSettings;
  displayMode: LyricsDisplayMode;
  isLoading?: boolean;
  error?: string | null;
  compact?: boolean;
}

const MAX_RENDERED_HISTORY_BUBBLES = 28;

/**
 * Crisp curved Apple Messages / iMessage bottom bubble tail rendered as vector SVG.
 */
const ChatBubbleTail: React.FC<{
  side: 'left' | 'right';
  color: string;
}> = React.memo(({side, color}) => {
  const d =
    side === 'right'
      ? 'M 0 20 L 6 20 C 9.5 20 12.5 19.7 15.6 19.0 C 12.0 17.3 10.2 13.8 10.2 8.8 L 10.2 0 L 0 0 Z'
      : 'M 16 20 L 10 20 C 6.5 20 3.5 19.7 0.4 19.0 C 4.0 17.3 5.8 13.8 5.8 8.8 L 5.8 0 L 16 0 Z';

  return (
    <View
      pointerEvents="none"
      style={[
        styles.tailContainer,
        side === 'right' ? styles.tailRight : styles.tailLeft,
      ]}>
      <Svg width={16} height={20} viewBox="0 0 16 20" fill="none">
        <Path d={d} fill={color} />
      </Svg>
    </View>
  );
});

/**
 * Animated radar / beat locator beacon rendered inside Rich Context Card headers.
 */
const RadarBeaconPulse: React.FC<{accentColor: string}> = React.memo(
  ({accentColor}) => {
    const pulse = useSharedValue(0);

    useEffect(() => {
      pulse.value = 0;
      pulse.value = withRepeat(
        withTiming(1, {duration: 2100, easing: Easing.inOut(Easing.quad)}),
        -1,
        false,
      );
    }, [pulse]);

    const ringStyle = useAnimatedStyle(() => {
      'worklet';
      const p = pulse.value;
      return {
        opacity: Math.max(0, 0.55 * (1 - p)),
        transform: [{scale: 0.55 + p * 1.35}],
      };
    });

    return (
      <View pointerEvents="none" style={styles.radarCenter}>
        <Animated.View
          style={[
            styles.radarPulseRing,
            {borderColor: accentColor, backgroundColor: 'rgba(10, 132, 255, 0.22)'},
            ringStyle,
          ]}
        />
        <View style={[styles.radarOuterDot, {borderColor: '#FFFFFF', backgroundColor: '#0A84FF'}]} />
      </View>
    );
  },
);

/**
 * Individual word token animated cleanly on UI thread with pop-in scale overshoot (`0.78 -> 1.15 -> 1.0`).
 * Supports Word, joined Syllable (no hyphens/boxes), Line, and Phoneme granularities.
 */
interface ChatAnimatedWordProps {
  word: LyricWord;
  wordIndex: number;
  totalWords: number;
  isCurrentWord: boolean;
  isBubblePast: boolean;
  posMs: number;
  displayMode: LyricsDisplayMode;
  fontSize: number;
  fontFamily?: string;
  textColor: string;
  activeTextColor: string;
  upcomingTextColor: string;
  glowColor: string;
}

const ChatAnimatedWord: React.FC<ChatAnimatedWordProps> = React.memo(
  ({
    word,
    wordIndex,
    totalWords,
    isCurrentWord,
    isBubblePast,
    posMs,
    displayMode,
    fontSize,
    fontFamily,
    textColor,
    activeTextColor,
    upcomingTextColor,
    glowColor,
  }) => {
    const startSettled = isBubblePast || displayMode === 'line';
    const reveal = useSharedValue(startSettled ? 1 : 0);

    const wordDurMs = Math.max(80, word.endTimeMs - word.startTimeMs);
    const enterDurMs = Math.min(240, Math.max(115, Math.round(wordDurMs * 0.58)));

    useEffect(() => {
      if (startSettled) {
        reveal.value = 1;
        return;
      }
      reveal.value = withTiming(1, {
        duration: enterDurMs,
        easing: Easing.inOut(Easing.quad),
      });
    }, [startSettled, enterDurMs, reveal]);

    const animatedWordStyle = useAnimatedStyle(() => {
      'worklet';
      const p = reveal.value;
      const inv = 1 - p;
      const easeOut = 1 - inv * inv;
      const popOvershoot = Math.sin(Math.PI * p) * 0.16;
      const scale = startSettled ? 1 : 0.78 + 0.22 * easeOut + popOvershoot;
      const opacity = startSettled ? 1 : Math.min(1, p * 2.35);
      const translateY = startSettled ? 0 : 6 * inv * inv;

      return {
        opacity,
        transform: [{translateY}, {scale}],
      };
    });

    const trailingSpace = wordIndex < totalWords - 1 ? ' ' : '';
    const lineHeight = Math.round(fontSize * 1.28);

    // Joined natural syllable mode (zero hyphens, zero per-syllable boxes)
    if (
      displayMode === 'syllable' &&
      !isBubblePast &&
      word.syllables &&
      word.syllables.length > 1
    ) {
      return (
        <Animated.View style={[styles.wordInlineWrapper, animatedWordStyle]}>
          <Text
            style={[
              styles.wordText,
              {
                fontSize,
                lineHeight,
                fontFamily,
              },
            ]}>
            {word.syllables.map((syl, sIdx) => {
              const isSylActive =
                posMs >= syl.startTimeMs && posMs < syl.endTimeMs;
              const isSylCompleted = posMs >= syl.endTimeMs;
              const color = isSylActive
                ? activeTextColor
                : isSylCompleted
                ? textColor
                : upcomingTextColor;
              return (
                <Text
                  key={syl.id ?? `${wordIndex}-s-${sIdx}`}
                  style={{
                    color,
                    fontWeight: isSylActive ? '800' : '700',
                    textShadowColor: isSylActive ? glowColor : 'transparent',
                    textShadowRadius: isSylActive ? 7 : 0,
                  }}>
                  {syl.text}
                </Text>
              );
            })}
            {trailingSpace ? <Text>{trailingSpace}</Text> : null}
          </Text>
        </Animated.View>
      );
    }

    const highlightNow = !isBubblePast && isCurrentWord && displayMode !== 'line';

    return (
      <Animated.View style={[styles.wordInlineWrapper, animatedWordStyle]}>
        <Text
          style={[
            styles.wordText,
            {
              fontSize,
              lineHeight,
              fontFamily,
              color: highlightNow ? activeTextColor : textColor,
              fontWeight: highlightNow ? '800' : '600',
              textShadowColor: highlightNow ? glowColor : 'transparent',
              textShadowRadius: highlightNow ? 8 : 0,
            },
          ]}>
          {word.text}
          {trailingSpace}
        </Text>
      </Animated.View>
    );
  },
);

/**
 * Smooth entrance animation for each arriving bubble container & IPA phoneme sub-detail.
 */
interface ChatBubbleRowProps {
  descriptor: ChatBubbleDescriptor;
  isActive: boolean;
  isPast: boolean;
  isAgedOut: boolean;
  isPlain: boolean;
  posMs: number;
  displayMode: LyricsDisplayMode;
  styleSettings: LyricsStyleSettings;
  fontSize: number;
  fontFamily?: string;
  compact: boolean;
  isLightTheme: boolean;
  accentColor: string;
  sourceAppLabel: string;
  albumOrArtistLabel: string;
  providerLabel: string;
  artworkUri?: string | null;
  audioRouteLabel: string;
  syncLevelLabel: string;
  activeTextColor: string;
  upcomingTextColor: string;
  glowColor: string;
  onActiveBubbleLayout?: (lineIndex: number, height: number) => void;
}

const ChatBubbleRow: React.FC<ChatBubbleRowProps> = React.memo(
  ({
    descriptor,
    isActive,
    isPast,
    isAgedOut,
    isPlain,
    posMs,
    displayMode,
    styleSettings,
    fontSize,
    fontFamily,
    compact,
    isLightTheme,
    accentColor,
    sourceAppLabel,
    albumOrArtistLabel,
    providerLabel,
    artworkUri,
    audioRouteLabel,
    syncLevelLabel,
    activeTextColor,
    upcomingTextColor,
    glowColor,
    onActiveBubbleLayout,
  }) => {
    const gradId = useId().replace(/[^a-zA-Z0-9_]/g, '_');
    const rowEnter = useSharedValue(isPast || isPlain ? 1 : 0);
    const bubbleDim = useSharedValue(isAgedOut ? 0.52 : 1);

    useEffect(() => {
      if (isPast || isPlain) {
        rowEnter.value = 1;
        return;
      }
      rowEnter.value = withTiming(1, {
        duration: 240,
        easing: Easing.inOut(Easing.quad),
      });
    }, [isPast, isPlain, rowEnter]);

    useEffect(() => {
      bubbleDim.value = withTiming(isAgedOut ? 0.52 : 1, {
        duration: 260,
        easing: Easing.inOut(Easing.quad),
      });
    }, [isAgedOut, bubbleDim]);

    const rowAnimatedStyle = useAnimatedStyle(() => {
      'worklet';
      const p = rowEnter.value;
      const inv = 1 - p;
      const scale = 0.92 + 0.08 * (1 - inv * inv);
      return {
        opacity: Math.min(1, p * 1.6) * bubbleDim.value,
        transform: [{translateY: 14 * inv * inv}, {scale}],
      };
    });

    const words = useMemo(() => resolveBubbleWords(descriptor.line), [descriptor.line]);
    const revealedCount = useMemo(
      () =>
        getRevealedWordCount(words, posMs, displayMode, isPast, isPlain),
      [words, posMs, displayMode, isPast, isPlain],
    );
    const visibleWords = useMemo(
      () => words.slice(0, revealedCount),
      [words, revealedCount],
    );

    const isOutgoing = descriptor.kind === 'outgoing';
    const isRichCard = descriptor.kind === 'rich_card';

    const bubbleBg = isRichCard
      ? isLightTheme
        ? '#FFFFFF'
        : '#1B1C20'
      : isOutgoing
      ? '#0A84FF'
      : isLightTheme
      ? '#E5E5EA'
      : '#262629';

    const settledTextColor =
      isOutgoing || !isLightTheme ? '#FFFFFF' : '#111827';
    const activeHighlightColor = isOutgoing
      ? '#FFFFFF'
      : activeTextColor;
    const secondaryColor = isLightTheme ? '#4B5563' : '#9CA3AF';
    const cardBorderColor = isLightTheme
      ? 'rgba(15, 23, 42, 0.10)'
      : 'rgba(255, 255, 255, 0.09)';

    const spacingBottom = descriptor.isLastInGroup
      ? compact
        ? 10
        : 14
      : compact
      ? 4
      : 6;

    // Collect IPA phoneme stream when in PHONEME mode
    const phonemeTokens = useMemo(() => {
      if (displayMode !== 'phoneme' || isPast) return [];
      const out: Array<{key: string; symbol: string; active: boolean; done: boolean}> = [];
      for (let wIdx = 0; wIdx < visibleWords.length; wIdx += 1) {
        const w = visibleWords[wIdx]!;
        if (!w.syllables) continue;
        for (let sIdx = 0; sIdx < w.syllables.length; sIdx += 1) {
          const syl = w.syllables[sIdx]!;
          if (!syl.phonemes) continue;
          for (let pIdx = 0; pIdx < syl.phonemes.length; pIdx += 1) {
            const ph = syl.phonemes[pIdx]!;
            const active = posMs >= ph.startTimeMs && posMs < ph.endTimeMs;
            const done = posMs >= ph.endTimeMs;
            out.push({
              key: ph.id ?? `${wIdx}-${sIdx}-${pIdx}`,
              symbol: ph.ipa || ph.symbol,
              active,
              done,
            });
          }
        }
      }
      return out.slice(-14);
    }, [displayMode, isPast, visibleWords, posMs]);

    const handleRowLayout = useCallback(
      (e: {nativeEvent: {layout: {height: number}}}) => {
        if (isActive && onActiveBubbleLayout) {
          onActiveBubbleLayout(descriptor.lineIndex, e.nativeEvent.layout.height);
        }
      },
      [isActive, onActiveBubbleLayout, descriptor.lineIndex],
    );

    const renderedWordsFlow = (
      <View style={styles.wordsFlow}>
        {visibleWords.map((word, wIdx) => {
          const isCurrentWord =
            isActive &&
            displayMode !== 'line' &&
            ((posMs >= word.startTimeMs && posMs < word.endTimeMs) ||
              (wIdx === revealedCount - 1 && posMs >= word.startTimeMs));

          return (
            <ChatAnimatedWord
              key={word.id ?? `${descriptor.lineIndex}-w-${wIdx}`}
              word={word}
              wordIndex={wIdx}
              totalWords={visibleWords.length}
              isCurrentWord={isCurrentWord}
              isBubblePast={isPast}
              posMs={posMs}
              displayMode={displayMode}
              fontSize={isRichCard ? fontSize + 1 : fontSize}
              fontFamily={fontFamily}
              textColor={settledTextColor}
              activeTextColor={activeHighlightColor}
              upcomingTextColor={
                isOutgoing ? 'rgba(255,255,255,0.62)' : upcomingTextColor
              }
              glowColor={glowColor}
            />
          );
        })}
      </View>
    );

    if (isRichCard) {
      const bannerH = compact ? 74 : 118;
      return (
        <Animated.View
          testID={`chat-rich-card-${descriptor.lineIndex}`}
          onLayout={handleRowLayout}
          style={[
            styles.rowWrapper,
            styles.alignLeft,
            {marginBottom: spacingBottom},
            rowAnimatedStyle,
          ]}>
          <View
            style={[
              styles.richCard,
              {
                backgroundColor: bubbleBg,
                borderColor: cardBorderColor,
                maxWidth: compact ? '94%' : '76%',
                width: compact ? '92%' : 368,
              },
            ]}>
            <View style={[styles.richBanner, {height: bannerH}]}>
              {artworkUri ? (
                <Image
                  testID="chat-rich-card-artwork"
                  source={{uri: artworkUri}}
                  style={StyleSheet.absoluteFillObject}
                  resizeMode="cover"
                  blurRadius={2}
                />
              ) : null}
              <Svg
                width="100%"
                height="100%"
                viewBox="0 0 360 120"
                preserveAspectRatio="xMidYMid slice"
                style={StyleSheet.absoluteFillObject}>
                <Defs>
                  <LinearGradient id={`mapWash-${gradId}`} x1="0" y1="0" x2="1" y2="1">
                    <Stop
                      offset="0%"
                      stopColor="#0A1A3A"
                      stopOpacity={artworkUri ? '0.78' : '1'}
                    />
                    <Stop
                      offset="100%"
                      stopColor="#060E20"
                      stopOpacity={artworkUri ? '0.86' : '1'}
                    />
                  </LinearGradient>
                  <RadialGradient id={`nodeGlow-${gradId}`} cx="50%" cy="50%" r="45%">
                    <Stop offset="0%" stopColor="#3B82F6" stopOpacity="0.45" />
                    <Stop offset="100%" stopColor="#0A1A3A" stopOpacity="0" />
                  </RadialGradient>
                </Defs>
                <Rect width="360" height="120" fill={`url(#mapWash-${gradId})`} />
                <Circle cx="180" cy="60" r="65" fill={`url(#nodeGlow-${gradId})`} />
                {/* Stylized vector street grid matching Verci/Apple Maps aesthetic */}
                <Line x1="0" y1="28" x2="360" y2="38" stroke="rgba(148,163,184,0.16)" strokeWidth="1" />
                <Line x1="0" y1="68" x2="360" y2="54" stroke="rgba(148,163,184,0.18)" strokeWidth="1.2" />
                <Line x1="0" y1="98" x2="360" y2="88" stroke="rgba(148,163,184,0.14)" strokeWidth="1" />
                <Line x1="65" y1="0" x2="90" y2="120" stroke="rgba(148,163,184,0.15)" strokeWidth="1" />
                <Line x1="175" y1="0" x2="160" y2="120" stroke="rgba(148,163,184,0.18)" strokeWidth="1.2" />
                <Line x1="275" y1="0" x2="292" y2="120" stroke="rgba(148,163,184,0.15)" strokeWidth="1" />
                {/* Glowing blue route trail */}
                <Path
                  d="M 22 68 Q 92 40 144 64 T 268 48 L 320 62"
                  stroke="rgba(59,130,246,0.38)"
                  strokeWidth="9"
                  strokeLinecap="round"
                  fill="none"
                />
                <Path
                  d="M 22 68 Q 92 40 144 64 T 268 48 L 320 62"
                  stroke="#3B82F6"
                  strokeWidth="4"
                  strokeLinecap="round"
                  fill="none"
                />
                {/* Route start endpoint pin */}
                <Circle cx="268" cy="48" r="6" fill="#EF4444" stroke="#FFFFFF" strokeWidth="2" />
              </Svg>

              <RadarBeaconPulse accentColor={accentColor} />

              <View style={styles.richBannerTopRight}>
                <Text style={styles.richPillText}>
                  {syncLevelLabel} · {descriptor.timestampLabel}
                </Text>
              </View>
              <View style={styles.richBannerBottomLeft}>
                <Text style={styles.richBrandText}>♫ {sourceAppLabel}</Text>
              </View>
            </View>

            <View style={[styles.richCardBody, compact && styles.richCardBodyCompact]}>
              {renderedWordsFlow}

              {styleSettings.showTranslation && descriptor.line.translation ? (
                <Text style={[styles.subCaptionText, {color: secondaryColor}]}>
                  {descriptor.line.translation}
                </Text>
              ) : null}

              <View style={styles.richFooterRow}>
                <View style={[styles.richFooterDot, {backgroundColor: '#3B82F6'}]} />
                <Text
                  style={[styles.richFooterText, {color: secondaryColor}]}
                  numberOfLines={1}>
                  {albumOrArtistLabel} · {providerLabel}
                  {audioRouteLabel ? ` · ${audioRouteLabel}` : ''}
                </Text>
              </View>
            </View>
          </View>
        </Animated.View>
      );
    }

    return (
      <Animated.View
        testID={`chat-bubble-${descriptor.kind}-${descriptor.lineIndex}`}
        onLayout={handleRowLayout}
        style={[
          styles.rowWrapper,
          isOutgoing ? styles.alignRight : styles.alignLeft,
          {marginBottom: spacingBottom},
          rowAnimatedStyle,
        ]}>
        <View
          style={[
            styles.bubbleContainer,
            {
              backgroundColor: bubbleBg,
              maxWidth: compact ? '86%' : '74%',
              borderBottomRightRadius:
                isOutgoing && descriptor.isLastInGroup ? 6 : 19,
              borderBottomLeftRadius:
                !isOutgoing && descriptor.isLastInGroup ? 6 : 19,
              paddingHorizontal: compact ? 12 : 16,
              paddingVertical: compact ? 8 : 11,
            },
          ]}>
          {descriptor.isLastInGroup ? (
            <ChatBubbleTail side={descriptor.side} color={bubbleBg} />
          ) : null}

          {renderedWordsFlow}

          {phonemeTokens.length > 0 ? (
            <Text style={styles.phonemeRowText}>
              {phonemeTokens.map((ph, idx) => (
                <Text
                  key={ph.key}
                  style={{
                    color: ph.active
                      ? '#FFFFFF'
                      : ph.done
                      ? 'rgba(255,255,255,0.82)'
                      : 'rgba(255,255,255,0.45)',
                    fontWeight: ph.active ? '800' : '600',
                  }}>
                  /{ph.symbol}/{idx < phonemeTokens.length - 1 ? ' ' : ''}
                </Text>
              ))}
            </Text>
          ) : null}

          {styleSettings.showRomanized && descriptor.line.romanized ? (
            <Text
              style={[
                styles.subCaptionText,
                {color: isOutgoing ? 'rgba(255,255,255,0.78)' : secondaryColor},
              ]}>
              {descriptor.line.romanized}
            </Text>
          ) : null}

          {styleSettings.showTranslation && descriptor.line.translation ? (
            <Text
              style={[
                styles.subCaptionText,
                {color: isOutgoing ? 'rgba(255,255,255,0.82)' : secondaryColor},
              ]}>
              {descriptor.line.translation}
            </Text>
          ) : null}
        </View>

        {isOutgoing && descriptor.isLastInGroup && isPast ? (
          <Text style={[styles.receiptText, {color: secondaryColor}]}>
            Delivered · {descriptor.timestampLabel}
          </Text>
        ) : null}
      </Animated.View>
    );
  },
);

/**
 * Animated iMessage typing indicator bubble (`• • •`) displayed cleanly
 * between vocal phrases or before the opening lyric line arrives.
 */
const ChatTypingIndicatorBubble: React.FC<{
  side: 'left' | 'right';
  isLightTheme: boolean;
}> = React.memo(({side, isLightTheme}) => {
  const wave = useSharedValue(0);

  useEffect(() => {
    wave.value = 0;
    wave.value = withRepeat(
      withTiming(1, {duration: 1100, easing: Easing.inOut(Easing.quad)}),
      -1,
      true,
    );
  }, [wave]);

  const dot0 = useAnimatedStyle(() => {
    'worklet';
    return {
      opacity: 0.4 + 0.6 * Math.abs(Math.sin(wave.value * Math.PI)),
      transform: [{translateY: -2.2 * Math.sin(wave.value * Math.PI)}],
    };
  });
  const dot1 = useAnimatedStyle(() => {
    'worklet';
    const v = Math.sin((wave.value + 0.25) * Math.PI);
    return {
      opacity: 0.4 + 0.6 * Math.abs(v),
      transform: [{translateY: -2.2 * Math.abs(v)}],
    };
  });
  const dot2 = useAnimatedStyle(() => {
    'worklet';
    const v = Math.sin((wave.value + 0.5) * Math.PI);
    return {
      opacity: 0.4 + 0.6 * Math.abs(v),
      transform: [{translateY: -2.2 * Math.abs(v)}],
    };
  });

  const isOutgoing = side === 'right';
  const bubbleColor = isOutgoing
    ? '#0A84FF'
    : isLightTheme
    ? '#E5E5EA'
    : '#262629';
  const dotColor = isOutgoing || !isLightTheme ? '#D1D5DB' : '#6B7280';

  return (
    <View
      testID="chat-typing-indicator"
      style={[
        styles.rowWrapper,
        isOutgoing ? styles.alignRight : styles.alignLeft,
        {marginBottom: 10},
      ]}>
      <View
        style={[
          styles.typingBubble,
          {
            backgroundColor: bubbleColor,
            borderBottomLeftRadius: isOutgoing ? 18 : 6,
            borderBottomRightRadius: isOutgoing ? 6 : 18,
          },
        ]}>
        <ChatBubbleTail side={side} color={bubbleColor} />
        <Animated.View style={[styles.typingDot, {backgroundColor: dotColor}, dot0]} />
        <Animated.View style={[styles.typingDot, {backgroundColor: dotColor}, dot1]} />
        <Animated.View style={[styles.typingDot, {backgroundColor: dotColor}, dot2]} />
      </View>
    </View>
  );
});

/**
 * DashLock Chat Lyrics Style — Ultra-smooth iMessage-inspired synchronized lyrics
 * with alternating left/right bubbles, curved SVG tails, Rich Track Context Cards,
 * Reanimated UI-thread pop-in word reveals, and real-time audio/provider detailing.
 */
export const ChatLyricsView: React.FC<ChatLyricsViewProps> = ({
  document,
  syncState,
  styleSettings,
  displayMode,
  isLoading,
  error,
  compact = false,
}) => {
  const theme = useTheme();
  const insets = useSafeInsets();
  const isLightTheme = theme.mode === 'light';
  const session = useMusicStore(s => s.session);
  const audioOutput = useSystemStore(s => s.audioOutput);
  const visualEffects = useSettingsStore(s => s.visualEffects);
  const lyricsSyncOffsetMs = useSettingsStore(s => s.lyricsSyncOffsetMs);
  const storeLastPositionMs = useLyricsStore(s => s.lastPositionMs);

  const scrollRef = useRef<ScrollView>(null);
  const scrollRafRef = useRef<number | null>(null);
  const [boundaryTick, setBoundaryTick] = useState(0);
  const [dayTimeHeader] = useState(() => formatChatDayTimeStamp());
  const topFadeId = useId().replace(/[^a-zA-Z0-9_]/g, '_');

  const resolved = useMemo(
    () => resolveLyricsHierarchyForDisplay(document, displayMode),
    [document, displayMode],
  );
  const activeDoc = resolved.resolvedDoc;
  const isPlain = activeDoc?.syncLevel === 'plain';

  const nowMs = session?.isPlaying ? Date.now() : 0;
  void boundaryTick;

  let effectivePosMs = storeLastPositionMs;
  if (session) {
    effectivePosMs = lyricsPlaybackSynchronizer.computeCurrentPositionMs(
      {
        positionMs: session.positionMs,
        isPlaying: session.isPlaying,
        playbackSpeed: session.playbackSpeed,
        updatedAt: session.updatedAt,
        syncOffsetMs: lyricsSyncOffsetMs,
      },
      session.isPlaying ? nowMs : session.updatedAt,
    );
  } else if (
    activeDoc &&
    storeLastPositionMs === 0 &&
    syncState.lineIndex >= 0
  ) {
    const line = activeDoc.lines[syncState.lineIndex];
    const word = line?.words?.[syncState.wordIndex];
    if (word) {
      effectivePosMs =
        word.startTimeMs +
        Math.max(0, word.endTimeMs - word.startTimeMs) * syncState.wordProgress;
    } else if (line) {
      effectivePosMs = line.startTimeMs;
    }
  }

  const liveSync = useMemo(() => {
    if (!activeDoc) return syncState;
    return computeSyncState(activeDoc, effectivePosMs);
  }, [activeDoc, effectivePosMs, syncState]);

  const effectiveLineIdx =
    !session && storeLastPositionMs === 0 && syncState.lineIndex >= 0
      ? syncState.lineIndex
      : liveSync.lineIndex;

  const conversation = useMemo(
    () => (activeDoc ? buildChatConversation(activeDoc) : []),
    [activeDoc],
  );

  // Schedule exact boundary wakeups so words/syllables/bubbles enter on exact beat
  useEffect(() => {
    if (!session?.isPlaying || !activeDoc || isPlain) return;
    const nextMs = findNextChatBoundaryMs(
      activeDoc,
      effectivePosMs,
      liveSync,
      displayMode,
    );
    if (nextMs === null) return;
    const speed = session.playbackSpeed > 0 ? session.playbackSpeed : 1;
    const waitMs = Math.max(
      14,
      Math.min(1200, Math.round((nextMs - effectivePosMs) / speed) + 3),
    );
    const timer = setTimeout(() => setBoundaryTick(t => t + 1), waitMs);
    return () => clearTimeout(timer);
  }, [
    session?.isPlaying,
    session?.playbackSpeed,
    activeDoc,
    isPlain,
    effectivePosMs,
    liveSync,
    displayMode,
  ]);

  const scrollToBottomSmooth = useCallback(() => {
    if (scrollRafRef.current !== null) {
      cancelAnimationFrame(scrollRafRef.current);
    }
    scrollRafRef.current = requestAnimationFrame(() => {
      scrollRafRef.current = null;
      scrollRef.current?.scrollToEnd({animated: true});
    });
  }, []);

  useEffect(() => {
    return () => {
      if (scrollRafRef.current !== null) {
        cancelAnimationFrame(scrollRafRef.current);
        scrollRafRef.current = null;
      }
    };
  }, []);

  const lastTrackedLineRef = useRef(-999);
  useEffect(() => {
    if (effectiveLineIdx !== lastTrackedLineRef.current) {
      lastTrackedLineRef.current = effectiveLineIdx;
      scrollToBottomSmooth();
    }
  }, [effectiveLineIdx, scrollToBottomSmooth]);

  const handleActiveBubbleLayout = useCallback(() => {
    scrollToBottomSmooth();
  }, [scrollToBottomSmooth]);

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
          {error || 'Detecting song… Play music to view Chat lyrics'}
        </Text>
      </View>
    );
  }

  const visibleCount = isPlain
    ? conversation.length
    : effectiveLineIdx >= 0
    ? Math.min(conversation.length, effectiveLineIdx + 1)
    : 0;
  const windowStart = isPlain
    ? 0
    : Math.max(0, visibleCount - MAX_RENDERED_HISTORY_BUBBLES);
  const renderedBubbles = conversation.slice(windowStart, visibleCount);

  // Determine whether an instrumental gap typing bubble should appear
  const currentBubbleLine =
    effectiveLineIdx >= 0 ? activeDoc.lines[effectiveLineIdx] : undefined;
  const nextBubbleDescriptor =
    visibleCount < conversation.length ? conversation[visibleCount] : undefined;
  const showGapTyping =
    !isPlain &&
    Boolean(session?.isPlaying) &&
    Boolean(nextBubbleDescriptor) &&
    (effectiveLineIdx < 0 ||
      (currentBubbleLine !== undefined &&
        effectivePosMs >= currentBubbleLine.endTimeMs + 40 &&
        nextBubbleDescriptor!.line.startTimeMs - effectivePosMs > 180));

  const resolvedColors = resolveLyricsColorsForMode(
    styleSettings,
    displayMode,
    isLightTheme,
    true,
  );

  const fontSize = compact
    ? Math.max(15, Math.min(20, styleSettings.fontSize - 8))
    : Math.max(18, Math.min(25, styleSettings.fontSize - 4));

  const sourceAppLabel = formatMusicSourceLabel(
    session?.packageName,
    activeDoc.provider,
  );
  const albumOrArtistLabel =
    session?.album || activeDoc.album || session?.artist || activeDoc.artist || 'Unknown Track';
  const providerLabel = activeDoc.provider ? activeDoc.provider.toUpperCase() : 'DASHLOCK';
  const audioRouteLabel = audioOutput.bluetoothCodec
    ? `${audioOutput.deviceName} · ${audioOutput.bluetoothCodec}`
    : audioOutput.deviceName || '';
  const syncLevelLabel = displayMode.toUpperCase();

  const hasExternalBgEffect =
    visualEffects.enabled && visualEffects.effectType !== 'none';
  const canvasBg = isLightTheme
    ? '#F2F2F7'
    : hasExternalBgEffect
    ? 'transparent'
    : '#000000';
  const fadeMaskColor = isLightTheme ? '#F2F2F7' : '#000000';

  return (
    <View
      testID="chat-lyrics-view"
      style={[styles.container, {backgroundColor: canvasBg}]}>
      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: compact ? 14 : Math.max(96, insets.top + 80),
            paddingBottom: compact ? 22 : Math.max(44, insets.bottom + 24),
            paddingLeft: compact ? 14 : Math.max(28, insets.left + 16),
            paddingRight: compact ? 14 : Math.max(28, insets.right + 16),
          },
        ]}
        onContentSizeChange={scrollToBottomSmooth}
        showsVerticalScrollIndicator={false}>
        {/* Top Conversation Timestamp & Real Session Header Card */}
        <View style={[styles.chatHeaderBlock, compact && styles.chatHeaderCompact]}>
          <Text
            style={[
              styles.dayStampText,
              {color: isLightTheme ? '#6B7280' : '#8E8E93'},
            ]}>
            {dayTimeHeader} · {sourceAppLabel}
          </Text>
          {!compact ? (
            <View
              testID="chat-session-detail-pill"
              style={[
                styles.contactPill,
                {
                  backgroundColor: isLightTheme
                    ? 'rgba(0,0,0,0.06)'
                    : 'rgba(255,255,255,0.07)',
                  borderColor: isLightTheme
                    ? 'rgba(0,0,0,0.08)'
                    : 'rgba(255,255,255,0.08)',
                },
              ]}>
              {session?.artworkUri ? (
                <Image
                  source={{uri: session.artworkUri}}
                  style={styles.contactAvatar}
                />
              ) : (
                <View style={styles.contactAvatarFallback}>
                  <Text style={styles.contactAvatarGlyph}>♫</Text>
                </View>
              )}
              <View style={styles.contactMetaCol}>
                <Text
                  style={[
                    styles.contactTitle,
                    {color: isLightTheme ? '#111827' : '#F9FAFB'},
                  ]}
                  numberOfLines={1}>
                  {session?.title || activeDoc.title} — {session?.artist || activeDoc.artist}
                </Text>
                <Text
                  style={[
                    styles.contactSub,
                    {color: isLightTheme ? '#4B5563' : '#9CA3AF'},
                  ]}
                  numberOfLines={1}>
                  {syncLevelLabel} SYNC · {providerLabel}
                  {audioRouteLabel ? ` · ${audioRouteLabel}` : ''}
                </Text>
              </View>
            </View>
          ) : null}
        </View>

        {renderedBubbles.map((desc, listIdx) => {
          const isActive = !isPlain && desc.lineIndex === effectiveLineIdx;
          const isPast = isPlain || desc.lineIndex < effectiveLineIdx;
          const isAgedOut =
            !isPlain &&
            effectiveLineIdx >= 0 &&
            desc.lineIndex <= effectiveLineIdx - 4;
          const bubbleFontFamily = resolveLyricsFontFamily(
            styleSettings.fontFamily,
            desc.line.text,
            activeDoc.language,
          );

          return (
            <ChatBubbleRow
              key={`${desc.line.id ?? desc.lineIndex}-${desc.line.startTimeMs}`}
              descriptor={desc}
              isActive={isActive}
              isPast={isPast}
              isAgedOut={isAgedOut}
              isPlain={isPlain}
              posMs={effectivePosMs}
              displayMode={displayMode}
              styleSettings={styleSettings}
              fontSize={fontSize}
              fontFamily={bubbleFontFamily}
              compact={compact}
              isLightTheme={isLightTheme}
              accentColor={theme.accent}
              sourceAppLabel={sourceAppLabel}
              albumOrArtistLabel={albumOrArtistLabel}
              providerLabel={providerLabel}
              artworkUri={session?.artworkUri}
              audioRouteLabel={audioOutput.bluetoothCodec || audioOutput.deviceName || ''}
              syncLevelLabel={`${syncLevelLabel} SYNC`}
              activeTextColor={resolvedColors.activeColor}
              upcomingTextColor={resolvedColors.upcomingColor}
              glowColor={resolvedColors.glowColor}
              onActiveBubbleLayout={
                listIdx === renderedBubbles.length - 1 ? handleActiveBubbleLayout : undefined
              }
            />
          );
        })}

        {showGapTyping && nextBubbleDescriptor ? (
          <ChatTypingIndicatorBubble
            side={nextBubbleDescriptor.side}
            isLightTheme={isLightTheme}
          />
        ) : null}

        {visibleCount === 0 && !showGapTyping ? (
          <View style={styles.readyIntroBox}>
            <ChatTypingIndicatorBubble side="left" isLightTheme={isLightTheme} />
            <Text style={[styles.readySubText, {color: theme.textMuted}]}>
              Waiting for vocal entry ({formatPlaybackMmSs(activeDoc.lines[0]?.startTimeMs ?? 0)})
            </Text>
          </View>
        ) : null}
      </ScrollView>

      {/* Top soft fade vignette matching Verci scrolling fade */}
      <View
        pointerEvents="none"
        style={[styles.topFadeMask, {height: compact ? 24 : 74}]}>
        <Svg width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id={`topFade-${topFadeId}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={fadeMaskColor} stopOpacity="0.96" />
              <Stop offset="58%" stopColor={fadeMaskColor} stopOpacity="0.58" />
              <Stop offset="100%" stopColor={fadeMaskColor} stopOpacity="0" />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#topFade-${topFadeId})`} />
        </Svg>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    position: 'relative',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'flex-end',
  },
  chatHeaderBlock: {
    alignItems: 'center',
    marginBottom: 16,
    gap: 8,
  },
  chatHeaderCompact: {
    marginBottom: 8,
    gap: 4,
  },
  dayStampText: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  contactPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: '88%',
  },
  contactAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  contactAvatarFallback: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#0A84FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactAvatarGlyph: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  contactMetaCol: {
    flexShrink: 1,
  },
  contactTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  contactSub: {
    fontSize: 10,
    fontWeight: '600',
  },
  rowWrapper: {
    width: '100%',
  },
  alignLeft: {
    alignItems: 'flex-start',
  },
  alignRight: {
    alignItems: 'flex-end',
  },
  bubbleContainer: {
    borderRadius: 19,
    position: 'relative',
  },
  tailContainer: {
    position: 'absolute',
    bottom: 0,
    width: 16,
    height: 20,
  },
  tailRight: {
    right: -6,
  },
  tailLeft: {
    left: -6,
  },
  wordsFlow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
  },
  wordInlineWrapper: {
    flexDirection: 'row',
    alignItems: 'baseline',
    maxWidth: '100%',
  },
  wordText: {
    letterSpacing: -0.2,
  },
  phonemeRowText: {
    marginTop: 5,
    fontSize: 11,
    letterSpacing: 0.4,
  },
  subCaptionText: {
    marginTop: 5,
    fontSize: 12,
    fontWeight: '500',
  },
  receiptText: {
    marginTop: 3,
    marginRight: 4,
    fontSize: 10,
    fontWeight: '600',
  },
  richCard: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  richBanner: {
    width: '100%',
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#0A1A3A',
  },
  radarCenter: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radarPulseRing: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
  },
  radarOuterDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 3,
  },
  richBannerTopRight: {
    position: 'absolute',
    top: 8,
    right: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.52)',
  },
  richPillText: {
    color: '#E5E7EB',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  richBannerBottomLeft: {
    position: 'absolute',
    bottom: 8,
    left: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  richBrandText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  richCardBody: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 12,
    gap: 6,
  },
  richCardBodyCompact: {
    paddingHorizontal: 12,
    paddingTop: 9,
    paddingBottom: 9,
    gap: 4,
  },
  richFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  richFooterDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  richFooterText: {
    fontSize: 11,
    fontWeight: '600',
    flexShrink: 1,
  },
  typingBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 18,
    position: 'relative',
  },
  typingDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  readyIntroBox: {
    alignItems: 'flex-start',
    gap: 6,
  },
  readySubText: {
    fontSize: 11,
    fontWeight: '600',
    marginLeft: 4,
  },
  topFadeMask: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 5,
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
});
