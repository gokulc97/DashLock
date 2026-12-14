import React, {useEffect} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {RootStackParamList} from '@/app/navigation/types';
import {useSettingsStore} from '@/app/store/useSettingsStore';
import {useStandByStore} from '@/app/store/useStandByStore';
import {useTheme} from '@/core/theme/ThemeContext';
import {spacing} from '@/core/theme/tokens';
import {BatteryBadge} from '@/features/battery/components/BatteryBadge';
import {DashboardRenderer} from '@/features/dashboard/components/DashboardRenderer';
import {DashLockNative} from '@/native/android/DashLockNative';
import {BurnInShiftContainer} from '../components/BurnInShiftContainer';

type Props = NativeStackScreenProps<RootStackParamList, 'StandByDashboard'>;

export const StandByDashboardScreen: React.FC<Props> = ({navigation}) => {
  const theme = useTheme();
  const keepScreenAwake = useSettingsStore(s => s.keepScreenAwake);
  const burnInProtection = useSettingsStore(s => s.burnInProtection);
  const deactivate = useStandByStore(s => s.deactivate);

  useEffect(() => {
    DashLockNative.setKeepScreenAwake(keepScreenAwake).catch(() => {});
    return () => {
      DashLockNative.setKeepScreenAwake(false).catch(() => {});
    };
  }, [keepScreenAwake]);

  const handleExit = () => {
    deactivate();
    navigation.goBack();
  };

  return (
    <View style={[styles.container, {backgroundColor: theme.background}]}>
      <BurnInShiftContainer enabled={burnInProtection} style={styles.inner}>
        <View style={styles.topBar}>
          <Pressable onPress={handleExit} style={styles.exitBtn}>
            <Text style={[styles.exitText, {color: theme.textSecondary}]}>✕ Exit StandBy</Text>
          </Pressable>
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
  container: {flex: 1, padding: spacing.md},
  inner: {flex: 1, gap: 12},
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  exitBtn: {paddingVertical: 6, paddingHorizontal: 8},
  exitText: {fontSize: 13, fontWeight: '700'},
  topRight: {flexDirection: 'row', alignItems: 'center', gap: 16},
  actionLink: {fontSize: 13, fontWeight: '700'},
});
