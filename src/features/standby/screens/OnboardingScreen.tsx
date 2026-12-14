import React from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {RootStackParamList} from '@/app/navigation/types';
import {useSettingsStore} from '@/app/store/useSettingsStore';
import {useTheme} from '@/core/theme/ThemeContext';
import {radii, spacing} from '@/core/theme/tokens';

type Props = NativeStackScreenProps<RootStackParamList, 'Onboarding'>;

export const OnboardingScreen: React.FC<Props> = ({navigation}) => {
  const theme = useTheme();
  const updateSettings = useSettingsStore(s => s.updateSettings);

  const handleContinue = () => {
    updateSettings({onboardingCompleted: true});
    navigation.replace('PermissionSetup');
  };

  return (
    <ScrollView
      style={[styles.container, {backgroundColor: theme.background}]}
      contentContainerStyle={styles.content}>
      <Text style={[styles.eyebrow, {color: theme.accent}]}>WELCOME TO DASHLOCK</Text>
      <Text style={[styles.title, {color: theme.textPrimary}]}>
        Your Smart Music & Lifestyle StandBy Display
      </Text>
      <Text style={[styles.body, {color: theme.textSecondary}]}>
        Place your phone horizontally on a charger to transform it into an AMOLED-friendly
        music player, syllable-synced lyrics stage, clock, and weather station.
      </Text>

      <View style={[styles.card, {backgroundColor: theme.surface, borderColor: theme.cardBorder}]}>
        <Text style={[styles.cardTitle, {color: theme.textPrimary}]}>
          How Music Detection Works
        </Text>
        <Text style={[styles.cardBody, {color: theme.textSecondary}]}>
          DashLock uses Android&apos;s official MediaSessionManager (via Notification Listener
          access) to read song metadata from Spotify, Apple Music, and YouTube Music without
          touching protected audio streams.
        </Text>
      </View>

      <Pressable
        onPress={handleContinue}
        style={[styles.cta, {backgroundColor: theme.accent, borderRadius: radii.pill}]}>
        <Text style={styles.ctaText}>Configure Permissions →</Text>
      </Pressable>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1},
  content: {padding: spacing.lg, paddingTop: 56, gap: 18},
  eyebrow: {fontSize: 12, fontWeight: '800', letterSpacing: 1.5},
  title: {fontSize: 30, fontWeight: '900', lineHeight: 36},
  body: {fontSize: 15, lineHeight: 22},
  card: {borderWidth: 1, borderRadius: radii.md, padding: spacing.md, gap: 8},
  cardTitle: {fontSize: 16, fontWeight: '800'},
  cardBody: {fontSize: 14, lineHeight: 20},
  cta: {paddingVertical: 16, alignItems: 'center', marginTop: 12},
  ctaText: {color: '#FFFFFF', fontSize: 16, fontWeight: '800'},
});
