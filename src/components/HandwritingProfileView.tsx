import React, { useMemo, useState } from 'react';
import {
  Download,
  PenTool,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  CorrectionRule,
  HandwritingProfile,
  SubjectCategory,
} from '../types/document';
import {
  applyLearnedCorrections,
  computeHandwritingStats,
} from '../utils/handwritingLearner';

interface HandwritingProfileViewProps {
  profile: HandwritingProfile;
  subjects: SubjectCategory[];
  totalDocuments: number;
  onAddManualRule: (payload: {
    wrongText: string;
    correctText: string;
    subjectId: string;
  }) => void;
  onDeleteRule: (ruleId: string) => void;
  onExportBackup: () => void;
  onImportBackup: (jsonText: string) => Promise<void>;
}

export const HandwritingProfileView: React.FC<HandwritingProfileViewProps> = ({
  profile,
  subjects,
  totalDocuments,
  onAddManualRule,
  onDeleteRule,
  onExportBackup,
  onImportBackup,
}) => {
  const [wrongText, setWrongText] = useState('');
  const [correctText, setCorrectText] = useState('');
  const [ruleSubjectId, setRuleSubjectId] = useState<string>('global');
  const [formError, setFormError] = useState('');

  const [filterSubject, setFilterSubject] = useState<string>('all');
  const [testInput, setTestInput] = useState(
    'Ghi chu: Giai pt tich phan va tim nguyen ham cua bai toan giai tich.'
  );
  const [testSubjectId, setTestSubjectId] = useState<string>(
    subjects[0]?.id ?? 'global'
  );
  const [backupMsg, setBackupMsg] = useState('');

  const subjectMap = useMemo(
    () => new Map(subjects.map((s) => [s.id, s.name])),
    [subjects]
  );

  const stats = useMemo(() => computeHandwritingStats(profile), [profile]);

  const filteredRules = useMemo(() => {
    if (filterSubject === 'all') return profile.rules;
    return profile.rules.filter((r) => r.subjectId === filterSubject);
  }, [profile.rules, filterSubject]);

  const liveTestResult = useMemo(
    () => applyLearnedCorrections(testInput, profile.rules, testSubjectId),
    [testInput, profile.rules, testSubjectId]
  );

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const w = wrongText.trim();
    const c = correctText.trim();
    if (!w || !c) {
      setFormError('Vui lòng nhập đầy đủ cả từ hay nhận sai và từ đúng của bạn.');
      return;
    }
    if (w.toLowerCase() === c.toLowerCase()) {
      setFormError('Từ đúng cần khác với từ nhận sai.');
      return;
    }
    onAddManualRule({ wrongText: w, correctText: c, subjectId: ruleSubjectId });
    setWrongText('');
    setCorrectText('');
    setFormError('');
  };

  const handleImportFile = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setBackupMsg('');
    try {
      const text = await file.text();
      await onImportBackup(text);
      setBackupMsg('Đã khôi phục toàn bộ thư viện tài liệu và hồ sơ chữ viết thành công.');
    } catch (err) {
      setBackupMsg(
        err instanceof Error ? err.message : 'Không thể đọc tệp sao lưu.'
      );
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10 space-y-6">
      {/* Header */}
      <div className="pb-5 border-b border-slate-200">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Hồ sơ học chữ viết cá nhân
        </h1>
        <p className="mt-1 text-sm text-slate-600 max-w-2xl">
          Mỗi lần bạn chỉnh sửa và lưu tài liệu sau khi quét, Sổ Quét tự động ghi nhớ các nét chữ hay bị nhận nhầm, ký hiệu viết tắt và thuật ngữ theo từng môn học để tăng độ chính xác cho lần quét kế tiếp (cả Online và Offline).
        </p>
      </div>

      {/* 4-Column Metric Strip (Flat Single-Elevation, Tabular Numerals) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Tài liệu đã lưu Offline</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
            {totalDocuments}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Quy tắc chữ viết đã học</p>
          <p
            data-testid="learned-rules-count"
            className="mt-1.5 text-2xl font-bold text-blue-700 tabular-nums"
          >
            {stats.totalRules}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Tự động học từ sửa lỗi</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
            {stats.autoLearnedCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Trạng thái thích nghi</p>
          <p className="mt-1.5 text-base font-semibold text-slate-900">
            {stats.adaptationLevelLabel}
          </p>
        </div>
      </div>

      {/* Main Split: Add Rule + Live Tester */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Add Personal Shorthand / Rule Form */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-base font-semibold text-slate-900">
            Dạy thêm từ viết tắt hoặc nét chữ riêng
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Ví dụ: bạn hay viết tắt &ldquo;pt&rdquo; là &ldquo;phương trình&rdquo; hoặc hay bị nhận sai dấu tiếng Việt.
          </p>

          <form onSubmit={handleAddSubmit} className="mt-4 space-y-3.5">
            <div>
              <label
                htmlFor="rule-wrong-input"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Ký hiệu viết tắt hoặc từ OCR hay nhận sai
              </label>
              <input
                id="rule-wrong-input"
                type="text"
                value={wrongText}
                onChange={(e) => {
                  setWrongText(e.target.value);
                  if (formError) setFormError('');
                }}
                placeholder="Ví dụ: k/n, dao ham, derivtive"
                className="w-full min-h-[42px] px-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label
                htmlFor="rule-correct-input"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Từ đúng cần tự động chuyển thành
              </label>
              <input
                id="rule-correct-input"
                type="text"
                value={correctText}
                onChange={(e) => {
                  setCorrectText(e.target.value);
                  if (formError) setFormError('');
                }}
                placeholder="Ví dụ: khái niệm, đạo hàm, derivative"
                className="w-full min-h-[42px] px-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label
                htmlFor="rule-subject-select"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Phạm vi áp dụng
              </label>
              <select
                id="rule-subject-select"
                value={ruleSubjectId}
                onChange={(e) => setRuleSubjectId(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              >
                <option value="global">Áp dụng cho mọi chuyên mục</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    Riêng môn: {s.name}
                  </option>
                ))}
              </select>
            </div>

            {formError && <p className="text-xs text-red-600">{formError}</p>}

            <button
              type="submit"
              className="w-full min-h-[42px] px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm quy tắc nhận diện</span>
            </button>
          </form>
        </section>

        {/* Live Adaptive Correction Tester */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 flex flex-col gap-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-semibold text-slate-900">
                Kiểm thử bộ thích nghi chữ viết trực tiếp
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Nhập văn bản thô có lỗi nhận diện hoặc viết tắt để xem bộ thích nghi Offline tự sửa ngay.
              </p>
            </div>

            <label htmlFor="tester-subject-select" className="sr-only">
              Chọn môn kiểm thử
            </label>
            <select
              id="tester-subject-select"
              value={testSubjectId}
              onChange={(e) => setTestSubjectId(e.target.value)}
              className="min-h-[36px] px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg shrink-0"
            >
              <option value="global">Toàn bộ chuyên mục</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="tester-raw-input"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Văn bản quét thô (trước khi áp dụng hồ sơ)
            </label>
            <textarea
              id="tester-raw-input"
              rows={3}
              value={testInput}
              onChange={(e) => setTestInput(e.target.value)}
              className="w-full p-3 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600"
            />
          </div>

          <div className="p-3.5 bg-blue-50/50 border border-blue-200/80 rounded-lg">
            <div className="flex items-center justify-between gap-2 text-xs text-blue-900 font-medium">
              <span className="inline-flex items-center gap-1.5">
                <PenTool className="w-3.5 h-3.5" />
                <span>Kết quả sau khi áp dụng hồ sơ cá nhân</span>
              </span>
              <span className="tabular-nums">
                Đã tự sửa {liveTestResult.totalReplacements} vị trí
              </span>
            </div>
            <p className="mt-2 text-sm text-slate-900 leading-relaxed whitespace-pre-wrap">
              {liveTestResult.correctedText || '—'}
            </p>
          </div>
        </section>
      </div>

      {/* Learned Rules Data Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Từ điển thích nghi đã học ({filteredRules.length})
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="rules-filter-subject" className="sr-only">
              Lọc quy tắc theo môn học
            </label>
            <select
              id="rules-filter-subject"
              value={filterSubject}
              onChange={(e) => setFilterSubject(e.target.value)}
              className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg"
            >
              <option value="all">Tất cả phạm vi</option>
              <option value="global">Chung (mọi môn)</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredRules.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Chưa có quy tắc nào trong phạm vi này. Hãy chỉnh sửa văn bản sau khi quét hoặc thêm thủ công ở trên.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-5">Nhận diện thô / Viết tắt</th>
                  <th className="py-2.5 px-4">Chuyển thành đúng</th>
                  <th className="py-2.5 px-4">Chuyên mục</th>
                  <th className="py-2.5 px-4 text-right">Số lần gặp</th>
                  <th className="py-2.5 px-5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredRules.map((rule: CorrectionRule) => (
                  <tr
                    key={rule.id}
                    className="hover:bg-slate-50/70 transition-colors"
                  >
                    <td className="py-3 px-5 font-mono text-xs text-slate-600">
                      {rule.wrongText}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {rule.correctText}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {rule.subjectId === 'global'
                        ? 'Chung'
                        : subjectMap.get(rule.subjectId) ?? 'Chung'}
                      <span className="text-slate-400">
                        {' '}
                        · {rule.source === 'manual' ? 'Thủ công' : 'Tự động học'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-700 tabular-nums">
                      {rule.count}
                    </td>
                    <td className="py-3 px-5 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteRule(rule.id)}
                        aria-label={`Xóa quy tắc ${rule.wrongText}`}
                        className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Cross-Platform Offline Backup & Restore */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Sao lưu &amp; Chuyển dữ liệu đa nền tảng (Android, iOS, iPadOS, macOS)
          </h2>
          <p className="mt-1 text-xs text-slate-500 max-w-xl">
            Xuất toàn bộ tài liệu đã quét, ảnh gốc, chuyên mục và hồ sơ chữ viết cá nhân thành một tệp .JSON để chuyển sang thiết bị khác hoàn toàn ngoại tuyến.
          </p>
          {backupMsg && (
            <p className="mt-2 text-xs font-medium text-blue-700">{backupMsg}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onExportBackup}
            className="min-h-[40px] px-4 py-2 text-xs font-medium text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Xuất bản sao lưu (.JSON)</span>
          </button>

          <label className="min-h-[40px] px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors">
            <Upload className="w-3.5 h-3.5" />
            <span>Nhập bản sao lưu</span>
            <input
              type="file"
              accept="application/json"
              className="sr-only"
              onChange={(e) => handleImportFile(e.target.files)}
            />
          </label>
        </div>
      </section>
    </div>
  );
};
