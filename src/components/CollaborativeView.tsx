import React, { useMemo, useState } from 'react';
import {
  Check,
  Plus,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  AnnualUnit,
  CollabInvitation,
  CollabPlanVersion,
  CollabPresenceMember,
  CollabReactionEmoji,
  CollabRoom,
  CollabSectionComment,
  CollabSectionKey,
  Course,
  FriendConnection,
  InstitutionalBranding,
  LessonPlan,
  PlanTemplate,
  RealtimeConnectionState,
  SubscriptionTier,
  TeacherProfile,
  UserRoleMode,
} from '../types';
import { getDisplayFirstName } from '../utils/socialLogic';
import { PlannerView } from './PlannerView';
import { UserAvatar } from './UserAvatar';
import { TacticalBoardIllustration } from './TacticalIllustrations';

interface CollaborativeViewProps {
  profile: TeacherProfile;
  friends: FriendConnection[];
  rooms: CollabRoom[];
  activeRoomId: string;
  courses?: Course[];
  annualUnits?: AnnualUnit[];
  templates?: PlanTemplate[];
  roleMode?: UserRoleMode;
  subscriptionTier?: SubscriptionTier;
  canCreateRoom?: boolean;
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
  onDeleteRoom?: (roomId: string) => Promise<void> | void;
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
  onSavePlan?: (plan: LessonPlan) => void;
  onCreateNewPlan?: (templateId?: string) => void;
  onSaveTemplate?: (template: PlanTemplate) => void;
  onOpenCurriculumSearch?: () => void;
  onOpenPricing?: () => void;
  onLaunchLiveCourtMode?: (plan: LessonPlan) => void;
  onNotify?: (tone: 'success' | 'info' | 'error', message: string) => void;
}

export const CollaborativeView: React.FC<CollaborativeViewProps> = ({
  profile,
  friends,
  rooms,
  activeRoomId,
  courses = [],
  annualUnits = [],
  templates = [],
  roleMode = 'docente',
  subscriptionTier = 'pro',
  canCreateRoom = true,
  institutionalBranding,
  pendingCollabInvites = [],
  outgoingCollabInvites = [],
  roomPresence = [],
  realtimeStatus = 'connecting',
  roomVersions = [],
  roomVersionsLoading = false,
  roomSectionComments = [],
  focusSectionSignal = null,
  onClearFocusSectionSignal,
  onSelectRoom,
  onCreateRoom,
  onDeleteRoom,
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
  onSavePlan,
  onCreateNewPlan,
  onSaveTemplate,
  onOpenCurriculumSearch,
  onOpenPricing,
  onLaunchLiveCourtMode,
  onNotify,
}) => {
  const activeRoom = useMemo(
    () => rooms.find((r) => r.id === activeRoomId) ?? rooms[0] ?? null,
    [rooms, activeRoomId]
  );

  const [showNewRoom, setShowNewRoom] = useState(false);
  const [newRoomTitle, setNewRoomTitle] = useState('');
  const [newRoomFriends, setNewRoomFriends] = useState<string[]>([]);
  const [respondingInviteId, setRespondingInviteId] = useState<string | null>(null);
  const [confirmDeleteRoomId, setConfirmDeleteRoomId] = useState<string | null>(null);
  const [deletingRoom, setDeletingRoom] = useState(false);

  const isActiveRoomOwner = Boolean(
    activeRoom && (!activeRoom.ownerId || activeRoom.ownerId === profile.id)
  );

  const handleOpenNewRoomForm = () => {
    if (!canCreateRoom) {
      onNotify?.('info', 'Crear salas nuevas requiere Plan Plus o Pro. Puedes seguir editando salas donde fuiste invitado.');
      onOpenPricing?.();
      return;
    }
    setShowNewRoom((v) => !v);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoomTitle.trim()) return;
    onCreateRoom(newRoomTitle.trim(), newRoomFriends);
    setNewRoomTitle('');
    setNewRoomFriends([]);
    setShowNewRoom(false);
  };

  const handleConfirmDeleteRoom = async (roomId: string) => {
    if (!onDeleteRoom) return;
    setDeletingRoom(true);
    try {
      await onDeleteRoom(roomId);
      setConfirmDeleteRoomId(null);
    } finally {
      setDeletingRoom(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Incoming collaboration invitations */}
      {pendingCollabInvites.length > 0 && onRespondCollabInvite && (
        <div className="bg-[#F2FFCC]/55 border border-[#C7FF2E] rounded-[20px] p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#0F0F0F]">
              <Users className="w-4 h-4 text-[#3B5200]" aria-hidden="true" />
              <span>
                {pendingCollabInvites.length === 1
                  ? 'Tienes 1 invitación para colaborar en tiempo real'
                  : `Tienes ${pendingCollabInvites.length} invitaciones para colaborar en tiempo real`}
              </span>
            </div>
            <span className="text-xs text-[#3B5200] font-medium hidden sm:inline">
              Al aceptar se abre la planificación compartida
            </span>
          </div>
          <div className="space-y-2">
            {pendingCollabInvites.map((inv) => {
              const busy = respondingInviteId === inv.id;
              return (
                <div
                  key={inv.id}
                  className="bg-white border border-[#E5E5E5] rounded-2xl px-3.5 py-3 flex flex-wrap items-center justify-between gap-3"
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
                      <p className="text-sm font-semibold text-[#0F0F0F] truncate">
                        {inv.roomTitle}
                      </p>
                      <p className="text-xs text-[#525252] truncate">
                        <span className="font-semibold text-[#0F0F0F]">{inv.inviterName}</span> te
                        invitó a editar esta planificación juntos
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setRespondingInviteId(inv.id);
                        try {
                          await onRespondCollabInvite(inv.id, 'accept', { openRoom: true });
                        } finally {
                          setRespondingInviteId(null);
                        }
                      }}
                      className="inline-flex min-h-[44px] items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-[#0F0F0F] text-[#C7FF2E] hover:bg-[#2E2E2E] disabled:opacity-50 transition-colors whitespace-nowrap"
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      Aceptar y abrir
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setRespondingInviteId(inv.id);
                        try {
                          await onRespondCollabInvite(inv.id, 'decline');
                        } finally {
                          setRespondingInviteId(null);
                        }
                      }}
                      className="inline-flex min-h-[44px] items-center gap-1 px-3.5 py-2 rounded-full text-xs font-semibold bg-[#F4F4F4] text-[#2E2E2E] hover:bg-[#E5E5E5] disabled:opacity-50 transition-colors whitespace-nowrap"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                      Rechazar
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Compact Room Selector Bar */}
      <div className="bg-white border border-[#E5E5E5] rounded-[20px] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap min-w-0">
          <div className="flex items-center gap-2.5 mr-1">
            <div className="w-9 h-9 rounded-xl bg-[#0F0F0F] text-[#C7FF2E] flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="leading-tight">
              <h1 className="font-display text-sm font-bold text-[#0F0F0F]">Salas colaborativas</h1>
              <p className="text-xs text-[#525252]">
                Mismo planificador + IA + chat emergente en equipo
              </p>
            </div>
          </div>

          {rooms.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {rooms.map((room) => {
                const isSelected = activeRoom?.id === room.id;
                return (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => {
                      setConfirmDeleteRoomId(null);
                      onSelectRoom(room.id);
                    }}
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'bg-[#0F0F0F] text-[#C7FF2E] shadow-xs'
                        : 'bg-[#F4F4F4] text-[#2E2E2E] hover:bg-[#E5E5E5]'
                    }`}
                  >
                    {room.title}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {activeRoom && isActiveRoomOwner && onDeleteRoom && (
            confirmDeleteRoomId === activeRoom.id ? (
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FCEEEC] px-2.5 py-1">
                <span className="text-[11px] font-semibold text-[#B84A47]">¿Eliminar sala?</span>
                <button
                  type="button"
                  disabled={deletingRoom}
                  onClick={() => void handleConfirmDeleteRoom(activeRoom.id)}
                  className="rounded-full bg-[#B84A47] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#9E3C3A] disabled:opacity-50"
                >
                  {deletingRoom ? 'Eliminando...' : 'Sí'}
                </button>
                <button
                  type="button"
                  disabled={deletingRoom}
                  onClick={() => setConfirmDeleteRoomId(null)}
                  className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#525252]"
                >
                  No
                </button>
              </div>
            ) : (
              <button
                type="button"
                title="Eliminar esta sala colaborativa"
                aria-label="Eliminar esta sala colaborativa"
                onClick={() => setConfirmDeleteRoomId(activeRoom.id)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#F4F4F4] text-[#808080] hover:bg-[#FCEEEC] hover:text-[#B84A47] transition-colors"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            )
          )}
          <button
            type="button"
            onClick={handleOpenNewRoomForm}
            className="inline-flex min-h-[44px] items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-[#C7FF2E] text-[#0F0F0F] hover:bg-[#B8F01D] transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Nueva sala
          </button>
        </div>
      </div>

      {/* Inline New Room Creation Form */}
      {showNewRoom && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-[#0F0F0F]/20 rounded-[20px] p-4 sm:p-5 space-y-3.5 shadow-[0_6px_24px_rgba(15,15,15,0.05)]"
        >
          <div className="flex items-center justify-between">
            <p className="font-display text-sm font-bold text-[#0F0F0F]">
              Crear nueva sala de planificación compartida
            </p>
            <button
              type="button"
              onClick={() => setShowNewRoom(false)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#808080] hover:text-[#0F0F0F] hover:bg-[#F4F4F4]"
              aria-label="Cerrar formulario de nueva sala"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              type="text"
              value={newRoomTitle}
              onChange={(e) => setNewRoomTitle(e.target.value)}
              placeholder="Ej: Unidad Baloncesto 7° Básico (Equipo EFI)"
              className="min-h-[44px] border border-[#E5E5E5] bg-[#FAFAFA] rounded-xl px-3.5 py-2.5 text-sm text-[#0F0F0F] focus:outline-none focus:border-[#0F0F0F] focus:bg-white"
              required
            />
            <div className="flex flex-wrap items-center gap-1.5">
              {friends.length === 0 ? (
                <span className="text-xs text-[#525252]">
                  Agrega colegas en Comunidad para invitarlos desde aquí.
                </span>
              ) : (
                friends.map((f) => {
                  const selected = newRoomFriends.includes(f.id);
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() =>
                        setNewRoomFriends((prev) =>
                          prev.includes(f.id)
                            ? prev.filter((id) => id !== f.id)
                            : [...prev, f.id]
                        )
                      }
                      className={`inline-flex min-h-[38px] items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                        selected
                          ? 'bg-[#0F0F0F] text-[#C7FF2E] border-[#0F0F0F]'
                          : 'bg-white text-[#2E2E2E] border-[#E5E5E5] hover:border-[#0F0F0F]'
                      }`}
                    >
                      <UserAvatar
                        name={f.name}
                        initials={f.avatarInitials}
                        color={f.avatarColor}
                        avatarUrl={f.avatarUrl}
                        size="xs"
                      />
                      {getDisplayFirstName(f.name)}
                    </button>
                  );
                })
              )}
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewRoom(false)}
              className="min-h-[44px] px-4 py-2 rounded-full text-xs font-semibold text-[#525252] hover:bg-[#F4F4F4]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2 rounded-full text-xs font-bold bg-[#0F0F0F] text-[#C7FF2E] hover:bg-[#2E2E2E]"
            >
              Crear sala colaborativa
            </button>
          </div>
        </form>
      )}

      {/* Empty State or Unified PlannerView in Collaborative Mode */}
      {!activeRoom ? (
        <div className="bg-white border border-[#E5E5E5] rounded-[28px] px-6 py-12 text-center space-y-4">
          <div className="flex justify-center">
            <TacticalBoardIllustration variant="collab" className="w-36 h-24" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h2 className="font-display text-lg font-bold text-[#0F0F0F]">
              Aún no participas en salas colaborativas
            </h2>
            <p className="text-sm text-[#525252] leading-relaxed">
              Crea una sala nueva aquí o abre cualquier clase en el Planificador y presiona{' '}
              <span className="font-semibold text-[#0F0F0F]">Colaborar</span> para invitar colegas
              con chat emergente e IA integrada.
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenNewRoomForm}
            className="inline-flex min-h-[44px] items-center gap-2 px-5 py-2.5 rounded-full bg-[#0F0F0F] text-[#C7FF2E] text-sm font-bold hover:bg-[#2E2E2E] transition-colors"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Crear primera sala
          </button>
        </div>
      ) : (
        <PlannerView
          activePlan={activeRoom.plan}
          courses={courses}
          annualUnits={annualUnits}
          templates={templates}
          roleMode={roleMode}
          subscriptionTier={subscriptionTier}
          institutionalBranding={institutionalBranding}
          onSavePlan={onSavePlan ?? onSaveCopyToLibrary}
          onCreateNewPlan={onCreateNewPlan ?? (() => setShowNewRoom(true))}
          onSaveTemplate={onSaveTemplate ?? (() => {})}
          onOpenCurriculumSearch={onOpenCurriculumSearch ?? (() => {})}
          onOpenPricing={onOpenPricing ?? (() => {})}
          onLaunchLiveCourtMode={onLaunchLiveCourtMode}
          onNotify={onNotify}
          collaboration={{
            canUseCollaborate: true,
            profile,
            friends,
            rooms,
            activeRoom,
            pendingCollabInvites,
            outgoingCollabInvites,
            roomPresence,
            realtimeStatus,
            roomVersions,
            roomVersionsLoading,
            roomSectionComments,
            focusSectionSignal,
            onClearFocusSectionSignal,
            onSelectCollabRoom: onSelectRoom,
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
            hideExitToPersonal: true,
          }}
        />
      )}
    </div>
  );
};
