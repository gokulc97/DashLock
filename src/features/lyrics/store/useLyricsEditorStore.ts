import {create} from 'zustand';
import {
  CanonicalLyricsDocument,
  CanonicalSyllable,
  createStableId,
} from '../canonical/canonicalSchema';
import {CanonicalValidationReport, validateCanonicalDocument} from '../canonical/lyricsJsonValidator';
import {lyricsLocalStorageService} from '../services/lyricsLocalStorageService';
import {
  finalizeDocumentUpdate,
  updateLineTiming,
  updatePhonemeTiming,
  updateSyllableTiming,
  updateWordTiming,
} from '../services/lyricsTimingService';
import {generateEstimatedPhonemes} from '../services/phonemeGenerationService';
import {
  generateEstimatedSyllableTimings,
  mergeTwoSyllables,
  resequenceSyllables,
  splitSyllableAtMidpoint,
} from '../services/syllableSegmentationService';
import {generateEstimatedWordTimings} from '../services/wordSegmentationService';

export type EditorMode = 'line' | 'word' | 'syllable' | 'phoneme';

interface LyricsEditorStore {
  document: CanonicalLyricsDocument | null;
  filePath: string | null;
  mode: EditorMode;
  allowOverlap: boolean;
  selectedLineId: string | null;
  selectedWordId: string | null;
  selectedSyllableId: string | null;
  selectedPhonemeId: string | null;
  undoStack: CanonicalLyricsDocument[];
  redoStack: CanonicalLyricsDocument[];
  validation: CanonicalValidationReport | null;
  isDirty: boolean;
  lastSavedAt: string | null;
  waveformPeaks: number[];

  loadFromFile: (filePath: string) => Promise<void>;
  loadDocument: (doc: CanonicalLyricsDocument, filePath?: string | null) => void;
  setMode: (mode: EditorMode) => void;
  setAllowOverlap: (allow: boolean) => void;
  selectLine: (lineId: string | null) => void;
  selectWord: (wordId: string | null) => void;
  selectSyllable: (syllableId: string | null) => void;
  selectPhoneme: (phonemeId: string | null) => void;
  setWaveformPeaks: (peaks: number[]) => void;

  commitChange: (nextDoc: CanonicalLyricsDocument) => void;
  undo: () => void;
  redo: () => void;
  saveNow: () => Promise<void>;
  resetToOriginalSnapshot: () => void;

  // Stage actions
  editLineTime: (lineId: string, startMs: number, endMs: number) => void;
  generateWordsForLine: (lineId: string) => void;
  generateWordsForAllLines: () => void;
  editWordTime: (lineId: string, wordId: string, startMs: number, endMs: number) => void;
  generateSyllablesForWord: (lineId: string, wordId: string) => void;
  generateSyllablesForLine: (lineId: string) => void;
  editSyllableTime: (lineId: string, wordId: string, syllableId: string, startMs: number, endMs: number) => void;
  editSyllableText: (lineId: string, wordId: string, syllableId: string, text: string) => void;
  addSyllableToWord: (lineId: string, wordId: string, text: string) => void;
  removeSyllableFromWord: (lineId: string, wordId: string, syllableId: string) => void;
  mergeSyllablesInWord: (lineId: string, wordId: string, firstIndex: number) => void;
  splitSyllableInWord: (lineId: string, wordId: string, index: number) => void;
  reorderSyllableInWord: (lineId: string, wordId: string, index: number, delta: -1 | 1) => void;
  generatePhonemesForSyllable: (lineId: string, wordId: string, syllableId: string) => void;
  generatePhonemesForLine: (lineId: string) => void;
  editPhonemeTime: (
    lineId: string,
    wordId: string,
    syllableId: string,
    phonemeId: string,
    startMs: number,
    endMs: number,
  ) => void;
}

let autosaveTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleAutosave(saveFn: () => Promise<void>) {
  if (autosaveTimer) clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(() => {
    saveFn().catch(() => {});
  }, 1200);
}

export const useLyricsEditorStore = create<LyricsEditorStore>((set, get) => ({
  document: null,
  filePath: null,
  mode: 'line',
  allowOverlap: false,
  selectedLineId: null,
  selectedWordId: null,
  selectedSyllableId: null,
  selectedPhonemeId: null,
  undoStack: [],
  redoStack: [],
  validation: null,
  isDirty: false,
  lastSavedAt: null,
  waveformPeaks: [],

  loadFromFile: async filePath => {
    const doc = await lyricsLocalStorageService.loadDocument(filePath);
    if (!doc) return;
    get().loadDocument(doc, filePath);
  },

  loadDocument: (doc, filePath = null) => {
    const firstLine = doc.tracks[0]?.lines[0];
    const firstWord = firstLine?.words[0];
    const firstSyl = firstWord?.syllables[0];
    set({
      document: doc,
      filePath,
      selectedLineId: firstLine?.id ?? null,
      selectedWordId: firstWord?.id ?? null,
      selectedSyllableId: firstSyl?.id ?? null,
      selectedPhonemeId: firstSyl?.phonemes[0]?.id ?? null,
      undoStack: [],
      redoStack: [],
      validation: validateCanonicalDocument(doc),
      isDirty: false,
    });
  },

  setMode: mode => set({mode}),
  setAllowOverlap: allowOverlap => set({allowOverlap}),
  selectLine: selectedLineId => {
    const doc = get().document;
    const line = doc?.tracks[0]?.lines.find(l => l.id === selectedLineId);
    const w = line?.words[0];
    const s = w?.syllables[0];
    set({
      selectedLineId,
      selectedWordId: w?.id ?? null,
      selectedSyllableId: s?.id ?? null,
      selectedPhonemeId: s?.phonemes[0]?.id ?? null,
    });
  },
  selectWord: selectedWordId => {
    const doc = get().document;
    const line = doc?.tracks[0]?.lines.find(l => l.id === get().selectedLineId);
    const w = line?.words.find(item => item.id === selectedWordId);
    const s = w?.syllables[0];
    set({
      selectedWordId,
      selectedSyllableId: s?.id ?? null,
      selectedPhonemeId: s?.phonemes[0]?.id ?? null,
    });
  },
  selectSyllable: selectedSyllableId => {
    const doc = get().document;
    const line = doc?.tracks[0]?.lines.find(l => l.id === get().selectedLineId);
    const w = line?.words.find(item => item.id === get().selectedWordId);
    const s = w?.syllables.find(item => item.id === selectedSyllableId);
    set({
      selectedSyllableId,
      selectedPhonemeId: s?.phonemes[0]?.id ?? null,
    });
  },
  selectPhoneme: selectedPhonemeId => set({selectedPhonemeId}),
  setWaveformPeaks: waveformPeaks => set({waveformPeaks}),

  commitChange: nextDoc => {
    const prev = get().document;
    if (!prev) return;
    const validation = validateCanonicalDocument(nextDoc);
    set(state => ({
      document: nextDoc,
      undoStack: [...state.undoStack.slice(-29), prev],
      redoStack: [],
      validation,
      isDirty: true,
    }));
    scheduleAutosave(get().saveNow);
  },

  undo: () => {
    const {undoStack, document} = get();
    if (!document || undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1]!;
    set(state => ({
      document: prev,
      undoStack: state.undoStack.slice(0, -1),
      redoStack: [...state.redoStack, document],
      validation: validateCanonicalDocument(prev),
      isDirty: true,
    }));
    scheduleAutosave(get().saveNow);
  },

  redo: () => {
    const {redoStack, document} = get();
    if (!document || redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1]!;
    set(state => ({
      document: next,
      redoStack: state.redoStack.slice(0, -1),
      undoStack: [...state.undoStack, document],
      validation: validateCanonicalDocument(next),
      isDirty: true,
    }));
    scheduleAutosave(get().saveNow);
  },

  saveNow: async () => {
    const {document, filePath} = get();
    if (!document) return;
    const category =
      document.metadata.sourceType === 'created' ? 'Created' : 'Downloads';
    const existingName = filePath?.split(/[/\\]/).pop() ?? null;
    const saved = await lyricsLocalStorageService.saveDocument(document, category, existingName);
    set({
      filePath: saved.filePath,
      isDirty: false,
      lastSavedAt: new Date().toLocaleTimeString(),
    });
  },

  resetToOriginalSnapshot: () => {
    const doc = get().document;
    const snap = doc?.processing.originalImportedSnapshot;
    if (!doc || !snap) return;
    const restored = finalizeDocumentUpdate(
      {
        ...doc,
        tracks: JSON.parse(JSON.stringify(snap.tracks)),
      },
      false,
    );
    get().commitChange(restored);
  },

  editLineTime: (lineId, startMs, endMs) => {
    const doc = get().document;
    if (!doc) return;
    get().commitChange(updateLineTiming(doc, lineId, startMs, endMs));
  },

  generateWordsForLine: lineId => {
    const doc = get().document;
    if (!doc) return;
    const tracks = doc.tracks.map(t => ({
      ...t,
      lines: t.lines.map(l =>
        l.id === lineId ? {...l, words: generateEstimatedWordTimings(l)} : l,
      ),
    }));
    const updated = finalizeDocumentUpdate({...doc, tracks}, false);
    get().commitChange(updated);
    const newFirst = updated.tracks[0]?.lines.find(l => l.id === lineId)?.words[0]?.id ?? null;
    set({selectedWordId: newFirst});
  },

  generateWordsForAllLines: () => {
    const doc = get().document;
    if (!doc) return;
    const tracks = doc.tracks.map(t => ({
      ...t,
      lines: t.lines.map(l =>
        l.endMs > l.startMs ? {...l, words: generateEstimatedWordTimings(l)} : l,
      ),
    }));
    get().commitChange(finalizeDocumentUpdate({...doc, tracks}, false));
  },

  editWordTime: (lineId, wordId, startMs, endMs) => {
    const doc = get().document;
    if (!doc) return;
    get().commitChange(updateWordTiming(doc, lineId, wordId, startMs, endMs, get().allowOverlap));
  },

  generateSyllablesForWord: (lineId, wordId) => {
    const doc = get().document;
    if (!doc) return;
    const lang = doc.metadata.language;
    const tracks = doc.tracks.map(t => ({
      ...t,
      lines: t.lines.map(l =>
        l.id !== lineId
          ? l
          : {
              ...l,
              words: l.words.map(w =>
                w.id === wordId
                  ? {...w, syllables: generateEstimatedSyllableTimings(w, lang)}
                  : w,
              ),
            },
      ),
    }));
    const updated = finalizeDocumentUpdate({...doc, tracks}, false);
    get().commitChange(updated);
    const firstSyl = updated.tracks[0]?.lines
      .find(l => l.id === lineId)
      ?.words.find(w => w.id === wordId)?.syllables[0]?.id;
    set({selectedSyllableId: firstSyl ?? null});
  },

  generateSyllablesForLine: lineId => {
    const doc = get().document;
    if (!doc) return;
    const lang = doc.metadata.language;
    const tracks = doc.tracks.map(t => ({
      ...t,
      lines: t.lines.map(l =>
        l.id !== lineId
          ? l
          : {
              ...l,
              words: l.words.map(w => ({
                ...w,
                syllables: generateEstimatedSyllableTimings(w, lang),
              })),
            },
      ),
    }));
    get().commitChange(finalizeDocumentUpdate({...doc, tracks}, false));
  },

  editSyllableTime: (lineId, wordId, syllableId, startMs, endMs) => {
    const doc = get().document;
    if (!doc) return;
    get().commitChange(
      updateSyllableTiming(doc, lineId, wordId, syllableId, startMs, endMs, get().allowOverlap),
    );
  },

  editSyllableText: (lineId, wordId, syllableId, text) => {
    const doc = get().document;
    if (!doc) return;
    const tracks = doc.tracks.map(t => ({
      ...t,
      lines: t.lines.map(l =>
        l.id !== lineId
          ? l
          : {
              ...l,
              words: l.words.map(w =>
                w.id !== wordId
                  ? w
                  : {
                      ...w,
                      syllables: w.syllables.map(s =>
                        s.id === syllableId ? {...s, text} : s,
                      ),
                    },
              ),
            },
      ),
    }));
    get().commitChange(finalizeDocumentUpdate({...doc, tracks}));
  },

  addSyllableToWord: (lineId, wordId, text) => {
    const doc = get().document;
    if (!doc) return;
    const tracks = doc.tracks.map(t => ({
      ...t,
      lines: t.lines.map(l =>
        l.id !== lineId
          ? l
          : {
              ...l,
              words: l.words.map(w => {
                if (w.id !== wordId) return w;
                const lastEnd = w.syllables[w.syllables.length - 1]?.endMs ?? w.startMs;
                const newEnd = w.endMs;
                const newStart = Math.min(lastEnd, Math.max(w.startMs, newEnd - 20));
                const added: CanonicalSyllable = {
                  id: createStableId('syl'),
                  sequence: w.syllables.length + 1,
                  text: text.trim() || 'syl',
                  startMs: newStart,
                  endMs: Math.max(newStart + 20, newEnd),
                  stress: 'unstressed',
                  timingOrigin: 'manually_verified',
                  confidence: null,
                  phonemes: [],
                };
                return {...w, syllables: resequenceSyllables([...w.syllables, added])};
              }),
            },
      ),
    }));
    get().commitChange(finalizeDocumentUpdate({...doc, tracks}));
  },

  removeSyllableFromWord: (lineId, wordId, syllableId) => {
    const doc = get().document;
    if (!doc) return;
    const tracks = doc.tracks.map(t => ({
      ...t,
      lines: t.lines.map(l =>
        l.id !== lineId
          ? l
          : {
              ...l,
              words: l.words.map(w =>
                w.id !== wordId
                  ? w
                  : {
                      ...w,
                      syllables: resequenceSyllables(
                        w.syllables.filter(s => s.id !== syllableId),
                      ),
                    },
              ),
            },
      ),
    }));
    get().commitChange(finalizeDocumentUpdate({...doc, tracks}));
  },

  mergeSyllablesInWord: (lineId, wordId, firstIndex) => {
    const doc = get().document;
    if (!doc) return;
    const tracks = doc.tracks.map(t => ({
      ...t,
      lines: t.lines.map(l =>
        l.id !== lineId
          ? l
          : {
              ...l,
              words: l.words.map(w =>
                w.id !== wordId
                  ? w
                  : {...w, syllables: mergeTwoSyllables(w.syllables, firstIndex)},
              ),
            },
      ),
    }));
    get().commitChange(finalizeDocumentUpdate({...doc, tracks}));
  },

  splitSyllableInWord: (lineId, wordId, index) => {
    const doc = get().document;
    if (!doc) return;
    const tracks = doc.tracks.map(t => ({
      ...t,
      lines: t.lines.map(l =>
        l.id !== lineId
          ? l
          : {
              ...l,
              words: l.words.map(w =>
                w.id !== wordId
                  ? w
                  : {...w, syllables: splitSyllableAtMidpoint(w.syllables, index)},
              ),
            },
      ),
    }));
    get().commitChange(finalizeDocumentUpdate({...doc, tracks}));
  },

  reorderSyllableInWord: (lineId, wordId, index, delta) => {
    const doc = get().document;
    if (!doc) return;
    const tracks = doc.tracks.map(t => ({
      ...t,
      lines: t.lines.map(l =>
        l.id !== lineId
          ? l
          : {
              ...l,
              words: l.words.map(w => {
                if (w.id !== wordId) return w;
                const targetIdx = index + delta;
                if (targetIdx < 0 || targetIdx >= w.syllables.length) return w;
                const copy = [...w.syllables];
                const [item] = copy.splice(index, 1);
                if (item) copy.splice(targetIdx, 0, item);
                return {...w, syllables: resequenceSyllables(copy)};
              }),
            },
      ),
    }));
    get().commitChange(finalizeDocumentUpdate({...doc, tracks}));
  },

  generatePhonemesForSyllable: (lineId, wordId, syllableId) => {
    const doc = get().document;
    if (!doc) return;
    const lang = doc.metadata.language;
    const tracks = doc.tracks.map(t => ({
      ...t,
      lines: t.lines.map(l =>
        l.id !== lineId
          ? l
          : {
              ...l,
              words: l.words.map(w =>
                w.id !== wordId
                  ? w
                  : {
                      ...w,
                      syllables: w.syllables.map(s =>
                        s.id === syllableId
                          ? {...s, phonemes: generateEstimatedPhonemes(s, lang)}
                          : s,
                      ),
                    },
              ),
            },
      ),
    }));
    get().commitChange(finalizeDocumentUpdate({...doc, tracks}, false));
  },

  generatePhonemesForLine: lineId => {
    const doc = get().document;
    if (!doc) return;
    const lang = doc.metadata.language;
    const tracks = doc.tracks.map(t => ({
      ...t,
      lines: t.lines.map(l =>
        l.id !== lineId
          ? l
          : {
              ...l,
              words: l.words.map(w => ({
                ...w,
                syllables: w.syllables.map(s => ({
                  ...s,
                  phonemes: generateEstimatedPhonemes(s, lang),
                })),
              })),
            },
      ),
    }));
    get().commitChange(finalizeDocumentUpdate({...doc, tracks}, false));
  },

  editPhonemeTime: (lineId, wordId, syllableId, phonemeId, startMs, endMs) => {
    const doc = get().document;
    if (!doc) return;
    get().commitChange(
      updatePhonemeTiming(
        doc,
        lineId,
        wordId,
        syllableId,
        phonemeId,
        startMs,
        endMs,
        get().allowOverlap,
      ),
    );
  },
}));
