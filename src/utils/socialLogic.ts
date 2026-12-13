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

export type FeedFilterMode = 'all' | 'following' | 'escolar' | 'parvularia' | 'academia' | 'friends';

export const ALLOWED_COLLAB_REACTIONS: CollabReactionEmoji[] = ['👍', '✅', '💡', '❤️'];

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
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
  followingIds: string[] = []
): FeedPost[] {
  const q = normalizeText(query);
  const friendSet = new Set([...connectedFriendIds, myProfileId]);
  const followingSet = new Set(followingIds);

  return posts.filter((post) => {
    const plan = post.planSnapshot;
    if (filter === 'escolar' && (plan.context !== 'escolar' || plan.subject === 'Corporalidad y Movimiento')) {
      return false;
    }
    if (filter === 'parvularia' && plan.subject !== 'Corporalidad y Movimiento') {
      return false;
    }
    if (filter === 'academia' && plan.context !== 'academia') {
      return false;
    }
    if (filter === 'friends' && !friendSet.has(post.authorId)) {
      return false;
    }
    if (filter === 'following' && !followingSet.has(post.authorId)) {
      return false;
    }

    if (!q) return true;
    const haystack = normalizeText(
      [
        post.authorName,
        post.authorHandle || '',
        post.authorInstitution,
        post.commentary,
        plan.title,
        plan.level,
        plan.subject,
        plan.unidad,
        plan.objetivoClase,
        plan.oaCodes.join(' '),
      ].join(' ')
    );
    return haystack.includes(q);
  });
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
