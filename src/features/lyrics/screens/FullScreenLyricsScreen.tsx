import React, {useMemo} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {RootStackParamList} from '@/app/navigation/types';
import {useLyricsStore} from '@/app/store/useLyricsStore';
import {useMusicStore} from '@/app/store/useMusicStore';
import {useSettingsStore} from '@/app/store/useSettingsStore';
import {useTheme} from '@/core/theme/ThemeContext';
import {spacing} from '@/core/theme/tokens';
import {LyricsDisplayMode, LyricsPresentationStyle} from '@/core/types';
import {MusicVisualEffectsLayer} from '@/features/standby/components/MusicVisualEffectsLayer';
import {SyncLevelSelector} from '../components/SyncLevelSelector';
import {SynchronizedLyricsView} from '../components/SynchronizedLyricsView';
import {resolveLyricsHierarchyForDisplay} from '../synchronization/lyricsHierarchyResolver';

type Props = NativeStackScreenProps<RootStackParamList, 'FullScreenLyrics'>;

const STYLES_LIST: Array<{id: LyricsPresentationStyle; label: string}> = [
  {id: 'classic_karaoke', label: 'Karaoke'},
  {id: 'apple_music', label: 'Apple'},
  {id: 'minimal_centered', label: 'Minimal'},
  {id: 'fullscreen_immersive', label: 'Immersive'},
  {id: 'floating', label: 'Word Track'},
];

export const FullScreenLyricsScreen: React.FC<Props> = ({navigation}) => {
  const theme = useTheme();
  const session = useMusicStore(s => s.session);
  const document = useLyricsStore(s => s.document);
  const syncState = useLyricsStore(s => s.syncState);
  const isLoading = useLyricsStore(s => s.isLoading);
  const error = useLyricsStore(s => s.error);
  const lyricsStyle = useSettingsStore(s => s.lyricsStyle);
  const presentation = useSettingsStore(s => s.lyricsPresentation);
  const displayMode = useSettingsStore(s => s.lyricsDisplayMode);
  const updateSettings = useSettingsStore(s => s.updateSettings);

  const resolved = useMemo(
    () => resolveLyricsHierarchyForDisplay(document, displayMode),
    [document, displayMode],
  );

  const handleModeChange = (nextMode: LyricsDisplayMode) => {
    updateSettings({lyricsDisplayMode: nextMode});
    useLyricsStore.getState().recomputeForMode(nextMode);
  };

  return (
    <View style={[styles.container, {backgroundColor: theme.background}]}>
      <MusicVisualEffectsLayer />
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()}>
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
          <Pressable onPress={() => navigation.navigate('LyricsAnimationStudio')}>
            <Text style={[styles.navBtn, {color: theme.textSecondary}]}>Studio</Text>
          </Pressable>
          <Pressable onPress={() => navigation.navigate('LyricsDetails')}>
            <Text style={[styles.navBtn, {color: theme.textSecondary}]}>Info</Text>
          </Pressable>
          <Pressable onPress={() => navigation.navigate('LyricsSearch')}>
            <Text style={[styles.navBtn, {color: theme.accent}]}>Search</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.styleBar}>
        <SyncLevelSelector
          mode={displayMode}
          onChange={handleModeChange}
          isEstimated={resolved.hasEstimatedTimings}
        />
      </View>

      <View style={styles.styleBar}>
        {STYLES_LIST.map(st => {
          const active = presentation === st.id;
          return (
            <Pressable
              key={st.id}
              onPress={() => updateSettings({lyricsPresentation: st.id})}
              style={[
                styles.stylePill,
                {backgroundColor: active ? theme.accent : theme.surfaceElevated},
              ]}>
              <Text style={{color: active ? '#FFFFFF' : theme.textSecondary, fontSize: 12, fontWeight: '700'}}>
                {st.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <SynchronizedLyricsView
        document={document}
        syncState={syncState}
        styleSettings={lyricsStyle}
        presentation={presentation}
        displayMode={displayMode}
        isLoading={isLoading}
        error={error}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, paddingTop: spacing.lg},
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
  styleBar: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    flexWrap: 'wrap',
  },
  stylePill: {paddingHorizontal: 12, paddingVertical: 6, borderRadius: 99},
});
