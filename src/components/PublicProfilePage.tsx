import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  CopyPlus,
  Download,
  Globe,
  Loader2,
  MapPin,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import type { AuthUser, FriendStatus, LessonPlan, PublicProfileData } from '../types';
import {
  fetchPublicProfile,
  sendFriendRequest,
} from '../services/socialClient';
import { exportPlanToPDF } from '../utils/exporters';
import {
  APP_ROUTES,
  LOGIN_ROUTE,
  REGISTER_ROUTE,
  publicProfilePath,
} from '../utils/routingAndOnboarding';

interface PublicProfilePageProps {
  currentUser: AuthUser | null;
  currentFriendStatus?: FriendStatus;
  onFriendChanged?: () => void;
  onClonePlan?: (plan: LessonPlan) => void;
}

export const PublicProfilePage: React.FC<PublicProfilePageProps> = ({
  currentUser,
  currentFriendStatus = 'none',
  onFriendChanged,
  onClonePlan,
}) => {
  const { handle = '' } = useParams<{ handle: string }>();
  const [data, setData] = useState<PublicProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedPlanId, setExpandedPlanId] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [clonedPlanId, setClonedPlanId] = useState<string | null>(null);
  const [friendStatus, setFriendStatus] = useState<FriendStatus>(currentFriendStatus);
  const [connecting, setConnecting] = useState(false);

  useEffect(() => {
    setFriendStatus(currentFriendStatus);
  }, [currentFriendStatus]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchPublicProfile(handle)
      .then((res) => {
        if (!active) return;
        setData(res);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Perfil no encontrado.');
        setData(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [handle]);

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  };

  const handleConnect = async () => {
    if (!data || !currentUser || currentUser.id === data.profile.id) return;
    setConnecting(true);
    try {
      const nextStatus = await sendFriendRequest(data.profile.id);
      setFriendStatus(nextStatus);
      onFriendChanged?.();
    } finally {
      setConnecting(false);
    }
  };

  const handleClone = (plan: LessonPlan) => {
    if (!onClonePlan) return;
    onClonePlan(plan);
    setClonedPlanId(plan.id);
    window.setTimeout(() => setClonedPlanId((cur) => (cur === plan.id ? null : cur)), 2000);
  };

  const avatarTextColor =
    data?.profile.avatarColor === '#7CD4FA' ||
    data?.profile.avatarColor === '#85E8A8' ||
    data?.profile.avatarColor === '#E8EE63'
      ? '#111214'
      : '#FFFFFF';

  const isOwner = Boolean(currentUser && data && currentUser.id === data.profile.id);

  return (
    <div className="min-h-screen bg-white text-[#111214]">
      {/* Minimal Public Top Bar */}
      <header className="sticky top-0 z-30 border-b border-black/[0.05] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between gap-4 px-4 sm:px-8">
          <Link
            to={currentUser ? APP_ROUTES.home : '/'}
            className="flex items-center gap-2.5 whitespace-nowrap"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#111214] font-display text-xs font-bold text-[#E8EE63]">
              PE
            </span>
            <span className="font-display text-base font-bold tracking-tight text-[#111214]">
              PlanEFIcador
            </span>
          </Link>

          <div className="flex items-center gap-2 shrink-0">
            {currentUser ? (
              <Link
                to={APP_ROUTES.profile}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#111214] px-4 py-2 text-xs font-semibold text-white hover:bg-[#26282E] whitespace-nowrap"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Volver a mi app</span>
              </Link>
            ) : (
              <>
                <Link
                  to={LOGIN_ROUTE}
                  className="inline-flex min-h-[40px] items-center rounded-full bg-[#F4F5F7] px-3.5 sm:px-4 py-2 text-xs font-semibold text-[#111214] hover:bg-[#E8EAEE] whitespace-nowrap"
                >
                  Iniciar sesión
                </Link>
                <Link
                  to={REGISTER_ROUTE}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#111214] px-3.5 sm:px-4 py-2 text-xs font-semibold text-white hover:bg-[#26282E] whitespace-nowrap"
                >
                  <span>Unirme</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1120px] px-4 py-8 sm:px-8 space-y-8">
        {loading ? (
          <div className="flex flex-col items-center justify-center rounded-[32px] bg-[#F6F7F9] py-20 text-sm text-[#6B7280] gap-3">
            <Loader2 className="h-5 w-5 animate-spin text-[#111214]" aria-hidden="true" />
            <span>Cargando perfil público...</span>
          </div>
        ) : error || !data ? (
          <section className="mx-auto max-w-lg rounded-[32px] bg-[#F6F7F9] p-10 text-center space-y-4">
            <h1 className="font-display text-2xl font-bold text-[#111214]">Perfil no encontrado</h1>
            <p className="text-sm text-[#525866]">
              {error || 'No existe un usuario público con ese enlace.'}
            </p>
            <Link
              to={currentUser ? APP_ROUTES.profile : '/'}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#111214] px-5 py-2 text-xs font-semibold text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{currentUser ? 'Ir a mi perfil' : 'Volver al inicio'}</span>
            </Link>
          </section>
        ) : (
          <>
            {/* Public Profile Header */}
            <section
              data-testid="public-profile-hero"
              className="rounded-[32px] bg-[#F6F7F9] p-6 sm:p-9"
            >
              <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
                <div className="flex items-start gap-4 sm:gap-5 min-w-0">
                  <span
                    className="flex h-16 w-16 sm:h-20 sm:w-20 shrink-0 items-center justify-center rounded-3xl font-display text-xl sm:text-2xl font-bold"
                    style={{ backgroundColor: data.profile.avatarColor, color: avatarTextColor }}
                  >
                    {data.profile.avatarInitials}
                  </span>
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111214]">
                        {data.profile.name}
                      </h1>
                      <span className="font-mono text-xs text-[#6B7280]">
                        {data.profile.handle}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-[#374151]">
                      {data.profile.roleTitle}
                      {data.profile.institution ? ` · ${data.profile.institution}` : ''}
                    </p>
                    {(data.profile.city || data.profile.specialty) && (
                      <p className="flex items-center gap-1.5 text-xs text-[#6B7280]">
                        <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {[data.profile.city, data.profile.specialty].filter(Boolean).join(' · ')}
                        </span>
                      </p>
                    )}
                    {data.profile.bio && (
                      <p className="pt-1 text-sm leading-relaxed text-[#525866] max-w-2xl">
                        {data.profile.bio}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleCopyUrl()}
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

                  {currentUser && !isOwner && (
                    <button
                      type="button"
                      disabled={connecting || friendStatus === 'connected' || friendStatus === 'pending_outgoing'}
                      onClick={() => void handleConnect()}
                      className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                        friendStatus === 'connected'
                          ? 'bg-[#85E8A8] text-[#111214]'
                          : friendStatus === 'pending_outgoing'
                          ? 'bg-[#E5E7EB] text-[#525866]'
                          : 'bg-[#111214] text-white hover:bg-[#26282E]'
                      }`}
                    >
                      {friendStatus === 'connected' ? (
                        <>
                          <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Amigos</span>
                        </>
                      ) : friendStatus === 'pending_outgoing' ? (
                        <span>Solicitud enviada</span>
                      ) : friendStatus === 'pending_incoming' ? (
                        <>
                          <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Aceptar amistad</span>
                        </>
                      ) : (
                        <>
                          <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Agregar amigo</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-6 border-t border-[#E6E8EE] pt-4 text-xs text-[#525866]">
                <span className="inline-flex items-center gap-1.5">
                  <Globe className="h-3.5 w-3.5 text-[#111214]" aria-hidden="true" />
                  <strong className="font-display text-base text-[#111214] tabular-nums">
                    {data.publicPlans.length}
                  </strong>{' '}
                  planificaciones públicas
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-[#111214]" aria-hidden="true" />
                  <strong className="font-display text-base text-[#111214] tabular-nums">
                    {data.friendsCount}
                  </strong>{' '}
                  amigos
                </span>
              </div>
            </section>

            {/* Public Lesson Plans */}
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-xl font-bold text-[#111214]">
                  Planificaciones públicas
                </h2>
                <span className="text-xs text-[#6B7280]">
                  Descargables en PDF
                </span>
              </div>

              {data.publicPlans.length === 0 ? (
                <div className="rounded-[28px] border border-[#ECEEF2] bg-white p-10 text-center text-sm text-[#6B7280]">
                  Este usuario aún no ha publicado planificaciones públicas.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {data.publicPlans.map((plan) => {
                    const expanded = expandedPlanId === plan.id;
                    return (
                      <article
                        key={plan.id}
                        className="flex flex-col justify-between rounded-[26px] border border-[#ECEEF2] bg-white p-5 space-y-4"
                      >
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B7280]">
                            <span>
                              {plan.level} · {plan.oaCodes.join(', ') || 'Sin OA'} · {plan.durationMinutes} min
                            </span>
                            <button
                              type="button"
                              onClick={() => setExpandedPlanId(expanded ? null : plan.id)}
                              className="inline-flex items-center gap-1 font-semibold text-[#111214] hover:underline"
                            >
                              <span>{expanded ? 'Ocultar' : 'Ver detalle'}</span>
                              {expanded ? (
                                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                            </button>
                          </div>

                          <h3 className="font-display text-lg font-bold text-[#111214]">
                            {plan.title || 'Planificación sin título'}
                          </h3>
                          {plan.objetivoClase && (
                            <p className="text-xs leading-relaxed text-[#525866]">
                              {plan.objetivoClase}
                            </p>
                          )}

                          {expanded && (
                            <div className="mt-3 space-y-2.5 rounded-2xl bg-[#F6F7F9] p-4 text-xs text-[#374151]">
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
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F1F2F5] pt-3">
                          <button
                            type="button"
                            onClick={() => exportPlanToPDF(plan)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#F4F5F7] px-3.5 py-1.5 text-xs font-semibold text-[#111214] hover:bg-[#E8EAEE]"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Descargar PDF</span>
                          </button>

                          {currentUser && onClonePlan && !isOwner && (
                            <button
                              type="button"
                              onClick={() => handleClone(plan)}
                              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                                clonedPlanId === plan.id
                                  ? 'bg-[#85E8A8] text-[#111214]'
                                  : 'bg-[#111214] text-white hover:bg-[#26282E]'
                              }`}
                            >
                              {clonedPlanId === plan.id ? (
                                <>
                                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Clonada</span>
                                </>
                              ) : (
                                <>
                                  <CopyPlus className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Clonar a mi biblioteca</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Friends Preview */}
            {data.friendsPreview.length > 0 && (
              <section className="space-y-3">
                <h2 className="font-display text-lg font-bold text-[#111214]">
                  Red de colegas ({data.friendsCount})
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
                  {data.friendsPreview.map((fr) => (
                    <Link
                      key={fr.id}
                      to={publicProfilePath(fr.handle)}
                      className="flex items-center gap-3 rounded-2xl border border-[#ECEEF2] bg-white p-4 hover:border-[#111214] transition-colors"
                    >
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-display text-xs font-bold"
                        style={{
                          backgroundColor: fr.avatarColor,
                          color:
                            fr.avatarColor === '#7CD4FA' ||
                            fr.avatarColor === '#85E8A8' ||
                            fr.avatarColor === '#E8EE63'
                              ? '#111214'
                              : '#FFFFFF',
                        }}
                      >
                        {fr.avatarInitials}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#111214] truncate">{fr.name}</p>
                        <p className="text-[11px] text-[#6B7280] truncate">
                          {fr.institution || fr.handle}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
};
