import {DashLockNative} from '@/native/android/DashLockNative';
import {LocalLyricsFileResult} from '@/native/android/types';
import {CanonicalLyricsDocument, LocalLyricsIndexItem} from '../canonical/canonicalSchema';
import {parseCanonicalLyricsJson} from '../canonical/lyricsJsonParser';
import {validateCanonicalDocument} from '../canonical/lyricsJsonValidator';

export const lyricsLocalStorageService = {
  async saveDocument(
    doc: CanonicalLyricsDocument,
    category: 'Downloads' | 'Created' | 'Exports' = 'Downloads',
    customFilename: string | null = null,
  ): Promise<LocalLyricsFileResult> {
    const val = validateCanonicalDocument(doc);
    const toSave: CanonicalLyricsDocument = {
      ...doc,
      metadata: {
        ...doc.metadata,
        updatedAt: new Date().toISOString(),
      },
      processing: {
        ...doc.processing,
        validationWarnings: val.warnings,
      },
    };
    return DashLockNative.saveLyricsJson(
      category,
      toSave.metadata.artist,
      toSave.metadata.title,
      customFilename,
      JSON.stringify(toSave, null, 2),
    );
  },

  async exists(
    category: 'Downloads' | 'Created' | 'Exports',
    artist: string,
    title: string,
    customFilename: string | null = null,
  ): Promise<boolean> {
    return DashLockNative.checkLyricsFileExists(category, artist, title, customFilename);
  },

  async listAll(): Promise<LocalLyricsIndexItem[]> {
    const items = await DashLockNative.listLocalLyrics();
    return items.map(it => ({
      ...it,
      syncStatus: it.syncStatus as LocalLyricsIndexItem['syncStatus'],
    }));
  },

  async loadDocument(filePath: string): Promise<CanonicalLyricsDocument | null> {
    const raw = await DashLockNative.readLyricsJson(filePath);
    if (!raw) return null;
    return parseCanonicalLyricsJson(raw);
  },

  async deleteDocument(filePath: string): Promise<boolean> {
    return DashLockNative.deleteLyricsJson(filePath);
  },

  async renameDocument(filePath: string, newFilename: string): Promise<LocalLyricsFileResult | null> {
    return DashLockNative.renameLyricsJson(filePath, newFilename);
  },
};
