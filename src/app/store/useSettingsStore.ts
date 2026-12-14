import {DEFAULT_LYRICS_STYLE, DEFAULT_PROFILES} from '@/core/constants/defaults';
import {
  ClockFaceStyle,
  DashboardLayoutMode,
  DashboardProfile,
  LyricsPresentationStyle,
  LyricsStyleSettings,
  OnMusicStopBehavior,
  StandByActivationMode,
  ThemeMode,
  WidgetConfig,
} from '@/core/types';
import {DashLockNative} from '@/native/android/DashLockNative';
import {readJsonStorage, writeJsonStorage} from '@/services/storage/mmkvStorage';
import {create} from 'zustand';

const STORAGE_KEY = 'dashlock.settings.v1';

interface PersistedSettings {
  onboardingCompleted: boolean;
  standByEnabled: boolean;
  activationMode: StandByActivationMode;
  onMusicStopBehavior: OnMusicStopBehavior;
  keepScreenAwake: boolean;
  burnInProtection: boolean;
  landscapeOnly: boolean;
  showSeconds: boolean;
  use24Hour: boolean;
  foregroundServiceEnabled: boolean;
  themeMode: ThemeMode;
  accentColor: string;
  activeProfileId: string;
  profiles: DashboardProfile[];
  lyricsStyle: LyricsStyleSettings;
  lyricsPresentation: LyricsPresentationStyle;
  clockStyle: ClockFaceStyle;
  layoutMode: DashboardLayoutMode;
  weatherCity: string;
  weatherUseGps: boolean;
  weatherUnit: 'C' | 'F';
  customLyricsEndpoint: string;
  customLyricsApiKey: string;
  geniusApiToken: string;
}

const initialPersisted: PersistedSettings = readJsonStorage<PersistedSettings>(STORAGE_KEY, {
  onboardingCompleted: false,
  standByEnabled: true,
  activationMode: 'charging_and_landscape',
  onMusicStopBehavior: 'return_to_clock',
  keepScreenAwake: true,
  burnInProtection: true,
  landscapeOnly: false,
  showSeconds: false,
  use24Hour: false,
  foregroundServiceEnabled: false,
  themeMode: 'amoled',
  accentColor: '#FF5E7E',
  activeProfileId: DEFAULT_PROFILES[0]!.id,
  profiles: DEFAULT_PROFILES,
  lyricsStyle: DEFAULT_LYRICS_STYLE,
  lyricsPresentation: 'apple_music',
  clockStyle: 'minimal',
  layoutMode: 'music_clock',
  weatherCity: 'San Francisco',
  weatherUseGps: false,
  weatherUnit: 'C',
  customLyricsEndpoint: '',
  customLyricsApiKey: '',
  geniusApiToken: '',
});

interface SettingsStore extends PersistedSettings {
  updateSettings(patch: Partial<PersistedSettings>): void;
  updateLyricsStyle(patch: Partial<LyricsStyleSettings>): void;
  selectProfile(profileId: string): void;
  updateActiveWidgets(widgets: WidgetConfig[]): void;
  saveCurrentAsProfile(name: string): void;
}

function persist(state: PersistedSettings): void {
  writeJsonStorage(STORAGE_KEY, state);
}

export const useSettingsStore = create<SettingsStore>((set, get) => ({
  ...initialPersisted,

  updateSettings: patch => {
    set(state => {
      const next = {...state, ...patch};
      persist(extractPersisted(next));
      if (patch.standByEnabled !== undefined || patch.activationMode !== undefined) {
        DashLockNative.setStandByConfig(next.standByEnabled, next.activationMode).catch(() => {});
      }
      if (patch.foregroundServiceEnabled !== undefined) {
        DashLockNative.setForegroundServiceEnabled(next.foregroundServiceEnabled).catch(() => {});
      }
      return patch;
    });
  },

  updateLyricsStyle: patch => {
    set(state => {
      const lyricsStyle = {...state.lyricsStyle, ...patch};
      const next = {...state, lyricsStyle};
      persist(extractPersisted(next));
      return {lyricsStyle};
    });
  },

  selectProfile: profileId => {
    const profile = get().profiles.find(p => p.id === profileId);
    if (!profile) return;
    set(state => {
      const next: PersistedSettings = {
        ...extractPersisted(state),
        activeProfileId: profile.id,
        layoutMode: profile.layoutMode,
        themeMode: profile.themeMode,
        accentColor: profile.accentColor,
        lyricsPresentation: profile.lyricsStyle,
        clockStyle: profile.clockStyle,
      };
      persist(next);
      return next;
    });
  },

  updateActiveWidgets: widgets => {
    set(state => {
      const profiles = state.profiles.map(p =>
        p.id === state.activeProfileId ? {...p, widgets} : p,
      );
      const next = {...extractPersisted(state), profiles};
      persist(next);
      return {profiles};
    });
  },

  saveCurrentAsProfile: name => {
    set(state => {
      const active = state.profiles.find(p => p.id === state.activeProfileId) ?? DEFAULT_PROFILES[0]!;
      const newProfile: DashboardProfile = {
        id: `custom_${Date.now()}`,
        name: name.trim() || 'Custom StandBy',
        layoutMode: state.layoutMode,
        themeMode: state.themeMode,
        accentColor: state.accentColor,
        lyricsStyle: state.lyricsPresentation,
        clockStyle: state.clockStyle,
        widgets: active.widgets,
      };
      const profiles = [...state.profiles, newProfile];
      const next = {...extractPersisted(state), profiles, activeProfileId: newProfile.id};
      persist(next);
      return {profiles, activeProfileId: newProfile.id};
    });
  },
}));

function extractPersisted(s: SettingsStore): PersistedSettings {
  return {
    onboardingCompleted: s.onboardingCompleted,
    standByEnabled: s.standByEnabled,
    activationMode: s.activationMode,
    onMusicStopBehavior: s.onMusicStopBehavior,
    keepScreenAwake: s.keepScreenAwake,
    burnInProtection: s.burnInProtection,
    landscapeOnly: s.landscapeOnly,
    showSeconds: s.showSeconds,
    use24Hour: s.use24Hour,
    foregroundServiceEnabled: s.foregroundServiceEnabled,
    themeMode: s.themeMode,
    accentColor: s.accentColor,
    activeProfileId: s.activeProfileId,
    profiles: s.profiles,
    lyricsStyle: s.lyricsStyle,
    lyricsPresentation: s.lyricsPresentation,
    clockStyle: s.clockStyle,
    layoutMode: s.layoutMode,
    weatherCity: s.weatherCity,
    weatherUseGps: s.weatherUseGps,
    weatherUnit: s.weatherUnit,
    customLyricsEndpoint: s.customLyricsEndpoint,
    customLyricsApiKey: s.customLyricsApiKey,
    geniusApiToken: s.geniusApiToken,
  };
}
