import type {CanonicalLyricsDocument} from '@/features/lyrics/canonical/canonicalSchema';

export type RootStackParamList = {
  Splash: undefined;
  Onboarding: undefined;
  PermissionSetup: undefined;
  HomeDashboard: undefined;
  StandByDashboard: undefined;
  FullScreenMusicPlayer: undefined;
  FullScreenLyrics: undefined;
  LyricsSearch: {initialQuery?: string} | undefined;
  LyricsLibrary: undefined;
  CreateLyrics: undefined;
  LyricsSyncEditor: {filePath?: string} | undefined;
  LyricsDetails: {filePath?: string; canonicalDocument?: CanonicalLyricsDocument} | undefined;
  LyricsAnimationStudio: undefined;
  WidgetCustomization: undefined;
  DashboardLayoutEditor: undefined;
  ThemeStudio: undefined;
  MusicSources: undefined;
  WeatherSettings: undefined;
  GeneralSettings: undefined;
  AboutDiagnostics: undefined;
};
