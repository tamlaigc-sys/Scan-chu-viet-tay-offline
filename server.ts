import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

interface OcrRequestBody {
  imageBase64?: string;
  mimeType?: string;
  docType?: 'handwriting' | 'printed' | 'pdf';
  language?: 'vi+en' | 'vi' | 'en';
  adaptationContext?: string;
}

const OCR_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    text: {
      type: 'string',
      description:
        'Full, faithfully transcribed editable text preserving paragraphs, headings, bullet points, mathematical notation, and exact Vietnamese diacritics.',
    },
    suggestedTitle: {
      type: 'string',
      description: 'Concise descriptive title in Vietnamese or matching the document language.',
    },
    detectedLanguage: {
      type: 'string',
      description: 'One of: vi, en, vi+en',
    },
    confidence: {
      type: 'number',
      description: 'Estimated transcription confidence from 0.0 to 1.0.',
    },
    tags: {
      type: 'array',
      items: { type: 'string' },
      description: 'Up to 4 short lowercase keywords for search.',
    },
  },
  required: ['text', 'suggestedTitle', 'detectedLanguage', 'confidence', 'tags'],
};

async function startServer() {
  const app = express();

  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, hasGeminiKey: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.post('/api/ocr', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({
          error:
            'Chưa cấu hình khóa AI trực tuyến. Hãy chuyển sang chế độ Quét Offline trên thiết bị.',
          code: 'MISSING_API_KEY',
        });
      }

      const body = req.body as OcrRequestBody;
      const rawImage = body?.imageBase64?.trim();
      const mimeType = body?.mimeType || 'image/jpeg';
      const docType = body?.docType || 'handwriting';
      const language = body?.language || 'vi+en';
      const adaptationContext = body?.adaptationContext?.trim() || '';

      if (!rawImage) {
        return res.status(400).json({ error: 'Thiếu dữ liệu ảnh để nhận diện văn bản.' });
      }

      const cleanBase64 = rawImage.includes(',') ? rawImage.split(',')[1] : rawImage;

      const docTypeHint =
        docType === 'handwriting'
          ? 'This is a handwritten document/notebook page. Pay special attention to cursive strokes, Vietnamese tonal diacritics (sắc, huyền, hỏi, ngã, nặng, ă, â, đ, ê, ô, ơ, ư), mathematical symbols, and abbreviations.'
          : docType === 'pdf'
            ? 'This is a scanned PDF page. Preserve structured headings, tables (formatted cleanly with pipes or lines), and numbered lists.'
            : 'This is a printed document. Transcribe every word and structure faithfully with clean line breaks.';

      const languageHint =
        language === 'vi'
          ? 'Primary language is Vietnamese (Tiếng Việt).'
          : language === 'en'
            ? 'Primary language is English.'
            : 'The document may contain both Vietnamese (Tiếng Việt) and English mixed together. Preserve both languages accurately without translating.';

      const systemInstruction = [
        'You are a precision bilingual Vietnamese and English OCR & Handwriting Recognition engine.',
        docTypeHint,
        languageHint,
        'Do not summarize or omit content. Transcribe every visible line accurately so the user can edit it.',
        adaptationContext
          ? `Personal Handwriting Adaptation Profile (use these learned user writing patterns to disambiguate unclear words):\n${adaptationContext}`
          : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        system_instruction: systemInstruction,
        input: [
          {
            type: 'image',
            mime_type: mimeType,
            data: cleanBase64,
          },
          {
            type: 'text',
            text: 'Transcribe all visible text in this document image into clean, editable plain text with accurate formatting and Vietnamese/English spelling.',
          },
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: OCR_RESPONSE_SCHEMA,
        },
        store: false,
      });

      const jsonStr = interaction.output_text?.trim();
      if (!jsonStr) {
        return res.status(502).json({
          error: 'Không nhận được kết quả văn bản từ bộ nhận diện trực tuyến.',
        });
      }

      const parsed = JSON.parse(jsonStr);
      return res.json({
        text: typeof parsed.text === 'string' ? parsed.text : '',
        suggestedTitle:
          typeof parsed.suggestedTitle === 'string' && parsed.suggestedTitle.trim()
            ? parsed.suggestedTitle.trim()
            : 'Tài liệu vừa quét',
        detectedLanguage:
          parsed.detectedLanguage === 'vi' ||
          parsed.detectedLanguage === 'en' ||
          parsed.detectedLanguage === 'vi+en'
            ? parsed.detectedLanguage
            : language,
        confidence:
          typeof parsed.confidence === 'number'
            ? Math.max(0.1, Math.min(1, parsed.confidence))
            : 0.92,
        tags: Array.isArray(parsed.tags)
          ? parsed.tags.filter((t: unknown) => typeof t === 'string').slice(0, 5)
          : [],
      });
    } catch (err) {
      console.error('[api/ocr] error:', err);
      const message =
        err instanceof Error ? err.message : 'Lỗi không xác định khi quét trực tuyến.';
      return res.status(502).json({
        error: `Không thể quét trực tuyến lúc này (${message}). Bạn có thể dùng chế độ Quét Offline ngay lập tức.`,
      });
    }
  });

  if (isProduction) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sổ Quét server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
