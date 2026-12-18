import {DEFAULT_LYRICS_STYLE, DEFAULT_PROFILES} from '@/core/constants/defaults';
import {
  ClockFaceStyle,
  DashboardLayoutMode,
  DashboardProfile,
  LyricsDisplayMode,
  LyricsPresentationStyle,
  LyricsStyleSettings,
  OnMusicStopBehavior,
  StandByActivationMode,
  ThemeMode,
  VisualEffectsSettings,
  WidgetConfig,
} from '@/core/types';
import {DashLockNative} from '@/native/android/DashLockNative';
import {normalizeLyricsFontFamily} from '@/features/lyrics/synchronization/lyricsFontResolver';
import {
  generateRandomBackgroundPalette,
  normalizeRandomBackgroundPalette,
} from '@/features/standby/utils/backgroundPalette';
import {normalizeVisualEffectType} from '@/features/standby/utils/lyricsEnergy';
import {readJsonStorage, writeJsonStorage} from '@/services/storage/mmkvStorage';
import {create} from 'zustand';

const STORAGE_KEY = 'dashlock.settings.v2';

export const DEFAULT_VISUAL_EFFECTS: VisualEffectsSettings = {
  enabled: true,
  effectType: 'reference_gradient',
  randomPalette: generateRandomBackgroundPalette(1_735_689_600_000),
  grainIntensity: 0.055,
  transitionDurationMs: 680,
};

interface PersistedSettings {
  onboardingCompleted: boolean;
  standByEnabled: boolean;
  activationMode: StandByActivationMode;
  requireLockScreen: boolean;
  stabilityDurationMs: number;
  exitOnPickup: boolean;
  reactivationDelayMs: number;
  movementSensitivity: 'low' | 'medium' | 'high';
  orientationToleranceDeg: number;
  onMusicStopBehavior: OnMusicStopBehavior;
  keepScreenAwake: boolean;
  burnInProtection: boolean;
  landscapeOnly: boolean;
  showSeconds: boolean;
  use24Hour: boolean;
  foregroundServiceEnabled: boolean;
  autoLyricsSearch: boolean;
  lyricsSyncOffsetMs: number;
  showAudioOutputIndicator: boolean;
  lowPowerMode: boolean;
  disableEffectsOnBatterySaver: boolean;
  themeMode: ThemeMode;
  accentColor: string;
  activeProfileId: string;
  profiles: DashboardProfile[];
  lyricsStyle: LyricsStyleSettings;
  lyricsPresentation: LyricsPresentationStyle;
  lyricsDisplayMode: LyricsDisplayMode;
  clockStyle: ClockFaceStyle;
  layoutMode: DashboardLayoutMode;
  visualEffects: VisualEffectsSettings;
  weatherCity: string;
  weatherUseGps: boolean;
  weatherUnit: 'C' | 'F';
  liriqoEndpoint: string;
  liriqoApiKey: string;
  customLyricsEndpoint: string;
  customLyricsApiKey: string;
  geniusApiToken: string;
  lyricsFontDefaultedV1?: boolean;
}

const rawInitialPersisted: PersistedSettings = readJsonStorage<PersistedSettings>(STORAGE_KEY, {
  onboardingCompleted: false,
  standByEnabled: true,
  activationMode: 'charging_and_landscape',
  requireLockScreen: true,
  stabilityDurationMs: 2000,
  exitOnPickup: true,
  reactivationDelayMs: 2500,
  movementSensitivity: 'medium',
  orientationToleranceDeg: 30,
  onMusicStopBehavior: 'return_to_clock',
  keepScreenAwake: true,
  burnInProtection: true,
  landscapeOnly: false,
  showSeconds: false,
  use24Hour: false,
  foregroundServiceEnabled: true,
  autoLyricsSearch: true,
  lyricsSyncOffsetMs: 0,
  showAudioOutputIndicator: true,
  lowPowerMode: false,
  disableEffectsOnBatterySaver: true,
  themeMode: 'amoled',
  accentColor: '#FF5E7E',
  activeProfileId: DEFAULT_PROFILES[0]!.id,
  profiles: DEFAULT_PROFILES,
  lyricsStyle: DEFAULT_LYRICS_STYLE,
  lyricsPresentation: 'apple_music',
  lyricsDisplayMode: 'word',
  clockStyle: 'minimal',
  layoutMode: 'music_clock',
  visualEffects: DEFAULT_VISUAL_EFFECTS,
  weatherCity: 'San Francisco',
  weatherUseGps: false,
  weatherUnit: 'C',
  liriqoEndpoint: '',
  liriqoApiKey: '',
  customLyricsEndpoint: '',
  customLyricsApiKey: '',
  geniusApiToken: '',
  lyricsFontDefaultedV1: true,
});

const rawStyle: LyricsStyleSettings = {
  ...DEFAULT_LYRICS_STYLE,
  ...(rawInitialPersisted.lyricsStyle ?? {}),
};

const upgradedFontStyle: LyricsStyleSettings = {
  ...rawStyle,
  fontFamily:
    !rawInitialPersisted.lyricsFontDefaultedV1 && rawStyle.fontFamily === 'system'
      ? 'poppins'
      : normalizeLyricsFontFamily(rawStyle.fontFamily),
};

const rawVisualEffects = rawInitialPersisted.visualEffects as Partial<VisualEffectsSettings> | undefined;
const upgradedVisualEffects: VisualEffectsSettings = {
  // The former enable switch was an implicit version of None. Persisted values now migrate to
  // a concrete selection so the background layer can always own the exact black fallback.
  enabled: true,
  effectType: normalizeVisualEffectType(rawVisualEffects?.effectType),
  randomPalette: normalizeRandomBackgroundPalette(rawVisualEffects?.randomPalette),
  grainIntensity:
    typeof rawVisualEffects?.grainIntensity === 'number'
      ? Math.min(0.12, Math.max(0, rawVisualEffects.grainIntensity))
      : DEFAULT_VISUAL_EFFECTS.grainIntensity,
  transitionDurationMs:
    typeof rawVisualEffects?.transitionDurationMs === 'number'
      ? Math.min(1_400, Math.max(240, Math.round(rawVisualEffects.transitionDurationMs)))
      : DEFAULT_VISUAL_EFFECTS.transitionDurationMs,
};

const initialPersisted: PersistedSettings = {
  ...rawInitialPersisted,
  lyricsFontDefaultedV1: true,
  lyricsStyle: upgradedFontStyle,
  visualEffects: upgradedVisualEffects,
};

interface SettingsStore extends PersistedSettings {
  updateSettings(patch: Partial<PersistedSettings>): void;
  updateLyricsStyle(patch: Partial<LyricsStyleSettings>): void;
  updateVisualEffects(patch: Partial<VisualEffectsSettings>): void;
  regenerateRandomBackground(): void;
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
      if (
        patch.standByEnabled !== undefined ||
        patch.activationMode !== undefined ||
        patch.requireLockScreen !== undefined ||
        patch.stabilityDurationMs !== undefined ||
        patch.foregroundServiceEnabled !== undefined ||
        patch.exitOnPickup !== undefined ||
        patch.reactivationDelayMs !== undefined ||
        patch.movementSensitivity !== undefined ||
        patch.orientationToleranceDeg !== undefined
      ) {
        DashLockNative.setStandByConfig(
          next.standByEnabled,
          next.activationMode,
          next.requireLockScreen,
          next.stabilityDurationMs,
          next.foregroundServiceEnabled,
          next.exitOnPickup,
          next.reactivationDelayMs,
          next.movementSensitivity,
          next.orientationToleranceDeg,
        ).catch(() => {});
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

  updateVisualEffects: patch => {
    set(state => {
      const visualEffects: VisualEffectsSettings = {
        ...state.visualEffects,
        ...patch,
        enabled: true,
        effectType: normalizeVisualEffectType(patch.effectType ?? state.visualEffects.effectType),
        randomPalette: normalizeRandomBackgroundPalette(
          patch.randomPalette ?? state.visualEffects.randomPalette,
        ),
        grainIntensity: Math.min(
          0.12,
          Math.max(0, patch.grainIntensity ?? state.visualEffects.grainIntensity),
        ),
        transitionDurationMs: Math.min(
          1_400,
          Math.max(
            240,
            Math.round(patch.transitionDurationMs ?? state.visualEffects.transitionDurationMs),
          ),
        ),
      };
      const next = {...state, visualEffects};
      persist(extractPersisted(next));
      return {visualEffects};
    });
  },

  regenerateRandomBackground: () => {
    set(state => {
      const nextSeed = Math.max(
        Date.now(),
        (state.visualEffects.randomPalette?.generatedAt ?? 0) + 1,
      );
      const visualEffects: VisualEffectsSettings = {
        ...state.visualEffects,
        enabled: true,
        effectType: 'random',
        randomPalette: generateRandomBackgroundPalette(nextSeed),
      };
      const next = {...state, visualEffects};
      persist(extractPersisted(next));
      return {visualEffects};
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
    requireLockScreen: s.requireLockScreen,
    stabilityDurationMs: s.stabilityDurationMs,
    exitOnPickup: s.exitOnPickup,
    reactivationDelayMs: s.reactivationDelayMs,
    movementSensitivity: s.movementSensitivity,
    orientationToleranceDeg: s.orientationToleranceDeg,
    onMusicStopBehavior: s.onMusicStopBehavior,
    keepScreenAwake: s.keepScreenAwake,
    burnInProtection: s.burnInProtection,
    landscapeOnly: s.landscapeOnly,
    showSeconds: s.showSeconds,
    use24Hour: s.use24Hour,
    foregroundServiceEnabled: s.foregroundServiceEnabled,
    autoLyricsSearch: s.autoLyricsSearch,
    lyricsSyncOffsetMs: s.lyricsSyncOffsetMs,
    showAudioOutputIndicator: s.showAudioOutputIndicator,
    lowPowerMode: s.lowPowerMode,
    disableEffectsOnBatterySaver: s.disableEffectsOnBatterySaver,
    themeMode: s.themeMode,
    accentColor: s.accentColor,
    activeProfileId: s.activeProfileId,
    profiles: s.profiles,
    lyricsStyle: s.lyricsStyle,
    lyricsPresentation: s.lyricsPresentation,
    lyricsDisplayMode: s.lyricsDisplayMode,
    clockStyle: s.clockStyle,
    layoutMode: s.layoutMode,
    visualEffects: s.visualEffects,
    weatherCity: s.weatherCity,
    weatherUseGps: s.weatherUseGps,
    weatherUnit: s.weatherUnit,
    liriqoEndpoint: s.liriqoEndpoint,
    liriqoApiKey: s.liriqoApiKey,
    customLyricsEndpoint: s.customLyricsEndpoint,
    customLyricsApiKey: s.customLyricsApiKey,
    geniusApiToken: s.geniusApiToken,
  lyricsFontDefaultedV1: s.lyricsFontDefaultedV1 ?? true,
};
}
