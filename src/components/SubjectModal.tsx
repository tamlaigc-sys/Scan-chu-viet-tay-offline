import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { SubjectCategory } from '../types/document';

const SUBJECT_SWATCHES = [
  { hex: '#1D4ED8', label: 'Xanh dương đậm' },
  { hex: '#0F766E', label: 'Xanh ngọc' },
  { hex: '#B45309', label: 'Hổ phách' },
  { hex: '#475569', label: 'Xám đá' },
  { hex: '#7C3AED', label: 'Tím mực' },
  { hex: '#BE123C', label: 'Đỏ rượu' },
];

interface SubjectModalProps {
  open: boolean;
  editingSubject?: SubjectCategory | null;
  onClose: () => void;
  onSave: (payload: { name: string; description: string; colorHex: string; id?: string }) => void;
}

export const SubjectModal: React.FC<SubjectModalProps> = ({
  open,
  editingSubject,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [colorHex, setColorHex] = useState(SUBJECT_SWATCHES[0].hex);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setName(editingSubject?.name ?? '');
      setDescription(editingSubject?.description ?? '');
      setColorHex(editingSubject?.colorHex ?? SUBJECT_SWATCHES[0].hex);
      setError('');
    }
  }, [open, editingSubject]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Vui lòng nhập tên chuyên mục hoặc môn học.');
      return;
    }
    onSave({
      id: editingSubject?.id,
      name: trimmed,
      description: description.trim(),
      colorHex,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="subject-modal-title"
    >
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 shadow-xl">
        <div className="flex items-center justify-between gap-4">
          <h2 id="subject-modal-title" className="text-base font-semibold text-slate-900">
            {editingSubject ? 'Chỉnh sửa chuyên mục' : 'Tạo chuyên mục mới'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại chuyên mục"
            className="min-h-[40px] min-w-[40px] -mr-2 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="subject-name-input"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Tên chuyên mục / Môn học
            </label>
            <input
              id="subject-name-input"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder="Ví dụ: Vật Lý Đại Cương, Hợp đồng, Ghi chép họp…"
              className="w-full min-h-[42px] px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              autoFocus
            />
            {error && <p className="mt-1.5 text-xs text-red-600">{error}</p>}
          </div>

          <div>
            <label
              htmlFor="subject-desc-input"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Mô tả ngắn (giúp phân loại và từ vựng nhận diện chính xác hơn)
            </label>
            <input
              id="subject-desc-input"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ví dụ: Công thức cơ học, điện từ, bài tập về nhà"
              className="w-full min-h-[42px] px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-700 mb-2">
              Màu đánh dấu thư mục
            </span>
            <div className="flex items-center gap-2.5">
              {SUBJECT_SWATCHES.map((swatch) => {
                const selected = colorHex === swatch.hex;
                return (
                  <button
                    key={swatch.hex}
                    type="button"
                    onClick={() => setColorHex(swatch.hex)}
                    aria-label={swatch.label}
                    aria-pressed={selected}
                    className={`w-8 h-8 rounded-full transition-transform ${
                      selected
                        ? 'ring-2 ring-offset-2 ring-slate-900 scale-105'
                        : 'hover:scale-105'
                    }`}
                    style={{ backgroundColor: swatch.hex }}
                  />
                );
              })}
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="min-h-[40px] px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors"
            >
              {editingSubject ? 'Lưu thay đổi' : 'Tạo chuyên mục'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
