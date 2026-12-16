import test from 'node:test';
import assert from 'node:assert/strict';
import type { CollabRoom, FeedPost, FriendConnection, LessonPlan, TeacherProfile } from '../types.ts';
import {
  addFeedPostComment,
  appendCollabMessage,
  applyFollowToggleToIds,
  clonePlanFromFeed,
  createFeedPostFromPlan,
  extractHashtags,
  extractTrendingTopics,
  filterCollabMessages,
  filterFeedPosts,
  filterPeopleList,
  getDisplayFirstName,
  getUserProfilePosts,
  groupFriendsByStatus,
  mergeCollabMessagesIdempotent,
  toggleFeedPostLike,
  toggleMessageReaction,
  updateFriendStatus,
} from './socialLogic.ts';

const PROFILE: TeacherProfile = {
  id: 'u-1',
  name: 'Prof. Martín Lagos',
  handle: '@m.lagos',
  roleTitle: 'Docente EF',
  institution: 'UFRO',
  city: 'Temuco',
  specialty: 'Atletismo',
  bio: '',
  avatarInitials: 'ML',
  avatarColor: '#111214',
  levelsTaught: ['7° Básico'],
};

const PLAN_ESCOLAR: LessonPlan = {
  id: 'p-1',
  title: 'Fundamentos de Voleibol',
  context: 'escolar',
  templateId: 'tpl-escolar-mineduc',
  courseId: '',
  level: '7° Básico',
  subject: 'Educación Física y Salud',
  unidad: 'Deportes colectivos',
  oaCodes: ['EF07 OA 01'],
  oaText: 'Aplicar fundamentos tácticos.',
  date: '2026-04-12',
  durationMinutes: 90,
  objetivoClase: 'Practicar golpe de antebrazo.',
  aptitudesHabilidades: 'Coordinación',
  actitudes: 'Trabajo en equipo',
  inicio: 'Movilidad',
  desarrollo: 'Progresión en parejas',
  cierre: 'Elongación',
  evaluacion: 'Rúbrica',
  instrumentoEvaluacion: 'Rúbrica',
  recursos: 'Balones de voleibol',
  adaptacionesDUA: 'Balones livianos',
  customFields: [],
  status: 'lista',
  isPublic: true,
  createdAt: '2026-04-10',
  updatedAt: '2026-04-10',
};

const PLAN_ACADEMIA: LessonPlan = {
  ...PLAN_ESCOLAR,
  id: 'p-2',
  title: 'Velocidad y agilidad',
  context: 'academia',
  level: 'Academia / Entrenamiento Deportivo',
  subject: 'Entrenamiento Deportivo',
};

const POSTS: FeedPost[] = [
  {
    id: 'post-1',
    authorId: 'u-2',
    authorName: 'Carla Ruiz',
    authorHandle: '@c.ruiz',
    authorRole: 'Docente EF',
    authorInstitution: 'UFRO',
    authorInitials: 'CR',
    authorColor: '#9884F4',
    createdAt: '2026-04-10',
    commentary: 'Excelente sesión de voleibol.',
    planSnapshot: PLAN_ESCOLAR,
    likes: 3,
    likedByMe: false,
    savedByMe: false,
    comments: [],
  },
  {
    id: 'post-2',
    authorId: 'u-1',
    authorName: PROFILE.name,
    authorHandle: PROFILE.handle,
    authorRole: PROFILE.roleTitle,
    authorInstitution: PROFILE.institution,
    authorInitials: PROFILE.avatarInitials,
    authorColor: PROFILE.avatarColor,
    createdAt: '2026-04-09',
    commentary: 'Circuito de velocidad.',
    planSnapshot: PLAN_ACADEMIA,
    likes: 1,
    likedByMe: false,
    savedByMe: false,
    comments: [],
  },
];

const FRIENDS: FriendConnection[] = [
  {
    id: 'u-2',
    name: 'Carla Ruiz',
    handle: '@c.ruiz',
    roleTitle: 'Docente EF',
    institution: 'UFRO',
    city: 'Temuco',
    specialty: 'Voleibol',
    avatarInitials: 'CR',
    avatarColor: '#9884F4',
    status: 'connected',
    publicPlansCount: 2,
    mutualFriends: 1,
  },
  {
    id: 'u-3',
    name: 'Diego Vera',
    handle: '@d.vera',
    roleTitle: 'Estudiante EF',
    institution: 'UFRO',
    city: 'Temuco',
    specialty: 'Fútbol',
    avatarInitials: 'DV',
    avatarColor: '#7CD4FA',
    status: 'pending_incoming',
    publicPlansCount: 0,
    mutualFriends: 0,
  },
  {
    id: 'u-4',
    name: 'Sofía Castro',
    handle: '@s.castro',
    roleTitle: 'Docente EF',
    institution: 'Liceo Sur',
    city: 'Valdivia',
    specialty: 'Gimnasia',
    avatarInitials: 'SC',
    avatarColor: '#85E8A8',
    status: 'pending_outgoing',
    publicPlansCount: 4,
    mutualFriends: 0,
  },
];

const ROOMS: CollabRoom[] = [
  {
    id: 'room-1',
    title: 'Plan conjunto 7°',
    updatedAt: 'Hoy',
    lastActivity: 'Creada',
    collaboratorIds: ['u-2'],
    plan: PLAN_ESCOLAR,
    messages: [],
  },
];

test('filterFeedPosts filters by context, friends, following, and accent-insensitive keywords', () => {
  const friendIds = FRIENDS.filter((f) => f.status === 'connected').map((f) => f.id);

  const all = filterFeedPosts(POSTS, 'all', '', friendIds, PROFILE.id, ['u-2']);
  assert.equal(all.length, 2);

  const followingOnly = filterFeedPosts(POSTS, 'following', '', [], PROFILE.id, ['u-2']);
  assert.equal(followingOnly.length, 1);
  assert.equal(followingOnly[0].authorId, 'u-2');

  const academia = filterFeedPosts(POSTS, 'academia', '', friendIds, PROFILE.id);
  assert.equal(academia.length, 1);
  assert.ok(academia.every((p) => p.planSnapshot?.context === 'academia'));

  const searchHit = filterFeedPosts(POSTS, 'all', 'voleibol', friendIds, PROFILE.id);
  assert.equal(searchHit.length, 1);
});

test('groupFriendsByStatus, filterPeopleList, and applyFollowToggleToIds manage network lists cleanly', () => {
  const grouped = groupFriendsByStatus(FRIENDS);
  assert.equal(grouped.connected.length, 1);
  assert.equal(grouped.incoming.length, 1);
  assert.equal(grouped.outgoing.length, 1);

  const filtered = filterPeopleList(FRIENDS, 'futbol');
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, 'u-3');

  const followed = applyFollowToggleToIds(['u-2'], 'u-4', true);
  assert.deepEqual(followed.sort(), ['u-2', 'u-4']);
  const unfollowed = applyFollowToggleToIds(followed, 'u-2', false);
  assert.deepEqual(unfollowed, ['u-4']);
});

test('toggleFeedPostLike and addFeedPostComment update feed posts immutably', () => {
  const targetId = POSTS[0].id;
  const liked = toggleFeedPostLike(POSTS, targetId);
  assert.equal(liked[0].likedByMe, true);
  assert.equal(liked[0].likes, 4);

  const unliked = toggleFeedPostLike(liked, targetId);
  assert.equal(unliked[0].likedByMe, false);
  assert.equal(unliked[0].likes, 3);

  const commented = addFeedPostComment(unliked, targetId, PROFILE, 'Excelente progresión');
  assert.equal(commented[0].comments.length, 1);
  assert.equal(commented[0].comments[0].text, 'Excelente progresión');
});

test('clonePlanFromFeed and createFeedPostFromPlan preserve curriculum data cleanly', () => {
  assert.ok(POSTS[0].planSnapshot);
  const cloned = clonePlanFromFeed(POSTS[0].planSnapshot, '2026-12-11');
  assert.equal(cloned.status, 'borrador');
  assert.equal(cloned.isPublic, false);
  assert.equal(cloned.level, POSTS[0].planSnapshot.level);

  const published = createFeedPostFromPlan(PLAN_ESCOLAR, PROFILE, 'Probada hoy en cancha');
  assert.equal(published.authorId, PROFILE.id);
  assert.equal(published.planSnapshot?.isPublic, true);
  assert.equal(published.commentary, 'Probada hoy en cancha');
});

test('extractHashtags, extractTrendingTopics, topic filtering, and getUserProfilePosts support standalone posts and reposts', () => {
  const tags = extractHashtags('Excelente clase de #Baloncesto con apoyo #DUA y #baloncesto!', ['Evaluación']);
  assert.deepEqual(tags, ['Evaluación', 'Baloncesto', 'DUA']);

  const mixedPosts: FeedPost[] = [
    ...POSTS,
    {
      id: 'post-text-3',
      postType: 'post',
      authorId: 'u-1',
      authorName: PROFILE.name,
      authorHandle: PROFILE.handle,
      authorRole: PROFILE.roleTitle,
      authorInstitution: PROFILE.institution,
      authorInitials: PROFILE.avatarInitials,
      authorColor: PROFILE.avatarColor,
      createdAt: 'Ahora',
      commentary: 'Tip rápido de #DUA para clases de #Baloncesto en patio compartido',
      topics: ['DUA', 'Baloncesto'],
      planSnapshot: null,
      likes: 0,
      likedByMe: false,
      savedByMe: false,
      comments: [],
    },
    {
      id: 'post-repost-4',
      postType: 'repost',
      authorId: 'u-1',
      authorName: PROFILE.name,
      authorHandle: PROFILE.handle,
      authorRole: PROFILE.roleTitle,
      authorInstitution: PROFILE.institution,
      authorInitials: PROFILE.avatarInitials,
      authorColor: PROFILE.avatarColor,
      createdAt: 'Ahora',
      commentary: '',
      planSnapshot: null,
      repostOfId: 'post-1',
      repostedPost: {
        id: 'post-1',
        authorId: 'u-2',
        authorName: 'Carla Ruiz',
        authorHandle: '@c.ruiz',
        authorRole: 'Docente EF',
        authorInstitution: 'UFRO',
        authorInitials: 'CR',
        authorColor: '#9884F4',
        createdAt: '2026-04-10',
        commentary: 'Excelente sesión de voleibol.',
        planSnapshot: PLAN_ESCOLAR,
      },
      likes: 0,
      likedByMe: false,
      savedByMe: false,
      comments: [],
    },
  ];

  const trending = extractTrendingTopics(mixedPosts, 6);
  assert.ok(trending.some((t) => t.topic === 'DUA'));
  assert.ok(trending.some((t) => t.topic === 'Baloncesto'));

  const onlyDUA = filterFeedPosts(mixedPosts, 'all', '', [], PROFILE.id, [], '#DUA');
  assert.equal(onlyDUA.length, 1);
  assert.equal(onlyDUA[0].id, 'post-text-3');

  const onlyPlans = filterFeedPosts(mixedPosts, 'plans', '', [], PROFILE.id);
  assert.equal(onlyPlans.length, 3); // post-1, post-2, and repost of post-1

  assert.equal(getUserProfilePosts(mixedPosts, 'u-1', 'all').length, 3);
  assert.equal(getUserProfilePosts(mixedPosts, 'u-1', 'plans').length, 1);
  assert.equal(getUserProfilePosts(mixedPosts, 'u-1', 'reposts').length, 1);
});

test('collaborative chat helpers support replies, reactions, pinning filters, and idempotent merges', () => {
  const updatedFriends = updateFriendStatus(FRIENDS, 'u-3', 'connected');
  assert.equal(updatedFriends.find((f) => f.id === 'u-3')?.status, 'connected');

  const updatedRooms = appendCollabMessage(
    ROOMS,
    'room-1',
    PROFILE,
    'Sumemos variante DUA en cierre',
    'Cierre',
    'Ahora',
    { id: 'cmsg-0', author: 'Carla Ruiz', snippet: 'Revisemos tiempos de vuelta a la calma' },
    'cmsg-1'
  );
  assert.equal(updatedRooms[0].messages.length, 1);
  assert.equal(updatedRooms[0].messages[0].sectionTag, 'Cierre');
  assert.equal(updatedRooms[0].messages[0].replyToId, 'cmsg-0');
  assert.equal(updatedRooms[0].lastActivity, 'Martín escribió en el chat');
  assert.equal(getDisplayFirstName('Prof. Martín Lagos'), 'Martín');
  assert.equal(getDisplayFirstName('Carla Ruiz'), 'Carla');

  const r1 = toggleMessageReaction({}, '👍', 'u-1');
  assert.deepEqual(r1['👍'], ['u-1']);
  const r2 = toggleMessageReaction(r1, '👍', 'u-2');
  assert.deepEqual(r2['👍'], ['u-1', 'u-2']);
  const r3 = toggleMessageReaction(r2, '👍', 'u-1');
  assert.deepEqual(r3['👍'], ['u-2']);

  const msgs = [
    { ...updatedRooms[0].messages[0], isPinned: true },
    {
      ...updatedRooms[0].messages[0],
      id: 'cmsg-2',
      text: 'Ajustemos calentamiento de 10 minutos',
      sectionTag: 'Inicio',
      isPinned: false,
    },
  ];
  assert.equal(filterCollabMessages(msgs, 'pinned').length, 1);
  assert.equal(filterCollabMessages(msgs, 'Inicio').length, 1);
  assert.equal(filterCollabMessages(msgs, 'all', 'calentamiento').length, 1);

  const merged = mergeCollabMessagesIdempotent(
    [
      { ...msgs[0], id: 'tmp-local-1' },
      msgs[1],
    ],
    msgs
  );
  assert.equal(merged.length, 3);
  assert.ok(merged.some((m) => m.id === 'tmp-local-1'));
});
