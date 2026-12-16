import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import Animated, {useAnimatedStyle, withTiming} from 'react-native-reanimated';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {RootStackParamList} from '@/app/navigation/types';
import {useLyricsStore} from '@/app/store/useLyricsStore';
import {useMusicStore} from '@/app/store/useMusicStore';
import {useSettingsStore} from '@/app/store/useSettingsStore';
import {useSafeInsets} from '@/core/hooks/useSafeInsets';
import {useTheme} from '@/core/theme/ThemeContext';
import {EyeIcon} from '@/core/components/LyricsIcons';
import {spacing} from '@/core/theme/tokens';
import {MusicVisualEffectsLayer} from '@/features/standby/components/MusicVisualEffectsLayer';
import {SyncLevelSelector} from '../components/SyncLevelSelector';
import {SynchronizedLyricsView} from '../components/SynchronizedLyricsView';
import {
  cycleNextPresentationStyle,
  getFullScreenStyleLabel,
  normalizeFullScreenStyle,
  switchLyricsDisplayMode,
} from '../synchronization/lyricsModeController';

type Props = NativeStackScreenProps<RootStackParamList, 'FullScreenLyrics'>;

const CONTROLS_HIDE_DELAY_MS = 3000;

export const FullScreenLyricsScreen: React.FC<Props> = ({navigation}) => {
  const theme = useTheme();
  const insets = useSafeInsets();
  const session = useMusicStore(s => s.session);
  const document = useLyricsStore(s => s.document);
  const syncState = useLyricsStore(s => s.syncState);
  const isLoading = useLyricsStore(s => s.isLoading);
  const error = useLyricsStore(s => s.error);
  const lyricsStyle = useSettingsStore(s => s.lyricsStyle);
  const presentation = useSettingsStore(s => s.lyricsPresentation);
  const displayMode = useSettingsStore(s => s.lyricsDisplayMode);
  const updateSettings = useSettingsStore(s => s.updateSettings);

  const [controlsVisible, setControlsVisible] = useState(true);
  const [showInfoTooltip, setShowInfoTooltip] = useState(false);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tooltipTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const effectivePresentation = normalizeFullScreenStyle(presentation);
  const styleLabel = getFullScreenStyleLabel(effectivePresentation);

  const scheduleHide = useCallback(() => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
    }
    hideTimerRef.current = setTimeout(() => {
      setControlsVisible(false);
      hideTimerRef.current = null;
    }, CONTROLS_HIDE_DELAY_MS);
  }, []);

  const handleUserInteraction = useCallback(() => {
    setControlsVisible(true);
    scheduleHide();
  }, [scheduleHide]);

  useEffect(() => {
    scheduleHide();
    return () => {
      if (hideTimerRef.current) {
        clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
      if (tooltipTimerRef.current) {
        clearTimeout(tooltipTimerRef.current);
        tooltipTimerRef.current = null;
      }
    };
  }, [scheduleHide]);

  const controlsAnimatedStyle = useAnimatedStyle(() => ({
    opacity: withTiming(controlsVisible ? 1 : 0, {duration: 240}),
    transform: [{translateY: withTiming(controlsVisible ? 0 : -12, {duration: 240})}],
  }));

  const chromeBackdropColor =
    theme.mode === 'light' ? 'rgba(248, 250, 252, 0.86)' : 'rgba(0, 0, 0, 0.62)';

  const handleCycleStyle = () => {
    handleUserInteraction();
    updateSettings({
      lyricsPresentation: cycleNextPresentationStyle(effectivePresentation),
    });
  };

  return (
    <View
      style={[styles.container, {backgroundColor: theme.background}]}
      onStartShouldSetResponderCapture={() => {
        handleUserInteraction();
        return false;
      }}
      onMoveShouldSetResponderCapture={() => {
        handleUserInteraction();
        return false;
      }}>
      <MusicVisualEffectsLayer variant="fullscreen" />

      <View style={styles.lyricsCanvas}>
        <SynchronizedLyricsView
          document={document}
          syncState={syncState}
          styleSettings={lyricsStyle}
          presentation={effectivePresentation}
          displayMode={displayMode}
          isLoading={isLoading}
          error={error}
        />
      </View>

      <Animated.View
        testID="fullscreen-lyrics-controls"
        pointerEvents={controlsVisible ? 'auto' : 'none'}
        style={[
          styles.controlsOverlay,
          {
            backgroundColor: chromeBackdropColor,
            paddingTop: Math.max(spacing.lg, insets.top + 8),
            paddingLeft: insets.left,
            paddingRight: insets.right,
          },
          controlsAnimatedStyle,
        ]}>
        <View style={styles.header}>
          <Pressable
            onPress={() => {
              handleUserInteraction();
              navigation.goBack();
            }}>
            <Text style={[styles.navBtn, {color: theme.textSecondary}]}>← Back</Text>
          </Pressable>
          <View style={styles.trackMeta}>
            <Text style={[styles.title, {color: theme.textPrimary}]} numberOfLines={1}>
              {session?.title || document?.title || 'Lyrics'}
            </Text>
            <Text style={[styles.artist, {color: theme.textSecondary}]} numberOfLines={1}>
              {session?.artist || document?.artist || ''}
            </Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              onPress={() => {
                handleUserInteraction();
                navigation.navigate('LyricsAnimationStudio');
              }}>
              <Text style={[styles.navBtn, {color: theme.textSecondary}]}>Studio</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                handleUserInteraction();
                navigation.navigate('LyricsSearch');
              }}>
              <Text style={[styles.navBtn, {color: theme.accent}]}>Search</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.modeAndStyleBar}>
          <SyncLevelSelector
            mode={displayMode}
            onChange={nextMode => {
              handleUserInteraction();
              switchLyricsDisplayMode(nextMode);
            }}
          />
          <Text style={[styles.barDivider, {color: theme.textMuted}]}>·</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Lyrics presentation style"
            accessibilityValue={{text: styleLabel}}
            hitSlop={10}
            onPress={handleCycleStyle}
            style={styles.styleTextToggle}>
            <Text style={[styles.styleText, {color: theme.accent}]}>
              {styleLabel}
            </Text>
          </Pressable>
          <Text style={[styles.barDivider, {color: theme.textMuted}]}>·</Text>
          <View style={styles.eyeWrapper}>
            <Pressable
              testID="fullscreen-lyrics-info-eye"
              accessibilityRole="button"
              accessibilityLabel="Lyrics Information"
              accessibilityHint="Opens lyrics metadata, source provider, and conversion details"
              hitSlop={10}
              onPress={() => {
                handleUserInteraction();
                navigation.navigate('LyricsDetails');
              }}
              onLongPress={() => {
                handleUserInteraction();
                setShowInfoTooltip(true);
                if (tooltipTimerRef.current) clearTimeout(tooltipTimerRef.current);
                tooltipTimerRef.current = setTimeout(() => setShowInfoTooltip(false), 1800);
              }}
              style={styles.eyeButton}>
              <EyeIcon size={17} color={theme.textPrimary} />
            </Pressable>
            {showInfoTooltip ? (
              <View
                style={[
                  styles.tooltipBubble,
                  {backgroundColor: theme.surfaceElevated, borderColor: theme.cardBorder},
                ]}>
                <Text style={[styles.tooltipText, {color: theme.textPrimary}]}>
                  Lyrics Information
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  lyricsCanvas: {
    flex: 1,
  },
  controlsOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    paddingTop: spacing.lg,
    paddingBottom: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    gap: 12,
  },
  trackMeta: {flex: 1, alignItems: 'center'},
  title: {fontSize: 16, fontWeight: '800'},
  artist: {fontSize: 12, fontWeight: '600'},
  navBtn: {fontSize: 14, fontWeight: '700'},
  headerActions: {flexDirection: 'row', gap: 12},
  modeAndStyleBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingTop: 6,
    paddingBottom: 2,
  },
  barDivider: {
    fontSize: 12,
    fontWeight: '700',
  },
  styleTextToggle: {
    paddingVertical: 3,
    paddingHorizontal: 2,
  },
  styleText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  eyeWrapper: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyeButton: {
    paddingVertical: 3,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tooltipBubble: {
    position: 'absolute',
    top: 26,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    minWidth: 118,
    alignItems: 'center',
  },
  tooltipText: {
    fontSize: 10,
    fontWeight: '700',
  },
});
