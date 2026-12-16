jest.mock('react-native-reanimated', () => {
  const React = require('react');
  const {View} = require('react-native');
  return {
    __esModule: true,
    default: {
      View: ({children, ...rest}: any) => React.createElement(View, rest, children),
    },
    useAnimatedStyle: (fn: () => any) => fn(),
    withTiming: (val: any) => val,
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
import {LyricsDocument} from '@/features/lyrics/models/lyrics';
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

  it('renders [LINE][WORD][SYLLABLE][PHONEME] toggle with WORD default and switches live widget rendering across all 4 modes', () => {
    const expandMock = jest.fn();
    useLyricsStore.getState().setDocument(sampleLineDoc, 'word');
    useLyricsStore.getState().updatePosition(3000, 'word');

    let tree: renderer.ReactTestRenderer | null = null;
    try {
      act(() => {
        tree = renderer.create(React.createElement(LyricsWidget, {onOpenFullScreen: expandMock}));
      });

      const buttons = tree!.root
        .findAllByType(Pressable)
        .filter(n => n.props.accessibilityRole === 'button');
      const labels = buttons.map(b => b.findAllByType('Text' as any)[0]?.props.children);
      expect(labels).toEqual(['LINE', 'WORD', 'SYLLABLE', 'PHONEME']);

      // WORD is selected by default
      expect(buttons[1]!.props.accessibilityState).toEqual({selected: true});
      expect(buttons[0]!.props.accessibilityState).toEqual({selected: false});

      // Verify Expand button works
      const expandPressable = tree!.root
        .findAllByType(Pressable)
        .find(p => p.findAllByType('Text' as any).some(t => t.props.children === 'Expand ↗'));
      expect(expandPressable).toBeTruthy();
      act(() => {
        expandPressable!.props.onPress();
      });
      expect(expandMock).toHaveBeenCalledTimes(1);

      // Helper to collect concatenated rendered text strings (including nested <Text> spans)
      const extractText = (item: any): string => {
        if (typeof item === 'string' || typeof item === 'number') return String(item);
        if (Array.isArray(item)) return item.map(extractText).join('');
        if (item && item.children) return extractText(item.children);
        return '';
      };
      const getTextValues = () =>
        tree!.root
          .findAllByType('Text' as any)
          .map(node => extractText(node.children));

      // WORD mode renders individual word tokens ("Under", "the", "moonlight"), NOT merged full line string
      const wordTexts = getTextValues();
      expect(wordTexts).toContain('Under');
      expect(wordTexts).toContain('moonlight');
      expect(wordTexts).toContain('love,');
      expect(wordTexts).not.toContain('Under the moonlight');

      // Switch to SYLLABLE -> joins syllables into natural unbroken words with ZERO hyphens or boxes
      act(() => {
        buttons[2]!.props.onPress();
      });
      expect(useSettingsStore.getState().lyricsDisplayMode).toBe('syllable');
      const sylTexts = getTextValues();
      expect(sylTexts).not.toContain('-');
      expect(sylTexts.some(t => t.includes('Beau') || t.includes('beau'))).toBe(true);
      expect(sylTexts.some(t => t.includes('Under the moonlight'))).toBe(true);

      // Switch to PHONEME -> renders IPA phoneme tokens for active lines, advancing playback highlights /k/ /æ/ /t/ in "cat"
      act(() => {
        buttons[3]!.props.onPress();
        useLyricsStore.getState().updatePosition(10000, 'phoneme');
      });
      expect(useSettingsStore.getState().lyricsDisplayMode).toBe('phoneme');
      const phnTexts = getTextValues();
      expect(phnTexts).toContain('/k/');
      expect(phnTexts).toContain('/æ/');
      expect(phnTexts).toContain('/t/');

      // Switch to LINE -> renders complete line string at current playback position
      act(() => {
        buttons[0]!.props.onPress();
      });
      expect(useSettingsStore.getState().lyricsDisplayMode).toBe('line');
      const lineTexts = getTextValues();
      expect(lineTexts).toContain('One love, two mouths');
      expect(lineTexts).toContain('Beautiful cat');
    } finally {
      if (tree) {
        act(() => {
          tree!.unmount();
        });
      }
    }
  });

  it('builds unbroken character-range specs and computes 0%..100% syllable sweep + completed warmth cleanly', () => {
    const resolved = resolveLyricsHierarchyForDisplay(sampleLineDoc, 'syllable').resolvedDoc!;
    const spec = buildKaraokeLineSpec(resolved.lines[2]!); // "Beautiful cat"

    expect(spec.fullText).toBe('Beautiful cat');
    expect(spec.fullText).not.toContain('-');
    expect(spec.ranges.length).toBeGreaterThanOrEqual(3);

    // Every internal syllable range must slice exact characters inside uninterrupted fullText
    for (const r of spec.ranges) {
      expect(spec.fullText.slice(r.startChar, r.endChar)).toBe(r.text);
      expect(r.endMs).toBeGreaterThanOrEqual(r.startMs);
    }

    // Verify 0% -> 25% -> 50% -> 75% -> 100% progress + smooth post-completion fade
    const range = {startMs: 1000, endMs: 1400};
    expect(computeSyllableHighlightFrame(range, 900)).toEqual({
      state: 'upcoming',
      progress: 0,
      completedWarmth: 0,
    });
    expect(computeSyllableHighlightFrame(range, 1000)).toMatchObject({
      state: 'active',
      progress: 0,
    });
    expect(computeSyllableHighlightFrame(range, 1100).progress).toBeCloseTo(0.25, 2);
    expect(computeSyllableHighlightFrame(range, 1200).progress).toBeCloseTo(0.5, 2);
    expect(computeSyllableHighlightFrame(range, 1300).progress).toBeCloseTo(0.75, 2);
    const doneNow = computeSyllableHighlightFrame(range, 1400);
    expect(doneNow.state).toBe('completed');
    expect(doneNow.completedWarmth).toBeCloseTo(1, 2);
    const fadedLater = computeSyllableHighlightFrame(range, 1900);
    expect(fadedLater.state).toBe('completed');
    expect(fadedLater.completedWarmth).toBe(0);

    // Verify KaraokeLineText renders single unbroken natural line without hyphens or boxes
    let kTree: renderer.ReactTestRenderer | null = null;
    try {
      act(() => {
        kTree = renderer.create(
          React.createElement(KaraokeLineText, {
            line: resolved.lines[2]!,
            isActive: true,
            isPast: false,
            fontSize: 24,
            lineSpacing: 1.24,
            textAlign: 'center',
            enableGlow: true,
            basePositionMs: 9000,
            baseUpdatedAtMs: 0,
            isPlaying: false,
            playbackSpeed: 1,
            fallbackPositionMs: 9000,
          }),
        );
      });
      const rootTexts = kTree!.root.findAllByType('Text' as any);
      // Outer Text parent concatenates spans into exact unbroken "Beautiful cat"
      const outer = rootTexts[0]!;
      const joined = kTree!.root
        .findAllByType('Text' as any)
        .slice(1)
        .map(t => (Array.isArray(t.props.children) ? t.props.children.join('') : String(t.props.children ?? '')))
        .join('');
      expect(joined).toBe('Beautiful cat');
      expect(joined).not.toContain('-');
      expect(outer.props.style).toBeTruthy();
      expect(kTree!.root.findAllByType('View' as any)).toHaveLength(0); // Zero View boxes around syllables!
    } finally {
      if (kTree) {
        act(() => {
          kTree!.unmount();
        });
      }
    }
  });
});
