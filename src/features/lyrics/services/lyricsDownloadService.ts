import {fromLyricsDocumentToCanonical} from '../canonical/lyricsJsonParser';
import {CanonicalLyricsDocument} from '../canonical/canonicalSchema';
import {validateCanonicalDocument} from '../canonical/lyricsJsonValidator';
import {LyricsDocument} from '../models/lyrics';
import {lyricsExportService} from './lyricsExportService';
import {lyricsLocalStorageService} from './lyricsLocalStorageService';
import {
  buildDashLockPhonemeDownloadDocument,
  buildSuggestedPhonemeJsonFilename,
  extractSourceRawFile,
  SourceRawFileDescriptor,
} from './lyricsPhonemeExportConverter';

export interface DownloadLyricsResult {
  canonical: CanonicalLyricsDocument;
  filePath: string;
  filename: string;
}

export interface DownloadPhonemeJsonResult extends DownloadLyricsResult {
  safUri: string | null;
  warnings: string[];
}

export interface DownloadSourceFileResult {
  descriptor: SourceRawFileDescriptor;
  safUri: string | null;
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

  /**
   * Analyzes original source timings, preserves source/manual timings at confidence 1 (100%),
   * generates missing deeper hierarchy down to PHONEME at confidence 0 (0%),
   * saves to local Downloads library, and exports the converted DashLock JSON via SAF.
   */
  async downloadConvertedPhonemeJson(
    lyricsDoc: LyricsDocument | null,
    existingCanonical?: CanonicalLyricsDocument | null,
  ): Promise<DownloadPhonemeJsonResult> {
    const converted = buildDashLockPhonemeDownloadDocument(lyricsDoc, existingCanonical);
    const val = validateCanonicalDocument(converted);
    if (!val.valid) {
      throw new Error(`Validation failed: ${val.errors[0]}`);
    }
    const suggestedName = buildSuggestedPhonemeJsonFilename(converted);
    const saved = await lyricsLocalStorageService.saveDocument(
      converted,
      'Downloads',
      suggestedName,
    );
    const jsonString = JSON.stringify(converted, null, 2);
    const safUri = await lyricsExportService.exportRawContentToUserFolder(
      suggestedName,
      jsonString,
      'application/json',
    );
    return {
      canonical: converted,
      filePath: saved.filePath,
      filename: saved.filename,
      safUri,
      warnings: val.warnings,
    };
  },

  /**
   * Downloads the raw original source file (.lrc, .ttml, .yrc, .json, .txt) via Android SAF.
   */
  async downloadRawSourceFile(
    lyricsDoc?: LyricsDocument | null,
    existingCanonical?: CanonicalLyricsDocument | null,
  ): Promise<DownloadSourceFileResult> {
    const descriptor = extractSourceRawFile(lyricsDoc, existingCanonical);
    if (!descriptor || !descriptor.content.trim()) {
      throw new Error('No raw source lyrics content is available to download.');
    }
    const safUri = await lyricsExportService.exportRawContentToUserFolder(
      descriptor.suggestedFilename,
      descriptor.content,
      descriptor.mimeType,
    );
    return {descriptor, safUri};
  },
};
