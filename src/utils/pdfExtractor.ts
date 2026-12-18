import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ExtractedPdfResult {
  pageImages: string[];
  embeddedText: string;
  pageCount: number;
  hasSelectableText: boolean;
}

/**
 * Extracts selectable text and renders preview images from a PDF file
 * completely offline in the browser using pdfjs-dist.
 */
export async function extractPdfOffline(
  file: File,
  maxPages = 8,
  onProgress?: (label: string) => void
): Promise<ExtractedPdfResult> {
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;

  const totalToProcess = Math.min(pdf.numPages, maxPages);
  const pageImages: string[] = [];
  const textParts: string[] = [];

  for (let pageNum = 1; pageNum <= totalToProcess; pageNum++) {
    onProgress?.(`Đang đọc trang PDF ${pageNum}/${totalToProcess}…`);
    const page = await pdf.getPage(pageNum);

    // 1. Extract digital embedded text layer
    const textContent = await page.getTextContent();
    const items = textContent.items as Array<{ str?: string; hasEOL?: boolean }>;
    let pageText = '';
    for (const item of items) {
      if (typeof item.str === 'string') {
        pageText += item.str;
        pageText += item.hasEOL ? '\n' : ' ';
      }
    }
    const cleaned = pageText.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    if (cleaned) {
      textParts.push(
        totalToProcess > 1 ? `--- Trang ${pageNum} ---\n${cleaned}` : cleaned
      );
    }

    // 2. Render page thumbnail/scan image onto canvas
    const viewport = page.getViewport({ scale: 1.5 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      pageImages.push(canvas.toDataURL('image/jpeg', 0.86));
    }
  }

  const combinedText = textParts.join('\n\n').trim();
  return {
    pageImages,
    embeddedText: combinedText,
    pageCount: pdf.numPages,
    hasSelectableText: combinedText.replace(/\s+/g, '').length >= 20,
  };
}
