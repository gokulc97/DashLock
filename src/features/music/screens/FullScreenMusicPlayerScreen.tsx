import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {RootStackParamList} from '@/app/navigation/types';
import {useLyricsStore} from '@/app/store/useLyricsStore';
import {useMusicStore} from '@/app/store/useMusicStore';
import {useTheme} from '@/core/theme/ThemeContext';
import {spacing} from '@/core/theme/tokens';
import {formatDurationMs} from '@/core/utils/formatTime';
import {ArtworkCard} from '../components/ArtworkCard';
import {AudioOutputBadge} from '../components/AudioOutputBadge';
import {AudioQualityPanel} from '../components/AudioQualityPanel';
import {MusicInfoPanel} from '../components/MusicInfoPanel';
import {PlaybackControls} from '../components/PlaybackControls';

type Props = NativeStackScreenProps<RootStackParamList, 'FullScreenMusicPlayer'>;

export const FullScreenMusicPlayerScreen: React.FC<Props> = ({navigation}) => {
  const theme = useTheme();
  const session = useMusicStore(s => s.session);
  const positionMs = useMusicStore(s => s.interpolatedPositionMs);
  const sendAction = useMusicStore(s => s.sendAction);
  const lyrics = useLyricsStore(s => s.document);

  const progress =
    session && session.durationMs > 0 ? Math.min(1, positionMs / session.durationMs) : 0;

  return (
    <View style={[styles.container, {backgroundColor: theme.background}]}>
      <View style={styles.topBar}>
        <Pressable onPress={() => navigation.goBack()}>
          <Text style={[styles.navText, {color: theme.textSecondary}]}>← Back</Text>
        </Pressable>
        <Pressable onPress={() => navigation.navigate('FullScreenLyrics')}>
          <Text style={[styles.navText, {color: theme.accent}]}>Lyrics →</Text>
        </Pressable>
      </View>

      <View style={styles.body}>
        <ArtworkCard
          artworkUri={session?.artworkUri ?? null}
          size={200}
          title={session?.title}
          glowColor={session?.isPlaying ? session.artworkAccentColor : null}
        />
        <View style={styles.rightCol}>
          <Text style={[styles.appName, {color: session?.brandColor ?? theme.accent}]}>
            {session ? session.displayAppName.toUpperCase() : 'NO ACTIVE SESSION'}
          </Text>
          <Text style={[styles.title, {color: theme.textPrimary}]} numberOfLines={2}>
            {session?.title || 'Play music in Spotify or Apple Music'}
          </Text>
          <Text style={[styles.artist, {color: theme.textSecondary}]} numberOfLines={1}>
            {session?.artist || 'Waiting for MediaSession…'}
          </Text>
          <AudioOutputBadge />

          <View style={styles.progressWrap}>
            <View style={[styles.track, {backgroundColor: theme.surfaceElevated}]}>
              <View style={[styles.fill, {width: `${progress * 100}%`, backgroundColor: theme.accent}]} />
            </View>
            <View style={styles.timeRow}>
              <Text style={[styles.time, {color: theme.textMuted}]}>{formatDurationMs(positionMs)}</Text>
              <Text style={[styles.time, {color: theme.textMuted}]}>
                {formatDurationMs(session?.durationMs ?? 0)}
              </Text>
            </View>
          </View>

          <PlaybackControls session={session} onAction={a => sendAction(a)} />
          <AudioQualityPanel defaultExpanded />
          <MusicInfoPanel session={session} lyrics={lyrics} />
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, padding: spacing.lg},
  topBar: {flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16},
  navText: {fontSize: 15, fontWeight: '700'},
  body: {flex: 1, flexDirection: 'row', alignItems: 'center', gap: 28, flexWrap: 'wrap'},
  rightCol: {flex: 1, minWidth: 260, gap: 12},
  appName: {fontSize: 12, fontWeight: '800', letterSpacing: 1.4},
  title: {fontSize: 28, fontWeight: '900'},
  artist: {fontSize: 17, fontWeight: '600'},
  progressWrap: {gap: 6, marginVertical: 4},
  track: {height: 5, borderRadius: 99, overflow: 'hidden'},
  fill: {height: '100%'},
  timeRow: {flexDirection: 'row', justifyContent: 'space-between'},
  time: {fontSize: 12, fontVariant: ['tabular-nums']},
});
