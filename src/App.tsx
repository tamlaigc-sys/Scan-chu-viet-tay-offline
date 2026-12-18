import { useEffect, useMemo, useState } from 'react';
import { ScanLine } from 'lucide-react';
import type {
  AppView,
  HandwritingProfile,
  ScannedDocument,
  SubjectCategory,
} from './types/document';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  mergeCorrectionRules,
  type DiscoveredCorrection,
} from './utils/handwritingLearner';
import {
  createBackupPayload,
  loadVaultState,
  parseBackupPayload,
  saveDocuments,
  saveProfile,
  saveSubjects,
} from './utils/storage';
import { INITIAL_DOCUMENTS, INITIAL_PROFILE, INITIAL_SUBJECTS } from './utils/seedData';
import { Sidebar } from './components/Sidebar';
import { MobileBottomBar, MobileTopBar } from './components/MobileNav';
import { LibraryView } from './components/LibraryView';
import { DocumentEditorView } from './components/DocumentEditorView';
import { ScannerView } from './components/ScannerView';
import { HandwritingProfileView } from './components/HandwritingProfileView';
import { SubjectModal } from './components/SubjectModal';

export default function App() {
  const isOnline = useOnlineStatus();

  const [isHydrated, setIsHydrated] = useState(false);
  const [subjects, setSubjects] = useState<SubjectCategory[]>(INITIAL_SUBJECTS);
  const [documents, setDocuments] = useState<ScannedDocument[]>(INITIAL_DOCUMENTS);
  const [profile, setProfile] = useState<HandwritingProfile>(INITIAL_PROFILE);

  const [activeView, setActiveView] = useState<AppView>('library');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | 'all'>('all');
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);

  useEffect(() => {
    let mounted = true;
    loadVaultState().then((state) => {
      if (!mounted) return;
      setSubjects(state.subjects);
      setDocuments(state.documents);
      setProfile(state.profile);
      setIsHydrated(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const activeDocument = useMemo(
    () => documents.find((d) => d.id === activeDocId) ?? null,
    [documents, activeDocId]
  );

  const selectedSubjectName = useMemo(() => {
    if (selectedSubjectId === 'all') return 'Tất cả chuyên mục';
    return subjects.find((s) => s.id === selectedSubjectId)?.name ?? 'Thư viện';
  }, [subjects, selectedSubjectId]);

  const handleCreateOrUpdateSubject = (payload: {
    id?: string;
    name: string;
    description: string;
    colorHex: string;
  }) => {
    let nextSubjects: SubjectCategory[];
    let createdId: string | null = null;

    if (payload.id) {
      nextSubjects = subjects.map((s) =>
        s.id === payload.id
          ? {
              ...s,
              name: payload.name,
              description: payload.description,
              colorHex: payload.colorHex,
            }
          : s
      );
    } else {
      createdId = `subj_${Date.now()}`;
      const newSubj: SubjectCategory = {
        id: createdId,
        name: payload.name,
        description: payload.description,
        colorHex: payload.colorHex,
        createdAt: Date.now(),
      };
      nextSubjects = [...subjects, newSubj];
    }

    setSubjects(nextSubjects);
    saveSubjects(nextSubjects);
    if (createdId && activeView === 'library') {
      setSelectedSubjectId(createdId);
    }
  };

  const handleOpenDocument = (docId: string) => {
    setActiveDocId(docId);
    setActiveView('editor');
  };

  const handleDeleteDocument = (docId: string) => {
    const nextDocs = documents.filter((d) => d.id !== docId);
    setDocuments(nextDocs);
    saveDocuments(nextDocs);
    if (activeDocId === docId) {
      setActiveDocId(null);
      setActiveView('library');
    }
  };

  const handleScanComplete = (newDoc: ScannedDocument) => {
    const nextDocs = [newDoc, ...documents];
    const nextProfile: HandwritingProfile = {
      ...profile,
      totalScans: profile.totalScans + 1,
      updatedAt: Date.now(),
    };
    setDocuments(nextDocs);
    setProfile(nextProfile);
    saveDocuments(nextDocs);
    saveProfile(nextProfile);

    setActiveDocId(newDoc.id);
    setActiveView('editor');
  };

  const handleSaveAndLearn = (
    updatedDoc: ScannedDocument,
    discovered: DiscoveredCorrection[]
  ) => {
    const nextDocs = documents.map((d) =>
      d.id === updatedDoc.id ? updatedDoc : d
    );
    setDocuments(nextDocs);
    saveDocuments(nextDocs);

    if (discovered.length > 0) {
      const { updatedRules, addedOrUpdatedCount } = mergeCorrectionRules(
        profile.rules,
        discovered,
        updatedDoc.subjectId,
        Date.now(),
        'auto-learned'
      );
      const nextProfile: HandwritingProfile = {
        ...profile,
        rules: updatedRules,
        totalCorrectionsLearned:
          profile.totalCorrectionsLearned + addedOrUpdatedCount,
        updatedAt: Date.now(),
      };
      setProfile(nextProfile);
      saveProfile(nextProfile);
    }
  };

  const handleAddManualRule = (payload: {
    wrongText: string;
    correctText: string;
    subjectId: string;
  }) => {
    const { updatedRules, addedOrUpdatedCount } = mergeCorrectionRules(
      profile.rules,
      [{ wrongText: payload.wrongText, correctText: payload.correctText }],
      payload.subjectId,
      Date.now(),
      'manual'
    );
    const nextProfile: HandwritingProfile = {
      ...profile,
      rules: updatedRules,
      totalCorrectionsLearned:
        profile.totalCorrectionsLearned + addedOrUpdatedCount,
      updatedAt: Date.now(),
    };
    setProfile(nextProfile);
    saveProfile(nextProfile);
  };

  const handleDeleteRule = (ruleId: string) => {
    const nextProfile: HandwritingProfile = {
      ...profile,
      rules: profile.rules.filter((r) => r.id !== ruleId),
      updatedAt: Date.now(),
    };
    setProfile(nextProfile);
    saveProfile(nextProfile);
  };

  const handleExportBackup = () => {
    const payload = createBackupPayload({ subjects, documents, profile });
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = window.document.createElement('a');
    a.href = url;
    const dateStamp = new Date().toISOString().slice(0, 10);
    a.download = `so-quet-backup-${dateStamp}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = async (jsonText: string) => {
    const restored = parseBackupPayload(jsonText);
    setSubjects(restored.subjects);
    setDocuments(restored.documents);
    setProfile(restored.profile);
    await Promise.all([
      saveSubjects(restored.subjects),
      saveDocuments(restored.documents),
      saveProfile(restored.profile),
    ]);
  };

  const headerBreadcrumb =
    activeView === 'scanner'
      ? 'Quét tài liệu mới'
      : activeView === 'handwriting'
        ? 'Học chữ viết cá nhân'
        : activeView === 'editor' && activeDocument
          ? `Thư viện / ${activeDocument.title}`
          : `Thư viện / ${selectedSubjectName}`;

  const mobilePageTitle =
    activeView === 'scanner'
      ? 'Quét mới'
      : activeView === 'handwriting'
        ? 'Học chữ viết'
        : activeView === 'editor'
          ? 'Chỉnh sửa'
          : selectedSubjectName;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop / iPadOS Landscape Left Sidebar */}
      <Sidebar
        activeView={activeView}
        selectedSubjectId={selectedSubjectId}
        subjects={subjects}
        documents={documents}
        learnedRulesCount={profile.rules.length}
        isOnline={isOnline}
        onSelectView={setActiveView}
        onSelectSubject={setSelectedSubjectId}
        onOpenNewSubject={() => setSubjectModalOpen(true)}
      />

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Desktop Contextual Top Bar */}
        <header className="hidden lg:flex h-[60px] px-8 bg-white border-b border-slate-200 items-center justify-between gap-8 sticky top-0 z-20">
          <p className="text-sm font-medium text-slate-600 truncate">
            {headerBreadcrumb}
          </p>

          {activeView !== 'scanner' && (
            <button
              type="button"
              onClick={() => setActiveView('scanner')}
              className={
                activeView === 'library'
                  ? 'min-h-[38px] px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors'
                  : 'min-h-[38px] px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors'
              }
            >
              <ScanLine className="w-4 h-4" />
              <span>Quét tài liệu mới</span>
            </button>
          )}
        </header>

        {/* Mobile Compact Top Bar */}
        <MobileTopBar
          activeView={activeView}
          pageTitle={mobilePageTitle}
          isOnline={isOnline}
          onSelectView={setActiveView}
          onOpenNewSubject={() => setSubjectModalOpen(true)}
        />

        {/* Workspace Viewport */}
        <main className="flex-1 min-w-0" data-hydrated={isHydrated ? 'true' : 'false'}>
          {activeView === 'library' && (
            <LibraryView
              documents={documents}
              subjects={subjects}
              selectedSubjectId={selectedSubjectId}
              onSelectSubject={setSelectedSubjectId}
              onOpenDocument={handleOpenDocument}
              onDeleteDocument={handleDeleteDocument}
              onStartScan={() => setActiveView('scanner')}
              onOpenNewSubject={() => setSubjectModalOpen(true)}
            />
          )}

          {activeView === 'scanner' && (
            <ScannerView
              subjects={subjects}
              defaultSubjectId={selectedSubjectId}
              rules={profile.rules}
              isOnline={isOnline}
              onScanComplete={handleScanComplete}
              onOpenNewSubject={() => setSubjectModalOpen(true)}
            />
          )}

          {activeView === 'editor' && activeDocument && (
            <DocumentEditorView
              document={activeDocument}
              subjects={subjects}
              rules={profile.rules}
              onBack={() => setActiveView('library')}
              onSaveAndLearn={handleSaveAndLearn}
              onDeleteDocument={handleDeleteDocument}
            />
          )}

          {activeView === 'handwriting' && (
            <HandwritingProfileView
              profile={profile}
              subjects={subjects}
              totalDocuments={documents.length}
              onAddManualRule={handleAddManualRule}
              onDeleteRule={handleDeleteRule}
              onExportBackup={handleExportBackup}
              onImportBackup={handleImportBackup}
            />
          )}
        </main>
      </div>

      {/* Mobile Fixed Thumb Bottom Navigation */}
      <MobileBottomBar activeView={activeView} onSelectView={setActiveView} />

      {/* Subject Creator Modal */}
      <SubjectModal
        open={subjectModalOpen}
        onClose={() => setSubjectModalOpen(false)}
        onSave={handleCreateOrUpdateSubject}
      />
    </div>
  );
}
