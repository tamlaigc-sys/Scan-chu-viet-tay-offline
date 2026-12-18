import { createWorker } from 'tesseract.js';
import type {
  CorrectionRule,
  DocLanguage,
  DocType,
  OcrEngineUsed,
} from '../types/document';
import {
  applyLearnedCorrections,
  buildAdaptationPromptContext,
  type AppliedCorrectionSummary,
} from './handwritingLearner';

export type OcrModePreference = 'auto' | 'offline';

export interface RunOcrInput {
  imageDataUrl: string;
  docType: DocType;
  language: DocLanguage;
  subjectId: string;
  subjectName?: string;
  rules: CorrectionRule[];
  modePreference: OcrModePreference;
  isOnline: boolean;
  onProgress?: (message: string, percent: number) => void;
}

export interface RunOcrResult {
  rawText: string;
  adaptedText: string;
  suggestedTitle: string;
  confidence: number;
  engineUsed: OcrEngineUsed;
  appliedCorrections: AppliedCorrectionSummary[];
  tags: string[];
  notice?: string;
}

function mapTesseractLang(lang: DocLanguage): string {
  if (lang === 'vi') return 'vie';
  if (lang === 'en') return 'eng';
  return 'vie+eng';
}

async function runOfflineTesseractOcr(
  imageDataUrl: string,
  language: DocLanguage,
  onProgress?: (message: string, percent: number) => void
): Promise<{ text: string; confidence: number }> {
  const tessLang = mapTesseractLang(language);
  onProgress?.(`Đang khởi chạy bộ quét Offline (${tessLang})…`, 15);

  const worker = await createWorker(tessLang, 1, {
    logger: (m) => {
      if (m.status === 'loading language traineddata') {
        onProgress?.('Đang tải gói ngôn ngữ Việt/Anh (lưu bộ nhớ đệm cho lần sau)…', 35);
      } else if (m.status === 'recognizing text') {
        const pct = Math.min(92, Math.round(45 + (m.progress || 0) * 47));
        onProgress?.(`Đang nhận diện ký tự Offline (${pct}%)…`, pct);
      }
    },
  });

  try {
    const result = await worker.recognize(imageDataUrl);
    const text = (result.data.text || '').trim();
    const confidence = Math.max(0.2, Math.min(0.99, (result.data.confidence || 75) / 100));
    return { text, confidence };
  } finally {
    await worker.terminate();
  }
}

async function runOnlineAiOcr(
  imageDataUrl: string,
  docType: DocType,
  language: DocLanguage,
  adaptationContext: string,
  onProgress?: (message: string, percent: number) => void
): Promise<{
  text: string;
  suggestedTitle: string;
  confidence: number;
  tags: string[];
}> {
  onProgress?.('Đang phân tích hình ảnh & chữ viết bằng mô hình nhận diện nâng cao…', 42);

  const mimeMatch = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/);
  const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';

  const response = await fetch('/api/ocr', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imageBase64: imageDataUrl,
      mimeType,
      docType,
      language,
      adaptationContext,
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Lỗi máy chủ OCR (${response.status})`);
  }

  return {
    text: String(data.text || '').trim(),
    suggestedTitle: String(data.suggestedTitle || 'Tài liệu vừa quét').trim(),
    confidence: typeof data.confidence === 'number' ? data.confidence : 0.92,
    tags: Array.isArray(data.tags) ? data.tags : [],
  };
}

/**
 * Orchestrates Online AI OCR + 100% Offline Tesseract OCR + Personal
 * Handwriting Adaptation Engine.
 */
export async function runHybridOcr(input: RunOcrInput): Promise<RunOcrResult> {
  const {
    imageDataUrl,
    docType,
    language,
    subjectId,
    subjectName,
    rules,
    modePreference,
    isOnline,
    onProgress,
  } = input;

  const shouldUseOnline = modePreference === 'auto' && isOnline;

  if (shouldUseOnline) {
    try {
      const adaptationContext = buildAdaptationPromptContext(rules, subjectName, subjectId);
      const aiResult = await runOnlineAiOcr(
        imageDataUrl,
        docType,
        language,
        adaptationContext,
        onProgress
      );

      onProgress?.('Đang áp dụng hồ sơ thích nghi chữ viết cá nhân…', 90);
      const adapted = applyLearnedCorrections(aiResult.text, rules, subjectId);
      onProgress?.('Hoàn tất quét tài liệu', 100);

      return {
        rawText: aiResult.text,
        adaptedText: adapted.correctedText,
        suggestedTitle: aiResult.suggestedTitle,
        confidence: aiResult.confidence,
        engineUsed: 'gemini-ai',
        appliedCorrections: adapted.appliedRules,
        tags: aiResult.tags,
      };
    } catch (onlineErr) {
      // Automatically fall back to local offline OCR if online OCR fails
      onProgress?.(
        'Kết nối trực tuyến không khả dụng, đang chuyển sang bộ quét Offline trên thiết bị…',
        25
      );
      try {
        const offlineRes = await runOfflineTesseractOcr(imageDataUrl, language, onProgress);
        const adapted = applyLearnedCorrections(offlineRes.text, rules, subjectId);
        onProgress?.('Hoàn tất quét Offline', 100);

        const firstLine = adapted.correctedText
          .split('\n')
          .map((l) => l.trim())
          .find((l) => l.length > 3);

        return {
          rawText: offlineRes.text,
          adaptedText: adapted.correctedText,
          suggestedTitle: firstLine ? firstLine.slice(0, 64) : 'Tài liệu quét Offline',
          confidence: offlineRes.confidence,
          engineUsed: 'offline-tesseract',
          appliedCorrections: adapted.appliedRules,
          tags: [docType === 'handwriting' ? 'viết tay' : 'tài liệu in', 'offline'],
          notice:
            onlineErr instanceof Error
              ? `Đã tự động chuyển sang Quét Offline trên thiết bị (${onlineErr.message}).`
              : 'Đã tự động chuyển sang Quét Offline trên thiết bị.',
        };
      } catch {
        throw onlineErr;
      }
    }
  }

  // Direct 100% Offline OCR Path
  try {
    const offlineRes = await runOfflineTesseractOcr(imageDataUrl, language, onProgress);
    onProgress?.('Đang áp dụng quy tắc chữ viết cá nhân…', 95);
    const adapted = applyLearnedCorrections(offlineRes.text, rules, subjectId);
    onProgress?.('Hoàn tất quét Offline', 100);

    const firstLine = adapted.correctedText
      .split('\n')
      .map((l) => l.trim())
      .find((l) => l.length > 3);

    return {
      rawText: offlineRes.text,
      adaptedText: adapted.correctedText,
      suggestedTitle: firstLine ? firstLine.slice(0, 64) : 'Tài liệu quét Offline',
      confidence: offlineRes.confidence,
      engineUsed: 'offline-tesseract',
      appliedCorrections: adapted.appliedRules,
      tags: [docType === 'handwriting' ? 'viết tay' : 'tài liệu in', 'offline'],
    };
  } catch {
    return {
      rawText: '',
      adaptedText: '',
      suggestedTitle: 'Ảnh tài liệu lưu Offline',
      confidence: 0,
      engineUsed: 'manual',
      appliedCorrections: [],
      tags: ['offline', 'chờ quét lại'],
      notice:
        'Thiết bị đang Offline và chưa tải sẵn gói ngôn ngữ OCR. Ảnh gốc đã được lưu an toàn — bạn có thể gõ ghi chú ngay hoặc quét lại khi có mạng.',
    };
  }
}
