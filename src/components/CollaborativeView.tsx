import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  FolderPlus,
  MessageSquare,
  Pin,
  Plus,
  RefreshCw,
  Reply,
  Search,
  Send,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  CollabChatMessage,
  CollabReactionEmoji,
  CollabRoom,
  FriendConnection,
  InstitutionalBranding,
  LessonPlan,
  TeacherProfile,
} from '../types';
import { exportPlanToPDF } from '../utils/exporters';
import {
  ALLOWED_COLLAB_REACTIONS,
  filterCollabMessages,
  getDisplayFirstName,
} from '../utils/socialLogic';
import { UserAvatar } from './UserAvatar';

interface CollaborativeViewProps {
  profile: TeacherProfile;
  friends: FriendConnection[];
  rooms: CollabRoom[];
  activeRoomId: string;
  institutionalBranding?: InstitutionalBranding;
  onSelectRoom: (roomId: string) => void;
  onCreateRoom: (title: string, collaboratorIds: string[]) => void;
  onUpdateRoomPlan: (roomId: string, updatedPlan: LessonPlan, sectionChanged: string) => void;
  onToggleRoomMember: (roomId: string, friendId: string) => void;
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
  onSaveCopyToLibrary: (plan: LessonPlan) => void;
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
  inicio: 'collab-inicio',
  desarrollo: 'collab-desarrollo',
  cierre: 'collab-cierre',
  evaluacion: 'collab-eval',
  evaluación: 'collab-eval',
};

export const CollaborativeView: React.FC<CollaborativeViewProps> = ({
  profile,
  friends,
  rooms,
  activeRoomId,
  institutionalBranding,
  onSelectRoom,
  onCreateRoom,
  onUpdateRoomPlan,
  onToggleRoomMember,
  onSendMessage,
  onTogglePinMessage,
  onToggleReactMessage,
  onDeleteMessage,
  onSyncRoom,
  onSaveCopyToLibrary,
}) => {
  const [showNewRoom, setShowNewRoom] = useState(false);
  const [newRoomTitle, setNewRoomTitle] = useState('');
  const [selectedFriends, setSelectedFriends] = useState<string[]>([]);
  const [newRoomError, setNewRoomError] = useState('');

  const [chatText, setChatText] = useState('');
  const [chatTag, setChatTag] = useState<string>('General');
  const [chatFilter, setChatFilter] = useState<string>('all');
  const [chatSearchOpen, setChatSearchOpen] = useState(false);
  const [chatSearchQuery, setChatSearchQuery] = useState('');
  const [replyingTo, setReplyingTo] = useState<CollabChatMessage | null>(null);
  const [syncingChat, setSyncingChat] = useState(false);
  const [highlightedField, setHighlightedField] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState(false);
  const [showMembersPicker, setShowMembersPicker] = useState(false);

  const chatStreamRef = useRef<HTMLDivElement | null>(null);
  const chatInputRef = useRef<HTMLTextAreaElement | null>(null);
  const isEditingPlanRef = useRef(false);
  const prevMsgCountRef = useRef(0);

  const connectedFriends = useMemo(
    () => friends.filter((f) => f.status === 'connected'),
    [friends]
  );

  const activeRoom = useMemo(
    () => rooms.find((r) => r.id === activeRoomId) ?? rooms[0] ?? null,
    [rooms, activeRoomId]
  );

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

  // Reset reply & filter when switching rooms
  useEffect(() => {
    setReplyingTo(null);
    setChatFilter('all');
    setChatSearchQuery('');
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

  // Lightweight polling to keep collaborative room messages in sync across devices
  useEffect(() => {
    if (!activeRoom || !onSyncRoom || activeRoom.id.startsWith('room-')) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void onSyncRoom(activeRoom.id, { skipPlanOverwrite: isEditingPlanRef.current });
      }
    }, 4500);
    return () => window.clearInterval(interval);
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
    const el = document.getElementById(fieldId);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.focus();
    setHighlightedField(fieldId);
    window.setTimeout(() => {
      setHighlightedField((curr) => (curr === fieldId ? null : curr));
    }, 1800);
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

  const submitChatMessage = () => {
    if (!activeRoom || !chatText.trim()) return;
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

  const handleComposerKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submitChatMessage();
    }
  };

  const handlePlanChange = (field: keyof LessonPlan, value: string, label: string) => {
    if (!activeRoom) return;
    onUpdateRoomPlan(activeRoom.id, { ...activeRoom.plan, [field]: value }, label);
  };

  const handleSaveCopy = () => {
    if (!activeRoom) return;
    onSaveCopyToLibrary(activeRoom.plan);
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 2000);
  };

  const fieldRingClass = (fieldId: string) =>
    highlightedField === fieldId
      ? 'ring-2 ring-[#E8EE63] border-[#111214] bg-white'
      : 'border-[#E5E7EB] bg-[#F6F7F9] focus:border-[#111214] focus:bg-white';

  return (
    <div className="space-y-5">
      {/* Top Room Selector Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {rooms.map((room) => {
            const active = activeRoom?.id === room.id;
            return (
              <button
                key={room.id}
                type="button"
                onClick={() => onSelectRoom(room.id)}
                className={`inline-flex min-h-[42px] items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#111214] text-white'
                    : 'bg-[#F4F5F7] text-[#374151] hover:bg-[#E8EAEE]'
                }`}
              >
                <span className="truncate max-w-[200px]">{room.title}</span>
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
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#E8EE63] px-4 py-2 text-xs font-bold text-[#111214] hover:bg-[#dfe651] transition-colors"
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
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
          {/* LEFT: Collaborative Plan Editor */}
          <section className="lg:col-span-7 rounded-[30px] border border-[#ECEEF2] bg-white p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F2F5] pb-4">
              <div className="space-y-0.5 min-w-0">
                <h2 className="font-display text-lg font-bold text-[#111214] truncate">
                  {activeRoom.title}
                </h2>
                <p className="text-xs text-[#6B7280]">
                  {activeRoom.lastActivity} · {activeRoom.updatedAt}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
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
              <div className="rounded-2xl bg-[#F6F7F9] p-3.5 flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-[#525866]">Integrantes:</span>
                <span className="rounded-full bg-[#111214] px-3 py-1 text-[11px] font-semibold text-white">
                  Tú ({profile.avatarInitials})
                </span>
                {connectedFriends.map((f) => {
                  const inRoom = activeRoom.collaboratorIds.includes(f.id);
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => onToggleRoomMember(activeRoom.id, f.id)}
                      className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                        inRoom
                          ? 'bg-[#E8EE63] text-[#111214]'
                          : 'bg-white text-[#6B7280] border border-[#E5E7EB]'
                      }`}
                    >
                      {inRoom ? '✓ ' : '+ '}
                      {getDisplayFirstName(f.name)}
                    </button>
                  );
                })}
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
                <div>
                  <label htmlFor="collab-title" className="block text-xs font-semibold text-[#4B5563]">
                    Título de la planificación
                  </label>
                  <input
                    id="collab-title"
                    type="text"
                    value={activeRoom.plan.title}
                    onChange={(e) => handlePlanChange('title', e.target.value, 'Título')}
                    className="mt-1 w-full rounded-2xl border border-[#E5E7EB] bg-[#F6F7F9] px-3.5 py-2.5 text-sm font-medium text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="collab-unidad" className="block text-xs font-semibold text-[#4B5563]">
                    Nivel y Unidad
                  </label>
                  <input
                    id="collab-unidad"
                    type="text"
                    value={activeRoom.plan.unidad}
                    onChange={(e) => handlePlanChange('unidad', e.target.value, 'Unidad')}
                    className="mt-1 w-full rounded-2xl border border-[#E5E7EB] bg-[#F6F7F9] px-3.5 py-2.5 text-sm text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="collab-obj" className="block text-xs font-semibold text-[#4B5563]">
                  Objetivo de la clase
                </label>
                <textarea
                  id="collab-obj"
                  rows={2}
                  value={activeRoom.plan.objetivoClase}
                  onChange={(e) => handlePlanChange('objetivoClase', e.target.value, 'Objetivo')}
                  className="mt-1 w-full rounded-2xl border border-[#E5E7EB] bg-[#F6F7F9] px-3.5 py-2.5 text-sm text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="collab-inicio" className="block text-xs font-semibold text-[#4B5563]">
                    Inicio
                  </label>
                  <textarea
                    id="collab-inicio"
                    rows={3}
                    value={activeRoom.plan.inicio}
                    onChange={(e) => handlePlanChange('inicio', e.target.value, 'Inicio')}
                    className={`mt-1 w-full rounded-2xl border px-3.5 py-2.5 text-xs leading-relaxed text-[#111214] focus:outline-none transition-all ${fieldRingClass('collab-inicio')}`}
                  />
                </div>
                <div>
                  <label htmlFor="collab-cierre" className="block text-xs font-semibold text-[#4B5563]">
                    Cierre
                  </label>
                  <textarea
                    id="collab-cierre"
                    rows={3}
                    value={activeRoom.plan.cierre}
                    onChange={(e) => handlePlanChange('cierre', e.target.value, 'Cierre')}
                    className={`mt-1 w-full rounded-2xl border px-3.5 py-2.5 text-xs leading-relaxed text-[#111214] focus:outline-none transition-all ${fieldRingClass('collab-cierre')}`}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="collab-desarrollo" className="block text-xs font-semibold text-[#4B5563]">
                  Desarrollo
                </label>
                <textarea
                  id="collab-desarrollo"
                  rows={4}
                  value={activeRoom.plan.desarrollo}
                  onChange={(e) => handlePlanChange('desarrollo', e.target.value, 'Desarrollo')}
                  className={`mt-1 w-full rounded-2xl border px-3.5 py-2.5 text-xs leading-relaxed text-[#111214] focus:outline-none transition-all ${fieldRingClass('collab-desarrollo')}`}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="collab-eval" className="block text-xs font-semibold text-[#4B5563]">
                    Evaluación
                  </label>
                  <textarea
                    id="collab-eval"
                    rows={2}
                    value={activeRoom.plan.evaluacion}
                    onChange={(e) => handlePlanChange('evaluacion', e.target.value, 'Evaluación')}
                    className={`mt-1 w-full rounded-2xl border px-3.5 py-2.5 text-xs text-[#111214] focus:outline-none transition-all ${fieldRingClass('collab-eval')}`}
                  />
                </div>
                <div>
                  <label htmlFor="collab-dua" className="block text-xs font-semibold text-[#4B5563]">
                    Inclusión / DUA
                  </label>
                  <textarea
                    id="collab-dua"
                    rows={2}
                    value={activeRoom.plan.adaptacionesDUA}
                    onChange={(e) => handlePlanChange('adaptacionesDUA', e.target.value, 'DUA')}
                    className="mt-1 w-full rounded-2xl border border-[#E5E7EB] bg-[#F6F7F9] px-3.5 py-2.5 text-xs text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* RIGHT: Upgraded Team Chat Pane */}
          <aside className="lg:col-span-5 flex flex-col rounded-[30px] bg-[#F6F7F9] border border-[#ECEEF2] overflow-hidden lg:sticky lg:top-20">
            {/* Chat Header */}
            <div className="border-b border-[#E6E8EE] bg-white px-4 py-3.5 space-y-2.5">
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

                          <p className="leading-relaxed whitespace-pre-line break-words">{msg.text}</p>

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

              <div className="flex items-end gap-2">
                <label htmlFor="collab-chat-input" className="sr-only">
                  Mensaje al equipo
                </label>
                <textarea
                  ref={chatInputRef}
                  id="collab-chat-input"
                  rows={1}
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  onKeyDown={handleComposerKeyDown}
                  placeholder="Escribe un acuerdo o sugerencia... (Enter envía)"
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
          </aside>
        </div>
      )}
    </div>
  );
};
