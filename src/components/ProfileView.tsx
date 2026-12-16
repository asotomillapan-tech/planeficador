import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BellPlus,
  Building2,
  Camera,
  Check,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Gift,
  Globe,
  ImagePlus,
  Loader2,
  Lock,
  MapPin,
  MessageSquare,
  Search,
  Share2,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  FeedPost,
  FollowUserSummary,
  FriendConnection,
  LessonPlan,
  ReferralSummary,
  TeacherProfile,
} from '../types';
import { exportMyAccountData } from '../services/authClient';
import { searchUsersByName } from '../services/socialClient';
import { fetchMyReferrals } from '../services/workspaceCloudClient';
import { exportPlanToPDF } from '../utils/exporters';
import { processImageFileToDataUrl } from '../utils/imageUpload';
import { PRIVACY_ROUTE, TERMS_ROUTE, publicProfilePath } from '../utils/routingAndOnboarding';
import { filterPeopleList, getUserProfilePosts, groupFriendsByStatus } from '../utils/socialLogic';
import { FeedPostCard } from './FeedPostCard';
import { UserAvatar } from './UserAvatar';

interface ProfileViewProps {
  profile: TeacherProfile;
  plans: LessonPlan[];
  friends: FriendConnection[];
  followingIds: string[];
  following: FollowUserSummary[];
  followers: FollowUserSummary[];
  feedPosts: FeedPost[];
  canUseCollaborate: boolean;
  isAdmin?: boolean;
  onUpdateProfile: (profile: TeacherProfile) => Promise<void>;
  onDeleteAccount?: (password: string) => Promise<void>;
  onTogglePlanPublic: (planId: string) => void;
  onOpenPlan: (planId: string) => void;
  onPublishToFeed: (planId: string) => void;
  onCreatePost?: (payload: {
    commentary: string;
    planId?: string | null;
    topics?: string[];
  }) => Promise<void>;
  onDeletePost?: (postId: string) => Promise<void>;
  onRepostPost?: (postId: string, quoteText?: string) => Promise<void>;
  onToggleLike?: (postId: string) => void;
  onAddComment?: (postId: string, text: string) => void;
  onClonePlan?: (plan: LessonPlan) => void;
  onSendFriendRequest: (targetUserId: string) => Promise<void>;
  onRespondFriendRequest: (targetUserId: string, action: 'accept' | 'decline') => Promise<void>;
  onRemoveFriend: (targetUserId: string) => Promise<void>;
  onToggleFollow: (targetUserId: string) => Promise<void>;
  onStartCollabWithFriend: (friendId: string) => void;
  onOpenFeed: () => void;
  onNotify?: (kind: 'success' | 'info' | 'error', text: string) => void;
}

const AVATAR_COLORS = ['#111214', '#F26666', '#9884F4', '#7CD4FA', '#85E8A8', '#E8EE63'];
const BRAND_ACCENT_COLORS = ['#111214', '#2F46C5', '#1F7A4C', '#9E3C3A', '#6F59DF', '#C2590A'];

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  plans,
  friends,
  followingIds,
  following,
  followers,
  feedPosts,
  canUseCollaborate,
  isAdmin = false,
  onUpdateProfile,
  onDeleteAccount,
  onTogglePlanPublic,
  onOpenPlan,
  onPublishToFeed,
  onCreatePost,
  onDeletePost,
  onRepostPost,
  onToggleLike,
  onAddComment,
  onClonePlan,
  onSendFriendRequest,
  onRespondFriendRequest,
  onRemoveFriend,
  onToggleFollow,
  onStartCollabWithFriend,
  onOpenFeed,
  onNotify,
}) => {
  const [section, setSection] = useState<'posts' | 'public_plans' | 'friends' | 'branding' | 'referrals'>('posts');
  const [profilePostsTab, setProfilePostsTab] = useState<'all' | 'plans' | 'reposts'>('all');
  const [quickPostText, setQuickPostText] = useState('');
  const [publishingQuickPost, setPublishingQuickPost] = useState(false);
  const [networkTab, setNetworkTab] = useState<
    'friends' | 'incoming' | 'outgoing' | 'following' | 'followers' | 'discover'
  >('friends');
  const [networkFilterQuery, setNetworkFilterQuery] = useState('');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<TeacherProfile>(profile);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [sharedPlanId, setSharedPlanId] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedRefLink, setCopiedRefLink] = useState(false);

  const avatarFileInputRef = useRef<HTMLInputElement>(null);
  const logoFileInputRef = useRef<HTMLInputElement>(null);

  // Referrals summary
  const [referrals, setReferrals] = useState<ReferralSummary | null>(null);
  const [loadingReferrals, setLoadingReferrals] = useState(false);

  // Account self-deletion state
  const [showDeleteZone, setShowDeleteZone] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmWord, setDeleteConfirmWord] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [exportDataFeedback, setExportDataFeedback] = useState('');

  // Real Turso friend search by name
  const [friendSearchQuery, setFriendSearchQuery] = useState('');
  const [directoryResults, setDirectoryResults] = useState<FriendConnection[]>([]);
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [friendActionError, setFriendActionError] = useState('');

  useEffect(() => {
    setDraft(profile);
  }, [profile]);

  useEffect(() => {
    let active = true;
    setLoadingReferrals(true);
    fetchMyReferrals()
      .then((summary) => {
        if (active) setReferrals(summary);
      })
      .catch(() => {
        // Non-blocking
      })
      .finally(() => {
        if (active) setLoadingReferrals(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const publicPlans = useMemo(() => plans.filter((p) => p.isPublic), [plans]);
  const privatePlans = useMemo(() => plans.filter((p) => !p.isPublic), [plans]);

  const {
    connected: connectedFriends,
    incoming: pendingIncoming,
    outgoing: pendingOutgoing,
  } = useMemo(() => groupFriendsByStatus(friends), [friends]);

  const followingSet = useMemo(() => new Set(followingIds), [followingIds]);

  const filteredFriends = useMemo(
    () => filterPeopleList(connectedFriends, networkFilterQuery),
    [connectedFriends, networkFilterQuery]
  );
  const filteredFollowing = useMemo(
    () => filterPeopleList(following, networkFilterQuery),
    [following, networkFilterQuery]
  );
  const filteredFollowers = useMemo(
    () => filterPeopleList(followers, networkFilterQuery),
    [followers, networkFilterQuery]
  );

  // Live debounced search against Turso users by name/handle/institution
  useEffect(() => {
    if (section !== 'friends') return;
    let active = true;
    const timer = window.setTimeout(async () => {
      setSearchingUsers(true);
      setFriendActionError('');
      try {
        const users = await searchUsersByName(friendSearchQuery);
        if (active) setDirectoryResults(users);
      } catch (err) {
        if (active) {
          setFriendActionError(
            err instanceof Error ? err.message : 'No se pudo buscar usuarios.'
          );
        }
      } finally {
        if (active) setSearchingUsers(false);
      }
    }, 220);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [friendSearchQuery, section, friends, followingIds]);

  const myAllPosts = useMemo(
    () => getUserProfilePosts(feedPosts, profile.id, 'all'),
    [feedPosts, profile.id]
  );

  const visibleProfilePosts = useMemo(
    () => getUserProfilePosts(feedPosts, profile.id, profilePostsTab),
    [feedPosts, profile.id, profilePostsTab]
  );

  const likesReceived = useMemo(
    () => myAllPosts.reduce((sum, p) => sum + p.likes, 0),
    [myAllPosts]
  );

  const handleQuickProfilePost = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickPostText.trim();
    if (!trimmed || !onCreatePost || publishingQuickPost) return;
    setPublishingQuickPost(true);
    try {
      await onCreatePost({ commentary: trimmed });
      setQuickPostText('');
    } finally {
      setPublishingQuickPost(false);
    }
  };

  const publicUrlPath = publicProfilePath(profile.handle);

  const handleCopyPublicLink = async () => {
    try {
      const fullUrl = `${window.location.origin}${publicUrlPath}`;
      await navigator.clipboard.writeText(fullUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      setCopiedLink(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError('');
    setSavingProfile(true);
    try {
      const cleanedName = draft.name.trim() || profile.name;
      const initials = cleanedName
        .split(' ')
        .filter((w) => w.length > 0 && !w.endsWith('.'))
        .slice(0, 2)
        .map((w) => w[0].toUpperCase())
        .join('');
      await onUpdateProfile({
        ...draft,
        name: cleanedName,
        avatarInitials: initials || profile.avatarInitials,
      });
      setEditing(false);
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'No se pudo guardar el perfil.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleShare = (planId: string) => {
    onPublishToFeed(planId);
    setSharedPlanId(planId);
    window.setTimeout(() => setSharedPlanId((cur) => (cur === planId ? null : cur)), 2000);
  };

  const runFriendAction = async (targetUserId: string, fn: () => Promise<void>) => {
    setBusyUserId(targetUserId);
    setFriendActionError('');
    try {
      await fn();
      const refreshed = await searchUsersByName(friendSearchQuery);
      setDirectoryResults(refreshed);
    } catch (err) {
      setFriendActionError(err instanceof Error ? err.message : 'No se pudo completar la acción.');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleAvatarFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setProfileError('');
    setUploadingPhoto(true);
    try {
      const dataUrl = await processImageFileToDataUrl(file, { mode: 'avatar' });
      const updated = { ...draft, avatarUrl: dataUrl };
      setDraft(updated);
      await onUpdateProfile(updated);
      onNotify?.('success', 'Foto de perfil actualizada en tu cuenta.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo subir la foto.';
      setProfileError(msg);
      onNotify?.('error', msg);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemoveAvatarPhoto = async () => {
    setUploadingPhoto(true);
    setProfileError('');
    try {
      const updated = { ...draft, avatarUrl: null };
      setDraft(updated);
      await onUpdateProfile(updated);
      onNotify?.('info', 'Foto de perfil eliminada.');
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'No se pudo quitar la foto.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleLogoFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setProfileError('');
    setUploadingLogo(true);
    try {
      const dataUrl = await processImageFileToDataUrl(file, { mode: 'logo' });
      setDraft((prev) => ({ ...prev, institutionLogoUrl: dataUrl }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo procesar la insignia.';
      setProfileError(msg);
      onNotify?.('error', msg);
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSaveBranding = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileError('');
    try {
      await onUpdateProfile(draft);
      onNotify?.('success', 'Plantilla institucional guardada para tus PDF.');
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'No se pudo guardar la plantilla.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCopyReferralLink = async () => {
    if (!referrals?.referralCode) return;
    try {
      const url = `${window.location.origin}/registro?ref=${encodeURIComponent(referrals.referralCode)}`;
      await navigator.clipboard.writeText(url);
      setCopiedRefLink(true);
      onNotify?.('success', 'Enlace de invitación copiado.');
      window.setTimeout(() => setCopiedRefLink(false), 2200);
    } catch {
      setCopiedRefLink(false);
    }
  };

  const handleSelfDeleteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onDeleteAccount) return;
    setDeleteError('');
    if (deleteConfirmWord.trim().toUpperCase() !== 'ELIMINAR') {
      setDeleteError('Escribe la palabra ELIMINAR para confirmar.');
      return;
    }
    if (!deletePassword) {
      setDeleteError('Ingresa tu contraseña actual para confirmar.');
      return;
    }
    setDeletingAccount(true);
    try {
      await onDeleteAccount(deletePassword);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'No se pudo eliminar la cuenta.');
      setDeletingAccount(false);
    }
  };

  const institutionalBranding = useMemo(
    () => ({
      institutionName: profile.institution || '',
      institutionSubtitle: profile.institutionSubtitle || '',
      institutionLogoUrl: profile.institutionLogoUrl ?? null,
      institutionAccentColor: profile.institutionAccentColor || '#111214',
    }),
    [profile]
  );

  return (
    <div className="space-y-6">
      {/* Hidden file inputs for profile photo & institutional logo */}
      <input
        ref={avatarFileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        aria-label="Subir fotografía de perfil"
        data-testid="avatar-file-input"
        onChange={(e) => void handleAvatarFileSelected(e)}
      />
      <input
        ref={logoFileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        aria-label="Subir insignia institucional"
        data-testid="institution-logo-input"
        onChange={(e) => void handleLogoFileSelected(e)}
      />

      {/* Public Profile Hero Card */}
      <section className="rounded-[32px] bg-[#F6F7F9] p-6 sm:p-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
          <div className="flex items-start gap-4 sm:gap-5">
            <div className="relative shrink-0">
              <UserAvatar
                name={profile.name}
                initials={profile.avatarInitials}
                color={profile.avatarColor}
                avatarUrl={profile.avatarUrl}
                size="xl"
                className="rounded-3xl"
              />
              <button
                type="button"
                disabled={uploadingPhoto}
                data-testid="upload-avatar-btn"
                aria-label="Cambiar foto de perfil"
                onClick={() => avatarFileInputRef.current?.click()}
                className="absolute -bottom-1.5 -right-1.5 flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#F6F7F9] bg-[#111214] text-[#E8EE63] hover:bg-black disabled:opacity-60 transition-colors"
                title="Subir foto de perfil"
              >
                {uploadingPhoto ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            </div>
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-baseline gap-2">
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111214]">
                  {profile.name}
                </h2>
                <span className="font-mono text-xs text-[#6B7280]">{profile.handle}</span>
              </div>
              <p className="text-sm font-medium text-[#374151]">
                {profile.roleTitle || 'Docente de Educación Física'}
                {profile.institution ? ` · ${profile.institution}` : ''}
              </p>
              {(profile.city || profile.specialty) && (
                <p className="flex items-center gap-1.5 text-xs text-[#6B7280]">
                  <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {[profile.city, profile.specialty].filter(Boolean).join(' · ')}
                  </span>
                </p>
              )}
              {profile.bio ? (
                <p className="pt-1 text-sm text-[#525866] max-w-2xl">{profile.bio}</p>
              ) : (
                <p className="pt-1 text-xs text-[#8E929B]">
                  Completa tu institución, ciudad y especialidad para que otros docentes te encuentren.
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyPublicLink()}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#111214] border border-[#E5E7EB] hover:bg-[#111214] hover:text-white transition-colors"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Enlace copiado</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copiar enlace</span>
                </>
              )}
            </button>
            <Link
              to={publicUrlPath}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#111214] border border-[#E5E7EB] hover:bg-[#111214] hover:text-white transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Vista pública</span>
            </Link>
            <button
              type="button"
              onClick={() => {
                setDraft(profile);
                setProfileError('');
                setEditing((prev) => !prev);
              }}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#111214] border border-[#E5E7EB] hover:bg-[#111214] hover:text-white transition-colors"
            >
              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{editing ? 'Cancelar' : 'Editar perfil'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenFeed}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#111214] px-4 py-2 text-xs font-semibold text-white hover:bg-[#26282E]"
            >
              <span>Ver Feed</span>
            </button>
          </div>
        </div>

        {/* Clean Unboxed Stats Bar */}
        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[#E6E8EE] pt-4 text-xs text-[#525866]">
          <button
            type="button"
            onClick={() => setSection('posts')}
            className="hover:text-[#111214] transition-colors"
          >
            <strong className="font-display text-base text-[#111214] tabular-nums">
              {myAllPosts.length}
            </strong>{' '}
            publicaciones
          </button>
          <button
            type="button"
            onClick={() => setSection('public_plans')}
            className="hover:text-[#111214] transition-colors"
          >
            <strong className="font-display text-base text-[#111214] tabular-nums">
              {publicPlans.length}
            </strong>{' '}
            planificaciones públicas
          </button>
          <button
            type="button"
            onClick={() => {
              setSection('friends');
              setNetworkTab('friends');
            }}
            className="hover:text-[#111214] transition-colors"
          >
            <strong className="font-display text-base text-[#111214] tabular-nums">
              {connectedFriends.length}
            </strong>{' '}
            amigos
          </button>
          <button
            type="button"
            onClick={() => {
              setSection('friends');
              setNetworkTab('followers');
            }}
            className="hover:text-[#111214] transition-colors"
          >
            <strong className="font-display text-base text-[#111214] tabular-nums">
              {followers.length}
            </strong>{' '}
            seguidores
          </button>
          <button
            type="button"
            onClick={() => {
              setSection('friends');
              setNetworkTab('following');
            }}
            className="hover:text-[#111214] transition-colors"
          >
            <strong className="font-display text-base text-[#111214] tabular-nums">
              {following.length}
            </strong>{' '}
            siguiendo
          </button>
          <span>
            <strong className="font-display text-base text-[#111214] tabular-nums">
              {likesReceived}
            </strong>{' '}
            me gusta
          </span>
          <span className="font-mono text-[11px] text-[#6B7280]">
            Enlace público: {publicUrlPath}
          </span>
        </div>

        {/* Inline Edit Profile Form */}
        {editing && (
          <form
            onSubmit={(e) => void handleSaveProfile(e)}
            className="mt-6 rounded-3xl bg-white p-5 border border-[#ECEEF2] space-y-4"
          >
            {profileError && (
              <div role="alert" className="rounded-2xl bg-[#FCEEEC] px-4 py-2.5 text-xs font-medium text-[#B84A47]">
                {profileError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="prof-name" className="block text-xs font-semibold text-[#4B5563]">
                  Nombre público
                </label>
                <input
                  id="prof-name"
                  type="text"
                  required
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  className="mt-1 w-full rounded-2xl border border-[#E5E7EB] px-3.5 py-2 text-sm text-[#111214]"
                />
              </div>
              <div>
                <label htmlFor="prof-handle" className="block text-xs font-semibold text-[#4B5563]">
                  Usuario público (para /u/usuario)
                </label>
                <input
                  id="prof-handle"
                  type="text"
                  required
                  value={draft.handle}
                  onChange={(e) => setDraft({ ...draft, handle: e.target.value })}
                  placeholder="@tu.nombre"
                  className="mt-1 w-full rounded-2xl border border-[#E5E7EB] px-3.5 py-2 font-mono text-sm text-[#111214]"
                />
              </div>
              <div>
                <label htmlFor="prof-role" className="block text-xs font-semibold text-[#4B5563]">
                  Rol (Profesor, Entrenador o Estudiante)
                </label>
                <input
                  id="prof-role"
                  type="text"
                  value={draft.roleTitle}
                  onChange={(e) => setDraft({ ...draft, roleTitle: e.target.value })}
                  className="mt-1 w-full rounded-2xl border border-[#E5E7EB] px-3.5 py-2 text-sm text-[#111214]"
                />
              </div>
              <div>
                <label htmlFor="prof-inst" className="block text-xs font-semibold text-[#4B5563]">
                  Establecimiento, Universidad o Club
                </label>
                <input
                  id="prof-inst"
                  type="text"
                  value={draft.institution}
                  onChange={(e) => setDraft({ ...draft, institution: e.target.value })}
                  placeholder="Ej. UFRO · Temuco"
                  className="mt-1 w-full rounded-2xl border border-[#E5E7EB] px-3.5 py-2 text-sm text-[#111214]"
                />
              </div>
              <div>
                <label htmlFor="prof-city" className="block text-xs font-semibold text-[#4B5563]">
                  Ciudad
                </label>
                <input
                  id="prof-city"
                  type="text"
                  value={draft.city}
                  onChange={(e) => setDraft({ ...draft, city: e.target.value })}
                  placeholder="Ej. Temuco, Chile"
                  className="mt-1 w-full rounded-2xl border border-[#E5E7EB] px-3.5 py-2 text-sm text-[#111214]"
                />
              </div>
              <div>
                <label htmlFor="prof-spec" className="block text-xs font-semibold text-[#4B5563]">
                  Especialidad deportiva o curricular
                </label>
                <input
                  id="prof-spec"
                  type="text"
                  value={draft.specialty}
                  onChange={(e) => setDraft({ ...draft, specialty: e.target.value })}
                  placeholder="Ej. Básquetbol formativo y DUA"
                  className="mt-1 w-full rounded-2xl border border-[#E5E7EB] px-3.5 py-2 text-sm text-[#111214]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="prof-bio" className="block text-xs font-semibold text-[#4B5563]">
                Bio breve
              </label>
              <textarea
                id="prof-bio"
                rows={2}
                value={draft.bio}
                onChange={(e) => setDraft({ ...draft, bio: e.target.value })}
                placeholder="Cuenta qué niveles enseñas o qué deportes entrenas..."
                className="mt-1 w-full rounded-2xl border border-[#E5E7EB] px-3.5 py-2 text-sm text-[#111214]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[#4B5563]">Color de avatar:</span>
                  {AVATAR_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Color ${hex}`}
                      onClick={() => setDraft({ ...draft, avatarColor: hex })}
                      className={`h-7 w-7 rounded-full border-2 ${
                        draft.avatarColor === hex ? 'border-[#111214] scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={() => avatarFileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F5F7] px-3 py-1.5 text-xs font-semibold text-[#111214] hover:bg-[#E8EAEE]"
                  >
                    <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{draft.avatarUrl ? 'Cambiar foto' : 'Subir foto'}</span>
                  </button>
                  {draft.avatarUrl && (
                    <button
                      type="button"
                      disabled={uploadingPhoto}
                      onClick={() => void handleRemoveAvatarPhoto()}
                      className="inline-flex items-center gap-1 rounded-full bg-[#FCEEEC] px-3 py-1.5 text-xs font-semibold text-[#B84A47] hover:bg-[#FADFD9]"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Quitar foto</span>
                    </button>
                  )}
                </div>
              </div>
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#111214] px-5 py-2 text-xs font-semibold text-white hover:bg-[#26282E] disabled:opacity-50"
              >
                {savingProfile && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                <span>Guardar cambios</span>
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Section Tabs */}
      <div className="flex flex-wrap items-center gap-1 rounded-full bg-[#F4F5F7] p-1 w-fit">
        <button
          type="button"
          data-testid="profile-posts-tab"
          onClick={() => setSection('posts')}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
            section === 'posts'
              ? 'bg-[#111214] text-white'
              : 'text-[#525866] hover:text-[#111214]'
          }`}
        >
          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Publicaciones ({myAllPosts.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSection('public_plans')}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
            section === 'public_plans'
              ? 'bg-[#111214] text-white'
              : 'text-[#525866] hover:text-[#111214]'
          }`}
        >
          <Globe className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Planificaciones ({publicPlans.length})</span>
        </button>
        <button
          type="button"
          data-testid="profile-friends-tab"
          onClick={() => {
            setSection('friends');
            if (pendingIncoming.length > 0) {
              setNetworkTab('incoming');
            }
          }}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
            section === 'friends'
              ? 'bg-[#111214] text-white'
              : 'text-[#525866] hover:text-[#111214]'
          }`}
        >
          <Users className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Red y amigos ({connectedFriends.length})</span>
          {pendingIncoming.length > 0 && (
            <span className="rounded-full bg-[#E8EE63] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#111214] tabular-nums">
              {pendingIncoming.length}
            </span>
          )}
        </button>
        <button
          type="button"
          data-testid="profile-branding-tab"
          onClick={() => setSection('branding')}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
            section === 'branding'
              ? 'bg-[#111214] text-white'
              : 'text-[#525866] hover:text-[#111214]'
          }`}
        >
          <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Plantilla PDF</span>
        </button>
        <button
          type="button"
          data-testid="profile-referrals-tab"
          onClick={() => setSection('referrals')}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
            section === 'referrals'
              ? 'bg-[#111214] text-[#E8EE63]'
              : 'text-[#525866] hover:text-[#111214]'
          }`}
        >
          <Gift className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Referidos</span>
        </button>
      </div>

      {/* TAB 0: MY POSTS & REPOSTS TIMELINE */}
      {section === 'posts' && (
        <div className="space-y-4">
          {/* Sub-filter + Quick Post Composer */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 rounded-xl bg-[#F4F5F7] p-1">
              {(
                [
                  { id: 'all', label: `Todos (${myAllPosts.length})` },
                  {
                    id: 'plans',
                    label: `Con clase (${getUserProfilePosts(feedPosts, profile.id, 'plans').length})`,
                  },
                  {
                    id: 'reposts',
                    label: `Reposts (${getUserProfilePosts(feedPosts, profile.id, 'reposts').length})`,
                  },
                ] as const
              ).map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setProfilePostsTab(sub.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    profilePostsTab === sub.id
                      ? 'bg-white text-[#111214] shadow-xs'
                      : 'text-[#525866] hover:text-[#111214]'
                  }`}
                >
                  {sub.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onOpenFeed}
              className="text-xs font-semibold text-[#525866] hover:text-[#111214] hover:underline"
            >
              Ir al Feed completo
            </button>
          </div>

          {onCreatePost && (
            <form
              onSubmit={(e) => void handleQuickProfilePost(e)}
              className="rounded-3xl border border-[#ECEEF2] bg-white p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
            >
              <input
                type="text"
                maxLength={800}
                value={quickPostText}
                onChange={(e) => setQuickPostText(e.target.value)}
                placeholder="Publica algo rápido desde tu perfil... (puedes usar #temas)"
                className="flex-1 rounded-2xl border border-[#E5E7EB] bg-[#F8F9FB] px-4 py-2.5 text-xs sm:text-sm text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={publishingQuickPost || !quickPostText.trim()}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full bg-[#111214] px-5 py-2 text-xs font-bold text-white hover:bg-[#26282E] disabled:opacity-40 whitespace-nowrap"
              >
                {publishingQuickPost && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Publicar</span>
              </button>
            </form>
          )}

          {visibleProfilePosts.length === 0 ? (
            <div className="rounded-3xl border border-[#ECEEF2] bg-[#F8F9FB] p-10 text-center space-y-2">
              <p className="font-display text-sm font-bold text-[#111214]">
                {profilePostsTab === 'reposts'
                  ? 'Aún no has reposteado publicaciones'
                  : profilePostsTab === 'plans'
                  ? 'Aún no has publicado planificaciones en tu muro'
                  : 'Aún no tienes publicaciones en tu perfil'}
              </p>
              <p className="text-xs text-[#6B7280]">
                Publica ideas, comparte clases o repostea aportes de colegas y aparecerán aquí.
              </p>
            </div>
          ) : (
            <div className="rounded-3xl border border-[#ECEEF2] bg-white overflow-hidden divide-y divide-[#ECEEF2]">
              {visibleProfilePosts.map((post) => (
                <FeedPostCard
                  key={post.id}
                  post={post}
                  currentUserId={profile.id}
                  isAdmin={isAdmin}
                  onToggleLike={onToggleLike}
                  onAddComment={onAddComment}
                  onRepost={onRepostPost}
                  onDeletePost={onDeletePost}
                  onClonePlan={onClonePlan}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 1: PUBLIC PLANS */}
      {section === 'public_plans' && (
        <div className="space-y-6">
          {publicPlans.length === 0 ? (
            <div className="rounded-3xl bg-[#F6F7F9] p-8 text-center text-sm text-[#6B7280]">
              Aún no tienes planificaciones públicas. Crea una en el Planificador o haz pública alguna desde tu biblioteca abajo.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {publicPlans.map((plan) => (
                <article
                  key={plan.id}
                  className="flex flex-col justify-between rounded-[26px] border border-[#ECEEF2] bg-white p-5 space-y-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#6B7280]">
                      <span>
                        {plan.level} · {plan.oaCodes.join(', ') || 'Sin OA'} · {plan.durationMinutes} min
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#14532D]">
                        <Globe className="h-3 w-3" aria-hidden="true" />
                        Pública
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-[#111214]">{plan.title}</h3>
                    <p className="text-xs leading-relaxed text-[#525866] line-clamp-2">
                      {plan.objetivoClase}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F1F2F5] pt-3">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenPlan(plan.id)}
                        className="rounded-full bg-[#F4F5F7] px-3.5 py-1.5 text-xs font-semibold text-[#111214] hover:bg-[#E8EAEE]"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => exportPlanToPDF(plan, undefined, institutionalBranding)}
                        className="inline-flex items-center gap-1 rounded-full bg-[#F4F5F7] px-3 py-1.5 text-xs font-semibold text-[#111214] hover:bg-[#E8EAEE]"
                      >
                        <Download className="h-3 w-3" aria-hidden="true" />
                        PDF
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleShare(plan.id)}
                        className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                          sharedPlanId === plan.id
                            ? 'bg-[#85E8A8] text-[#111214]'
                            : 'bg-[#F26666] text-white hover:bg-[#df5555]'
                        }`}
                      >
                        {sharedPlanId === plan.id ? (
                          <>
                            <Check className="h-3 w-3" aria-hidden="true" />
                            <span>En Feed</span>
                          </>
                        ) : (
                          <>
                            <Share2 className="h-3 w-3" aria-hidden="true" />
                            <span>Publicar</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onTogglePlanPublic(plan.id)}
                        className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-[#6B7280] hover:bg-[#F4F5F7] hover:text-[#111214]"
                      >
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        <span>Privada</span>
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* Private Plans quick publish strip */}
          {privatePlans.length > 0 && (
            <div className="rounded-[26px] bg-[#F6F7F9] p-5 space-y-3">
              <h3 className="font-display text-sm font-bold text-[#111214]">
                Privadas en tu biblioteca
              </h3>
              <div className="space-y-2">
                {privatePlans.map((plan) => (
                  <div
                    key={plan.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#111214] truncate">
                        {plan.title || 'Sin título'}
                      </p>
                      <p className="text-[11px] text-[#6B7280]">
                        {plan.level} · {plan.oaCodes.join(', ') || 'Sin OA'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onTogglePlanPublic(plan.id)}
                      className="rounded-full bg-[#111214] px-3.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#26282E]"
                    >
                      Hacer pública
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: NETWORK — FRIENDS, REQUESTS, FOLLOWING, FOLLOWERS & DISCOVERY */}
      {section === 'friends' && (
        <div className="space-y-5">
          {/* Sub-tabs bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5 rounded-2xl bg-[#F4F5F7] p-1">
              {(
                [
                  { id: 'friends', label: 'Amigos', count: connectedFriends.length },
                  { id: 'incoming', label: 'Recibidas', count: pendingIncoming.length, highlight: pendingIncoming.length > 0 },
                  { id: 'outgoing', label: 'Enviadas', count: pendingOutgoing.length },
                  { id: 'following', label: 'Siguiendo', count: following.length },
                  { id: 'followers', label: 'Seguidores', count: followers.length },
                  { id: 'discover', label: 'Buscar colegas', count: null },
                ] as const
              ).map((tab) => {
                const active = networkTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`network-tab-${tab.id}`}
                    onClick={() => {
                      setNetworkTab(tab.id);
                      setNetworkFilterQuery('');
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#111214] text-white'
                        : 'text-[#525866] hover:text-[#111214]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {tab.count !== null && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                          'highlight' in tab && tab.highlight
                            ? 'bg-[#E8EE63] text-[#111214]'
                            : active
                            ? 'bg-white/15 text-white'
                            : 'bg-white text-[#525866]'
                        }`}
                      >
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {(networkTab === 'friends' ||
              networkTab === 'following' ||
              networkTab === 'followers') && (
              <div className="relative w-full sm:w-72">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8E929B]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  data-testid="network-local-search"
                  value={networkFilterQuery}
                  onChange={(e) => setNetworkFilterQuery(e.target.value)}
                  placeholder="Filtrar en esta lista..."
                  className="w-full rounded-full border border-[#E5E7EB] bg-white pl-9 pr-4 py-2 text-xs text-[#111214] focus:border-[#111214] focus:outline-none"
                />
              </div>
            )}
          </div>

          {friendActionError && (
            <p role="alert" className="rounded-2xl bg-[#FCEEEC] px-4 py-2.5 text-xs font-medium text-[#B84A47]">
              {friendActionError}
            </p>
          )}

          {/* Quick Incoming Requests Alert Banner when viewing Friends tab */}
          {networkTab === 'friends' && pendingIncoming.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#F9FBD8] border border-[#E8EE63] px-4 py-3 text-xs">
              <span className="font-semibold text-[#111214]">
                Tienes {pendingIncoming.length}{' '}
                {pendingIncoming.length === 1
                  ? 'solicitud de amistad pendiente'
                  : 'solicitudes de amistad pendientes'}
                .
              </span>
              <button
                type="button"
                onClick={() => setNetworkTab('incoming')}
                className="rounded-full bg-[#111214] px-3.5 py-1.5 text-[11px] font-bold text-white hover:bg-black"
              >
                Revisar solicitudes
              </button>
            </div>
          )}

          {/* SUB-TAB: CONNECTED FRIENDS */}
          {networkTab === 'friends' && (
            <>
              {connectedFriends.length === 0 ? (
                <div className="rounded-[26px] bg-[#F6F7F9] p-8 text-center space-y-3">
                  <p className="text-sm font-semibold text-[#111214]">
                    Aún no tienes amigos conectados
                  </p>
                  <p className="text-xs text-[#6B7280] max-w-md mx-auto">
                    Conecta con colegas de tu establecimiento o universidad para colaborar en planificaciones y ver sus clases en tu feed.
                  </p>
                  <button
                    type="button"
                    onClick={() => setNetworkTab('discover')}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#111214] px-4 py-2 text-xs font-semibold text-white hover:bg-black"
                  >
                    <Search className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Buscar colegas</span>
                  </button>
                </div>
              ) : filteredFriends.length === 0 ? (
                <div className="rounded-[26px] bg-[#F6F7F9] p-8 text-center text-xs text-[#6B7280]">
                  Ningún amigo coincide con &ldquo;{networkFilterQuery.trim()}&rdquo;.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {filteredFriends.map((friend) => {
                    const isFollowingFriend =
                      followingSet.has(friend.id) || Boolean(friend.isFollowing);
                    return (
                      <article
                        key={friend.id}
                        className="flex flex-col justify-between rounded-[26px] border border-[#ECEEF2] bg-white p-5 space-y-4"
                      >
                        <Link
                          to={publicProfilePath(friend.handle)}
                          className="flex items-start gap-3 group"
                        >
                          <UserAvatar
                            name={friend.name}
                            initials={friend.avatarInitials}
                            color={friend.avatarColor}
                            avatarUrl={friend.avatarUrl}
                            size="md"
                            className="rounded-2xl"
                          />
                          <div className="min-w-0">
                            <p className="font-display text-sm font-bold text-[#111214] truncate group-hover:underline">
                              {friend.name}
                            </p>
                            <p className="font-mono text-[11px] text-[#6B7280] truncate">
                              {friend.handle}
                            </p>
                            {friend.institution && (
                              <p className="mt-0.5 text-xs text-[#525866] truncate">
                                {friend.institution}
                              </p>
                            )}
                          </div>
                        </Link>

                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F1F2F5] pt-3 text-xs">
                          <span className="text-[11px] text-[#6B7280] tabular-nums">
                            {friend.publicPlansCount} planif. · {friend.followersCount ?? 0} seg.
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busyUserId === friend.id}
                              onClick={() =>
                                void runFriendAction(friend.id, () => onToggleFollow(friend.id))
                              }
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                                isFollowingFriend
                                  ? 'bg-[#F4F5F7] text-[#111214] hover:bg-[#E8EAEE]'
                                  : 'bg-white border border-[#E5E7EB] text-[#111214] hover:border-[#111214]'
                              }`}
                            >
                              {isFollowingFriend ? 'Siguiendo' : 'Seguir'}
                            </button>
                            {canUseCollaborate && (
                              <button
                                type="button"
                                onClick={() => onStartCollabWithFriend(friend.id)}
                                className="inline-flex items-center gap-1 rounded-full bg-[#E8EE63] px-3 py-1.5 text-[11px] font-bold text-[#111214] hover:bg-[#dce252]"
                              >
                                <MessageSquare className="h-3 w-3" aria-hidden="true" />
                                <span>Colaborar</span>
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label={`Quitar a ${friend.name}`}
                              title="Quitar de mis amigos"
                              disabled={busyUserId === friend.id}
                              onClick={() =>
                                void runFriendAction(friend.id, () => onRemoveFriend(friend.id))
                              }
                              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#F4F5F7] text-[#6B7280] hover:bg-[#FCEEEC] hover:text-[#B84A47]"
                            >
                              <UserMinus className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* SUB-TAB: INCOMING REQUESTS */}
          {networkTab === 'incoming' && (
            <div className="space-y-3">
              {pendingIncoming.length === 0 ? (
                <div className="rounded-[26px] bg-[#F6F7F9] p-8 text-center text-xs text-[#6B7280]">
                  No tienes solicitudes de amistad recibidas por revisar.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {pendingIncoming.map((person) => (
                    <div
                      key={person.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] bg-[#F9FBD8] border border-[#E8EE63] p-4"
                    >
                      <Link
                        to={publicProfilePath(person.handle)}
                        className="flex items-center gap-3 min-w-0 group"
                      >
                        <UserAvatar
                          name={person.name}
                          initials={person.avatarInitials}
                          color={person.avatarColor}
                          avatarUrl={person.avatarUrl}
                          size="md"
                          className="rounded-xl"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#111214] truncate group-hover:underline">
                            {person.name}
                          </p>
                          <p className="text-[11px] text-[#525866] truncate">
                            {person.handle}
                            {person.institution ? ` · ${person.institution}` : ''}
                          </p>
                          <p className="text-[10px] text-[#6B7280] tabular-nums">
                            {person.publicPlansCount} planif. públicas
                          </p>
                        </div>
                      </Link>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={busyUserId === person.id}
                          onClick={() =>
                            void runFriendAction(person.id, () =>
                              onRespondFriendRequest(person.id, 'accept')
                            )
                          }
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-full bg-[#111214] px-4 py-1.5 text-xs font-semibold text-white hover:bg-black"
                        >
                          <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Aceptar</span>
                        </button>
                        <button
                          type="button"
                          aria-label={`Rechazar solicitud de ${person.name}`}
                          disabled={busyUserId === person.id}
                          onClick={() =>
                            void runFriendAction(person.id, () =>
                              onRespondFriendRequest(person.id, 'decline')
                            )
                          }
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#6B7280] border border-[#E5E7EB] hover:bg-[#FCEEEC] hover:text-[#B84A47]"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Rechazar</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SUB-TAB: OUTGOING REQUESTS */}
          {networkTab === 'outgoing' && (
            <div className="space-y-3">
              {pendingOutgoing.length === 0 ? (
                <div className="rounded-[26px] bg-[#F6F7F9] p-8 text-center text-xs text-[#6B7280]">
                  No tienes solicitudes enviadas pendientes de respuesta.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {pendingOutgoing.map((person) => (
                    <div
                      key={person.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-[#ECEEF2] bg-white p-4"
                    >
                      <Link
                        to={publicProfilePath(person.handle)}
                        className="flex items-center gap-3 min-w-0 group"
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
                          <p className="text-xs font-bold text-[#111214] truncate group-hover:underline">
                            {person.name}
                          </p>
                          <p className="text-[11px] text-[#6B7280] truncate">{person.handle}</p>
                        </div>
                      </Link>
                      <button
                        type="button"
                        disabled={busyUserId === person.id}
                        aria-label={`Cancelar solicitud a ${person.name}`}
                        onClick={() =>
                          void runFriendAction(person.id, () => onRemoveFriend(person.id))
                        }
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-[#F4F5F7] px-3.5 py-1.5 text-xs font-semibold text-[#525866] hover:bg-[#FCEEEC] hover:text-[#B84A47] transition-colors"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Cancelar solicitud</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SUB-TAB: FOLLOWING CREATORS */}
          {networkTab === 'following' && (
            <div className="space-y-3">
              {following.length === 0 ? (
                <div className="rounded-[26px] bg-[#F6F7F9] p-8 text-center space-y-3">
                  <p className="text-sm font-semibold text-[#111214]">
                    Aún no sigues a ningún creador de planificaciones
                  </p>
                  <p className="text-xs text-[#6B7280] max-w-md mx-auto">
                    Sigue a docentes o entrenadores que compartan buenas clases para ver todas sus publicaciones en el filtro &ldquo;Siguiendo&rdquo; del Feed sin necesidad de enviar solicitud de amistad.
                  </p>
                  <button
                    type="button"
                    onClick={() => setNetworkTab('discover')}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#111214] px-4 py-2 text-xs font-semibold text-white hover:bg-black"
                  >
                    <BellPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Descubrir creadores</span>
                  </button>
                </div>
              ) : filteredFollowing.length === 0 ? (
                <div className="rounded-[26px] bg-[#F6F7F9] p-8 text-center text-xs text-[#6B7280]">
                  Sin coincidencias en las personas que sigues.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {filteredFollowing.map((creator) => (
                    <article
                      key={creator.id}
                      className="flex flex-col justify-between rounded-[26px] border border-[#ECEEF2] bg-white p-5 space-y-4"
                    >
                      <Link
                        to={publicProfilePath(creator.handle)}
                        className="flex items-start gap-3 group"
                      >
                        <UserAvatar
                          name={creator.name}
                          initials={creator.avatarInitials}
                          color={creator.avatarColor}
                          avatarUrl={creator.avatarUrl}
                          size="md"
                          className="rounded-2xl"
                        />
                        <div className="min-w-0">
                          <p className="font-display text-sm font-bold text-[#111214] truncate group-hover:underline">
                            {creator.name}
                          </p>
                          <p className="font-mono text-[11px] text-[#6B7280] truncate">
                            {creator.handle}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#525866] truncate">
                            {creator.publicPlansCount} planif. públicas · {creator.followersCount} seguidores
                          </p>
                        </div>
                      </Link>
                      <div className="flex items-center justify-between gap-2 border-t border-[#F1F2F5] pt-3">
                        <Link
                          to={publicProfilePath(creator.handle)}
                          className="rounded-full bg-[#F4F5F7] px-3 py-1.5 text-[11px] font-semibold text-[#111214] hover:bg-[#E8EAEE]"
                        >
                          Ver clases
                        </Link>
                        <button
                          type="button"
                          disabled={busyUserId === creator.id}
                          onClick={() =>
                            void runFriendAction(creator.id, () => onToggleFollow(creator.id))
                          }
                          className="inline-flex items-center gap-1 rounded-full bg-[#E8EE63] px-3.5 py-1.5 text-[11px] font-bold text-[#111214] hover:bg-[#FCEEEC] hover:text-[#B84A47] transition-colors"
                        >
                          <Check className="h-3 w-3" aria-hidden="true" />
                          <span>Siguiendo</span>
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SUB-TAB: FOLLOWERS */}
          {networkTab === 'followers' && (
            <div className="space-y-3">
              {followers.length === 0 ? (
                <div className="rounded-[26px] bg-[#F6F7F9] p-8 text-center text-xs text-[#6B7280]">
                  Aún nadie sigue tu perfil público. Comparte tus mejores planificaciones en el Feed o el Catálogo para ganar seguidores.
                </div>
              ) : filteredFollowers.length === 0 ? (
                <div className="rounded-[26px] bg-[#F6F7F9] p-8 text-center text-xs text-[#6B7280]">
                  Sin coincidencias en tus seguidores.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {filteredFollowers.map((person) => {
                    const iFollowBack = followingSet.has(person.id) || person.isFollowing;
                    return (
                      <article
                        key={person.id}
                        className="flex flex-col justify-between rounded-[26px] border border-[#ECEEF2] bg-white p-5 space-y-4"
                      >
                        <Link
                          to={publicProfilePath(person.handle)}
                          className="flex items-start gap-3 group"
                        >
                          <UserAvatar
                            name={person.name}
                            initials={person.avatarInitials}
                            color={person.avatarColor}
                            avatarUrl={person.avatarUrl}
                            size="md"
                            className="rounded-2xl"
                          />
                          <div className="min-w-0">
                            <p className="font-display text-sm font-bold text-[#111214] truncate group-hover:underline">
                              {person.name}
                            </p>
                            <p className="font-mono text-[11px] text-[#6B7280] truncate">
                              {person.handle}
                            </p>
                            <p className="mt-0.5 text-[11px] text-[#525866] truncate">
                              {person.publicPlansCount} planif. públicas
                            </p>
                          </div>
                        </Link>
                        <div className="flex items-center justify-between gap-2 border-t border-[#F1F2F5] pt-3">
                          <Link
                            to={publicProfilePath(person.handle)}
                            className="rounded-full bg-[#F4F5F7] px-3 py-1.5 text-[11px] font-semibold text-[#111214] hover:bg-[#E8EAEE]"
                          >
                            Ver perfil
                          </Link>
                          <button
                            type="button"
                            disabled={busyUserId === person.id}
                            onClick={() =>
                              void runFriendAction(person.id, () => onToggleFollow(person.id))
                            }
                            className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-[11px] font-semibold transition-colors ${
                              iFollowBack
                                ? 'bg-[#E8EE63] text-[#111214]'
                                : 'bg-[#111214] text-white hover:bg-black'
                            }`}
                          >
                            {iFollowBack ? (
                              <>
                                <Check className="h-3 w-3" aria-hidden="true" />
                                <span>Siguiendo</span>
                              </>
                            ) : (
                              <>
                                <BellPlus className="h-3 w-3" aria-hidden="true" />
                                <span>Seguir también</span>
                              </>
                            )}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* SUB-TAB: DISCOVER & SEARCH COLLEAGUES */}
          {networkTab === 'discover' && (
            <section
              aria-label="Buscador de colegas por nombre"
              className="rounded-[28px] border border-[#ECEEF2] bg-white p-5 sm:p-6 space-y-4"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="font-display text-base font-bold text-[#111214]">
                    Buscar colegas y creadores
                  </h3>
                  <p className="text-xs text-[#6B7280]">
                    Sigue a creadores para ver sus planificaciones o envía solicitud de amistad para colaborar juntos.
                  </p>
                </div>
                <div className="relative w-full sm:w-80">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8E929B]"
                    aria-hidden="true"
                  />
                  <label htmlFor="friend-name-search" className="sr-only">
                    Buscar colegas por nombre
                  </label>
                  <input
                    id="friend-name-search"
                    data-testid="friend-search-input"
                    type="search"
                    value={friendSearchQuery}
                    onChange={(e) => setFriendSearchQuery(e.target.value)}
                    placeholder="Escribe un nombre, @usuario o colegio..."
                    className="w-full rounded-full border border-[#E5E7EB] bg-[#F6F7F9] pl-10 pr-4 py-2.5 text-xs text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {searchingUsers ? (
                <div className="flex items-center justify-center gap-2 py-8 text-xs text-[#6B7280]">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Buscando usuarios...</span>
                </div>
              ) : directoryResults.length === 0 ? (
                <p className="rounded-2xl bg-[#F6F7F9] py-6 text-center text-xs text-[#6B7280]">
                  {friendSearchQuery.trim()
                    ? `No encontramos personas con "${friendSearchQuery.trim()}".`
                    : 'Aún no hay otras cuentas registradas para mostrar.'}
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {directoryResults.map((person) => {
                    const isFollowingPerson =
                      followingSet.has(person.id) || Boolean(person.isFollowing);
                    return (
                      <div
                        key={person.id}
                        className="flex flex-col justify-between gap-3 rounded-2xl bg-[#F6F7F9] p-4"
                      >
                        <Link
                          to={publicProfilePath(person.handle)}
                          className="flex items-center gap-3 min-w-0 group"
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
                            <p className="text-xs font-bold text-[#111214] truncate group-hover:underline">
                              {person.name}
                            </p>
                            <p className="font-mono text-[11px] text-[#6B7280] truncate">
                              {person.handle}
                              {person.institution && person.institution !== 'PlanEFIcador'
                                ? ` · ${person.institution}`
                                : ''}
                            </p>
                            <p className="text-[10px] text-[#6B7280] tabular-nums">
                              {person.publicPlansCount} planif. públicas · {person.followersCount ?? 0} seguidores
                            </p>
                          </div>
                        </Link>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyUserId === person.id}
                            onClick={() =>
                              void runFriendAction(person.id, () => onToggleFollow(person.id))
                            }
                            className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                              isFollowingPerson
                                ? 'bg-[#E8EE63] text-[#111214] hover:bg-[#dce252]'
                                : 'bg-white text-[#111214] border border-[#E5E7EB] hover:border-[#111214]'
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
                                void runFriendAction(person.id, () =>
                                  onSendFriendRequest(person.id)
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-full bg-[#111214] px-3.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#26282E] disabled:opacity-50"
                            >
                              <UserPlus className="h-3 w-3" aria-hidden="true" />
                              <span>Agregar amigo</span>
                            </button>
                          )}

                          {person.status === 'pending_outgoing' && (
                            <button
                              type="button"
                              disabled={busyUserId === person.id}
                              onClick={() =>
                                void runFriendAction(person.id, () => onRemoveFriend(person.id))
                              }
                              className="inline-flex items-center gap-1 rounded-full bg-[#E5E7EB] px-3 py-1.5 text-[11px] font-semibold text-[#525866] hover:bg-[#FCEEEC] hover:text-[#B84A47]"
                            >
                              <X className="h-3 w-3" aria-hidden="true" />
                              <span>Cancelar solicitud</span>
                            </button>
                          )}

                          {person.status === 'pending_incoming' && (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={busyUserId === person.id}
                                onClick={() =>
                                  void runFriendAction(person.id, () =>
                                    onRespondFriendRequest(person.id, 'accept')
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-full bg-[#111214] px-3 py-1.5 text-[11px] font-bold text-[#E8EE63]"
                              >
                                <UserCheck className="h-3 w-3" aria-hidden="true" />
                                <span>Aceptar</span>
                              </button>
                              <button
                                type="button"
                                aria-label={`Rechazar a ${person.name}`}
                                disabled={busyUserId === person.id}
                                onClick={() =>
                                  void runFriendAction(person.id, () =>
                                    onRespondFriendRequest(person.id, 'decline')
                                  )
                                }
                                className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#6B7280] hover:bg-[#FCEEEC] hover:text-[#B84A47]"
                              >
                                <X className="h-3 w-3" aria-hidden="true" />
                              </button>
                            </div>
                          )}

                          {person.status === 'connected' && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#85E8A8] px-3 py-1.5 text-[11px] font-bold text-[#111214]">
                              <UserCheck className="h-3 w-3" aria-hidden="true" />
                              <span>Amigos</span>
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* TAB 3: INSTITUTIONAL PDF BRANDING */}
      {section === 'branding' && (
        <section
          data-testid="institutional-branding-section"
          className="rounded-[28px] border border-[#ECEEF2] bg-white p-6 space-y-5"
        >
          <div className="space-y-1">
            <h3 className="font-display text-lg font-bold text-[#111214]">
              Plantilla institucional para PDF
            </h3>
            <p className="text-xs text-[#6B7280]">
              Agrega la insignia de tu colegio, departamento o club y personaliza el encabezado que aparecerá en tus planificaciones, rúbricas y Carta Gantt anual exportadas en PDF.
            </p>
          </div>

          {/* Live PDF Header Mini Preview */}
          <div
            className="rounded-2xl p-5 text-white flex items-center justify-between gap-4"
            style={{ backgroundColor: draft.institutionAccentColor || '#111214' }}
          >
            <div className="flex items-center gap-3.5 min-w-0">
              {draft.institutionLogoUrl ? (
                <img
                  src={draft.institutionLogoUrl}
                  alt="Insignia institucional"
                  className="h-12 max-w-[96px] rounded-xl bg-white p-1.5 object-contain shrink-0"
                />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15 font-display text-sm font-bold text-[#E8EE63]">
                  PE
                </div>
              )}
              <div className="min-w-0">
                <p className="font-display text-sm font-bold truncate">
                  {draft.institution || 'Tu Establecimiento o Club'}
                </p>
                <p className="text-[11px] text-white/80 truncate">
                  {draft.institutionSubtitle || 'Departamento de Educación Física y Salud'}
                </p>
              </div>
            </div>
            <span className="hidden sm:inline font-mono text-[10px] text-white/75">
              Vista previa de membrete PDF
            </span>
          </div>

          <form onSubmit={(e) => void handleSaveBranding(e)} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="brand-institution"
                  className="mb-1.5 block text-xs font-semibold text-[#4B5563]"
                >
                  Nombre del establecimiento / club
                </label>
                <input
                  id="brand-institution"
                  type="text"
                  value={draft.institution}
                  onChange={(e) => setDraft({ ...draft, institution: e.target.value })}
                  placeholder="Ej. Colegio Bicentenario Temuco"
                  className="w-full rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2.5 text-sm text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="brand-subtitle"
                  className="mb-1.5 block text-xs font-semibold text-[#4B5563]"
                >
                  Subtítulo o departamento
                </label>
                <input
                  id="brand-subtitle"
                  type="text"
                  value={draft.institutionSubtitle || ''}
                  onChange={(e) => setDraft({ ...draft, institutionSubtitle: e.target.value })}
                  placeholder="Ej. Depto. de Educación Física y Deporte"
                  className="w-full rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2.5 text-sm text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={uploadingLogo}
                  onClick={() => logoFileInputRef.current?.click()}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#F4F5F7] px-4 py-2 text-xs font-semibold text-[#111214] hover:bg-[#E8EAEE]"
                >
                  {uploadingLogo ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{draft.institutionLogoUrl ? 'Cambiar insignia' : 'Subir insignia (PNG/JPG)'}</span>
                </button>
                {draft.institutionLogoUrl && (
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, institutionLogoUrl: null })}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-full bg-[#FCEEEC] px-3.5 py-2 text-xs font-semibold text-[#B84A47] hover:bg-[#FADFD9]"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Quitar insignia</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#4B5563]">Color membrete:</span>
                {BRAND_ACCENT_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Color membrete ${hex}`}
                    onClick={() => setDraft({ ...draft, institutionAccentColor: hex })}
                    className={`h-7 w-7 rounded-full border-2 ${
                      (draft.institutionAccentColor || '#111214') === hex
                        ? 'border-[#111214] scale-110'
                        : 'border-transparent'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={savingProfile}
                data-testid="save-branding-btn"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#111214] px-5 py-2 text-xs font-bold text-white hover:bg-black disabled:opacity-60"
              >
                {savingProfile && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                <span>Guardar plantilla institucional</span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* TAB 4: REFERRAL PROGRAM */}
      {section === 'referrals' && (
        <section
          data-testid="referrals-section"
          className="rounded-[28px] border border-[#ECEEF2] bg-white p-6 space-y-5"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1 max-w-xl">
              <p className="font-mono text-[11px] font-semibold text-[#503BB0]">
                PROGRAMA DE REFERIDOS
              </p>
              <h3 className="font-display text-xl font-bold text-[#111214]">
                Invita 3 colegas y gana 1 mes gratis de Plan PLUS
              </h3>
              <p className="text-xs leading-relaxed text-[#525866]">
                Comparte tu enlace personal. Cada vez que 3 colegas se registren con tu código y guarden su primera planificación, tu cuenta recibe automáticamente 30 días de Plan PLUS sin costo.
              </p>
            </div>
            {referrals && (
              <div className="rounded-2xl bg-[#F9FBD8] border border-[#E8EE63] px-4 py-3 text-right shrink-0">
                <p className="text-[11px] font-semibold text-[#5C5E12]">Tu código personal</p>
                <p
                  data-testid="my-referral-code"
                  className="font-mono text-lg font-bold tracking-wider text-[#111214]"
                >
                  {referrals.referralCode}
                </p>
              </div>
            )}
          </div>

          {loadingReferrals && !referrals ? (
            <div className="flex items-center gap-2 py-6 text-xs text-[#6B7280]">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Cargando tu panel de referidos...</span>
            </div>
          ) : referrals ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#F6F7F9] p-4">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#525866]">Enlace de invitación</p>
                  <p className="font-mono text-xs text-[#111214] truncate">
                    {`${window.location.origin}/registro?ref=${referrals.referralCode}`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyReferralLink()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#111214] px-4 py-1.5 text-xs font-bold text-[#E8EE63] hover:bg-black shrink-0"
                >
                  {copiedRefLink ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copiar enlace</span>
                    </>
                  )}
                </button>
              </div>

              {/* Progress bar towards next free month */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#111214]">
                    Progreso hacia tu próximo mes gratis de Plan PLUS
                  </span>
                  <span className="font-mono font-bold text-[#503BB0] tabular-nums">
                    {referrals.progressTowardNext} / {referrals.nextRewardThreshold} colegas validados
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F1F2F5]">
                  <div
                    className="h-full rounded-full bg-[#9884F4] transition-all"
                    style={{
                      width: `${Math.min(
                        100,
                        (referrals.progressTowardNext / Math.max(1, referrals.nextRewardThreshold)) *
                          100
                      )}%`,
                    }}
                  />
                </div>
                <p className="text-[11px] text-[#6B7280]">
                  Total referidos: {referrals.totalInvited} · Validados: {referrals.qualifiedCount} · Meses PLUS ganados: {referrals.rewardsEarned}
                </p>
              </div>

              {referrals.referrals.length > 0 && (
                <div className="space-y-2 pt-1">
                  <p className="text-xs font-bold text-[#111214]">Colegas invitados</p>
                  <div className="divide-y divide-[#F1F2F5] rounded-2xl border border-[#ECEEF2]">
                    {referrals.referrals.map((refUser) => (
                      <div
                        key={refUser.id}
                        className="flex items-center justify-between gap-3 px-4 py-3 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-[#111214]">{refUser.referredName}</p>
                          <p className="font-mono text-[11px] text-[#6B7280]">
                            {refUser.referredHandle} · {refUser.createdAt.slice(0, 10)}
                          </p>
                        </div>
                        <span
                          className={`font-semibold text-[11px] ${
                            refUser.status === 'registered' ? 'text-[#9A6700]' : 'text-[#1A6B40]'
                          }`}
                        >
                          {refUser.status === 'registered'
                            ? 'Pendiente (falta 1ra clase)'
                            : refUser.status === 'rewarded'
                            ? 'Validado y premiado'
                            : 'Validado'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </section>
      )}

      {/* Data Portability & Privacy Controls (Ley 19.628 / 21.719 Chile) */}
      <section
        data-testid="privacy-data-portability-card"
        className="rounded-[28px] border border-[#ECEEF2] bg-white p-6 space-y-4 shadow-[0_4px_20px_rgba(17,18,20,0.03)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#ECFDF5] text-[#166534]">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="font-display text-base font-bold text-[#111214]">
                Privacidad y portabilidad de tus datos
              </h3>
              <p className="text-xs text-[#6B7280] max-w-xl">
                Descarga una copia completa y portable (JSON) de tu cuenta, planificaciones, cursos/planteles, fichas y portales compartidos en cualquier momento.
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="export-my-data-btn"
            onClick={async () => {
              try {
                const payload = await exportMyAccountData();
                const blob = new Blob([JSON.stringify(payload, null, 2)], {
                  type: 'application/json;charset=utf-8',
                });
                const url = URL.createObjectURL(blob);
                const link = document.createElement('a');
                const dateStamp = new Date().toISOString().slice(0, 10);
                link.href = url;
                link.download = `planeficador-mis-datos-${dateStamp}.json`;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                URL.revokeObjectURL(url);
                setExportDataFeedback('Copia completa de tus datos descargada en formato JSON.');
                window.setTimeout(() => setExportDataFeedback(''), 3500);
              } catch (err) {
                setExportDataFeedback(
                  err instanceof Error
                    ? err.message
                    : 'No se pudo descargar el respaldo de datos.'
                );
              }
            }}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full bg-[#111214] px-4 py-2 text-xs font-semibold text-white hover:bg-[#26282E] whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 text-[#E8EE63]" aria-hidden="true" />
            <span>Descargar mis datos (JSON)</span>
          </button>
        </div>
        {exportDataFeedback && (
          <p className="rounded-xl bg-[#ECFDF5] px-3 py-2 text-xs font-medium text-[#166534]">
            {exportDataFeedback}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-4 border-t border-[#F1F2F5] pt-3 text-[11px] text-[#6B7280]">
          <span>Tus fichas físicas/médicas son estrictamente privadas y nunca se exponen en enlaces públicos.</span>
          <div className="flex items-center gap-3 ml-auto">
            <Link to={PRIVACY_ROUTE} className="font-semibold text-[#111214] hover:underline">
              Política de Privacidad
            </Link>
            <Link to={TERMS_ROUTE} className="font-semibold text-[#111214] hover:underline">
              Términos de Uso
            </Link>
          </div>
        </div>
      </section>

      {/* Danger Zone: Self-Delete Account (Hidden for Admin) */}
      {!isAdmin && onDeleteAccount && (
        <section
          data-testid="danger-zone-delete-account"
          className="rounded-[28px] border border-[#F5D0CE] bg-[#FFF9F9] p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FCEEEC] text-[#B84A47]">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-display text-base font-bold text-[#111214]">
                  Eliminar mi cuenta y mis datos
                </h3>
                <p className="text-xs text-[#6B7280]">
                  Esta acción es irreversible. Se borrarán permanentemente tus planificaciones, cursos, notas, calendario, salas colaborativas y perfil público.
                </p>
              </div>
            </div>
            <button
              type="button"
              data-testid="toggle-delete-account-btn"
              onClick={() => {
                setShowDeleteZone((prev) => !prev);
                setDeleteError('');
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#FCEEEC] px-4 py-1.5 text-xs font-bold text-[#B84A47] hover:bg-[#FADFD9]"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{showDeleteZone ? 'Cancelar' : 'Eliminar mi cuenta'}</span>
            </button>
          </div>

          {showDeleteZone && (
            <form
              onSubmit={(e) => void handleSelfDeleteSubmit(e)}
              className="rounded-2xl bg-white border border-[#F5D0CE] p-4 space-y-3"
              data-testid="confirm-delete-account-form"
            >
              {deleteError && (
                <div role="alert" className="rounded-xl bg-[#FCEEEC] px-3.5 py-2 text-xs font-semibold text-[#B84A47]">
                  {deleteError}
                </div>
              )}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="delete-acc-password" className="block text-xs font-semibold text-[#374151]">
                    Confirma tu contraseña actual
                  </label>
                  <input
                    id="delete-acc-password"
                    data-testid="delete-account-password-input"
                    type="password"
                    autoComplete="current-password"
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    required
                    className="mt-1 w-full rounded-xl border border-[#E5E7EB] px-3.5 py-2 text-sm text-[#111214]"
                  />
                </div>
                <div>
                  <label htmlFor="delete-acc-word" className="block text-xs font-semibold text-[#374151]">
                    Escribe ELIMINAR para confirmar
                  </label>
                  <input
                    id="delete-acc-word"
                    data-testid="delete-account-confirm-word"
                    type="text"
                    value={deleteConfirmWord}
                    onChange={(e) => setDeleteConfirmWord(e.target.value)}
                    placeholder="ELIMINAR"
                    required
                    className="mt-1 w-full rounded-xl border border-[#E5E7EB] px-3.5 py-2 font-mono text-sm uppercase text-[#111214]"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={deletingAccount}
                  data-testid="confirm-delete-account-submit"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#B84A47] px-5 py-2 text-xs font-bold text-white hover:bg-[#9E3C3A] disabled:opacity-60"
                >
                  {deletingAccount ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>Confirmar eliminación permanente</span>
                </button>
              </div>
            </form>
          )}
        </section>
      )}
    </div>
  );
};
