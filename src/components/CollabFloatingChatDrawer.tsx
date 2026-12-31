import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  History,
  MessageSquare,
  Pin,
  RefreshCw,
  Reply,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  CollabChatMessage,
  CollabPlanVersion,
  CollabPresenceMember,
  CollabReactionEmoji,
  CollabRoom,
  FriendConnection,
  RealtimeConnectionState,
  TeacherProfile,
} from '../types';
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
import { CollabVersionHistoryPanel } from './CollabVersionHistoryPanel';
import { MentionSuggestionsPopover, MentionText } from './MentionHelpers';
import { UserAvatar } from './UserAvatar';

export interface CollabFloatingChatDrawerProps {
  room: CollabRoom;
  profile: TeacherProfile;
  friends: FriendConnection[];
  roomPresence?: CollabPresenceMember[];
  realtimeStatus?: RealtimeConnectionState;
  roomVersions?: CollabPlanVersion[];
  roomVersionsLoading?: boolean;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  onJumpToSection?: (sectionTag: string) => void;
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
  onTypingChange?: (roomId: string, isTyping: boolean) => void;
  onSaveVersionCheckpoint?: (roomId: string, label: string) => Promise<void>;
  onRestoreVersion?: (roomId: string, versionId: string) => Promise<void>;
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
  'Acuerdo confirmado',
];

const JUMPABLE_SECTIONS = new Set([
  'objetivoclase',
  'objetivo',
  'inicio',
  'desarrollo',
  'cierre',
  'evaluacion',
  'evaluación',
  'adaptacionesdua',
  'dua',
]);

export const CollabFloatingChatDrawer: React.FC<CollabFloatingChatDrawerProps> = ({
  room,
  profile,
  friends,
  roomPresence = [],
  realtimeStatus = 'connected',
  roomVersions = [],
  roomVersionsLoading = false,
  isOpen: controlledOpen,
  onOpenChange,
  onJumpToSection,
  onSendMessage,
  onTogglePinMessage,
  onToggleReactMessage,
  onDeleteMessage,
  onSyncRoom,
  onTypingChange,
  onSaveVersionCheckpoint,
  onRestoreVersion,
}) => {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = (next: boolean) => {
    if (controlledOpen === undefined) {
      setInternalOpen(next);
    }
    onOpenChange?.(next);
  };

  const [activeTab, setActiveTab] = useState<'chat' | 'history'>('chat');
  const [chatText, setChatText] = useState('');
  const [chatCursorPos, setChatCursorPos] = useState(0);
  const [chatMentionIdx, setChatMentionIdx] = useState(0);
  const [chatTag, setChatTag] = useState<string>('General');
  const [chatFilter, setChatFilter] = useState<string>('all');
  const [chatSearchOpen, setChatSearchOpen] = useState(false);
  const [chatSearchQuery, setChatSearchQuery] = useState('');
  const [replyingTo, setReplyingTo] = useState<CollabChatMessage | null>(null);
  const [syncingChat, setSyncingChat] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [hasNewBelow, setHasNewBelow] = useState(false);

  const chatStreamRef = useRef<HTMLDivElement | null>(null);
  const chatInputRef = useRef<HTMLTextAreaElement | null>(null);
  const lastRoomIdRef = useRef(room.id);
  const seenMsgCountRef = useRef(room.messages.length);
  const isNearBottomRef = useRef(true);
  const lastActivityTsRef = useRef(Date.now());
  const typingActiveRef = useRef(false);
  const typingTimeoutRef = useRef<number | null>(null);
  const syncInFlightRef = useRef(false);

  const remotePeers = useMemo(
    () => getRemotePresencePeers(roomPresence, profile.id),
    [roomPresence, profile.id]
  );

  const typingLabel = useMemo(
    () => formatTypingUsersLabel(remotePeers.filter((p) => p.isTyping)),
    [remotePeers]
  );

  const mentionCandidates = useMemo<MentionCandidate[]>(() => {
    const byId = new Map<string, MentionCandidate>();
    for (const f of friends) {
      if (f.status === 'connected' && room.collaboratorIds.includes(f.id)) {
        byId.set(f.id, {
          id: f.id,
          name: f.name,
          handle: f.handle,
          avatarInitials: f.avatarInitials,
          avatarColor: f.avatarColor,
          avatarUrl: f.avatarUrl,
        });
      }
    }
    for (const peer of remotePeers) {
      if (!byId.has(peer.userId)) {
        const fallbackHandle = `@${peer.name
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '')}`;
        byId.set(peer.userId, {
          id: peer.userId,
          name: peer.name,
          handle: fallbackHandle,
          avatarInitials: peer.initials,
          avatarColor: peer.color,
          avatarUrl: peer.avatarUrl,
        });
      }
    }
    return Array.from(byId.values());
  }, [friends, room.collaboratorIds, remotePeers]);

  const activeChatMention = useMemo(
    () => findActiveMentionQuery(chatText, chatCursorPos),
    [chatText, chatCursorPos]
  );

  const filteredChatMentions = useMemo(() => {
    if (!activeChatMention) return [];
    return filterMentionCandidates(mentionCandidates, activeChatMention.query);
  }, [activeChatMention, mentionCandidates]);

  const pinnedMessages = useMemo(
    () => room.messages.filter((m) => m.isPinned),
    [room.messages]
  );

  const filteredMessages = useMemo(
    () => filterCollabMessages(room.messages, chatFilter, chatSearchQuery),
    [room.messages, chatFilter, chatSearchQuery]
  );

  const scrollToBottom = (smooth = false) => {
    const el = chatStreamRef.current;
    if (!el) return;
    if (smooth && typeof el.scrollTo === 'function') {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    } else {
      el.scrollTop = el.scrollHeight;
    }
    isNearBottomRef.current = true;
    setHasNewBelow(false);
  };

  // Reset unread count when switching rooms or opening drawer
  useEffect(() => {
    if (lastRoomIdRef.current !== room.id) {
      lastRoomIdRef.current = room.id;
      seenMsgCountRef.current = room.messages.length;
      lastActivityTsRef.current = Date.now();
      isNearBottomRef.current = true;
      setUnreadCount(0);
      setHasNewBelow(false);
      setReplyingTo(null);
      setChatFilter('all');
      setChatSearchQuery('');
      return;
    }

    if (room.messages.length > seenMsgCountRef.current) {
      lastActivityTsRef.current = Date.now();
    }

    if (isOpen && activeTab === 'chat') {
      seenMsgCountRef.current = room.messages.length;
      setUnreadCount(0);
    } else if (room.messages.length > seenMsgCountRef.current) {
      const diff = room.messages.length - seenMsgCountRef.current;
      const latestMsg = room.messages[room.messages.length - 1];
      if (latestMsg && latestMsg.senderId !== profile.id) {
        setUnreadCount(diff);
      } else {
        seenMsgCountRef.current = room.messages.length;
      }
    }
  }, [room.id, room.messages, isOpen, activeTab, profile.id]);

  // Smart WhatsApp/Instagram-style auto-scroll: follow bottom if user is near bottom or just sent a message
  useEffect(() => {
    if (!isOpen || activeTab !== 'chat') return;
    const latestMsg = room.messages[room.messages.length - 1];
    const sentByMe = latestMsg?.senderId === profile.id;
    if (isNearBottomRef.current || sentByMe) {
      scrollToBottom(false);
    } else if (latestMsg) {
      setHasNewBelow(true);
    }
  }, [room.messages.length, isOpen, activeTab, profile.id]);

  // Automatic live sync for collaborative chat (instant push via WS on Node, adaptive 2.5s live sync on Cloudflare Workers)
  useEffect(() => {
    if (!onSyncRoom || room.id.startsWith('room-')) return;
    let cancelled = false;
    let timer: number | null = null;

    const runSync = async () => {
      if (cancelled || syncInFlightRef.current) return;
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      syncInFlightRef.current = true;
      try {
        await onSyncRoom(room.id, { skipPlanOverwrite: false });
      } finally {
        syncInFlightRef.current = false;
      }
    };

    const scheduleNext = () => {
      if (cancelled) return;
      const wsLive = realtimeStatus === 'connected';
      const idleMs = Date.now() - lastActivityTsRef.current;
      const delayMs = wsLive
        ? isOpen
          ? 20_000
          : 35_000
        : isOpen && activeTab === 'chat'
        ? idleMs > 90_000
          ? 5_000
          : 2_500
        : 8_000;
      timer = window.setTimeout(async () => {
        await runSync();
        scheduleNext();
      }, delayMs);
    };

    // Immediate sync when opening the drawer or switching rooms
    if (isOpen) {
      void runSync();
    }
    scheduleNext();

    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        lastActivityTsRef.current = Date.now();
        void runSync();
      }
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      cancelled = true;
      if (timer !== null) window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [room.id, isOpen, activeTab, realtimeStatus, onSyncRoom]);

  // Escape key closes drawer when open
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && document.activeElement !== chatInputRef.current) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  const emitTypingStop = () => {
    if (typingTimeoutRef.current !== null) {
      window.clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
    if (typingActiveRef.current) {
      typingActiveRef.current = false;
      onTypingChange?.(room.id, false);
    }
  };

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current !== null) {
        window.clearTimeout(typingTimeoutRef.current);
      }
      if (typingActiveRef.current) {
        typingActiveRef.current = false;
        onTypingChange?.(room.id, false);
      }
    };
  }, [room.id, onTypingChange]);

  const handleChatTextChange = (nextValue: string) => {
    lastActivityTsRef.current = Date.now();
    setChatText(nextValue);
    if (!onTypingChange) return;
    if (!nextValue.trim()) {
      emitTypingStop();
      return;
    }
    if (!typingActiveRef.current) {
      typingActiveRef.current = true;
      onTypingChange(room.id, true);
    }
    if (typingTimeoutRef.current !== null) {
      window.clearTimeout(typingTimeoutRef.current);
    }
    typingTimeoutRef.current = window.setTimeout(() => {
      typingActiveRef.current = false;
      typingTimeoutRef.current = null;
      onTypingChange(room.id, false);
    }, 2400);
  };

  const handleSelectChatMention = (candidate: MentionCandidate) => {
    if (!activeChatMention) return;
    const result = insertMentionAtCursor(
      chatText,
      activeChatMention.startIndex,
      activeChatMention.endIndex,
      candidate.handle
    );
    handleChatTextChange(result.nextText);
    setChatCursorPos(result.nextCursor);
    setChatMentionIdx(0);
    window.requestAnimationFrame(() => {
      if (chatInputRef.current) {
        chatInputRef.current.focus();
        chatInputRef.current.setSelectionRange(result.nextCursor, result.nextCursor);
      }
    });
  };

  const handleSendChat = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!chatText.trim()) return;
    lastActivityTsRef.current = Date.now();
    isNearBottomRef.current = true;
    setHasNewBelow(false);
    emitTypingStop();
    onSendMessage(
      room.id,
      chatText.trim(),
      chatTag,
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
    setChatFilter('all');
  };

  const handleComposerKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (filteredChatMentions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setChatMentionIdx((prev) => (prev + 1) % filteredChatMentions.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setChatMentionIdx(
          (prev) => (prev - 1 + filteredChatMentions.length) % filteredChatMentions.length
        );
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        handleSelectChatMention(filteredChatMentions[chatMentionIdx] || filteredChatMentions[0]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setChatCursorPos(0);
        return;
      }
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendChat();
    }
  };

  const handleManualSync = async () => {
    if (!onSyncRoom || syncingChat) return;
    setSyncingChat(true);
    try {
      await onSyncRoom(room.id, { skipPlanOverwrite: false });
    } finally {
      setSyncingChat(false);
    }
  };

  return (
    <>
      {/* Collapsed Floating Trigger Button */}
      {!isOpen && (
        <button
          type="button"
          data-testid="collab-floating-chat-trigger"
          onClick={() => setOpen(true)}
          aria-label="Abrir chat del equipo colaborativo"
          className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-40 inline-flex min-h-[46px] items-center gap-2.5 rounded-full bg-[#0F0F0F] pl-4 pr-4 py-2.5 text-xs font-semibold text-white shadow-[0_14px_34px_-8px_rgba(17,18,20,0.45)] hover:bg-[#2E2E2E] transition-all"
        >
          <MessageSquare className="h-4 w-4 text-[#C7FF2E] shrink-0" aria-hidden="true" />
          <span className="whitespace-nowrap">Chat equipo</span>
          {remotePeers.length > 0 && (
            <span className="hidden sm:inline-flex -space-x-1.5">
              {remotePeers.slice(0, 2).map((peer) => (
                <span key={peer.userId} className="inline-flex rounded-full ring-2 ring-[#0F0F0F]">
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
          )}
          {unreadCount > 0 ? (
            <span
              data-testid="collab-floating-chat-unread"
              className="rounded-full bg-[#C7FF2E] px-2 py-0.5 font-mono text-[10px] font-bold text-[#0F0F0F] tabular-nums"
            >
              +{unreadCount}
            </span>
          ) : (
            <span className="rounded-full bg-white/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-white tabular-nums">
              {room.messages.length}
            </span>
          )}
        </button>
      )}

      {/* Open Floating Collapsible Team Chat & History Drawer */}
      {isOpen && (
        <aside
          role="dialog"
          aria-label={`Chat colaborativo de ${room.title}`}
          data-testid="collab-floating-chat-drawer"
          className="fixed bottom-20 right-3 sm:right-4 lg:bottom-6 lg:right-6 z-50 flex w-[min(calc(100vw-1.5rem),420px)] h-[min(74vh,640px)] flex-col overflow-hidden rounded-[26px] border border-[#E5E5E5] bg-[#F4F4F4] shadow-[0_24px_64px_-16px_rgba(15,15,15,0.32)]"
        >
          {/* Drawer Top Bar */}
          <div className="border-b border-[#E5E5E5] bg-white px-4 pt-3 pb-2.5 space-y-2.5 shrink-0">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-[#0F0F0F] shrink-0" aria-hidden="true" />
                  <h3 className="font-display text-sm font-bold text-[#0F0F0F] truncate">
                    {room.title}
                  </h3>
                  {typeof navigator === 'undefined' || navigator.onLine ? (
                    <span
                      title={
                        realtimeStatus === 'connected'
                          ? 'Conectado en tiempo real (WebSocket)'
                          : 'Sincronización en vivo automática'
                      }
                      className="inline-flex items-center gap-1 rounded-full bg-[#F2FFCC] px-2 py-0.5 text-[10px] font-bold text-[#3B5200] shrink-0"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-[#3B5200] animate-pulse" />
                      En vivo
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F4F4F4] px-2 py-0.5 text-[10px] font-bold text-[#808080] shrink-0">
                      Sin conexión
                    </span>
                  )}
                </div>
                <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#808080]">
                  <span>{room.collaboratorIds.length + 1} integrantes</span>
                  {remotePeers.length > 0 && (
                    <span className="font-semibold text-[#0F0F0F]">
                      · {remotePeers.length} en línea
                    </span>
                  )}
                  {realtimeStatus === 'reconnecting' && typeof navigator !== 'undefined' && !navigator.onLine && (
                    <span className="font-semibold text-[#525252]">· Sin conexión</span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {activeTab === 'chat' && (
                  <>
                    <button
                      type="button"
                      aria-label="Buscar mensajes en el chat"
                      onClick={() => {
                        setChatSearchOpen((prev) => !prev);
                        if (chatSearchOpen) setChatSearchQuery('');
                      }}
                      className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                        chatSearchOpen || chatSearchQuery
                          ? 'bg-[#0F0F0F] text-white'
                          : 'text-[#808080] hover:bg-[#F4F4F4] hover:text-[#0F0F0F]'
                      }`}
                    >
                      <Search className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    {onSyncRoom && (
                      <button
                        type="button"
                        aria-label="Sincronizar chat ahora"
                        title="Sincronizar mensajes"
                        disabled={syncingChat}
                        onClick={() => void handleManualSync()}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-[#808080] hover:bg-[#F4F4F4] hover:text-[#0F0F0F] disabled:opacity-50 transition-colors"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${syncingChat ? 'animate-spin' : ''}`}
                          aria-hidden="true"
                        />
                      </button>
                    )}
                  </>
                )}
                <button
                  type="button"
                  data-testid="collab-floating-chat-close"
                  aria-label="Cerrar chat del equipo"
                  onClick={() => setOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F4F4F4] text-[#0F0F0F] hover:bg-[#E5E5E5] transition-colors"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Chat vs Historial Switcher */}
            <div className="grid grid-cols-2 gap-1 rounded-2xl bg-[#F4F4F4] p-1">
              <button
                type="button"
                data-testid="collab-drawer-tab-chat"
                onClick={() => setActiveTab('chat')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                  activeTab === 'chat'
                    ? 'bg-[#0F0F0F] text-white'
                    : 'text-[#525252] hover:text-[#0F0F0F]'
                }`}
              >
                <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Chat</span>
                <span className="font-mono text-[10px] opacity-80 tabular-nums">
                  {room.messages.length}
                </span>
              </button>
              <button
                type="button"
                data-testid="collab-drawer-tab-history"
                onClick={() => setActiveTab('history')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                  activeTab === 'history'
                    ? 'bg-[#0F0F0F] text-white'
                    : 'text-[#525252] hover:text-[#0F0F0F]'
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

            {activeTab === 'chat' && chatSearchOpen && (
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#808080]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={chatSearchQuery}
                  onChange={(e) => setChatSearchQuery(e.target.value)}
                  placeholder="Buscar acuerdos, bloque o autor..."
                  className="w-full rounded-full border border-[#E5E5E5] bg-[#F4F4F4] pl-8 pr-3 py-1.5 text-xs text-[#0F0F0F] focus:border-[#0F0F0F] focus:bg-white focus:outline-none"
                />
              </div>
            )}

            {activeTab === 'chat' && (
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
                          ? 'bg-[#0F0F0F] text-white'
                          : 'bg-[#F4F4F4] text-[#525252] hover:text-[#0F0F0F]'
                      }`}
                    >
                      {opt.id === 'pinned' && <Pin className="h-2.5 w-2.5" aria-hidden="true" />}
                      <span>{opt.label}</span>
                      {count !== null && count > 0 && (
                        <span
                          className={`font-mono text-[9px] tabular-nums ${
                            active ? 'text-[#C7FF2E]' : 'text-[#0F0F0F]'
                          }`}
                        >
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {activeTab === 'history' ? (
            <div className="flex-1 overflow-y-auto p-4">
              <CollabVersionHistoryPanel
                versions={roomVersions}
                currentPlan={room.plan}
                loading={roomVersionsLoading}
                onSaveCheckpoint={(label) =>
                  onSaveVersionCheckpoint
                    ? onSaveVersionCheckpoint(room.id, label)
                    : Promise.resolve()
                }
                onRestoreVersion={(verId) =>
                  onRestoreVersion ? onRestoreVersion(room.id, verId) : Promise.resolve()
                }
              />
            </div>
          ) : (
            <>
              {/* Pinned Agreements Banner */}
              {pinnedMessages.length > 0 && chatFilter !== 'pinned' && (
                <div className="border-b border-[#E5E5E5] bg-[#F2FFCC] px-4 py-2 flex items-start justify-between gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setChatFilter('pinned')}
                    className="flex items-start gap-2 text-left min-w-0 group"
                  >
                    <Pin className="h-3.5 w-3.5 mt-0.5 text-[#3B5200] shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-[#3B5200]">
                        Acuerdo fijado ({pinnedMessages.length})
                      </p>
                      <p className="text-xs font-medium text-[#0F0F0F] truncate group-hover:underline">
                        {pinnedMessages[pinnedMessages.length - 1].text}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setChatFilter('pinned')}
                    className="text-[10px] font-bold text-[#0F0F0F] hover:underline shrink-0 pt-0.5"
                  >
                    Ver
                  </button>
                </div>
              )}

              {/* Messages Stream */}
              <div className="relative flex-1 min-h-0 flex flex-col">
                <div
                  ref={chatStreamRef}
                  onScroll={(e) => {
                    const el = e.currentTarget;
                    const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
                    const near = dist <= 96;
                    isNearBottomRef.current = near;
                    if (near && hasNewBelow) setHasNewBelow(false);
                  }}
                  className="flex-1 overflow-y-auto p-3.5 space-y-3"
                >
                  {filteredMessages.length === 0 ? (
                    <div className="py-10 text-center space-y-2">
                      <p className="text-xs font-medium text-[#525252]">
                        {room.messages.length === 0
                          ? 'Escribe el primer mensaje para coordinar esta planificación con tu equipo.'
                          : 'No hay mensajes que coincidan con este filtro.'}
                      </p>
                      {room.messages.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setChatFilter('all');
                            setChatSearchQuery('');
                          }}
                          className="rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#0F0F0F] border border-[#E5E5E5]"
                        >
                          Mostrar todos
                        </button>
                      )}
                    </div>
                  ) : (
                    filteredMessages.map((msg) => {
                      const isMine = msg.senderId === profile.id;
                      const isPending = msg.id.startsWith('tmp-');
                      const reactionEntries = Object.entries(msg.reactions || {}).filter(
                        ([, ids]) => Array.isArray(ids) && ids.length > 0
                      );
                      const canJumpToField = Boolean(
                        onJumpToSection &&
                          msg.sectionTag &&
                          JUMPABLE_SECTIONS.has(msg.sectionTag.toLowerCase())
                      );

                      return (
                        <div
                          key={msg.id}
                          data-testid="collab-chat-message"
                          className={`group flex items-end gap-2 ${isMine ? 'flex-row-reverse' : ''} ${
                            isPending ? 'opacity-80' : ''
                          }`}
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
                                  ? 'bg-[#0F0F0F] text-white'
                                  : 'bg-white text-[#0F0F0F] border border-[#E5E5E5]'
                              } ${msg.isPinned ? 'ring-2 ring-[#C7FF2E]' : ''}`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span
                                    className={`text-[10px] font-bold ${
                                      isMine ? 'text-[#C7FF2E]' : 'text-[#525252]'
                                    }`}
                                  >
                                    {isMine ? 'Tú' : getDisplayFirstName(msg.senderName)}
                                  </span>
                                  {msg.sectionTag && (
                                    <button
                                      type="button"
                                      disabled={!canJumpToField}
                                      onClick={() => canJumpToField && onJumpToSection?.(msg.sectionTag!)}
                                      title={
                                        canJumpToField
                                          ? `Ir al bloque ${msg.sectionTag} en el planificador`
                                          : msg.sectionTag
                                      }
                                      className={`rounded-full px-2 py-0.5 text-[9px] font-bold transition-colors ${
                                        isMine
                                          ? 'bg-white/15 text-[#C7FF2E] hover:bg-white/25'
                                          : 'bg-[#F4F4F4] text-[#0F0F0F] hover:bg-[#C7FF2E] hover:text-[#0F0F0F]'
                                      }`}
                                    >
                                      #{msg.sectionTag}
                                    </button>
                                  )}
                                  {msg.isPinned && (
                                    <Pin
                                      className={`h-3 w-3 shrink-0 ${
                                        isMine ? 'text-[#C7FF2E]' : 'text-[#3B5200]'
                                      }`}
                                      aria-label="Acuerdo fijado"
                                    />
                                  )}
                                </div>
                                <span
                                  className={`text-[10px] shrink-0 ${
                                    isMine ? 'text-white/60' : 'text-[#808080]'
                                  }`}
                                >
                                  {isPending ? 'Enviando...' : msg.createdAt}
                                </span>
                              </div>

                              {msg.replyToSnippet && (
                                <div
                                  className={`mb-1.5 rounded-xl border-l-2 px-2.5 py-1 text-[11px] ${
                                    isMine
                                      ? 'border-[#C7FF2E] bg-white/10 text-white/80'
                                      : 'border-[#0F0F0F] bg-[#F4F4F4] text-[#525252]'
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

                              {reactionEntries.length > 0 && (
                                <div className="mt-2 flex flex-wrap gap-1">
                                  {reactionEntries.map(([emoji, userIds]) => {
                                    const reacted = userIds.includes(profile.id);
                                    return (
                                      <button
                                        key={emoji}
                                        type="button"
                                        disabled={!onToggleReactMessage || isPending}
                                        onClick={() =>
                                          onToggleReactMessage?.(
                                            room.id,
                                            msg.id,
                                            emoji as CollabReactionEmoji
                                          )
                                        }
                                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                                          reacted
                                            ? 'bg-[#C7FF2E] text-[#0F0F0F]'
                                            : isMine
                                            ? 'bg-white/15 text-white hover:bg-white/25'
                                            : 'bg-[#F4F4F4] text-[#2E2E2E] hover:bg-[#E5E5E5]'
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

                            {!isPending && (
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
                                  className="inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-medium text-[#808080] hover:bg-white hover:text-[#0F0F0F] transition-colors"
                                >
                                  <Reply className="h-3 w-3" aria-hidden="true" />
                                  <span>Responder</span>
                                </button>

                                {onTogglePinMessage && (
                                  <button
                                    type="button"
                                    aria-label={msg.isPinned ? 'Desfijar acuerdo' : 'Fijar acuerdo'}
                                    onClick={() => onTogglePinMessage(room.id, msg.id)}
                                    className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-medium transition-colors ${
                                      msg.isPinned
                                        ? 'bg-[#F2FFCC] text-[#3B5200]'
                                        : 'text-[#808080] hover:bg-white hover:text-[#0F0F0F]'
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
                                        onClick={() => onToggleReactMessage(room.id, msg.id, emoji)}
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
                                    onClick={() => onDeleteMessage(room.id, msg.id)}
                                    className="inline-flex items-center rounded-full p-1 text-[#808080] hover:bg-[#FCEEEC] hover:text-[#B84A47] transition-colors"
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

                {hasNewBelow && (
                  <button
                    type="button"
                    onClick={() => scrollToBottom(true)}
                    className="absolute bottom-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 rounded-full bg-[#0F0F0F] px-3.5 py-1.5 text-[11px] font-bold text-[#C7FF2E] shadow-lg hover:bg-[#2E2E2E] transition-all"
                  >
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Nuevos mensajes</span>
                  </button>
                )}
              </div>

              {/* Composer */}
              <form
                onSubmit={handleSendChat}
                className="border-t border-[#E5E5E5] bg-white p-3 space-y-2 shrink-0"
              >
                {replyingTo && (
                  <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#F4F4F4] border-l-2 border-[#0F0F0F] px-3 py-1.5 text-[11px]">
                    <div className="min-w-0">
                      <p className="font-bold text-[#0F0F0F]">
                        Respondiendo a {getDisplayFirstName(replyingTo.senderName)}
                      </p>
                      <p className="text-[#808080] truncate">{replyingTo.text}</p>
                    </div>
                    <button
                      type="button"
                      aria-label="Cancelar respuesta"
                      onClick={() => setReplyingTo(null)}
                      className="rounded-full p-1 text-[#808080] hover:bg-black/5 hover:text-[#0F0F0F] shrink-0"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-1">
                  {CHAT_SECTIONS.map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setChatTag(sec)}
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold transition-colors ${
                        chatTag === sec
                          ? 'bg-[#C7FF2E] text-[#0F0F0F]'
                          : 'bg-[#F4F4F4] text-[#808080] hover:text-[#0F0F0F]'
                      }`}
                    >
                      {sec}
                    </button>
                  ))}
                </div>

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
                        className="rounded-full border border-[#E5E5E5] bg-[#FAFAFA] px-2.5 py-0.5 text-[10px] text-[#525252] hover:border-[#0F0F0F] hover:text-[#0F0F0F] transition-colors"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                )}

                {typingLabel && (
                  <p
                    data-testid="collab-typing-indicator"
                    className="text-[11px] font-medium text-[#3B5200]"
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
                  <label htmlFor="collab-floating-chat-input" className="sr-only">
                    Mensaje al equipo
                  </label>
                  <textarea
                    ref={chatInputRef}
                    id="collab-floating-chat-input"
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
                    placeholder="Escribe un acuerdo o @colega... (Enter envía)"
                    className="flex-1 resize-none rounded-2xl border border-[#E5E5E5] bg-[#F4F4F4] px-3.5 py-2.5 text-xs text-[#0F0F0F] focus:border-[#0F0F0F] focus:bg-white focus:outline-none max-h-24"
                  />
                  <button
                    type="submit"
                    aria-label="Enviar mensaje"
                    disabled={!chatText.trim()}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0F0F0F] text-white hover:bg-[#2E2E2E] disabled:opacity-40 transition-colors"
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </form>
            </>
          )}
        </aside>
      )}
    </>
  );
};
