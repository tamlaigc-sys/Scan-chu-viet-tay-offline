import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  FileText,
  ImagePlus,
  Loader2,
  RotateCw,
  ScanLine,
  Trash2,
  Upload,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type {
  CorrectionRule,
  DocLanguage,
  DocType,
  ImageFilterMode,
  ScannedDocument,
  ScannedPage,
  SubjectCategory,
} from '../types/document';
import {
  fileToDataUrl,
  processScanImage,
  urlToDataUrl,
} from '../utils/imageProcessing';
import { applyLearnedCorrections } from '../utils/handwritingLearner';
import { runHybridOcr, type OcrModePreference } from '../utils/ocrService';
import { extractPdfOffline } from '../utils/pdfExtractor';

interface ScannerViewProps {
  subjects: SubjectCategory[];
  defaultSubjectId: string;
  rules: CorrectionRule[];
  isOnline: boolean;
  onScanComplete: (newDoc: ScannedDocument) => void;
  onOpenNewSubject: () => void;
}

type SourceTab = 'image' | 'camera' | 'pdf';

interface QueuedImage {
  id: string;
  rawDataUrl: string;
  processedDataUrl: string;
  rotation: number;
  filter: ImageFilterMode;
  label: string;
}

const SAMPLE_SCANS = [
  {
    id: 'sample_math',
    label: 'Trang viết tay Giải tích II',
    url: '/src/assets/images/scan_math_handwriting_1797599121072.jpg',
    docType: 'handwriting' as DocType,
    language: 'vi+en' as DocLanguage,
  },
  {
    id: 'sample_english',
    label: 'Ghi chép Tiếng Anh học thuật',
    url: '/src/assets/images/scan_english_notes_1797599121163.jpg',
    docType: 'handwriting' as DocType,
    language: 'en' as DocLanguage,
  },
  {
    id: 'sample_printed',
    label: 'Tài liệu in Nghiên cứu',
    url: '/src/assets/images/scan_printed_document_1797599122320.jpg',
    docType: 'printed' as DocType,
    language: 'en' as DocLanguage,
  },
];

export const ScannerView: React.FC<ScannerViewProps> = ({
  subjects,
  defaultSubjectId,
  rules,
  isOnline,
  onScanComplete,
  onOpenNewSubject,
}) => {
  const [sourceTab, setSourceTab] = useState<SourceTab>('image');
  const [subjectId, setSubjectId] = useState(
    defaultSubjectId !== 'all' ? defaultSubjectId : subjects[0]?.id ?? ''
  );
  const [docType, setDocType] = useState<DocType>('handwriting');
  const [language, setLanguage] = useState<DocLanguage>('vi+en');
  const [ocrMode, setOcrMode] = useState<OcrModePreference>(
    isOnline ? 'auto' : 'offline'
  );
  const [activeFilter, setActiveFilter] = useState<ImageFilterMode>('document');

  const [queuedImages, setQueuedImages] = useState<QueuedImage[]>([]);
  const [selectedQueueIdx, setSelectedQueueIdx] = useState(0);
  const [pdfEmbeddedText, setPdfEmbeddedText] = useState<string>('');
  const [pdfFileName, setPdfFileName] = useState<string>('');

  const [isProcessing, setIsProcessing] = useState(false);
  const [progressMsg, setProgressMsg] = useState('');
  const [progressPct, setProgressPct] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');

  // Camera state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');

  useEffect(() => {
    if (!isOnline) {
      setOcrMode('offline');
    }
  }, [isOnline]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const startCamera = async () => {
    setCameraError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        'Trình duyệt không hỗ trợ mở camera trực tiếp. Hãy dùng nút "Chụp từ Camera thiết bị" bên dưới.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setCameraError(
        'Không thể truy cập camera (có thể do chưa cấp quyền hoặc thiết bị không có camera). Bạn vẫn có thể chụp qua hộp thoại máy ảnh hoặc tải ảnh lên.'
      );
    }
  };

  const handleCaptureCameraFrame = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;

    const canvas = window.document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0);
    const rawDataUrl = canvas.toDataURL('image/jpeg', 0.92);
    const processedDataUrl = await processScanImage(rawDataUrl, {
      filter: activeFilter,
      rotation: 0,
    });

    setQueuedImages((prev) => {
      const next = [
        ...prev,
        {
          id: `cam_${Date.now()}`,
          rawDataUrl,
          processedDataUrl,
          rotation: 0,
          filter: activeFilter,
          label: `Ảnh chụp #${prev.length + 1}`,
        },
      ];
      setSelectedQueueIdx(next.length - 1);
      return next;
    });
    setPdfEmbeddedText('');
    stopCamera();
    setSourceTab('image');
  };

  const handleImageFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setErrorMsg('');
    setPdfEmbeddedText('');

    const added: QueuedImage[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (!file.type.startsWith('image/')) continue;
      const rawDataUrl = await fileToDataUrl(file);
      const processedDataUrl = await processScanImage(rawDataUrl, {
        filter: activeFilter,
        rotation: 0,
      });
      added.push({
        id: `img_${Date.now()}_${i}`,
        rawDataUrl,
        processedDataUrl,
        rotation: 0,
        filter: activeFilter,
        label: file.name,
      });
    }

    if (added.length > 0) {
      setQueuedImages((prev) => {
        const next = [...prev, ...added];
        setSelectedQueueIdx(next.length - 1);
        return next;
      });
    }
  };

  const handlePdfSelected = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setErrorMsg('');
    setIsProcessing(true);
    setProgressMsg('Đang phân tích tệp PDF kỹ thuật số hoàn toàn Offline…');
    setProgressPct(25);

    try {
      const extracted = await extractPdfOffline(file, 8, (label) => {
        setProgressMsg(label);
      });

      const pagesQueue: QueuedImage[] = extracted.pageImages.map((imgUrl, idx) => ({
        id: `pdf_page_${Date.now()}_${idx}`,
        rawDataUrl: imgUrl,
        processedDataUrl: imgUrl,
        rotation: 0,
        filter: 'original',
        label: `${file.name} — Trang ${idx + 1}`,
      }));

      setQueuedImages(pagesQueue);
      setSelectedQueueIdx(0);
      setDocType('pdf');
      setPdfFileName(file.name.replace(/\.pdf$/i, ''));
      setPdfEmbeddedText(extracted.hasSelectableText ? extracted.embeddedText : '');
      setProgressPct(100);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `Không thể đọc tệp PDF: ${err.message}`
          : 'Không thể đọc tệp PDF này.'
      );
    } finally {
      setIsProcessing(false);
      setProgressMsg('');
      setProgressPct(0);
    }
  };

  const handleLoadSample = async (sample: (typeof SAMPLE_SCANS)[number]) => {
    setErrorMsg('');
    setPdfEmbeddedText('');
    setDocType(sample.docType);
    setLanguage(sample.language);

    try {
      const dataUrl = await urlToDataUrl(sample.url);
      const processedDataUrl = await processScanImage(dataUrl, {
        filter: activeFilter,
        rotation: 0,
      });
      setQueuedImages([
        {
          id: `sample_${Date.now()}`,
          rawDataUrl: dataUrl,
          processedDataUrl,
          rotation: 0,
          filter: activeFilter,
          label: sample.label,
        },
      ]);
      setSelectedQueueIdx(0);
      setSourceTab('image');
    } catch {
      setErrorMsg('Không thể nạp ảnh mẫu.');
    }
  };

  const handleUpdateCurrentImage = async (
    nextFilter: ImageFilterMode,
    nextRotation: number
  ) => {
    const current = queuedImages[selectedQueueIdx];
    if (!current) return;
    setActiveFilter(nextFilter);

    const processed = await processScanImage(current.rawDataUrl, {
      filter: nextFilter,
      rotation: nextRotation,
    });

    setQueuedImages((prev) =>
      prev.map((item, idx) =>
        idx === selectedQueueIdx
          ? {
              ...item,
              filter: nextFilter,
              rotation: nextRotation,
              processedDataUrl: processed,
            }
          : item
      )
    );
  };

  const handleRemoveQueuedImage = (idx: number) => {
    setQueuedImages((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      setSelectedQueueIdx(Math.max(0, Math.min(selectedQueueIdx, next.length - 1)));
      return next;
    });
  };

  const handleRunScan = async () => {
    if (queuedImages.length === 0) {
      setErrorMsg('Vui lòng chọn ít nhất một ảnh, chụp từ camera hoặc nạp tệp PDF trước khi quét.');
      return;
    }

    setErrorMsg('');
    setIsProcessing(true);
    setProgressPct(10);

    try {
      const chosenSubject = subjects.find((s) => s.id === subjectId) ?? subjects[0];
      const pages: ScannedPage[] = queuedImages.map((img, idx) => ({
        id: `page_${Date.now()}_${idx}`,
        imageDataUrl: img.processedDataUrl,
        pageNumber: idx + 1,
        filterApplied: img.filter,
        rotation: img.rotation,
      }));

      // Fast 100% Offline Digital PDF Text Path
      if (docType === 'pdf' && pdfEmbeddedText.trim().length >= 20) {
        setProgressMsg('Đang trích xuất văn bản PDF kỹ thuật số & áp dụng từ điển cá nhân…');
        setProgressPct(85);
        const adapted = applyLearnedCorrections(
          pdfEmbeddedText,
          rules,
          chosenSubject?.id
        );

        const newDoc: ScannedDocument = {
          id: `doc_${Date.now()}`,
          title: pdfFileName || 'Tài liệu PDF đã trích xuất',
          subjectId: chosenSubject?.id ?? subjects[0]?.id ?? 'subj_printed',
          docType: 'pdf',
          language,
          pages,
          rawOcrText: pdfEmbeddedText,
          editedText: adapted.correctedText,
          tags: ['pdf kỹ thuật số', 'offline'],
          confidence: 0.99,
          ocrEngine: 'offline-pdf-text',
          createdAt: Date.now(),
          updatedAt: Date.now(),
          learnedCorrectionsCount: adapted.totalReplacements,
        };

        onScanComplete(newDoc);
        return;
      }

      // Image / Handwriting / Scanned PDF OCR Path (Multi-page supported)
      const rawTexts: string[] = [];
      const adaptedTexts: string[] = [];
      let suggestedTitle = '';
      let avgConfidence = 0;
      let engineUsed: ScannedDocument['ocrEngine'] = 'offline-tesseract';
      let combinedTags: string[] = [];
      let totalLearnedApplied = 0;

      for (let i = 0; i < queuedImages.length; i++) {
        const img = queuedImages[i];
        const pagePrefix =
          queuedImages.length > 1 ? `[Trang ${i + 1}/${queuedImages.length}] ` : '';

        const result = await runHybridOcr({
          imageDataUrl: img.processedDataUrl,
          docType,
          language,
          subjectId: chosenSubject?.id ?? 'global',
          subjectName: chosenSubject?.name,
          rules,
          modePreference: ocrMode,
          isOnline,
          onProgress: (msg, pct) => {
            setProgressMsg(`${pagePrefix}${msg}`);
            const overall = Math.round(
              ((i + pct / 100) / queuedImages.length) * 100
            );
            setProgressPct(Math.max(5, Math.min(99, overall)));
          },
        });

        rawTexts.push(
          queuedImages.length > 1
            ? `--- Trang ${i + 1} ---\n${result.rawText}`
            : result.rawText
        );
        adaptedTexts.push(
          queuedImages.length > 1
            ? `--- Trang ${i + 1} ---\n${result.adaptedText}`
            : result.adaptedText
        );
        if (i === 0) {
          suggestedTitle = result.suggestedTitle;
          engineUsed = result.engineUsed;
          combinedTags = result.tags;
        }
        avgConfidence += result.confidence;
        totalLearnedApplied += result.appliedCorrections.reduce(
          (acc, c) => acc + c.occurrences,
          0
        );
      }

      const newDoc: ScannedDocument = {
        id: `doc_${Date.now()}`,
        title:
          suggestedTitle ||
          pdfFileName ||
          queuedImages[0]?.label ||
          'Tài liệu vừa quét',
        subjectId: chosenSubject?.id ?? subjects[0]?.id ?? 'subj_math',
        docType,
        language,
        pages,
        rawOcrText: rawTexts.join('\n\n').trim(),
        editedText: adaptedTexts.join('\n\n').trim(),
        tags:
          combinedTags.length > 0
            ? combinedTags
            : [docType === 'handwriting' ? 'viết tay' : 'tài liệu'],
        confidence: avgConfidence / queuedImages.length,
        ocrEngine: engineUsed,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        learnedCorrectionsCount: totalLearnedApplied,
      };

      onScanComplete(newDoc);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Quá trình quét gặp sự cố. Bạn có thể chuyển sang Chế độ Offline.'
      );
    } finally {
      setIsProcessing(false);
      setProgressMsg('');
      setProgressPct(0);
    }
  };

  const selectedImage = queuedImages[selectedQueueIdx];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
      <div className="pb-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Quét tài liệu &amp; chữ viết tay
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Chụp từ camera, tải ảnh trang vở viết tay Việt – Anh hoặc trích xuất văn bản từ tệp PDF kỹ thuật số.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-600 whitespace-nowrap">
          {isOnline ? (
            <>
              <Wifi className="w-3.5 h-3.5 text-emerald-600" />
              <span>Trực tuyến · Hỗ trợ AI &amp; Offline</span>
            </>
          ) : (
            <>
              <WifiOff className="w-3.5 h-3.5 text-amber-600" />
              <span>Đang Offline · Xử lý ngay trên thiết bị</span>
            </>
          )}
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Capture & Preview Area */}
        <div className="lg:col-span-7 space-y-4">
          {/* Source Selector Tabs */}
          <div
            role="tablist"
            aria-label="Nguồn tài liệu đầu vào"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
          >
            <button
              type="button"
              role="tab"
              aria-selected={sourceTab === 'image'}
              onClick={() => {
                stopCamera();
                setSourceTab('image');
              }}
              className={`min-h-[38px] px-3.5 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                sourceTab === 'image'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span>Tải ảnh</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={sourceTab === 'camera'}
              onClick={() => {
                setSourceTab('camera');
                startCamera();
              }}
              className={`min-h-[38px] px-3.5 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                sourceTab === 'camera'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Camera trực tiếp</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={sourceTab === 'pdf'}
              onClick={() => {
                stopCamera();
                setSourceTab('pdf');
              }}
              className={`min-h-[38px] px-3.5 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                sourceTab === 'pdf'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Tệp PDF</span>
            </button>
          </div>

          {/* Active Input Panel */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {sourceTab === 'camera' ? (
              <div className="p-5">
                <div className="relative bg-slate-950 rounded-lg overflow-hidden aspect-[4/3] flex items-center justify-center">
                  {cameraActive ? (
                    <>
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        className="w-full h-full object-cover"
                      />
                      {/* Clean corner alignment guides */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-6 border border-white/40 rounded-md"
                      />
                    </>
                  ) : (
                    <div className="text-center px-6 py-10 text-slate-300">
                      <Camera className="w-9 h-9 mx-auto text-slate-400" />
                      <p className="mt-3 text-sm font-medium text-white">
                        Khung ngắm máy ảnh tài liệu
                      </p>
                      <p className="mt-1 text-xs text-slate-400 max-w-sm mx-auto">
                        {cameraError ||
                          'Nhấn bật camera để chụp trực tiếp trang viết tay hoặc tài liệu in trên Android, iOS, iPadOS và macOS.'}
                      </p>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  {cameraActive ? (
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      <button
                        type="button"
                        onClick={handleCaptureCameraFrame}
                        className="flex-1 sm:flex-initial min-h-[44px] px-5 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 inline-flex items-center justify-center gap-2"
                      >
                        <Camera className="w-4 h-4" />
                        <span>Chụp trang này</span>
                      </button>
                      <button
                        type="button"
                        onClick={stopCamera}
                        className="min-h-[44px] px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
                      >
                        Tắt camera
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={startCamera}
                        className="min-h-[44px] px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 inline-flex items-center gap-2"
                      >
                        <Camera className="w-4 h-4" />
                        <span>Bật camera trực tiếp</span>
                      </button>

                      <label className="min-h-[44px] px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 inline-flex items-center gap-2 cursor-pointer">
                        <Upload className="w-4 h-4" />
                        <span>Chụp từ máy ảnh điện thoại</span>
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          className="sr-only"
                          onChange={(e) => handleImageFilesSelected(e.target.files)}
                        />
                      </label>
                    </div>
                  )}
                </div>
              </div>
            ) : sourceTab === 'pdf' ? (
              <div className="p-6">
                <label className="flex flex-col items-center justify-center border border-dashed border-slate-300 rounded-xl p-8 text-center hover:border-blue-600 hover:bg-blue-50/30 transition-colors cursor-pointer">
                  <FileText className="w-9 h-9 text-blue-700" />
                  <span className="mt-3 text-sm font-semibold text-slate-900">
                    Chọn tệp PDF kỹ thuật số hoặc PDF ảnh quét
                  </span>
                  <span className="mt-1 text-xs text-slate-500 max-w-md">
                    Tự động trích xuất văn bản gốc ngay lập tức khi Offline đối với PDF kỹ thuật số, hoặc tự chuyển sang nhận diện OCR nếu là PDF ảnh scan.
                  </span>
                  <span className="mt-4 min-h-[40px] px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg inline-flex items-center gap-2">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Chọn tệp .PDF</span>
                  </span>
                  <input
                    type="file"
                    accept="application/pdf"
                    className="sr-only"
                    onChange={(e) => handlePdfSelected(e.target.files)}
                  />
                </label>

                {pdfEmbeddedText && (
                  <div className="mt-4 p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-lg text-xs text-emerald-900">
                    Đã đọc được lớp văn bản kỹ thuật số Offline từ tệp{' '}
                    <strong>{pdfFileName}</strong> ({queuedImages.length} trang). Nhấn{' '}
                    <strong>Bắt đầu quét &amp; Lưu</strong> bên phải để mở trình chỉnh sửa ngay.
                  </div>
                )}
              </div>
            ) : (
              /* Image Upload & Preview */
              <div className="p-5">
                {selectedImage ? (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                      <span className="text-xs font-medium text-slate-700 truncate max-w-[220px]">
                        {selectedImage.label}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(
                          [
                            { id: 'original', label: 'Gốc' },
                            { id: 'document', label: 'Làm sáng giấy' },
                            { id: 'bw', label: 'Đen trắng' },
                          ] as const
                        ).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() =>
                              handleUpdateCurrentImage(f.id, selectedImage.rotation)
                            }
                            className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors ${
                              selectedImage.filter === f.id
                                ? 'bg-slate-900 text-white'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateCurrentImage(
                              selectedImage.filter,
                              (selectedImage.rotation + 90) % 360
                            )
                          }
                          aria-label="Xoay ảnh 90 độ"
                          className="min-h-[30px] min-w-[30px] flex items-center justify-center rounded-md bg-slate-100 text-slate-700 hover:bg-slate-200"
                        >
                          <RotateCw className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="bg-slate-100 rounded-lg p-3 flex items-center justify-center max-h-[420px] overflow-hidden">
                      <img
                        src={selectedImage.processedDataUrl}
                        alt={`Xem trước trang quét: ${selectedImage.label}`}
                        referrerPolicy="no-referrer"
                        className="max-h-[390px] w-auto object-contain rounded shadow-xs"
                      />
                    </div>

                    {/* Multi-page Queue Strip */}
                    <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                      <div className="flex items-center gap-2 overflow-x-auto">
                        {queuedImages.map((item, idx) => (
                          <div
                            key={item.id}
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs ${
                              idx === selectedQueueIdx
                                ? 'border-blue-600 bg-blue-50 text-blue-800 font-medium'
                                : 'border-slate-200 bg-white text-slate-700'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => setSelectedQueueIdx(idx)}
                              className="tabular-nums"
                            >
                              Trang {idx + 1}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveQueuedImage(idx)}
                              aria-label={`Bỏ trang ${idx + 1}`}
                              className="text-slate-400 hover:text-red-600 p-0.5"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>

                      <label className="min-h-[36px] px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 rounded-lg hover:bg-blue-100 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                        <ImagePlus className="w-3.5 h-3.5" />
                        <span>Thêm trang</span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          className="sr-only"
                          onChange={(e) => handleImageFilesSelected(e.target.files)}
                        />
                      </label>
                    </div>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center border border-dashed border-slate-300 rounded-xl p-9 text-center hover:border-blue-600 hover:bg-blue-50/30 transition-colors cursor-pointer">
                    <ImagePlus className="w-9 h-9 text-blue-700" />
                    <span className="mt-3 text-sm font-semibold text-slate-900">
                      Kéo thả hoặc chọn ảnh tài liệu, trang vở viết tay
                    </span>
                    <span className="mt-1 text-xs text-slate-500 max-w-md">
                      Hỗ trợ chọn nhiều trang cùng lúc (JPG, PNG, WebP). Tự động tăng độ tương phản giấy trước khi quét.
                    </span>
                    <span className="mt-4 min-h-[40px] px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg inline-flex items-center gap-2">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Chọn ảnh từ thiết bị</span>
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="sr-only"
                      onChange={(e) => handleImageFilesSelected(e.target.files)}
                    />
                  </label>
                )}

                {/* Quick Sample Scans for instant testing */}
                <div className="mt-4 pt-4 border-t border-slate-100">
                  <p className="text-xs font-medium text-slate-500 mb-2">
                    Hoặc thử quét nhanh với trang mẫu có sẵn:
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {SAMPLE_SCANS.map((sample) => (
                      <button
                        key={sample.id}
                        type="button"
                        onClick={() => handleLoadSample(sample)}
                        className="min-h-[34px] px-3 py-1 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors"
                      >
                        {sample.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Scan Settings & Execution */}
        <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">
            Cấu hình nhận diện &amp; lưu trữ
          </h2>

          {/* Subject Selection */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="scanner-subject-select"
                className="text-xs font-medium text-slate-700"
              >
                Lưu vào chuyên mục / môn học
              </label>
              <button
                type="button"
                onClick={onOpenNewSubject}
                className="text-xs font-medium text-blue-700 hover:underline"
              >
                + Tạo mới
              </button>
            </div>
            <select
              id="scanner-subject-select"
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          {/* Document Type */}
          <div>
            <span className="block text-xs font-medium text-slate-700 mb-1.5">
              Loại tài liệu cần quét
            </span>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'handwriting', label: 'Viết tay' },
                  { id: 'printed', label: 'Tài liệu in' },
                  { id: 'pdf', label: 'File PDF' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDocType(opt.id)}
                  aria-pressed={docType === opt.id}
                  className={`min-h-[36px] px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    docType === opt.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Language Selection */}
          <div>
            <label
              htmlFor="scanner-lang-select"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Ngôn ngữ nhận diện
            </label>
            <select
              id="scanner-lang-select"
              value={language}
              onChange={(e) => setLanguage(e.target.value as DocLanguage)}
              className="w-full min-h-[42px] px-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            >
              <option value="vi+en">Song ngữ Tiếng Việt + English</option>
              <option value="vi">Tiếng Việt</option>
              <option value="en">English</option>
            </select>
          </div>

          {/* OCR Mode: Auto AI vs 100% Offline */}
          <div>
            <span className="block text-xs font-medium text-slate-700 mb-1.5">
              Bộ máy nhận diện OCR
            </span>
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                disabled={!isOnline}
                onClick={() => setOcrMode('auto')}
                aria-pressed={ocrMode === 'auto'}
                className={`min-h-[38px] px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  ocrMode === 'auto'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                } disabled:opacity-50`}
              >
                AI + Hồ sơ chữ viết
              </button>
              <button
                type="button"
                onClick={() => setOcrMode('offline')}
                aria-pressed={ocrMode === 'offline'}
                className={`min-h-[38px] px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  ocrMode === 'offline'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                100% Offline cục bộ
              </button>
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500 leading-relaxed">
              {ocrMode === 'offline'
                ? `Chạy hoàn toàn trên thiết bị không cần Internet, tự động áp dụng ${rules.length} quy tắc chữ viết đã học của bạn.`
                : `Kết hợp mô hình nhận diện viết tay Việt – Anh độ chính xác cao cùng ${rules.length} quy tắc thích nghi cá nhân.`}
            </p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700"
            >
              {errorMsg}
            </div>
          )}

          {isProcessing && (
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-700">
                <span className="flex items-center gap-2 font-medium">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-700" />
                  <span>{progressMsg || 'Đang xử lý…'}</span>
                </span>
                <span className="font-mono tabular-nums text-slate-500">
                  {progressPct}%
                </span>
              </div>
              <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-700 transition-all duration-200"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={isProcessing}
            onClick={handleRunScan}
            className="w-full min-h-[46px] px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 inline-flex items-center justify-center gap-2 transition-colors"
          >
            {isProcessing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Đang nhận diện văn bản…</span>
              </>
            ) : (
              <>
                <ScanLine className="w-4 h-4" />
                <span>Bắt đầu quét &amp; chuyển thành văn bản</span>
              </>
            )}
          </button>
        </aside>
      </div>
    </div>
  );
};
