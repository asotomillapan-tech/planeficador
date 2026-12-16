import React, { useMemo, useState } from 'react';
import {
  Check,
  Plus,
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

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoomTitle.trim()) return;
    onCreateRoom(newRoomTitle.trim(), newRoomFriends);
    setNewRoomTitle('');
    setNewRoomFriends([]);
    setShowNewRoom(false);
  };

  return (
    <div className="space-y-4">
      {/* Incoming collaboration invitations */}
      {pendingCollabInvites.length > 0 && onRespondCollabInvite && (
        <div className="bg-amber-50/90 border border-amber-200 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
              <Users className="w-4 h-4 text-amber-700" />
              <span>
                {pendingCollabInvites.length === 1
                  ? 'Tienes 1 invitación para colaborar en tiempo real'
                  : `Tienes ${pendingCollabInvites.length} invitaciones para colaborar en tiempo real`}
              </span>
            </div>
            <span className="text-[11px] text-amber-700 font-medium hidden sm:inline">
              Al aceptar se abre la planificación compartida
            </span>
          </div>
          <div className="space-y-2">
            {pendingCollabInvites.map((inv) => {
              const busy = respondingInviteId === inv.id;
              return (
                <div
                  key={inv.id}
                  className="bg-white border border-amber-200/80 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3"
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
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {inv.roomTitle}
                      </p>
                      <p className="text-xs text-slate-600 truncate">
                        <span className="font-medium text-slate-800">{inv.inviterName}</span> te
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
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 transition-colors whitespace-nowrap"
                    >
                      <Check className="w-3.5 h-3.5" />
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
                      className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 disabled:opacity-50 transition-colors whitespace-nowrap"
                    >
                      <X className="w-3.5 h-3.5" />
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
      <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <div className="flex items-center gap-2 mr-1">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div className="leading-tight">
              <h1 className="text-sm font-bold text-slate-900">Salas colaborativas</h1>
              <p className="text-[11px] text-slate-500">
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
                    onClick={() => onSelectRoom(room.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {room.title}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowNewRoom((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          Nueva sala
        </button>
      </div>

      {/* Inline New Room Creation Form */}
      {showNewRoom && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-emerald-200 rounded-2xl p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold text-slate-900">
              Crear nueva sala de planificación compartida
            </p>
            <button
              type="button"
              onClick={() => setShowNewRoom(false)}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              aria-label="Cerrar formulario de nueva sala"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              type="text"
              value={newRoomTitle}
              onChange={(e) => setNewRoomTitle(e.target.value)}
              placeholder="Ej: Unidad Baloncesto 7° Básico (Equipo EFI)"
              className="border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
              required
            />
            <div className="flex flex-wrap items-center gap-1.5">
              {friends.length === 0 ? (
                <span className="text-xs text-slate-500">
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
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                        selected
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300'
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
              className="px-3.5 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700"
            >
              Crear sala colaborativa
            </button>
          </div>
        </form>
      )}

      {/* Empty State or Unified PlannerView in Collaborative Mode */}
      {!activeRoom ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
            <Users className="w-6 h-6" />
          </div>
          <div className="max-w-md mx-auto space-y-1">
            <h2 className="text-base font-bold text-slate-900">
              Aún no participas en salas colaborativas
            </h2>
            <p className="text-sm text-slate-500 leading-relaxed">
              Crea una sala nueva aquí o abre cualquier clase en el Planificador y presiona{' '}
              <span className="font-semibold text-slate-700">Colaborar</span> para invitar colegas
              con chat emergente e IA integrada.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowNewRoom(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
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
