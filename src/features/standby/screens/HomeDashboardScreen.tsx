import React from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {RootStackParamList} from '@/app/navigation/types';
import {useMusicStore} from '@/app/store/useMusicStore';
import {useSettingsStore} from '@/app/store/useSettingsStore';
import {useStandByStore} from '@/app/store/useStandByStore';
import {useSystemStore} from '@/app/store/useSystemStore';
import {useSafeInsets} from '@/core/hooks/useSafeInsets';
import {useTheme} from '@/core/theme/ThemeContext';
import {radii, spacing} from '@/core/theme/tokens';
import {BatteryBadge} from '@/features/battery/components/BatteryBadge';
import {mockBridge} from '@/native/android/DashLockNative';

type Props = NativeStackScreenProps<RootStackParamList, 'HomeDashboard'>;

export const HomeDashboardScreen: React.FC<Props> = ({navigation}) => {
  const theme = useTheme();
  const insets = useSafeInsets();
  const session = useMusicStore(s => s.session);
  const profiles = useSettingsStore(s => s.profiles);
  const activeProfileId = useSettingsStore(s => s.activeProfileId);
  const selectProfile = useSettingsStore(s => s.selectProfile);
  const permissions = useSystemStore(s => s.permissions);

  const simulateDemoSession = () => {
    mockBridge.emitMusicSession({
      sessionId: 'demo-spotify-1',
      packageName: 'com.spotify.music',
      appName: 'Spotify',
      title: 'Midnight City',
      artist: 'M83',
      album: "Hurry Up, We're Dreaming",
      artworkUri: null,
      durationMs: 243_000,
      positionMs: 18_500,
      isPlaying: true,
      playbackState: 'playing',
      playbackSpeed: 1,
      canPlay: true,
      canPause: true,
      canSkipNext: true,
      canSkipPrevious: true,
      canSeek: true,
      updatedAt: Date.now(),
    });
  };

  const navItems: Array<{label: string; route: keyof RootStackParamList}> = [
    {label: 'Full Music Player', route: 'FullScreenMusicPlayer'},
    {label: 'Full Lyrics', route: 'FullScreenLyrics'},
    {label: 'Search Lyrics', route: 'LyricsSearch'},
    {label: 'Lyrics Library', route: 'LyricsLibrary'},
    {label: 'Create Lyrics', route: 'CreateLyrics'},
    {label: 'Lyrics Details', route: 'LyricsDetails'},
    {label: 'Lyrics Studio', route: 'LyricsAnimationStudio'},
    {label: 'Theme Studio', route: 'ThemeStudio'},
    {label: 'Widgets', route: 'WidgetCustomization'},
    {label: 'Layout Editor', route: 'DashboardLayoutEditor'},
    {label: 'Music Sources', route: 'MusicSources'},
    {label: 'Weather', route: 'WeatherSettings'},
    {label: 'Permissions', route: 'PermissionSetup'},
    {label: 'Settings', route: 'GeneralSettings'},
    {label: 'Diagnostics', route: 'AboutDiagnostics'},
  ];

  return (
    <ScrollView
      style={[styles.container, {backgroundColor: theme.background}]}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: Math.max(40, insets.top + 12),
          paddingBottom: Math.max(spacing.lg, insets.bottom + 16),
          paddingLeft: Math.max(spacing.lg, insets.left + spacing.md),
          paddingRight: Math.max(spacing.lg, insets.right + spacing.md),
        },
      ]}>
      <View style={styles.header}>
        <View>
          <Text style={[styles.brand, {color: theme.textPrimary}]}>DashLock</Text>
          <Text style={[styles.sub, {color: theme.textSecondary}]}>
            Smart StandBy Control Center
          </Text>
        </View>
        <BatteryBadge />
      </View>

      {!permissions.notificationListener && (
        <Pressable
          onPress={() => navigation.navigate('PermissionSetup')}
          style={[styles.banner, {backgroundColor: theme.surfaceElevated, borderColor: theme.warning}]}>
          <Text style={[styles.bannerTitle, {color: theme.warning}]}>
            Notification Access Not Enabled
          </Text>
          <Text style={[styles.bannerSub, {color: theme.textSecondary}]}>
            Tap here to grant Notification Listener access for live Spotify/Apple Music detection.
          </Text>
        </Pressable>
      )}

      <Pressable
        onPress={() => {
          useStandByStore.getState().activate('manual_enter', 'Manual');
          navigation.navigate('StandByDashboard');
        }}
        style={[styles.launchBtn, {backgroundColor: theme.accent, borderRadius: radii.lg}]}>
        <Text style={styles.launchTitle}>Enter StandBy Mode</Text>
        <Text style={styles.launchSub}>
          {session ? `Playing: ${session.title} · ${session.artist}` : 'Launch full-screen dashboard'}
        </Text>
      </Pressable>

      <Pressable
        onPress={simulateDemoSession}
        style={[styles.demoBtn, {backgroundColor: theme.surface, borderColor: theme.cardBorder}]}>
        <Text style={[styles.demoText, {color: theme.textSecondary}]}>
          Simulate MediaSession (Dev / No-Spotify Test)
        </Text>
      </Pressable>

      <Text style={[styles.sectionTitle, {color: theme.textMuted}]}>STANDBY PROFILES</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.profileRow}>
        {profiles.map(p => {
          const active = p.id === activeProfileId;
          return (
            <Pressable
              key={p.id}
              onPress={() => selectProfile(p.id)}
              style={[
                styles.profileChip,
                {
                  backgroundColor: active ? theme.accent : theme.surface,
                  borderColor: active ? theme.accent : theme.cardBorder,
                },
              ]}>
              <Text style={{color: active ? '#FFFFFF' : theme.textPrimary, fontWeight: '700'}}>
                {p.name}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <Text style={[styles.sectionTitle, {color: theme.textMuted}]}>STUDIO & SETTINGS</Text>
      <View style={styles.grid}>
        {navItems.map(item => (
          <Pressable
            key={item.route}
            onPress={() => navigation.navigate(item.route as never)}
            style={[styles.gridItem, {backgroundColor: theme.surface, borderColor: theme.cardBorder}]}>
            <Text style={[styles.gridLabel, {color: theme.textPrimary}]}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1},
  content: {padding: spacing.lg, paddingTop: 40, gap: 16},
  header: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  brand: {fontSize: 28, fontWeight: '900'},
  sub: {fontSize: 13},
  banner: {borderWidth: 1, borderRadius: radii.md, padding: spacing.md, gap: 4},
  bannerTitle: {fontSize: 14, fontWeight: '800'},
  bannerSub: {fontSize: 12},
  launchBtn: {padding: spacing.lg, gap: 4},
  launchTitle: {color: '#FFFFFF', fontSize: 20, fontWeight: '900'},
  launchSub: {color: 'rgba(255,255,255,0.85)', fontSize: 13, fontWeight: '600'},
  demoBtn: {
    borderWidth: 1,
    borderRadius: radii.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  demoText: {fontSize: 13, fontWeight: '700'},
  sectionTitle: {fontSize: 11, fontWeight: '800', letterSpacing: 1.2, marginTop: 4},
  profileRow: {flexGrow: 0},
  profileChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radii.pill,
    borderWidth: 1,
    marginRight: 10,
  },
  grid: {flexDirection: 'row', flexWrap: 'wrap', gap: 10},
  gridItem: {
    width: '48%',
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  gridLabel: {fontSize: 14, fontWeight: '700'},
});
