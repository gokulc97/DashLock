import React, {useState} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {useSystemStore} from '@/app/store/useSystemStore';
import {useTheme} from '@/core/theme/ThemeContext';
import {radii, spacing} from '@/core/theme/tokens';
import {lyricsCacheRepository} from '@/database/repositories/LyricsCacheRepository';
import {DashLockNative} from '@/native/android/DashLockNative';

export const AboutDiagnosticsScreen: React.FC = () => {
  const theme = useTheme();
  const system = useSystemStore();
  const [cacheCount, setCacheCount] = useState(() => lyricsCacheRepository.count());

  const handleClearCache = () => {
    lyricsCacheRepository.clearAll();
    setCacheCount(0);
  };

  return (
    <ScrollView
      style={[styles.container, {backgroundColor: theme.background}]}
      contentContainerStyle={styles.content}>
      <Text style={[styles.heading, {color: theme.textPrimary}]}>About & Diagnostics</Text>

      <View style={[styles.card, {backgroundColor: theme.surface, borderColor: theme.cardBorder}]}>
        <DiagRow label="App Version" value="1.0.0" />
        <DiagRow
          label="Native Bridge"
          value={DashLockNative.isNativeAvailable ? 'Android Kotlin' : 'Mock Dev Adapter'}
        />
        <DiagRow
          label="Background Service"
          value={system.isBackgroundServiceRunning ? 'Running' : 'Stopped'}
        />
        <DiagRow
          label="Notification Listener"
          value={system.permissions.listenerConnected ? 'Connected' : 'Disconnected'}
        />
        <DiagRow
          label="Charging"
          value={`${system.charging.isCharging ? 'Yes' : 'No'} (${system.charging.chargingType})`}
        />
        <DiagRow
          label="Physical Orientation"
          value={`${system.orientation.physicalState} (${system.orientation.rotationDegrees}°)`}
        />
        <DiagRow
          label="Audio Output"
          value={`${system.audioOutput.deviceName} (${system.audioOutput.category})`}
        />
        <DiagRow label="Cached Lyrics" value={`${cacheCount} tracks`} />
      </View>

      <Pressable
        onPress={handleClearCache}
        style={[styles.btn, {backgroundColor: theme.surfaceElevated, borderColor: theme.danger}]}>
        <Text style={{color: theme.danger, fontWeight: '800'}}>Clear Offline Lyrics Cache</Text>
      </Pressable>
    </ScrollView>
  );
};

const DiagRow: React.FC<{label: string; value: string}> = ({label, value}) => {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      <Text style={{color: theme.textSecondary, fontSize: 13}}>{label}</Text>
      <Text style={{color: theme.textPrimary, fontSize: 13, fontWeight: '700'}}>{value}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1},
  content: {padding: spacing.lg, paddingTop: 42, gap: 14},
  heading: {fontSize: 24, fontWeight: '900'},
  card: {borderWidth: 1, borderRadius: radii.md, padding: spacing.md, gap: 12},
  row: {flexDirection: 'row', justifyContent: 'space-between'},
  btn: {borderWidth: 1, borderRadius: radii.pill, paddingVertical: 14, alignItems: 'center'},
});
