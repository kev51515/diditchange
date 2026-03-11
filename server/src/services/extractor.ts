import * as cheerio from 'cheerio';
import { WatchMode } from '@prisma/client';

export interface Keyword {
  word: string;
  condition: 'appears' | 'disappears';
}

export interface ExtractResult {
  contentText: string;
  keywordState: Record<string, boolean>;
}

/**
 * Extract relevant content from a parsed page based on the monitor's watch mode.
 */
export function extractContent(
  $: cheerio.CheerioAPI,
  watchMode: WatchMode,
  cssSelectors: string[],
  keywords: Keyword[]
): ExtractResult {
  let contentText = '';
  let keywordState: Record<string, boolean> = {};

  if (watchMode === 'full_page' || watchMode === 'mixed') {
    contentText = extractFullPageText($);
  }

  if (watchMode === 'css_selector' || watchMode === 'mixed') {
    const selectorText = extractSelectorText($, cssSelectors);
    if (watchMode === 'css_selector') {
      contentText = selectorText;
    } else {
      // mixed: combine full page + selector text
      contentText = [contentText, selectorText].filter(Boolean).join('\n---\n');
    }
  }

  if (watchMode === 'keyword' || watchMode === 'mixed') {
    keywordState = evaluateKeywords($, keywords);
    if (watchMode === 'keyword') {
      // For pure keyword mode, store a serialized form of the state as content text
      contentText = Object.entries(keywordState)
        .map(([word, present]) => `${word}: ${present}`)
        .join('\n');
    }
  }

  return { contentText: contentText.trim(), keywordState };
}

function extractFullPageText($: cheerio.CheerioAPI): string {
  // Remove noise elements
  $('script, style, noscript, iframe, svg, [aria-hidden="true"]').remove();
  return $('body').text().replace(/\s+/g, ' ').trim();
}

function extractSelectorText($: cheerio.CheerioAPI, selectors: string[]): string {
  if (!selectors.length) return '';
  return selectors
    .map((sel) => {
      const el = $(sel);
      if (!el.length) return '';
      return el.map((_, node) => $(node).text().replace(/\s+/g, ' ').trim()).get().join('\n');
    })
    .filter(Boolean)
    .join('\n---\n');
}

function evaluateKeywords(
  $: cheerio.CheerioAPI,
  keywords: Keyword[]
): Record<string, boolean> {
  const bodyText = $('body').text().toLowerCase();
  const state: Record<string, boolean> = {};
  for (const kw of keywords) {
    state[kw.word] = bodyText.includes(kw.word.toLowerCase());
  }
  return state;
}
