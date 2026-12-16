jest.mock('react-native-reanimated', () => {
  const React = require('react');
  const {View} = require('react-native');
  return {
    __esModule: true,
    default: {
      View: ({children, ...rest}: any) => React.createElement(View, rest, children),
    },
    useAnimatedStyle: (fn: () => any) => fn(),
    useSharedValue: (val: any) => ({value: val}),
    withTiming: (val: any) => val,
    withRepeat: (val: any) => val,
    Easing: {
      inOut: (fn: any) => fn,
      sin: (x: number) => x,
      quad: (x: number) => x,
    },
  };
});

import React from 'react';
import {Pressable} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {useLyricsStore} from '@/app/store/useLyricsStore';
import {useMusicStore} from '@/app/store/useMusicStore';
import {useSettingsStore} from '@/app/store/useSettingsStore';
import {fromLyricsDocumentToCanonical} from '@/features/lyrics/canonical/lyricsJsonParser';
import {LyricsDocument} from '@/features/lyrics/models/lyrics';
import {FullScreenLyricsScreen} from '@/features/lyrics/screens/FullScreenLyricsScreen';
import {LyricsAnimationStudioScreen} from '@/features/lyrics/screens/LyricsAnimationStudioScreen';
import {LyricsDetailsScreen} from '@/features/lyrics/screens/LyricsDetailsScreen';
import {LyricsSyncEditorScreen} from '@/features/lyrics/screens/LyricsSyncEditorScreen';
import {SynchronizedLyricsView} from '@/features/lyrics/components/SynchronizedLyricsView';
import {
  buildLyricsProvenanceReport,
  getProviderCapabilitiesCatalog,
} from '@/features/lyrics/services/lyricsProvenanceService';
import {useLyricsEditorStore} from '@/features/lyrics/store/useLyricsEditorStore';
import {switchLyricsDisplayMode} from '@/features/lyrics/synchronization/lyricsModeController';

describe('Lyrics Provenance, Info Page, Read-Only Preview & 4-Level Hierarchical Editor', () => {
  const sampleLrclibDoc: LyricsDocument = {
    id: 'lrclib:424242',
    sourceTrackId: '424242',
    sourceUrl: 'https://lrclib.net/api/get/424242',
    originalFormat: 'LRC',
    originalSyncLevel: 'line',
    originalTimingSource: 'native',
    documentVersion: 1,
    title: 'Starlight Horizon',
    artist: 'Luna Echo',
    album: 'Nocturne',
    durationMs: 215_000,
    provider: 'lrclib',
    syncLevel: 'line',
    timingSource: 'native',
    language: 'en',
    confidence: 0.94,
    plainLyrics: 'Under the moonlight\nWe watch the stars align',
    lines: [
      {index: 0, text: 'Under the moonlight', startTimeMs: 1000, endTimeMs: 4500, confidence: 0.94},
      {index: 1, text: 'We watch the stars align', startTimeMs: 4800, endTimeMs: 9000, confidence: 0.93},
    ],
    retrievedAt: 1734320000000,
  };

  afterEach(() => {
    jest.restoreAllMocks();
    jest.clearAllTimers();
    jest.useRealTimers();
    useLyricsStore.getState().clear();
    useMusicStore.getState().setSession(null);
    useSettingsStore.getState().updateSettings({lyricsDisplayMode: 'word'});
  });

  const extractText = (item: any): string => {
    if (typeof item === 'string' || typeof item === 'number') return String(item);
    if (Array.isArray(item)) return item.map(extractText).join('');
    if (item && item.children) return extractText(item.children);
    return '';
  };

  it('adds Eye icon near FullScreenLyrics preview controls that navigates to Info preserving song & position', () => {
    jest.useFakeTimers();
    useLyricsStore.getState().setDocument(sampleLrclibDoc, 'word');
    useLyricsStore.getState().updatePosition(3200, 'word');

    const mockNav = {goBack: jest.fn(), navigate: jest.fn()} as any;
    const mockRoute = {key: 'FullScreenLyrics', name: 'FullScreenLyrics'} as any;

    let tree: renderer.ReactTestRenderer | null = null;
    try {
      act(() => {
        tree = renderer.create(
          React.createElement(FullScreenLyricsScreen, {navigation: mockNav, route: mockRoute}),
        );
      });

      const eyeBtn = tree!.root
        .findAllByType(Pressable)
        .find(n => n.props.testID === 'fullscreen-lyrics-info-eye');
      expect(eyeBtn).toBeTruthy();
      expect(eyeBtn!.props.accessibilityLabel).toBe('Lyrics Information');

      act(() => {
        eyeBtn!.props.onPress();
      });

      expect(mockNav.navigate).toHaveBeenCalledWith('LyricsDetails');
      expect(useLyricsStore.getState().document?.id).toBe('lrclib:424242');
      expect(useLyricsStore.getState().lastPositionMs).toBe(3200);
    } finally {
      jest.clearAllTimers();
      jest.useRealTimers();
      if (tree) act(() => tree!.unmount());
    }
  });

  it('builds truthful provenance distinguishing provider-supplied vs DashLock-generated levels without fabricating steps', () => {
    // Even if Apple Music app is playing the track, LRCLIB lyrics stay attributed to LRCLIB
    const reportLineMode = buildLyricsProvenanceReport({
      lyricsDoc: sampleLrclibDoc,
      activeDisplayMode: 'line',
    });
    expect(reportLineMode.providerName).toBe('LRCLIB');
    expect(reportLineMode.originalSyncLevel).toBe('line');
    expect(reportLineMode.originalSupplied).toEqual({
      line: true,
      word: false,
      syllable: false,
      phoneme: false,
    });
    // LINE-only mode -> NO fake word/syllable/phoneme steps
    expect(reportLineMode.processingSteps).toEqual([
      'Original line-level timestamps imported from LRCLIB.',
    ]);
    expect(reportLineMode.levelReports.find(r => r.level === 'LINE')?.status).toBe('Source-provided');
    expect(reportLineMode.levelReports.find(r => r.level === 'WORD')?.status).toBe('Not generated');
    expect(reportLineMode.levelReports.find(r => r.level === 'PHONEME')?.status).toBe('Not generated');

    // WORD mode generates estimated words without fabricating syllable or phoneme steps
    const reportWordMode = buildLyricsProvenanceReport({
      lyricsDoc: sampleLrclibDoc,
      activeDisplayMode: 'word',
    });
    expect(reportWordMode.originalSupplied.word).toBe(false);
    expect(reportWordMode.levelReports.find(r => r.level === 'WORD')?.status).toBe(
      'Generated by DashLock',
    );
    expect(reportWordMode.levelReports.find(r => r.level === 'SYLLABLE')?.status).toBe(
      'Not generated',
    );
    expect(reportWordMode.processingSteps.some(s => s.includes('Estimated word timings'))).toBe(true);
    expect(reportWordMode.processingSteps.some(s => s.includes('Phonemes'))).toBe(false);

    // Verified provider capability catalog matches real integrations honestly
    const caps = getProviderCapabilitiesCatalog();
    const byId = Object.fromEntries(caps.map(c => [c.id, c]));
    expect(byId.lrclib!.line).toBe('supported');
    expect(byId.lrclib!.word).toBe('not_provided');
    expect(byId.genius!.line).toBe('not_supported');
    expect(byId.lyricsovh!.line).toBe('not_supported');
    expect(byId.apple_music!.syllable).toBe('supported');
    expect(byId.apple_music!.phoneme).toBe('not_provided');
    expect(byId.custom!.phoneme).toBe('unknown');
  });

  it('renders Info page sections A-F, opens read-only Preview via Eye, and Edit opens LyricsSyncEditor', () => {
    useMusicStore.getState().setSession({
      sessionId: 'am_1',
      title: 'Starlight Horizon',
      artist: 'Luna Echo',
      album: 'Nocturne',
      artworkUri: null,
      durationMs: 215_000,
      positionMs: 2200,
      isPlaying: true,
      playbackState: 'playing',
      playbackSpeed: 1,
      packageName: 'com.apple.android.music',
      appName: 'Apple Music',
      canPlay: true,
      canPause: true,
      canSkipNext: true,
      canSkipPrevious: true,
      canSeek: true,
      updatedAt: Date.now(),
    });
    useLyricsStore.getState().setDocument(sampleLrclibDoc, 'word');

    const mockNav = {goBack: jest.fn(), navigate: jest.fn()} as any;
    const mockRoute = {key: 'LyricsDetails', name: 'LyricsDetails'} as any;

    let tree: renderer.ReactTestRenderer | null = null;
    try {
      act(() => {
        tree = renderer.create(
          React.createElement(LyricsDetailsScreen, {navigation: mockNav, route: mockRoute}),
        );
      });

      const texts = tree!.root.findAllByType('Text' as any).map(n => extractText(n.children));
      expect(texts.some(t => t.includes('Starlight Horizon'))).toBe(true);
      expect(texts.some(t => t === 'LRCLIB')).toBe(true);
      expect(texts.some(t => t.includes('Converted Lyrics'))).toBe(true);
      expect(texts.some(t => t.includes('Generated by DashLock'))).toBe(true);

      // Eye preview opens Read-Only Preview modal without touching original snapshot
      const previewEye = tree!.root
        .findAllByType(Pressable)
        .find(n => n.props.testID === 'converted-lyrics-preview-eye');
      expect(previewEye).toBeTruthy();
      act(() => previewEye!.props.onPress());
      const modal = tree!.root.findByProps({testID: 'converted-lyrics-preview-modal'});
      expect(modal).toBeTruthy();

      // Edit button loads converted canonical doc into LyricsSyncEditor and navigates
      const editBtn = tree!.root
        .findAllByType(Pressable)
        .find(n => n.props.testID === 'converted-lyrics-edit-btn');
      expect(editBtn).toBeTruthy();
      act(() => editBtn!.props.onPress());

      expect(mockNav.navigate).toHaveBeenCalledWith('LyricsSyncEditor', {filePath: undefined});
      const loaded = useLyricsEditorStore.getState().document;
      expect(loaded?.metadata.title).toBe('Starlight Horizon');
      expect(loaded?.processing.originalImportedSnapshot?.provider).toBe('lrclib');
      expect(loaded?.processing.originalImportedSnapshot?.syncLevel).toBe('line');
      expect(loaded?.tracks[0]!.lines[0]!.words.length).toBeGreaterThan(0);
    } finally {
      if (tree) act(() => tree!.unmount());
    }
  });

  it('supports complete 4-level hierarchical editing, pre-save validation, and snapshot preservation', async () => {
    jest.useFakeTimers();
    const canonical = fromLyricsDocumentToCanonical(sampleLrclibDoc, 'downloaded');
    useLyricsStore.getState().setDocument(sampleLrclibDoc, 'line');
    const editor = useLyricsEditorStore;
    editor.getState().loadDocument(canonical, null);

    // 1. LINE level: edit text, add, split, merge, reorder, delete
    const line1Id = canonical.tracks[0]!.lines[0]!.id;
    editor.getState().editLineText(line1Id, 'Under silver moonlight');
    expect(editor.getState().document?.tracks[0]!.lines[0]!.text).toBe('Under silver moonlight');

    editor.getState().addLineAfter(line1Id, 'Extra chorus line');
    expect(editor.getState().document?.tracks[0]!.lines).toHaveLength(3);

    const addedLineId = editor.getState().document!.tracks[0]!.lines[1]!.id;
    editor.getState().reorderLine(addedLineId, -1);
    expect(editor.getState().document?.tracks[0]!.lines[0]!.text).toBe('Extra chorus line');

    editor.getState().deleteLine(addedLineId);
    expect(editor.getState().document?.tracks[0]!.lines).toHaveLength(2);

    editor.getState().splitLine(line1Id);
    expect(editor.getState().document?.tracks[0]!.lines).toHaveLength(3);
    const firstSplitId = editor.getState().document!.tracks[0]!.lines[0]!.id;
    editor.getState().mergeLines(firstSplitId);
    expect(editor.getState().document?.tracks[0]!.lines).toHaveLength(2);

    // 2. WORD level: generate, edit, add, split, merge, reorder, delete
    const activeLineId = editor.getState().document!.tracks[0]!.lines[0]!.id;
    editor.getState().generateWordsForLine(activeLineId);
    expect(editor.getState().document!.tracks[0]!.lines[0]!.words).toHaveLength(3);

    const w0Id = editor.getState().document!.tracks[0]!.lines[0]!.words[0]!.id;
    editor.getState().editWordText(activeLineId, w0Id, 'Beneath');
    expect(editor.getState().document!.tracks[0]!.lines[0]!.text).toContain('Beneath');

    editor.getState().addWordToLine(activeLineId, 'tonight');
    expect(editor.getState().document!.tracks[0]!.lines[0]!.words).toHaveLength(4);
    const addedWId = editor.getState().document!.tracks[0]!.lines[0]!.words[3]!.id;
    editor.getState().removeWordFromLine(activeLineId, addedWId);
    expect(editor.getState().document!.tracks[0]!.lines[0]!.words).toHaveLength(3);

    editor.getState().splitWordInLine(activeLineId, editor.getState().document!.tracks[0]!.lines[0]!.words[2]!.id);
    expect(editor.getState().document!.tracks[0]!.lines[0]!.words).toHaveLength(4);
    editor.getState().mergeWordsInLine(activeLineId, 2);
    expect(editor.getState().document!.tracks[0]!.lines[0]!.words).toHaveLength(3);

    // 3. SYLLABLE & 4. PHONEME editing
    const targetWordId = editor.getState().document!.tracks[0]!.lines[0]!.words[2]!.id;
    editor.getState().generateSyllablesForWord(activeLineId, targetWordId);
    const syl0Id = editor.getState().document!.tracks[0]!.lines[0]!.words[2]!.syllables[0]!.id;
    editor.getState().generatePhonemesForSyllable(activeLineId, targetWordId, syl0Id);
    const phn0 = editor.getState().document!.tracks[0]!.lines[0]!.words[2]!.syllables[0]!.phonemes[0]!;
    editor.getState().editPhonemeDetails(activeLineId, targetWordId, syl0Id, phn0.id, {
      ipa: 'm',
      symbol: 'm',
      type: 'consonant',
    });
    editor.getState().addPhonemeToSyllable(activeLineId, targetWordId, syl0Id, 'uː', 'uː', 'long_vowel');
    const phnsAfterAdd =
      editor.getState().document!.tracks[0]!.lines[0]!.words[2]!.syllables[0]!.phonemes;
    expect(phnsAfterAdd.some(p => p.ipa === 'uː')).toBe(true);

    // Save increments version cleanly and updates active LyricsStore without touching original snapshot
    const savedOk = await editor.getState().saveNow();
    expect(savedOk).toBe(true);
    expect(editor.getState().document?.metadata.documentVersion).toBe(2);
    expect(editor.getState().document?.processing.originalImportedSnapshot?.provider).toBe('lrclib');
    expect(editor.getState().document?.processing.originalImportedSnapshot?.syncLevel).toBe('line');

    // Validation blocks saving corrupt hierarchy timestamps cleanly
    const corrupt = JSON.parse(JSON.stringify(editor.getState().document!));
    corrupt.tracks[0].lines[0].words[0].startMs = 999_999;
    editor.getState().commitChange(corrupt);
    const blockedSave = await editor.getState().saveNow();
    expect(blockedSave).toBe(false);
    expect(editor.getState().saveError).toBeTruthy();

    // Renders LyricsSyncEditorScreen without crash
    const mockNav = {goBack: jest.fn(), navigate: jest.fn()} as any;
    const mockRoute = {key: 'LyricsSyncEditor', name: 'LyricsSyncEditor'} as any;
    let edTree: renderer.ReactTestRenderer | null = null;
    try {
      act(() => {
        edTree = renderer.create(
          React.createElement(LyricsSyncEditorScreen, {navigation: mockNav, route: mockRoute}),
        );
      });
      const edTexts = edTree!.root.findAllByType('Text' as any).map(n => extractText(n.children));
      expect(edTexts.some(t => t.includes('Starlight Horizon'))).toBe(true);
    } finally {
      jest.clearAllTimers();
      jest.useRealTimers();
      if (edTree) act(() => edTree!.unmount());
    }
  });

  it('removes Karaoke/Word Tracking in Studio, renders mode-specific active & completed color labels, and applies them cumulatively to lyrics view', () => {
    useSettingsStore.getState().updateSettings({lyricsDisplayMode: 'word'});
    useSettingsStore.getState().updateLyricsStyle({modeColors: undefined});
    useLyricsStore.getState().setDocument(sampleLrclibDoc, 'word');
    useLyricsStore.getState().updatePosition(3200, 'word'); // Line 0 active, later words

    let studioTree: renderer.ReactTestRenderer | null = null;
    try {
      act(() => {
        studioTree = renderer.create(React.createElement(LyricsAnimationStudioScreen));
      });

      const studioTexts = () =>
        studioTree!.root.findAllByType('Text' as any).map(n => extractText(n.children));

      // Karaoke & Word Tracking completely removed from Studio
      expect(studioTexts().some(t => t.includes('Karaoke'))).toBe(false);
      expect(studioTexts().some(t => t.includes('Word Tracking'))).toBe(false);
      expect(studioTexts()).toContain('Apple Music Inspired');
      expect(studioTexts()).toContain('Minimal Lyrics');
      expect(studioTexts()).toContain('Immersive Visual');

      // In WORD mode -> labels say ACTIVE WORD COLOR & COMPLETED WORD LINE COLOR
      expect(studioTexts()).toContain('ACTIVE WORD COLOR');
      expect(studioTexts()).toContain('COMPLETED WORD LINE COLOR');

      // Tap #5EEAD4 active word color swatch -> updates modeColors.word.activeColor
      const wordColorBtn = studioTree!.root
        .findAllByType(Pressable)
        .find(n => n.props.accessibilityLabel === 'ACTIVE WORD COLOR #5EEAD4');
      expect(wordColorBtn).toBeTruthy();
      act(() => wordColorBtn!.props.onPress());
      expect(useSettingsStore.getState().lyricsStyle.modeColors?.word?.activeColor).toBe('#5EEAD4');

      // Tap completed line color swatch #94A3B8
      const wordCompletedBtn = studioTree!.root
        .findAllByType(Pressable)
        .find(n => n.props.accessibilityLabel === 'COMPLETED WORD LINE COLOR Slate');
      expect(wordCompletedBtn).toBeTruthy();
      act(() => wordCompletedBtn!.props.onPress());
      expect(useSettingsStore.getState().lyricsStyle.modeColors?.word?.completedColor).toBe('#94A3B8');

      // Switching to SYLLABLE updates labels dynamically to ACTIVE SYLLABLE COLOR & COMPLETED SYLLABLE LINE COLOR
      act(() => switchLyricsDisplayMode('syllable'));
      expect(studioTexts()).toContain('ACTIVE SYLLABLE COLOR');
      expect(studioTexts()).toContain('COMPLETED SYLLABLE LINE COLOR');

      // Switching to LINE -> ACTIVE LINE COLOR & COMPLETED LINE COLOR
      act(() => switchLyricsDisplayMode('line'));
      expect(studioTexts()).toContain('ACTIVE LINE COLOR');
      expect(studioTexts()).toContain('COMPLETED LINE COLOR');

      // Render SynchronizedLyricsView in WORD mode -> active AND completed words in active line get custom #5EEAD4 color until line finishes!
      let viewTree: renderer.ReactTestRenderer | null = null;
      try {
        act(() => {
          viewTree = renderer.create(
            React.createElement(SynchronizedLyricsView, {
              document: useLyricsStore.getState().document,
              syncState: useLyricsStore.getState().syncState,
              styleSettings: useSettingsStore.getState().lyricsStyle,
              presentation: 'apple_music',
              displayMode: 'word',
            }),
          );
        });
        const spanNodes = viewTree!.root.findAllByType('Text' as any);
        const underSpan = spanNodes.find(s => s.props.children === 'Under');
        expect(underSpan?.props.style?.color).toBe('#5EEAD4');
      } finally {
        if (viewTree) act(() => viewTree!.unmount());
      }
    } finally {
      if (studioTree) act(() => studioTree!.unmount());
      useSettingsStore.getState().updateLyricsStyle({modeColors: undefined});
    }
  });
});
