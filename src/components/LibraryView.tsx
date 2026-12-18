import React, { useMemo, useState } from 'react';
import {
  FileText,
  FolderPlus,
  LayoutGrid,
  List,
  ScanLine,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { DocType, ScannedDocument, SubjectCategory } from '../types/document';
import { filterAndSearchDocuments, getSearchSnippet } from '../utils/search';

interface LibraryViewProps {
  documents: ScannedDocument[];
  subjects: SubjectCategory[];
  selectedSubjectId: string | 'all';
  onSelectSubject: (id: string | 'all') => void;
  onOpenDocument: (docId: string) => void;
  onDeleteDocument: (docId: string) => void;
  onStartScan: () => void;
  onOpenNewSubject: () => void;
}

const DOC_TYPE_LABELS: Record<DocType, string> = {
  handwriting: 'Viết tay',
  printed: 'Tài liệu in',
  pdf: 'PDF kỹ thuật số',
};

const LANG_LABELS: Record<string, string> = {
  'vi+en': 'Việt + Anh',
  vi: 'Tiếng Việt',
  en: 'English',
};

function formatDateVi(timestamp: number): string {
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(timestamp));
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  documents,
  subjects,
  selectedSubjectId,
  onSelectSubject,
  onOpenDocument,
  onDeleteDocument,
  onStartScan,
  onOpenNewSubject,
}) => {
  const [query, setQuery] = useState('');
  const [docTypeFilter, setDocTypeFilter] = useState<DocType | 'all'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'title'>('newest');
  const [layoutMode, setLayoutMode] = useState<'grid' | 'list'>('grid');
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const subjectMap = useMemo(
    () => new Map(subjects.map((s) => [s.id, s])),
    [subjects]
  );

  const activeSubject =
    selectedSubjectId === 'all' ? null : subjectMap.get(selectedSubjectId) ?? null;

  const filteredDocs = useMemo(
    () =>
      filterAndSearchDocuments(documents, subjects, {
        query,
        subjectId: selectedSubjectId,
        docType: docTypeFilter,
        sortBy,
      }),
    [documents, subjects, query, selectedSubjectId, docTypeFilter, sortBy]
  );

  const typeTabs: Array<{ id: DocType | 'all'; label: string }> = [
    { id: 'all', label: 'Tất cả' },
    { id: 'handwriting', label: 'Viết tay' },
    { id: 'printed', label: 'Tài liệu in' },
    { id: 'pdf', label: 'PDF' },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 pb-24 lg:pb-10">
      {/* Section Heading & Summary */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 sm:gap-4 pb-4 sm:pb-5 border-b border-slate-200">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            {activeSubject ? activeSubject.name : 'Thư viện tài liệu đã quét'}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-600">
            {activeSubject?.description ||
              'Tìm kiếm nhanh nội dung tiếng Việt không dấu hoặc có dấu, phân loại theo chuyên mục và lưu trữ ngoại tuyến.'}
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-500 tabular-nums shrink-0">
          <span>{filteredDocs.length} tài liệu</span>
          <span aria-hidden="true">·</span>
          <span>{subjects.length} chuyên mục</span>
        </div>
      </div>

      {/* Mobile Subject Selector Scroller */}
      <div className="lg:hidden mt-3 flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => onSelectSubject('all')}
          className={`min-h-[36px] px-3 py-1 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
            selectedSubjectId === 'all'
              ? 'bg-slate-900 text-white'
              : 'bg-white border border-slate-200 text-slate-700'
          }`}
        >
          Tất cả ({documents.length})
        </button>
        {subjects.map((subj) => {
          const active = selectedSubjectId === subj.id;
          return (
            <button
              key={subj.id}
              type="button"
              onClick={() => onSelectSubject(subj.id)}
              className={`min-h-[36px] px-3 py-1 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-700'
              }`}
            >
              {subj.name}
            </button>
          );
        })}
        <button
          type="button"
          onClick={onOpenNewSubject}
          className="min-h-[36px] px-3 py-1 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors inline-flex items-center gap-1"
        >
          <FolderPlus className="w-3.5 h-3.5" />
          <span>Thêm</span>
        </button>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="mt-3 sm:mt-5 flex flex-col md:flex-row md:items-center gap-2.5 sm:gap-3">
        <div className="relative flex-1">
          <label htmlFor="library-search-input" className="sr-only">
            Tìm kiếm nội dung văn bản, tiêu đề hoặc chuyên mục
          </label>
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="library-search-input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm trong văn bản, tiêu đề, từ khóa (vd: tich phan, thesis)…"
            className="w-full min-h-[42px] pl-10 pr-9 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Xóa từ khóa tìm kiếm"
              className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[32px] min-w-[32px] flex items-center justify-center text-slate-400 hover:text-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 shrink-0">
          {/* Interactive Segmented Document Type Filter */}
          <div
            role="group"
            aria-label="Lọc theo loại tài liệu"
            className="inline-flex items-center gap-0.5 sm:gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full"
          >
            {typeTabs.map((tab) => {
              const active = docTypeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDocTypeFilter(tab.id)}
                  aria-pressed={active}
                  className={`min-h-[32px] px-2.5 sm:px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <label htmlFor="library-sort-select" className="sr-only">
            Sắp xếp tài liệu
          </label>
          <select
            id="library-sort-select"
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as 'newest' | 'oldest' | 'title')
            }
            className="min-h-[40px] px-2.5 sm:px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600 shrink-0"
          >
            <option value="newest">Mới nhất</option>
            <option value="oldest">Cũ nhất</option>
            <option value="title">Tên A–Z</option>
          </select>

          <div className="hidden sm:inline-flex items-center p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setLayoutMode('grid')}
              aria-label="Hiển thị dạng lưới"
              aria-pressed={layoutMode === 'grid'}
              className={`min-h-[34px] min-w-[34px] flex items-center justify-center rounded-md transition-colors ${
                layoutMode === 'grid'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setLayoutMode('list')}
              aria-label="Hiển thị dạng danh sách"
              aria-pressed={layoutMode === 'list'}
              className={`min-h-[34px] min-w-[34px] flex items-center justify-center rounded-md transition-colors ${
                layoutMode === 'list'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Empty State */}
      {filteredDocs.length === 0 ? (
        <div className="mt-10 bg-white border border-slate-200 rounded-xl p-10 text-center">
          <div className="mx-auto w-12 h-12 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center">
            <FileText className="w-6 h-6" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-slate-900">
            {query || docTypeFilter !== 'all'
              ? 'Không tìm thấy tài liệu phù hợp'
              : 'Chưa có tài liệu nào trong chuyên mục này'}
          </h2>
          <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
            {query || docTypeFilter !== 'all'
              ? 'Thử xóa bộ lọc hoặc tìm bằng từ khóa khác (hỗ trợ tìm tiếng Việt không dấu).'
              : 'Quét ảnh viết tay, chụp camera hoặc tải file PDF kỹ thuật số để lưu trữ và chỉnh sửa ngay cả khi offline.'}
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            {(query || docTypeFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setDocTypeFilter('all');
                }}
                className="min-h-[42px] px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors"
              >
                Đặt lại bộ lọc
              </button>
            )}
            <button
              type="button"
              onClick={onStartScan}
              className="min-h-[42px] px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors inline-flex items-center gap-2"
            >
              <ScanLine className="w-4 h-4" />
              <span>Quét tài liệu đầu tiên</span>
            </button>
          </div>
        </div>
      ) : layoutMode === 'grid' ? (
        /* Grid View */
        <div
          data-testid="document-grid"
          className="mt-6 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5"
        >
          {filteredDocs.map((doc) => {
            const subject = subjectMap.get(doc.subjectId);
            const cover = doc.pages[0]?.imageDataUrl;
            const imgBroken = brokenImages[doc.id];
            const snippet = getSearchSnippet(doc.editedText, query, 130);

            return (
              <article
                key={doc.id}
                className="group bg-white border border-slate-200 rounded-xl overflow-hidden hover:border-slate-300 transition-colors flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => onOpenDocument(doc.id)}
                  className="text-left flex-1 flex flex-col focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
                >
                  {/* Document Scan Preview */}
                  <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden border-b border-slate-100 relative">
                    {cover && !imgBroken ? (
                      <img
                        src={cover}
                        alt={`Trang quét: ${doc.title}`}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setBrokenImages((prev) => ({ ...prev, [doc.id]: true }))
                        }
                        className="w-full h-full object-cover object-top group-hover:scale-[1.02] transition-transform duration-200"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-400 bg-slate-50 px-4 text-center">
                        <FileText className="w-8 h-8" />
                        <span className="text-xs font-medium text-slate-500">
                          {DOC_TYPE_LABELS[doc.docType]}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Card Body — Clean Unboxed Metadata */}
                  <div className="p-4 flex-1 flex flex-col">
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 flex-wrap">
                      <span
                        className="font-medium"
                        style={{ color: subject?.colorHex ?? '#334155' }}
                      >
                        {subject?.name ?? 'Chưa phân loại'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{DOC_TYPE_LABELS[doc.docType]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{LANG_LABELS[doc.language] ?? doc.language}</span>
                    </div>

                    <h2 className="mt-1.5 text-base font-semibold text-slate-900 leading-snug line-clamp-2 group-hover:text-blue-700 transition-colors">
                      {doc.title}
                    </h2>

                    <p className="mt-2 text-xs text-slate-600 leading-relaxed line-clamp-3 flex-1">
                      {snippet}
                    </p>
                  </div>
                </button>

                {/* Card Footer */}
                <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs text-slate-500">
                  <div className="flex items-center gap-2 tabular-nums">
                    <span>{formatDateVi(doc.updatedAt)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{doc.pages.length} trang</span>
                    {doc.confidence > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{Math.round(doc.confidence * 100)}%</span>
                      </>
                    )}
                  </div>

                  {confirmDeleteId === doc.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteDocument(doc.id);
                          setConfirmDeleteId(null);
                        }}
                        className="px-2 py-1 text-xs font-medium text-white bg-red-600 rounded hover:bg-red-700"
                      >
                        Xóa
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1 text-xs font-medium text-slate-600 bg-slate-100 rounded hover:bg-slate-200"
                      >
                        Hủy
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(doc.id)}
                      aria-label={`Xóa tài liệu ${doc.title}`}
                      className="min-h-[32px] min-w-[32px] -mr-1.5 flex items-center justify-center rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* List View */
        <div
          data-testid="document-list"
          className="mt-6 bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden"
        >
          {filteredDocs.map((doc) => {
            const subject = subjectMap.get(doc.subjectId);
            const cover = doc.pages[0]?.imageDataUrl;
            const imgBroken = brokenImages[doc.id];
            const snippet = getSearchSnippet(doc.editedText, query, 145);

            return (
              <div
                key={doc.id}
                className="flex items-center gap-4 p-4 hover:bg-slate-50/70 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onOpenDocument(doc.id)}
                  className="flex items-center gap-4 flex-1 min-w-0 text-left focus:outline-none"
                >
                  <div className="w-14 h-16 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                    {cover && !imgBroken ? (
                      <img
                        src={cover}
                        alt={`Ảnh thu nhỏ ${doc.title}`}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setBrokenImages((prev) => ({ ...prev, [doc.id]: true }))
                        }
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-400">
                        <FileText className="w-5 h-5" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span
                        className="font-medium"
                        style={{ color: subject?.colorHex ?? '#334155' }}
                      >
                        {subject?.name ?? 'Chưa phân loại'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{DOC_TYPE_LABELS[doc.docType]}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatDateVi(doc.updatedAt)}</span>
                    </div>
                    <h2 className="mt-0.5 text-sm font-semibold text-slate-900 truncate">
                      {doc.title}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-600 truncate">{snippet}</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onDeleteDocument(doc.id)}
                  aria-label={`Xóa tài liệu ${doc.title}`}
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
