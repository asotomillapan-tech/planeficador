import React, { useEffect, useState } from 'react';
import {
  Check,
  Dumbbell,
  GraduationCap,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  Tag,
  Users,
  X,
} from 'lucide-react';
import type {
  AuthUser,
  PaidSubscriptionTier,
  SubscriptionTier,
  UserRedeemedBenefit,
  UserRoleMode,
} from '../types';
import { PLAN_CATALOG } from '../utils/subscriptionLogic';
import {
  calculateDiscountedCLP,
  formatCLP,
  getBestActiveDiscountForTier,
} from '../utils/promoCodeLogic';
import { fetchMyRedeemedBenefits, redeemPromoCode } from '../services/codesClient';

interface PlansViewProps {
  currentTier: SubscriptionTier;
  roleMode: UserRoleMode;
  isAdmin: boolean;
  onSelectRole: (role: UserRoleMode) => void;
  onGoToPlanner: () => void;
  onOpenAdminPanel?: () => void;
  onUserTierUpdated?: (updatedUser: AuthUser) => void;
}

const COMPARISON_ROWS: Array<{
  feature: string;
  free: string;
  plus: string;
  pro: string;
}> = [
  {
    feature: 'Feed público, buscador de amigos y perfil público',
    free: 'Incluido',
    plus: 'Incluido',
    pro: 'Incluido',
  },
  {
    feature: 'Planificador sincronizado en Turso (PDF y Excel)',
    free: 'Incluido (sin IA)',
    plus: 'Incluido + Gemini',
    pro: 'Incluido + Gemini en vivo',
  },
  {
    feature: 'Roles disponibles',
    free: 'Docente · Estudiante',
    plus: 'Docente · Estudiante',
    pro: 'Docente · Estudiante · Entrenador',
  },
  {
    feature: 'Cursos, notas 1,0 a 7,0 y horarios',
    free: 'No incluido',
    plus: 'Ilimitados',
    pro: 'Cursos y planteles ilimitados',
  },
  {
    feature: 'Calendario académico con alertas',
    free: 'No incluido',
    plus: 'Incluido',
    pro: 'Incluido + microciclos deportivos',
  },
  {
    feature: 'Indicadores automáticos de evaluación',
    free: 'No incluido',
    plus: 'Por curso y categoría',
    pro: 'Avanzados + comparativa global',
  },
  {
    feature: 'Salas colaborativas + chat',
    free: 'No incluido',
    plus: 'Incluido',
    pro: 'Incluido',
  },
  {
    feature: 'Revisión, sugerencias y corrector Gemini',
    free: 'No incluido',
    plus: 'Bajo autorización',
    pro: 'Bajo autorización',
  },
  {
    feature: 'Asistente Gemini en tiempo real',
    free: 'No incluido',
    plus: 'No incluido',
    pro: 'Autocompletado inline + mejoras en vivo',
  },
  {
    feature: 'Modo Entrenador (RPE, cargas, planteles)',
    free: 'No incluido',
    plus: 'No incluido',
    pro: 'Adaptación total de la app',
  },
];

export const PlansView: React.FC<PlansViewProps> = ({
  currentTier,
  roleMode,
  isAdmin,
  onSelectRole,
  onGoToPlanner,
  onOpenAdminPanel,
  onUserTierUpdated,
}) => {
  const canUseCoach = currentTier === 'pro' || isAdmin;

  const [codeInput, setCodeInput] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [redeemSuccess, setRedeemSuccess] = useState<string | null>(null);
  const [redeemError, setRedeemError] = useState<string | null>(null);
  const [benefits, setBenefits] = useState<UserRedeemedBenefit[]>([]);

  useEffect(() => {
    let active = true;
    fetchMyRedeemedBenefits()
      .then((list) => {
        if (active) setBenefits(list);
      })
      .catch(() => {
        // Ignore silent initial fetch error if unauthenticated
      });
    return () => {
      active = false;
    };
  }, []);

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = codeInput.trim();
    if (!trimmed) {
      setRedeemError('Ingresa una key o código para canjear.');
      return;
    }
    setRedeeming(true);
    setRedeemError(null);
    setRedeemSuccess(null);
    try {
      const res = await redeemPromoCode(trimmed);
      setRedeemSuccess(res.message);
      setCodeInput('');
      setBenefits((prev) => [res.benefit, ...prev.filter((b) => b.id !== res.benefit.id)]);
      if (res.benefit.kind === 'activate_plan') {
        onUserTierUpdated?.(res.user);
      }
    } catch (err) {
      setRedeemError(err instanceof Error ? err.message : 'No se pudo canjear el código.');
    } finally {
      setRedeeming(false);
    }
  };

  const cards: Array<{
    tier: SubscriptionTier;
    surface: string;
    bullets: string[];
  }> = [
    {
      tier: 'free',
      surface: 'border border-[#ECEEF2] bg-white text-[#111214]',
      bullets: [
        'Feed público, buscador de amigos y enlace de perfil',
        'Planificador sincronizado con exportación PDF y Excel',
        'Bases MINEDUC y buscador de OA',
        'Sin integraciones con IA ni gestión de cursos',
      ],
    },
    {
      tier: 'plus',
      surface: 'bg-[#9884F4] text-white',
      bullets: [
        'Todo lo de Base Gratis',
        'Cursos, notas 1,0 a 7,0 y horarios',
        'Calendario académico con recordatorios',
        'Indicadores automáticos por evaluación',
        'Gemini curricular: Revisar, Sugerir y Corregir',
        'Salas colaborativas con chat de equipo',
      ],
    },
    {
      tier: 'pro',
      surface: 'bg-[#111214] text-white',
      bullets: [
        'Todo lo de Plan Plus',
        'Modo Entrenador adaptado en toda la app',
        'Asistente Gemini en tiempo real al escribir',
        'Control RPE, microciclos y planteles deportivos',
        'Comparativa global de indicadores por curso/plantel',
      ],
    },
  ];

  return (
    <div className="space-y-8" data-testid="plans-view">
      {/* Header & Active Role Selector */}
      <section className="flex flex-col gap-4 rounded-[30px] bg-[#F6F7F9] p-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1">
          <p className="font-mono text-xs text-[#6B7280]">
            Planes de PlanEFIcador · Activa con una Key o desde administración
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111214]">
            Tu plan actual: {PLAN_CATALOG[currentTier].label}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'docente', label: 'Docente', icon: Users, locked: false },
              { id: 'estudiante', label: 'Estudiante', icon: GraduationCap, locked: false },
              { id: 'entrenador', label: 'Entrenador (PRO)', icon: Dumbbell, locked: !canUseCoach },
            ] as const
          ).map((r) => {
            const Icon = r.icon;
            const active = roleMode === r.id;
            return (
              <button
                key={r.id}
                type="button"
                disabled={r.locked}
                onClick={() => onSelectRole(r.id)}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-50 ${
                  active
                    ? r.id === 'entrenador'
                      ? 'bg-[#E8EE63] text-[#111214]'
                      : 'bg-[#111214] text-white'
                    : 'bg-white text-[#4B5563] hover:text-[#111214]'
                }`}
              >
                {r.locked ? (
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{r.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Redeem a Code Card */}
      <section
        id="canjear"
        data-testid="redeem-code-section"
        className="rounded-[28px] border border-[#ECEEF2] bg-white p-6 shadow-[0_4px_24px_rgba(17,18,20,0.03)]"
      >
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3.5 max-w-xl">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#E8EE63] text-[#111214]">
              <KeyRound className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <h3 className="font-display text-base font-bold text-[#111214]">
                Canjear un código
              </h3>
              <p className="text-xs leading-relaxed text-[#525866]">
                ¿Recibiste una Key de administración? Ingrésala aquí para activar tu plan{' '}
                <strong className="text-[#111214]">Plus</strong> o{' '}
                <strong className="text-[#111214]">Pro</strong>, o aplicar un descuento exclusivo.
              </p>
            </div>
          </div>

          <form
            onSubmit={(e) => void handleRedeem(e)}
            className="flex flex-col gap-2 sm:flex-row sm:items-center w-full lg:w-auto"
          >
            <input
              type="text"
              data-testid="redeem-code-input"
              aria-label="Código o Key de activación"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              placeholder="Ej. PE-PLUS-XXXX-XXXX"
              className="min-h-[44px] w-full sm:w-64 rounded-full border border-[#E5E7EB] bg-[#F6F7F9] px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-[#111214] placeholder:normal-case placeholder:tracking-normal placeholder:text-[#8E929B] focus:border-[#111214] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={redeeming}
              data-testid="redeem-code-submit"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#111214] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#24262C] disabled:opacity-60 whitespace-nowrap"
            >
              {redeeming ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="h-3.5 w-3.5 text-[#E8EE63]" aria-hidden="true" />
              )}
              <span>Canjear código</span>
            </button>
          </form>
        </div>

        {redeemSuccess && (
          <div
            role="status"
            data-testid="redeem-success-banner"
            className="mt-4 flex items-center gap-2 rounded-2xl bg-[#DCF9E6] px-4 py-3 text-xs font-semibold text-[#1A6B40]"
          >
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{redeemSuccess}</span>
          </div>
        )}

        {redeemError && (
          <div
            role="alert"
            data-testid="redeem-error-banner"
            className="mt-4 rounded-2xl bg-[#FCEEEC] px-4 py-3 text-xs font-semibold text-[#B84A47]"
          >
            {redeemError}
          </div>
        )}

        {(benefits.length > 0 || (isAdmin && onOpenAdminPanel)) && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#F1F2F5] pt-4">
            <div className="flex flex-wrap items-center gap-2">
              {benefits.map((b) => (
                <span
                  key={b.id}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#F6F7F9] px-3 py-1 text-[11px] font-semibold text-[#111214]"
                >
                  <Tag className="h-3 w-3 text-[#6F59DF]" aria-hidden="true" />
                  <span className="font-mono">{b.code}</span>
                  <span className="text-[#525866]">
                    {b.kind === 'activate_plan'
                      ? `· Activó ${b.targetTier.toUpperCase()}`
                      : `· -${b.discountPercent}% en ${b.targetTier.toUpperCase()}`}
                  </span>
                </span>
              ))}
            </div>

            {isAdmin && onOpenAdminPanel && (
              <button
                type="button"
                onClick={onOpenAdminPanel}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#111214] px-4 py-1.5 text-xs font-bold text-[#E8EE63] hover:bg-[#24262C] shrink-0"
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Generar Keys (Admin)</span>
              </button>
            )}
          </div>
        )}
      </section>

      {/* 3 Tier Cards */}
      <section aria-label="Planes mensuales" className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {cards.map((card) => {
          const info = PLAN_CATALOG[card.tier];
          const isCurrent = currentTier === card.tier;
          const isLightCard = card.tier === 'free';
          const isPaid = card.tier !== 'free';
          const activeDiscount = isPaid
            ? getBestActiveDiscountForTier(benefits, card.tier as PaidSubscriptionTier)
            : null;
          const discountedPrice =
            isPaid && activeDiscount?.discountPercent
              ? formatCLP(
                  calculateDiscountedCLP(
                    card.tier as PaidSubscriptionTier,
                    activeDiscount.discountPercent
                  )
                )
              : null;

          return (
            <article
              key={card.tier}
              className={`flex flex-col justify-between rounded-[30px] p-7 transition-transform ${card.surface} ${
                isCurrent ? 'ring-2 ring-[#111214] ring-offset-2' : ''
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-mono text-xs font-semibold ${
                      isLightCard ? 'text-[#6B7280]' : 'text-white/75'
                    }`}
                  >
                    {info.targetAudience}
                  </span>
                  {isCurrent ? (
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        card.tier === 'pro'
                          ? 'bg-[#E8EE63] text-[#111214]'
                          : isLightCard
                          ? 'bg-[#111214] text-white'
                          : 'bg-white text-[#111214]'
                      }`}
                    >
                      Activo
                    </span>
                  ) : activeDiscount?.discountPercent ? (
                    <span className="rounded-full bg-[#E8EE63] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#111214]">
                      -{activeDiscount.discountPercent}% aplicado
                    </span>
                  ) : null}
                </div>

                <h3 className="mt-3 font-display text-2xl font-bold">{info.label}</h3>
                <p
                  className={`mt-1 text-xs ${
                    isLightCard ? 'text-[#525866]' : 'text-white/80'
                  }`}
                >
                  {info.tagline}
                </p>

                <div className="mt-5 flex flex-wrap items-baseline gap-2">
                  {discountedPrice ? (
                    <>
                      <span className="font-display text-3xl font-bold tabular-nums">
                        {discountedPrice}
                      </span>
                      <span className="font-mono text-xs line-through opacity-65">
                        {info.monthlyPriceCLP}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="font-display text-3xl font-bold tabular-nums">
                        {info.monthlyPriceCLP}
                      </span>
                      <span
                        className={`font-mono text-xs ${
                          isLightCard ? 'text-[#8E929B]' : 'text-white/70'
                        }`}
                      >
                        {info.monthlyPriceUSD}
                      </span>
                    </>
                  )}
                </div>

                <ul className="mt-6 space-y-2.5">
                  {card.bullets.map((b) => (
                    <li key={b} className="flex items-start gap-2 text-xs leading-relaxed">
                      <Check
                        className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                          card.tier === 'pro'
                            ? 'text-[#E8EE63]'
                            : isLightCard
                            ? 'text-[#111214]'
                            : 'text-white'
                        }`}
                        aria-hidden="true"
                      />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {isCurrent ? (
                <div
                  className={`mt-7 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold ${
                    card.tier === 'pro'
                      ? 'bg-[#E8EE63] text-[#111214]'
                      : isLightCard
                      ? 'bg-[#F4F5F7] text-[#111214]'
                      : 'bg-white text-[#111214]'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Plan {info.label} activo</span>
                </div>
              ) : isPaid ? (
                isAdmin && onOpenAdminPanel ? (
                  <button
                    type="button"
                    onClick={onOpenAdminPanel}
                    className={`mt-7 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold transition-colors ${
                      card.tier === 'pro'
                        ? 'bg-[#E8EE63] text-[#111214] hover:bg-[#dfe651]'
                        : 'bg-white text-[#111214] hover:bg-[#F4F5F7]'
                    }`}
                  >
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Gestionar en Panel Admin</span>
                  </button>
                ) : (
                  <div
                    className={`mt-7 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold ${
                      card.tier === 'pro'
                        ? 'bg-white/10 text-white/80'
                        : 'bg-white/20 text-white'
                    }`}
                  >
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Activa con Key o vía administrador</span>
                  </div>
                )
              ) : (
                <div className="mt-7 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#F4F5F7] px-5 py-2.5 text-xs font-semibold text-[#525866]">
                  <span>Plan base gratuito</span>
                </div>
              )}
            </article>
          );
        })}
      </section>

      {/* Comparison Matrix */}
      <section
        aria-label="Comparativa detallada de planes"
        className="overflow-hidden rounded-[28px] border border-[#ECEEF2] bg-white"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F2F5] px-6 py-4">
          <h3 className="font-display text-base font-bold text-[#111214]">
            Qué incluye cada cuenta
          </h3>
          <button
            type="button"
            onClick={onGoToPlanner}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F5F7] px-4 py-2 text-xs font-semibold text-[#111214] hover:bg-[#E8EAEE]"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Ir al Planificador</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#F6F7F9] text-[#525866]">
                <th className="py-3.5 pl-6 pr-4 font-semibold">Funcionalidad</th>
                <th className="py-3.5 px-4 font-semibold">Base Gratis</th>
                <th className="py-3.5 px-4 font-semibold text-[#503BB0]">Plus</th>
                <th className="py-3.5 pl-4 pr-6 font-semibold text-[#111214]">Pro</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F2F5]">
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.feature} className="hover:bg-[#FAFAFB]">
                  <td className="py-3.5 pl-6 pr-4 font-medium text-[#111214]">{row.feature}</td>
                  <td className="py-3.5 px-4 text-[#6B7280]">
                    {row.free === 'No incluido' ? (
                      <span className="inline-flex items-center gap-1 text-[#9CA3AF]">
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        No
                      </span>
                    ) : (
                      row.free
                    )}
                  </td>
                  <td className="py-3.5 px-4 font-medium text-[#111214]">
                    {row.plus === 'No incluido' ? (
                      <span className="inline-flex items-center gap-1 text-[#9CA3AF]">
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        No
                      </span>
                    ) : (
                      row.plus
                    )}
                  </td>
                  <td className="py-3.5 pl-4 pr-6 font-semibold text-[#111214]">{row.pro}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
