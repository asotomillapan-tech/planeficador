import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUp,
  BellPlus,
  BookOpen,
  Check,
  FilePlus2,
  Flame,
  Hash,
  Loader2,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  TrendingUp,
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
import { fetchCommunityFeedLive, searchUsersByName } from '../services/socialClient';
import {
  FeedFilterMode,
  SUGGESTED_FEED_TOPICS,
  extractTrendingTopics,
  filterFeedPosts,
  groupFriendsByStatus,
  rankFeedPosts,
} from '../utils/socialLogic';
import { publicProfilePath } from '../utils/routingAndOnboarding';
import { MentionCandidate } from '../utils/mentionsLogic';
import { FeedPostCard } from './FeedPostCard';
import { UserAvatar } from './UserAvatar';
import { TacticalBoardIllustration } from './TacticalIllustrations';

interface FeedViewProps {
  profile: TeacherProfile;
  plans: LessonPlan[];
  friends: FriendConnection[];
  followingIds: string[];
  followersCount: number;
  posts: FeedPost[];
  canUseCollaborate: boolean;
  isAdmin?: boolean;
  onCreatePost: (payload: {
    commentary: string;
    planId?: string | null;
    topics?: string[];
  }) => Promise<void>;
  onDeletePost: (postId: string) => Promise<void>;
  onRepostPost: (postId: string, quoteText?: string) => Promise<void>;
  onToggleLike: (postId: string) => void;
  onAddComment: (postId: string, text: string) => void;
  onClonePlan: (plan: LessonPlan) => void;
  onSendFriendRequest: (friendId: string) => Promise<void>;
  onRespondFriendRequest: (friendId: string, action: 'accept' | 'decline') => Promise<void>;
  onToggleFollow: (targetUserId: string) => Promise<void>;
  onOpenProfile: () => void;
  onCreateFirstPlan: () => void;
  onStartCollabWithFriend: (friendId: string) => void;
  onApplyLiveFeedPosts?: (posts: FeedPost[]) => void;
}

const PRIMARY_TABS: Array<{ id: FeedFilterMode; label: string; isHot?: boolean }> = [
  { id: 'all', label: 'Para ti' },
  { id: 'trending', label: 'Tendencias', isHot: true },
  { id: 'following', label: 'Siguiendo' },
  { id: 'friends', label: 'Amigos' },
  { id: 'plans', label: 'Planificaciones' },
];

const CONTEXT_SUBFILTERS: Array<{ id: FeedFilterMode; label: string }> = [
  { id: 'escolar', label: 'Escolar' },
  { id: 'parvularia', label: 'Parvularia' },
  { id: 'academia', label: 'Academia' },
];

const COMPOSER_STARTERS: Array<{ label: string; text: string; topic: string }> = [
  {
    label: 'Bitácora de cancha',
    text: 'Hoy en clase probé esta dinámica y funcionó increíble: ',
    topic: 'JuegosMotores',
  },
  {
    label: 'Consulta a colegas',
    text: 'Colegas, ¿qué variante recomiendan para trabajar ',
    topic: 'Evaluación',
  },
  {
    label: 'Adaptación DUA',
    text: 'Comparto una adaptación inclusiva que aplicamos hoy en patio: ',
    topic: 'DUA',
  },
];

export const FeedView: React.FC<FeedViewProps> = ({
  profile,
  plans,
  friends,
  followingIds,
  followersCount,
  posts,
  canUseCollaborate,
  isAdmin = false,
  onCreatePost,
  onDeletePost,
  onRepostPost,
  onToggleLike,
  onAddComment,
  onClonePlan,
  onSendFriendRequest,
  onRespondFriendRequest,
  onToggleFollow,
  onOpenProfile,
  onCreateFirstPlan,
  onStartCollabWithFriend,
  onApplyLiveFeedPosts,
}) => {
  const [filter, setFilter] = useState<FeedFilterMode>('all');
  const [activeTopic, setActiveTopic] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchScope, setSearchScope] = useState<'all' | 'profiles' | 'topics'>('all');

  // Twitter-style Composer state
  const [composerText, setComposerText] = useState('');
  const [showPlanPicker, setShowPlanPicker] = useState(false);
  const [attachedPlanId, setAttachedPlanId] = useState<string>('');
  const [selectedTopics, setSelectedTopics] = useState<string[]>([]);
  const [showTopicBar, setShowTopicBar] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState('');

  // Unified live profile search results
  const [rawPeopleResults, setRawPeopleResults] = useState<FriendConnection[]>([]);
  const [loadingPeople, setLoadingPeople] = useState(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  // Silent live feed refresh without page reload
  const [pendingLivePosts, setPendingLivePosts] = useState<FeedPost[] | null>(null);
  const [pendingNewCount, setPendingNewCount] = useState(0);
  const [refreshingFeed, setRefreshingFeed] = useState(false);
  const latestPostsRef = useRef<FeedPost[]>(posts);
  latestPostsRef.current = posts;

  const attachedPlan = useMemo(
    () => plans.find((p) => p.id === attachedPlanId) ?? null,
    [plans, attachedPlanId]
  );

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

  // Unified live user search synced with searchQuery
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const cleaned = searchQuery.trim().replace(/^@/, '').replace(/^#/, '');
    const timer = window.setTimeout(async () => {
      setLoadingPeople(true);
      try {
        const res = await searchUsersByName(cleaned, controller.signal);
        if (active) setRawPeopleResults(res.slice(0, cleaned ? 8 : 5));
      } catch (err) {
        if (active && !(err instanceof DOMException && err.name === 'AbortError')) {
          setRawPeopleResults([]);
        }
      } finally {
        if (active) setLoadingPeople(false);
      }
    }, 220);
    return () => {
      active = false;
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [searchQuery]);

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

  const trendingTopics = useMemo(() => {
    const dynamic = extractTrendingTopics(posts, 8);
    if (dynamic.length >= 6) return dynamic;
    const existingKeys = new Set(dynamic.map((d) => d.topic.toLowerCase()));
    const fallback = SUGGESTED_FEED_TOPICS.filter((t) => !existingKeys.has(t.toLowerCase()))
      .slice(0, 6 - dynamic.length)
      .map((topic) => ({ topic, count: 0 }));
    return [...dynamic, ...fallback];
  }, [posts]);

  const matchingTopics = useMemo(() => {
    const q = searchQuery.trim().replace(/^#/, '').toLowerCase();
    if (!q) return trendingTopics;
    const pool = Array.from(
      new Map(
        [
          ...trendingTopics,
          ...SUGGESTED_FEED_TOPICS.map((topic) => ({ topic, count: 0 })),
        ].map((item) => [item.topic.toLowerCase(), item])
      ).values()
    );
    return pool.filter((t) => t.topic.toLowerCase().includes(q)).slice(0, 8);
  }, [searchQuery, trendingTopics]);

  const checkLiveFeed = useCallback(
    async (applyImmediately = false) => {
      if (!onApplyLiveFeedPosts) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      if (applyImmediately) setRefreshingFeed(true);
      try {
        const current = latestPostsRef.current;
        const headId = applyImmediately ? null : current[0]?.id ?? null;
        const res = await fetchCommunityFeedLive(headId);
        if (res.unchanged || !Array.isArray(res.posts)) return;

        if (applyImmediately || current.length === 0) {
          onApplyLiveFeedPosts(res.posts);
          setPendingLivePosts(null);
          setPendingNewCount(0);
          return;
        }

        const existingIds = new Set(current.map((p) => p.id));
        const unseenNew = res.posts.filter(
          (p) => !existingIds.has(p.id) && p.authorId !== profile.id
        );
        if (unseenNew.length > 0) {
          setPendingLivePosts(res.posts);
          setPendingNewCount(unseenNew.length);
        } else {
          // Silently update engagement counts / comments without jumping scroll
          onApplyLiveFeedPosts(res.posts);
        }
      } catch {
        // Silent background feed check
      } finally {
        if (applyImmediately) setRefreshingFeed(false);
      }
    },
    [onApplyLiveFeedPosts, profile.id]
  );

  useEffect(() => {
    if (!onApplyLiveFeedPosts) return;
    let active = true;
    const intervalId = window.setInterval(() => {
      if (!active) return;
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      void checkLiveFeed(false);
    }, 30_000);

    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void checkLiveFeed(false);
      }
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [onApplyLiveFeedPosts, checkLiveFeed]);

  const handleRevealPendingPosts = () => {
    if (pendingLivePosts && onApplyLiveFeedPosts) {
      onApplyLiveFeedPosts(pendingLivePosts);
    }
    setPendingLivePosts(null);
    setPendingNewCount(0);
  };

  const filteredPosts = useMemo(() => {
    const connectedIds = connectedFriends.map((f) => f.id);
    const filtered = filterFeedPosts(
      posts,
      filter,
      searchQuery,
      connectedIds,
      profile.id,
      followingIds,
      activeTopic
    );
    return rankFeedPosts(filtered, filter, {
      connectedFriendIds: connectedIds,
      followingIds,
      myProfileId: profile.id,
      mySpecialty: profile.specialty,
      myInstitution: profile.institution,
    });
  }, [
    posts,
    filter,
    searchQuery,
    connectedFriends,
    profile.id,
    profile.specialty,
    profile.institution,
    followingIds,
    activeTopic,
  ]);

  const myPostsCount = useMemo(
    () => posts.filter((p) => p.authorId === profile.id).length,
    [posts, profile.id]
  );

  const toggleComposerTopic = (topic: string) => {
    setSelectedTopics((prev) =>
      prev.includes(topic)
        ? prev.filter((t) => t !== topic)
        : prev.length < 5
        ? [...prev, topic]
        : prev
    );
  };

  const handleSelectTopic = (topic: string) => {
    setActiveTopic((curr) => (curr.toLowerCase() === topic.toLowerCase() ? '' : topic));
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = composerText.trim();
    if (!trimmed && !attachedPlanId) {
      setPublishError('Escribe una idea, experiencia o adjunta una planificación para publicar.');
      return;
    }
    setPublishing(true);
    setPublishError('');
    try {
      await onCreatePost({
        commentary: trimmed,
        planId: attachedPlanId || null,
        topics: selectedTopics,
      });
      setComposerText('');
      setAttachedPlanId('');
      setShowPlanPicker(false);
      setSelectedTopics([]);
      setShowTopicBar(false);
    } catch (err) {
      setPublishError(err instanceof Error ? err.message : 'No se pudo publicar en el feed.');
    } finally {
      setPublishing(false);
    }
  };

  const runSidebarAction = async (userId: string, fn: () => Promise<void>) => {
    setBusyUserId(userId);
    try {
      await fn();
    } finally {
      setBusyUserId(null);
    }
  };

  const isSearching = Boolean(searchQuery.trim());

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      {/* CENTER / MAIN TWITTER-STYLE FEED STREAM */}
      <div className="space-y-4 lg:col-span-8">
        {/* Mobile Unified Search Input (desktop uses the sticky right rail search) */}
        <div className="lg:hidden">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#808080]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar perfiles, #tópicos, OA o clases..."
              className="w-full rounded-full border border-[#E5E5E5] bg-white pl-10 pr-9 py-2.5 text-sm text-[#0F0F0F] focus:border-[#0F0F0F] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#808080] hover:text-[#0F0F0F]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Main Unified Timeline Container (Twitter/X Single-Elevation Surface) */}
        <div className="rounded-3xl border border-[#E5E5E5] bg-white overflow-hidden">
          {/* Top Timeline Navigation Tabs */}
          <div className="border-b border-[#E5E5E5] px-3 sm:px-5 pt-2">
            <div className="flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
              <div className="flex items-center gap-1">
                {PRIMARY_TABS.map((tab) => {
                  const isActive =
                    filter === tab.id ||
                    (tab.id === 'plans' &&
                      (filter === 'escolar' || filter === 'parvularia' || filter === 'academia'));
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFilter(tab.id)}
                      className={`relative inline-flex items-center gap-1.5 px-3.5 py-3 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        isActive
                          ? 'text-[#0F0F0F]'
                          : 'text-[#808080] hover:text-[#0F0F0F]'
                      }`}
                    >
                      {tab.isHot && (
                        <Flame
                          className={`h-3.5 w-3.5 ${isActive ? 'text-[#3B5200]' : 'text-[#808080]'}`}
                          aria-hidden="true"
                        />
                      )}
                      <span>{tab.label}</span>
                      {isActive && (
                        <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-[#0F0F0F]" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {onApplyLiveFeedPosts && (
                  <button
                    type="button"
                    onClick={() => void checkLiveFeed(true)}
                    disabled={refreshingFeed}
                    title="Actualizar publicaciones en vivo"
                    aria-label="Actualizar publicaciones"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#808080] hover:bg-[#F4F4F4] hover:text-[#0F0F0F] disabled:opacity-50 transition-colors"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${refreshingFeed ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenProfile}
                  className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-[#525252] hover:text-[#0F0F0F] whitespace-nowrap shrink-0 py-2"
                >
                  <span>Mis posts ({myPostsCount})</span>
                </button>
              </div>
            </div>

            {/* Horizontal Topics & Trending Bar (accessible on Mobile & Desktop) */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-2.5 border-t border-[#F4F4F4]">
              <button
                type="button"
                onClick={() => setActiveTopic('')}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  !activeTopic
                    ? 'bg-[#0F0F0F] text-white'
                    : 'bg-[#F4F4F4] text-[#525252] hover:text-[#0F0F0F]'
                }`}
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                <span>Todos</span>
              </button>
              {trendingTopics.slice(0, 8).map((item) => {
                const isSelected = activeTopic.toLowerCase() === item.topic.toLowerCase();
                return (
                  <button
                    key={item.topic}
                    type="button"
                    onClick={() => handleSelectTopic(item.topic)}
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-[#C7FF2E] text-[#0F0F0F]'
                        : 'bg-[#F4F4F4] text-[#2E2E2E] hover:bg-[#E5E5E5]'
                    }`}
                  >
                    <span>#{item.topic}</span>
                    {item.count > 0 && (
                      <span
                        className={`font-mono text-[10px] tabular-nums ${
                          isSelected ? 'text-[#2E2E2E]' : 'text-[#808080]'
                        }`}
                      >
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Secondary Context Filter when browsing Planificaciones */}
            {(filter === 'plans' ||
              filter === 'escolar' ||
              filter === 'parvularia' ||
              filter === 'academia') && (
              <div className="flex flex-wrap items-center gap-1.5 pb-2.5 pt-1 border-t border-[#F4F4F4]">
                <button
                  type="button"
                  onClick={() => setFilter('plans')}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    filter === 'plans'
                      ? 'bg-[#0F0F0F] text-white'
                      : 'bg-[#F4F4F4] text-[#525252] hover:text-[#0F0F0F]'
                  }`}
                >
                  Todas
                </button>
                {CONTEXT_SUBFILTERS.map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setFilter(sub.id)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                      filter === sub.id
                        ? 'bg-[#0F0F0F] text-white'
                        : 'bg-[#F4F4F4] text-[#525252] hover:text-[#0F0F0F]'
                    }`}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Twitter-style Quick Composer */}
          <form onSubmit={(e) => void handlePublish(e)} className="border-b border-[#E5E5E5] p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <UserAvatar
                name={profile.name}
                initials={profile.avatarInitials}
                color={profile.avatarColor}
                avatarUrl={profile.avatarUrl}
                size="md"
                className="rounded-full shrink-0"
              />
              <div className="min-w-0 flex-1 space-y-3">
                <label htmlFor="feed-composer-textarea" className="sr-only">
                  Escribir publicación en la comunidad
                </label>
                <textarea
                  id="feed-composer-textarea"
                  rows={2}
                  maxLength={800}
                  value={composerText}
                  onChange={(e) => {
                    setComposerText(e.target.value);
                    if (publishError) setPublishError('');
                  }}
                  placeholder="¿Qué funcionó hoy en cancha o sala? Comparte un tip, pregunta o clase usando #temas..."
                  className="w-full resize-none bg-transparent text-sm sm:text-[15px] leading-relaxed text-[#0F0F0F] placeholder:text-[#808080] focus:outline-none"
                />

                {/* 1-Click Quick Social Starters */}
                {!composerText.trim() && !attachedPlan && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {COMPOSER_STARTERS.map((starter) => (
                      <button
                        key={starter.label}
                        type="button"
                        onClick={() => {
                          setComposerText(starter.text);
                          setSelectedTopics((prev) =>
                            prev.includes(starter.topic) ? prev : [...prev.slice(0, 4), starter.topic]
                          );
                        }}
                        className="rounded-full border border-[#E5E5E5] bg-[#FAFAFA] px-2.5 py-1 text-[11px] font-medium text-[#525252] hover:border-[#0F0F0F] hover:text-[#0F0F0F] transition-colors"
                      >
                        + {starter.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* Attached Plan Preview Chip */}
                {attachedPlan && (
                  <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#0F0F0F] truncate">
                        {attachedPlan.title || 'Sin título'}
                      </p>
                      <p className="text-[11px] text-[#808080] truncate">
                        {attachedPlan.level} · {attachedPlan.oaCodes.join(', ') || 'Sin OA'} ·{' '}
                        {attachedPlan.durationMinutes} min
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAttachedPlanId('')}
                      aria-label="Quitar planificación adjunta"
                      className="rounded-full p-1 text-[#808080] hover:bg-[#E5E5E5] hover:text-[#0F0F0F]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                {/* Plan Picker Drawer inside Composer */}
                {showPlanPicker && (
                  <div className="rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#0F0F0F]">
                        Adjuntar una de tus planificaciones
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowPlanPicker(false)}
                        className="text-[#808080] hover:text-[#0F0F0F]"
                      >
                        Cerrar
                      </button>
                    </div>
                    {plans.length === 0 ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#808080]">
                        <span>Aún no tienes planificaciones guardadas.</span>
                        <button
                          type="button"
                          onClick={onCreateFirstPlan}
                          className="inline-flex items-center gap-1 font-semibold text-[#0F0F0F] hover:underline"
                        >
                          <FilePlus2 className="h-3.5 w-3.5" />
                          <span>Crear en Planificador</span>
                        </button>
                      </div>
                    ) : (
                      <select
                        value={attachedPlanId}
                        onChange={(e) => {
                          setAttachedPlanId(e.target.value);
                          if (e.target.value) setShowPlanPicker(false);
                        }}
                        className="w-full rounded-xl border border-[#E5E5E5] bg-white px-3 py-2 text-xs font-medium text-[#0F0F0F] focus:border-[#0F0F0F] focus:outline-none"
                      >
                        <option value="">Selecciona una planificación...</option>
                        {plans.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.title || 'Sin título'} ({p.level} · {p.durationMinutes} min)
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                )}

                {/* Topic Selector Bar */}
                {(showTopicBar || selectedTopics.length > 0) && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {SUGGESTED_FEED_TOPICS.map((topic) => {
                      const active = selectedTopics.includes(topic);
                      return (
                        <button
                          key={topic}
                          type="button"
                          onClick={() => toggleComposerTopic(topic)}
                          className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-[#0F0F0F] text-white'
                              : 'bg-[#F4F4F4] text-[#525252] hover:text-[#0F0F0F]'
                          }`}
                        >
                          #{topic}
                        </button>
                      );
                    })}
                  </div>
                )}

                {publishError && <p className="text-xs text-[#B84A47]">{publishError}</p>}

                {/* Composer Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F4F4F4] pt-2.5">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setShowPlanPicker((v) => !v)}
                      className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                        showPlanPicker || attachedPlan
                          ? 'bg-[#F2FFCC] text-[#2E2E2E]'
                          : 'text-[#525252] hover:bg-[#F4F4F4] hover:text-[#0F0F0F]'
                      }`}
                    >
                      <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{attachedPlan ? 'Cambiar clase' : 'Adjuntar clase'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowTopicBar((v) => !v)}
                      className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                        showTopicBar || selectedTopics.length > 0
                          ? 'bg-[#F2FFCC] text-[#2E2E2E]'
                          : 'text-[#525252] hover:bg-[#F4F4F4] hover:text-[#0F0F0F]'
                      }`}
                    >
                      <Hash className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Tópicos</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-3">
                    {composerText.length > 0 && (
                      <span
                        className={`text-[11px] tabular-nums ${
                          composerText.length > 720 ? 'text-[#B84A47] font-semibold' : 'text-[#808080]'
                        }`}
                      >
                        {composerText.length}/800
                      </span>
                    )}
                    <button
                      type="submit"
                      disabled={publishing || (!composerText.trim() && !attachedPlanId)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#0F0F0F] px-5 py-2 text-xs font-bold text-white hover:bg-[#2E2E2E] disabled:opacity-40 transition-colors whitespace-nowrap"
                    >
                      {publishing ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>Publicar</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </form>

          {/* Active Topic or Search Summary Strip */}
          {(activeTopic || isSearching) && (
            <div className="border-b border-[#E5E5E5] bg-[#FAFAFA] px-4 py-3 sm:px-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  {activeTopic && (
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F0F0F]">
                      <Hash className="h-3.5 w-3.5 text-[#2E2E2E]" />
                      <span>Tópico: #{activeTopic}</span>
                      <button
                        type="button"
                        onClick={() => setActiveTopic('')}
                        className="ml-1 text-[#808080] hover:text-[#0F0F0F]"
                        aria-label="Quitar filtro de tópico"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  )}
                  {isSearching && (
                    <span className="text-[#525252]">
                      Resultados para <strong className="text-[#0F0F0F]">&ldquo;{searchQuery.trim()}&rdquo;</strong>
                    </span>
                  )}
                </div>

                {isSearching && (
                  <div className="flex items-center gap-1 rounded-lg bg-[#E5E5E5] p-0.5">
                    {(
                      [
                        { id: 'all', label: 'Todo' },
                        { id: 'profiles', label: `Perfiles (${peopleResults.length})` },
                        { id: 'topics', label: `Tópicos (${matchingTopics.length})` },
                      ] as const
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSearchScope(s.id)}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                          searchScope === s.id
                            ? 'bg-white text-[#0F0F0F] shadow-xs'
                            : 'text-[#808080] hover:text-[#0F0F0F]'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Matching Profiles Inline Strip when Searching */}
              {isSearching && (searchScope === 'all' || searchScope === 'profiles') && peopleResults.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold text-[#808080]">Perfiles coincidentes</p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {peopleResults.slice(0, searchScope === 'profiles' ? 8 : 4).map((person) => {
                      const isFollowingPerson =
                        followingSet.has(person.id) || Boolean(person.isFollowing);
                      return (
                        <div
                          key={person.id}
                          className="flex items-center justify-between gap-2 rounded-2xl border border-[#E5E5E5] bg-white px-3 py-2"
                        >
                          <Link
                            to={publicProfilePath(person.handle)}
                            className="flex items-center gap-2.5 min-w-0 group"
                          >
                            <UserAvatar
                              name={person.name}
                              initials={person.avatarInitials}
                              color={person.avatarColor}
                              avatarUrl={person.avatarUrl}
                              size="xs"
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#0F0F0F] truncate group-hover:underline">
                                {person.name}
                              </p>
                              <p className="font-mono text-[11px] text-[#808080] truncate">
                                {person.handle}
                              </p>
                            </div>
                          </Link>
                          <button
                            type="button"
                            disabled={busyUserId === person.id}
                            onClick={() =>
                              void runSidebarAction(person.id, () => onToggleFollow(person.id))
                            }
                            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                              isFollowingPerson
                                ? 'border border-[#E5E5E5] bg-white text-[#0F0F0F]'
                                : 'bg-[#0F0F0F] text-white'
                            }`}
                          >
                            {isFollowingPerson ? 'Siguiendo' : 'Seguir'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Matching Topics Inline Strip when Searching */}
              {isSearching && (searchScope === 'all' || searchScope === 'topics') && matchingTopics.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold text-[#808080]">Tópicos:</span>
                  {matchingTopics.map((item) => (
                    <button
                      key={item.topic}
                      type="button"
                      onClick={() => handleSelectTopic(item.topic)}
                      className={`text-xs font-semibold transition-colors ${
                        activeTopic.toLowerCase() === item.topic.toLowerCase()
                          ? 'text-[#0F0F0F] underline'
                          : 'text-[#2E2E2E] hover:underline'
                      }`}
                    >
                      #{item.topic}
                      {item.count > 0 ? ` (${item.count})` : ''}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Live New Posts Banner (X/Twitter-style without page reload) */}
          {pendingNewCount > 0 && (
            <div className="border-b border-[#E5E5E5] bg-[#FAFAFA] px-4 py-2.5 flex justify-center">
              <button
                type="button"
                data-testid="feed-reveal-new-posts"
                onClick={handleRevealPendingPosts}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#C7FF2E] px-4 py-1.5 text-xs font-bold text-[#0F0F0F] shadow-sm hover:brightness-95 transition-all"
              >
                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  Ver {pendingNewCount}{' '}
                  {pendingNewCount === 1 ? 'nueva publicación' : 'nuevas publicaciones'}
                </span>
              </button>
            </div>
          )}

          {/* Tendencias Context Strip */}
          {filter === 'trending' && !isSearching && (
            <div className="border-b border-[#E5E5E5] bg-[#F2FFCC]/60 px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-[#0F0F0F] font-semibold">
                <Flame className="h-3.5 w-3.5 text-[#3B5200] shrink-0" aria-hidden="true" />
                <span>Tendencias en la comunidad de Educación Física</span>
              </div>
              <span className="text-[11px] text-[#3B5200] hidden sm:inline">
                Ordenado por actividad e interacción
              </span>
            </div>
          )}

          {/* Feed Posts Stream */}
          {searchScope === 'profiles' && isSearching ? (
            <div className="p-8 text-center text-xs text-[#808080]">
              Mostrando perfiles coincidentes arriba. Cambia a{' '}
              <button
                type="button"
                onClick={() => setSearchScope('all')}
                className="font-semibold text-[#0F0F0F] underline"
              >
                Todo
              </button>{' '}
              para ver también las publicaciones.
            </div>
          ) : filteredPosts.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <div className="flex justify-center">
                <TacticalBoardIllustration variant="feed" className="w-32 h-22" />
              </div>
              <p className="font-display text-base font-bold text-[#0F0F0F]">
                {posts.length === 0
                  ? 'Aún no hay publicaciones en la comunidad'
                  : activeTopic
                  ? `Aún no hay publicaciones sobre #${activeTopic}`
                  : filter === 'following'
                  ? 'Aún no hay publicaciones de personas que sigues'
                  : 'No encontramos publicaciones con esa búsqueda'}
              </p>
              <p className="text-xs text-[#525252] max-w-md mx-auto leading-relaxed">
                {posts.length === 0
                  ? 'Sé el primero en compartir una reflexión, tip de cancha o planificación.'
                  : 'Prueba limpiar el buscador o explorar otro tópico de Educación Física.'}
              </p>
              {(activeTopic || isSearching || filter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTopic('');
                    setSearchQuery('');
                    setFilter('all');
                    setSearchScope('all');
                  }}
                  className="mt-2 inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#0F0F0F] px-5 py-2 text-xs font-bold text-[#C7FF2E] hover:bg-[#2E2E2E] transition-colors"
                >
                  Ver todo el feed
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-[#E5E5E5]">
              {filteredPosts.map((post) => {
                const targetAuthorId =
                  post.postType === 'repost' && !post.commentary.trim() && post.repostedPost
                    ? post.repostedPost.authorId
                    : post.authorId;
                const isFriend = connectedFriends.some((f) => f.id === targetAuthorId);
                const isFollowingAuthor =
                  followingSet.has(targetAuthorId) || Boolean(post.authorIsFollowing);

                return (
                  <FeedPostCard
                    key={post.id}
                    post={post}
                    currentUserId={profile.id}
                    isAdmin={isAdmin}
                    isFollowingAuthor={isFollowingAuthor}
                    isFriendAuthor={isFriend}
                    canUseCollaborate={canUseCollaborate}
                    busyUserId={busyUserId}
                    mentionCandidates={mentionCandidates}
                    onToggleLike={onToggleLike}
                    onAddComment={onAddComment}
                    onRepost={onRepostPost}
                    onDeletePost={onDeletePost}
                    onClonePlan={onClonePlan}
                    onToggleFollow={(uid) => runSidebarAction(uid, () => onToggleFollow(uid))}
                    onStartCollabWithFriend={onStartCollabWithFriend}
                    onSelectTopic={handleSelectTopic}
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* RIGHT DISCOVERY, SEARCH & TRENDS RAIL (Twitter/X-style) */}
      <aside className="space-y-4 lg:col-span-4 lg:sticky lg:top-20">
        {/* Desktop Unified Search Bar */}
        <div className="hidden lg:block relative">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#808080]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar perfiles, #tópicos, OA o clases..."
            className="w-full rounded-full border border-[#E5E5E5] bg-white pl-10 pr-9 py-2.5 text-xs sm:text-sm text-[#0F0F0F] focus:border-[#0F0F0F] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Limpiar búsqueda"
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#808080] hover:text-[#0F0F0F]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Trending Topics in Education Física */}
        <section className="rounded-3xl border border-[#E5E5E5] bg-white p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-[#0F0F0F]">
              Tópicos en tendencia
            </h2>
            <TrendingUp className="h-4 w-4 text-[#808080]" aria-hidden="true" />
          </div>

          <div className="divide-y divide-[#F4F4F4]">
            {trendingTopics.map((item) => {
              const isSelected = activeTopic.toLowerCase() === item.topic.toLowerCase();
              return (
                <button
                  key={item.topic}
                  type="button"
                  onClick={() => handleSelectTopic(item.topic)}
                  className={`flex w-full items-center justify-between py-2.5 text-left transition-colors ${
                    isSelected ? 'text-[#2E2E2E]' : 'text-[#0F0F0F] hover:text-[#2E2E2E]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs sm:text-[13px] font-bold truncate">#{item.topic}</p>
                    <p className="text-[11px] text-[#808080] tabular-nums">
                      {item.count > 0
                        ? `${item.count} ${item.count === 1 ? 'publicación' : 'publicaciones'}`
                        : 'Explorar tema'}
                    </p>
                  </div>
                  {isSelected && (
                    <span className="text-[11px] font-semibold text-[#2E2E2E] shrink-0">
                      Activo
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Pending Friend Requests */}
        {pendingIncoming.length > 0 && (
          <section
            data-testid="feed-pending-requests"
            className="rounded-3xl border border-[#C7FF2E] bg-[#F2FFCC] p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xs font-bold text-[#0F0F0F]">
                Solicitudes pendientes ({pendingIncoming.length})
              </h2>
              <button
                type="button"
                onClick={onOpenProfile}
                className="text-[11px] font-semibold text-[#3B5200] hover:underline"
              >
                Ver todas
              </button>
            </div>
            <div className="space-y-2">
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
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#0F0F0F] truncate group-hover:underline">
                        {person.name}
                      </p>
                      <p className="text-[11px] text-[#808080] truncate">{person.handle}</p>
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
                      className="inline-flex h-7 items-center gap-1 rounded-full bg-[#0F0F0F] px-2.5 text-[11px] font-bold text-white hover:bg-black"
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
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#F4F4F4] text-[#808080] hover:bg-[#FCEEEC] hover:text-[#B84A47]"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Who to Follow / Colleagues Discovery */}
        <section className="rounded-3xl border border-[#E5E5E5] bg-white p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-[#0F0F0F]">
              {isSearching ? 'Perfiles encontrados' : 'A quién seguir'}
            </h2>
            <Users className="h-4 w-4 text-[#808080]" aria-hidden="true" />
          </div>

          {loadingPeople ? (
            <div className="flex items-center justify-center py-4 text-xs text-[#808080] gap-1.5">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              <span>Buscando perfiles...</span>
            </div>
          ) : peopleResults.length === 0 ? (
            <p className="py-2 text-xs text-[#808080]">
              {isSearching
                ? 'Sin perfiles coincidentes.'
                : 'Cuando se sumen más colegas aparecerán aquí.'}
            </p>
          ) : (
            <div className="divide-y divide-[#F4F4F4]">
              {peopleResults.slice(0, 5).map((person) => {
                const isFollowingPerson =
                  followingSet.has(person.id) || Boolean(person.isFollowing);
                return (
                  <div key={person.id} className="py-2.5 first:pt-0 last:pb-0 space-y-2">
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
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#0F0F0F] truncate group-hover:underline">
                            {person.name}
                          </p>
                          <p className="text-[11px] text-[#808080] truncate">
                            {person.handle} · {person.followersCount ?? 0} seg.
                          </p>
                          {person.suggestionReason && !isSearching && (
                            <span className="mt-0.5 inline-block rounded-full bg-[#F4F4F4] px-2 py-0.5 text-[10px] font-semibold text-[#525252]">
                              {person.suggestionReason}
                            </span>
                          )}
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
                        className={`flex-1 inline-flex min-h-[32px] items-center justify-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                          isFollowingPerson
                            ? 'border border-[#E5E5E5] bg-white text-[#0F0F0F] hover:border-[#0F0F0F]'
                            : 'bg-[#0F0F0F] text-white hover:bg-[#2E2E2E]'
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
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-[#E5E5E5] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F0F0F] hover:border-[#0F0F0F] transition-colors shrink-0 whitespace-nowrap"
                        >
                          <UserPlus className="h-3 w-3" aria-hidden="true" />
                          <span>Amigo</span>
                        </button>
                      )}
                      {person.status === 'connected' && (
                        <span className="inline-flex min-h-[32px] items-center gap-1 text-[11px] font-semibold text-[#3B5200] px-2 shrink-0">
                          <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Amigo</span>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Compact My Profile Card */}
        <section className="rounded-3xl bg-[#F4F4F4] p-4 space-y-3">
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
              size="md"
              className="rounded-full"
            />
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-[#0F0F0F] truncate group-hover:underline">
                {profile.name}
              </p>
              <p className="text-xs text-[#808080] truncate">{profile.handle}</p>
            </div>
          </button>

          <div className="flex items-center justify-between border-t border-[#E5E5E5] pt-3 text-xs text-[#525252] tabular-nums">
            <span>
              <strong className="text-[#0F0F0F]">{myPostsCount}</strong> posts
            </span>
            <span>
              <strong className="text-[#0F0F0F]">{followingIds.length}</strong> siguiendo
            </span>
            <span>
              <strong className="text-[#0F0F0F]">{followersCount}</strong> seg.
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenProfile}
              className="flex-1 rounded-full bg-white py-2 text-xs font-semibold text-[#0F0F0F] border border-[#E5E5E5] hover:bg-[#0F0F0F] hover:text-white transition-colors whitespace-nowrap"
            >
              Ver mis posts
            </button>
            <Link
              to={publicProfilePath(profile.handle)}
              className="rounded-full bg-white px-3.5 py-2 text-xs font-semibold text-[#525252] border border-[#E5E5E5] hover:text-[#0F0F0F] transition-colors whitespace-nowrap"
            >
              Perfil público
            </Link>
          </div>
        </section>
      </aside>
    </div>
  );
};
