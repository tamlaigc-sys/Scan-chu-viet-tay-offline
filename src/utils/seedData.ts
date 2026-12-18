import type {
  CorrectionRule,
  HandwritingProfile,
  ScannedDocument,
  SubjectCategory,
} from '../types/document';

const BASE_TIME = new Date('2026-12-16T09:00:00Z').getTime();

export const INITIAL_SUBJECTS: SubjectCategory[] = [
  {
    id: 'subj_math',
    name: 'Toán Cao Cấp',
    description: 'Ghi chép viết tay Giải tích, Tích phân, Đại số tuyến tính',
    colorHex: '#1D4ED8',
    createdAt: BASE_TIME - 86400000 * 10,
  },
  {
    id: 'subj_english',
    name: 'Tiếng Anh Học Thuật',
    description: 'Từ vựng IELTS, cấu trúc bài luận Academic Writing và ngữ pháp',
    colorHex: '#0F766E',
    createdAt: BASE_TIME - 86400000 * 9,
  },
  {
    id: 'subj_history',
    name: 'Lịch Sử & Văn Hóa',
    description: 'Sổ ghi chép bài giảng Lịch sử thế giới và tư liệu viết tay',
    colorHex: '#B45309',
    createdAt: BASE_TIME - 86400000 * 8,
  },
  {
    id: 'subj_printed',
    name: 'Tài Liệu In & PDF',
    description: 'Báo cáo nghiên cứu, giáo trình in và file PDF kỹ thuật số',
    colorHex: '#475569',
    createdAt: BASE_TIME - 86400000 * 7,
  },
];

export const INITIAL_DOCUMENTS: ScannedDocument[] = [
  {
    id: 'doc_calculus_01',
    title: 'Giải tích II — Phương pháp Tích phân & Ứng dụng',
    subjectId: 'subj_math',
    docType: 'handwriting',
    language: 'vi+en',
    pages: [
      {
        id: 'page_calc_1',
        imageDataUrl: '/src/assets/images/scan_math_handwriting_1797599121072.jpg',
        pageNumber: 1,
        filterApplied: 'original',
        rotation: 0,
      },
    ],
    rawOcrText: `CALCULUS II: INTEGRATION METHODS & APPLICATIONS — Ngày 24/10

I. Định lý Cơ bản của Giải tích — Fundamental Theorem of Calculus (FTC)
∫(a→b) f(x) dx = F(b) - F(a)
Ghi chú: công thức tích phân xác định trên đoạn [a, b], F là nguyên hàm của f(x).

II. Phương pháp đổi biến — Substitution Rule (u-sub)
∫ x·sin(x²) dx -> u = x², du = 2x dx
= 1/2 ∫ sin(u) du = -1/2 cos(u) + C = -1/2 cos(x²) + C

III. Tích phân từng phần — Integration by Parts: ∫ u dv = uv - ∫ v du
∫ x² e^x dx (áp dụng quy tắc LIATE, u = x², dv = e^x dx)
-> du = 2x dx, v = e^x
= x² e^x - ∫ 2x e^x dx (u₂ = 2x, dv₂ = e^x dx)
= x² e^x - [2x e^x - ∫ 2 e^x dx] = x² e^x - 2x e^x + 2e^x + C`,
    editedText: `CALCULUS II: INTEGRATION METHODS & APPLICATIONS — Ngày 24/10

I. Định lý Cơ bản của Giải tích — Fundamental Theorem of Calculus (FTC)
∫(a→b) f(x) dx = F(b) - F(a)
Ghi chú: công thức tích phân xác định trên đoạn [a, b], F là nguyên hàm của f(x).

II. Phương pháp đổi biến — Substitution Rule (u-sub)
∫ x·sin(x²) dx -> u = x², du = 2x dx
= 1/2 ∫ sin(u) du = -1/2 cos(u) + C = -1/2 cos(x²) + C

III. Tích phân từng phần — Integration by Parts: ∫ u dv = uv - ∫ v du
∫ x² e^x dx (áp dụng quy tắc LIATE, u = x², dv = e^x dx)
-> du = 2x dx, v = e^x
= x² e^x - ∫ 2x e^x dx (u₂ = 2x, dv₂ = e^x dx)
= x² e^x - [2x e^x - ∫ 2 e^x dx] = x² e^x - 2x e^x + 2e^x + C`,
    tags: ['tích phân', 'giải tích', 'calculus', 'viết tay'],
    confidence: 0.94,
    ocrEngine: 'gemini-ai',
    createdAt: BASE_TIME - 86400000 * 3,
    updatedAt: BASE_TIME - 3600000 * 6,
    learnedCorrectionsCount: 3,
  },
  {
    id: 'doc_english_02',
    title: 'Cấu trúc Bài luận Học thuật & Từ nối (Academic Writing)',
    subjectId: 'subj_english',
    docType: 'handwriting',
    language: 'en',
    pages: [
      {
        id: 'page_eng_1',
        imageDataUrl: '/src/assets/images/scan_english_notes_1797599121163.jpg',
        pageNumber: 1,
        filterApplied: 'original',
        rotation: 0,
      },
    ],
    rawOcrText: `ESSAY STRUCTURE & ACADEMIC WRITING (Study Notes)

INTRODUCTION:
- Hook (engaging opening)
- Context (background info)
- Thesis Statement (main argument/argumentative line)
- Roadmap (overview of key arguments)

BODY PARAGRAPHS:
- Topic Sentence (states paragraph focus)
- Evidence (quotes, data, citations - source analysis)
- Analysis/Argument (critical interpretation, link back to thesis)
- Transitions (linking sentences to flow)

CONCLUSION:
- Reiterate Thesis (rephrase, summary)
- Synthesize Arguments (recap major points)
- Broader Significance (implications, final thought, call to action)

VOCABULARY & TRANSITIONS:
Connectives: Furthermore, Moreover, Consequently, However, Alternatively, Subsequently
Analytical Verbs: Argues, Explores, Demonstrates, Illustrates, Elucidates, Critiques, Posits, Nuances
Evidence Terms: Specifically, For instance, Evidence suggests, Significantly`,
    editedText: `ESSAY STRUCTURE & ACADEMIC WRITING (Study Notes)

INTRODUCTION:
- Hook (engaging opening)
- Context (background info)
- Thesis Statement (main argument/argumentative line)
- Roadmap (overview of key arguments)

BODY PARAGRAPHS:
- Topic Sentence (states paragraph focus)
- Evidence (quotes, data, citations - source analysis)
- Analysis/Argument (critical interpretation, link back to thesis)
- Transitions (linking sentences to flow)

CONCLUSION:
- Reiterate Thesis (rephrase, summary)
- Synthesize Arguments (recap major points)
- Broader Significance (implications, final thought, call to action)

VOCABULARY & TRANSITIONS:
Connectives: Furthermore, Moreover, Consequently, However, Alternatively, Subsequently
Analytical Verbs: Argues, Explores, Demonstrates, Illustrates, Elucidates, Critiques, Posits, Nuances
Evidence Terms: Specifically, For instance, Evidence suggests, Significantly`,
    tags: ['ielts', 'academic writing', 'vocabulary', 'english'],
    confidence: 0.96,
    ocrEngine: 'gemini-ai',
    createdAt: BASE_TIME - 86400000 * 2,
    updatedAt: BASE_TIME - 3600000 * 14,
    learnedCorrectionsCount: 2,
  },
  {
    id: 'doc_history_03',
    title: 'Ghi chép Lịch sử: Thời kỳ Phục Hưng (The Renaissance)',
    subjectId: 'subj_history',
    docType: 'handwriting',
    language: 'vi+en',
    pages: [
      {
        id: 'page_hist_1',
        imageDataUrl: '/src/assets/images/scan_vietnamese_literature_1797599119532.jpg',
        pageNumber: 1,
        filterApplied: 'original',
        rotation: 0,
      },
    ],
    rawOcrText: `HISTORY NOTES: THE RENAISSANCE (Thời kỳ Phục Hưng)

I. Giới thiệu giai đoạn — Introduction to the Era
The Renaissance (14th–17th c.) was a fervent period of "rebirth" in European culture, art, and learning, originating in Florence, Italy. Key features included Humanism (a shift from medieval scholasticism to human potential) and a revival of classical Greek and Roman ideas.

II. Nguyên nhân & Ảnh hưởng chính — Major Causes & Influences
1. The patronage of wealthy families (e.g., Medici in Florence) and the Catholic Church.
2. Rise of Humanism: emphasizing individual achievements & secularism.
3. The Printing Press (c. 1440) allowed rapid dissemination of knowledge.
4. The fall of Constantinople (1453), driving scholars to Italy with ancient texts.

III. Nhân vật tiêu biểu — Key Figures & Their Works
- Leonardo da Vinci: Polymath; Mona Lisa, The Last Supper.
- Michelangelo: Sculptor/Painter; David, Sistine Chapel ceiling.
- Raphael: Painter; School of Athens.`,
    editedText: `HISTORY NOTES: THE RENAISSANCE (Thời kỳ Phục Hưng)

I. Giới thiệu giai đoạn — Introduction to the Era
The Renaissance (14th–17th c.) was a fervent period of "rebirth" in European culture, art, and learning, originating in Florence, Italy. Key features included Humanism (a shift from medieval scholasticism to human potential) and a revival of classical Greek and Roman ideas.

II. Nguyên nhân & Ảnh hưởng chính — Major Causes & Influences
1. The patronage of wealthy families (e.g., Medici in Florence) and the Catholic Church.
2. Rise of Humanism: emphasizing individual achievements & secularism.
3. The Printing Press (c. 1440) allowed rapid dissemination of knowledge.
4. The fall of Constantinople (1453), driving scholars to Italy with ancient texts.

III. Nhân vật tiêu biểu — Key Figures & Their Works
- Leonardo da Vinci: Polymath; Mona Lisa, The Last Supper.
- Michelangelo: Sculptor/Painter; David, Sistine Chapel ceiling.
- Raphael: Painter; School of Athens.`,
    tags: ['lịch sử', 'phục hưng', 'renaissance', 'viết tay'],
    confidence: 0.93,
    ocrEngine: 'offline-tesseract',
    createdAt: BASE_TIME - 86400000 * 1,
    updatedAt: BASE_TIME - 3600000 * 20,
    learnedCorrectionsCount: 2,
  },
  {
    id: 'doc_printed_04',
    title: 'Tóm tắt Nghiên cứu: Biến đổi Khí hậu & Hệ sinh thái Ven biển',
    subjectId: 'subj_printed',
    docType: 'printed',
    language: 'en',
    pages: [
      {
        id: 'page_print_1',
        imageDataUrl: '/src/assets/images/scan_printed_document_1797599122320.jpg',
        pageNumber: 1,
        filterApplied: 'document',
        rotation: 0,
      },
    ],
    rawOcrText: `EFFECTS OF CLIMATE CHANGE ON COASTAL ECOSYSTEMS: A DECADAL REVIEW
Research Summary | June 2024 | Jane Q. Researcher

1. INTRODUCTION
The impacts of anthropogenic activities have accelerated coastal change across coral reefs, mangroves, and salt marsh habitats.

2. METHODOLOGY
We synthesized data from 150 peer-reviewed studies (2010–2020), evaluating regional trends and coastal resilience metrics.

3. KEY FINDINGS
1. Global sea surface temperatures rose by an average of 0.12°C per decade, accelerating coral bleaching events.
2. Saltwater intrusion has significantly altered mangrove and salt marsh habitats.
3. Frequency and intensity of coastal storm surges have increased, leading to severe erosion.
4. Mitigation strategies (e.g., nature-based solutions) show mixed effectiveness across regions.

4. SUMMARY DATA (TABLE 1)
- Coral Reefs | Bleaching | Bleaching (2010–2020)
- Mangroves | Area Loss | Area Loss
- Salt Marshes | Habitat Shift | Habitat Shift
- Seagrass Beds | Decline | Decline`,
    editedText: `EFFECTS OF CLIMATE CHANGE ON COASTAL ECOSYSTEMS: A DECADAL REVIEW
Research Summary | June 2024 | Jane Q. Researcher

1. INTRODUCTION
The impacts of anthropogenic activities have accelerated coastal change across coral reefs, mangroves, and salt marsh habitats.

2. METHODOLOGY
We synthesized data from 150 peer-reviewed studies (2010–2020), evaluating regional trends and coastal resilience metrics.

3. KEY FINDINGS
1. Global sea surface temperatures rose by an average of 0.12°C per decade, accelerating coral bleaching events.
2. Saltwater intrusion has significantly altered mangrove and salt marsh habitats.
3. Frequency and intensity of coastal storm surges have increased, leading to severe erosion.
4. Mitigation strategies (e.g., nature-based solutions) show mixed effectiveness across regions.

4. SUMMARY DATA (TABLE 1)
- Coral Reefs | Bleaching | Bleaching (2010–2020)
- Mangroves | Area Loss | Area Loss
- Salt Marshes | Habitat Shift | Habitat Shift
- Seagrass Beds | Decline | Decline`,
    tags: ['tài liệu in', 'nghiên cứu', 'climate change', 'bảng số liệu'],
    confidence: 0.98,
    ocrEngine: 'offline-pdf-text',
    createdAt: BASE_TIME - 86400000 * 4,
    updatedAt: BASE_TIME - 3600000 * 30,
    learnedCorrectionsCount: 1,
  },
];

export const INITIAL_RULES: CorrectionRule[] = [
  {
    id: 'rule_seed_1',
    wrongText: 'tich phan',
    correctText: 'tích phân',
    subjectId: 'subj_math',
    count: 5,
    lastUsedAt: BASE_TIME - 3600000 * 4,
    source: 'auto-learned',
  },
  {
    id: 'rule_seed_2',
    wrongText: 'nguyen ham',
    correctText: 'nguyên hàm',
    subjectId: 'subj_math',
    count: 4,
    lastUsedAt: BASE_TIME - 3600000 * 5,
    source: 'auto-learned',
  },
  {
    id: 'rule_seed_3',
    wrongText: 'pt',
    correctText: 'phương trình',
    subjectId: 'subj_math',
    count: 6,
    lastUsedAt: BASE_TIME - 3600000 * 6,
    source: 'manual',
  },
  {
    id: 'rule_seed_4',
    wrongText: 'statemnt',
    correctText: 'statement',
    subjectId: 'subj_english',
    count: 3,
    lastUsedAt: BASE_TIME - 3600000 * 12,
    source: 'auto-learned',
  },
  {
    id: 'rule_seed_5',
    wrongText: 'giai tich',
    correctText: 'giải tích',
    subjectId: 'subj_math',
    count: 4,
    lastUsedAt: BASE_TIME - 3600000 * 8,
    source: 'auto-learned',
  },
  {
    id: 'rule_seed_6',
    wrongText: 'phuc hung',
    correctText: 'Phục Hưng',
    subjectId: 'subj_history',
    count: 2,
    lastUsedAt: BASE_TIME - 3600000 * 18,
    source: 'auto-learned',
  },
  {
    id: 'rule_seed_7',
    wrongText: 'đ/n',
    correctText: 'định nghĩa',
    subjectId: 'global',
    count: 5,
    lastUsedAt: BASE_TIME - 3600000 * 2,
    source: 'manual',
  },
  {
    id: 'rule_seed_8',
    wrongText: 'ghi chu',
    correctText: 'ghi chú',
    subjectId: 'global',
    count: 3,
    lastUsedAt: BASE_TIME - 3600000 * 10,
    source: 'auto-learned',
  },
];

export const INITIAL_PROFILE: HandwritingProfile = {
  rules: INITIAL_RULES,
  totalScans: 4,
  totalCorrectionsLearned: 8,
  updatedAt: BASE_TIME,
};
