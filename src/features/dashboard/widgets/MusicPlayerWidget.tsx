import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {useMusicStore} from '@/app/store/useMusicStore';
import {useTheme} from '@/core/theme/ThemeContext';
import {radii, spacing} from '@/core/theme/tokens';
import {formatDurationMs} from '@/core/utils/formatTime';
import {ArtworkCard} from '@/features/music/components/ArtworkCard';
import {AudioOutputBadge} from '@/features/music/components/AudioOutputBadge';
import {PlaybackControls} from '@/features/music/components/PlaybackControls';

interface MusicPlayerWidgetProps {
  onOpenFullScreen?: () => void;
  onOpenLyrics?: () => void;
}

export const MusicPlayerWidget: React.FC<MusicPlayerWidgetProps> = ({
  onOpenFullScreen,
  onOpenLyrics,
}) => {
  const theme = useTheme();
  const session = useMusicStore(s => s.session);
  const positionMs = useMusicStore(s => s.interpolatedPositionMs);
  const sendAction = useMusicStore(s => s.sendAction);

  const progress =
    session && session.durationMs > 0
      ? Math.min(1, Math.max(0, positionMs / session.durationMs))
      : 0;

  return (
    <Pressable
      onPress={onOpenFullScreen}
      style={[
        styles.card,
        {
          backgroundColor: theme.surface,
          borderColor: theme.cardBorder,
          borderRadius: radii.lg,
        },
      ]}>
      {!session ? (
        <View style={styles.empty}>
          <Text style={[styles.emptyTitle, {color: theme.textPrimary}]}>No Active Music</Text>
          <Text style={[styles.emptySub, {color: theme.textSecondary}]}>
            Play Spotify, Apple Music, or YouTube Music
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.topRow}>
            <ArtworkCard
              artworkUri={session.artworkUri}
              size={86}
              title={session.title}
              glowColor={session.isPlaying ? session.artworkAccentColor : null}
            />
            <View style={styles.meta}>
              <Text style={[styles.appBadge, {color: session.brandColor}]} numberOfLines={1}>
                {session.displayAppName.toUpperCase()}
              </Text>
              <Text style={[styles.title, {color: theme.textPrimary}]} numberOfLines={2}>
                {session.title}
              </Text>
              <Text style={[styles.artist, {color: theme.textSecondary}]} numberOfLines={1}>
                {session.artist}
              </Text>
              <AudioOutputBadge />
            </View>
          </View>

          <View style={styles.progressSection}>
            <View style={[styles.track, {backgroundColor: theme.surfaceElevated}]}>
              <View
                style={[
                  styles.fill,
                  {width: `${progress * 100}%`, backgroundColor: theme.accent},
                ]}
              />
            </View>
            <View style={styles.timeRow}>
              <Text style={[styles.timeText, {color: theme.textMuted}]}>
                {formatDurationMs(positionMs)}
              </Text>
              <Text style={[styles.timeText, {color: theme.textMuted}]}>
                {formatDurationMs(session.durationMs)}
              </Text>
            </View>
          </View>

          <View style={styles.controlsRow}>
            <PlaybackControls session={session} onAction={a => sendAction(a)} compact />
            {onOpenLyrics && (
              <Pressable
                onPress={onOpenLyrics}
                style={[styles.lyricsChip, {backgroundColor: theme.surfaceElevated}]}>
                <Text style={[styles.lyricsChipText, {color: theme.accent}]}>Lyrics</Text>
              </Pressable>
            )}
          </View>
        </>
      )}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderWidth: 1,
    padding: spacing.md,
    justifyContent: 'space-between',
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  meta: {
    flex: 1,
    gap: 3,
  },
  appBadge: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
  },
  artist: {
    fontSize: 14,
    fontWeight: '500',
  },
  progressSection: {
    gap: 6,
    marginTop: 10,
  },
  track: {
    height: 4,
    borderRadius: 99,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 99,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timeText: {
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  lyricsChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 99,
  },
  lyricsChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
