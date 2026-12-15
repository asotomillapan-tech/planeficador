export interface MentionCandidate {
  id: string;
  name: string;
  handle: string;
  avatarInitials?: string;
  avatarColor?: string;
  avatarUrl?: string | null;
}

export interface MentionSegment {
  type: 'text' | 'mention';
  value: string;
  handle?: string;
}

const MENTION_REGEX = /(^|[\s([{"'¿¡])@([a-zA-Z0-9_.-]{2,40})\b/g;

/**
 * Extracts unique normalized `@handle` values (including leading `@`, lowercase) from free text.
 */
export function extractMentionHandles(text: string, maxMentions = 5): string[] {
  if (!text) return [];
  const found: string[] = [];
  const seen = new Set<string>();
  const regex = new RegExp(MENTION_REGEX.source, 'g');
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const raw = match[2].toLowerCase().replace(/\.+$/, '');
    if (raw.length < 2) continue;
    const handle = `@${raw}`;
    if (!seen.has(handle)) {
      seen.add(handle);
      found.push(handle);
      if (found.length >= maxMentions) break;
    }
  }
  return found;
}

/**
 * Splits text into plain text and `@handle` segments for safe JSX rendering without innerHTML.
 */
export function parseTextWithMentions(text: string): MentionSegment[] {
  if (!text) return [];
  const segments: MentionSegment[] = [];
  const regex = /@([a-zA-Z0-9_.-]{2,40})/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const start = match.index;
    const prevChar = start > 0 ? text[start - 1] : '';
    // Avoid treating emails like user@domain.cl as mentions
    if (prevChar && /[a-zA-Z0-9_.-]/.test(prevChar)) {
      continue;
    }
    if (start > lastIndex) {
      segments.push({ type: 'text', value: text.slice(lastIndex, start) });
    }
    const cleanToken = match[0].replace(/\.+$/, '');
    segments.push({
      type: 'mention',
      value: cleanToken,
      handle: cleanToken.toLowerCase(),
    });
    lastIndex = start + cleanToken.length;
  }
  if (lastIndex < text.length) {
    segments.push({ type: 'text', value: text.slice(lastIndex) });
  }
  return segments;
}

/**
 * Detects if the user's cursor is currently typing an `@mention` token.
 */
export function findActiveMentionQuery(
  text: string,
  cursorPos: number
): { query: string; startIndex: number; endIndex: number } | null {
  const safeCursor = Math.max(0, Math.min(cursorPos, text.length));
  const before = text.slice(0, safeCursor);
  const match = before.match(/(^|[\s([{"'¿¡])@([a-zA-Z0-9_.-]{0,32})$/);
  if (!match) return null;
  const query = match[2];
  const atOffset = safeCursor - query.length - 1;
  return {
    query,
    startIndex: atOffset,
    endIndex: safeCursor,
  };
}

/**
 * Replaces the active `@query` with `@handle ` cleanly and returns the new text & cursor position.
 */
export function insertMentionAtCursor(
  text: string,
  startIndex: number,
  endIndex: number,
  handle: string
): { nextText: string; nextCursor: number } {
  const normalized = handle.startsWith('@') ? handle : `@${handle}`;
  const prefix = text.slice(0, startIndex);
  const suffix = text.slice(endIndex);
  const needsTrailingSpace = suffix.length === 0 || !/^\s/.test(suffix);
  const inserted = `${normalized}${needsTrailingSpace ? ' ' : ''}`;
  return {
    nextText: `${prefix}${inserted}${suffix}`,
    nextCursor: prefix.length + inserted.length,
  };
}

/**
 * Filters mention candidates by handle or display name.
 */
export function filterMentionCandidates(
  candidates: MentionCandidate[],
  query: string,
  limit = 6
): MentionCandidate[] {
  const q = query.trim().toLowerCase();
  const seen = new Set<string>();
  const results: MentionCandidate[] = [];
  for (const c of candidates) {
    const cleanHandle = (c.handle || '').trim().toLowerCase();
    if (!cleanHandle || seen.has(c.id)) continue;
    const handleNoAt = cleanHandle.replace(/^@/, '');
    const nameLower = (c.name || '').toLowerCase();
    if (!q || handleNoAt.includes(q) || nameLower.includes(q)) {
      seen.add(c.id);
      results.push({ ...c, handle: cleanHandle.startsWith('@') ? cleanHandle : `@${cleanHandle}` });
      if (results.length >= limit) break;
    }
  }
  return results;
}
