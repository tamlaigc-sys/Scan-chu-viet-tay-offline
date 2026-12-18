import type { CorrectionRule, HandwritingProfile } from '../types/document';
import { escapeRegExp, matchWordCase, normalizeWordKey } from './vietnamese';

export interface DiscoveredCorrection {
  wrongText: string;
  correctText: string;
}

export interface AppliedCorrectionSummary {
  wrongText: string;
  correctText: string;
  occurrences: number;
}

export interface ApplyCorrectionsResult {
  correctedText: string;
  appliedRules: AppliedCorrectionSummary[];
  totalReplacements: number;
}

function tokenizeWords(line: string): string[] {
  return line
    .trim()
    .split(/\s+/)
    .map((w) => w.replace(/^[.,;:!?()"'[\]{}]+|[.,;:!?()"'[\]{}]+$/g, ''))
    .filter((w) => w.length > 0);
}

/**
 * Compute LCS indices between two token arrays to align raw OCR words against
 * user-corrected words on a single line.
 */
function alignLineTokens(rawTokens: string[], editedTokens: string[]): DiscoveredCorrection[] {
  const n = rawTokens.length;
  const m = editedTokens.length;
  if (n === 0 || m === 0) return [];
  // Avoid noisy alignments on massively rewritten lines
  if (Math.abs(n - m) > Math.max(4, Math.floor(Math.max(n, m) * 0.5))) {
    return [];
  }

  const dp: number[][] = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      if (rawTokens[i].toLowerCase() === editedTokens[j].toLowerCase()) {
        dp[i][j] = 1 + dp[i + 1][j + 1];
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  // Extract aligned match anchors
  const anchors: Array<{ i: number; j: number }> = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (rawTokens[i].toLowerCase() === editedTokens[j].toLowerCase()) {
      anchors.push({ i, j });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i++;
    } else {
      j++;
    }
  }

  // Inspect gaps between anchors
  const discovered: DiscoveredCorrection[] = [];
  const boundaries = [
    { i: -1, j: -1 },
    ...anchors,
    { i: n, j: m },
  ];

  for (let b = 0; b < boundaries.length - 1; b++) {
    const startRaw = boundaries[b].i + 1;
    const endRaw = boundaries[b + 1].i;
    const startEdit = boundaries[b].j + 1;
    const endEdit = boundaries[b + 1].j;

    const rawSpan = rawTokens.slice(startRaw, endRaw);
    const editSpan = editedTokens.slice(startEdit, endEdit);

    if (rawSpan.length === 0 || editSpan.length === 0) continue;

    // 1-to-1 or 2-to-2 or 1-to-2 (e.g., shorthand "pt" -> "phương trình") or 2-to-1
    if (rawSpan.length <= 2 && editSpan.length <= 3) {
      const wrongPhrase = rawSpan.join(' ');
      const correctPhrase = editSpan.join(' ');
      const wrongNorm = normalizeWordKey(wrongPhrase);
      const correctNorm = normalizeWordKey(correctPhrase);

      if (
        wrongNorm.length >= 2 &&
        correctNorm.length >= 2 &&
        wrongNorm !== correctNorm &&
        !/^\d+$/.test(wrongNorm)
      ) {
        discovered.push({
          wrongText: wrongNorm,
          correctText: correctPhrase.trim(),
        });
      }
    } else if (rawSpan.length === editSpan.length && rawSpan.length <= 12) {
      // Equal-length consecutive correction span (very common for missing Vietnamese diacritics)
      for (let k = 0; k < rawSpan.length; k++) {
        const w1 = normalizeWordKey(rawSpan[k]);
        const c1 = editSpan[k].trim();
        if (w1.length >= 2 && c1.length >= 2 && w1 !== c1.toLowerCase() && !/^\d+$/.test(w1)) {
          discovered.push({ wrongText: w1, correctText: c1 });
        }
        // Also capture adjacent 2-word Vietnamese compound terms (e.g. "tich phan" -> "tích phân")
        if (k + 1 < rawSpan.length) {
          const w2 = normalizeWordKey(`${rawSpan[k]} ${rawSpan[k + 1]}`);
          const c2 = `${editSpan[k]} ${editSpan[k + 1]}`.trim();
          if (w2 !== c2.toLowerCase()) {
            discovered.push({ wrongText: w2, correctText: c2 });
          }
        }
      }
    }
  }

  return discovered;
}

/**
 * Compares original OCR text against the user's edited text to automatically
 * extract personal handwriting correction mappings.
 */
export function extractCorrectionsFromDiff(
  rawOcrText: string,
  editedText: string
): DiscoveredCorrection[] {
  const rawLines = rawOcrText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const editedLines = editedText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (rawLines.length === 0 || editedLines.length === 0) return [];

  const results: DiscoveredCorrection[] = [];
  const seenKeys = new Set<string>();

  const lineCount = Math.min(rawLines.length, editedLines.length);
  for (let idx = 0; idx < lineCount; idx++) {
    const rawTokens = tokenizeWords(rawLines[idx]);
    const editTokens = tokenizeWords(editedLines[idx]);
    const found = alignLineTokens(rawTokens, editTokens);

    for (const pair of found) {
      const key = `${pair.wrongText}=>${pair.correctText.toLowerCase()}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        results.push(pair);
      }
    }
  }

  return results;
}

/**
 * Merges newly discovered corrections into the user's persistent rule list.
 */
export function mergeCorrectionRules(
  existingRules: CorrectionRule[],
  newlyDiscovered: DiscoveredCorrection[],
  subjectId: string,
  now: number = Date.now(),
  source: 'auto-learned' | 'manual' = 'auto-learned'
): { updatedRules: CorrectionRule[]; addedOrUpdatedCount: number } {
  const next = existingRules.map((r) => ({ ...r }));
  let addedOrUpdatedCount = 0;

  for (const item of newlyDiscovered) {
    const wrongNorm = normalizeWordKey(item.wrongText);
    const correctClean = item.correctText.trim();
    if (!wrongNorm || !correctClean || wrongNorm === correctClean.toLowerCase()) {
      continue;
    }

    const existingIdx = next.findIndex(
      (r) =>
        r.wrongText.toLowerCase() === wrongNorm &&
        (r.subjectId === subjectId || (source === 'auto-learned' && r.subjectId === 'global'))
    );

    if (existingIdx >= 0) {
      next[existingIdx] = {
        ...next[existingIdx],
        correctText: correctClean,
        count: next[existingIdx].count + 1,
        lastUsedAt: now,
        source: source === 'manual' ? 'manual' : next[existingIdx].source,
      };
      addedOrUpdatedCount++;
    } else {
      next.unshift({
        id: `rule_${now}_${Math.random().toString(36).slice(2, 8)}`,
        wrongText: wrongNorm,
        correctText: correctClean,
        subjectId,
        count: 1,
        lastUsedAt: now,
        source,
      });
      addedOrUpdatedCount++;
    }
  }

  // Sort by highest frequency then most recent
  next.sort((a, b) => b.count - a.count || b.lastUsedAt - a.lastUsedAt);

  return { updatedRules: next, addedOrUpdatedCount };
}

/**
 * Applies the user's learned personal handwriting correction rules to newly
 * scanned OCR output. Prioritizes longer phrases first and subject-specific
 * rules over global rules.
 */
export function applyLearnedCorrections(
  rawText: string,
  rules: CorrectionRule[],
  subjectId?: string
): ApplyCorrectionsResult {
  if (!rawText || rules.length === 0) {
    return { correctedText: rawText, appliedRules: [], totalReplacements: 0 };
  }

  // Filter eligible rules: subject-specific + global
  const eligible = rules.filter(
    (r) => r.subjectId === 'global' || (subjectId && r.subjectId === subjectId)
  );

  // Order: subject-specific first, then longer wrongText phrases first, then higher count
  const ordered = [...eligible].sort((a, b) => {
    const aSpec = subjectId && a.subjectId === subjectId ? 1 : 0;
    const bSpec = subjectId && b.subjectId === subjectId ? 1 : 0;
    if (aSpec !== bSpec) return bSpec - aSpec;
    if (b.wrongText.length !== a.wrongText.length) {
      return b.wrongText.length - a.wrongText.length;
    }
    return b.count - a.count;
  });

  // Deduplicate by wrongText keeping highest-priority rule
  const deduped: CorrectionRule[] = [];
  const seenWrong = new Set<string>();
  for (const r of ordered) {
    const key = r.wrongText.toLowerCase();
    if (!seenWrong.has(key)) {
      seenWrong.add(key);
      deduped.push(r);
    }
  }

  let output = rawText;
  const appliedRules: AppliedCorrectionSummary[] = [];
  let totalReplacements = 0;

  for (const rule of deduped) {
    const escaped = escapeRegExp(rule.wrongText);
    // Unicode-aware word boundary approximation supporting Vietnamese diacritics
    const pattern = new RegExp(
      `(?<![\\p{L}\\p{N}_])(${escaped})(?![\\p{L}\\p{N}_])`,
      'giu'
    );

    let occurrences = 0;
    output = output.replace(pattern, (match) => {
      occurrences++;
      return matchWordCase(match, rule.correctText);
    });

    if (occurrences > 0) {
      appliedRules.push({
        wrongText: rule.wrongText,
        correctText: rule.correctText,
        occurrences,
      });
      totalReplacements += occurrences;
    }
  }

  return {
    correctedText: output,
    appliedRules,
    totalReplacements,
  };
}

/**
 * Formats the user's top learned handwriting rules into a concise prompt block
 * for server-side Gemini OCR personalization.
 */
export function buildAdaptationPromptContext(
  rules: CorrectionRule[],
  subjectName?: string,
  subjectId?: string
): string {
  const relevant = rules
    .filter((r) => r.subjectId === 'global' || (subjectId && r.subjectId === subjectId))
    .sort((a, b) => {
      const aSpec = subjectId && a.subjectId === subjectId ? 1 : 0;
      const bSpec = subjectId && b.subjectId === subjectId ? 1 : 0;
      if (aSpec !== bSpec) return bSpec - aSpec;
      return b.count - a.count;
    })
    .slice(0, 25);

  if (relevant.length === 0 && !subjectName) return '';

  const lines: string[] = [];
  if (subjectName) {
    lines.push(`Subject / Context: ${subjectName}`);
  }
  if (relevant.length > 0) {
    lines.push(
      'User personal handwriting tendencies & preferred terms (apply when ambiguous):'
    );
    for (const r of relevant) {
      lines.push(`- "${r.wrongText}" -> "${r.correctText}" (seen ${r.count}x)`);
    }
  }
  return lines.join('\n');
}

/**
 * Computes transparent personalization profile stats derived strictly from real data.
 */
export function computeHandwritingStats(profile: HandwritingProfile): {
  totalRules: number;
  autoLearnedCount: number;
  manualCount: number;
  adaptationLevelLabel: string;
} {
  const totalRules = profile.rules.length;
  const autoLearnedCount = profile.rules.filter((r) => r.source === 'auto-learned').length;
  const manualCount = profile.rules.filter((r) => r.source === 'manual').length;

  let adaptationLevelLabel = 'Mới bắt đầu';
  if (totalRules >= 20 || profile.totalScans >= 15) {
    adaptationLevelLabel = 'Chuyên sâu';
  } else if (totalRules >= 8 || profile.totalScans >= 5) {
    adaptationLevelLabel = 'Đang thích nghi tốt';
  } else if (totalRules >= 3) {
    adaptationLevelLabel = 'Đang hình thành';
  }

  return {
    totalRules,
    autoLearnedCount,
    manualCount,
    adaptationLevelLabel,
  };
}
