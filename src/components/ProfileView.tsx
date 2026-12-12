import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Globe,
  Loader2,
  Lock,
  MapPin,
  MessageSquare,
  Search,
  Share2,
  UserCheck,
  UserMinus,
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
import { exportPlanToPDF } from '../utils/exporters';
import { publicProfilePath } from '../utils/routingAndOnboarding';

interface ProfileViewProps {
  profile: TeacherProfile;
  plans: LessonPlan[];
  friends: FriendConnection[];
  feedPosts: FeedPost[];
  canUseCollaborate: boolean;
  onUpdateProfile: (profile: TeacherProfile) => Promise<void>;
  onTogglePlanPublic: (planId: string) => void;
  onOpenPlan: (planId: string) => void;
  onPublishToFeed: (planId: string) => void;
  onSendFriendRequest: (targetUserId: string) => Promise<void>;
  onRespondFriendRequest: (targetUserId: string, action: 'accept' | 'decline') => Promise<void>;
  onRemoveFriend: (targetUserId: string) => Promise<void>;
  onStartCollabWithFriend: (friendId: string) => void;
  onOpenFeed: () => void;
}

const AVATAR_COLORS = ['#111214', '#F26666', '#9884F4', '#7CD4FA', '#85E8A8', '#E8EE63'];

function getContrastText(hex: string): string {
  return hex === '#7CD4FA' || hex === '#85E8A8' || hex === '#E8EE63' ? '#111214' : '#FFFFFF';
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  plans,
  friends,
  feedPosts,
  canUseCollaborate,
  onUpdateProfile,
  onTogglePlanPublic,
  onOpenPlan,
  onPublishToFeed,
  onSendFriendRequest,
  onRespondFriendRequest,
  onRemoveFriend,
  onStartCollabWithFriend,
  onOpenFeed,
}) => {
  const [section, setSection] = useState<'public_plans' | 'friends'>('public_plans');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<TeacherProfile>(profile);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [sharedPlanId, setSharedPlanId] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Real Turso friend search by name
  const [friendSearchQuery, setFriendSearchQuery] = useState('');
  const [directoryResults, setDirectoryResults] = useState<FriendConnection[]>([]);
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [friendActionError, setFriendActionError] = useState('');

  useEffect(() => {
    setDraft(profile);
  }, [profile]);

  const publicPlans = useMemo(() => plans.filter((p) => p.isPublic), [plans]);
  const privatePlans = useMemo(() => plans.filter((p) => !p.isPublic), [plans]);

  const connectedFriends = useMemo(
    () => friends.filter((f) => f.status === 'connected'),
    [friends]
  );
  const pendingIncoming = useMemo(
    () => friends.filter((f) => f.status === 'pending_incoming'),
    [friends]
  );
  const pendingOutgoing = useMemo(
    () => friends.filter((f) => f.status === 'pending_outgoing'),
    [friends]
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
  }, [friendSearchQuery, section, friends]);

  const likesReceived = useMemo(
    () =>
      feedPosts
        .filter((p) => p.authorId === profile.id)
        .reduce((sum, p) => sum + p.likes, 0),
    [feedPosts, profile.id]
  );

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

  const avatarTextColor = getContrastText(profile.avatarColor);

  return (
    <div className="space-y-6">
      {/* Public Profile Hero Card */}
      <section className="rounded-[32px] bg-[#F6F7F9] p-6 sm:p-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
          <div className="flex items-start gap-4 sm:gap-5">
            <span
              className="flex h-16 w-16 sm:h-20 sm:w-20 shrink-0 items-center justify-center rounded-3xl font-display text-xl sm:text-2xl font-bold"
              style={{ backgroundColor: profile.avatarColor, color: avatarTextColor }}
            >
              {profile.avatarInitials}
            </span>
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
        <div className="mt-6 flex flex-wrap items-center gap-6 border-t border-[#E6E8EE] pt-4 text-xs text-[#525866]">
          <span>
            <strong className="font-display text-base text-[#111214] tabular-nums">
              {publicPlans.length}
            </strong>{' '}
            planificaciones públicas
          </span>
          <span>
            <strong className="font-display text-base text-[#111214] tabular-nums">
              {connectedFriends.length}
            </strong>{' '}
            amigos conectados
          </span>
          <span>
            <strong className="font-display text-base text-[#111214] tabular-nums">
              {likesReceived}
            </strong>{' '}
            me gusta en comunidad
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

            <div className="flex flex-wrap items-center justify-between gap-3">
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
      <div className="flex items-center gap-1 rounded-full bg-[#F4F5F7] p-1 w-fit">
        <button
          type="button"
          onClick={() => setSection('public_plans')}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
            section === 'public_plans'
              ? 'bg-[#111214] text-white'
              : 'text-[#525866] hover:text-[#111214]'
          }`}
        >
          <Globe className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Planificaciones públicas ({publicPlans.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSection('friends')}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
            section === 'friends'
              ? 'bg-[#111214] text-white'
              : 'text-[#525866] hover:text-[#111214]'
          }`}
        >
          <Users className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            Amigos ({connectedFriends.length})
            {pendingIncoming.length > 0 ? ` · ${pendingIncoming.length} nueva(s)` : ''}
          </span>
        </button>
      </div>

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
                        onClick={() => exportPlanToPDF(plan)}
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

      {/* TAB 2: REAL FRIENDS & SEARCH BY NAME */}
      {section === 'friends' && (
        <div className="space-y-6">
          {/* Friend Search by Name Card */}
          <section
            aria-label="Buscador de amigos por nombre"
            className="rounded-[28px] border border-[#ECEEF2] bg-white p-5 sm:p-6 space-y-4"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="font-display text-base font-bold text-[#111214]">
                  Buscar amigos por nombre
                </h3>
                <p className="text-xs text-[#6B7280]">
                  Encuentra docentes y estudiantes reales en PlanEFIcador por nombre, usuario o institución.
                </p>
              </div>
              <div className="relative w-full sm:w-80">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8E929B]"
                  aria-hidden="true"
                />
                <label htmlFor="friend-name-search" className="sr-only">
                  Buscar amigos por nombre
                </label>
                <input
                  id="friend-name-search"
                  data-testid="friend-search-input"
                  type="search"
                  value={friendSearchQuery}
                  onChange={(e) => setFriendSearchQuery(e.target.value)}
                  placeholder="Escribe un nombre o @usuario..."
                  className="w-full rounded-full border border-[#E5E7EB] bg-[#F6F7F9] pl-10 pr-4 py-2.5 text-xs text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {friendActionError && (
              <p role="alert" className="rounded-2xl bg-[#FCEEEC] px-4 py-2.5 text-xs font-medium text-[#B84A47]">
                {friendActionError}
              </p>
            )}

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
                {directoryResults.map((person) => (
                  <div
                    key={person.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#F6F7F9] p-4"
                  >
                    <Link
                      to={publicProfilePath(person.handle)}
                      className="flex items-center gap-3 min-w-0 group"
                    >
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-display text-xs font-bold"
                        style={{
                          backgroundColor: person.avatarColor,
                          color: getContrastText(person.avatarColor),
                        }}
                      >
                        {person.avatarInitials}
                      </span>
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
                      </div>
                    </Link>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <Link
                        to={publicProfilePath(person.handle)}
                        className="rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-[#111214] border border-[#E5E7EB] hover:bg-[#111214] hover:text-white transition-colors"
                      >
                        Ver perfil
                      </Link>

                      {person.status === 'none' && (
                        <button
                          type="button"
                          disabled={busyUserId === person.id}
                          onClick={() =>
                            void runFriendAction(person.id, () => onSendFriendRequest(person.id))
                          }
                          className="inline-flex items-center gap-1 rounded-full bg-[#111214] px-3.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#26282E] disabled:opacity-50"
                        >
                          <UserPlus className="h-3 w-3" aria-hidden="true" />
                          <span>Agregar</span>
                        </button>
                      )}

                      {person.status === 'pending_outgoing' && (
                        <button
                          type="button"
                          disabled={busyUserId === person.id}
                          onClick={() =>
                            void runFriendAction(person.id, () => onRemoveFriend(person.id))
                          }
                          className="inline-flex items-center gap-1 rounded-full bg-[#E5E7EB] px-3 py-1.5 text-[11px] font-semibold text-[#525866] hover:bg-[#D1D5DB]"
                        >
                          <span>Solicitado</span>
                        </button>
                      )}

                      {person.status === 'pending_incoming' && (
                        <button
                          type="button"
                          disabled={busyUserId === person.id}
                          onClick={() =>
                            void runFriendAction(person.id, () =>
                              onRespondFriendRequest(person.id, 'accept')
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-full bg-[#E8EE63] px-3.5 py-1.5 text-[11px] font-bold text-[#111214]"
                        >
                          <UserCheck className="h-3 w-3" aria-hidden="true" />
                          <span>Aceptar</span>
                        </button>
                      )}

                      {person.status === 'connected' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#85E8A8] px-3 py-1.5 text-[11px] font-bold text-[#111214]">
                          <UserCheck className="h-3 w-3" aria-hidden="true" />
                          <span>Amigos</span>
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Pending Incoming Requests */}
          {pendingIncoming.length > 0 && (
            <div className="rounded-[26px] bg-[#F9FBD8] p-5 space-y-3">
              <h3 className="font-display text-sm font-bold text-[#111214]">
                Solicitudes recibidas ({pendingIncoming.length})
              </h3>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {pendingIncoming.map((person) => (
                  <div
                    key={person.id}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-white p-4"
                  >
                    <Link
                      to={publicProfilePath(person.handle)}
                      className="flex items-center gap-3 min-w-0 group"
                    >
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-display text-xs font-bold"
                        style={{
                          backgroundColor: person.avatarColor,
                          color: getContrastText(person.avatarColor),
                        }}
                      >
                        {person.avatarInitials}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#111214] truncate group-hover:underline">
                          {person.name}
                        </p>
                        <p className="text-[11px] text-[#6B7280] truncate">{person.handle}</p>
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
                        className="inline-flex items-center gap-1 rounded-full bg-[#111214] px-3.5 py-1.5 text-xs font-semibold text-white"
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
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#F4F5F7] text-[#6B7280] hover:bg-[#FCEEEC] hover:text-[#B84A47]"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Connected Friends */}
          {connectedFriends.length === 0 ? (
            <div className="rounded-[26px] bg-[#F6F7F9] p-8 text-center text-sm text-[#6B7280]">
              Aún no tienes amigos conectados. Usa el buscador arriba para encontrar colegas por su nombre.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {connectedFriends.map((friend) => (
                <article
                  key={friend.id}
                  className="flex flex-col justify-between rounded-[26px] border border-[#ECEEF2] bg-white p-5 space-y-4"
                >
                  <Link
                    to={publicProfilePath(friend.handle)}
                    className="flex items-start gap-3 group"
                  >
                    <span
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl font-display text-xs font-bold"
                      style={{
                        backgroundColor: friend.avatarColor,
                        color: getContrastText(friend.avatarColor),
                      }}
                    >
                      {friend.avatarInitials}
                    </span>
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold text-[#111214] truncate group-hover:underline">
                        {friend.name}
                      </p>
                      <p className="font-mono text-[11px] text-[#6B7280] truncate">{friend.handle}</p>
                      {friend.institution && (
                        <p className="mt-0.5 text-xs text-[#525866] truncate">{friend.institution}</p>
                      )}
                    </div>
                  </Link>

                  <div className="flex items-center justify-between gap-2 border-t border-[#F1F2F5] pt-3 text-xs">
                    <span className="text-[#6B7280] tabular-nums">
                      {friend.publicPlansCount} planif. públicas
                    </span>
                    <div className="flex items-center gap-1.5">
                      {canUseCollaborate && (
                        <button
                          type="button"
                          onClick={() => onStartCollabWithFriend(friend.id)}
                          className="inline-flex items-center gap-1 rounded-full bg-[#E8EE63] px-3 py-1.5 text-xs font-bold text-[#111214] hover:bg-[#dce252]"
                        >
                          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Colaborar</span>
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label={`Quitar a ${friend.name}`}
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
              ))}
            </div>
          )}

          {/* Outgoing pending requests */}
          {pendingOutgoing.length > 0 && (
            <div className="rounded-[24px] bg-[#F6F7F9] p-4 space-y-2">
              <p className="text-xs font-semibold text-[#525866]">
                Solicitudes enviadas pendientes ({pendingOutgoing.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {pendingOutgoing.map((p) => (
                  <span
                    key={p.id}
                    className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-xs font-medium text-[#111214] border border-[#E5E7EB]"
                  >
                    <Link to={publicProfilePath(p.handle)} className="hover:underline">
                      {p.name}
                    </Link>
                    <button
                      type="button"
                      aria-label={`Cancelar solicitud a ${p.name}`}
                      onClick={() => void runFriendAction(p.id, () => onRemoveFriend(p.id))}
                      className="text-[#8E929B] hover:text-[#B84A47]"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
