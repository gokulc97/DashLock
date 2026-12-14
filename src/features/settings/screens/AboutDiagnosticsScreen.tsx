import React, {useEffect, useState} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {useLyricsStore} from '@/app/store/useLyricsStore';
import {useMusicStore} from '@/app/store/useMusicStore';
import {useStandByStore} from '@/app/store/useStandByStore';
import {useSystemStore} from '@/app/store/useSystemStore';
import {useTheme} from '@/core/theme/ThemeContext';
import {radii, spacing} from '@/core/theme/tokens';
import {lyricsCacheRepository} from '@/database/repositories/LyricsCacheRepository';
import {DashLockNative} from '@/native/android/DashLockNative';

export const AboutDiagnosticsScreen: React.FC = () => {
  const theme = useTheme();
  const system = useSystemStore();
  const music = useMusicStore(s => s.session);
  const lyricsDoc = useLyricsStore(s => s.document);
  const lyricsStatus = useLyricsStore(s => s.searchStatus);
  const candidatesChecked = useLyricsStore(s => s.candidatesChecked);
  const activationSource = useStandByStore(s => s.activationSource);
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
      <Text style={[styles.heading, {color: theme.textPrimary}]}>Developer Diagnostics</Text>

      <Text style={[styles.section, {color: theme.textMuted}]}>STANDBY DIAGNOSTICS</Text>
      <View style={[styles.card, {backgroundColor: theme.surface, borderColor: theme.cardBorder}]}>
        <DiagRow
          label="Native Bridge"
          value={DashLockNative.isNativeAvailable ? 'Android Kotlin' : 'Mock Dev Adapter'}
        />
        <DiagRow
          label="Background Service"
          value={system.isBackgroundServiceRunning ? 'Running' : 'Stopped'}
        />
        <DiagRow label="State Machine" value={diag?.managerState ?? 'UNKNOWN'} />
        <DiagRow label="Activation Source" value={activationSource} />
        <DiagRow label="Decision / Reason" value={diag?.rejectionReason ?? '—'} />
        <DiagRow
          label="Charging"
          value={`${system.charging.isCharging ? 'Yes' : 'No'} (${system.charging.chargingType})`}
        />
        <DiagRow
          label="Physical Placement"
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
      </View>

      <Text style={[styles.section, {color: theme.textMuted}]}>MUSIC & LYRICS DIAGNOSTICS</Text>
      <View style={[styles.card, {backgroundColor: theme.surface, borderColor: theme.cardBorder}]}>
        <DiagRow label="Active Music App" value={music?.displayAppName ?? 'None'} />
        <DiagRow label="Track" value={music ? `${music.title} — ${music.artist}` : 'None'} />
        <DiagRow
          label="Artwork URI"
          value={music?.artworkUri ? music.artworkUri.slice(0, 36) : 'Unavailable'}
        />
        <DiagRow label="Lyrics Search Status" value={lyricsStatus} />
        <DiagRow label="Provider Results Checked" value={String(candidatesChecked)} />
        <DiagRow label="Selected Provider" value={lyricsDoc?.provider ?? 'None'} />
        <DiagRow
          label="Match Confidence"
          value={lyricsDoc ? `${Math.round(lyricsDoc.confidence * 100)}%` : '—'}
        />
        <DiagRow label="Sync Type" value={lyricsDoc?.syncLevel ?? '—'} />
        <DiagRow label="Cached Lyrics" value={`${cacheCount} tracks`} />
      </View>

      <Text style={[styles.section, {color: theme.textMuted}]}>AUDIO OUTPUT DIAGNOSTICS</Text>
      <View style={[styles.card, {backgroundColor: theme.surface, borderColor: theme.cardBorder}]}>
        <DiagRow label="Output Device" value={system.audioOutput.deviceName} />
        <DiagRow label="Category" value={system.audioOutput.category} />
        <DiagRow label="Connection" value={system.audioOutput.connectionType ?? '—'} />
        <DiagRow
          label="Bluetooth Codec"
          value={
            system.audioOutput.bluetoothCodec
              ? `${system.audioOutput.bluetoothCodec} (${system.audioOutput.codecStateLabel ?? 'Negotiated'})`
              : 'N/A'
          }
        />
        <DiagRow
          label="Sample Rate / Bits"
          value={`${system.audioOutput.sampleRateHz ? `${system.audioOutput.sampleRateHz} Hz` : '—'} · ${system.audioOutput.bitsPerSample ? `${system.audioOutput.bitsPerSample}-bit` : '—'}`}
        />
        <DiagRow
          label="Transfer Info"
          value={system.audioOutput.transferBitrateNote ?? 'Unavailable'}
        />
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
        style={{
          color: theme.textPrimary,
          fontSize: 13,
          fontWeight: '700',
          flexShrink: 1,
          textAlign: 'right',
          marginLeft: 12,
        }}>
        {value}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1},
  content: {padding: spacing.lg, paddingTop: 42, gap: 12},
  heading: {fontSize: 24, fontWeight: '900'},
  section: {fontSize: 11, fontWeight: '800', letterSpacing: 1.2, marginTop: 6},
  card: {borderWidth: 1, borderRadius: radii.md, padding: spacing.md, gap: 10},
  row: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  logTitle: {fontSize: 11, fontWeight: '800', letterSpacing: 1.1},
  btn: {borderWidth: 1, borderRadius: radii.pill, paddingVertical: 14, alignItems: 'center'},
});
