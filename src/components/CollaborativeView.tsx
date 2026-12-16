import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Download,
  FolderPlus,
  History,
  MessageSquare,
  MessageSquareText,
  Pin,
  Plus,
  RefreshCw,
  Reply,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  Trash2,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import { CURRICULUM_OAS } from '../data/curriculum';
import {
  CollabChatMessage,
  CollabInvitation,
  CollabPlanVersion,
  CollabPresenceMember,
  CollabReactionEmoji,
  CollabRoom,
  CollabSectionComment,
  CollabSectionKey,
  FriendConnection,
  InstitutionalBranding,
  LessonPlan,
  RealtimeConnectionState,
  SubscriptionTier,
  TeacherProfile,
  UserRoleMode,
} from '../types';
import { exportPlanToPDF } from '../utils/exporters';
import {
  analyzePlanLocally,
  generateLocalAutocomplete,
  getIdealMinuteSplits,
  resolveEffectiveBlockMinutes,
} from '../utils/localPedagogicalEngine';
import {
  countOpenCommentsBySection,
} from '../utils/collabEnhancementsLogic';
import {
  MentionCandidate,
  filterMentionCandidates,
  findActiveMentionQuery,
  insertMentionAtCursor,
} from '../utils/mentionsLogic';
import {
  formatTypingUsersLabel,
  getRemotePresencePeers,
} from '../utils/realtimeCollabLogic';
import {
  ALLOWED_COLLAB_REACTIONS,
  filterCollabMessages,
  getDisplayFirstName,
} from '../utils/socialLogic';
import { CollabSectionCommentsDrawer } from './CollabSectionCommentsDrawer';
import { CollabVersionHistoryPanel } from './CollabVersionHistoryPanel';
import { MentionSuggestionsPopover, MentionText } from './MentionHelpers';
import { PlanAiAssistantPanel } from './PlanAiAssistantPanel';
import { SmartAutocompleteTextarea } from './SmartAutocompleteTextarea';
import { UserAvatar } from './UserAvatar';

interface CollaborativeViewProps {
  profile: TeacherProfile;
  friends: FriendConnection[];
  rooms: CollabRoom[];
  activeRoomId: string;
  roleMode?: UserRoleMode;
  subscriptionTier?: SubscriptionTier;
  institutionalBranding?: InstitutionalBranding;
  pendingCollabInvites?: CollabInvitation[];
  outgoingCollabInvites?: CollabInvitation[];
  roomPresence?: CollabPresenceMember[];
  realtimeStatus?: RealtimeConnectionState;
  roomVersions?: CollabPlanVersion[];
  roomVersionsLoading?: boolean;
  roomSectionComments?: CollabSectionComment[];
  focusSectionSignal?: string | null;
  onClearFocusSectionSignal?: () => void;
  onSelectRoom: (roomId: string) => void;
  onCreateRoom: (title: string, collaboratorIds: string[]) => void;
  onUpdateRoomPlan: (
    roomId: string,
    updatedPlan: LessonPlan,
    sectionChanged: string,
    changedFields?: Partial<LessonPlan>,
    options?: { createSnapshot?: boolean; snapshotLabel?: string }
  ) => void;
  onSaveVersionCheckpoint?: (roomId: string, label: string) => Promise<void>;
  onRestoreVersion?: (roomId: string, versionId: string) => Promise<void>;
  onAddSectionComment?: (roomId: string, sectionKey: CollabSectionKey, text: string) => Promise<void>;
  onToggleResolveSectionComment?: (
    roomId: string,
    commentId: string,
    nextResolved: boolean
  ) => Promise<void>;
  onDeleteSectionComment?: (roomId: string, commentId: string) => Promise<void>;
  onToggleRoomMember: (roomId: string, friendId: string) => void;
  onInviteToRoom?: (roomId: string, friendId: string) => Promise<void>;
  onRespondCollabInvite?: (
    invitationId: string,
    action: 'accept' | 'decline',
    options?: { openRoom?: boolean }
  ) => Promise<void>;
  onSendMessage: (
    roomId: string,
    text: string,
    sectionTag?: string,
    replyTo?: { id: string; author: string; snippet: string } | null
  ) => void;
  onTogglePinMessage?: (roomId: string, messageId: string) => void;
  onToggleReactMessage?: (
    roomId: string,
    messageId: string,
    emoji: CollabReactionEmoji
  ) => void;
  onDeleteMessage?: (roomId: string, messageId: string) => void;
  onSyncRoom?: (roomId: string, options?: { skipPlanOverwrite?: boolean }) => Promise<void>;
  onJoinPresenceRoom?: (roomId: string | null) => void;
  onFocusField?: (roomId: string, field: string | null) => void;
  onTypingChange?: (roomId: string, isTyping: boolean) => void;
  onSaveCopyToLibrary: (plan: LessonPlan) => void;
  onOpenPricing?: () => void;
}

const CHAT_SECTIONS = ['General', 'Inicio', 'Desarrollo', 'Cierre', 'Evaluación'] as const;

const CHAT_FILTER_OPTIONS = [
  { id: 'all', label: 'Todos' },
  { id: 'pinned', label: 'Fijados' },
  { id: 'Inicio', label: 'Inicio' },
  { id: 'Desarrollo', label: 'Desarrollo' },
  { id: 'Cierre', label: 'Cierre' },
  { id: 'Evaluación', label: 'Evaluación' },
] as const;

const QUICK_PROMPTS = [
  '¿Ajustamos el tiempo de este bloque?',
  'Sumemos una variante DUA aquí',
  'Acuerdo confirmado ✅',
];

const SECTION_TO_FIELD_ID: Record<string, string> = {
  objetivoclase: 'collab-obj',
  objetivo: 'collab-obj',
  inicio: 'collab-inicio',
  desarrollo: 'collab-desarrollo',
  cierre: 'collab-cierre',
  evaluacion: 'collab-eval',
  evaluación: 'collab-eval',
  adaptacionesdua: 'collab-dua',
  dua: 'collab-dua',
};

export const CollaborativeView: React.FC<CollaborativeViewProps> = ({
  profile,
  friends,
  rooms,
  activeRoomId,
  roleMode = 'docente',
  subscriptionTier = 'plus',
  institutionalBranding,
  pendingCollabInvites = [],
  outgoingCollabInvites = [],
  roomPresence = [],
  realtimeStatus = 'connected',
  roomVersions = [],
  roomVersionsLoading = false,
  roomSectionComments = [],
  focusSectionSignal = null,
  onClearFocusSectionSignal,
  onSelectRoom,
  onCreateRoom,
  onUpdateRoomPlan,
  onSaveVersionCheckpoint,
  onRestoreVersion,
  onAddSectionComment,
  onToggleResolveSectionComment,
  onDeleteSectionComment,
  onToggleRoomMember,
  onInviteToRoom,
  onRespondCollabInvite,
  onSendMessage,
  onTogglePinMessage,
  onToggleReactMessage,
  onDeleteMessage,
  onSyncRoom,
  onJoinPresenceRoom,
  onFocusField,
  onTypingChange,
  onSaveCopyToLibrary,
  onOpenPricing,
}) => {
  const [showNewRoom, setShowNewRoom] = useState(false);
  const [newRoomTitle, setNewRoomTitle] = useState('');
  const [selectedFriends, setSelectedFriends] = useState<string[]>([]);
  const [newRoomError, setNewRoomError] = useState('');

  const [rightPaneTab, setRightPaneTab] = useState<'chat' | 'ai' | 'history'>('chat');
  const [mobileCollabPane, setMobileCollabPane] = useState<'plan' | 'panel'>('plan');
  const [openCommentSection, setOpenCommentSection] = useState<CollabSectionKey | null>(null);
  const [autocompleteEnabled, setAutocompleteEnabled] = useState(true);
  const [chatText, setChatText] = useState('');
  const [chatCursorPos, setChatCursorPos] = useState(0);
  const [chatMentionIdx, setChatMentionIdx] = useState(0);
  const [chatTag, setChatTag] = useState<string>('General');
  const [chatFilter, setChatFilter] = useState<string>('all');
  const [chatSearchOpen, setChatSearchOpen] = useState(false);
  const [chatSearchQuery, setChatSearchQuery] = useState('');
  const [replyingTo, setReplyingTo] = useState<CollabChatMessage | null>(null);
  const [syncingChat, setSyncingChat] = useState(false);
  const [undoingVersion, setUndoingVersion] = useState(false);
  const [highlightedField, setHighlightedField] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState(false);
  const [showMembersPicker, setShowMembersPicker] = useState(false);

  const chatStreamRef = useRef<HTMLDivElement | null>(null);
  const chatInputRef = useRef<HTMLTextAreaElement | null>(null);
  const isEditingPlanRef = useRef(false);
  const prevMsgCountRef = useRef(0);
  const typingActiveRef = useRef(false);
  const typingTimeoutRef = useRef<number | null>(null);

  const connectedFriends = useMemo(
    () => friends.filter((f) => f.status === 'connected'),
    [friends]
  );

  const remotePeers = useMemo(
    () => getRemotePresencePeers(roomPresence, profile.id),
    [roomPresence, profile.id]
  );

  const peersByField = useMemo(() => {
    const map = new Map<string, CollabPresenceMember[]>();
    for (const peer of remotePeers) {
      if (!peer.activeField) continue;
      const list = map.get(peer.activeField) ?? [];
      list.push(peer);
      map.set(peer.activeField, list);
    }
    return map;
  }, [remotePeers]);

  const typingLabel = useMemo(
    () => formatTypingUsersLabel(remotePeers.filter((p) => p.isTyping)),
    [remotePeers]
  );

  const activeRoom = useMemo(
    () => rooms.find((r) => r.id === activeRoomId) ?? rooms[0] ?? null,
    [rooms, activeRoomId]
  );

  const activeRoomMatchingOAs = useMemo(() => {
    if (!activeRoom) return [];
    const byLevel = CURRICULUM_OAS.filter((oa) => oa.level === activeRoom.plan.level);
    return byLevel.length > 0 ? byLevel : CURRICULUM_OAS.slice(0, 6);
  }, [activeRoom?.plan.level]);

  const activeRoomAnalysis = useMemo(() => {
    if (!activeRoom) return null;
    return analyzePlanLocally(activeRoom.plan, activeRoomMatchingOAs, roleMode, {
      studentCount: activeRoom.plan.studentCount ?? null,
    });
  }, [activeRoom, activeRoomMatchingOAs, roleMode]);

  const activeRoomLocalScore = activeRoomAnalysis?.overallScore ?? null;

  const activeRoomBlocks = useMemo(() => {
    if (!activeRoom) return null;
    return resolveEffectiveBlockMinutes(
      activeRoom.plan,
      roleMode === 'entrenador' || activeRoom.plan.context === 'academia'
    );
  }, [activeRoom, roleMode]);

  const requestLocalAutocomplete = async (params: {
    fieldName: string;
    fieldLabel: string;
    currentText: string;
    signal: AbortSignal;
  }): Promise<string> => {
    if (!activeRoom || params.signal.aborted) return '';
    return generateLocalAutocomplete({
      fieldName: params.fieldName,
      currentText: params.currentText,
      plan: activeRoom.plan,
      levelOAs: activeRoomMatchingOAs,
      roleMode,
      studentCount: activeRoom.plan.studentCount ?? null,
    });
  };

  const pinnedMessages = useMemo(
    () => (activeRoom ? activeRoom.messages.filter((m) => m.isPinned) : []),
    [activeRoom]
  );

  const filteredMessages = useMemo(
    () =>
      activeRoom
        ? filterCollabMessages(activeRoom.messages, chatFilter, chatSearchQuery)
        : [],
    [activeRoom, chatFilter, chatSearchQuery]
  );

  const openCommentsCounts = useMemo(
    () => countOpenCommentsBySection(roomSectionComments),
    [roomSectionComments]
  );

  const mentionCandidates = useMemo<MentionCandidate[]>(() => {
    const list: MentionCandidate[] = [];
    for (const f of friends) {
      if (f.id === profile.id) continue;
      if (
        !activeRoom ||
        activeRoom.collaboratorIds.includes(f.id) ||
        activeRoom.ownerId === f.id ||
        f.status === 'connected'
      ) {
        list.push({
          id: f.id,
          name: f.name,
          handle: f.handle,
          avatarInitials: f.avatarInitials,
          avatarColor: f.avatarColor,
          avatarUrl: f.avatarUrl,
        });
      }
    }
    return list;
  }, [friends, profile.id, activeRoom]);

  const activeChatMention = useMemo(
    () => findActiveMentionQuery(chatText, chatCursorPos),
    [chatText, chatCursorPos]
  );

  const filteredChatMentions = useMemo(
    () => (activeChatMention ? filterMentionCandidates(mentionCandidates, activeChatMention.query, 5) : []),
    [activeChatMention, mentionCandidates]
  );

  // Jump to referenced section when arriving from a notification (@mention or inline review note)
  useEffect(() => {
    if (!focusSectionSignal) return;
    const normalized = focusSectionSignal.trim();
    if (
      normalized === 'objetivoClase' ||
      normalized === 'inicio' ||
      normalized === 'desarrollo' ||
      normalized === 'cierre' ||
      normalized === 'evaluacion' ||
      normalized === 'adaptacionesDUA'
    ) {
      setOpenCommentSection(normalized);
    }
    const timer = window.setTimeout(() => {
      handleJumpToSection(normalized);
      onClearFocusSectionSignal?.();
    }, 120);
    return () => window.clearTimeout(timer);
  }, [focusSectionSignal]);

  // Reset reply & filter when switching rooms
  useEffect(() => {
    setReplyingTo(null);
    setChatFilter('all');
    setChatSearchQuery('');
    setOpenCommentSection(null);
    prevMsgCountRef.current = activeRoom?.messages.length ?? 0;
  }, [activeRoom?.id]);

  // Auto-scroll to newest message when messages grow
  useEffect(() => {
    const count = activeRoom?.messages.length ?? 0;
    if (count > prevMsgCountRef.current && chatStreamRef.current) {
      chatStreamRef.current.scrollTop = chatStreamRef.current.scrollHeight;
    }
    prevMsgCountRef.current = count;
  }, [activeRoom?.messages.length]);

  // Join WebSocket room channel for real-time presence, field focus & typing indicators
  useEffect(() => {
    const roomId = activeRoom?.id ?? null;
    if (onJoinPresenceRoom) {
      onJoinPresenceRoom(roomId && !roomId.startsWith('room-') ? roomId : null);
    }
    return () => {
      if (typingTimeoutRef.current !== null) {
        window.clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = null;
      }
      if (typingActiveRef.current && roomId && !roomId.startsWith('room-')) {
        onTypingChange?.(roomId, false);
        typingActiveRef.current = false;
      }
      onJoinPresenceRoom?.(null);
    };
  }, [activeRoom?.id, onJoinPresenceRoom, onTypingChange]);

  // Event-driven resync ONLY when user returns to the browser tab (replaces wasteful 4.5s polling)
  useEffect(() => {
    if (!activeRoom || !onSyncRoom || activeRoom.id.startsWith('room-')) return;
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void onSyncRoom(activeRoom.id, { skipPlanOverwrite: isEditingPlanRef.current });
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [activeRoom?.id, onSyncRoom]);

  const handleManualSync = async () => {
    if (!activeRoom || !onSyncRoom || syncingChat) return;
    setSyncingChat(true);
    try {
      await onSyncRoom(activeRoom.id, { skipPlanOverwrite: isEditingPlanRef.current });
    } finally {
      setSyncingChat(false);
    }
  };

  const handleJumpToSection = (sectionTag: string) => {
    const fieldId = SECTION_TO_FIELD_ID[sectionTag.toLowerCase()];
    if (!fieldId) return;
    setMobileCollabPane('plan');
    window.setTimeout(() => {
      const el = document.getElementById(fieldId);
      if (!el) return;
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.focus();
      setHighlightedField(fieldId);
      window.setTimeout(() => {
        setHighlightedField((curr) => (curr === fieldId ? null : curr));
      }, 1800);
    }, 60);
  };

  const handleCreateRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoomTitle.trim()) {
      setNewRoomError('Escribe un nombre para la sala.');
      return;
    }
    onCreateRoom(newRoomTitle.trim(), selectedFriends);
    setNewRoomTitle('');
    setSelectedFriends([]);
    setNewRoomError('');
    setShowNewRoom(false);
  };

  const emitTypingStop = () => {
    if (typingTimeoutRef.current !== null) {
      window.clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
    if (typingActiveRef.current && activeRoom && !activeRoom.id.startsWith('room-')) {
      typingActiveRef.current = false;
      onTypingChange?.(activeRoom.id, false);
    }
  };

  const handleChatTextChange = (nextVal: string) => {
    setChatText(nextVal);
    if (!activeRoom || activeRoom.id.startsWith('room-') || !onTypingChange) return;
    if (!nextVal.trim()) {
      emitTypingStop();
      return;
    }
    if (!typingActiveRef.current) {
      typingActiveRef.current = true;
      onTypingChange(activeRoom.id, true);
    }
    if (typingTimeoutRef.current !== null) {
      window.clearTimeout(typingTimeoutRef.current);
    }
    typingTimeoutRef.current = window.setTimeout(() => {
      emitTypingStop();
    }, 2200);
  };

  const submitChatMessage = () => {
    if (!activeRoom || !chatText.trim()) return;
    emitTypingStop();
    onSendMessage(
      activeRoom.id,
      chatText.trim(),
      chatTag === 'General' ? undefined : chatTag,
      replyingTo
        ? {
            id: replyingTo.id,
            author: replyingTo.senderName,
            snippet: replyingTo.text.slice(0, 120),
          }
        : null
    );
    setChatText('');
    setReplyingTo(null);
    if (chatFilter === 'pinned') setChatFilter('all');
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    submitChatMessage();
  };

  const handleSelectChatMention = (candidate: MentionCandidate) => {
    if (!activeChatMention) return;
    const { nextText, nextCursor } = insertMentionAtCursor(
      chatText,
      activeChatMention.startIndex,
      activeChatMention.endIndex,
      candidate.handle
    );
    setChatText(nextText);
    setChatCursorPos(nextCursor);
    setChatMentionIdx(0);
    requestAnimationFrame(() => {
      if (chatInputRef.current) {
        chatInputRef.current.focus();
        chatInputRef.current.setSelectionRange(nextCursor, nextCursor);
      }
    });
  };

  const handleComposerKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (filteredChatMentions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setChatMentionIdx((i) => (i + 1) % filteredChatMentions.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setChatMentionIdx((i) => (i - 1 + filteredChatMentions.length) % filteredChatMentions.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        handleSelectChatMention(filteredChatMentions[chatMentionIdx] || filteredChatMentions[0]);
        return;
      }
      if (e.key === 'Escape') {
        setChatMentionIdx(0);
        return;
      }
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submitChatMessage();
    }
  };

  const handleQuickUndo = async () => {
    if (!activeRoom || !onRestoreVersion || roomVersions.length === 0 || undoingVersion) return;
    setUndoingVersion(true);
    try {
      await onRestoreVersion(activeRoom.id, roomVersions[0].id);
    } finally {
      setUndoingVersion(false);
    }
  };

  const renderSectionCommentButton = (sectionKey: CollabSectionKey) => {
    if (!onAddSectionComment) return null;
    const openCount = openCommentsCounts[sectionKey] || 0;
    const isOpen = openCommentSection === sectionKey;
    return (
      <button
        type="button"
        data-testid={`section-comment-toggle-${sectionKey}`}
        onClick={() => setOpenCommentSection(isOpen ? null : sectionKey)}
        className={`ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-semibold transition-colors whitespace-nowrap ${
          isOpen
            ? 'bg-[#111214] text-[#E8EE63]'
            : openCount > 0
            ? 'bg-[#F3F0FF] text-[#503BB0] hover:bg-[#E7E0FE]'
            : 'text-[#6B7280] hover:bg-[#F4F5F7] hover:text-[#111214]'
        }`}
      >
        <MessageSquareText className="h-3 w-3" aria-hidden="true" />
        <span>Notas{openCount > 0 ? ` (${openCount})` : ''}</span>
      </button>
    );
  };

  const handlePlanChange = <K extends keyof LessonPlan>(
    field: K,
    value: LessonPlan[K],
    label: string
  ) => {
    if (!activeRoom) return;
    onUpdateRoomPlan(
      activeRoom.id,
      { ...activeRoom.plan, [field]: value },
      label,
      { [field]: value } as Partial<LessonPlan>
    );
  };

  const handleCollabBlockMinuteChange = (
    block: 'inicioMinutes' | 'desarrolloMinutes' | 'cierreMinutes',
    rawVal: string,
    label: string
  ) => {
    const trimmed = rawVal.trim();
    if (!trimmed) {
      handlePlanChange(block, null, label);
      return;
    }
    const parsed = Math.round(Number(trimmed));
    if (!Number.isFinite(parsed)) return;
    handlePlanChange(block, Math.max(1, Math.min(180, parsed)), label);
  };

  const handleCollabAutoDistribute = () => {
    if (!activeRoom) return;
    const ideal = getIdealMinuteSplits(
      activeRoom.plan.durationMinutes,
      roleMode === 'entrenador' || activeRoom.plan.context === 'academia'
    );
    const patch: Partial<LessonPlan> = {
      inicioMinutes: ideal.inicio,
      desarrolloMinutes: ideal.desarrollo,
      cierreMinutes: ideal.cierre,
    };
    onUpdateRoomPlan(
      activeRoom.id,
      { ...activeRoom.plan, ...patch },
      'Tiempos por bloque',
      patch
    );
  };

  const handleFieldFocus = (field: keyof LessonPlan) => {
    if (!activeRoom || activeRoom.id.startsWith('room-')) return;
    onFocusField?.(activeRoom.id, String(field));
  };

  const handleFieldBlur = () => {
    if (!activeRoom || activeRoom.id.startsWith('room-')) return;
    onFocusField?.(activeRoom.id, null);
  };

  const renderFieldPeerHint = (field: keyof LessonPlan) => {
    const editors = peersByField.get(String(field));
    if (!editors || editors.length === 0) return null;
    const names = editors.map((e) => getDisplayFirstName(e.name)).join(', ');
    return (
      <span
        data-testid={`collab-peer-editing-${String(field)}`}
        className="text-[11px] font-semibold text-[#503BB0]"
      >
        · {names} {editors.length === 1 ? 'está editando' : 'están editando'}
      </span>
    );
  };

  const handleSaveCopy = () => {
    if (!activeRoom) return;
    onSaveCopyToLibrary(activeRoom.plan);
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 2000);
  };

  return (
    <div className="space-y-5">
      {/* Incoming Real-Time Collaboration Invitations */}
      {pendingCollabInvites.length > 0 && onRespondCollabInvite && (
        <section
          aria-label="Solicitudes para colaborar pendientes"
          className="rounded-[26px] border border-[#DDD5FE] bg-[#F7F5FF] p-4 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-[#111214]">
              Invitaciones recibidas para colaborar ({pendingCollabInvites.length})
            </h2>
            <span className="font-mono text-[10px] font-semibold text-[#503BB0]">
              En tiempo real
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {pendingCollabInvites.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#ECE8FE] bg-white px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <UserAvatar
                    name={inv.inviterName}
                    initials={inv.inviterInitials}
                    color={inv.inviterColor}
                    avatarUrl={inv.inviterAvatarUrl}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#111214] truncate">{inv.roomTitle}</p>
                    <p className="text-[11px] text-[#525866] truncate">
                      Invitación de {inv.inviterName} · {inv.createdAt}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void onRespondCollabInvite(inv.id, 'accept', { openRoom: true })}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-[#111214] px-3.5 py-1.5 text-xs font-bold text-[#E8EE63] hover:bg-[#24262C]"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Aceptar
                  </button>
                  <button
                    type="button"
                    onClick={() => void onRespondCollabInvite(inv.id, 'decline')}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-semibold text-[#525866] hover:bg-[#F4F5F7]"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    Rechazar
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Top Room Selector Strip (Horizontally scrollable on mobile) */}
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex flex-nowrap sm:flex-wrap items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0 min-w-0 flex-1">
          {rooms.map((room) => {
            const active = activeRoom?.id === room.id;
            return (
              <button
                key={room.id}
                type="button"
                onClick={() => onSelectRoom(room.id)}
                className={`inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#111214] text-white'
                    : 'bg-[#F4F5F7] text-[#374151] hover:bg-[#E8EAEE]'
                }`}
              >
                <span className="truncate max-w-[160px] sm:max-w-[200px]">{room.title}</span>
                <span
                  className={`font-mono text-[10px] tabular-nums ${
                    active ? 'text-[#E8EE63]' : 'text-[#8E929B]'
                  }`}
                >
                  {room.collaboratorIds.length + 1}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setShowNewRoom((prev) => !prev)}
          className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-full bg-[#E8EE63] px-3.5 sm:px-4 py-2 text-xs font-bold text-[#111214] hover:bg-[#dfe651] transition-colors whitespace-nowrap"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Nueva sala</span>
        </button>
      </div>

      {/* Inline New Room Form */}
      {showNewRoom && (
        <form
          onSubmit={handleCreateRoom}
          className="rounded-[28px] bg-[#F6F7F9] p-5 space-y-4 border border-[#E5E7EB]"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="collab-room-title" className="block text-xs font-semibold text-[#4B5563]">
                Nombre de la sala colaborativa
              </label>
              <input
                id="collab-room-title"
                type="text"
                value={newRoomTitle}
                onChange={(e) => setNewRoomTitle(e.target.value)}
                placeholder="Ej. Unidad Básquetbol 6° Básico"
                className="mt-1 w-full rounded-2xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-sm text-[#111214]"
              />
            </div>
            <div>
              <span className="block text-xs font-semibold text-[#4B5563]">Invitar amigos</span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {connectedFriends.length === 0 ? (
                  <p className="text-xs text-[#6B7280] py-1">
                    Conecta con colegas en tu perfil para invitarlos aquí.
                  </p>
                ) : (
                  connectedFriends.map((f) => {
                    const picked = selectedFriends.includes(f.id);
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() =>
                          setSelectedFriends((prev) =>
                            picked ? prev.filter((id) => id !== f.id) : [...prev, f.id]
                          )
                        }
                        className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                          picked
                            ? 'bg-[#111214] text-white'
                            : 'bg-white text-[#374151] border border-[#E5E7EB]'
                        }`}
                      >
                        {getDisplayFirstName(f.name)}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>
          {newRoomError && <p className="text-xs text-[#B84A47]">{newRoomError}</p>}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewRoom(false)}
              className="rounded-full px-4 py-2 text-xs font-medium text-[#6B7280] hover:bg-black/5"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-full bg-[#111214] px-5 py-2 text-xs font-semibold text-white"
            >
              Crear sala
            </button>
          </div>
        </form>
      )}

      {/* Empty state when user has no collaborative rooms yet */}
      {!activeRoom && !showNewRoom && (
        <section className="rounded-[30px] bg-[#F6F7F9] p-10 text-center space-y-3">
          <h2 className="font-display text-lg font-bold text-[#111214]">
            Aún no tienes salas colaborativas
          </h2>
          <p className="mx-auto max-w-md text-xs text-[#6B7280]">
            Crea una sala para redactar una planificación en conjunto con colegas de tu red, fijar acuerdos y coordinar ajustes bloque por bloque.
          </p>
          <button
            type="button"
            onClick={() => setShowNewRoom(true)}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#111214] px-5 py-2 text-xs font-bold text-white hover:bg-[#26282E]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Crear mi primera sala</span>
          </button>
        </section>
      )}

      {/* Main Split Workspace: Collaborative Plan Editor (7 cols) + Upgraded Team Chat (5 cols) */}
      {activeRoom && (
        <div className="space-y-4">
          {/* Mobile Segmented Switcher (Planificación vs Chat e IA) */}
          <div
            role="tablist"
            aria-label="Cambiar entre planificación compartida y chat"
            className="lg:hidden grid grid-cols-2 gap-1 rounded-full bg-[#F1F2F6] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mobileCollabPane === 'plan'}
              onClick={() => setMobileCollabPane('plan')}
              className={`min-h-[42px] rounded-full px-3 text-xs font-semibold transition-colors ${
                mobileCollabPane === 'plan'
                  ? 'bg-[#111214] text-white shadow-sm'
                  : 'text-[#6B7280] hover:text-[#111214]'
              }`}
            >
              Planificación
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mobileCollabPane === 'panel'}
              onClick={() => setMobileCollabPane('panel')}
              className={`min-h-[42px] rounded-full px-3 text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 ${
                mobileCollabPane === 'panel'
                  ? 'bg-[#111214] text-white shadow-sm'
                  : 'text-[#6B7280] hover:text-[#111214]'
              }`}
            >
              <span>Chat e IA</span>
              <span
                className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                  mobileCollabPane === 'panel'
                    ? 'bg-[#E8EE63] text-[#111214]'
                    : 'bg-white text-[#111214]'
                }`}
              >
                {activeRoom.messages.length}
              </span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
            {/* LEFT: Collaborative Plan Editor */}
            <section
              className={`lg:col-span-7 rounded-[24px] sm:rounded-[30px] border border-[#ECEEF2] bg-white p-4 sm:p-6 space-y-5 ${
                mobileCollabPane === 'plan' ? 'block' : 'hidden lg:block'
              }`}
            >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F2F5] pb-4">
              <div className="space-y-1 min-w-0">
                <h2 className="font-display text-lg font-bold text-[#111214] truncate">
                  {activeRoom.title}
                </h2>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#6B7280]">
                  <span>
                    {activeRoom.lastActivity} · {activeRoom.updatedAt}
                  </span>
                  {remotePeers.length > 0 && (
                    <span
                      data-testid="collab-live-presence"
                      className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#111214]"
                    >
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex -space-x-1.5">
                        {remotePeers.slice(0, 3).map((peer) => (
                          <span
                            key={peer.userId}
                            title={`${peer.name} conectado en esta sala`}
                            className="inline-flex rounded-full ring-2 ring-white"
                          >
                            <UserAvatar
                              name={peer.name}
                              initials={peer.initials}
                              color={peer.color}
                              avatarUrl={peer.avatarUrl}
                              size="xs"
                            />
                          </span>
                        ))}
                      </span>
                      <span>
                        {remotePeers.length === 1
                          ? `${getDisplayFirstName(remotePeers[0].name)} en línea`
                          : `${remotePeers.length} colegas en línea`}
                      </span>
                    </span>
                  )}
                  {realtimeStatus === 'reconnecting' && (
                    <span className="text-[11px] font-semibold text-[#92400E]">
                      · Reconectando...
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="collab-autocomplete-toggle"
                  onClick={() => setAutocompleteEnabled((prev) => !prev)}
                  title="Asistente de escritura pedagógico"
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                    autocompleteEnabled
                      ? 'bg-[#F3F0FF] text-[#503BB0] border border-[#DDD5FE]'
                      : 'bg-[#F4F5F7] text-[#6B7280] hover:bg-[#E8EAEE]'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>IA {autocompleteEnabled ? 'ON' : 'OFF'}</span>
                </button>
                {onRestoreVersion && roomVersions.length > 0 && (
                  <button
                    type="button"
                    data-testid="collab-quick-undo-btn"
                    disabled={undoingVersion}
                    onClick={() => void handleQuickUndo()}
                    title={`Deshacer y volver a "${roomVersions[0].label}"`}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#F4F5F7] px-3 py-1.5 text-xs font-semibold text-[#111214] hover:bg-[#E8EAEE] disabled:opacity-50 whitespace-nowrap"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{undoingVersion ? 'Deshaciendo...' : 'Deshacer'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowMembersPicker((prev) => !prev)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#F4F5F7] px-3.5 py-1.5 text-xs font-semibold text-[#111214] hover:bg-[#E8EAEE]"
                >
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Equipo ({activeRoom.collaboratorIds.length + 1})</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportPlanToPDF(activeRoom.plan, undefined, institutionalBranding)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#F4F5F7] px-3.5 py-1.5 text-xs font-semibold text-[#111214] hover:bg-[#E8EAEE]"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>PDF</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveCopy}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                    savedToast
                      ? 'bg-[#85E8A8] text-[#111214]'
                      : 'bg-[#111214] text-white hover:bg-[#26282E]'
                  }`}
                >
                  {savedToast ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copiada</span>
                    </>
                  ) : (
                    <>
                      <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Guardar copia</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {showMembersPicker && (
              <div className="rounded-2xl bg-[#F6F7F9] p-3.5 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-[#525866]">Integrantes:</span>
                  <span className="rounded-full bg-[#111214] px-3 py-1 text-[11px] font-semibold text-white">
                    Tú ({profile.avatarInitials})
                  </span>
                  {connectedFriends.map((f) => {
                    const inRoom = activeRoom.collaboratorIds.includes(f.id);
                    const isPending = outgoingCollabInvites.some(
                      (inv) =>
                        inv.roomId === activeRoom.id &&
                        inv.inviteeId === f.id &&
                        inv.status === 'pending'
                    );
                    return (
                      <button
                        key={f.id}
                        type="button"
                        disabled={isPending}
                        onClick={() => {
                          if (inRoom) {
                            onToggleRoomMember(activeRoom.id, f.id);
                          } else if (onInviteToRoom) {
                            void onInviteToRoom(activeRoom.id, f.id);
                          } else {
                            onToggleRoomMember(activeRoom.id, f.id);
                          }
                        }}
                        className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                          inRoom
                            ? 'bg-[#E8EE63] text-[#111214]'
                            : isPending
                            ? 'bg-[#FEF3C7] text-[#92400E] cursor-default'
                            : 'bg-white text-[#374151] border border-[#E5E7EB] hover:bg-[#111214] hover:text-white'
                        }`}
                      >
                        {inRoom
                          ? `✓ ${getDisplayFirstName(f.name)}`
                          : isPending
                          ? `Pendiente · ${getDisplayFirstName(f.name)}`
                          : `+ Invitar a ${getDisplayFirstName(f.name)}`}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-[#6B7280]">
                  Al invitar a un colega, le llegará una notificación en tiempo real para aceptar o rechazar la colaboración.
                </p>
              </div>
            )}

            {/* Shared Notepad Fields */}
            <div
              className="space-y-4"
              onFocusCapture={() => {
                isEditingPlanRef.current = true;
              }}
              onBlurCapture={() => {
                isEditingPlanRef.current = false;
              }}
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div
                  className={
                    peersByField.has('title') ? 'rounded-2xl ring-2 ring-[#DDD5FE] p-1 -m-1' : ''
                  }
                >
                  <label htmlFor="collab-title" className="flex items-center gap-1 text-xs font-semibold text-[#4B5563]">
                    <span>Título de la planificación</span>
                    {renderFieldPeerHint('title')}
                  </label>
                  <input
                    id="collab-title"
                    type="text"
                    value={activeRoom.plan.title}
                    onFocus={() => handleFieldFocus('title')}
                    onBlur={handleFieldBlur}
                    onChange={(e) => handlePlanChange('title', e.target.value, 'Título')}
                    className="mt-1 w-full rounded-2xl border border-[#E5E7EB] bg-[#F6F7F9] px-3.5 py-2.5 text-sm font-medium text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
                  />
                </div>
                <div
                  className={
                    peersByField.has('unidad') ? 'rounded-2xl ring-2 ring-[#DDD5FE] p-1 -m-1' : ''
                  }
                >
                  <label htmlFor="collab-unidad" className="flex items-center gap-1 text-xs font-semibold text-[#4B5563]">
                    <span>Nivel y Unidad</span>
                    {renderFieldPeerHint('unidad')}
                  </label>
                  <input
                    id="collab-unidad"
                    type="text"
                    value={activeRoom.plan.unidad}
                    onFocus={() => handleFieldFocus('unidad')}
                    onBlur={handleFieldBlur}
                    onChange={(e) => handlePlanChange('unidad', e.target.value, 'Unidad')}
                    className="mt-1 w-full rounded-2xl border border-[#E5E7EB] bg-[#F6F7F9] px-3.5 py-2.5 text-sm text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {/* Educational Context & Editable Block Timing Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#F6F7F9] px-3.5 py-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#4B5563]">
                    <Users className="h-3.5 w-3.5 text-[#503BB0]" aria-hidden="true" />
                    <span>Estudiantes:</span>
                    <input
                      type="number"
                      aria-label="Cantidad de estudiantes en sala colaborativa"
                      data-testid="collab-student-count"
                      min={1}
                      max={100}
                      value={activeRoom.plan.studentCount ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value.trim();
                        if (!raw) {
                          handlePlanChange('studentCount', null, 'Estudiantes');
                          return;
                        }
                        const parsed = Math.round(Number(raw));
                        if (!Number.isFinite(parsed)) return;
                        handlePlanChange(
                          'studentCount',
                          Math.max(1, Math.min(100, parsed)),
                          'Estudiantes'
                        );
                      }}
                      placeholder="Ej. 35"
                      className="w-16 rounded-lg border border-[#E5E7EB] bg-white px-2 py-1 font-mono text-[11px] font-bold text-[#111214] tabular-nums focus:border-[#111214] focus:outline-none"
                    />
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#4B5563]">
                    <Clock className="h-3.5 w-3.5 text-[#525866]" aria-hidden="true" />
                    <span>Total:</span>
                    <input
                      type="number"
                      aria-label="Duración total en minutos"
                      min={15}
                      max={240}
                      step={5}
                      value={activeRoom.plan.durationMinutes}
                      onChange={(e) => {
                        const parsed = Math.round(Number(e.target.value));
                        if (!Number.isFinite(parsed)) return;
                        handlePlanChange(
                          'durationMinutes',
                          Math.max(15, Math.min(240, parsed)),
                          'Duración'
                        );
                      }}
                      className="w-14 rounded-lg border border-[#E5E7EB] bg-white px-2 py-1 font-mono text-[11px] font-bold text-[#111214] tabular-nums focus:border-[#111214] focus:outline-none"
                    />
                    <span className="font-mono text-[10px] text-[#6B7280]">min</span>
                  </label>
                </div>
                {activeRoomBlocks && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                        activeRoomBlocks.inicio +
                          activeRoomBlocks.desarrollo +
                          activeRoomBlocks.cierre ===
                        activeRoom.plan.durationMinutes
                          ? 'bg-[#D7F5E3] text-[#14532D]'
                          : 'bg-[#F4F1D6] text-[#5C4D0F]'
                      }`}
                    >
                      {activeRoomBlocks.inicio}+{activeRoomBlocks.desarrollo}+
                      {activeRoomBlocks.cierre} min
                    </span>
                    <button
                      type="button"
                      onClick={handleCollabAutoDistribute}
                      className="inline-flex items-center gap-1 rounded-full bg-white border border-[#E5E7EB] px-2.5 py-0.5 text-[10px] font-semibold text-[#4B5563] hover:text-[#111214]"
                    >
                      <RotateCcw className="h-2.5 w-2.5" aria-hidden="true" />
                      Auto-repartir
                    </button>
                  </div>
                )}
              </div>

              <div
                onFocusCapture={() => handleFieldFocus('objetivoClase')}
                onBlurCapture={handleFieldBlur}
                className={
                  highlightedField === 'collab-obj'
                    ? 'rounded-2xl ring-2 ring-[#E8EE63]'
                    : peersByField.has('objetivoClase')
                    ? 'rounded-2xl ring-2 ring-[#DDD5FE] p-1 -m-1'
                    : ''
                }
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <label htmlFor="collab-obj" className="flex items-center gap-1 text-xs font-semibold text-[#4B5563]">
                    <span>Objetivo de la clase</span>
                    {renderFieldPeerHint('objetivoClase')}
                  </label>
                  {activeRoomAnalysis && (
                    <button
                      type="button"
                      onClick={() =>
                        handlePlanChange(
                          'objetivoClase',
                          activeRoomAnalysis.objectiveStructure.suggestedObjective,
                          'Objetivo estructurado'
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-full bg-[#F4F1FE] px-2.5 py-0.5 text-[10px] font-semibold text-[#503BB0] hover:bg-[#EAE3FD]"
                    >
                      <Wand2 className="h-2.5 w-2.5" aria-hidden="true" />
                      Sugerir estructurado
                    </button>
                  )}
                  {renderSectionCommentButton('objetivoClase')}
                </div>
                <SmartAutocompleteTextarea
                  id="collab-obj"
                  fieldName="objetivoClase"
                  fieldLabel="Objetivo de la clase"
                  rows={2}
                  surfaceVariant="soft"
                  value={activeRoom.plan.objetivoClase}
                  onChange={(val) => handlePlanChange('objetivoClase', val, 'Objetivo')}
                  placeholder="Habilidad observable + contenido del OA + contexto motriz + actitud..."
                  autocompleteEnabled={autocompleteEnabled}
                  geminiAuthorized={true}
                  requestSuggestion={requestLocalAutocomplete}
                />
                {onAddSectionComment && (
                  <CollabSectionCommentsDrawer
                    sectionKey="objetivoClase"
                    comments={roomSectionComments.filter((c) => c.sectionKey === 'objetivoClase')}
                    currentUserId={profile.id}
                    isRoomOwner={activeRoom.ownerId === profile.id}
                    isOpen={openCommentSection === 'objetivoClase'}
                    mentionCandidates={mentionCandidates}
                    onToggleOpen={() => setOpenCommentSection(null)}
                    onAddComment={(sk, txt) => onAddSectionComment(activeRoom.id, sk, txt)}
                    onToggleResolve={(cid, res) =>
                      onToggleResolveSectionComment
                        ? onToggleResolveSectionComment(activeRoom.id, cid, res)
                        : Promise.resolve()
                    }
                    onDeleteComment={(cid) =>
                      onDeleteSectionComment
                        ? onDeleteSectionComment(activeRoom.id, cid)
                        : Promise.resolve()
                    }
                  />
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div
                  onFocusCapture={() => handleFieldFocus('inicio')}
                  onBlurCapture={handleFieldBlur}
                  className={
                    highlightedField === 'collab-inicio'
                      ? 'rounded-2xl ring-2 ring-[#E8EE63]'
                      : peersByField.has('inicio')
                      ? 'rounded-2xl ring-2 ring-[#DDD5FE] p-1 -m-1'
                      : ''
                  }
                >
                  <div className="flex items-center gap-1.5">
                    <label htmlFor="collab-inicio" className="flex items-center gap-1 text-xs font-semibold text-[#4B5563]">
                      <span>Inicio</span>
                      {renderFieldPeerHint('inicio')}
                    </label>
                    <input
                      type="number"
                      aria-label="Minutos de Inicio"
                      min={1}
                      max={180}
                      value={activeRoom.plan.inicioMinutes ?? activeRoomBlocks?.inicio ?? 15}
                      onChange={(e) =>
                        handleCollabBlockMinuteChange('inicioMinutes', e.target.value, 'Tiempo Inicio')
                      }
                      className="w-12 rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-1.5 py-0.5 text-center font-mono text-[10px] font-bold text-[#111214] tabular-nums"
                    />
                    <span className="font-mono text-[10px] text-[#6B7280]">min</span>
                    {renderSectionCommentButton('inicio')}
                  </div>
                  <SmartAutocompleteTextarea
                    id="collab-inicio"
                    fieldName="inicio"
                    fieldLabel="Inicio"
                    rows={3}
                    surfaceVariant="soft"
                    value={activeRoom.plan.inicio}
                    onChange={(val) => handlePlanChange('inicio', val, 'Inicio')}
                    placeholder="Activación, movilidad articular y organización (15 min)..."
                    autocompleteEnabled={autocompleteEnabled}
                    geminiAuthorized={true}
                    requestSuggestion={requestLocalAutocomplete}
                  />
                  {onAddSectionComment && (
                    <CollabSectionCommentsDrawer
                      sectionKey="inicio"
                      comments={roomSectionComments.filter((c) => c.sectionKey === 'inicio')}
                      currentUserId={profile.id}
                      isRoomOwner={activeRoom.ownerId === profile.id}
                      isOpen={openCommentSection === 'inicio'}
                      mentionCandidates={mentionCandidates}
                      onToggleOpen={() => setOpenCommentSection(null)}
                      onAddComment={(sk, txt) => onAddSectionComment(activeRoom.id, sk, txt)}
                      onToggleResolve={(cid, res) =>
                        onToggleResolveSectionComment
                          ? onToggleResolveSectionComment(activeRoom.id, cid, res)
                          : Promise.resolve()
                      }
                      onDeleteComment={(cid) =>
                        onDeleteSectionComment
                          ? onDeleteSectionComment(activeRoom.id, cid)
                          : Promise.resolve()
                      }
                    />
                  )}
                </div>
                <div
                  onFocusCapture={() => handleFieldFocus('cierre')}
                  onBlurCapture={handleFieldBlur}
                  className={
                    highlightedField === 'collab-cierre'
                      ? 'rounded-2xl ring-2 ring-[#E8EE63]'
                      : peersByField.has('cierre')
                      ? 'rounded-2xl ring-2 ring-[#DDD5FE] p-1 -m-1'
                      : ''
                  }
                >
                  <div className="flex items-center gap-1.5">
                    <label htmlFor="collab-cierre" className="flex items-center gap-1 text-xs font-semibold text-[#4B5563]">
                      <span>Cierre</span>
                      {renderFieldPeerHint('cierre')}
                    </label>
                    <input
                      type="number"
                      aria-label="Minutos de Cierre"
                      min={1}
                      max={180}
                      value={activeRoom.plan.cierreMinutes ?? activeRoomBlocks?.cierre ?? 15}
                      onChange={(e) =>
                        handleCollabBlockMinuteChange('cierreMinutes', e.target.value, 'Tiempo Cierre')
                      }
                      className="w-12 rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-1.5 py-0.5 text-center font-mono text-[10px] font-bold text-[#111214] tabular-nums"
                    />
                    <span className="font-mono text-[10px] text-[#6B7280]">min</span>
                    {renderSectionCommentButton('cierre')}
                  </div>
                  <SmartAutocompleteTextarea
                    id="collab-cierre"
                    fieldName="cierre"
                    fieldLabel="Cierre"
                    rows={3}
                    surfaceVariant="soft"
                    value={activeRoom.plan.cierre}
                    onChange={(val) => handlePlanChange('cierre', val, 'Cierre')}
                    placeholder="Vuelta a la calma, elongación y metacognición (15 min)..."
                    autocompleteEnabled={autocompleteEnabled}
                    geminiAuthorized={true}
                    requestSuggestion={requestLocalAutocomplete}
                  />
                  {onAddSectionComment && (
                    <CollabSectionCommentsDrawer
                      sectionKey="cierre"
                      comments={roomSectionComments.filter((c) => c.sectionKey === 'cierre')}
                      currentUserId={profile.id}
                      isRoomOwner={activeRoom.ownerId === profile.id}
                      isOpen={openCommentSection === 'cierre'}
                      mentionCandidates={mentionCandidates}
                      onToggleOpen={() => setOpenCommentSection(null)}
                      onAddComment={(sk, txt) => onAddSectionComment(activeRoom.id, sk, txt)}
                      onToggleResolve={(cid, res) =>
                        onToggleResolveSectionComment
                          ? onToggleResolveSectionComment(activeRoom.id, cid, res)
                          : Promise.resolve()
                      }
                      onDeleteComment={(cid) =>
                        onDeleteSectionComment
                          ? onDeleteSectionComment(activeRoom.id, cid)
                          : Promise.resolve()
                      }
                    />
                  )}
                </div>
              </div>

              <div
                onFocusCapture={() => handleFieldFocus('desarrollo')}
                onBlurCapture={handleFieldBlur}
                className={
                  highlightedField === 'collab-desarrollo'
                    ? 'rounded-2xl ring-2 ring-[#E8EE63]'
                    : peersByField.has('desarrollo')
                    ? 'rounded-2xl ring-2 ring-[#DDD5FE] p-1 -m-1'
                    : ''
                }
              >
                <div className="flex items-center gap-1.5">
                  <label htmlFor="collab-desarrollo" className="flex items-center gap-1 text-xs font-semibold text-[#4B5563]">
                    <span>Desarrollo</span>
                    {renderFieldPeerHint('desarrollo')}
                  </label>
                  <input
                    type="number"
                    aria-label="Minutos de Desarrollo"
                    min={1}
                    max={180}
                    value={activeRoom.plan.desarrolloMinutes ?? activeRoomBlocks?.desarrollo ?? 60}
                    onChange={(e) =>
                      handleCollabBlockMinuteChange('desarrolloMinutes', e.target.value, 'Tiempo Desarrollo')
                    }
                    className="w-12 rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-1.5 py-0.5 text-center font-mono text-[10px] font-bold text-[#111214] tabular-nums"
                  />
                  <span className="font-mono text-[10px] text-[#6B7280]">min</span>
                  {renderSectionCommentButton('desarrollo')}
                </div>
                <SmartAutocompleteTextarea
                  id="collab-desarrollo"
                  fieldName="desarrollo"
                  fieldLabel="Desarrollo"
                  rows={4}
                  surfaceVariant="soft"
                  value={activeRoom.plan.desarrollo}
                  onChange={(val) => handlePlanChange('desarrollo', val, 'Desarrollo')}
                  placeholder="Progresión metodológica, estaciones, hidratación y seguridad (60 min)..."
                  autocompleteEnabled={autocompleteEnabled}
                  geminiAuthorized={true}
                  requestSuggestion={requestLocalAutocomplete}
                />
                {onAddSectionComment && (
                  <CollabSectionCommentsDrawer
                    sectionKey="desarrollo"
                    comments={roomSectionComments.filter((c) => c.sectionKey === 'desarrollo')}
                    currentUserId={profile.id}
                    isRoomOwner={activeRoom.ownerId === profile.id}
                    isOpen={openCommentSection === 'desarrollo'}
                    mentionCandidates={mentionCandidates}
                    onToggleOpen={() => setOpenCommentSection(null)}
                    onAddComment={(sk, txt) => onAddSectionComment(activeRoom.id, sk, txt)}
                    onToggleResolve={(cid, res) =>
                      onToggleResolveSectionComment
                        ? onToggleResolveSectionComment(activeRoom.id, cid, res)
                        : Promise.resolve()
                    }
                    onDeleteComment={(cid) =>
                      onDeleteSectionComment
                        ? onDeleteSectionComment(activeRoom.id, cid)
                        : Promise.resolve()
                    }
                  />
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div
                  onFocusCapture={() => handleFieldFocus('evaluacion')}
                  onBlurCapture={handleFieldBlur}
                  className={
                    highlightedField === 'collab-eval'
                      ? 'rounded-2xl ring-2 ring-[#E8EE63]'
                      : peersByField.has('evaluacion')
                      ? 'rounded-2xl ring-2 ring-[#DDD5FE] p-1 -m-1'
                      : ''
                  }
                >
                  <div className="flex items-center gap-1">
                    <label htmlFor="collab-eval" className="flex items-center gap-1 text-xs font-semibold text-[#4B5563]">
                      <span>Evaluación</span>
                      {renderFieldPeerHint('evaluacion')}
                    </label>
                    {renderSectionCommentButton('evaluacion')}
                  </div>
                  <SmartAutocompleteTextarea
                    id="collab-eval"
                    fieldName="evaluacion"
                    fieldLabel="Evaluación"
                    rows={2}
                    surfaceVariant="soft"
                    value={activeRoom.plan.evaluacion}
                    onChange={(val) => handlePlanChange('evaluacion', val, 'Evaluación')}
                    placeholder="Instrumento e indicadores observables alineados al OA..."
                    autocompleteEnabled={autocompleteEnabled}
                    geminiAuthorized={true}
                    requestSuggestion={requestLocalAutocomplete}
                  />
                  {onAddSectionComment && (
                    <CollabSectionCommentsDrawer
                      sectionKey="evaluacion"
                      comments={roomSectionComments.filter((c) => c.sectionKey === 'evaluacion')}
                      currentUserId={profile.id}
                      isRoomOwner={activeRoom.ownerId === profile.id}
                      isOpen={openCommentSection === 'evaluacion'}
                      mentionCandidates={mentionCandidates}
                      onToggleOpen={() => setOpenCommentSection(null)}
                      onAddComment={(sk, txt) => onAddSectionComment(activeRoom.id, sk, txt)}
                      onToggleResolve={(cid, res) =>
                        onToggleResolveSectionComment
                          ? onToggleResolveSectionComment(activeRoom.id, cid, res)
                          : Promise.resolve()
                      }
                      onDeleteComment={(cid) =>
                        onDeleteSectionComment
                          ? onDeleteSectionComment(activeRoom.id, cid)
                          : Promise.resolve()
                      }
                    />
                  )}
                </div>
                <div
                  onFocusCapture={() => handleFieldFocus('adaptacionesDUA')}
                  onBlurCapture={handleFieldBlur}
                  className={
                    highlightedField === 'collab-dua'
                      ? 'rounded-2xl ring-2 ring-[#E8EE63]'
                      : peersByField.has('adaptacionesDUA')
                      ? 'rounded-2xl ring-2 ring-[#DDD5FE] p-1 -m-1'
                      : ''
                  }
                >
                  <div className="flex items-center gap-1">
                    <label htmlFor="collab-dua" className="flex items-center gap-1 text-xs font-semibold text-[#4B5563]">
                      <span>Inclusión / DUA</span>
                      {renderFieldPeerHint('adaptacionesDUA')}
                    </label>
                    {renderSectionCommentButton('adaptacionesDUA')}
                  </div>
                  <SmartAutocompleteTextarea
                    id="collab-dua"
                    fieldName="adaptacionesDUA"
                    fieldLabel="Inclusión / DUA"
                    rows={2}
                    surfaceVariant="soft"
                    value={activeRoom.plan.adaptacionesDUA}
                    onChange={(val) => handlePlanChange('adaptacionesDUA', val, 'DUA')}
                    placeholder="Apoyos visuales, progresión adaptada y roles inclusivos..."
                    autocompleteEnabled={autocompleteEnabled}
                    geminiAuthorized={true}
                    requestSuggestion={requestLocalAutocomplete}
                  />
                  {onAddSectionComment && (
                    <CollabSectionCommentsDrawer
                      sectionKey="adaptacionesDUA"
                      comments={roomSectionComments.filter((c) => c.sectionKey === 'adaptacionesDUA')}
                      currentUserId={profile.id}
                      isRoomOwner={activeRoom.ownerId === profile.id}
                      isOpen={openCommentSection === 'adaptacionesDUA'}
                      mentionCandidates={mentionCandidates}
                      onToggleOpen={() => setOpenCommentSection(null)}
                      onAddComment={(sk, txt) => onAddSectionComment(activeRoom.id, sk, txt)}
                      onToggleResolve={(cid, res) =>
                        onToggleResolveSectionComment
                          ? onToggleResolveSectionComment(activeRoom.id, cid, res)
                          : Promise.resolve()
                      }
                      onDeleteComment={(cid) =>
                        onDeleteSectionComment
                          ? onDeleteSectionComment(activeRoom.id, cid)
                          : Promise.resolve()
                      }
                    />
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* RIGHT: Team Chat + Collaborative AI Assistant Pane */}
          <aside
            className={`lg:col-span-5 flex-col rounded-[24px] sm:rounded-[30px] bg-[#F6F7F9] border border-[#ECEEF2] overflow-hidden lg:sticky lg:top-20 ${
              mobileCollabPane === 'panel' ? 'flex' : 'hidden lg:flex'
            }`}
          >
            {/* Top Mode Switcher: Chat vs Asistente IA vs Historial */}
            <div className="border-b border-[#E6E8EE] bg-white px-3 pt-3 pb-2.5">
              <div className="grid grid-cols-3 gap-1 rounded-2xl bg-[#F4F5F7] p-1">
                <button
                  type="button"
                  data-testid="collab-pane-chat-tab"
                  onClick={() => setRightPaneTab('chat')}
                  className={`inline-flex items-center justify-center gap-1 rounded-xl px-2 py-2 text-xs font-semibold transition-all whitespace-nowrap ${
                    rightPaneTab === 'chat'
                      ? 'bg-[#111214] text-white shadow-xs'
                      : 'text-[#525866] hover:text-[#111214]'
                  }`}
                >
                  <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Chat</span>
                  <span className="font-mono text-[10px] opacity-80 tabular-nums">
                    {activeRoom.messages.length}
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="collab-pane-ai-tab"
                  onClick={() => setRightPaneTab('ai')}
                  className={`inline-flex items-center justify-center gap-1 rounded-xl px-2 py-2 text-xs font-semibold transition-all whitespace-nowrap ${
                    rightPaneTab === 'ai'
                      ? 'bg-[#111214] text-[#E8EE63] shadow-xs'
                      : 'text-[#525866] hover:text-[#111214]'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>IA</span>
                  {activeRoomLocalScore !== null && (
                    <span className="font-mono text-[10px] opacity-85 tabular-nums">
                      {activeRoomLocalScore}%
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  data-testid="collab-pane-history-tab"
                  onClick={() => setRightPaneTab('history')}
                  className={`inline-flex items-center justify-center gap-1 rounded-xl px-2 py-2 text-xs font-semibold transition-all whitespace-nowrap ${
                    rightPaneTab === 'history'
                      ? 'bg-[#111214] text-white shadow-xs'
                      : 'text-[#525866] hover:text-[#111214]'
                  }`}
                >
                  <History className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Historial</span>
                  {roomVersions.length > 0 && (
                    <span className="font-mono text-[10px] opacity-80 tabular-nums">
                      {roomVersions.length}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {rightPaneTab === 'ai' ? (
              <PlanAiAssistantPanel
                plan={activeRoom.plan}
                roleMode={roleMode}
                subscriptionTier={subscriptionTier}
                onApplyPlanUpdate={(updatedPlan, sectionChanged) =>
                  onUpdateRoomPlan(activeRoom.id, updatedPlan, sectionChanged, undefined, {
                    createSnapshot: true,
                    snapshotLabel: `Mejora IA · ${sectionChanged}`,
                  })
                }
                onShareInsightToChat={(summaryText, sectionTag) => {
                  onSendMessage(activeRoom.id, summaryText, sectionTag, null);
                  setRightPaneTab('chat');
                }}
                onOpenPricing={onOpenPricing}
              />
            ) : rightPaneTab === 'history' ? (
              <div className="p-4 flex flex-1 flex-col min-h-[420px] max-h-[600px]">
                <CollabVersionHistoryPanel
                  versions={roomVersions}
                  currentPlan={activeRoom.plan}
                  loading={roomVersionsLoading}
                  onSaveCheckpoint={(label) =>
                    onSaveVersionCheckpoint
                      ? onSaveVersionCheckpoint(activeRoom.id, label)
                      : Promise.resolve()
                  }
                  onRestoreVersion={(verId) =>
                    onRestoreVersion
                      ? onRestoreVersion(activeRoom.id, verId)
                      : Promise.resolve()
                  }
                />
              </div>
            ) : (
              <>
            {/* Chat Header */}
            <div className="border-b border-[#E6E8EE] bg-white px-4 py-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <MessageSquare className="h-4 w-4 text-[#111214] shrink-0" aria-hidden="true" />
                  <h3 className="font-display text-sm font-bold text-[#111214] truncate">
                    Chat del equipo
                  </h3>
                  <span className="rounded-full bg-[#F4F5F7] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#525866] tabular-nums">
                    {activeRoom.messages.length}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Buscar mensajes en el chat"
                    onClick={() => {
                      setChatSearchOpen((prev) => !prev);
                      if (chatSearchOpen) setChatSearchQuery('');
                    }}
                    className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                      chatSearchOpen || chatSearchQuery
                        ? 'bg-[#111214] text-white'
                        : 'text-[#6B7280] hover:bg-[#F4F5F7] hover:text-[#111214]'
                    }`}
                  >
                    <Search className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  {onSyncRoom && (
                    <button
                      type="button"
                      aria-label="Sincronizar chat ahora"
                      title="Sincronizar mensajes del equipo"
                      disabled={syncingChat}
                      onClick={() => void handleManualSync()}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-[#6B7280] hover:bg-[#F4F5F7] hover:text-[#111214] disabled:opacity-50 transition-colors"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${syncingChat ? 'animate-spin' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                  )}
                </div>
              </div>

              {/* Search bar */}
              {chatSearchOpen && (
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8E929B]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={chatSearchQuery}
                    onChange={(e) => setChatSearchQuery(e.target.value)}
                    placeholder="Buscar acuerdos, bloque o autor..."
                    className="w-full rounded-full border border-[#E5E7EB] bg-[#F6F7F9] pl-8 pr-3 py-1.5 text-xs text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
                  />
                </div>
              )}

              {/* Section / Pinned Filter Strip */}
              <div className="flex flex-wrap items-center gap-1">
                {CHAT_FILTER_OPTIONS.map((opt) => {
                  const active = chatFilter === opt.id;
                  const count = opt.id === 'pinned' ? pinnedMessages.length : null;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setChatFilter(opt.id)}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold transition-colors ${
                        active
                          ? 'bg-[#111214] text-white'
                          : 'bg-[#F4F5F7] text-[#525866] hover:text-[#111214]'
                      }`}
                    >
                      {opt.id === 'pinned' && <Pin className="h-2.5 w-2.5" aria-hidden="true" />}
                      <span>{opt.label}</span>
                      {count !== null && count > 0 && (
                        <span
                          className={`font-mono text-[9px] tabular-nums ${
                            active ? 'text-[#E8EE63]' : 'text-[#111214]'
                          }`}
                        >
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Pinned Agreements Banner */}
            {pinnedMessages.length > 0 && chatFilter !== 'pinned' && (
              <div className="border-b border-[#E6E8EE] bg-[#F9FBD8] px-4 py-2.5 flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setChatFilter('pinned')}
                  className="flex items-start gap-2 text-left min-w-0 group"
                >
                  <Pin className="h-3.5 w-3.5 mt-0.5 text-[#5C5E12] shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-[#5C5E12]">
                      Acuerdo fijado ({pinnedMessages.length})
                    </p>
                    <p className="text-xs font-medium text-[#111214] truncate group-hover:underline">
                      {pinnedMessages[pinnedMessages.length - 1].text}
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setChatFilter('pinned')}
                  className="text-[10px] font-bold text-[#111214] hover:underline shrink-0 pt-0.5"
                >
                  Ver todos
                </button>
              </div>
            )}

            {/* Messages Stream */}
            <div
              ref={chatStreamRef}
              className="flex-1 min-h-[260px] max-h-[430px] overflow-y-auto p-4 space-y-3"
            >
              {filteredMessages.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <p className="text-xs font-medium text-[#525866]">
                    {activeRoom.messages.length === 0
                      ? 'Escribe el primer mensaje para coordinar esta planificación.'
                      : 'No hay mensajes que coincidan con este filtro.'}
                  </p>
                  {activeRoom.messages.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setChatFilter('all');
                        setChatSearchQuery('');
                      }}
                      className="rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#111214] border border-[#E5E7EB]"
                    >
                      Mostrar todos
                    </button>
                  )}
                </div>
              ) : (
                filteredMessages.map((msg) => {
                  const isMine = msg.senderId === profile.id;
                  const reactionEntries = Object.entries(msg.reactions || {}).filter(
                    ([, ids]) => Array.isArray(ids) && ids.length > 0
                  );
                  const canJumpToField = Boolean(
                    msg.sectionTag && SECTION_TO_FIELD_ID[msg.sectionTag.toLowerCase()]
                  );

                  return (
                    <div
                      key={msg.id}
                      data-testid="collab-chat-message"
                      className={`group flex items-end gap-2 ${isMine ? 'flex-row-reverse' : ''}`}
                    >
                      <UserAvatar
                        name={msg.senderName}
                        initials={msg.senderInitials}
                        color={msg.senderColor}
                        avatarUrl={msg.senderAvatarUrl || (isMine ? profile.avatarUrl : undefined)}
                        size="xs"
                      />
                      <div className={`max-w-[85%] space-y-1 ${isMine ? 'items-end' : 'items-start'}`}>
                        <div
                          className={`rounded-2xl px-3.5 py-2.5 text-xs ${
                            isMine
                              ? 'bg-[#111214] text-white'
                              : 'bg-white text-[#111214] border border-[#ECEEF2]'
                          } ${msg.isPinned ? 'ring-2 ring-[#E8EE63]' : ''}`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span
                                className={`text-[10px] font-bold ${
                                  isMine ? 'text-[#E8EE63]' : 'text-[#525866]'
                                }`}
                              >
                                {isMine ? 'Tú' : getDisplayFirstName(msg.senderName)}
                              </span>
                              {msg.sectionTag && (
                                <button
                                  type="button"
                                  disabled={!canJumpToField}
                                  onClick={() => canJumpToField && handleJumpToSection(msg.sectionTag!)}
                                  title={
                                    canJumpToField
                                      ? `Ir al bloque ${msg.sectionTag} en el editor`
                                      : msg.sectionTag
                                  }
                                  className={`rounded-full px-2 py-0.5 text-[9px] font-bold transition-colors ${
                                    isMine
                                      ? 'bg-white/15 text-[#E8EE63] hover:bg-white/25'
                                      : 'bg-[#F4F5F7] text-[#111214] hover:bg-[#E8EE63]'
                                  }`}
                                >
                                  #{msg.sectionTag}
                                </button>
                              )}
                              {msg.isPinned && (
                                <Pin
                                  className={`h-3 w-3 shrink-0 ${
                                    isMine ? 'text-[#E8EE63]' : 'text-[#5C5E12]'
                                  }`}
                                  aria-label="Acuerdo fijado"
                                />
                              )}
                            </div>
                            <span
                              className={`text-[10px] shrink-0 ${
                                isMine ? 'text-white/60' : 'text-[#8E929B]'
                              }`}
                            >
                              {msg.createdAt}
                            </span>
                          </div>

                          {/* Quoted Reply Block */}
                          {msg.replyToSnippet && (
                            <div
                              className={`mb-1.5 rounded-xl border-l-2 px-2.5 py-1 text-[11px] ${
                                isMine
                                  ? 'border-[#E8EE63] bg-white/10 text-white/80'
                                  : 'border-[#111214] bg-[#F6F7F9] text-[#525866]'
                              }`}
                            >
                              <p className="text-[10px] font-bold">
                                {msg.replyToAuthor ? getDisplayFirstName(msg.replyToAuthor) : 'Respuesta'}
                              </p>
                              <p className="line-clamp-2">{msg.replyToSnippet}</p>
                            </div>
                          )}

                          <p className="leading-relaxed whitespace-pre-line break-words">
                            <MentionText text={msg.text} onDarkBg={isMine} />
                          </p>

                          {/* Existing Reactions Chips */}
                          {reactionEntries.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1">
                              {reactionEntries.map(([emoji, userIds]) => {
                                const reacted = userIds.includes(profile.id);
                                return (
                                  <button
                                    key={emoji}
                                    type="button"
                                    disabled={!onToggleReactMessage || msg.id.startsWith('tmp-')}
                                    onClick={() =>
                                      onToggleReactMessage?.(
                                        activeRoom.id,
                                        msg.id,
                                        emoji as CollabReactionEmoji
                                      )
                                    }
                                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                                      reacted
                                        ? 'bg-[#E8EE63] text-[#111214]'
                                        : isMine
                                        ? 'bg-white/15 text-white hover:bg-white/25'
                                        : 'bg-[#F4F5F7] text-[#374151] hover:bg-[#E8EAEE]'
                                    }`}
                                  >
                                    <span>{emoji}</span>
                                    <span className="font-mono tabular-nums">{userIds.length}</span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {/* Compact Message Action Bar */}
                        {!msg.id.startsWith('tmp-') && (
                          <div
                            className={`flex flex-wrap items-center gap-1 px-1 ${
                              isMine ? 'justify-end' : 'justify-start'
                            }`}
                          >
                            <button
                              type="button"
                              aria-label="Responder mensaje"
                              onClick={() => {
                                setReplyingTo(msg);
                                chatInputRef.current?.focus();
                              }}
                              className="inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-medium text-[#6B7280] hover:bg-white hover:text-[#111214] transition-colors"
                            >
                              <Reply className="h-3 w-3" aria-hidden="true" />
                              <span>Responder</span>
                            </button>

                            {onTogglePinMessage && (
                              <button
                                type="button"
                                aria-label={msg.isPinned ? 'Desfijar acuerdo' : 'Fijar acuerdo'}
                                onClick={() => onTogglePinMessage(activeRoom.id, msg.id)}
                                className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-medium transition-colors ${
                                  msg.isPinned
                                    ? 'bg-[#F9FBD8] text-[#5C5E12]'
                                    : 'text-[#6B7280] hover:bg-white hover:text-[#111214]'
                                }`}
                              >
                                <Pin className="h-3 w-3" aria-hidden="true" />
                                <span>{msg.isPinned ? 'Fijado' : 'Fijar'}</span>
                              </button>
                            )}

                            {onToggleReactMessage && (
                              <div className="inline-flex items-center gap-0.5">
                                {ALLOWED_COLLAB_REACTIONS.map((emoji) => (
                                  <button
                                    key={emoji}
                                    type="button"
                                    aria-label={`Reaccionar con ${emoji}`}
                                    onClick={() =>
                                      onToggleReactMessage(activeRoom.id, msg.id, emoji)
                                    }
                                    className="rounded-full px-1 py-0.5 text-[11px] opacity-70 hover:opacity-100 hover:bg-white transition-all"
                                  >
                                    {emoji}
                                  </button>
                                ))}
                              </div>
                            )}

                            {isMine && onDeleteMessage && (
                              <button
                                type="button"
                                aria-label="Eliminar mi mensaje"
                                onClick={() => onDeleteMessage(activeRoom.id, msg.id)}
                                className="inline-flex items-center rounded-full p-1 text-[#8E929B] hover:bg-[#FCEEEC] hover:text-[#B84A47] transition-colors"
                              >
                                <Trash2 className="h-3 w-3" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Section Tag + Reply Context + Composer */}
            <form
              onSubmit={handleSendChat}
              className="border-t border-[#E6E8EE] bg-white p-3.5 space-y-2.5"
            >
              {/* Active Reply Banner */}
              {replyingTo && (
                <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#F6F7F9] border-l-2 border-[#111214] px-3 py-2 text-[11px]">
                  <div className="min-w-0">
                    <p className="font-bold text-[#111214]">
                      Respondiendo a {getDisplayFirstName(replyingTo.senderName)}
                    </p>
                    <p className="text-[#6B7280] truncate">{replyingTo.text}</p>
                  </div>
                  <button
                    type="button"
                    aria-label="Cancelar respuesta"
                    onClick={() => setReplyingTo(null)}
                    className="rounded-full p-1 text-[#6B7280] hover:bg-black/5 hover:text-[#111214] shrink-0"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

              {/* Tag selector */}
              <div className="flex flex-wrap items-center gap-1">
                {CHAT_SECTIONS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setChatTag(sec)}
                    className={`rounded-full px-2.5 py-1 text-[10px] font-semibold transition-colors ${
                      chatTag === sec
                        ? 'bg-[#E8EE63] text-[#111214]'
                        : 'bg-[#F4F5F7] text-[#6B7280] hover:text-[#111214]'
                    }`}
                  >
                    {sec}
                  </button>
                ))}
              </div>

              {/* Quick coordination starters when composer is empty */}
              {!chatText.trim() && (
                <div className="flex flex-wrap gap-1">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => {
                        setChatText(prompt);
                        chatInputRef.current?.focus();
                      }}
                      className="rounded-full border border-[#ECEEF2] bg-[#FAFBFD] px-2.5 py-1 text-[10px] text-[#525866] hover:border-[#111214] hover:text-[#111214] transition-colors"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}

              {/* Live Typing Indicator */}
              {typingLabel && (
                <p
                  data-testid="collab-typing-indicator"
                  className="text-[11px] font-medium text-[#503BB0]"
                >
                  {typingLabel}
                </p>
              )}

              <div className="relative flex items-end gap-2">
                {filteredChatMentions.length > 0 && (
                  <MentionSuggestionsPopover
                    candidates={filteredChatMentions}
                    activeIndex={chatMentionIdx}
                    onSelect={handleSelectChatMention}
                  />
                )}
                <label htmlFor="collab-chat-input" className="sr-only">
                  Mensaje al equipo
                </label>
                <textarea
                  ref={chatInputRef}
                  id="collab-chat-input"
                  rows={1}
                  value={chatText}
                  onChange={(e) => {
                    handleChatTextChange(e.target.value);
                    setChatCursorPos(e.target.selectionStart ?? e.target.value.length);
                    setChatMentionIdx(0);
                  }}
                  onKeyUp={(e) => setChatCursorPos(e.currentTarget.selectionStart ?? chatText.length)}
                  onBlur={emitTypingStop}
                  onKeyDown={handleComposerKeyDown}
                  placeholder="Escribe un acuerdo o menciona con @colega... (Enter envía)"
                  className="flex-1 resize-none rounded-2xl border border-[#E5E7EB] bg-[#F6F7F9] px-3.5 py-2.5 text-xs text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none max-h-28"
                />
                <button
                  type="submit"
                  aria-label="Enviar mensaje"
                  disabled={!chatText.trim()}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#111214] text-white hover:bg-[#26282E] disabled:opacity-40 transition-colors"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </form>
              </>
            )}
          </aside>
          </div>
        </div>
      )}
    </div>
  );
};
