import { describe, expect, it } from 'bun:test';
import type { FeedPost } from '../types';
import {
  computePostEngagementScore,
  extractTrendingTopics,
  filterFeedPosts,
  rankFeedPosts,
} from './socialLogic';

function makePost(overrides: Partial<FeedPost> & { id: string }): FeedPost {
  return {
    id: overrides.id,
    postType: 'post',
    authorId: 'u_other',
    authorName: 'Profe Test',
    authorHandle: '@profetest',
    authorRole: 'Docente EF',
    authorInstitution: 'Liceo Central',
    authorInitials: 'PT',
    authorColor: '#0F0F0F',
    createdAt: 'Hace 5 min',
    commentary: 'Clase de prueba',
    topics: [],
    planSnapshot: null,
    repostOfId: null,
    repostedPost: null,
    repostsCount: 0,
    repostedByMe: false,
    likes: 0,
    likedByMe: false,
    savedByMe: false,
    comments: [],
    ...overrides,
  };
}

describe('socialLogic ranking & trending', () => {
  it('computes engagement score weighting reposts > comments > likes', () => {
    const quiet = makePost({ id: 'p1', likes: 1 });
    const hot = makePost({
      id: 'p2',
      likes: 4,
      repostsCount: 2,
      comments: [
        {
          id: 'c1',
          authorId: 'u2',
          authorName: 'Ana',
          authorInitials: 'AN',
          authorColor: '#0F0F0F',
          text: 'Buenísima',
          createdAt: 'Ahora',
        },
      ],
    });
    expect(computePostEngagementScore(hot)).toBeGreaterThan(computePostEngagementScore(quiet));
    expect(computePostEngagementScore(hot)).toBe(4 * 2 + 1 * 3 + 2 * 4);
  });

  it('ranks trending posts by engagement while keeping Para ti balanced with friends', () => {
    const posts: FeedPost[] = [
      makePost({ id: 'p_new_stranger', authorId: 'u_stranger', commentary: 'Hola mundo' }),
      makePost({
        id: 'p_friend',
        authorId: 'u_friend',
        commentary: 'Actividad de #Atletismo en patio',
        topics: ['Atletismo'],
        likes: 2,
      }),
      makePost({
        id: 'p_viral',
        authorId: 'u_viral',
        commentary: 'Rúbrica completa #DUA',
        topics: ['DUA'],
        likes: 12,
        repostsCount: 5,
      }),
    ];

    const trending = rankFeedPosts(posts, 'trending');
    expect(trending[0].id).toBe('p_viral');

    const forYou = rankFeedPosts(posts, 'all', {
      connectedFriendIds: ['u_friend'],
      followingIds: [],
      myProfileId: 'u_me',
      mySpecialty: 'Atletismo escolar',
    });
    expect(forYou[0].id).toBe('p_friend');
    expect(forYou[1].id).toBe('p_viral');
    expect(forYou[2].id).toBe('p_new_stranger');
  });

  it('extracts trending topics weighted by engagement and filters by topic', () => {
    const posts: FeedPost[] = [
      makePost({ id: 'p1', topics: ['Fútbol'], likes: 0 }),
      makePost({ id: 'p2', topics: ['DUA'], likes: 10, repostsCount: 3 }),
      makePost({ id: 'p3', commentary: 'Circuito #DUA para 5to básico', likes: 3 }),
    ];

    const topics = extractTrendingTopics(posts, 5);
    expect(topics[0].topic).toBe('DUA');
    expect(topics[0].count).toBe(2);

    const filtered = filterFeedPosts(posts, 'trending', '', [], 'u_me', [], 'DUA');
    expect(filtered.map((p) => p.id)).toEqual(['p2', 'p3']);
  });
});
