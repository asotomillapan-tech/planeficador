import {
  CollabChatMessage,
  CollabReactionEmoji,
  CollabRoom,
  FeedComment,
  FeedPost,
  FollowUserSummary,
  FriendConnection,
  LessonPlan,
  TeacherProfile,
} from '../types';

export type FeedFilterMode =
  | 'all'
  | 'following'
  | 'plans'
  | 'escolar'
  | 'parvularia'
  | 'academia'
  | 'friends';

export const ALLOWED_COLLAB_REACTIONS: CollabReactionEmoji[] = ['👍', '✅', '💡', '❤️'];

export const SUGGESTED_FEED_TOPICS = [
  'DUA',
  'Evaluación',
  'Baloncesto',
  'Fútbol',
  'Vóleibol',
  'Atletismo',
  'JuegosMotores',
  'Entrenamiento',
  'Parvularia',
  'VidaActiva',
] as const;

export interface TrendingTopicItem {
  topic: string;
  count: number;
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function normalizeTopicTag(raw: string): string {
  return raw
    .trim()
    .replace(/^#+/, '')
    .replace(/[^\p{L}\p{N}_-]/gu, '')
    .slice(0, 32);
}

export function extractHashtags(text: string, extraTopics: string[] = []): string[] {
  const seen = new Map<string, string>();
  const addTag = (raw: string) => {
    const clean = normalizeTopicTag(raw);
    if (clean.length < 2) return;
    const key = normalizeText(clean);
    if (!seen.has(key)) {
      seen.set(key, clean);
    }
  };

  for (const extra of extraTopics) {
    addTag(extra);
  }

  const regex = /(?:^|[\s([{"'¿¡])#([\p{L}\p{N}_-]{2,32})/gu;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text || '')) !== null) {
    addTag(match[1]);
    if (seen.size >= 8) break;
  }

  return Array.from(seen.values()).slice(0, 8);
}

export function getEffectivePlanSnapshot(post: FeedPost): LessonPlan | null {
  return post.planSnapshot ?? post.repostedPost?.planSnapshot ?? null;
}

export function extractTrendingTopics(posts: FeedPost[], limit = 8): TrendingTopicItem[] {
  const counts = new Map<string, { label: string; count: number }>();

  const bump = (raw: string) => {
    const clean = normalizeTopicTag(raw);
    if (clean.length < 2) return;
    const key = normalizeText(clean);
    const existing = counts.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      counts.set(key, { label: clean, count: 1 });
    }
  };

  for (const post of posts) {
    const tags = new Set<string>();
    for (const t of post.topics ?? []) tags.add(t);
    for (const t of extractHashtags(post.commentary)) tags.add(t);
    for (const t of post.repostedPost?.topics ?? []) tags.add(t);

    const plan = getEffectivePlanSnapshot(post);
    if (plan) {
      for (const oa of plan.oaCodes ?? []) {
        if (oa) tags.add(oa.replace(/\s+/g, ''));
      }
      if (plan.context === 'academia') tags.add('Entrenamiento');
      if (plan.subject === 'Corporalidad y Movimiento') tags.add('Parvularia');
    }

    for (const t of tags) {
      bump(t);
    }
  }

  return Array.from(counts.values())
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'es'))
    .slice(0, limit)
    .map((entry) => ({ topic: entry.label, count: entry.count }));
}

export function getDisplayFirstName(fullName: string): string {
  const tokens = fullName.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return 'Docente';
  const nonHonorific = tokens.find((t) => !/^(prof|profe|dr|dra|lic|mg|sr|sra)\.?$/i.test(t));
  return nonHonorific ?? tokens[0];
}

export function filterFeedPosts(
  posts: FeedPost[],
  filter: FeedFilterMode,
  query: string,
  connectedFriendIds: string[],
  myProfileId: string,
  followingIds: string[] = [],
  activeTopic = ''
): FeedPost[] {
  const q = normalizeText(query.replace(/^#/, ''));
  const normalizedTopic = normalizeText(normalizeTopicTag(activeTopic));
  const friendSet = new Set([...connectedFriendIds, myProfileId]);
  const followingSet = new Set(followingIds);

  return posts.filter((post) => {
    const plan = getEffectivePlanSnapshot(post);

    if (filter === 'plans' && !plan) {
      return false;
    }
    if (
      filter === 'escolar' &&
      (!plan || plan.context !== 'escolar' || plan.subject === 'Corporalidad y Movimiento')
    ) {
      return false;
    }
    if (filter === 'parvularia' && (!plan || plan.subject !== 'Corporalidad y Movimiento')) {
      return false;
    }
    if (filter === 'academia' && (!plan || plan.context !== 'academia')) {
      return false;
    }
    if (filter === 'friends' && !friendSet.has(post.authorId)) {
      return false;
    }
    if (filter === 'following' && !followingSet.has(post.authorId)) {
      return false;
    }

    const combinedTopics = [
      ...(post.topics ?? []),
      ...extractHashtags(post.commentary),
      ...(post.repostedPost?.topics ?? []),
      ...(plan?.oaCodes ?? []),
      plan?.context === 'academia' ? 'Entrenamiento' : '',
      plan?.subject === 'Corporalidad y Movimiento' ? 'Parvularia' : '',
    ];

    if (normalizedTopic) {
      const topicMatch =
        combinedTopics.some((t) => normalizeText(normalizeTopicTag(t)) === normalizedTopic) ||
        normalizeText(post.commentary).includes(normalizedTopic) ||
        normalizeText(plan?.title || '').includes(normalizedTopic) ||
        normalizeText(plan?.unidad || '').includes(normalizedTopic);
      if (!topicMatch) return false;
    }

    if (!q) return true;
    const haystack = normalizeText(
      [
        post.authorName,
        post.authorHandle || '',
        post.authorInstitution,
        post.commentary,
        combinedTopics.join(' '),
        post.repostedPost?.authorName || '',
        post.repostedPost?.authorHandle || '',
        post.repostedPost?.commentary || '',
        plan?.title || '',
        plan?.level || '',
        plan?.subject || '',
        plan?.unidad || '',
        plan?.objetivoClase || '',
        (plan?.oaCodes ?? []).join(' '),
      ].join(' ')
    );
    return haystack.includes(q);
  });
}

export function getUserProfilePosts(
  posts: FeedPost[],
  userId: string,
  tab: 'all' | 'plans' | 'reposts' = 'all'
): FeedPost[] {
  const mine = posts.filter((p) => p.authorId === userId);
  if (tab === 'plans') {
    return mine.filter((p) => Boolean(p.planSnapshot) && p.postType !== 'repost');
  }
  if (tab === 'reposts') {
    return mine.filter((p) => p.postType === 'repost' || Boolean(p.repostOfId));
  }
  return mine;
}

export function groupFriendsByStatus(friends: FriendConnection[]): {
  connected: FriendConnection[];
  incoming: FriendConnection[];
  outgoing: FriendConnection[];
} {
  const connected: FriendConnection[] = [];
  const incoming: FriendConnection[] = [];
  const outgoing: FriendConnection[] = [];
  for (const f of friends) {
    if (f.status === 'connected') connected.push(f);
    else if (f.status === 'pending_incoming') incoming.push(f);
    else if (f.status === 'pending_outgoing') outgoing.push(f);
  }
  return { connected, incoming, outgoing };
}

export function filterPeopleList<
  T extends Pick<FriendConnection, 'name' | 'handle' | 'institution' | 'specialty' | 'city'>
>(people: T[], query: string): T[] {
  const q = normalizeText(query);
  if (!q) return people;
  return people.filter((person) => {
    const haystack = normalizeText(
      [person.name, person.handle, person.institution, person.specialty, person.city].join(' ')
    );
    return haystack.includes(q);
  });
}

export function applyFollowToggleToIds(
  followingIds: string[],
  targetUserId: string,
  nextFollowing: boolean
): string[] {
  const set = new Set(followingIds);
  if (nextFollowing) {
    set.add(targetUserId);
  } else {
    set.delete(targetUserId);
  }
  return Array.from(set);
}

export function sortCreatorsByPlans(people: FollowUserSummary[]): FollowUserSummary[] {
  return [...people].sort(
    (a, b) =>
      b.publicPlansCount - a.publicPlansCount ||
      b.followersCount - a.followersCount ||
      a.name.localeCompare(b.name, 'es')
  );
}

export function toggleFeedPostLike(posts: FeedPost[], postId: string): FeedPost[] {
  return posts.map((p) => {
    if (p.id !== postId) return p;
    const nextLiked = !p.likedByMe;
    return {
      ...p,
      likedByMe: nextLiked,
      likes: Math.max(0, p.likes + (nextLiked ? 1 : -1)),
    };
  });
}

export function addFeedPostComment(
  posts: FeedPost[],
  postId: string,
  profile: TeacherProfile,
  text: string,
  timestampLabel = 'Ahora'
): FeedPost[] {
  const trimmed = text.trim();
  if (!trimmed) return posts;
  const newComment: FeedComment = {
    id: `cmt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    authorId: profile.id,
    authorName: profile.name,
    authorInitials: profile.avatarInitials,
    authorColor: profile.avatarColor,
    text: trimmed,
    createdAt: timestampLabel,
  };
  return posts.map((p) =>
    p.id === postId ? { ...p, comments: [...p.comments, newComment] } : p
  );
}

export function clonePlanFromFeed(source: LessonPlan, todayISO: string): LessonPlan {
  return {
    ...source,
    id: `plan-clone-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    courseId: '',
    date: '',
    status: 'borrador',
    isPublic: false,
    createdAt: todayISO,
    updatedAt: todayISO,
  };
}

export function createFeedPostFromPlan(
  plan: LessonPlan,
  profile: TeacherProfile,
  commentary: string
): FeedPost {
  return {
    id: `post-${Date.now()}`,
    authorId: profile.id,
    authorName: profile.name,
    authorRole: profile.roleTitle,
    authorInstitution: profile.institution,
    authorInitials: profile.avatarInitials,
    authorColor: profile.avatarColor,
    createdAt: 'Ahora',
    commentary: commentary.trim() || `Comparto esta planificación de ${plan.level}.`,
    planSnapshot: { ...plan, isPublic: true },
    likes: 0,
    likedByMe: false,
    savedByMe: false,
    comments: [],
  };
}

export function updateFriendStatus(
  friends: FriendConnection[],
  friendId: string,
  status: FriendConnection['status']
): FriendConnection[] {
  return friends.map((f) => (f.id === friendId ? { ...f, status } : f));
}

export function appendCollabMessage(
  rooms: CollabRoom[],
  roomId: string,
  profile: TeacherProfile,
  text: string,
  sectionTag?: string,
  timestampLabel = 'Ahora',
  replyTo?: { id: string; author: string; snippet: string } | null,
  customId?: string
): CollabRoom[] {
  const trimmed = text.trim();
  if (!trimmed) return rooms;
  const msg: CollabChatMessage = {
    id: customId || `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    senderId: profile.id,
    senderName: profile.name,
    senderInitials: profile.avatarInitials,
    senderColor: profile.avatarColor,
    senderAvatarUrl: profile.avatarUrl ?? null,
    text: trimmed,
    sectionTag: sectionTag || undefined,
    replyToId: replyTo?.id ?? null,
    replyToAuthor: replyTo?.author ?? null,
    replyToSnippet: replyTo ? replyTo.snippet.slice(0, 120) : null,
    isPinned: false,
    reactions: {},
    createdAt: timestampLabel,
  };
  return rooms.map((r) =>
    r.id === roomId
      ? {
          ...r,
          updatedAt: timestampLabel,
          lastActivity: `${getDisplayFirstName(profile.name)} escribió en el chat`,
          messages: [...r.messages, msg],
        }
      : r
  );
}

export function toggleMessageReaction(
  reactions: Record<string, string[]> | undefined,
  emoji: string,
  userId: string
): Record<string, string[]> {
  const next: Record<string, string[]> = {};
  for (const [key, list] of Object.entries(reactions || {})) {
    if (Array.isArray(list) && list.length > 0) {
      next[key] = Array.from(new Set(list));
    }
  }
  const current = next[emoji] || [];
  if (current.includes(userId)) {
    const filtered = current.filter((id) => id !== userId);
    if (filtered.length > 0) {
      next[emoji] = filtered;
    } else {
      delete next[emoji];
    }
  } else {
    next[emoji] = [...current, userId];
  }
  return next;
}

export function filterCollabMessages(
  messages: CollabChatMessage[],
  sectionFilter: string,
  searchQuery = ''
): CollabChatMessage[] {
  const q = normalizeText(searchQuery);
  return messages.filter((msg) => {
    if (sectionFilter === 'pinned' && !msg.isPinned) return false;
    if (
      sectionFilter !== 'all' &&
      sectionFilter !== 'pinned' &&
      normalizeText(msg.sectionTag || '') !== normalizeText(sectionFilter)
    ) {
      return false;
    }
    if (!q) return true;
    const hay = normalizeText(
      [msg.senderName, msg.text, msg.sectionTag || '', msg.replyToSnippet || ''].join(' ')
    );
    return hay.includes(q);
  });
}

export function mergeCollabMessagesIdempotent(
  localMessages: CollabChatMessage[],
  remoteMessages: CollabChatMessage[]
): CollabChatMessage[] {
  const byId = new Map<string, CollabChatMessage>();
  for (const msg of remoteMessages) {
    byId.set(msg.id, msg);
  }
  // Keep only pending optimistic local messages that haven't been replaced yet
  for (const local of localMessages) {
    if (local.id.startsWith('tmp-') && !byId.has(local.id)) {
      byId.set(local.id, local);
    }
  }
  return Array.from(byId.values());
}
