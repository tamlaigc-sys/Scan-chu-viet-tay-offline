import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  FileDown,
  PenTool,
  RefreshCw,
  RotateCw,
  Save,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  CorrectionRule,
  DocLanguage,
  DocType,
  ImageFilterMode,
  ScannedDocument,
  SubjectCategory,
} from '../types/document';
import {
  applyLearnedCorrections,
  extractCorrectionsFromDiff,
  type DiscoveredCorrection,
} from '../utils/handwritingLearner';

interface DocumentEditorViewProps {
  document: ScannedDocument;
  subjects: SubjectCategory[];
  rules: CorrectionRule[];
  onBack: () => void;
  onSaveAndLearn: (
    updatedDoc: ScannedDocument,
    discoveredCorrections: DiscoveredCorrection[]
  ) => void;
  onDeleteDocument: (docId: string) => void;
}

const ENGINE_LABELS: Record<string, string> = {
  'gemini-ai': 'AI trực tuyến',
  'offline-tesseract': 'OCR Offline trên thiết bị',
  'offline-pdf-text': 'Trích xuất PDF Offline',
  manual: 'Nhập thủ công Offline',
};

export const DocumentEditorView: React.FC<DocumentEditorViewProps> = ({
  document: doc,
  subjects,
  rules,
  onBack,
  onSaveAndLearn,
}) => {
  const [title, setTitle] = useState(doc.title);
  const [subjectId, setSubjectId] = useState(doc.subjectId);
  const [docType, setDocType] = useState<DocType>(doc.docType);
  const [language, setLanguage] = useState<DocLanguage>(doc.language);
  const [editedText, setEditedText] = useState(doc.editedText);
  const [tagsText, setTagsText] = useState(doc.tags.join(', '));

  const [activePageIdx, setActivePageIdx] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(doc.pages[0]?.rotation ?? 0);
  const [previewFilter, setPreviewFilter] = useState<ImageFilterMode>(
    doc.pages[0]?.filterApplied ?? 'original'
  );
  const [copied, setCopied] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{
    message: string;
    learned: DiscoveredCorrection[];
  } | null>(null);
  const [titleError, setTitleError] = useState('');

  useEffect(() => {
    setTitle(doc.title);
    setSubjectId(doc.subjectId);
    setDocType(doc.docType);
    setLanguage(doc.language);
    setEditedText(doc.editedText);
    setTagsText(doc.tags.join(', '));
    setActivePageIdx(0);
    setZoom(1);
    setRotation(doc.pages[0]?.rotation ?? 0);
    setPreviewFilter(doc.pages[0]?.filterApplied ?? 'original');
    setSaveFeedback(null);
    setTitleError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc.id]);

  const activePage = doc.pages[activePageIdx] ?? doc.pages[0];

  const wordCount = useMemo(() => {
    const trimmed = editedText.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }, [editedText]);

  const pendingDiffs = useMemo(() => {
    const rawDiffs = extractCorrectionsFromDiff(doc.rawOcrText, editedText);
    const existingSet = new Set(
      rules.map((r) => `${r.wrongText.toLowerCase()}=>${r.correctText.toLowerCase()}`)
    );
    return rawDiffs.filter(
      (d) => !existingSet.has(`${d.wrongText.toLowerCase()}=>${d.correctText.toLowerCase()}`)
    );
  }, [doc.rawOcrText, editedText, rules]);

  const hasUnsavedChanges =
    title !== doc.title ||
    subjectId !== doc.subjectId ||
    docType !== doc.docType ||
    language !== doc.language ||
    editedText !== doc.editedText ||
    tagsText !== doc.tags.join(', ');

  const handleSave = () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setTitleError('Tiêu đề tài liệu không được để trống.');
      return;
    }

    const discovered = pendingDiffs;
    const parsedTags = tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const updatedPages = doc.pages.map((p, idx) =>
      idx === activePageIdx
        ? { ...p, rotation, filterApplied: previewFilter }
        : p
    );

    const updatedDoc: ScannedDocument = {
      ...doc,
      title: cleanTitle,
      subjectId,
      docType,
      language,
      rawOcrText: editedText,
      editedText,
      tags: parsedTags,
      pages: updatedPages,
      updatedAt: Date.now(),
      learnedCorrectionsCount: doc.learnedCorrectionsCount + discovered.length,
    };

    onSaveAndLearn(updatedDoc, discovered);
    setSaveFeedback({
      message:
        discovered.length > 0
          ? `Đã lưu văn bản và học thêm ${discovered.length} quy tắc chữ viết mới cho các lần quét sau.`
          : 'Đã lưu thay đổi vào bộ nhớ Offline trên thiết bị.',
      learned: discovered,
    });
  };

  const handleApplyProfileRules = () => {
    const applied = applyLearnedCorrections(editedText, rules, subjectId);
    if (applied.totalReplacements > 0) {
      setEditedText(applied.correctedText);
      setSaveFeedback({
        message: `Đã tự động hiệu chỉnh ${applied.totalReplacements} từ dựa trên hồ sơ chữ viết của bạn.`,
        learned: applied.appliedRules.map((r) => ({
          wrongText: r.wrongText,
          correctText: r.correctText,
        })),
      });
    } else {
      setSaveFeedback({
        message: 'Văn bản hiện tại không có từ nào cần sửa thêm theo hồ sơ chữ viết.',
        learned: [],
      });
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(editedText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored
    }
  };

  const handleDownloadFile = (format: 'txt' | 'md' | 'doc') => {
    const safeName = (title.trim() || 'tai-lieu-so-quet')
      .replace(/[^\p{L}\p{N}\-_ ]/gu, '')
      .slice(0, 60);

    let content = editedText;
    let mime = 'text/plain;charset=utf-8';
    if (format === 'md') {
      content = `# ${title.trim()}\n\n${editedText}`;
      mime = 'text/markdown;charset=utf-8';
    } else if (format === 'doc') {
      const escapedHtml = editedText
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\n/g, '<br/>');
      content = `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>${title}</title></head><body style="font-family: sans-serif; line-height: 1.6;"><h1>${title}</h1><p>${escapedHtml}</p></body></html>`;
      mime = 'application/msword;charset=utf-8';
    }

    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = window.document.createElement('a');
    a.href = url;
    a.download = `${safeName}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filterCss =
    previewFilter === 'document'
      ? 'contrast(1.22) brightness(1.06)'
      : previewFilter === 'bw'
        ? 'grayscale(1) contrast(1.55) brightness(1.04)'
        : 'none';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 pb-24 lg:pb-8">
      {/* Top Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[40px] px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Quay lại thư viện</span>
          </button>

          <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500 whitespace-nowrap">
            <span>{ENGINE_LABELS[doc.ocrEngine] ?? doc.ocrEngine}</span>
            {doc.confidence > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  Độ tin cậy {Math.round(doc.confidence * 100)}%
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleApplyProfileRules}
            className="min-h-[40px] px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Áp dụng hồ sơ chữ viết</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Save className="w-3.5 h-3.5" />
            <span>
              {pendingDiffs.length > 0
                ? `Lưu & Học chữ viết (+${pendingDiffs.length})`
                : 'Lưu & Học chữ viết'}
            </span>
          </button>
        </div>
      </div>

      {/* Inline Save / Learning Confirmation */}
      {saveFeedback && (
        <div
          role="status"
          className="mt-4 bg-white border border-blue-200 rounded-xl px-4 py-3 text-xs text-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
        >
          <div className="flex items-start gap-2">
            <PenTool className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-slate-900">{saveFeedback.message}</p>
              {saveFeedback.learned.length > 0 && (
                <p className="mt-1 font-mono text-[11px] text-slate-600">
                  {saveFeedback.learned
                    .slice(0, 5)
                    .map((p) => `"${p.wrongText}" → "${p.correctText}"`)
                    .join('  ·  ')}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSaveFeedback(null)}
            className="text-xs font-medium text-slate-500 hover:text-slate-800 self-end sm:self-center whitespace-nowrap"
          >
            Đóng
          </button>
        </div>
      )}

      {/* Split Workspace: Original Image (Left) + Editable Text (Right) */}
      <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Scanned Image Inspector */}
        <section
          aria-label="Ảnh tài liệu gốc"
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
        >
          <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-800">
              Ảnh quét gốc ({activePageIdx + 1}/{Math.max(1, doc.pages.length)})
            </span>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.2).toFixed(1)))}
                aria-label="Thu nhỏ ảnh"
                className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-md text-slate-600 hover:bg-slate-100"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="text-xs font-mono tabular-nums text-slate-600 w-10 text-center">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.4, +(z + 0.2).toFixed(1)))}
                aria-label="Phóng to ảnh"
                className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-md text-slate-600 hover:bg-slate-100"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setRotation((r) => (r + 90) % 360)}
                aria-label="Xoay ảnh 90 độ"
                className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-md text-slate-600 hover:bg-slate-100"
              >
                <RotateCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Filter Mode Bar */}
          <div className="px-4 py-2 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-slate-500">Chế độ xem ảnh</span>
            <div className="inline-flex items-center gap-1">
              {(
                [
                  { id: 'original', label: 'Gốc' },
                  { id: 'document', label: 'Tương phản' },
                  { id: 'bw', label: 'Đen trắng' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setPreviewFilter(f.id)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors ${
                    previewFilter === f.id
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-200/70'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Image Canvas Viewport */}
          <div className="bg-slate-100/80 overflow-auto max-h-[560px] min-h-[320px] flex items-center justify-center p-4">
            {activePage?.imageDataUrl ? (
              <img
                src={activePage.imageDataUrl}
                alt={`Trang ${activePageIdx + 1} của ${doc.title}`}
                referrerPolicy="no-referrer"
                className="max-w-full rounded-md shadow-xs transition-transform duration-150 origin-center"
                style={{
                  transform: `scale(${zoom}) rotate(${rotation}deg)`,
                  filter: filterCss,
                }}
              />
            ) : (
              <p className="text-xs text-slate-500">Không có ảnh đính kèm cho trang này.</p>
            )}
          </div>

          {/* Multi-Page Switcher */}
          {doc.pages.length > 1 && (
            <div className="px-4 py-2.5 border-t border-slate-200 flex items-center gap-2 overflow-x-auto bg-white">
              {doc.pages.map((p, idx) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setActivePageIdx(idx);
                    setRotation(p.rotation ?? 0);
                  }}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap tabular-nums transition-colors ${
                    idx === activePageIdx
                      ? 'bg-blue-700 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  Trang {idx + 1}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Right: Editable Text & Metadata Studio */}
        <section
          aria-label="Trình soạn thảo văn bản đã quét"
          className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 flex flex-col gap-4"
        >
          {/* Title Input */}
          <div>
            <label
              htmlFor="editor-doc-title"
              className="block text-xs font-medium text-slate-600 mb-1.5"
            >
              Tiêu đề tài liệu
            </label>
            <input
              id="editor-doc-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (titleError) setTitleError('');
              }}
              className="w-full min-h-[44px] px-3.5 py-2 text-base font-semibold text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
            {titleError && <p className="mt-1 text-xs text-red-600">{titleError}</p>}
          </div>

          {/* Metadata Selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="editor-subject-select"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Chuyên mục / Môn học
              </label>
              <select
                id="editor-subject-select"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full min-h-[40px] px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="editor-doctype-select"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Loại tài liệu
              </label>
              <select
                id="editor-doctype-select"
                value={docType}
                onChange={(e) => setDocType(e.target.value as DocType)}
                className="w-full min-h-[40px] px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              >
                <option value="handwriting">Chữ viết tay</option>
                <option value="printed">Tài liệu in</option>
                <option value="pdf">PDF kỹ thuật số</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="editor-lang-select"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Ngôn ngữ
              </label>
              <select
                id="editor-lang-select"
                value={language}
                onChange={(e) => setLanguage(e.target.value as DocLanguage)}
                className="w-full min-h-[40px] px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              >
                <option value="vi+en">Tiếng Việt + English</option>
                <option value="vi">Tiếng Việt</option>
                <option value="en">English</option>
              </select>
            </div>
          </div>

          {/* Editable Textarea */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="editor-content-textarea"
                className="text-xs font-medium text-slate-600"
              >
                Nội dung văn bản có thể chỉnh sửa
              </label>
              <span className="text-xs text-slate-500 tabular-nums">
                {wordCount} từ · {editedText.length} ký tự
                {hasUnsavedChanges ? ' · Chưa lưu' : ''}
              </span>
            </div>

            <textarea
              id="editor-content-textarea"
              value={editedText}
              onChange={(e) => setEditedText(e.target.value)}
              rows={15}
              placeholder="Nội dung văn bản đã quét sẽ hiển thị ở đây để bạn chỉnh sửa..."
              className="w-full p-4 text-[15px] leading-relaxed text-slate-900 bg-slate-50/40 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 resize-y"
              style={{ fontFamily: 'var(--font-sans)' }}
            />

            {pendingDiffs.length > 0 && (
              <p className="mt-2 text-xs text-blue-700 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Phát hiện {pendingDiffs.length} chỉnh sửa mới so với bản quét gốc — nhấn{' '}
                  <strong>Lưu &amp; Học chữ viết</strong> để hệ thống ghi nhớ nét chữ của bạn.
                </span>
              </p>
            )}
          </div>

          {/* Tags Input */}
          <div>
            <label
              htmlFor="editor-tags-input"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Từ khóa tìm kiếm (phân cách bằng dấu phẩy)
            </label>
            <input
              id="editor-tags-input"
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="ví dụ: tích phân, chương 3, ôn thi"
              className="w-full min-h-[40px] px-3 py-1.5 text-xs text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>

          {/* Export & Copy Action Bar */}
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-500">Xuất văn bản ngoại tuyến</span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 inline-flex items-center gap-1.5 transition-colors"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Đã sao chép</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Sao chép</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleDownloadFile('txt')}
                className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 inline-flex items-center gap-1.5 transition-colors"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>.TXT</span>
              </button>

              <button
                type="button"
                onClick={() => handleDownloadFile('md')}
                className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 inline-flex items-center gap-1.5 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>.MD</span>
              </button>

              <button
                type="button"
                onClick={() => handleDownloadFile('doc')}
                className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 inline-flex items-center gap-1.5 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Word (.DOC)</span>
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
