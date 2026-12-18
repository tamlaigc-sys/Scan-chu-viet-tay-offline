export type DocType = 'handwriting' | 'printed' | 'pdf';

export type DocLanguage = 'vi+en' | 'vi' | 'en';

export type OcrEngineUsed =
  | 'gemini-ai'
  | 'offline-tesseract'
  | 'offline-pdf-text'
  | 'manual';

export type ImageFilterMode = 'original' | 'document' | 'bw';

export interface SubjectCategory {
  id: string;
  name: string;
  description: string;
  colorHex: string;
  createdAt: number;
}

export interface ScannedPage {
  id: string;
  imageDataUrl: string;
  pageNumber: number;
  filterApplied: ImageFilterMode;
  rotation: number;
}

export interface ScannedDocument {
  id: string;
  title: string;
  subjectId: string;
  docType: DocType;
  language: DocLanguage;
  pages: ScannedPage[];
  rawOcrText: string;
  editedText: string;
  tags: string[];
  confidence: number;
  ocrEngine: OcrEngineUsed;
  createdAt: number;
  updatedAt: number;
  learnedCorrectionsCount: number;
}

export interface CorrectionRule {
  id: string;
  wrongText: string;
  correctText: string;
  subjectId: string; // 'global' or a specific subject id
  count: number;
  lastUsedAt: number;
  source: 'auto-learned' | 'manual';
}

export interface HandwritingProfile {
  rules: CorrectionRule[];
  totalScans: number;
  totalCorrectionsLearned: number;
  updatedAt: number;
}

export interface VaultBackupPayload {
  version: number;
  exportedAt: number;
  subjects: SubjectCategory[];
  documents: ScannedDocument[];
  profile: HandwritingProfile;
}

export type AppView = 'library' | 'scanner' | 'editor' | 'handwriting';
