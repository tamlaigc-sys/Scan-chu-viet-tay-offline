import React from 'react';
import { BookOpen, FolderPlus, PenTool, ScanLine, WifiOff } from 'lucide-react';
import type { AppView } from '../types/document';
import { PWAInstallButton } from './PWAInstallButton';

interface MobileNavProps {
  activeView: AppView;
  pageTitle: string;
  isOnline: boolean;
  onSelectView: (view: AppView) => void;
  onOpenNewSubject: () => void;
}

export const MobileTopBar: React.FC<MobileNavProps> = ({
  pageTitle,
  isOnline,
  onOpenNewSubject,
}) => {
  return (
    <header className="lg:hidden sticky top-0 z-30 h-[52px] px-4 bg-white/95 backdrop-blur-md border-b border-slate-200 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2 min-w-0">
        <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          Sổ Quét
        </span>
        <span className="text-slate-300" aria-hidden="true">
          /
        </span>
        <span className="text-sm font-medium text-slate-600 truncate">{pageTitle}</span>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {!isOnline && (
          <span
            className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 mr-1 whitespace-nowrap"
            aria-label="Chế độ ngoại tuyến"
          >
            <WifiOff className="w-3.5 h-3.5" />
            <span>Offline</span>
          </span>
        )}
        <PWAInstallButton compact />
        <button
          type="button"
          onClick={onOpenNewSubject}
          aria-label="Thêm chuyên mục mới"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-700 hover:text-blue-700 transition-colors"
        >
          <FolderPlus className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};

export const MobileBottomBar: React.FC<{
  activeView: AppView;
  onSelectView: (view: AppView) => void;
}> = ({ activeView, onSelectView }) => {
  const tabs: Array<{ id: AppView; label: string; icon: React.ReactNode }> = [
    { id: 'library', label: 'Thư viện', icon: <BookOpen className="w-5 h-5" /> },
    { id: 'scanner', label: 'Quét mới', icon: <ScanLine className="w-5 h-5" /> },
    { id: 'handwriting', label: 'Học chữ viết', icon: <PenTool className="w-5 h-5" /> },
  ];

  return (
    <nav
      aria-label="Điều hướng di động"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
    >
      <div className="grid grid-cols-3 h-[58px]">
        {tabs.map((tab) => {
          const active =
            activeView === tab.id || (tab.id === 'library' && activeView === 'editor');
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectView(tab.id)}
              className={`flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors ${
                active ? 'text-blue-700 font-semibold' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {tab.icon}
              <span className="text-[11px] leading-none whitespace-nowrap">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
