import { diffLines, Change } from 'diff';
import { Keyword } from './extractor';

export interface DiffResult {
  hasChanges: boolean;
  diffText: string;
  changeSummary: string;
}

/**
 * Compare two text snapshots and produce a unified diff.
 */
export function diffContent(
  prevText: string,
  currText: string,
  prevKeywordState: Record<string, boolean>,
  currKeywordState: Record<string, boolean>,
  keywords: Keyword[]
): DiffResult {
  const textChanges = diffLines(prevText, currText);
  const keywordChanges = diffKeywords(prevKeywordState, currKeywordState, keywords);

  const hasTextChange = textChanges.some((c: Change) => c.added || c.removed);
  const hasKeywordChange = keywordChanges.length > 0;

  if (!hasTextChange && !hasKeywordChange) {
    return { hasChanges: false, diffText: '', changeSummary: '' };
  }

  let diffText = '';
  let added = 0;
  let removed = 0;

  if (hasTextChange) {
    for (const part of textChanges) {
      const lines = part.value.split('\n').filter((l) => l.trim());
      for (const line of lines) {
        if (part.added) {
          diffText += `+ ${line}\n`;
          added++;
        } else if (part.removed) {
          diffText += `- ${line}\n`;
          removed++;
        }
      }
    }
  }

  if (keywordChanges.length > 0) {
    diffText += '\n--- Keywords ---\n';
    diffText += keywordChanges.join('\n');
  }

  const parts: string[] = [];
  if (added > 0) parts.push(`${added} line${added !== 1 ? 's' : ''} added`);
  if (removed > 0) parts.push(`${removed} line${removed !== 1 ? 's' : ''} removed`);
  if (keywordChanges.length > 0)
    parts.push(`${keywordChanges.length} keyword change${keywordChanges.length !== 1 ? 's' : ''}`);

  return {
    hasChanges: true,
    diffText: diffText.trim(),
    changeSummary: parts.join(', '),
  };
}

function diffKeywords(
  prev: Record<string, boolean>,
  curr: Record<string, boolean>,
  keywords: Keyword[]
): string[] {
  const changes: string[] = [];

  for (const kw of keywords) {
    const wasPresent = prev[kw.word] ?? false;
    const isPresent = curr[kw.word] ?? false;

    if (!wasPresent && isPresent) {
      changes.push(`APPEARED: "${kw.word}"`);
    } else if (wasPresent && !isPresent) {
      changes.push(`DISAPPEARED: "${kw.word}"`);
    }
  }

  return changes;
}
