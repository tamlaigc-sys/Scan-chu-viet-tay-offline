import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyLearnedCorrections,
  buildAdaptationPromptContext,
  extractCorrectionsFromDiff,
  mergeCorrectionRules,
} from './handwritingLearner';
import { filterAndSearchDocuments, getSearchSnippet } from './search';
import { INITIAL_DOCUMENTS, INITIAL_RULES, INITIAL_SUBJECTS } from './seedData';
import { stripVietnameseDiacritics } from './vietnamese';

test('stripVietnameseDiacritics normalizes Vietnamese characters accurately', () => {
  assert.equal(stripVietnameseDiacritics('Giải tích & Phương trình đại số'), 'Giai tich & Phuong trinh dai so');
  assert.equal(stripVietnameseDiacritics('Định lý cơ bản'), 'Dinh ly co ban');
});

test('extractCorrectionsFromDiff learns Vietnamese diacritic and English typos from user edits', () => {
  const raw = 'Ghi chu: cong thuc tich phan va Thesis Statemnt';
  const edited = 'Ghi chú: công thức tích phân và Thesis Statement';

  const discovered = extractCorrectionsFromDiff(raw, edited);
  assert.ok(discovered.length >= 2);
  assert.ok(
    discovered.some(
      (d) => d.wrongText === 'tich phan' && d.correctText.toLowerCase() === 'tích phân'
    )
  );
  assert.ok(
    discovered.some(
      (d) => d.wrongText === 'statemnt' && d.correctText === 'Statement'
    )
  );
});

test('mergeCorrectionRules increments frequency and deduplicates existing rules', () => {
  const { updatedRules, addedOrUpdatedCount } = mergeCorrectionRules(
    INITIAL_RULES,
    [
      { wrongText: 'tich phan', correctText: 'tích phân' },
      { wrongText: 'dao ham', correctText: 'đạo hàm' },
    ],
    'subj_math',
    1700000000000
  );

  assert.equal(addedOrUpdatedCount, 2);
  const tichPhan = updatedRules.find((r) => r.wrongText === 'tich phan');
  const daoHam = updatedRules.find((r) => r.wrongText === 'dao ham');
  assert.equal(tichPhan?.count, 6);
  assert.equal(daoHam?.correctText, 'đạo hàm');
  assert.equal(daoHam?.subjectId, 'subj_math');
});

test('applyLearnedCorrections prioritizes subject rules and preserves capitalization', () => {
  const raw = 'Ghi chu: Tinh tich phan va giai pt sau day.';
  const result = applyLearnedCorrections(raw, INITIAL_RULES, 'subj_math');

  assert.equal(
    result.correctedText,
    'Ghi chú: Tinh tích phân va giai phương trình sau day.'
  );
  assert.equal(result.totalReplacements, 3);
  assert.ok(result.appliedRules.some((r) => r.wrongText === 'pt'));
});

test('buildAdaptationPromptContext includes subject name and top rules', () => {
  const context = buildAdaptationPromptContext(
    INITIAL_RULES,
    'Toán Cao Cấp',
    'subj_math'
  );
  assert.match(context, /Toán Cao Cấp/);
  assert.match(context, /tich phan/);
  assert.match(context, /phương trình/);
});

test('filterAndSearchDocuments matches Vietnamese queries without diacritics and respects subject filter', () => {
  const byQuery = filterAndSearchDocuments(INITIAL_DOCUMENTS, INITIAL_SUBJECTS, {
    query: 'tich phan',
    subjectId: 'all',
    docType: 'all',
    sortBy: 'newest',
  });
  assert.equal(byQuery.length, 1);
  assert.equal(byQuery[0].id, 'doc_calculus_01');

  const bySubject = filterAndSearchDocuments(INITIAL_DOCUMENTS, INITIAL_SUBJECTS, {
    query: '',
    subjectId: 'subj_english',
    docType: 'all',
    sortBy: 'newest',
  });
  assert.equal(bySubject.length, 1);
  assert.equal(bySubject[0].id, 'doc_english_02');

  const snippet = getSearchSnippet(INITIAL_DOCUMENTS[0].editedText, 'tich phan', 120);
  assert.match(snippet.toLowerCase(), /tích phân/);
});
