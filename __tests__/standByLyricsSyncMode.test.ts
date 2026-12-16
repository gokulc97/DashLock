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
import {useSettingsStore} from '@/app/store/useSettingsStore';
import {fromCanonicalToLyricsDocument} from '@/features/lyrics/canonical/lyricsJsonParser';
import {LyricsWidget} from '@/features/dashboard/widgets/LyricsWidget';
import {KaraokeLineText} from '@/features/lyrics/components/KaraokeLineText';
import {SyllableText} from '@/features/lyrics/components/SyllableText';
import {SynchronizedLyricsView} from '@/features/lyrics/components/SynchronizedLyricsView';
import {FullScreenLyricsScreen} from '@/features/lyrics/screens/FullScreenLyricsScreen';
import {LyricsDocument} from '@/features/lyrics/models/lyrics';
import {DEFAULT_LYRICS_STYLE} from '@/core/constants/defaults';
import {lyricsDocumentService} from '@/features/lyrics/services/lyricsDocumentService';
import {updateWordTiming} from '@/features/lyrics/services/lyricsTimingService';
import {
  buildKaraokeLineSpec,
  computeSyllableHighlightFrame,
} from '@/features/lyrics/synchronization/karaokeLineSpec';
import {resolveLyricsHierarchyForDisplay} from '@/features/lyrics/synchronization/lyricsHierarchyResolver';
import {lyricsPlaybackSynchronizer} from '@/features/lyrics/synchronization/lyricsPlaybackSynchronizer';
import {computeSyncState} from '@/features/lyrics/synchronization/syncEngine';
import {allocateProportionalTimings} from '@/features/lyrics/synchronization/timingAllocator';

describe('StandBy Lyrics Panel 4-Mode Sync & Hierarchy Resolver', () => {
  const sampleLineDoc: LyricsDocument = {
    id: 'lrc_line_only',
    title: 'Sweater Weather',
    artist: 'The Neighbourhood',
    durationMs: 240_000,
    provider: 'lrclib',
    syncLevel: 'line',
    timingSource: 'native',
    language: 'en',
    confidence: 0.96,
    plainLyrics: 'Under the moonlight\nOne love, two mouths\nBeautiful cat',
    lines: [
      {index: 0, text: 'Under the moonlight', startTimeMs: 1000, endTimeMs: 4500},
      {index: 1, text: 'One love, two mouths', startTimeMs: 4500, endTimeMs: 8500},
      {index: 2, text: 'Beautiful cat', startTimeMs: 8500, endTimeMs: 11500},
    ],
    retrievedAt: Date.now(),
  };

  afterEach(() => {
    useLyricsStore.getState().clear();
    useSettingsStore.getState().updateSettings({lyricsDisplayMode: 'word'});
    lyricsPlaybackSynchronizer.reset();
  });

  it('defaults StandBy lyrics display mode to WORD', () => {
    expect(useSettingsStore.getState().lyricsDisplayMode).toBe('word');
  });

  it('allocates exact integer millisecond durations matching parent sum and bounds', () => {
    // Under (5), the (3), moonlight (9) => totalWeight = 17 over 3500ms (1000..4500)
    const intervals = allocateProportionalTimings([5, 3, 9], 1000, 4500);
    expect(intervals).toEqual([
      {startTimeMs: 1000, endTimeMs: 2029},
      {startTimeMs: 2029, endTimeMs: 2647},
      {startTimeMs: 2647, endTimeMs: 4500},
    ]);
    const totalDur = intervals.reduce((acc, s) => acc + (s.endTimeMs - s.startTimeMs), 0);
    expect(totalDur).toBe(3500);
    expect(intervals[intervals.length - 1]!.endTimeMs).toBe(4500);
  });

  it('derives estimated words from line timings in WORD mode while preserving punctuation and spacing', () => {
    const res = resolveLyricsHierarchyForDisplay(sampleLineDoc, 'word');
    expect(res.hasEstimatedTimings).toBe(true);
    expect(res.provenanceSummary).toBe('estimated');
    expect(res.modeUnavailableReason).toBeNull();

    const line0 = res.resolvedDoc!.lines[0]!;
    expect(line0.words?.map(w => w.text)).toEqual(['Under', 'the', 'moonlight']);
    expect(line0.words?.[0]).toMatchObject({
      startTimeMs: 1000,
      endTimeMs: 2029,
      timingOrigin: 'estimated',
      confidence: null,
    });
    expect(line0.words?.[2]?.endTimeMs).toBe(4500);

    const line1 = res.resolvedDoc!.lines[1]!;
    expect(line1.words?.map(w => w.text)).toEqual(['One', 'love,', 'two', 'mouths']);
  });

  it('derives estimated syllables and IPA phonemes cleanly in SYLLABLE and PHONEME modes', () => {
    const sylRes = resolveLyricsHierarchyForDisplay(sampleLineDoc, 'syllable');
    expect(sylRes.hasEstimatedTimings).toBe(true);
    const beautifulWord = sylRes.resolvedDoc!.lines[2]!.words![0]!;
    expect(beautifulWord.syllables?.length).toBeGreaterThanOrEqual(2);
    expect(beautifulWord.syllables?.[0]?.startTimeMs).toBe(beautifulWord.startTimeMs);
    expect(
      beautifulWord.syllables?.[beautifulWord.syllables.length - 1]?.endTimeMs,
    ).toBe(beautifulWord.endTimeMs);
    expect(
      beautifulWord.syllables?.every(s => s.source === 'estimated' && s.confidence === null),
    ).toBe(true);

    const phnRes = resolveLyricsHierarchyForDisplay(sampleLineDoc, 'phoneme');
    expect(phnRes.hasEstimatedTimings).toBe(true);
    const catWord = phnRes.resolvedDoc!.lines[2]!.words![1]!;
    const catPhonemes = catWord.syllables?.flatMap(s => s.phonemes ?? []) ?? [];
    expect(catPhonemes.map(p => p.ipa)).toEqual(['k', 'æ', 't']);
    expect(catPhonemes[0]?.startTimeMs).toBe(catWord.startTimeMs);
    expect(catPhonemes[catPhonemes.length - 1]?.endTimeMs).toBe(catWord.endTimeMs);
    expect(catPhonemes.every(p => p.timingOrigin === 'estimated' && p.confidence === null)).toBe(true);
  });

  it('reports unavailable mode cleanly for plain unsynchronized lyrics in WORD/SYLLABLE/PHONEME modes', () => {
    const plainDoc: LyricsDocument = {
      ...sampleLineDoc,
      id: 'plain_only',
      syncLevel: 'plain',
      timingSource: 'none',
      lines: [
        {index: 0, text: 'Line without timestamps', startTimeMs: 0, endTimeMs: 0},
      ],
    };

    expect(resolveLyricsHierarchyForDisplay(plainDoc, 'line').modeUnavailableReason).toBeNull();
    expect(resolveLyricsHierarchyForDisplay(plainDoc, 'word').modeUnavailableReason).toBeTruthy();
    expect(resolveLyricsHierarchyForDisplay(plainDoc, 'syllable').modeUnavailableReason).toBeTruthy();
    expect(resolveLyricsHierarchyForDisplay(plainDoc, 'phoneme').modeUnavailableReason).toBeTruthy();
  });

  it('synchronizes all four modes against real playback position and switches cleanly without resetting position', () => {
    const store = useLyricsStore.getState();
    store.setDocument(sampleLineDoc, 'word');

    // Playback inside "moonlight" (2647..4500) of line 0
    store.updatePosition(3000, 'word');
    expect(useLyricsStore.getState().lastPositionMs).toBe(3000);
    expect(useLyricsStore.getState().syncState.lineIndex).toBe(0);
    expect(useLyricsStore.getState().syncState.wordIndex).toBe(2);

    // Switch to SYLLABLE without changing positionMs -> immediately highlights active syllable
    store.recomputeForMode('syllable');
    expect(useLyricsStore.getState().lastPositionMs).toBe(3000);
    expect(useLyricsStore.getState().syncState.lineIndex).toBe(0);
    expect(useLyricsStore.getState().syncState.wordIndex).toBe(2);
    expect(useLyricsStore.getState().syncState.syllableIndex).toBeGreaterThanOrEqual(0);

    // Switch to PHONEME without changing positionMs -> immediately highlights active phoneme
    store.recomputeForMode('phoneme');
    expect(useLyricsStore.getState().lastPositionMs).toBe(3000);
    expect(useLyricsStore.getState().syncState.phonemeIndex).toBeGreaterThanOrEqual(0);

    // Switch to LINE without changing positionMs
    store.recomputeForMode('line');
    expect(useLyricsStore.getState().lastPositionMs).toBe(3000);
    expect(useLyricsStore.getState().syncState.lineIndex).toBe(0);
    expect(useLyricsStore.getState().syncState.wordIndex).toBe(-1);

    // Verify completed-line handling during inter-line gap (single-line doc at 5000ms after 4500ms end)
    const singleLineDoc: LyricsDocument = {
      ...sampleLineDoc,
      lines: [sampleLineDoc.lines[0]!],
    };
    const resolvedSingle = resolveLyricsHierarchyForDisplay(singleLineDoc, 'word').resolvedDoc;
    const gapState = computeSyncState(resolvedSingle, 5000);
    expect(gapState.wordIndex).toBe(3); // All 3 words treated as completed (idx < 3)
  });

  it('preserves manually corrected child timings with needsReview=true when parent timing changes, and preserves phonemes in Canonical->Display conversion', () => {
    const manual = lyricsDocumentService.createManualDocument({
      title: 'Manual Song',
      artist: 'Composer',
      lyricsText: 'Cat sings',
    });
    const lineId = manual.tracks[0]!.lines[0]!.id;
    manual.tracks[0]!.lines[0]!.startMs = 1000;
    manual.tracks[0]!.lines[0]!.endMs = 4000;
    manual.tracks[0]!.lines[0]!.timingOrigin = 'manually_verified';
    manual.tracks[0]!.lines[0]!.words = [
      {
        id: 'w_cat',
        sequence: 1,
        text: 'Cat',
        startMs: 1000,
        endMs: 2200,
        timingOrigin: 'manually_verified',
        confidence: null,
        syllables: [
          {
            id: 's_cat',
            sequence: 1,
            text: 'Cat',
            startMs: 1100,
            endMs: 2050,
            stress: 'primary',
            timingOrigin: 'manually_verified',
            confidence: null,
            phonemes: [
              {
                id: 'p_k',
                sequence: 1,
                symbol: 'k',
                ipa: 'k',
                type: 'consonant',
                startMs: 1100,
                endMs: 1400,
                timingOrigin: 'manually_verified',
                confidence: null,
              },
            ],
          },
        ],
      },
    ];

    // Resize parent word boundary -> must preserve manually verified syllable timestamps and set needsReview=true
    const afterWordEdit = updateWordTiming(manual, lineId, 'w_cat', 1200, 1900);
    const updatedSyl = afterWordEdit.tracks[0]!.lines[0]!.words[0]!.syllables[0]!;
    expect(updatedSyl.startMs).toBe(1100);
    expect(updatedSyl.endMs).toBe(2050);
    expect(updatedSyl.needsReview).toBe(true);

    // Converting Canonical JSON to LyricsDocument preserves phonemes cleanly
    const legacy = fromCanonicalToLyricsDocument(manual);
    expect(legacy.lines[0]?.words?.[0]?.syllables?.[0]?.phonemes?.[0]?.ipa).toBe('k');
  });

  it('renders single cycling text mode control + arrow-only expand on Dashboard, hides control when lyrics missing, and syncs all 4 modes cleanly', () => {
    const expandMock = jest.fn();

    // Helper to collect concatenated rendered text strings (including nested <Text> spans)
    const extractText = (item: any): string => {
      if (typeof item === 'string' || typeof item === 'number') return String(item);
      if (Array.isArray(item)) return item.map(extractText).join('');
      if (item && item.children) return extractText(item.children);
      return '';
    };

    // 1. When lyrics are unavailable, Dashboard hides the mode toggle completely
    useLyricsStore.getState().clear();
    let emptyTree: renderer.ReactTestRenderer | null = null;
    try {
      act(() => {
        emptyTree = renderer.create(
          React.createElement(LyricsWidget, {onOpenFullScreen: expandMock}),
        );
      });
      const modeBtnWhenEmpty = emptyTree!.root
        .findAllByType(Pressable)
        .find(n => n.props.accessibilityLabel === 'Lyrics synchronization mode');
      expect(modeBtnWhenEmpty).toBeUndefined();
    } finally {
      if (emptyTree) {
        act(() => emptyTree!.unmount());
      }
    }

    // 2. With lyrics visible, Dashboard renders ONE single text toggle starting at WORD + arrow-only expand
    useLyricsStore.getState().setDocument(sampleLineDoc, 'word');
    useLyricsStore.getState().updatePosition(3000, 'word');

    let tree: renderer.ReactTestRenderer | null = null;
    try {
      act(() => {
        tree = renderer.create(React.createElement(LyricsWidget, {onOpenFullScreen: expandMock}));
      });

      const modeToggle = () =>
        tree!.root
          .findAllByType(Pressable)
          .filter(n => n.props.accessibilityLabel === 'Lyrics synchronization mode');

      // Exactly ONE mode control on Dashboard (never 4 buttons)
      expect(modeToggle()).toHaveLength(1);
      expect(extractText(modeToggle()[0]!.children)).toBe('WORD');

      // Expand text is removed; only arrow icon remains and navigates cleanly
      const allTexts = () =>
        tree!.root.findAllByType('Text' as any).map(node => extractText(node.children));
      expect(allTexts().some(t => t.includes('Expand'))).toBe(false);
      expect(allTexts()).toContain('↗');

      const expandPressable = tree!.root
        .findAllByType(Pressable)
        .find(p => p.props.accessibilityLabel === 'Open Full Lyrics');
      expect(expandPressable).toBeTruthy();
      act(() => {
        expandPressable!.props.onPress();
      });
      expect(expandMock).toHaveBeenCalledTimes(1);

      // WORD mode renders natural typography (zero Views/boxes around words)
      expect(allTexts()).toContain('Under the moonlight');
      expect(allTexts()).toContain('One love, two mouths');

      // Cycle: WORD -> SYLLABLE
      act(() => {
        modeToggle()[0]!.props.onPress();
      });
      expect(useSettingsStore.getState().lyricsDisplayMode).toBe('syllable');
      expect(extractText(modeToggle()[0]!.children)).toBe('SYLLABLE');
      expect(allTexts()).not.toContain('-');
      expect(allTexts()).toContain('Beautiful cat');

      // Cycle: SYLLABLE -> PHONEME (borderless IPA typography, /k/ /æ/ /t/ in "cat")
      act(() => {
        modeToggle()[0]!.props.onPress();
        useLyricsStore.getState().updatePosition(10000, 'phoneme');
      });
      expect(useSettingsStore.getState().lyricsDisplayMode).toBe('phoneme');
      expect(extractText(modeToggle()[0]!.children)).toBe('PHONEME');
      expect(allTexts()).toContain('/k/');
      expect(allTexts()).toContain('/æ/');
      expect(allTexts()).toContain('/t/');

      // Cycle: PHONEME -> LINE
      act(() => {
        modeToggle()[0]!.props.onPress();
      });
      expect(useSettingsStore.getState().lyricsDisplayMode).toBe('line');
      expect(extractText(modeToggle()[0]!.children)).toBe('LINE');
      expect(allTexts()).toContain('One love, two mouths');

      // Cycle: LINE -> WORD
      act(() => {
        modeToggle()[0]!.props.onPress();
      });
      expect(useSettingsStore.getState().lyricsDisplayMode).toBe('word');
      expect(extractText(modeToggle()[0]!.children)).toBe('WORD');
    } finally {
      if (tree) {
        act(() => {
          tree!.unmount();
        });
      }
    }

    // 3. FullScreenLyricsScreen uses the EXACT SAME single text toggle & shared state (never 4 buttons!)
    let fullScreenTree: renderer.ReactTestRenderer | null = null;
    const mockNav = {goBack: jest.fn(), navigate: jest.fn()} as any;
    const mockRoute = {key: 'FullScreenLyrics', name: 'FullScreenLyrics'} as any;
    try {
      act(() => {
        fullScreenTree = renderer.create(
          React.createElement(FullScreenLyricsScreen, {navigation: mockNav, route: mockRoute}),
        );
      });
      const fsModeToggle = () =>
        fullScreenTree!.root
          .findAllByType(Pressable)
          .filter(n => n.props.accessibilityLabel === 'Lyrics synchronization mode');
      expect(fsModeToggle()).toHaveLength(1);
      // Starts in 'word' matching shared store state
      expect(extractText(fsModeToggle()[0]!.children)).toBe('WORD');

      // Tap once -> cycles WORD -> SYLLABLE, updates shared store state
      act(() => fsModeToggle()[0]!.props.onPress());
      expect(useSettingsStore.getState().lyricsDisplayMode).toBe('syllable');
      expect(extractText(fsModeToggle()[0]!.children)).toBe('SYLLABLE');

      // Tap again -> cycles SYLLABLE -> PHONEME
      act(() => fsModeToggle()[0]!.props.onPress());
      expect(useSettingsStore.getState().lyricsDisplayMode).toBe('phoneme');
      expect(extractText(fsModeToggle()[0]!.children)).toBe('PHONEME');
    } finally {
      if (fullScreenTree) {
        act(() => fullScreenTree!.unmount());
      }
    }
  });

  it('highlights complete words uniformly in WORD mode, retains cumulative brightness in SYLLABLE/PHONEME, and recalculates on backward seek', () => {
    const resolvedWord = resolveLyricsHierarchyForDisplay(sampleLineDoc, 'word').resolvedDoc!;
    const wordSpec = buildKaraokeLineSpec(resolvedWord.lines[0]!, 'word');
    expect(wordSpec.fullText).toBe('Under the moonlight');
    expect(wordSpec.ranges.map(r => r.text)).toEqual(['Under', 'the', 'moonlight']);
    for (const r of wordSpec.ranges) {
      expect(wordSpec.fullText.slice(r.startChar, r.endChar)).toBe(r.text);
    }

    const resolved = resolveLyricsHierarchyForDisplay(sampleLineDoc, 'syllable').resolvedDoc!;
    const spec = buildKaraokeLineSpec(resolved.lines[2]!, 'syllable'); // "Beautiful cat"

    expect(spec.fullText).toBe('Beautiful cat');
    expect(spec.fullText).not.toContain('-');
    expect(spec.ranges.length).toBeGreaterThanOrEqual(3);

    for (const r of spec.ranges) {
      expect(spec.fullText.slice(r.startChar, r.endChar)).toBe(r.text);
      expect(r.endMs).toBeGreaterThanOrEqual(r.startMs);
    }

    // Verify 0% -> 25% -> 50% -> 75% -> 100% progress + persistent completed state (never dims back!)
    const range = {startMs: 1000, endMs: 1400};
    expect(computeSyllableHighlightFrame(range, 900)).toEqual({
      state: 'upcoming',
      progress: 0,
    });
    expect(computeSyllableHighlightFrame(range, 1100).progress).toBeCloseTo(0.25, 2);
    expect(computeSyllableHighlightFrame(range, 1200).progress).toBeCloseTo(0.5, 2);
    expect(computeSyllableHighlightFrame(range, 1300).progress).toBeCloseTo(0.75, 2);
    expect(computeSyllableHighlightFrame(range, 1400)).toEqual({
      state: 'completed',
      progress: 1,
    });
    expect(computeSyllableHighlightFrame(range, 3400)).toEqual({
      state: 'completed',
      progress: 1,
    });
    // Seeking backwards below range startMs un-highlights cleanly!
    expect(computeSyllableHighlightFrame(range, 950)).toEqual({
      state: 'upcoming',
      progress: 0,
    });

    // Verify WORD mode lights COMPLETE active word at 1ms into word + keeps completed words #FFFFFF + zero View boxes
    let kTree: renderer.ReactTestRenderer | null = null;
    try {
      // "the" spans 2029..2647ms; test right at 2035ms (beginning of "the") -> whole word "the" glows bright #FFFFFF!
      act(() => {
        kTree = renderer.create(
          React.createElement(KaraokeLineText, {
            line: resolvedWord.lines[0]!,
            granularity: 'word',
            isActive: true,
            isPast: false,
            fontSize: 24,
            lineSpacing: 1.24,
            textAlign: 'center',
            enableGlow: true,
            basePositionMs: 2035,
            baseUpdatedAtMs: 0,
            isPlaying: false,
            playbackSpeed: 1,
            fallbackPositionMs: 2035,
          }),
        );
      });
      expect(kTree!.root.findAllByType('View' as any)).toHaveLength(0);
      const childSpans = kTree!.root.findAllByType('Text' as any).slice(1);
      const underSpan = childSpans.find(s => s.props.children === 'Under');
      const theSpan = childSpans.find(s => s.props.children === 'the');
      const moonlightSpan = childSpans.find(s => s.props.children === 'moonlight');
      expect(underSpan?.props.style?.color).toBe('#FFFFFF');
      expect(theSpan?.props.style?.color).toBe('#FFFFFF');
      expect(theSpan?.props.style?.textShadowRadius).toBe(10);
      expect(moonlightSpan?.props.style?.color).toBe('rgba(255, 255, 255, 0.30)');

      // Backward seek to 1100ms (inside "Under") -> "the" returns cleanly to dim grey!
      act(() => {
        kTree!.update(
          React.createElement(KaraokeLineText, {
            line: resolvedWord.lines[0]!,
            granularity: 'word',
            isActive: true,
            isPast: false,
            fontSize: 24,
            lineSpacing: 1.24,
            textAlign: 'center',
            enableGlow: true,
            basePositionMs: 1100,
            baseUpdatedAtMs: 0,
            isPlaying: false,
            playbackSpeed: 1,
            fallbackPositionMs: 1100,
          }),
        );
      });
      const backwardSpans = kTree!.root.findAllByType('Text' as any).slice(1);
      expect(backwardSpans.find(s => s.props.children === 'Under')?.props.style?.color).toBe('#FFFFFF');
      expect(backwardSpans.find(s => s.props.children === 'the')?.props.style?.color).toBe(
        'rgba(255, 255, 255, 0.30)',
      );
    } finally {
      if (kTree) {
        act(() => {
          kTree!.unmount();
        });
      }
    }

    // Verify PHONEME mode cumulative bright white highlighting without borders/boxes/pills
    const resolvedPhn = resolveLyricsHierarchyForDisplay(sampleLineDoc, 'phoneme').resolvedDoc!;
    const catWord = resolvedPhn.lines[2]!.words![1]!; // "cat" (/k/ /æ/ /t/)
    const catPhns = catWord.syllables![0]!.phonemes!;
    const midSecondPhn = Math.round((catPhns[1]!.startTimeMs + catPhns[1]!.endTimeMs) / 2);

    let phnTree: renderer.ReactTestRenderer | null = null;
    try {
      act(() => {
        phnTree = renderer.create(
          React.createElement(SyllableText, {
            word: catWord,
            isActiveLine: true,
            isPastLine: false,
            isActiveWord: true,
            isCompletedWordInLine: false,
            activeSyllableIndex: 0,
            activePhonemeIndex: 1,
            phonemeProgress: 0.5,
            currentPositionMs: midSecondPhn,
            isLightTheme: false,
            fontSize: 22,
            enableGlow: true,
          }),
        );
      });
      const views = phnTree!.root.findAllByType('View' as any);
      // Only alignment slot wrapper, zero borderWidth or pill backgroundColor!
      views.forEach(v => {
        expect(v.props.style?.borderWidth).toBeUndefined();
        expect(v.props.style?.backgroundColor).toBeUndefined();
      });
      const joinText = (node: any): string => {
        const ch = node.children ?? node.props?.children;
        if (typeof ch === 'string' || typeof ch === 'number') return String(ch);
        if (Array.isArray(ch)) return ch.map((c: any) => (typeof c === 'string' || typeof c === 'number' ? String(c) : joinText(c))).join('');
        return '';
      };
      const textLeaves = phnTree!.root
        .findAllByType('Text' as any)
        .filter(t => /^\/[^/]+\/$/.test(joinText(t)));
      expect(textLeaves.map(t => joinText(t))).toEqual(['/k/', '/æ/', '/t/']);
      // /k/ completed stays bright white; /æ/ active has glow; /t/ upcoming is dimmed
      expect(textLeaves[0]!.props.style?.color).toBe('#FFFFFF');
      expect(textLeaves[1]!.props.style?.color).toBe('#FFFFFF');
      expect(textLeaves[1]!.props.style?.textShadowRadius).toBeGreaterThan(0);
      expect(textLeaves[2]!.props.style?.color).toBe('rgba(255, 255, 255, 0.30)');
    } finally {
      if (phnTree) {
        act(() => phnTree!.unmount());
      }
    }
  });

  it('vertically centers active parent line across LINE, WORD, SYLLABLE, and PHONEME modes without intra-line scroll jumps', () => {
    const {ScrollView, View} = require('react-native');
    const scrollSpy = jest
      .spyOn(ScrollView.prototype, 'scrollTo')
      .mockImplementation(() => {});

    useLyricsStore.getState().setDocument(sampleLineDoc, 'syllable');
    useLyricsStore.getState().updatePosition(1500, 'syllable');

    let viewTree: renderer.ReactTestRenderer | null = null;
    try {
      act(() => {
        viewTree = renderer.create(
          React.createElement(SynchronizedLyricsView, {
            document: useLyricsStore.getState().document,
            syncState: useLyricsStore.getState().syncState,
            styleSettings: DEFAULT_LYRICS_STYLE,
            presentation: 'apple_music',
            displayMode: 'syllable',
          }),
        );
      });

      const sv = viewTree!.root.findByType(ScrollView);
      // Viewport height = 400dp -> half = 200dp
      act(() => {
        sv.props.onLayout({nativeEvent: {layout: {height: 400}}});
      });

      // Measure the 3 parent line containers (direct React <View> wrappers around KaraokeLineText)
      const measuredViews = viewTree!.root.findAll(
        n => n.type === View && typeof n.props.onLayout === 'function',
      );
      expect(measuredViews.length).toBe(3);

      act(() => {
        measuredViews[0]!.props.onLayout({nativeEvent: {layout: {y: 184, height: 36}}});
        measuredViews[1]!.props.onLayout({nativeEvent: {layout: {y: 260, height: 40}}});
        measuredViews[2]!.props.onLayout({nativeEvent: {layout: {y: 340, height: 60}}});
      });

      scrollSpy.mockClear();

      // Advance within SAME line 0 (syllables/words inside line 0: 2100ms, 3200ms) -> ZERO scrollTo calls!
      act(() => {
        useLyricsStore.getState().updatePosition(2100, 'syllable');
        viewTree!.update(
          React.createElement(SynchronizedLyricsView, {
            document: useLyricsStore.getState().document,
            syncState: useLyricsStore.getState().syncState,
            styleSettings: DEFAULT_LYRICS_STYLE,
            presentation: 'apple_music',
            displayMode: 'syllable',
          }),
        );
        useLyricsStore.getState().updatePosition(3200, 'syllable');
        viewTree!.update(
          React.createElement(SynchronizedLyricsView, {
            document: useLyricsStore.getState().document,
            syncState: useLyricsStore.getState().syncState,
            styleSettings: DEFAULT_LYRICS_STYLE,
            presentation: 'apple_music',
            displayMode: 'syllable',
          }),
        );
      });
      expect(scrollSpy).not.toHaveBeenCalled();

      // Advance to line 1 (5000ms) -> scrolls smoothly to center line 1: (260 + 40/2) - 400/2 = 80
      act(() => {
        useLyricsStore.getState().updatePosition(5000, 'syllable');
        viewTree!.update(
          React.createElement(SynchronizedLyricsView, {
            document: useLyricsStore.getState().document,
            syncState: useLyricsStore.getState().syncState,
            styleSettings: DEFAULT_LYRICS_STYLE,
            presentation: 'apple_music',
            displayMode: 'syllable',
          }),
        );
      });
      expect(scrollSpy).toHaveBeenCalledWith({y: 80, animated: true});

      // Switch mode from SYLLABLE -> WORD -> parent line 1 STILL stays centered at y = 80!
      scrollSpy.mockClear();
      act(() => {
        useLyricsStore.getState().recomputeForMode('word');
        viewTree!.update(
          React.createElement(SynchronizedLyricsView, {
            document: useLyricsStore.getState().document,
            syncState: useLyricsStore.getState().syncState,
            styleSettings: DEFAULT_LYRICS_STYLE,
            presentation: 'apple_music',
            displayMode: 'word',
          }),
        );
      });
      // RequestAnimationFrame flush if scheduled
      expect(
        scrollSpy.mock.calls.length === 0 ||
          scrollSpy.mock.calls.some(([arg]: any[]) => arg?.y === 80),
      ).toBe(true);
    } finally {
      scrollSpy.mockRestore();
      if (viewTree) {
        act(() => viewTree!.unmount());
      }
    }
  });
});
