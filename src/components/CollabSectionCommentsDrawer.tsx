import React, { useMemo, useRef, useState } from 'react';
import { Check, MessageSquareText, RotateCcw, Send, Trash2 } from 'lucide-react';
import type { CollabSectionComment, CollabSectionKey } from '../types';
import { COLLAB_SECTION_LABELS } from '../utils/collabEnhancementsLogic';
import {
  MentionCandidate,
  filterMentionCandidates,
  findActiveMentionQuery,
  insertMentionAtCursor,
} from '../utils/mentionsLogic';
import { MentionSuggestionsPopover, MentionText } from './MentionHelpers';
import { UserAvatar } from './UserAvatar';

interface CollabSectionCommentsDrawerProps {
  sectionKey: CollabSectionKey;
  comments: CollabSectionComment[];
  currentUserId: string;
  isRoomOwner: boolean;
  isOpen: boolean;
  mentionCandidates: MentionCandidate[];
  onToggleOpen: () => void;
  onAddComment: (sectionKey: CollabSectionKey, text: string) => Promise<void>;
  onToggleResolve: (commentId: string, nextResolved: boolean) => Promise<void>;
  onDeleteComment: (commentId: string) => Promise<void>;
}

export const CollabSectionCommentsDrawer: React.FC<CollabSectionCommentsDrawerProps> = ({
  sectionKey,
  comments,
  currentUserId,
  isRoomOwner,
  isOpen,
  mentionCandidates,
  onToggleOpen,
  onAddComment,
  onToggleResolve,
  onDeleteComment,
}) => {
  const [draft, setDraft] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showResolved, setShowResolved] = useState(false);
  const [mentionIdx, setMentionIdx] = useState(0);
  const [cursorPos, setCursorPos] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const openComments = useMemo(() => comments.filter((c) => !c.resolved), [comments]);
  const resolvedComments = useMemo(() => comments.filter((c) => c.resolved), [comments]);
  const visibleComments = showResolved ? comments : openComments;

  const activeMention = useMemo(() => findActiveMentionQuery(draft, cursorPos), [draft, cursorPos]);
  const filteredMentions = useMemo(
    () => (activeMention ? filterMentionCandidates(mentionCandidates, activeMention.query, 5) : []),
    [activeMention, mentionCandidates]
  );

  const handleSelectMention = (candidate: MentionCandidate) => {
    if (!activeMention) return;
    const { nextText, nextCursor } = insertMentionAtCursor(
      draft,
      activeMention.startIndex,
      activeMention.endIndex,
      candidate.handle
    );
    setDraft(nextText);
    setCursorPos(nextCursor);
    setMentionIdx(0);
    requestAnimationFrame(() => {
      if (inputRef.current) {
        inputRef.current.focus();
        inputRef.current.setSelectionRange(nextCursor, nextCursor);
      }
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean || submitting) return;
    setSubmitting(true);
    try {
      await onAddComment(sectionKey, clean);
      setDraft('');
      setCursorPos(0);
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      data-testid={`section-comments-drawer-${sectionKey}`}
      className="mt-2 rounded-2xl border border-[#E5E7EB] bg-[#FAFAFC] p-3 space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ECEEF2] pb-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#111214]">
          <MessageSquareText className="h-3.5 w-3.5 text-[#503BB0]" aria-hidden="true" />
          <span>Notas de revisión · {COLLAB_SECTION_LABELS[sectionKey]}</span>
          <span className="font-mono text-[11px] font-normal text-[#6B7280] tabular-nums">
            ({openComments.length} {openComments.length === 1 ? 'abierta' : 'abiertas'})
          </span>
        </div>
        <div className="flex items-center gap-2">
          {resolvedComments.length > 0 && (
            <button
              type="button"
              onClick={() => setShowResolved((v) => !v)}
              className="text-[11px] font-medium text-[#6B7280] hover:text-[#111214] whitespace-nowrap"
            >
              {showResolved
                ? 'Ocultar resueltas'
                : `Ver resueltas (${resolvedComments.length})`}
            </button>
          )}
          <button
            type="button"
            onClick={onToggleOpen}
            className="text-[11px] font-medium text-[#6B7280] hover:text-[#111214]"
          >
            Cerrar
          </button>
        </div>
      </div>

      {visibleComments.length === 0 ? (
        <p className="text-[11px] text-[#6B7280] py-1">
          Sin notas pendientes en esta sección. Ideal para observaciones de UTP, jefatura o acuerdos de equipo (puedes mencionar con <span className="font-mono text-[#111214]">@colega</span>).
        </p>
      ) : (
        <div className="space-y-2 max-h-52 overflow-y-auto pr-0.5">
          {visibleComments.map((cmt) => {
            const canDelete = isRoomOwner || cmt.authorId === currentUserId;
            return (
              <div
                key={cmt.id}
                data-testid={`section-comment-item-${cmt.id}`}
                className={`rounded-xl border p-2.5 text-xs transition-colors ${
                  cmt.resolved
                    ? 'border-[#ECEEF2] bg-white/70 opacity-75'
                    : 'border-[#E5E7EB] bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <UserAvatar
                      name={cmt.authorName}
                      initials={cmt.authorInitials}
                      color={cmt.authorColor}
                      avatarUrl={cmt.authorAvatarUrl}
                      size="xs"
                    />
                    <div className="min-w-0">
                      <span className="font-semibold text-[#111214]">{cmt.authorName}</span>
                      <span className="ml-1.5 font-mono text-[10px] text-[#8E929B]">
                        {cmt.createdAt}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      data-testid={`section-comment-resolve-${cmt.id}`}
                      onClick={() => void onToggleResolve(cmt.id, !cmt.resolved)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold transition-colors whitespace-nowrap ${
                        cmt.resolved
                          ? 'bg-[#F3F4F6] text-[#4B5563] hover:bg-[#E5E7EB]'
                          : 'bg-[#ECFDF5] text-[#15803D] hover:bg-[#DCFCE7]'
                      }`}
                    >
                      {cmt.resolved ? (
                        <>
                          <RotateCcw className="h-3 w-3" aria-hidden="true" />
                          Reabrir
                        </>
                      ) : (
                        <>
                          <Check className="h-3 w-3" aria-hidden="true" />
                          Resolver
                        </>
                      )}
                    </button>
                    {canDelete && (
                      <button
                        type="button"
                        aria-label="Eliminar nota"
                        onClick={() => void onDeleteComment(cmt.id)}
                        className="rounded-lg p-1 text-[#9CA3AF] hover:bg-[#FEE2E2] hover:text-[#B91C1C]"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
                <p className={`mt-1.5 leading-relaxed ${cmt.resolved ? 'line-through text-[#6B7280]' : 'text-[#1F2329]'}`}>
                  <MentionText text={cmt.text} />
                </p>
                {cmt.resolved && cmt.resolvedByName && (
                  <p className="mt-1 text-[10px] text-[#15803D]">
                    Resuelta por {cmt.resolvedByName}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      <form onSubmit={handleSubmit} className="relative flex items-center gap-1.5">
        {filteredMentions.length > 0 && (
          <MentionSuggestionsPopover
            candidates={filteredMentions}
            activeIndex={mentionIdx}
            onSelect={handleSelectMention}
          />
        )}
        <input
          ref={inputRef}
          type="text"
          value={draft}
          data-testid={`section-comment-input-${sectionKey}`}
          onChange={(e) => {
            setDraft(e.target.value);
            setCursorPos(e.target.selectionStart ?? e.target.value.length);
            setMentionIdx(0);
          }}
          onKeyUp={(e) => setCursorPos(e.currentTarget.selectionStart ?? draft.length)}
          onKeyDown={(e) => {
            if (filteredMentions.length > 0) {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setMentionIdx((i) => (i + 1) % filteredMentions.length);
                return;
              }
              if (e.key === 'ArrowUp') {
                e.preventDefault();
                setMentionIdx((i) => (i - 1 + filteredMentions.length) % filteredMentions.length);
                return;
              }
              if (e.key === 'Enter' || e.key === 'Tab') {
                e.preventDefault();
                handleSelectMention(filteredMentions[mentionIdx] || filteredMentions[0]);
                return;
              }
            }
          }}
          placeholder="Agregar nota UTP o sugerencia (@docente)..."
          className="flex-1 rounded-xl border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs text-[#111214] focus:border-[#111214] focus:outline-none"
        />
        <button
          type="submit"
          disabled={!draft.trim() || submitting}
          data-testid={`section-comment-submit-${sectionKey}`}
          className="inline-flex h-8 items-center gap-1 rounded-xl bg-[#111214] px-3 text-xs font-semibold text-white hover:bg-[#26282E] disabled:opacity-40 whitespace-nowrap"
        >
          <Send className="h-3 w-3" aria-hidden="true" />
          Guardar
        </button>
      </form>
    </div>
  );
};
