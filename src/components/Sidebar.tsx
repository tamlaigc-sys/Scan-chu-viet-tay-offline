import React from 'react';
import {
  BookOpen,
  Folder,
  FolderPlus,
  PenTool,
  ScanLine,
  WifiOff,
} from 'lucide-react';
import type { AppView, ScannedDocument, SubjectCategory } from '../types/document';
import { PWAInstallButton } from './PWAInstallButton';

interface SidebarProps {
  activeView: AppView;
  selectedSubjectId: string | 'all';
  subjects: SubjectCategory[];
  documents: ScannedDocument[];
  learnedRulesCount: number;
  isOnline: boolean;
  onSelectView: (view: AppView) => void;
  onSelectSubject: (subjectId: string | 'all') => void;
  onOpenNewSubject: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  selectedSubjectId,
  subjects,
  documents,
  learnedRulesCount,
  isOnline,
  onSelectView,
  onSelectSubject,
  onOpenNewSubject,
}) => {
  const countBySubject = (id: string) =>
    documents.filter((d) => d.subjectId === id).length;

  return (
    <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-slate-200 h-screen sticky top-0">
      {/* Brand Wordmark */}
      <div className="h-[60px] px-5 flex items-center border-b border-slate-200">
        <button
          type="button"
          onClick={() => {
            onSelectSubject('all');
            onSelectView('library');
          }}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap hover:text-blue-700 transition-colors"
        >
          Sổ Quét
        </button>
      </div>

      {/* Primary Workspace Navigation */}
      <nav aria-label="Điều hướng chính" className="px-3 pt-4 pb-3 space-y-1">
        <button
          type="button"
          onClick={() => onSelectView('library')}
          className={`w-full flex items-center justify-between px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
            activeView === 'library' || activeView === 'editor'
              ? 'bg-slate-100 text-slate-900'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <BookOpen className="w-4 h-4 shrink-0" />
            <span>Thư viện tài liệu</span>
          </span>
          <span className="text-xs text-slate-500 tabular-nums">{documents.length}</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectView('scanner')}
          className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
            activeView === 'scanner'
              ? 'bg-blue-50 text-blue-700'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <ScanLine className="w-4 h-4 shrink-0" />
          <span>Quét tài liệu</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectView('handwriting')}
          className={`w-full flex items-center justify-between px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
            activeView === 'handwriting'
              ? 'bg-slate-100 text-slate-900'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <PenTool className="w-4 h-4 shrink-0" />
            <span>Học chữ viết</span>
          </span>
          <span className="text-xs text-slate-500 tabular-nums">{learnedRulesCount}</span>
        </button>
      </nav>

      {/* Subjects / Categories Section */}
      <div className="flex-1 overflow-y-auto px-3 pt-4 border-t border-slate-100">
        <div className="px-3 mb-2 flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-500">Chuyên mục lưu trữ</span>
          <button
            type="button"
            onClick={onOpenNewSubject}
            aria-label="Thêm chuyên mục mới"
            className="min-h-[32px] min-w-[32px] -mr-1.5 flex items-center justify-center rounded-md text-slate-500 hover:text-blue-700 hover:bg-slate-100 transition-colors"
          >
            <FolderPlus className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-0.5">
          <button
            type="button"
            onClick={() => {
              onSelectSubject('all');
              onSelectView('library');
            }}
            className={`w-full flex items-center justify-between px-3 py-2 text-sm rounded-lg transition-colors ${
              selectedSubjectId === 'all' && activeView === 'library'
                ? 'bg-slate-100 font-medium text-slate-900'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <span className="truncate">Tất cả chuyên mục</span>
            <span className="text-xs text-slate-400 tabular-nums">{documents.length}</span>
          </button>

          {subjects.map((subj) => {
            const isSelected = selectedSubjectId === subj.id && activeView === 'library';
            const docCount = countBySubject(subj.id);
            return (
              <button
                key={subj.id}
                type="button"
                onClick={() => {
                  onSelectSubject(subj.id);
                  onSelectView('library');
                }}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-sm rounded-lg transition-colors ${
                  isSelected
                    ? 'bg-slate-100 font-medium text-slate-900'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Folder
                    className="w-3.5 h-3.5 shrink-0"
                    style={{ color: subj.colorHex }}
                  />
                  <span className="truncate">{subj.name}</span>
                </span>
                <span className="text-xs text-slate-400 tabular-nums shrink-0">
                  {docCount}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Offline & Install Area */}
      <div className="p-4 border-t border-slate-200 space-y-2.5">
        {!isOnline && (
          <div className="flex items-center gap-2 text-xs text-amber-700 px-1">
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span>Đang ngoại tuyến — Dữ liệu lưu cục bộ</span>
          </div>
        )}
        <PWAInstallButton />
        <p className="text-[11px] text-slate-400 text-center">
          Lưu trữ ngoại tuyến trên thiết bị
        </p>
      </div>
    </aside>
  );
};
