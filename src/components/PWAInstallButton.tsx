import React, { useState } from 'react';
import { Download, MonitorSmartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, platform, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          compact
            ? 'inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-2.5 text-xs font-medium text-slate-700 hover:text-blue-700 transition-colors whitespace-nowrap shrink-0'
            : 'w-full flex items-center justify-center gap-2 min-h-[40px] px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 hover:text-slate-900 transition-colors whitespace-nowrap'
        }
        aria-label="Cài đặt ứng dụng đa nền tảng"
      >
        {compact ? (
          <Download className="w-4 h-4" />
        ) : (
          <>
            <MonitorSmartphone className="w-4 h-4 text-blue-700 shrink-0" />
            <span>{isInstallable ? 'Cài đặt lên thiết bị' : 'Cài app đa nền tảng'}</span>
          </>
        )}
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
        >
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="pwa-install-guide-title"
                  className="text-base font-semibold text-slate-900"
                >
                  Cài đặt Sổ Quét để dùng Offline
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Hỗ trợ chạy độc lập trên Android, iOS, iPadOS và macOS.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Đóng hướng dẫn cài đặt"
                className="min-h-[40px] min-w-[40px] -mr-2 -mt-2 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-sm text-slate-700">
              <div className="pb-3 border-b border-slate-100">
                <p className="font-semibold text-slate-900">
                  iPhone &amp; iPad (Safari){platform === 'ios' ? ' — Thiết bị của bạn' : ''}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  1. Nhấn nút <strong>Chia sẻ (Share)</strong> ở thanh công cụ Safari.
                  <br />
                  2. Cuộn xuống và chọn <strong>Thêm vào Màn hình chính (Add to Home Screen)</strong>.
                </p>
              </div>

              <div className="pb-3 border-b border-slate-100">
                <p className="font-semibold text-slate-900">
                  macOS (Safari / Chrome / Edge){platform === 'macos' ? ' — Thiết bị của bạn' : ''}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Trên Safari: chọn <strong>Tệp → Thêm vào Dock</strong>. Trên Chrome/Edge: nhấn biểu tượng cài đặt trên thanh địa chỉ.
                </p>
              </div>

              <div>
                <p className="font-semibold text-slate-900">
                  Android (Chrome){platform === 'android' ? ' — Thiết bị của bạn' : ''}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Mở menu trình duyệt (<strong>⋮</strong>) và chọn <strong>Cài đặt ứng dụng</strong> để dùng toàn màn hình không cần mạng.
                </p>
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[40px] px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
              >
                Đã hiểu
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
