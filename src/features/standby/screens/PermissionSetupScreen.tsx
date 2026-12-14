import React, {useCallback, useEffect} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {RootStackParamList} from '@/app/navigation/types';
import {useSystemStore} from '@/app/store/useSystemStore';
import {useTheme} from '@/core/theme/ThemeContext';
import {radii, spacing} from '@/core/theme/tokens';
import {permissionService} from '@/services/permissions/permissionService';

type Props = NativeStackScreenProps<RootStackParamList, 'PermissionSetup'>;

export const PermissionSetupScreen: React.FC<Props> = ({navigation}) => {
  const theme = useTheme();
  const perms = useSystemStore(s => s.permissions);
  const setPermissions = useSystemStore(s => s.setPermissions);

  const refresh = useCallback(async () => {
    const status = await permissionService.getStatus();
    setPermissions(status);
  }, [setPermissions]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const rows = [
    {
      title: 'Notification Access (Required for Music)',
      desc: 'Allows MediaSessionManager to detect Spotify, Apple Music, and YouTube Music.',
      granted: perms.notificationListener,
      onPress: () => permissionService.openNotificationListenerSettings(),
    },
    {
      title: 'Post Notifications (Android 13+)',
      desc: 'Allows StandBy quick-launch notification when charging horizontally.',
      granted: perms.postNotifications,
      onPress: async () => {
        await permissionService.requestPostNotificationsPermission();
        refresh();
      },
    },
    {
      title: 'Battery Optimization Exemption (Optional)',
      desc: 'Helps keep charging & orientation detection responsive overnight.',
      granted: perms.batteryOptimizationExempt,
      onPress: () => permissionService.openBatteryOptimizationSettings(),
    },
    {
      title: 'Display Over Other Apps (Optional)',
      desc: 'Enables automatic StandBy launch on Android 10+ when charging in landscape.',
      granted: perms.overlayPermission,
      onPress: () => permissionService.openOverlaySettings(),
    },
  ];

  return (
    <ScrollView
      style={[styles.container, {backgroundColor: theme.background}]}
      contentContainerStyle={styles.content}>
      <Text style={[styles.title, {color: theme.textPrimary}]}>Permissions & Access</Text>
      <Text style={[styles.sub, {color: theme.textSecondary}]}>
        DashLock only requests permissions directly needed by features you enable.
      </Text>

      {rows.map(item => (
        <View
          key={item.title}
          style={[styles.card, {backgroundColor: theme.surface, borderColor: theme.cardBorder}]}>
          <View style={styles.rowTop}>
            <Text style={[styles.cardTitle, {color: theme.textPrimary}]}>{item.title}</Text>
            <Text style={{color: item.granted ? theme.success : theme.warning, fontWeight: '800'}}>
              {item.granted ? 'GRANTED' : 'REQUIRED'}
            </Text>
          </View>
          <Text style={[styles.cardDesc, {color: theme.textSecondary}]}>{item.desc}</Text>
          {!item.granted && (
            <Pressable
              onPress={item.onPress}
              style={[styles.btn, {backgroundColor: theme.surfaceElevated}]}>
              <Text style={[styles.btnText, {color: theme.accent}]}>Grant / Open Settings</Text>
            </Pressable>
          )}
        </View>
      ))}

      <View style={[styles.card, {backgroundColor: theme.surface, borderColor: theme.cardBorder}]}>
        <Text style={[styles.cardTitle, {color: theme.accent}]}>
          Samsung One UI Reliability Guide
        </Text>
        <Text style={[styles.cardDesc, {color: theme.textSecondary}]}>
          1. Set Battery usage for DashLock to Unrestricted (Settings → Apps → DashLock → Battery).{'\n'}
          2. Disable &quot;Put unused apps to sleep&quot; for DashLock in Device Care.{'\n'}
          3. Grant &quot;Display over other apps&quot; above if you want StandBy to auto-launch when the app is closed.
        </Text>
      </View>

      <View style={styles.footerRow}>
        <Pressable
          onPress={refresh}
          style={[styles.secondaryBtn, {borderColor: theme.cardBorder}]}>
          <Text style={{color: theme.textPrimary, fontWeight: '700'}}>Refresh Status</Text>
        </Pressable>
        <Pressable
          onPress={() => navigation.replace('HomeDashboard')}
          style={[styles.primaryBtn, {backgroundColor: theme.accent}]}>
          <Text style={{color: '#FFFFFF', fontWeight: '800'}}>Go to Home</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1},
  content: {padding: spacing.lg, paddingTop: 42, gap: 14},
  title: {fontSize: 26, fontWeight: '900'},
  sub: {fontSize: 14},
  card: {borderWidth: 1, borderRadius: radii.md, padding: spacing.md, gap: 8},
  rowTop: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8},
  cardTitle: {fontSize: 15, fontWeight: '800', flex: 1},
  cardDesc: {fontSize: 13, lineHeight: 18},
  btn: {paddingVertical: 10, borderRadius: radii.sm, alignItems: 'center', marginTop: 4},
  btnText: {fontSize: 13, fontWeight: '800'},
  footerRow: {flexDirection: 'row', gap: 12, marginTop: 8},
  secondaryBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: 'center',
  },
  primaryBtn: {flex: 1, paddingVertical: 14, borderRadius: radii.pill, alignItems: 'center'},
});
