import React from 'react';
import {Pressable, ScrollView, StyleSheet, Switch, Text, View} from 'react-native';
import {useSettingsStore} from '@/app/store/useSettingsStore';
import {useTheme} from '@/core/theme/ThemeContext';
import {radii, spacing} from '@/core/theme/tokens';
import {OnMusicStopBehavior, StandByActivationMode} from '@/core/types';

const MODES: Array<{id: StandByActivationMode; label: string}> = [
  {id: 'charging_and_landscape', label: 'Charger + Landscape'},
  {id: 'charging_only', label: 'Charging Only'},
  {id: 'landscape_only', label: 'Landscape Only'},
  {id: 'manual', label: 'Manual Only'},
];

const STOP_BEHAVIORS: Array<{id: OnMusicStopBehavior; label: string}> = [
  {id: 'return_to_clock', label: 'Return to Clock'},
  {id: 'continue_lyrics', label: 'Keep Lyrics'},
  {id: 'switch_to_weather', label: 'Switch to Weather'},
  {id: 'stay_last', label: 'Stay on Dashboard'},
];

export const GeneralSettingsScreen: React.FC = () => {
  const theme = useTheme();
  const s = useSettingsStore();

  return (
    <ScrollView
      style={[styles.container, {backgroundColor: theme.background}]}
      contentContainerStyle={styles.content}>
      <Text style={[styles.heading, {color: theme.textPrimary}]}>StandBy & System Settings</Text>

      <Text style={[styles.section, {color: theme.textMuted}]}>STANDBY & BACKGROUND MONITORING</Text>
      <View style={[styles.card, {backgroundColor: theme.surface, borderColor: theme.cardBorder}]}>
        <ToggleRow
          label="Enable Smart StandBy"
          value={s.standByEnabled}
          onChange={v => s.updateSettings({standByEnabled: v})}
        />
        <ToggleRow
          label="Background StandBy Service (Works When Closed)"
          value={s.foregroundServiceEnabled}
          onChange={v => s.updateSettings({foregroundServiceEnabled: v})}
        />
        <ToggleRow
          label="Only Activate When Screen Is Locked"
          value={s.requireLockScreen}
          onChange={v => s.updateSettings({requireLockScreen: v})}
        />
        <ToggleRow
          label="Exit / Suspend StandBy When Picked Up"
          value={s.exitOnPickup}
          onChange={v => s.updateSettings({exitOnPickup: v})}
        />
        <ToggleRow
          label="Keep Screen Awake in StandBy"
          value={s.keepScreenAwake}
          onChange={v => s.updateSettings({keepScreenAwake: v})}
        />
        <ToggleRow
          label="AMOLED Burn-In Protection"
          value={s.burnInProtection}
          onChange={v => s.updateSettings({burnInProtection: v})}
        />
        <View style={styles.row}>
          <Text style={{color: theme.textPrimary, fontWeight: '700', flex: 1}}>
            Orientation Stability: {(s.stabilityDurationMs / 1000).toFixed(1)}s
          </Text>
          <View style={styles.stepGroup}>
            <Pressable
              onPress={() =>
                s.updateSettings({stabilityDurationMs: Math.max(500, s.stabilityDurationMs - 500)})
              }
              style={[styles.stepBtn, {backgroundColor: theme.surfaceElevated}]}>
              <Text style={{color: theme.textPrimary, fontWeight: '800'}}>-</Text>
            </Pressable>
            <Pressable
              onPress={() =>
                s.updateSettings({stabilityDurationMs: Math.min(5000, s.stabilityDurationMs + 500)})
              }
              style={[styles.stepBtn, {backgroundColor: theme.surfaceElevated}]}>
              <Text style={{color: theme.textPrimary, fontWeight: '800'}}>+</Text>
            </Pressable>
          </View>
        </View>
        <View style={styles.row}>
          <Text style={{color: theme.textPrimary, fontWeight: '700', flex: 1}}>
            Movement Sensitivity: {s.movementSensitivity.toUpperCase()}
          </Text>
          <View style={styles.stepGroup}>
            {(['low', 'medium', 'high'] as const).map(lvl => (
              <Pressable
                key={lvl}
                onPress={() => s.updateSettings({movementSensitivity: lvl})}
                style={[
                  styles.stepBtn,
                  {
                    backgroundColor:
                      s.movementSensitivity === lvl ? theme.accent : theme.surfaceElevated,
                  },
                ]}>
                <Text
                  style={{
                    color: s.movementSensitivity === lvl ? '#FFFFFF' : theme.textPrimary,
                    fontWeight: '800',
                    fontSize: 12,
                  }}>
                  {lvl.toUpperCase()}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>

      <Text style={[styles.section, {color: theme.textMuted}]}>MUSIC, LYRICS & AUDIO OUTPUT</Text>
      <View style={[styles.card, {backgroundColor: theme.surface, borderColor: theme.cardBorder}]}>
        <ToggleRow
          label="Automatic Lyrics Discovery"
          value={s.autoLyricsSearch}
          onChange={v => s.updateSettings({autoLyricsSearch: v})}
        />
        <ToggleRow
          label="Show Audio Output Device Indicator"
          value={s.showAudioOutputIndicator}
          onChange={v => s.updateSettings({showAudioOutputIndicator: v})}
        />
        <View style={styles.row}>
          <Text style={{color: theme.textPrimary, fontWeight: '700', flex: 1}}>
            Lyrics Sync Offset: {s.lyricsSyncOffsetMs >= 0 ? `+${s.lyricsSyncOffsetMs}` : s.lyricsSyncOffsetMs}ms
          </Text>
          <View style={styles.stepGroup}>
            <Pressable
              onPress={() => s.updateSettings({lyricsSyncOffsetMs: s.lyricsSyncOffsetMs - 200})}
              style={[styles.stepBtn, {backgroundColor: theme.surfaceElevated}]}>
              <Text style={{color: theme.textPrimary, fontWeight: '800'}}>-200</Text>
            </Pressable>
            <Pressable
              onPress={() => s.updateSettings({lyricsSyncOffsetMs: s.lyricsSyncOffsetMs + 200})}
              style={[styles.stepBtn, {backgroundColor: theme.surfaceElevated}]}>
              <Text style={{color: theme.textPrimary, fontWeight: '800'}}>+200</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <Text style={[styles.section, {color: theme.textMuted}]}>CLOCK & PERFORMANCE</Text>
      <View style={[styles.card, {backgroundColor: theme.surface, borderColor: theme.cardBorder}]}>
        <ToggleRow
          label="Show Seconds on Clock"
          value={s.showSeconds}
          onChange={v => s.updateSettings({showSeconds: v})}
        />
        <ToggleRow
          label="24-Hour Clock"
          value={s.use24Hour}
          onChange={v => s.updateSettings({use24Hour: v})}
        />
        <ToggleRow
          label="Low-Power Mode (Disable Visual Effects)"
          value={s.lowPowerMode}
          onChange={v => s.updateSettings({lowPowerMode: v})}
        />
        <ToggleRow
          label="Disable Effects on Battery Saver"
          value={s.disableEffectsOnBatterySaver}
          onChange={v => s.updateSettings({disableEffectsOnBatterySaver: v})}
        />
      </View>

      <Text style={[styles.section, {color: theme.textMuted}]}>ACTIVATION TRIGGER</Text>
      <View style={styles.wrap}>
        {MODES.map(m => {
          const active = s.activationMode === m.id;
          return (
            <Pressable
              key={m.id}
              onPress={() => s.updateSettings({activationMode: m.id})}
              style={[
                styles.chip,
                {backgroundColor: active ? theme.accent : theme.surface, borderColor: theme.cardBorder},
              ]}>
              <Text style={{color: active ? '#FFFFFF' : theme.textPrimary, fontWeight: '700'}}>
                {m.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={[styles.section, {color: theme.textMuted}]}>WHEN MUSIC STOPS</Text>
      <View style={styles.wrap}>
        {STOP_BEHAVIORS.map(b => {
          const active = s.onMusicStopBehavior === b.id;
          return (
            <Pressable
              key={b.id}
              onPress={() => s.updateSettings({onMusicStopBehavior: b.id})}
              style={[
                styles.chip,
                {backgroundColor: active ? theme.accent : theme.surface, borderColor: theme.cardBorder},
              ]}>
              <Text style={{color: active ? '#FFFFFF' : theme.textPrimary, fontWeight: '700'}}>
                {b.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
};

const ToggleRow: React.FC<{label: string; value: boolean; onChange: (v: boolean) => void}> = ({
  label,
  value,
  onChange,
}) => {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      <Text style={{color: theme.textPrimary, fontWeight: '700', flex: 1}}>{label}</Text>
      <Switch value={value} onValueChange={onChange} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1},
  content: {padding: spacing.lg, paddingTop: 42, gap: 14},
  heading: {fontSize: 24, fontWeight: '900'},
  section: {fontSize: 11, fontWeight: '800', letterSpacing: 1.2, marginTop: 6},
  card: {borderWidth: 1, borderRadius: radii.md, padding: spacing.md, gap: 14},
  row: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  stepGroup: {flexDirection: 'row', gap: 8},
  stepBtn: {paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8},
  wrap: {flexDirection: 'row', flexWrap: 'wrap', gap: 10},
  chip: {borderWidth: 1, borderRadius: radii.pill, paddingHorizontal: 14, paddingVertical: 10},
});
