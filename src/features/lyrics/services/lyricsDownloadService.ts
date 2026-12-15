import {fromLyricsDocumentToCanonical} from '../canonical/lyricsJsonParser';
import {CanonicalLyricsDocument} from '../canonical/canonicalSchema';
import {LyricsDocument} from '../models/lyrics';
import {lyricsLocalStorageService} from './lyricsLocalStorageService';

export interface DownloadLyricsResult {
  canonical: CanonicalLyricsDocument;
  filePath: string;
  filename: string;
}

export const lyricsDownloadService = {
  async downloadProviderDocument(doc: LyricsDocument): Promise<DownloadLyricsResult> {
    const canonical = fromLyricsDocumentToCanonical(doc, 'downloaded');
    const saved = await lyricsLocalStorageService.saveDocument(canonical, 'Downloads');
    return {
      canonical,
      filePath: saved.filePath,
      filename: saved.filename,
    };
  },
};
