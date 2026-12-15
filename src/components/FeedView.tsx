import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  BellPlus,
  Check,
  ChevronDown,
  ChevronUp,
  CopyPlus,
  Download,
  FilePlus2,
  Heart,
  Loader2,
  MessageCircle,
  Search,
  Send,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  FeedPost,
  FriendConnection,
  LessonPlan,
  TeacherProfile,
} from '../types';
import { searchUsersByName } from '../services/socialClient';
import {
  FeedFilterMode,
  filterFeedPosts,
  groupFriendsByStatus,
} from '../utils/socialLogic';
import { exportPlanToPDF } from '../utils/exporters';
import { publicProfilePath } from '../utils/routingAndOnboarding';
import {
  MentionCandidate,
  filterMentionCandidates,
  findActiveMentionQuery,
  insertMentionAtCursor,
} from '../utils/mentionsLogic';
import { MentionSuggestionsPopover, MentionText } from './MentionHelpers';
import { UserAvatar } from './UserAvatar';

interface FeedViewProps {
  profile: TeacherProfile;
  plans: LessonPlan[];
  friends: FriendConnection[];
  followingIds: string[];
  followersCount: number;
  posts: FeedPost[];
  canUseCollaborate: boolean;
  onPublishPlan: (planId: string, commentary: string) => void;
  onToggleLike: (postId: string) => void;
  onAddComment: (postId: string, text: string) => void;
  onClonePlan: (plan: LessonPlan) => void;
  onSendFriendRequest: (friendId: string) => Promise<void>;
  onRespondFriendRequest: (friendId: string, action: 'accept' | 'decline') => Promise<void>;
  onToggleFollow: (targetUserId: string) => Promise<void>;
  onOpenProfile: () => void;
  onCreateFirstPlan: () => void;
  onStartCollabWithFriend: (friendId: string) => void;
}

const FILTERS: Array<{ id: FeedFilterMode; label: string }> = [
  { id: 'all', label: 'Todo' },
  { id: 'following', label: 'Siguiendo' },
  { id: 'friends', label: 'Amigos' },
  { id: 'escolar', label: 'Escolar' },
  { id: 'parvularia', label: 'Parvularia' },
  { id: 'academia', label: 'Academia' },
];

export const FeedView: React.FC<FeedViewProps> = ({
  profile,
  plans,
  friends,
  followingIds,
  followersCount,
  posts,
  canUseCollaborate,
  onPublishPlan,
  onToggleLike,
  onAddComment,
  onClonePlan,
  onSendFriendRequest,
  onRespondFriendRequest,
  onToggleFollow,
  onOpenProfile,
  onCreateFirstPlan,
  onStartCollabWithFriend,
}) => {
  const [filter, setFilter] = useState<FeedFilterMode>('all');
  const [query, setQuery] = useState('');
  const [selectedPlanId, setSelectedPlanId] = useState(plans[0]?.id ?? '');
  const [commentary, setCommentary] = useState('');
  const [publishError, setPublishError] = useState('');
  const [expandedPlans, setExpandedPlans] = useState<Record<string, boolean>>({});
  const [openComments, setOpenComments] = useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [activeMentionPostId, setActiveMentionPostId] = useState<string | null>(null);
  const [commentCursorPos, setCommentCursorPos] = useState<Record<string, number>>({});
  const [mentionIdx, setMentionIdx] = useState(0);
  const [clonedPostId, setClonedPostId] = useState<string | null>(null);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  const mentionCandidates = useMemo<MentionCandidate[]>(() => {
    const map = new Map<string, MentionCandidate>();
    for (const f of friends) {
      if (f.handle) {
        map.set(f.id, {
          id: f.id,
          name: f.name,
          handle: f.handle,
          avatarInitials: f.avatarInitials,
          avatarColor: f.avatarColor,
          avatarUrl: f.avatarUrl,
        });
      }
    }
    for (const p of posts) {
      if (p.authorId !== profile.id && p.authorHandle && !map.has(p.authorId)) {
        map.set(p.authorId, {
          id: p.authorId,
          name: p.authorName,
          handle: p.authorHandle,
          avatarInitials: p.authorInitials,
          avatarColor: p.authorColor,
          avatarUrl: p.authorAvatarUrl,
        });
      }
    }
    return Array.from(map.values());
  }, [friends, posts, profile.id]);

  // Sidebar live user search by name
  const [peopleQuery, setPeopleQuery] = useState('');
  const [rawPeopleResults, setRawPeopleResults] = useState<FriendConnection[]>([]);
  const [loadingPeople, setLoadingPeople] = useState(false);

  useEffect(() => {
    if (!selectedPlanId && plans.length > 0) {
      setSelectedPlanId(plans[0].id);
    }
  }, [plans, selectedPlanId]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoadingPeople(true);
      try {
        const res = await searchUsersByName(peopleQuery, controller.signal);
        if (active) setRawPeopleResults(res.slice(0, 6));
      } catch (err) {
        if (active && !(err instanceof DOMException && err.name === 'AbortError')) {
          setRawPeopleResults([]);
        }
      } finally {
        if (active) setLoadingPeople(false);
      }
    }, 240);
    return () => {
      active = false;
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [peopleQuery]);

  const { connected: connectedFriends, incoming: pendingIncoming } = useMemo(
    () => groupFriendsByStatus(friends),
    [friends]
  );

  const followingSet = useMemo(() => new Set(followingIds), [followingIds]);

  const friendStatusById = useMemo(() => {
    const map = new Map<string, FriendConnection['status']>();
    for (const f of friends) map.set(f.id, f.status);
    return map;
  }, [friends]);

  const peopleResults = useMemo(
    () =>
      rawPeopleResults.map((person) => ({
        ...person,
        status: friendStatusById.get(person.id) ?? person.status,
        isFollowing: followingSet.has(person.id),
      })),
    [rawPeopleResults, friendStatusById, followingSet]
  );

  const filteredPosts = useMemo(
    () =>
      filterFeedPosts(
        posts,
        filter,
        query,
        connectedFriends.map((f) => f.id),
        profile.id,
        followingIds
      ),
    [posts, filter, query, connectedFriends, profile.id, followingIds]
  );

  const publicPlansCount = plans.filter((p) => p.isPublic).length;

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlanId) {
      setPublishError('Primero crea y guarda una planificación para poder publicarla.');
      return;
    }
    onPublishPlan(selectedPlanId, commentary);
    setCommentary('');
    setPublishError('');
  };

  const handleSubmitComment = (e: React.FormEvent, postId: string) => {
    e.preventDefault();
    const text = (commentDrafts[postId] ?? '').trim();
    if (!text) return;
    onAddComment(postId, text);
    setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
    setActiveMentionPostId((cur) => (cur === postId ? null : cur));
  };

  const handleClone = (post: FeedPost) => {
    onClonePlan(post.planSnapshot);
    setClonedPostId(post.id);
    window.setTimeout(() => setClonedPostId((cur) => (cur === post.id ? null : cur)), 2200);
  };

  const runSidebarAction = async (userId: string, fn: () => Promise<void>) => {
    setBusyUserId(userId);
    try {
      await fn();
    } finally {
      setBusyUserId(null);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      {/* LEFT SIDEBAR: Mini Profile, Pending Requests & Live Colleague Search */}
      <aside className="space-y-4 lg:col-span-4 xl:col-span-3">
        <div className="rounded-[28px] bg-[#F6F7F9] p-5">
          <button
            type="button"
            onClick={onOpenProfile}
            className="flex w-full items-center gap-3 text-left group"
          >
            <UserAvatar
              name={profile.name}
              initials={profile.avatarInitials}
              color={profile.avatarColor}
              avatarUrl={profile.avatarUrl}
              size="lg"
              className="rounded-2xl"
            />
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-[#111214] truncate group-hover:underline">
                {profile.name}
              </p>
              <p className="text-xs text-[#6B7280] truncate">
                {profile.institution || profile.handle}
              </p>
            </div>
          </button>

          <div className="mt-4 grid grid-cols-2 gap-y-3 gap-x-2 border-t border-[#E6E8EE] pt-3.5 text-center">
            <div>
              <p className="font-display text-base font-bold text-[#111214] tabular-nums">
                {publicPlansCount}
              </p>
              <p className="text-[11px] text-[#6B7280]">Públicas</p>
            </div>
            <div>
              <p className="font-display text-base font-bold text-[#111214] tabular-nums">
                {connectedFriends.length}
              </p>
              <p className="text-[11px] text-[#6B7280]">Amigos</p>
            </div>
            <div>
              <p className="font-display text-base font-bold text-[#111214] tabular-nums">
                {followingIds.length}
              </p>
              <p className="text-[11px] text-[#6B7280]">Siguiendo</p>
            </div>
            <div>
              <p className="font-display text-base font-bold text-[#111214] tabular-nums">
                {followersCount}
              </p>
              <p className="text-[11px] text-[#6B7280]">Seguidores</p>
            </div>
          </div>

          <Link
            to={publicProfilePath(profile.handle)}
            className="mt-4 flex w-full items-center justify-center rounded-full bg-white py-2 text-xs font-semibold text-[#111214] border border-[#E5E7EB] hover:bg-[#111214] hover:text-white transition-colors"
          >
            Ver mi perfil público
          </Link>
        </div>

        {/* Incoming Friend Requests Quick Widget */}
        {pendingIncoming.length > 0 && (
          <div
            data-testid="feed-pending-requests"
            className="rounded-[28px] bg-[#F9FBD8] border border-[#E8EE63] p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xs font-bold text-[#111214]">
                Solicitudes pendientes ({pendingIncoming.length})
              </h2>
              <button
                type="button"
                onClick={onOpenProfile}
                className="text-[11px] font-semibold text-[#5C5E12] hover:underline"
              >
                Ver todas
              </button>
            </div>
            <div className="space-y-2.5">
              {pendingIncoming.slice(0, 3).map((person) => (
                <div
                  key={person.id}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-white p-2.5"
                >
                  <Link
                    to={publicProfilePath(person.handle)}
                    className="flex items-center gap-2 min-w-0 group"
                  >
                    <UserAvatar
                      name={person.name}
                      initials={person.avatarInitials}
                      color={person.avatarColor}
                      avatarUrl={person.avatarUrl}
                      size="xs"
                      className="rounded-lg"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#111214] truncate group-hover:underline">
                        {person.name}
                      </p>
                      <p className="text-[10px] text-[#6B7280] truncate">{person.handle}</p>
                    </div>
                  </Link>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={busyUserId === person.id}
                      onClick={() =>
                        void runSidebarAction(person.id, () =>
                          onRespondFriendRequest(person.id, 'accept')
                        )
                      }
                      aria-label={`Aceptar a ${person.name}`}
                      className="inline-flex h-7 items-center gap-1 rounded-full bg-[#111214] px-2.5 text-[10px] font-bold text-white hover:bg-black"
                    >
                      <Check className="h-3 w-3" aria-hidden="true" />
                      <span>Aceptar</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyUserId === person.id}
                      onClick={() =>
                        void runSidebarAction(person.id, () =>
                          onRespondFriendRequest(person.id, 'decline')
                        )
                      }
                      aria-label={`Rechazar a ${person.name}`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#F4F5F7] text-[#6B7280] hover:bg-[#FCEEEC] hover:text-[#B84A47]"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Real Colleague Search by Name */}
        <div className="rounded-[28px] border border-[#ECEEF2] bg-white p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-[#111214]">Descubrir creadores</h2>
            <Users className="h-4 w-4 text-[#8E929B]" aria-hidden="true" />
          </div>

          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8E929B]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={peopleQuery}
              onChange={(e) => setPeopleQuery(e.target.value)}
              placeholder="Buscar por nombre o @usuario..."
              className="w-full rounded-full border border-[#E5E7EB] bg-[#F6F7F9] pl-8 pr-3 py-1.5 text-xs text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
            />
          </div>

          {loadingPeople ? (
            <div className="flex items-center justify-center py-4 text-xs text-[#8E929B] gap-1.5">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              <span>Buscando...</span>
            </div>
          ) : peopleResults.length === 0 ? (
            <p className="py-2 text-xs text-[#8E929B]">
              {peopleQuery.trim()
                ? 'Sin coincidencias con ese nombre.'
                : 'Cuando se registren más docentes aparecerán aquí.'}
            </p>
          ) : (
            <div className="space-y-3">
              {peopleResults.map((person) => {
                const isFollowingPerson = followingSet.has(person.id) || Boolean(person.isFollowing);
                return (
                  <div key={person.id} className="space-y-2 border-b border-[#F4F5F7] pb-2.5 last:border-b-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        to={publicProfilePath(person.handle)}
                        className="flex items-center gap-2.5 min-w-0 group"
                      >
                        <UserAvatar
                          name={person.name}
                          initials={person.avatarInitials}
                          color={person.avatarColor}
                          avatarUrl={person.avatarUrl}
                          size="sm"
                          className="rounded-xl"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#111214] truncate group-hover:underline">
                            {person.name}
                          </p>
                          <p className="text-[10px] text-[#6B7280] truncate">
                            {person.publicPlansCount} planif. · {person.followersCount ?? 0} seg.
                          </p>
                        </div>
                      </Link>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busyUserId === person.id}
                        onClick={() =>
                          void runSidebarAction(person.id, () => onToggleFollow(person.id))
                        }
                        className={`flex-1 inline-flex min-h-[30px] items-center justify-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          isFollowingPerson
                            ? 'bg-[#E8EE63] text-[#111214] hover:bg-[#dce252]'
                            : 'bg-[#F4F5F7] text-[#111214] hover:bg-[#111214] hover:text-white'
                        }`}
                      >
                        {isFollowingPerson ? (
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

                      {person.status === 'none' && (
                        <button
                          type="button"
                          disabled={busyUserId === person.id}
                          onClick={() =>
                            void runSidebarAction(person.id, () => onSendFriendRequest(person.id))
                          }
                          aria-label={`Agregar como amigo a ${person.name}`}
                          title="Enviar solicitud de amistad"
                          className="inline-flex min-h-[30px] items-center gap-1 rounded-full border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#111214] hover:border-[#111214] transition-colors shrink-0"
                        >
                          <UserPlus className="h-3 w-3" aria-hidden="true" />
                          <span>Amigo</span>
                        </button>
                      )}
                      {person.status === 'pending_incoming' && (
                        <button
                          type="button"
                          disabled={busyUserId === person.id}
                          onClick={() =>
                            void runSidebarAction(person.id, () =>
                              onRespondFriendRequest(person.id, 'accept')
                            )
                          }
                          className="inline-flex min-h-[30px] items-center gap-1 rounded-full bg-[#111214] px-2.5 py-1 text-[11px] font-semibold text-white shrink-0"
                        >
                          <UserCheck className="h-3 w-3" aria-hidden="true" />
                          <span>Aceptar</span>
                        </button>
                      )}
                      {person.status === 'connected' && (
                        <span className="inline-flex min-h-[30px] items-center gap-1 rounded-full bg-[#85E8A8]/50 px-2.5 py-1 text-[10px] font-bold text-[#111214] shrink-0">
                          <UserCheck className="h-3 w-3" aria-hidden="true" />
                          <span>Amigo</span>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </aside>

      {/* MAIN FEED COLUMN */}
      <div className="space-y-5 lg:col-span-8 xl:col-span-9">
        {/* Publish a Plan Composer */}
        <form
          onSubmit={handlePublish}
          className="rounded-[28px] border border-[#ECEEF2] bg-white p-5 shadow-[0_4px_18px_rgba(17,18,20,0.03)] space-y-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-[#111214]">
              Comparte una planificación
            </h2>
            <span className="text-xs text-[#8E929B]">Visible en tu perfil público y en el feed</span>
          </div>

          {plans.length === 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#F6F7F9] px-4 py-3.5 text-xs text-[#525866]">
              <span>Aún no tienes planificaciones guardadas para publicar.</span>
              <button
                type="button"
                onClick={onCreateFirstPlan}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#111214] px-4 py-2 font-semibold text-white hover:bg-[#26282E]"
              >
                <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Crear primera planificación</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <div className="sm:col-span-5">
                <label htmlFor="feed-plan-select" className="sr-only">
                  Planificación a publicar
                </label>
                <select
                  id="feed-plan-select"
                  value={selectedPlanId}
                  onChange={(e) => setSelectedPlanId(e.target.value)}
                  className="w-full rounded-2xl border border-[#E5E7EB] bg-[#F6F7F9] px-3.5 py-2.5 text-xs font-medium text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
                >
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title || 'Sin título'} ({p.level})
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-7 flex gap-2">
                <label htmlFor="feed-commentary-input" className="sr-only">
                  Comentario sobre tu clase
                </label>
                <input
                  id="feed-commentary-input"
                  type="text"
                  value={commentary}
                  onChange={(e) => setCommentary(e.target.value)}
                  placeholder="Cuenta brevemente cómo funcionó esta clase..."
                  className="flex-1 rounded-2xl border border-[#E5E7EB] bg-[#F6F7F9] px-3.5 py-2.5 text-xs text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#F26666] px-5 py-2 text-xs font-bold text-white hover:bg-[#df5555] transition-colors shrink-0"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Publicar</span>
                </button>
              </div>
            </div>
          )}
          {publishError && <p className="text-xs text-[#B84A47]">{publishError}</p>}
        </form>

        {/* Filter Bar + Search */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1 rounded-full bg-[#F4F5F7] p-1 w-fit">
            {FILTERS.map((f) => {
              const active = filter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    active ? 'bg-[#111214] text-white' : 'text-[#525866] hover:text-[#111214]'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8E929B]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar OA, deporte o docente"
              className="w-full rounded-full border border-[#E5E7EB] bg-white pl-9 pr-4 py-2 text-xs text-[#111214] focus:border-[#111214] focus:outline-none"
            />
          </div>
        </div>

        {/* Feed Stream */}
        {filteredPosts.length === 0 ? (
          <div className="rounded-[28px] bg-[#F6F7F9] p-10 text-center space-y-2">
            <p className="font-display text-base font-bold text-[#111214]">
              {posts.length === 0
                ? 'Aún no hay planificaciones publicadas'
                : filter === 'following'
                ? 'Aún no hay publicaciones de creadores que sigues'
                : 'No hay publicaciones con ese filtro'}
            </p>
            <p className="text-xs text-[#6B7280]">
              {posts.length === 0
                ? 'Sé el primero en compartir una clase con tu comunidad docente.'
                : filter === 'following'
                ? 'Presiona "Seguir" en cualquier publicación o en el buscador de creadores para ver sus clases aquí.'
                : 'Prueba otra categoría o limpia el buscador.'}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredPosts.map((post) => {
              const plan = post.planSnapshot;
              const isExpanded = !!expandedPlans[post.id];
              const commentsOpen = !!openComments[post.id];
              const isFriend = connectedFriends.some((f) => f.id === post.authorId);
              const isFollowingAuthor =
                followingSet.has(post.authorId) || Boolean(post.authorIsFollowing);
              const isMe = post.authorId === profile.id;
              const authorProfileUrl = post.authorHandle
                ? publicProfilePath(post.authorHandle)
                : null;

              return (
                <motion.article
                  key={post.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22 }}
                  className="rounded-[28px] border border-[#ECEEF2] bg-white p-5 sm:p-6 space-y-4"
                >
                  {/* Author Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <UserAvatar
                        name={post.authorName}
                        initials={post.authorInitials}
                        color={post.authorColor}
                        avatarUrl={post.authorAvatarUrl}
                        size="md"
                        className="rounded-2xl"
                      />
                      <div className="min-w-0">
                        {authorProfileUrl ? (
                          <Link
                            to={authorProfileUrl}
                            className="font-display text-sm font-bold text-[#111214] truncate hover:underline block"
                          >
                            {post.authorName}
                          </Link>
                        ) : (
                          <p className="font-display text-sm font-bold text-[#111214] truncate">
                            {post.authorName}
                          </p>
                        )}
                        <p className="text-xs text-[#6B7280] truncate">
                          {post.authorInstitution} · {post.createdAt}
                          {(post.authorFollowersCount ?? 0) > 0
                            ? ` · ${post.authorFollowersCount} seg.`
                            : ''}
                        </p>
                      </div>
                    </div>

                    {!isMe && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={busyUserId === post.authorId}
                          onClick={() =>
                            void runSidebarAction(post.authorId, () =>
                              onToggleFollow(post.authorId)
                            )
                          }
                          className={`inline-flex min-h-[32px] items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                            isFollowingAuthor
                              ? 'bg-[#E8EE63] text-[#111214] hover:bg-[#dce252]'
                              : 'bg-[#F4F5F7] text-[#111214] hover:bg-[#111214] hover:text-white'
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

                        {isFriend && canUseCollaborate && (
                          <button
                            type="button"
                            onClick={() => onStartCollabWithFriend(post.authorId)}
                            className="rounded-full bg-[#F9FBD8] px-3 py-1.5 text-[11px] font-bold text-[#5C5E12] hover:bg-[#E8EE63] hover:text-[#111214] transition-colors shrink-0"
                          >
                            Colaborar
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Commentary */}
                  <p className="text-sm leading-relaxed text-[#272A30]">{post.commentary}</p>

                  {/* Embedded Lesson Plan Card */}
                  <div className="rounded-3xl bg-[#F6F7F9] p-4 sm:p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B7280]">
                      <span>
                        {plan.level} · {plan.oaCodes.join(', ') || 'Sin OA'} · {plan.durationMinutes} min
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedPlans((prev) => ({ ...prev, [post.id]: !prev[post.id] }))
                        }
                        className="inline-flex items-center gap-1 font-semibold text-[#111214] hover:underline"
                      >
                        <span>{isExpanded ? 'Ocultar detalle' : 'Ver planificación'}</span>
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>

                    <h3 className="font-display text-base sm:text-lg font-bold text-[#111214]">
                      {plan.title}
                    </h3>
                    <p className="text-xs sm:text-sm leading-relaxed text-[#525866]">
                      {plan.objetivoClase}
                    </p>

                    <AnimatePresence>
                      {isExpanded && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="overflow-hidden pt-2 border-t border-[#E6E8EE] space-y-2.5 text-xs text-[#374151]"
                        >
                          {plan.inicio && (
                            <div>
                              <p className="font-bold text-[#111214]">Inicio</p>
                              <p className="mt-0.5 whitespace-pre-line">{plan.inicio}</p>
                            </div>
                          )}
                          {plan.desarrollo && (
                            <div>
                              <p className="font-bold text-[#111214]">Desarrollo</p>
                              <p className="mt-0.5 whitespace-pre-line">{plan.desarrollo}</p>
                            </div>
                          )}
                          {plan.cierre && (
                            <div>
                              <p className="font-bold text-[#111214]">Cierre</p>
                              <p className="mt-0.5 whitespace-pre-line">{plan.cierre}</p>
                            </div>
                          )}
                          {plan.adaptacionesDUA && (
                            <div>
                              <p className="font-bold text-[#111214]">Inclusión / DUA</p>
                              <p className="mt-0.5">{plan.adaptacionesDUA}</p>
                            </div>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Interactive Social Action Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F1F2F5] pt-3">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onToggleLike(post.id)}
                        className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                          post.likedByMe
                            ? 'bg-[#FCEEEC] text-[#B84A47]'
                            : 'text-[#525866] hover:bg-[#F4F5F7] hover:text-[#111214]'
                        }`}
                      >
                        <Heart
                          className={`h-3.5 w-3.5 ${post.likedByMe ? 'fill-current' : ''}`}
                          aria-hidden="true"
                        />
                        <span className="tabular-nums">{post.likes}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setOpenComments((prev) => ({ ...prev, [post.id]: !prev[post.id] }))
                        }
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-[#525866] hover:bg-[#F4F5F7] hover:text-[#111214] transition-colors"
                      >
                        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="tabular-nums">{post.comments.length}</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => exportPlanToPDF(plan)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#F4F5F7] px-3.5 py-1.5 text-xs font-semibold text-[#111214] hover:bg-[#E8EAEE] transition-colors"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>PDF</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleClone(post)}
                        className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                          clonedPostId === post.id
                            ? 'bg-[#85E8A8] text-[#111214]'
                            : 'bg-[#111214] text-white hover:bg-[#26282E]'
                        }`}
                      >
                        {clonedPostId === post.id ? (
                          <>
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Guardada</span>
                          </>
                        ) : (
                          <>
                            <CopyPlus className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Clonar</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Inline Comments Thread */}
                  {commentsOpen && (
                    <div className="space-y-3 border-t border-[#F1F2F5] pt-3">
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
                              <span className="text-[10px] text-[#8E929B]">{cmt.createdAt}</span>
                            </div>
                            <p className="mt-0.5 text-[#374151] whitespace-pre-wrap">
                              <MentionText text={cmt.text} />
                            </p>
                          </div>
                        </div>
                      ))}

                      {(() => {
                        const draft = commentDrafts[post.id] ?? '';
                        const cursor = commentCursorPos[post.id] ?? draft.length;
                        const activeMention =
                          activeMentionPostId === post.id
                            ? findActiveMentionQuery(draft, cursor)
                            : null;
                        const suggestions = activeMention
                          ? filterMentionCandidates(mentionCandidates, activeMention.query, 5)
                          : [];

                        const handleSelectMention = (candidate: MentionCandidate) => {
                          if (!activeMention) return;
                          const { nextText, nextCursor } = insertMentionAtCursor(
                            draft,
                            activeMention.startIndex,
                            activeMention.endIndex,
                            candidate.handle
                          );
                          setCommentDrafts((prev) => ({ ...prev, [post.id]: nextText }));
                          setCommentCursorPos((prev) => ({ ...prev, [post.id]: nextCursor }));
                          setActiveMentionPostId(null);
                          setMentionIdx(0);
                        };

                        return (
                          <form
                            onSubmit={(e) => handleSubmitComment(e, post.id)}
                            className="relative flex items-center gap-2"
                          >
                            {suggestions.length > 0 && (
                              <MentionSuggestionsPopover
                                candidates={suggestions}
                                activeIndex={mentionIdx}
                                onSelect={handleSelectMention}
                              />
                            )}
                            <input
                              type="text"
                              value={draft}
                              onFocus={(e) => {
                                setActiveMentionPostId(post.id);
                                setCommentCursorPos((prev) => ({
                                  ...prev,
                                  [post.id]: e.target.selectionStart ?? draft.length,
                                }));
                              }}
                              onChange={(e) => {
                                const val = e.target.value;
                                setCommentDrafts((prev) => ({ ...prev, [post.id]: val }));
                                setActiveMentionPostId(post.id);
                                setCommentCursorPos((prev) => ({
                                  ...prev,
                                  [post.id]: e.target.selectionStart ?? val.length,
                                }));
                                setMentionIdx(0);
                              }}
                              onKeyUp={(e) => {
                                const target = e.currentTarget;
                                setCommentCursorPos((prev) => ({
                                  ...prev,
                                  [post.id]: target.selectionStart ?? draft.length,
                                }));
                              }}
                              onKeyDown={(e) => {
                                if (suggestions.length > 0) {
                                  if (e.key === 'ArrowDown') {
                                    e.preventDefault();
                                    setMentionIdx((i) => (i + 1) % suggestions.length);
                                  } else if (e.key === 'ArrowUp') {
                                    e.preventDefault();
                                    setMentionIdx(
                                      (i) => (i - 1 + suggestions.length) % suggestions.length
                                    );
                                  } else if (e.key === 'Enter' || e.key === 'Tab') {
                                    e.preventDefault();
                                    handleSelectMention(suggestions[mentionIdx] || suggestions[0]);
                                  } else if (e.key === 'Escape') {
                                    setActiveMentionPostId(null);
                                  }
                                }
                              }}
                              placeholder="Escribe un comentario... usa @usuario para mencionar"
                              className="flex-1 rounded-full border border-[#E5E7EB] bg-[#F6F7F9] px-4 py-2 text-xs text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
                            />
                            <button
                              type="submit"
                              className="rounded-full bg-[#111214] px-4 py-2 text-xs font-semibold text-white hover:bg-[#26282E] whitespace-nowrap"
                            >
                              Enviar
                            </button>
                          </form>
                        );
                      })()}
                    </div>
                  )}
                </motion.article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
