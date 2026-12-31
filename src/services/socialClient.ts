import type {
  FeedComment,
  FeedPost,
  FollowUserSummary,
  FriendConnection,
  FriendStatus,
  LessonPlan,
  PublicProfileData,
} from '../types';
import { getAuthHeaders } from './authClient';

async function parseJson<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Error ${res.status}`);
  }
  return data;
}

export async function fetchPublicProfile(handle: string): Promise<PublicProfileData> {
  const slug = handle.trim().replace(/^@+/, '');
  const res = await fetch(`/api/public/profiles/${encodeURIComponent(slug)}`, {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  return parseJson<PublicProfileData>(res);
}

export async function searchUsersByName(
  query: string,
  signal?: AbortSignal
): Promise<FriendConnection[]> {
  const params = new URLSearchParams();
  if (query.trim()) params.set('q', query.trim());
  const qs = params.toString();
  const res = await fetch(`/api/social/users${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include',
    signal,
  });
  const data = await parseJson<{ users: FriendConnection[] }>(res);
  return data.users ?? [];
}

export async function fetchMyFriends(): Promise<FriendConnection[]> {
  const res = await fetch('/api/social/friends', {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  const data = await parseJson<{ friends: FriendConnection[] }>(res);
  return data.friends ?? [];
}

export interface MyFollowsResponse {
  followingIds: string[];
  following: FollowUserSummary[];
  followers: FollowUserSummary[];
  counts: {
    following: number;
    followers: number;
  };
}

export async function fetchMyFollows(): Promise<MyFollowsResponse> {
  const res = await fetch('/api/social/follows', {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  return parseJson<MyFollowsResponse>(res);
}

export async function followUser(
  targetUserId: string
): Promise<{ following: boolean; followersCount: number }> {
  const res = await fetch(`/api/social/follows/${encodeURIComponent(targetUserId)}`, {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  return parseJson<{ following: boolean; followersCount: number }>(res);
}

export async function unfollowUser(
  targetUserId: string
): Promise<{ following: boolean; followersCount: number }> {
  const res = await fetch(`/api/social/follows/${encodeURIComponent(targetUserId)}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  return parseJson<{ following: boolean; followersCount: number }>(res);
}

export async function sendFriendRequest(targetUserId: string): Promise<FriendStatus> {
  const res = await fetch('/api/social/friends/request', {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify({ targetUserId }),
  });
  const data = await parseJson<{ status: FriendStatus }>(res);
  return data.status;
}

export async function respondToFriendRequest(
  targetUserId: string,
  action: 'accept' | 'decline'
): Promise<FriendStatus> {
  const res = await fetch('/api/social/friends/respond', {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify({ targetUserId, action }),
  });
  const data = await parseJson<{ status: FriendStatus }>(res);
  return data.status;
}

export async function removeOrCancelFriend(targetUserId: string): Promise<void> {
  const res = await fetch(`/api/social/friends/${encodeURIComponent(targetUserId)}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  await parseJson<{ ok: boolean }>(res);
}

export async function fetchCommunityFeed(): Promise<FeedPost[]> {
  const res = await fetch('/api/social/feed', {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  const data = await parseJson<{ posts: FeedPost[] }>(res);
  return data.posts ?? [];
}

export async function fetchCommunityFeedLive(
  headId?: string | null,
  signal?: AbortSignal
): Promise<{ unchanged: boolean; latestPostId: string | null; posts?: FeedPost[] }> {
  const qs = headId ? `?headId=${encodeURIComponent(headId)}` : '';
  const res = await fetch(`/api/social/feed${qs}`, {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include',
    signal,
  });
  return parseJson<{ unchanged: boolean; latestPostId: string | null; posts?: FeedPost[] }>(res);
}

export async function publishPlanToTursoFeed(
  plan: LessonPlan,
  commentary: string,
  topics: string[] = []
): Promise<FeedPost> {
  const res = await fetch('/api/social/feed', {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify({ plan, commentary, topics }),
  });
  const data = await parseJson<{ post: FeedPost }>(res);
  return data.post;
}

export async function createCommunityPost(payload: {
  commentary: string;
  plan?: LessonPlan | null;
  topics?: string[];
}): Promise<FeedPost> {
  const res = await fetch('/api/social/feed', {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  const data = await parseJson<{ post: FeedPost }>(res);
  return data.post;
}

export async function deleteTursoFeedPost(
  postId: string
): Promise<{ ok: boolean; postId: string; repostOfId?: string | null; repostsCount?: number }> {
  const res = await fetch(`/api/social/feed/${encodeURIComponent(postId)}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  return parseJson<{
    ok: boolean;
    postId: string;
    repostOfId?: string | null;
    repostsCount?: number;
  }>(res);
}

export async function repostTursoFeedPost(
  postId: string,
  quoteText = '',
  topics: string[] = []
): Promise<{
  reposted: boolean;
  targetPostId: string;
  post?: FeedPost;
  removedPostId?: string;
  repostsCount: number;
}> {
  const res = await fetch(`/api/social/feed/${encodeURIComponent(postId)}/repost`, {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify({ quoteText, topics }),
  });
  return parseJson<{
    reposted: boolean;
    targetPostId: string;
    post?: FeedPost;
    removedPostId?: string;
    repostsCount: number;
  }>(res);
}

export async function toggleTursoFeedLike(
  postId: string
): Promise<{ postId: string; likedByMe: boolean; likes: number }> {
  const res = await fetch(`/api/social/feed/${encodeURIComponent(postId)}/like`, {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  return parseJson<{ postId: string; likedByMe: boolean; likes: number }>(res);
}

export async function addTursoFeedComment(
  postId: string,
  text: string
): Promise<FeedComment> {
  const res = await fetch(`/api/social/feed/${encodeURIComponent(postId)}/comments`, {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify({ text }),
  });
  const data = await parseJson<{ comment: FeedComment }>(res);
  return data.comment;
}
