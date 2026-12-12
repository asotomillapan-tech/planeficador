import {
  CollabChatMessage,
  CollabRoom,
  FeedComment,
  FeedPost,
  FriendConnection,
  LessonPlan,
  TeacherProfile,
} from '../types';

export type FeedFilterMode = 'all' | 'escolar' | 'parvularia' | 'academia' | 'friends';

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
  myProfileId: string
): FeedPost[] {
  const q = normalizeText(query);
  const friendSet = new Set([...connectedFriendIds, myProfileId]);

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

    if (!q) return true;
    const haystack = normalizeText(
      [
        post.authorName,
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
  timestampLabel = 'Ahora'
): CollabRoom[] {
  const trimmed = text.trim();
  if (!trimmed) return rooms;
  const msg: CollabChatMessage = {
    id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    senderId: profile.id,
    senderName: profile.name,
    senderInitials: profile.avatarInitials,
    senderColor: profile.avatarColor,
    text: trimmed,
    sectionTag: sectionTag || undefined,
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
