import React, {useEffect, useRef} from 'react';
import {NavigationContainer, NavigationContainerRef} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {useStandByStore} from '@/app/store/useStandByStore';
import {ThemeStudioScreen} from '@/features/customization/screens/ThemeStudioScreen';
import {DashboardLayoutEditorScreen} from '@/features/dashboard/editor/DashboardLayoutEditorScreen';
import {WidgetCustomizationScreen} from '@/features/dashboard/editor/WidgetCustomizationScreen';
import {CreateLyricsScreen} from '@/features/lyrics/screens/CreateLyricsScreen';
import {FullScreenLyricsScreen} from '@/features/lyrics/screens/FullScreenLyricsScreen';
import {LyricsAnimationStudioScreen} from '@/features/lyrics/screens/LyricsAnimationStudioScreen';
import {LyricsDetailsScreen} from '@/features/lyrics/screens/LyricsDetailsScreen';
import {LyricsLibraryScreen} from '@/features/lyrics/screens/LyricsLibraryScreen';
import {LyricsSearchScreen} from '@/features/lyrics/screens/LyricsSearchScreen';
import {LyricsSyncEditorScreen} from '@/features/lyrics/screens/LyricsSyncEditorScreen';
import {FullScreenMusicPlayerScreen} from '@/features/music/screens/FullScreenMusicPlayerScreen';
import {MusicSourcesScreen} from '@/features/music/screens/MusicSourcesScreen';
import {AboutDiagnosticsScreen} from '@/features/settings/screens/AboutDiagnosticsScreen';
import {GeneralSettingsScreen} from '@/features/settings/screens/GeneralSettingsScreen';
import {useStandByLifecycle} from '@/features/standby/hooks/useStandByLifecycle';
import {HomeDashboardScreen} from '@/features/standby/screens/HomeDashboardScreen';
import {OnboardingScreen} from '@/features/standby/screens/OnboardingScreen';
import {PermissionSetupScreen} from '@/features/standby/screens/PermissionSetupScreen';
import {SplashScreen} from '@/features/standby/screens/SplashScreen';
import {StandByDashboardScreen} from '@/features/standby/screens/StandByDashboardScreen';
import {WeatherSettingsScreen} from '@/features/weather/screens/WeatherSettingsScreen';
import {RootStackParamList} from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

export const RootNavigator: React.FC = () => {
  useStandByLifecycle();

  const navRef = useRef<NavigationContainerRef<RootStackParamList>>(null);
  const standByActive = useStandByStore(s => s.isActive);

  useEffect(() => {
    if (!navRef.current?.isReady()) return;
    const current = navRef.current.getCurrentRoute()?.name;
    if (standByActive && current !== 'StandByDashboard') {
      navRef.current.navigate('StandByDashboard');
    } else if (!standByActive && current === 'StandByDashboard' && navRef.current.canGoBack()) {
      navRef.current.goBack();
    }
  }, [standByActive]);

  return (
    <NavigationContainer ref={navRef}>
      <Stack.Navigator
        initialRouteName="Splash"
        screenOptions={{
          headerShown: false,
          animation: 'fade',
        }}>
        <Stack.Screen name="Splash" component={SplashScreen} />
        <Stack.Screen name="Onboarding" component={OnboardingScreen} />
        <Stack.Screen name="PermissionSetup" component={PermissionSetupScreen} />
        <Stack.Screen name="HomeDashboard" component={HomeDashboardScreen} />
        <Stack.Screen name="StandByDashboard" component={StandByDashboardScreen} />
        <Stack.Screen name="FullScreenMusicPlayer" component={FullScreenMusicPlayerScreen} />
        <Stack.Screen name="FullScreenLyrics" component={FullScreenLyricsScreen} />
        <Stack.Screen name="LyricsSearch" component={LyricsSearchScreen} />
        <Stack.Screen name="LyricsLibrary" component={LyricsLibraryScreen} />
        <Stack.Screen name="CreateLyrics" component={CreateLyricsScreen} />
        <Stack.Screen name="LyricsSyncEditor" component={LyricsSyncEditorScreen} />
        <Stack.Screen name="LyricsDetails" component={LyricsDetailsScreen} />
        <Stack.Screen name="LyricsAnimationStudio" component={LyricsAnimationStudioScreen} />
        <Stack.Screen name="WidgetCustomization" component={WidgetCustomizationScreen} />
        <Stack.Screen name="DashboardLayoutEditor" component={DashboardLayoutEditorScreen} />
        <Stack.Screen name="ThemeStudio" component={ThemeStudioScreen} />
        <Stack.Screen name="MusicSources" component={MusicSourcesScreen} />
        <Stack.Screen name="WeatherSettings" component={WeatherSettingsScreen} />
        <Stack.Screen name="GeneralSettings" component={GeneralSettingsScreen} />
        <Stack.Screen name="AboutDiagnostics" component={AboutDiagnosticsScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
};
