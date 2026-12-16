import React, {useEffect} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {RootStackParamList} from '@/app/navigation/types';
import {useSettingsStore} from '@/app/store/useSettingsStore';
import {useStandByStore} from '@/app/store/useStandByStore';
import {useSafeInsets} from '@/core/hooks/useSafeInsets';
import {useTheme} from '@/core/theme/ThemeContext';
import {spacing} from '@/core/theme/tokens';
import {BatteryBadge} from '@/features/battery/components/BatteryBadge';
import {DashboardRenderer} from '@/features/dashboard/components/DashboardRenderer';
import {AudioOutputBadge} from '@/features/music/components/AudioOutputBadge';
import {DashLockNative} from '@/native/android/DashLockNative';
import {BurnInShiftContainer} from '../components/BurnInShiftContainer';
import {MusicVisualEffectsLayer} from '../components/MusicVisualEffectsLayer';

type Props = NativeStackScreenProps<RootStackParamList, 'StandByDashboard'>;

export const StandByDashboardScreen: React.FC<Props> = ({navigation}) => {
  const theme = useTheme();
  const insets = useSafeInsets();
  const keepScreenAwake = useSettingsStore(s => s.keepScreenAwake);
  const burnInProtection = useSettingsStore(s => s.burnInProtection);
  const activationSource = useStandByStore(s => s.activationSource);
  const deactivate = useStandByStore(s => s.deactivate);

  useEffect(() => {
    // Always force landscape for StandBy regardless of Samsung Auto-Rotate lock
    DashLockNative.setForceLandscape(true).catch(() => {});
    DashLockNative.setStandByVisible(true).catch(() => {});
    DashLockNative.setKeepScreenAwake(keepScreenAwake).catch(() => {});

    return () => {
      DashLockNative.setForceLandscape(false).catch(() => {});
      DashLockNative.setStandByVisible(false).catch(() => {});
      DashLockNative.setKeepScreenAwake(false).catch(() => {});
    };
  }, [keepScreenAwake]);

  const handleExit = () => {
    // Exit StandBy UI while keeping native background & MediaSession monitoring active
    DashLockNative.markStandByExited().catch(() => {});
    deactivate();
    navigation.goBack();
  };

  return (
    <View style={[styles.container, {backgroundColor: theme.background}]}>
      <MusicVisualEffectsLayer variant="ambient" />
      <BurnInShiftContainer
        enabled={burnInProtection}
        style={[
          styles.inner,
          {
            paddingTop: Math.max(spacing.md, insets.top + 4),
            paddingBottom: Math.max(spacing.md, insets.bottom + 4),
            paddingLeft: Math.max(spacing.md, insets.left + 6),
            paddingRight: Math.max(spacing.md, insets.right + 6),
          },
        ]}>
        <View style={styles.topBar}>
          <View style={styles.topLeft}>
            {activationSource === 'Manual' && (
              <Pressable onPress={handleExit} style={styles.exitBtn}>
                <Text style={[styles.exitText, {color: theme.textSecondary}]}>✕ Exit StandBy</Text>
              </Pressable>
            )}
            <AudioOutputBadge />
          </View>
          <View style={styles.topRight}>
            <Pressable onPress={() => navigation.navigate('FullScreenLyrics')}>
              <Text style={[styles.actionLink, {color: theme.accent}]}>Lyrics</Text>
            </Pressable>
            <Pressable onPress={() => navigation.navigate('ThemeStudio')}>
              <Text style={[styles.actionLink, {color: theme.textSecondary}]}>Customize</Text>
            </Pressable>
            <BatteryBadge />
          </View>
        </View>

        <DashboardRenderer
          onOpenMusic={() => navigation.navigate('FullScreenMusicPlayer')}
          onOpenLyrics={() => navigation.navigate('FullScreenLyrics')}
        />
      </BurnInShiftContainer>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, overflow: 'hidden'},
  inner: {flex: 1, gap: 12},
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  topLeft: {flexDirection: 'row', alignItems: 'center', gap: 12},
  exitBtn: {paddingVertical: 6, paddingHorizontal: 8},
  exitText: {fontSize: 13, fontWeight: '700'},
  topRight: {flexDirection: 'row', alignItems: 'center', gap: 16},
  actionLink: {fontSize: 13, fontWeight: '700'},
});
