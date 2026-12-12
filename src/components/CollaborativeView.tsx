import React, { useMemo, useState } from 'react';
import {
  Check,
  Download,
  FolderPlus,
  MessageSquare,
  Plus,
  Send,
  Users,
} from 'lucide-react';
import {
  CollabRoom,
  FriendConnection,
  LessonPlan,
  TeacherProfile,
} from '../types';
import { exportPlanToPDF } from '../utils/exporters';

interface CollaborativeViewProps {
  profile: TeacherProfile;
  friends: FriendConnection[];
  rooms: CollabRoom[];
  activeRoomId: string;
  onSelectRoom: (roomId: string) => void;
  onCreateRoom: (title: string, collaboratorIds: string[]) => void;
  onUpdateRoomPlan: (roomId: string, updatedPlan: LessonPlan, sectionChanged: string) => void;
  onToggleRoomMember: (roomId: string, friendId: string) => void;
  onSendMessage: (roomId: string, text: string, sectionTag?: string) => void;
  onSaveCopyToLibrary: (plan: LessonPlan) => void;
}

const CHAT_SECTIONS = ['General', 'Inicio', 'Desarrollo', 'Cierre', 'Evaluación'];

export const CollaborativeView: React.FC<CollaborativeViewProps> = ({
  profile,
  friends,
  rooms,
  activeRoomId,
  onSelectRoom,
  onCreateRoom,
  onUpdateRoomPlan,
  onToggleRoomMember,
  onSendMessage,
  onSaveCopyToLibrary,
}) => {
  const [showNewRoom, setShowNewRoom] = useState(false);
  const [newRoomTitle, setNewRoomTitle] = useState('');
  const [selectedFriends, setSelectedFriends] = useState<string[]>([]);
  const [newRoomError, setNewRoomError] = useState('');

  const [chatText, setChatText] = useState('');
  const [chatTag, setChatTag] = useState('General');
  const [savedToast, setSavedToast] = useState(false);
  const [showMembersPicker, setShowMembersPicker] = useState(false);

  const connectedFriends = useMemo(
    () => friends.filter((f) => f.status === 'connected'),
    [friends]
  );

  const activeRoom = useMemo(
    () => rooms.find((r) => r.id === activeRoomId) ?? rooms[0] ?? null,
    [rooms, activeRoomId]
  );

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

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoom || !chatText.trim()) return;
    onSendMessage(activeRoom.id, chatText.trim(), chatTag === 'General' ? undefined : chatTag);
    setChatText('');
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
                {connectedFriends.map((f) => {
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
                      {f.name.split(' ')[0]}
                    </button>
                  );
                })}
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
            Crea una sala para redactar una planificación en conjunto con colegas de tu red y coordinar ajustes en el chat.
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

      {/* Main Split Workspace: Collaborative Plan Editor (7 cols) + Team Chat (5 cols) */}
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
                  onClick={() => exportPlanToPDF(activeRoom.plan)}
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
                      {f.name.split(' ')[0]}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Shared Notepad Fields */}
            <div className="space-y-4">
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
                    className="mt-1 w-full rounded-2xl border border-[#E5E7EB] bg-[#F6F7F9] px-3.5 py-2.5 text-xs leading-relaxed text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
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
                    className="mt-1 w-full rounded-2xl border border-[#E5E7EB] bg-[#F6F7F9] px-3.5 py-2.5 text-xs leading-relaxed text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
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
                  className="mt-1 w-full rounded-2xl border border-[#E5E7EB] bg-[#F6F7F9] px-3.5 py-2.5 text-xs leading-relaxed text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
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
                    className="mt-1 w-full rounded-2xl border border-[#E5E7EB] bg-[#F6F7F9] px-3.5 py-2.5 text-xs text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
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

          {/* RIGHT: Team Chat Pane */}
          <aside className="lg:col-span-5 flex flex-col rounded-[30px] bg-[#F6F7F9] border border-[#ECEEF2] overflow-hidden lg:sticky lg:top-20">
            <div className="flex items-center justify-between border-b border-[#E6E8EE] bg-white px-5 py-4">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-[#111214]" aria-hidden="true" />
                <h3 className="font-display text-sm font-bold text-[#111214]">Chat del equipo</h3>
              </div>
              <span className="text-xs text-[#6B7280] tabular-nums">
                {activeRoom.messages.length} mensajes
              </span>
            </div>

            {/* Messages Stream */}
            <div className="flex-1 max-h-[420px] overflow-y-auto p-4 space-y-3">
              {activeRoom.messages.length === 0 ? (
                <p className="py-10 text-center text-xs text-[#6B7280]">
                  Escribe el primer mensaje para coordinar esta planificación.
                </p>
              ) : (
                activeRoom.messages.map((msg) => {
                  const isMine = msg.senderId === profile.id;
                  return (
                    <div
                      key={msg.id}
                      className={`flex items-end gap-2 ${isMine ? 'flex-row-reverse' : ''}`}
                    >
                      <span
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold"
                        style={{
                          backgroundColor: msg.senderColor,
                          color:
                            msg.senderColor === '#7CD4FA' ||
                            msg.senderColor === '#85E8A8' ||
                            msg.senderColor === '#E8EE63'
                              ? '#111214'
                              : '#FFFFFF',
                        }}
                      >
                        {msg.senderInitials}
                      </span>
                      <div
                        className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs ${
                          isMine
                            ? 'bg-[#111214] text-white'
                            : 'bg-white text-[#111214] border border-[#ECEEF2]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3 mb-0.5">
                          <span
                            className={`text-[10px] font-bold ${
                              isMine ? 'text-[#E8EE63]' : 'text-[#525866]'
                            }`}
                          >
                            {isMine ? 'Tú' : msg.senderName.split(' ')[0]}
                            {msg.sectionTag ? ` · ${msg.sectionTag}` : ''}
                          </span>
                          <span
                            className={`text-[10px] ${
                              isMine ? 'text-white/60' : 'text-[#8E929B]'
                            }`}
                          >
                            {msg.createdAt}
                          </span>
                        </div>
                        <p className="leading-relaxed">{msg.text}</p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Section Tag + Composer */}
            <form
              onSubmit={handleSendChat}
              className="border-t border-[#E6E8EE] bg-white p-3.5 space-y-2.5"
            >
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
              <div className="flex items-center gap-2">
                <label htmlFor="collab-chat-input" className="sr-only">
                  Mensaje al equipo
                </label>
                <input
                  id="collab-chat-input"
                  type="text"
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  placeholder="Escribe un acuerdo o sugerencia..."
                  className="flex-1 rounded-full border border-[#E5E7EB] bg-[#F6F7F9] px-4 py-2.5 text-xs text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  aria-label="Enviar mensaje"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#111214] text-white hover:bg-[#26282E]"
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
