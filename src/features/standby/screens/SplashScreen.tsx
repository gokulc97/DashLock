import React from 'react';
import {ActivityIndicator, StyleSheet, Text, View} from 'react-native';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {RootStackParamList} from '@/app/navigation/types';
import {useSettingsStore} from '@/app/store/useSettingsStore';
import {useTheme} from '@/core/theme/ThemeContext';

type Props = NativeStackScreenProps<RootStackParamList, 'Splash'>;

export const SplashScreen: React.FC<Props> = ({navigation}) => {
  const theme = useTheme();
  const onboardingCompleted = useSettingsStore(s => s.onboardingCompleted);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      navigation.replace(onboardingCompleted ? 'HomeDashboard' : 'Onboarding');
    }, 600);
    return () => clearTimeout(timer);
  }, [navigation, onboardingCompleted]);

  return (
    <View style={[styles.container, {backgroundColor: theme.background}]}>
      <Text style={[styles.logo, {color: theme.textPrimary}]}>DashLock</Text>
      <Text style={[styles.tag, {color: theme.accent}]}>SMART STANDBY · LYRICS</Text>
      <ActivityIndicator color={theme.accent} style={styles.spinner} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  logo: {fontSize: 40, fontWeight: '900', letterSpacing: -1},
  tag: {fontSize: 12, fontWeight: '800', letterSpacing: 2, marginTop: 6},
  spinner: {marginTop: 28},
});
