import React, {useEffect, useState} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {useSystemStore} from '@/app/store/useSystemStore';
import {useTheme} from '@/core/theme/ThemeContext';
import {radii, spacing} from '@/core/theme/tokens';
import {lyricsCacheRepository} from '@/database/repositories/LyricsCacheRepository';
import {DashLockNative} from '@/native/android/DashLockNative';

export const AboutDiagnosticsScreen: React.FC = () => {
  const theme = useTheme();
  const system = useSystemStore();
  const diag = system.diagnostics;
  const setDiagnostics = useSystemStore(s => s.setDiagnostics);
  const [cacheCount, setCacheCount] = useState(() => lyricsCacheRepository.count());

  const refreshDiagnostics = async () => {
    const next = await DashLockNative.getStandByDiagnostics();
    setDiagnostics(next);
  };

  useEffect(() => {
    refreshDiagnostics().catch(() => {});
  }, []);

  const handleClearCache = () => {
    lyricsCacheRepository.clearAll();
    setCacheCount(0);
  };

  return (
    <ScrollView
      style={[styles.container, {backgroundColor: theme.background}]}
      contentContainerStyle={styles.content}>
      <Text style={[styles.heading, {color: theme.textPrimary}]}>StandBy & Sensor Diagnostics</Text>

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
        <DiagRow label="State Machine" value={diag?.managerState ?? 'UNKNOWN'} />
        <DiagRow label="Decision / Reason" value={diag?.rejectionReason ?? '—'} />
        <DiagRow
          label="Charging"
          value={`${system.charging.isCharging ? 'Yes' : 'No'} (${system.charging.chargingType})`}
        />
        <DiagRow
          label="Placement"
          value={
            diag
              ? `${diag.placement.classification} (${diag.placement.rotationDegrees}°)`
              : system.orientation.physicalState
          }
        />
        <DiagRow
          label="Stability Confidence"
          value={diag ? `${Math.round(diag.placement.confidence * 100)}%` : '—'}
        />
        <DiagRow
          label="Gyro RMS / Accel Var"
          value={
            diag
              ? `${diag.placement.angularVelocityRms.toFixed(3)} rad/s · ${diag.placement.linearAccelVariance.toFixed(3)}`
              : '—'
          }
        />
        <DiagRow label="Keyguard / Lock" value={diag?.screenLock.lockStateLabel ?? '—'} />
        <DiagRow
          label="Notification Listener"
          value={system.permissions.listenerConnected ? 'Connected' : 'Disconnected'}
        />
        <DiagRow
          label="Audio Output"
          value={`${system.audioOutput.deviceName} (${system.audioOutput.category})`}
        />
        <DiagRow label="Cached Lyrics" value={`${cacheCount} tracks`} />
      </View>

      <Pressable
        onPress={refreshDiagnostics}
        style={[styles.btn, {backgroundColor: theme.accent, borderColor: theme.accent}]}>
        <Text style={{color: '#FFFFFF', fontWeight: '800'}}>Refresh Live Sensor Snapshot</Text>
      </Pressable>

      {diag && diag.recentLogs.length > 0 && (
        <View style={[styles.card, {backgroundColor: theme.surface, borderColor: theme.cardBorder}]}>
          <Text style={[styles.logTitle, {color: theme.textMuted}]}>RECENT STATE TRANSITIONS</Text>
          {diag.recentLogs.slice(-12).reverse().map((line, i) => (
            <Text key={i} style={{color: theme.textSecondary, fontSize: 11, fontFamily: 'monospace'}}>
              {line}
            </Text>
          ))}
        </View>
      )}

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
      <Text
        numberOfLines={2}
        style={{color: theme.textPrimary, fontSize: 13, fontWeight: '700', flexShrink: 1, textAlign: 'right', marginLeft: 12}}>
        {value}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1},
  content: {padding: spacing.lg, paddingTop: 42, gap: 14},
  heading: {fontSize: 24, fontWeight: '900'},
  card: {borderWidth: 1, borderRadius: radii.md, padding: spacing.md, gap: 10},
  row: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  logTitle: {fontSize: 11, fontWeight: '800', letterSpacing: 1.1},
  btn: {borderWidth: 1, borderRadius: radii.pill, paddingVertical: 14, alignItems: 'center'},
});
