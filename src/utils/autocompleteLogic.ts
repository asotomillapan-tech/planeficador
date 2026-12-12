export const AUTOCOMPLETE_DEBOUNCE_MS = 1000;
export const MIN_AUTOCOMPLETE_CHARS = 8;
export const MAX_AUTOCOMPLETE_SUGGESTION_CHARS = 240;

const PUNCTUATION_PREFIX_RE = /^[,.;:!?)\]}]/;

/**
 * Determines whether inline AI autocomplete should fire after the user pauses typing.
 */
export function shouldTriggerAutocomplete(params: {
  enabled: boolean;
  authorized: boolean;
  text: string;
  cursorStart: number | null;
  cursorEnd: number | null;
}): boolean {
  if (!params.enabled || !params.authorized) return false;
  if (params.text.trim().length < MIN_AUTOCOMPLETE_CHARS) return false;
  if (params.cursorStart === null || params.cursorEnd === null) return false;
  return params.cursorStart === params.cursorEnd && params.cursorEnd === params.text.length;
}

/**
 * Cleans a raw LLM completion so it seamlessly continues `currentText` without
 * repeating prefixes, markdown wrappers, quotes, or awkward whitespace.
 */
export function sanitizeAutocompleteSuggestion(
  currentText: string,
  rawSuggestion: string
): string {
  if (!rawSuggestion || typeof rawSuggestion !== 'string') return '';

  let cleaned = rawSuggestion
    .replace(/^```[a-zA-Z]*\s*/u, '')
    .replace(/\s*```$/u, '')
    .replace(/\r\n/g, '\n')
    .replace(/\n+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (!cleaned) return '';

  // Strip wrapping quotes if the model returned a quoted string
  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'")) ||
    (cleaned.startsWith('«') && cleaned.endsWith('»'))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }

  // Strip leading ellipsis often added by LLMs for continuations
  cleaned = cleaned.replace(/^(?:\.{3}|…)\s*/u, '');

  if (!cleaned) return '';

  const trimmedCurrent = currentText.trim();
  if (trimmedCurrent) {
    const lowerCurrent = trimmedCurrent.toLowerCase();
    const lowerCleaned = cleaned.toLowerCase();

    // Case 1: Model repeated the entire currentText from the start
    if (lowerCleaned.startsWith(lowerCurrent)) {
      cleaned = cleaned.slice(trimmedCurrent.length).trimStart();
    } else {
      // Case 2: Model repeated a trailing suffix of currentText (up to last 80 chars)
      const tailWindow = trimmedCurrent.slice(-80);
      const lowerTail = tailWindow.toLowerCase();
      const maxCheck = Math.min(lowerTail.length, lowerCleaned.length);
      for (let overlap = maxCheck; overlap >= 4; overlap -= 1) {
        if (lowerTail.endsWith(lowerCleaned.slice(0, overlap))) {
          // Only strip at a word boundary or full overlap to avoid slicing mid-word
          const boundaryChar = lowerTail[lowerTail.length - overlap - 1];
          const isWordBoundary =
            overlap === lowerTail.length || !boundaryChar || /\s/.test(boundaryChar);
          if (isWordBoundary) {
            cleaned = cleaned.slice(overlap).trimStart();
            break;
          }
        }
      }
    }
  }

  if (!cleaned) return '';

  // Cap overly long completions at a clean sentence or word boundary
  if (cleaned.length > MAX_AUTOCOMPLETE_SUGGESTION_CHARS) {
    const slice = cleaned.slice(0, MAX_AUTOCOMPLETE_SUGGESTION_CHARS);
    const lastPeriod = Math.max(slice.lastIndexOf('. '), slice.lastIndexOf('; '));
    if (lastPeriod >= 40) {
      cleaned = slice.slice(0, lastPeriod + 1);
    } else {
      const lastSpace = slice.lastIndexOf(' ');
      cleaned = lastSpace >= 30 ? slice.slice(0, lastSpace) : slice;
    }
  }

  // Normalize join spacing between currentText and cleaned continuation
  const endsWithSpace = /\s$/.test(currentText);
  const endsWithOpenChar = /[(\[¿¡/"']$/.test(currentText);
  const startsWithPunctuation = PUNCTUATION_PREFIX_RE.test(cleaned);

  if (endsWithSpace || endsWithOpenChar || startsWithPunctuation) {
    return cleaned.trimStart();
  }

  return ` ${cleaned.trimStart()}`;
}

/**
 * Applies the accepted ghost suggestion to the current textarea text.
 */
export function applyAutocompleteSuggestion(
  currentText: string,
  suggestion: string
): string {
  if (!suggestion) return currentText;
  if (/\s$/.test(currentText) && /^\s/.test(suggestion)) {
    return currentText + suggestion.trimStart();
  }
  return currentText + suggestion;
}

/**
 * When the user keeps typing characters that match the start of the active ghost
 * suggestion, smoothly advances the ghost suffix instead of flickering it away.
 */
export function advanceGhostSuggestionOnType(
  previousText: string,
  nextText: string,
  activeSuggestion: string
): string {
  if (!activeSuggestion) return '';
  if (!nextText.startsWith(previousText) || nextText.length <= previousText.length) {
    return '';
  }
  const typedDelta = nextText.slice(previousText.length);
  if (activeSuggestion.startsWith(typedDelta)) {
    return activeSuggestion.slice(typedDelta.length);
  }
  return '';
}
