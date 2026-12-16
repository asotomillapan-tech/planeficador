import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  BellPlus,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  CopyPlus,
  Download,
  Heart,
  Loader2,
  MessageCircle,
  Quote,
  Repeat2,
  Trash2,
  X,
} from 'lucide-react';
import type { FeedPost, FeedRepostOrigin, LessonPlan, TeacherProfile } from '../types';
import { exportPlanToPDF } from '../utils/exporters';
import { resolveEffectiveBlockMinutes } from '../utils/localPedagogicalEngine';
import {
  MentionCandidate,
  filterMentionCandidates,
  findActiveMentionQuery,
  insertMentionAtCursor,
} from '../utils/mentionsLogic';
import { publicProfilePath } from '../utils/routingAndOnboarding';
import { MentionSuggestionsPopover } from './MentionHelpers';
import { UserAvatar } from './UserAvatar';

export interface FeedPostCardProps {
  post: FeedPost;
  currentUserId: string | null;
  isAdmin?: boolean;
  isFollowingAuthor?: boolean;
  isFriendAuthor?: boolean;
  canUseCollaborate?: boolean;
  busyUserId?: string | null;
  mentionCandidates?: MentionCandidate[];
  readOnly?: boolean;
  onToggleLike?: (postId: string) => void;
  onAddComment?: (postId: string, text: string) => void;
  onRepost?: (postId: string, quoteText?: string) => Promise<void>;
  onDeletePost?: (postId: string) => Promise<void>;
  onClonePlan?: (plan: LessonPlan) => void;
  onToggleFollow?: (targetUserId: string) => Promise<void>;
  onStartCollabWithFriend?: (friendId: string) => void;
  onSelectTopic?: (topic: string) => void;
}

function RichPostText({
  text,
  onSelectTopic,
}: {
  text: string;
  onSelectTopic?: (topic: string) => void;
}) {
  if (!text) return null;
  // Safe React-only tokenizer for @mentions and #topics (never innerHTML)
  const parts: Array<
    | { type: 'text'; value: string }
    | { type: 'mention'; value: string; handle: string }
    | { type: 'topic'; value: string; topic: string }
  > = [];

  const regex = /(@[a-zA-Z0-9_.-]{2,40}|#[\p{L}\p{N}_-]{2,32})/gu;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    const start = match.index;
    const prevChar = start > 0 ? text[start - 1] : '';
    // Avoid emails like user@domain.cl
    if (match[0].startsWith('@') && prevChar && /[a-zA-Z0-9_.-]/.test(prevChar)) {
      continue;
    }
    if (start > lastIndex) {
      parts.push({ type: 'text', value: text.slice(lastIndex, start) });
    }
    const token = match[0].replace(/\.+$/, '');
    if (token.startsWith('@')) {
      parts.push({ type: 'mention', value: token, handle: token.toLowerCase() });
    } else {
      parts.push({ type: 'topic', value: token, topic: token.slice(1) });
    }
    lastIndex = start + token.length;
  }
  if (lastIndex < text.length) {
    parts.push({ type: 'text', value: text.slice(lastIndex) });
  }

  return (
    <>
      {parts.map((part, idx) => {
        if (part.type === 'mention') {
          return (
            <Link
              key={`${idx}-${part.value}`}
              to={publicProfilePath(part.handle)}
              className="font-semibold text-[#111214] underline decoration-[#D4DB3E] decoration-2 underline-offset-2 hover:text-[#3A4009]"
            >
              {part.value}
            </Link>
          );
        }
        if (part.type === 'topic') {
          return onSelectTopic ? (
            <button
              key={`${idx}-${part.value}`}
              type="button"
              onClick={() => onSelectTopic(part.topic)}
              className="font-semibold text-[#1D4ED8] hover:underline"
            >
              {part.value}
            </button>
          ) : (
            <span key={`${idx}-${part.value}`} className="font-semibold text-[#1D4ED8]">
              {part.value}
            </span>
          );
        }
        return <React.Fragment key={idx}>{part.value}</React.Fragment>;
      })}
    </>
  );
}

function EmbeddedPlanPreview({
  plan,
  compact = false,
  onClonePlan,
  canClone = true,
}: {
  plan: LessonPlan;
  compact?: boolean;
  onClonePlan?: (plan: LessonPlan) => void;
  canClone?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const [cloned, setCloned] = useState(false);

  const blocks = useMemo(
    () => resolveEffectiveBlockMinutes(plan, plan.context === 'academia'),
    [plan]
  );
  const totalBlockMin = Math.max(1, blocks.inicio + blocks.desarrollo + blocks.cierre);
  const inicioPct = Math.round((blocks.inicio / totalBlockMin) * 100);
  const desarrolloPct = Math.round((blocks.desarrollo / totalBlockMin) * 100);
  const cierrePct = Math.max(5, 100 - inicioPct - desarrolloPct);

  const contextLabel =
    plan.context === 'academia'
      ? 'Entrenamiento / Academia'
      : plan.subject === 'Corporalidad y Movimiento'
      ? 'Ed. Parvularia'
      : 'Escolar MINEDUC';

  const handleCloneClick = () => {
    if (!onClonePlan) return;
    onClonePlan(plan);
    setCloned(true);
    window.setTimeout(() => setCloned(false), 2200);
  };

  return (
    <div className="rounded-2xl border border-[#E6E8EE] bg-[#F8F9FB] overflow-hidden">
      {/* Subtle top metadata strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ECEEF2] bg-white/75 px-4 py-2.5 text-xs text-[#6B7280]">
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
          <BookOpen className="h-3.5 w-3.5 text-[#111214] shrink-0" aria-hidden="true" />
          <span className="font-semibold text-[#111214]">{contextLabel}</span>
          <span aria-hidden="true">·</span>
          <span>{plan.level}</span>
          {plan.oaCodes.length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-[11px] text-[#374151]">
                {plan.oaCodes.slice(0, 2).join(', ')}
              </span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{plan.durationMinutes} min</span>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#111214] hover:underline whitespace-nowrap shrink-0"
        >
          <span>{expanded ? 'Ocultar clase' : 'Ver clase completa'}</span>
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Main Plan Summary */}
      <div className={compact ? 'p-3.5 space-y-2.5' : 'p-4 space-y-3'}>
        <div>
          <h3 className="font-display text-base font-bold leading-snug text-[#111214]">
            {plan.title || 'Planificación sin título'}
          </h3>
          {plan.unidad && (
            <p className="mt-0.5 text-xs text-[#6B7280]">Unidad: {plan.unidad}</p>
          )}
        </div>

        {plan.objetivoClase && (
          <p className="text-xs sm:text-[13px] leading-[1.65] text-[#374151] whitespace-pre-line">
            {plan.objetivoClase}
          </p>
        )}

        {/* Visual 3-phase timing proportion bar */}
        <div className="space-y-1.5 pt-0.5">
          <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-[#E5E7EB]">
            <div
              className="bg-[#111214]"
              style={{ width: `${inicioPct}%` }}
              title={`Inicio: ${blocks.inicio} min`}
            />
            <div
              className="bg-[#16A34A]"
              style={{ width: `${desarrolloPct}%` }}
              title={`Desarrollo: ${blocks.desarrollo} min`}
            />
            <div
              className="bg-[#64748B]"
              style={{ width: `${cierrePct}%` }}
              title={`Cierre: ${blocks.cierre} min`}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6B7280] tabular-nums">
            <span>Inicio {blocks.inicio} min</span>
            <span>Desarrollo {blocks.desarrollo} min</span>
            <span>Cierre {blocks.cierre} min</span>
          </div>
        </div>

        {/* Expandable Class Stages */}
        <AnimatePresence>
          {expanded && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden border-t border-[#E6E8EE] pt-3 space-y-3 text-xs sm:text-[13px] text-[#374151]"
            >
              {plan.inicio && (
                <div>
                  <p className="font-semibold text-[#111214]">Inicio ({blocks.inicio} min)</p>
                  <p className="mt-1 whitespace-pre-line leading-[1.7]">{plan.inicio}</p>
                </div>
              )}
              {plan.desarrollo && (
                <div>
                  <p className="font-semibold text-[#111214]">
                    Desarrollo ({blocks.desarrollo} min)
                  </p>
                  <p className="mt-1 whitespace-pre-line leading-[1.7]">{plan.desarrollo}</p>
                </div>
              )}
              {plan.cierre && (
                <div>
                  <p className="font-semibold text-[#111214]">Cierre ({blocks.cierre} min)</p>
                  <p className="mt-1 whitespace-pre-line leading-[1.7]">{plan.cierre}</p>
                </div>
              )}
              {plan.evaluacion && (
                <div>
                  <p className="font-semibold text-[#111214]">Evaluación</p>
                  <p className="mt-1 whitespace-pre-line leading-[1.7]">{plan.evaluacion}</p>
                </div>
              )}
              {plan.adaptacionesDUA && (
                <div>
                  <p className="font-semibold text-[#111214]">Inclusión / DUA</p>
                  <p className="mt-1 whitespace-pre-line leading-[1.7]">{plan.adaptacionesDUA}</p>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Plan Quick Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#ECEEF2] pt-2.5">
          <button
            type="button"
            onClick={() => exportPlanToPDF(plan)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-semibold text-[#111214] hover:bg-[#F3F4F6] transition-colors whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>PDF</span>
          </button>

          {canClone && onClonePlan && (
            <button
              type="button"
              onClick={handleCloneClick}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                cloned
                  ? 'bg-[#16A34A] text-white'
                  : 'bg-[#111214] text-white hover:bg-[#26282E]'
              }`}
            >
              {cloned ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Clonada</span>
                </>
              ) : (
                <>
                  <CopyPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Clonar clase</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function QuotedPostBox({
  origin,
  onClonePlan,
  onSelectTopic,
}: {
  origin: FeedRepostOrigin;
  onClonePlan?: (plan: LessonPlan) => void;
  onSelectTopic?: (topic: string) => void;
}) {
  const originProfileUrl = origin.authorHandle ? publicProfilePath(origin.authorHandle) : null;
  return (
    <div className="rounded-2xl border border-[#E5E7EB] bg-white p-3.5 space-y-2.5">
      <div className="flex items-center gap-2 min-w-0">
        <UserAvatar
          name={origin.authorName}
          initials={origin.authorInitials}
          color={origin.authorColor}
          avatarUrl={origin.authorAvatarUrl}
          size="xs"
        />
        <div className="flex flex-wrap items-baseline gap-x-1.5 min-w-0 text-xs">
          {originProfileUrl ? (
            <Link
              to={originProfileUrl}
              className="font-semibold text-[#111214] hover:underline truncate"
            >
              {origin.authorName}
            </Link>
          ) : (
            <span className="font-semibold text-[#111214] truncate">{origin.authorName}</span>
          )}
          {origin.authorHandle && (
            <span className="font-mono text-[11px] text-[#6B7280] truncate">
              {origin.authorHandle}
            </span>
          )}
          <span className="text-[#9CA3AF]" aria-hidden="true">
            ·
          </span>
          <span className="text-[#6B7280]">{origin.createdAt}</span>
        </div>
      </div>

      {origin.commentary && (
        <p className="text-xs sm:text-[13px] leading-[1.6] text-[#272A30] whitespace-pre-line">
          <RichPostText text={origin.commentary} onSelectTopic={onSelectTopic} />
        </p>
      )}

      {origin.planSnapshot && (
        <EmbeddedPlanPreview
          plan={origin.planSnapshot}
          compact
          onClonePlan={onClonePlan}
          canClone={Boolean(onClonePlan)}
        />
      )}
    </div>
  );
}

export const FeedPostCard: React.FC<FeedPostCardProps> = ({
  post,
  currentUserId,
  isAdmin = false,
  isFollowingAuthor = false,
  isFriendAuthor = false,
  canUseCollaborate = false,
  busyUserId = null,
  mentionCandidates = [],
  readOnly = false,
  onToggleLike,
  onAddComment,
  onRepost,
  onDeletePost,
  onClonePlan,
  onToggleFollow,
  onStartCollabWithFriend,
  onSelectTopic,
}) => {
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');
  const [commentCursor, setCommentCursor] = useState(0);
  const [mentionIdx, setMentionIdx] = useState(0);
  const [mentionActive, setMentionActive] = useState(false);

  const [repostMenuOpen, setRepostMenuOpen] = useState(false);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [quoteText, setQuoteText] = useState('');
  const [reposting, setReposting] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const isSimpleRepost =
    (post.postType === 'repost' || Boolean(post.repostOfId)) &&
    !post.commentary.trim() &&
    Boolean(post.repostedPost);

  const isQuoteRepost =
    (post.postType === 'repost' || Boolean(post.repostOfId)) &&
    Boolean(post.commentary.trim()) &&
    Boolean(post.repostedPost);

  // For simple reposts, display the original author as the main post body with a Twitter-style "Reposteado por..." header above!
  const displayAuthor = isSimpleRepost && post.repostedPost
    ? {
        id: post.repostedPost.authorId,
        name: post.repostedPost.authorName,
        handle: post.repostedPost.authorHandle,
        institution: post.repostedPost.authorInstitution,
        initials: post.repostedPost.authorInitials,
        color: post.repostedPost.authorColor,
        avatarUrl: post.repostedPost.authorAvatarUrl,
        createdAt: post.repostedPost.createdAt,
      }
    : {
        id: post.authorId,
        name: post.authorName,
        handle: post.authorHandle,
        institution: post.authorInstitution,
        initials: post.authorInitials,
        color: post.authorColor,
        avatarUrl: post.authorAvatarUrl,
        createdAt: post.createdAt,
      };

  const displayCommentary = isSimpleRepost && post.repostedPost
    ? post.repostedPost.commentary
    : post.commentary;

  const displayPlan = isSimpleRepost && post.repostedPost
    ? post.repostedPost.planSnapshot ?? null
    : post.planSnapshot ?? null;

  const displayTopics = useMemo(() => {
    const raw = isSimpleRepost && post.repostedPost
      ? post.repostedPost.topics ?? []
      : post.topics ?? [];
    // Only show extra topics that aren't already written inline as #tag in commentary
    const lowerText = (displayCommentary || '').toLowerCase();
    return raw.filter((t) => !lowerText.includes(`#${t.toLowerCase()}`));
  }, [isSimpleRepost, post.repostedPost, post.topics, displayCommentary]);

  const isMyPost = Boolean(currentUserId && post.authorId === currentUserId);
  const canDelete = Boolean(!readOnly && onDeletePost && (isMyPost || isAdmin));
  const isMeDisplayed = Boolean(currentUserId && displayAuthor.id === currentUserId);
  const authorProfileUrl = displayAuthor.handle ? publicProfilePath(displayAuthor.handle) : null;
  const reposterProfileUrl = post.authorHandle ? publicProfilePath(post.authorHandle) : null;

  const activeMention = mentionActive ? findActiveMentionQuery(commentDraft, commentCursor) : null;
  const mentionSuggestions = activeMention
    ? filterMentionCandidates(mentionCandidates, activeMention.query, 5)
    : [];

  const handleSelectMention = (candidate: MentionCandidate) => {
    if (!activeMention) return;
    const { nextText, nextCursor } = insertMentionAtCursor(
      commentDraft,
      activeMention.startIndex,
      activeMention.endIndex,
      candidate.handle
    );
    setCommentDraft(nextText);
    setCommentCursor(nextCursor);
    setMentionActive(false);
    setMentionIdx(0);
  };

  const handleCommentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = commentDraft.trim();
    if (!trimmed || !onAddComment) return;
    onAddComment(post.id, trimmed);
    setCommentDraft('');
    setMentionActive(false);
  };

  const handleSimpleRepost = async () => {
    if (!onRepost || reposting) return;
    setReposting(true);
    setRepostMenuOpen(false);
    try {
      await onRepost(post.id);
    } finally {
      setReposting(false);
    }
  };

  const handleQuoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onRepost || reposting || !quoteText.trim()) return;
    setReposting(true);
    try {
      await onRepost(post.id, quoteText.trim());
      setQuoteText('');
      setQuoteOpen(false);
    } finally {
      setReposting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!onDeletePost || deleting) return;
    setDeleting(true);
    try {
      await onDeletePost(post.id);
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  return (
    <article className="px-4 py-4 sm:px-5 sm:py-5 hover:bg-[#FAFBFD]/60 transition-colors">
      {/* Twitter-style Repost Banner */}
      {isSimpleRepost && (
        <div className="mb-2 ml-9 flex items-center gap-1.5 text-xs font-medium text-[#6B7280]">
          <Repeat2 className="h-3.5 w-3.5 text-[#16A34A] shrink-0" aria-hidden="true" />
          {reposterProfileUrl ? (
            <Link to={reposterProfileUrl} className="hover:underline">
              {isMyPost ? 'Reposteaste esto' : `Reposteado por ${post.authorName}`}
            </Link>
          ) : (
            <span>{isMyPost ? 'Reposteaste esto' : `Reposteado por ${post.authorName}`}</span>
          )}
          <span aria-hidden="true">·</span>
          <span>{post.createdAt}</span>
        </div>
      )}

      <div className="flex items-start gap-3">
        {/* Left Avatar Column */}
        {authorProfileUrl ? (
          <Link to={authorProfileUrl} className="shrink-0">
            <UserAvatar
              name={displayAuthor.name}
              initials={displayAuthor.initials}
              color={displayAuthor.color}
              avatarUrl={displayAuthor.avatarUrl}
              size="md"
              className="rounded-full"
            />
          </Link>
        ) : (
          <div className="shrink-0">
            <UserAvatar
              name={displayAuthor.name}
              initials={displayAuthor.initials}
              color={displayAuthor.color}
              avatarUrl={displayAuthor.avatarUrl}
              size="md"
              className="rounded-full"
            />
          </div>
        )}

        {/* Right Content Column */}
        <div className="min-w-0 flex-1 space-y-2.5">
          {/* Header: Name · @handle · Time + Follow/Delete */}
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                {authorProfileUrl ? (
                  <Link
                    to={authorProfileUrl}
                    className="font-display text-sm font-bold text-[#111214] hover:underline truncate max-w-[200px] sm:max-w-none"
                  >
                    {displayAuthor.name}
                  </Link>
                ) : (
                  <span className="font-display text-sm font-bold text-[#111214] truncate">
                    {displayAuthor.name}
                  </span>
                )}
                {displayAuthor.handle && (
                  <span className="font-mono text-xs text-[#6B7280] truncate">
                    {displayAuthor.handle}
                  </span>
                )}
                <span className="text-xs text-[#9CA3AF]" aria-hidden="true">
                  ·
                </span>
                <span className="text-xs text-[#6B7280] whitespace-nowrap">
                  {displayAuthor.createdAt}
                </span>
              </div>
              {displayAuthor.institution && (
                <p className="text-xs text-[#6B7280] truncate">{displayAuthor.institution}</p>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {!readOnly && !isMeDisplayed && onToggleFollow && (
                <button
                  type="button"
                  disabled={busyUserId === displayAuthor.id}
                  onClick={() => void onToggleFollow(displayAuthor.id)}
                  className={`inline-flex min-h-[32px] items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                    isFollowingAuthor
                      ? 'border border-[#E5E7EB] bg-white text-[#111214] hover:border-[#111214]'
                      : 'bg-[#111214] text-white hover:bg-[#26282E]'
                  }`}
                >
                  {isFollowingAuthor ? (
                    <>
                      <Check className="h-3 w-3" aria-hidden="true" />
                      <span>Siguiendo</span>
                    </>
                  ) : (
                    <>
                      <BellPlus className="h-3 w-3" aria-hidden="true" />
                      <span>Seguir</span>
                    </>
                  )}
                </button>
              )}

              {!readOnly && !isMeDisplayed && isFriendAuthor && canUseCollaborate && onStartCollabWithFriend && (
                <button
                  type="button"
                  onClick={() => onStartCollabWithFriend(displayAuthor.id)}
                  className="hidden sm:inline-flex min-h-[32px] items-center rounded-full border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-semibold text-[#111214] hover:border-[#111214] transition-colors whitespace-nowrap"
                >
                  Colaborar
                </button>
              )}

              {canDelete && !confirmDelete && (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  aria-label="Eliminar publicación"
                  title="Eliminar publicación"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#8E929B] hover:bg-[#FCEEEC] hover:text-[#B84A47] transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}

              {canDelete && confirmDelete && (
                <div className="inline-flex items-center gap-1 rounded-full border border-[#F5C2C0] bg-[#FCEEEC] px-2 py-1 text-[11px]">
                  <span className="font-semibold text-[#9E3C3A] pl-1">¿Borrar?</span>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => void handleConfirmDelete()}
                    className="rounded-full bg-[#B84A47] px-2 py-0.5 font-semibold text-white hover:bg-[#9E3C3A] disabled:opacity-50"
                  >
                    {deleting ? '...' : 'Sí'}
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-full bg-white px-2 py-0.5 font-semibold text-[#525866] hover:text-[#111214]"
                  >
                    No
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Commentary Text with clickable #topics and @mentions */}
          {displayCommentary && (
            <p className="text-[14px] sm:text-[15px] leading-[1.6] text-[#111214] whitespace-pre-line break-words">
              <RichPostText text={displayCommentary} onSelectTopic={onSelectTopic} />
            </p>
          )}

          {/* Extra attached topics (clean unboxed clickable text links, zero-pill) */}
          {displayTopics.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
              {displayTopics.map((topic) =>
                onSelectTopic ? (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => onSelectTopic(topic)}
                    className="font-medium text-[#1D4ED8] hover:underline"
                  >
                    #{topic}
                  </button>
                ) : (
                  <span key={topic} className="font-medium text-[#1D4ED8]">
                    #{topic}
                  </span>
                )
              )}
            </div>
          )}

          {/* Embedded Lesson Plan Card */}
          {displayPlan && (
            <EmbeddedPlanPreview
              plan={displayPlan}
              onClonePlan={onClonePlan}
              canClone={Boolean(onClonePlan)}
            />
          )}

          {/* Quoted Post Box (for quote reposts) */}
          {isQuoteRepost && post.repostedPost && (
            <QuotedPostBox
              origin={post.repostedPost}
              onClonePlan={onClonePlan}
              onSelectTopic={onSelectTopic}
            />
          )}

          {/* Inline Quote Composer */}
          {quoteOpen && (
            <form
              onSubmit={(e) => void handleQuoteSubmit(e)}
              className="rounded-2xl border border-[#D1D5DB] bg-[#F8F9FB] p-3 space-y-2.5"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#111214]">Citar esta publicación</span>
                <button
                  type="button"
                  onClick={() => setQuoteOpen(false)}
                  className="text-[#6B7280] hover:text-[#111214]"
                  aria-label="Cerrar cita"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <textarea
                rows={2}
                maxLength={600}
                value={quoteText}
                onChange={(e) => setQuoteText(e.target.value)}
                placeholder="Agrega tu comentario o adaptación en cancha... (puedes usar #temas)"
                className="w-full resize-none rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs sm:text-sm text-[#111214] focus:border-[#111214] focus:outline-none"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-[#6B7280] tabular-nums">
                  {quoteText.length}/600
                </span>
                <button
                  type="submit"
                  disabled={reposting || !quoteText.trim()}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#111214] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#26282E] disabled:opacity-40"
                >
                  {reposting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Publicar cita</span>
                </button>
              </div>
            </form>
          )}

          {/* Twitter-style Engagement Bar */}
          {!readOnly && (
            <div className="flex items-center gap-1 sm:gap-3 pt-1 -ml-2">
              {/* Reply / Comment */}
              <button
                type="button"
                onClick={() => setCommentsOpen((prev) => !prev)}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                  commentsOpen
                    ? 'bg-[#EEF2FF] text-[#1D4ED8]'
                    : 'text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111214]'
                }`}
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span className="tabular-nums">{post.comments.length}</span>
              </button>

              {/* Repost / Quote Popover */}
              {onRepost && (
                <div className="relative">
                  <button
                    type="button"
                    disabled={reposting}
                    onClick={() => setRepostMenuOpen((prev) => !prev)}
                    className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                      post.repostedByMe
                        ? 'bg-[#ECFDF5] text-[#15803D]'
                        : 'text-[#6B7280] hover:bg-[#ECFDF5] hover:text-[#15803D]'
                    }`}
                  >
                    {reposting ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Repeat2 className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span className="tabular-nums">{post.repostsCount ?? 0}</span>
                  </button>

                  {repostMenuOpen && (
                    <div className="absolute left-0 top-full z-20 mt-1 w-48 rounded-2xl border border-[#E5E7EB] bg-white p-1.5 shadow-lg">
                      <button
                        type="button"
                        onClick={() => void handleSimpleRepost()}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[#111214] hover:bg-[#F4F5F7]"
                      >
                        <Repeat2 className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
                        <span>{post.repostedByMe ? 'Quitar repost' : 'Repostear'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRepostMenuOpen(false);
                          setQuoteOpen((prev) => !prev);
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[#111214] hover:bg-[#F4F5F7]"
                      >
                        <Quote className="h-3.5 w-3.5 text-[#525866]" aria-hidden="true" />
                        <span>Citar publicación</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Like */}
              {onToggleLike && (
                <button
                  type="button"
                  onClick={() => onToggleLike(post.id)}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                    post.likedByMe
                      ? 'bg-[#FCEEEC] text-[#DC2626]'
                      : 'text-[#6B7280] hover:bg-[#FCEEEC] hover:text-[#DC2626]'
                  }`}
                >
                  <Heart
                    className={`h-4 w-4 ${post.likedByMe ? 'fill-current' : ''}`}
                    aria-hidden="true"
                  />
                  <span className="tabular-nums">{post.likes}</span>
                </button>
              )}
            </div>
          )}

          {/* Read-only stats line for anonymous public profile visitors */}
          {readOnly && (
            <div className="flex items-center gap-4 pt-1 text-xs text-[#6B7280] tabular-nums">
              <span className="inline-flex items-center gap-1">
                <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                {post.comments.length}
              </span>
              <span className="inline-flex items-center gap-1">
                <Repeat2 className="h-3.5 w-3.5" aria-hidden="true" />
                {post.repostsCount ?? 0}
              </span>
              <span className="inline-flex items-center gap-1">
                <Heart className="h-3.5 w-3.5" aria-hidden="true" />
                {post.likes}
              </span>
            </div>
          )}

          {/* Inline Comments Thread */}
          {!readOnly && commentsOpen && (
            <div className="space-y-3 border-t border-[#F1F2F5] pt-3">
              {post.comments.length === 0 ? (
                <p className="text-xs text-[#8E929B]">
                  Aún no hay respuestas. Inicia la conversación con tus colegas.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {post.comments.map((cmt) => (
                    <div key={cmt.id} className="flex items-start gap-2.5">
                      <UserAvatar
                        name={cmt.authorName}
                        initials={cmt.authorInitials}
                        color={cmt.authorColor}
                        avatarUrl={cmt.authorAvatarUrl}
                        size="xs"
                      />
                      <div className="flex-1 rounded-2xl bg-[#F6F7F9] px-3.5 py-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#111214]">{cmt.authorName}</span>
                          <span className="text-[11px] text-[#8E929B]">{cmt.createdAt}</span>
                        </div>
                        <p className="mt-0.5 text-[#374151] whitespace-pre-wrap leading-relaxed">
                          <RichPostText text={cmt.text} onSelectTopic={onSelectTopic} />
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {onAddComment && (
                <form
                  onSubmit={handleCommentSubmit}
                  className="relative flex items-center gap-2"
                >
                  {mentionSuggestions.length > 0 && (
                    <MentionSuggestionsPopover
                      candidates={mentionSuggestions}
                      activeIndex={mentionIdx}
                      onSelect={handleSelectMention}
                    />
                  )}
                  <input
                    type="text"
                    value={commentDraft}
                    onFocus={(e) => {
                      setMentionActive(true);
                      setCommentCursor(e.target.selectionStart ?? commentDraft.length);
                    }}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCommentDraft(val);
                      setMentionActive(true);
                      setCommentCursor(e.target.selectionStart ?? val.length);
                      setMentionIdx(0);
                    }}
                    onKeyUp={(e) => {
                      setCommentCursor(e.currentTarget.selectionStart ?? commentDraft.length);
                    }}
                    onKeyDown={(e) => {
                      if (mentionSuggestions.length > 0) {
                        if (e.key === 'ArrowDown') {
                          e.preventDefault();
                          setMentionIdx((i) => (i + 1) % mentionSuggestions.length);
                        } else if (e.key === 'ArrowUp') {
                          e.preventDefault();
                          setMentionIdx(
                            (i) => (i - 1 + mentionSuggestions.length) % mentionSuggestions.length
                          );
                        } else if (e.key === 'Enter' || e.key === 'Tab') {
                          e.preventDefault();
                          handleSelectMention(mentionSuggestions[mentionIdx] || mentionSuggestions[0]);
                        } else if (e.key === 'Escape') {
                          setMentionActive(false);
                        }
                      }
                    }}
                    placeholder="Responde... usa @usuario o #tema"
                    className="flex-1 rounded-full border border-[#E5E7EB] bg-[#F6F7F9] px-4 py-2 text-xs text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!commentDraft.trim()}
                    className="rounded-full bg-[#111214] px-4 py-2 text-xs font-semibold text-white hover:bg-[#26282E] disabled:opacity-40 whitespace-nowrap"
                  >
                    Responder
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
};
