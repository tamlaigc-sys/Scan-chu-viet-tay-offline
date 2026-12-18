import type { DocType, ScannedDocument, SubjectCategory } from '../types/document';
import { normalizeForSearch } from './vietnamese';

export interface DocumentFilterOptions {
  query: string;
  subjectId: string | 'all';
  docType: DocType | 'all';
  sortBy: 'newest' | 'oldest' | 'title';
}

export function filterAndSearchDocuments(
  documents: ScannedDocument[],
  subjects: SubjectCategory[],
  options: DocumentFilterOptions
): ScannedDocument[] {
  const subjectNameMap = new Map(subjects.map((s) => [s.id, normalizeForSearch(s.name)]));
  const normQuery = normalizeForSearch(options.query);
  const queryTerms = normQuery ? normQuery.split(' ').filter(Boolean) : [];

  const filtered = documents.filter((doc) => {
    if (options.subjectId !== 'all' && doc.subjectId !== options.subjectId) {
      return false;
    }
    if (options.docType !== 'all' && doc.docType !== options.docType) {
      return false;
    }
    if (queryTerms.length === 0) return true;

    const haystack = [
      normalizeForSearch(doc.title),
      normalizeForSearch(doc.editedText),
      normalizeForSearch(doc.tags.join(' ')),
      subjectNameMap.get(doc.subjectId) ?? '',
    ].join(' ');

    return queryTerms.every((term) => haystack.includes(term));
  });

  return filtered.sort((a, b) => {
    if (options.sortBy === 'oldest') return a.createdAt - b.createdAt;
    if (options.sortBy === 'title') {
      return a.title.localeCompare(b.title, 'vi', { sensitivity: 'base' });
    }
    return b.updatedAt - a.updatedAt;
  });
}

export function getSearchSnippet(text: string, query: string, maxLength = 150): string {
  const cleanText = text.replace(/\s+/g, ' ').trim();
  if (!cleanText) return 'Chưa có nội dung văn bản.';
  const normQuery = normalizeForSearch(query);
  if (!normQuery) {
    return cleanText.length > maxLength
      ? `${cleanText.slice(0, maxLength).trim()}…`
      : cleanText;
  }

  const normText = normalizeForSearch(cleanText);
  let matchIdx = normText.indexOf(normQuery);
  if (matchIdx === -1) {
    const firstTerm = normQuery.split(' ')[0];
    matchIdx = normText.indexOf(firstTerm);
  }

  if (matchIdx === -1) {
    return cleanText.length > maxLength
      ? `${cleanText.slice(0, maxLength).trim()}…`
      : cleanText;
  }

  const start = Math.max(0, matchIdx - 42);
  const end = Math.min(cleanText.length, start + maxLength);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < cleanText.length ? '…' : '';
  return `${prefix}${cleanText.slice(start, end).trim()}${suffix}`;
}
