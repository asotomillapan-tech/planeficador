import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Check,
  Clock,
  CreditCard,
  Dumbbell,
  GraduationCap,
  KeyRound,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Tag,
  Users,
  X,
} from 'lucide-react';
import type {
  AuthUser,
  PaidSubscriptionTier,
  PaymentBillingCycle,
  PaymentConfigResponse,
  PaymentOrderStatus,
  PaymentOrderSummary,
  SubscriptionTier,
  UserRedeemedBenefit,
  UserRoleMode,
} from '../types';
import { getPlanCapabilities, PLAN_CATALOG } from '../utils/subscriptionLogic';
import { getPersonalizedOfferCopy } from '../utils/profileOnboardingLogic';
import {
  canTierUpgradeTo,
  formatCLP,
  formatPromoDurationLabel,
  getBestActiveDiscountForTier,
} from '../utils/promoCodeLogic';
import {
  computeCheckoutQuote,
  formatExactCLP,
  formatShortDateEs,
} from '../utils/paymentLogic';
import { fetchMyRedeemedBenefits, redeemPromoCode } from '../services/codesClient';
import {
  cancelMonthlySubscription,
  createBankTransferRequest,
  createOnlineCheckout,
  fetchMyPaymentOrders,
  fetchPaymentConfig,
  verifyPaymentOrder,
} from '../services/paymentsClient';

interface PlansViewProps {
  currentUser?: AuthUser | null;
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
  coach: string;
  pro: string;
}> = [
  {
    feature: 'Feed público, comunidad, buscador de colegas y perfil público',
    free: 'Incluido',
    plus: 'Incluido',
    coach: 'Incluido',
    pro: 'Incluido',
  },
  {
    feature: 'Diagnóstico Curricular Instantáneo y asistente de escritura',
    free: 'Ilimitado',
    plus: 'Ilimitado',
    coach: 'Ilimitado',
    pro: 'Ilimitado',
  },
  {
    feature: 'Planificador en la nube (PDF horizontal y Excel)',
    free: 'Incluido',
    plus: 'Incluido + IA',
    coach: 'Sesiones deportivas',
    pro: 'Incluido + IA avanzada',
  },
  {
    feature: 'Importación masiva Excel/CSV e Informes individuales PDF',
    free: 'Incluido',
    plus: 'Incluido',
    coach: 'Clientes y planteles',
    pro: 'Incluido',
  },
  {
    feature: 'Roles disponibles',
    free: 'Docente · Estudiante',
    plus: 'Docente · Estudiante',
    coach: 'Entrenador · Docente',
    pro: 'Docente · Estudiante · Entrenador',
  },
  {
    feature: 'Libro de notas 1,0 a 7,0, horarios e indicadores automáticos',
    free: 'No incluido',
    plus: 'Cursos ilimitados',
    coach: 'Planteles y asistencia',
    pro: 'Cursos + comparativa global',
  },
  {
    feature: 'Calendario con alertas, sesiones y recordatorios',
    free: 'No incluido',
    plus: 'Académico',
    coach: 'Deportivo y microciclos',
    pro: 'Académico + microciclos',
  },
  {
    feature: 'Salas colaborativas en vivo con chat, versiones y comentarios',
    free: 'No incluido',
    plus: 'Incluido',
    coach: 'No incluido',
    pro: 'Incluido',
  },
  {
    feature: 'Asistente Pedagógico IA (Revisión MINEDUC, Sugerencias y Corrector)',
    free: 'No incluido',
    plus: 'Cuota mensual Plus',
    coach: 'Sin IA (plan deportivo)',
    pro: 'Cuota ampliada + Pulso Rápido',
  },
  {
    feature: 'Modo Entrenador (RPE, cargas, registro de clientes y academias)',
    free: 'No incluido',
    plus: 'No incluido',
    coach: 'Incluido completo',
    pro: 'Incluido completo',
  },
  {
    feature: 'Modo Clase en Cancha (cronómetro bloques, Tabata con silbato y asistencia)',
    free: 'No incluido',
    plus: 'No incluido',
    coach: 'Incluido completo',
    pro: 'Incluido completo',
  },
  {
    feature: 'Batería de Pruebas Físicas en terreno (Navette, 50m, Salto, evolución)',
    free: 'No incluido',
    plus: 'No incluido',
    coach: 'Incluido completo',
    pro: 'Incluido completo',
  },
  {
    feature: 'Mapa Automático de Cobertura Curricular MINEDUC por nivel y eje',
    free: 'No incluido',
    plus: 'No incluido',
    coach: 'No incluido',
    pro: 'Exclusivo PRO',
  },
];

function getOrderStatusMeta(status: PaymentOrderStatus): {
  label: string;
  className: string;
} {
  switch (status) {
    case 'paid':
      return { label: 'Pagado y activo', className: 'text-[#1A6B40]' };
    case 'awaiting_review':
      return { label: 'En revisión', className: 'text-[#9A6700]' };
    case 'rejected':
      return { label: 'Rechazado', className: 'text-[#B84A47]' };
    case 'cancelled':
      return { label: 'Cancelado', className: 'text-[#6B7280]' };
    case 'refunded':
      return { label: 'Reembolsado', className: 'text-[#6B7280]' };
    default:
      return { label: 'Pendiente', className: 'text-[#503BB0]' };
  }
}

export const PlansView: React.FC<PlansViewProps> = ({
  currentUser,
  currentTier,
  roleMode,
  isAdmin,
  onSelectRole,
  onGoToPlanner,
  onOpenAdminPanel,
  onUserTierUpdated,
}) => {
  const canUseCoach = getPlanCapabilities(currentTier).canUseCoachMode || isAdmin;
  const personalizedOffer = getPersonalizedOfferCopy(currentUser?.personalizedOffer ?? null);

  const [codeInput, setCodeInput] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [redeemSuccess, setRedeemSuccess] = useState<string | null>(null);
  const [redeemError, setRedeemError] = useState<string | null>(null);
  const [benefits, setBenefits] = useState<UserRedeemedBenefit[]>([]);

  // Payment config, orders, billing cycle and checkout modal state
  const [billingCycle, setBillingCycle] = useState<PaymentBillingCycle>('monthly');
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfigResponse | null>(null);
  const [orders, setOrders] = useState<PaymentOrderSummary[]>([]);
  const [checkoutTier, setCheckoutTier] = useState<PaidSubscriptionTier | null>(null);
  const [checkoutMethod, setCheckoutMethod] = useState<'mercadopago' | 'bank_transfer'>('mercadopago');
  const [transferNote, setTransferNote] = useState('');
  const [submittingPayment, setSubmittingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [paymentBanner, setPaymentBanner] = useState<{
    kind: 'success' | 'info' | 'error';
    text: string;
  } | null>(null);
  const [verifyingOrderId, setVerifyingOrderId] = useState<string | null>(null);
  const [confirmingCancelSub, setConfirmingCancelSub] = useState(false);
  const [cancellingSub, setCancellingSub] = useState(false);

  const loadPaymentData = useCallback(async () => {
    try {
      const [cfg, myOrders] = await Promise.all([
        fetchPaymentConfig(),
        fetchMyPaymentOrders(),
      ]);
      setPaymentConfig(cfg);
      setOrders(myOrders);
      if (!cfg.mercadopagoEnabled) {
        setCheckoutMethod('bank_transfer');
      }
    } catch {
      // Non-blocking if initial load fails
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchMyRedeemedBenefits()
      .then((list) => {
        if (active) setBenefits(list);
      })
      .catch(() => {});
    void loadPaymentData();
    return () => {
      active = false;
    };
  }, [loadPaymentData]);

  // Verify returning Mercado Pago recurring subscription redirects automatically
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const orderId = params.get('order_id');
    const preapprovalId = params.get('preapproval_id') || undefined;
    const paymentId = params.get('payment_id') || params.get('collection_id') || undefined;
    if (!orderId) return;

    let cancelled = false;
    setVerifyingOrderId(orderId);
    verifyPaymentOrder({ orderId, preapprovalId, paymentId })
      .then((res) => {
        if (cancelled) return;
        setOrders((prev) => [res.order, ...prev.filter((o) => o.id !== res.order.id)]);
        if (res.order.status === 'paid') {
          onUserTierUpdated?.(res.user);
          setPaymentBanner({ kind: 'success', text: res.message });
        } else if (res.order.status === 'rejected' || res.order.status === 'cancelled') {
          setPaymentBanner({ kind: 'error', text: res.message });
        } else {
          setPaymentBanner({ kind: 'info', text: res.message });
        }
        window.history.replaceState({}, '', window.location.pathname);
      })
      .catch((err) => {
        if (cancelled) return;
        setPaymentBanner({
          kind: 'error',
          text: err instanceof Error ? err.message : 'No se pudo verificar el estado de la suscripción.',
        });
      })
      .finally(() => {
        if (!cancelled) setVerifyingOrderId(null);
      });

    return () => {
      cancelled = true;
    };
  }, [onUserTierUpdated]);

  useEffect(() => {
    if (!checkoutTier) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submittingPayment) setCheckoutTier(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [checkoutTier, submittingPayment]);

  const openCheckoutForTier = (tier: PaidSubscriptionTier) => {
    setPaymentError(null);
    setTransferNote('');
    setCheckoutMethod(paymentConfig?.mercadopagoEnabled ? 'mercadopago' : 'bank_transfer');
    setCheckoutTier(tier);
  };

  const handleOnlineCheckout = async () => {
    if (!checkoutTier) return;
    setSubmittingPayment(true);
    setPaymentError(null);
    try {
      const res = await createOnlineCheckout(checkoutTier, billingCycle);
      setOrders((prev) => [res.order, ...prev.filter((o) => o.id !== res.order.id)]);
      if (res.checkoutUrl && res.checkoutUrl.startsWith('https://')) {
        window.location.assign(res.checkoutUrl);
      }
    } catch (err) {
      setPaymentError(
        err instanceof Error ? err.message : 'No se pudo iniciar el pago online.'
      );
    } finally {
      setSubmittingPayment(false);
    }
  };

  const handleBankTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkoutTier) return;
    setSubmittingPayment(true);
    setPaymentError(null);
    try {
      const res = await createBankTransferRequest({
        targetTier: checkoutTier,
        billingCycle,
        referenceNote: transferNote,
      });
      setOrders((prev) => [res.order, ...prev.filter((o) => o.id !== res.order.id)]);
      setPaymentBanner({ kind: 'success', text: res.message });
      setCheckoutTier(null);
      setTransferNote('');
    } catch (err) {
      setPaymentError(
        err instanceof Error ? err.message : 'No se pudo registrar la solicitud de transferencia.'
      );
    } finally {
      setSubmittingPayment(false);
    }
  };

  const handleVerifyOrder = async (orderId: string) => {
    setVerifyingOrderId(orderId);
    setPaymentBanner(null);
    try {
      const res = await verifyPaymentOrder({ orderId });
      setOrders((prev) => prev.map((o) => (o.id === res.order.id ? res.order : o)));
      if (res.order.status === 'paid') {
        onUserTierUpdated?.(res.user);
        setPaymentBanner({ kind: 'success', text: res.message });
      } else {
        setPaymentBanner({ kind: 'info', text: res.message });
      }
    } catch (err) {
      setPaymentBanner({
        kind: 'error',
        text: err instanceof Error ? err.message : 'No se pudo consultar el estado de la suscripción.',
      });
    } finally {
      setVerifyingOrderId(null);
    }
  };

  const handleCancelMonthlySubscription = async () => {
    setCancellingSub(true);
    setPaymentBanner(null);
    try {
      const res = await cancelMonthlySubscription();
      onUserTierUpdated?.(res.user);
      setConfirmingCancelSub(false);
      setPaymentBanner({ kind: 'info', text: res.message });
    } catch (err) {
      setPaymentBanner({
        kind: 'error',
        text: err instanceof Error ? err.message : 'No se pudo cancelar la renovación automática.',
      });
    } finally {
      setCancellingSub(false);
    }
  };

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
        'Planificador en la nube con PDF horizontal MINEDUC y Excel',
        'Diagnóstico Curricular Instantáneo y asistente de escritura',
        'Importación masiva Excel/CSV e Informes PDF individuales',
        'Feed público, comunidad, perfil público y Buscador de OA',
      ],
    },
    {
      tier: 'plus',
      surface: 'bg-[#9884F4] text-white',
      bullets: [
        'Todo lo de Base Gratis',
        'Libro de notas 1,0–7,0, horarios e indicadores automáticos',
        'Calendario académico con recordatorios',
        'Asistente Pedagógico IA: Revisar, Sugerir y Corregir',
        'Salas colaborativas en vivo con chat y versiones',
      ],
    },
    {
      tier: 'coach',
      surface: 'bg-[#E8EE63] text-[#111214]',
      bullets: [
        'Modo Entrenador completo (clientes, academias y carga RPE)',
        'Modo Clase en Cancha (cronómetro, Tabata con silbato y asistencia)',
        'Batería de Pruebas Físicas en terreno y seguimiento de evolución',
        'Calendario deportivo, importación Excel e informes PDF por alumno',
        'Sin funciones de IA escolar (pensado para entrenadores independientes)',
      ],
    },
    {
      tier: 'pro',
      surface: 'bg-[#111214] text-white',
      bullets: [
        'Todo lo de Plan Plus + Todo lo de Plan Entrenador',
        'Cuota IA ampliada (x3) + Pulso Pedagógico Rápido',
        'Mapa Automático de Cobertura Curricular MINEDUC por nivel y eje',
        'Libro de notas + comparativa global de cursos y planteles',
        'Soporte prioritario durante toda la Beta cerrada',
      ],
    },
  ];

  const activeModalQuote = checkoutTier
    ? (() => {
        const bestDiscount = getBestActiveDiscountForTier(benefits, checkoutTier);
        return computeCheckoutQuote({
          targetTier: checkoutTier,
          billingCycle,
          promoDiscountPercent: bestDiscount?.discountPercent ?? 0,
          promoDiscountCode: bestDiscount?.code ?? null,
        });
      })()
    : null;
  const isAnnual = billingCycle === 'annual';

  return (
    <div className="space-y-8" data-testid="plans-view">
      {/* Header & Active Role Selector */}
      <section className="flex flex-col gap-4 rounded-[30px] bg-[#F6F7F9] p-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1.5">
          <p className="font-mono text-xs text-[#503BB0] font-semibold">
            BETA CERRADA · Plus $2.490 · Entrenador $2.990 (3 meses) · Pro $4.990 / mes
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111214]">
            Tu plan actual: {PLAN_CATALOG[currentTier].label}
          </h2>
          {currentTier !== 'free' &&
            (currentUser?.subscriptionAutoRenew || currentUser?.subscriptionRenewsAt) && (
              <div
                data-testid="active-subscription-summary"
                className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-1 text-xs text-[#525866]"
              >
                {currentUser.subscriptionAutoRenew ? (
                  <>
                    <span className="font-medium text-[#1A6B40]">
                      Cobro mensual automático activo
                    </span>
                    {currentUser.subscriptionRenewsAt && (
                      <span className="font-mono text-[11px] text-[#525866]">
                        · Próxima renovación: {formatShortDateEs(currentUser.subscriptionRenewsAt)}
                      </span>
                    )}
                    {confirmingCancelSub ? (
                      <span className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={cancellingSub}
                          onClick={() => void handleCancelMonthlySubscription()}
                          className="rounded-full bg-[#B84A47] px-3 py-1 text-[11px] font-bold text-white hover:bg-[#9E3C3A] disabled:opacity-60"
                        >
                          {cancellingSub ? 'Cancelando...' : 'Confirmar cancelación'}
                        </button>
                        <button
                          type="button"
                          disabled={cancellingSub}
                          onClick={() => setConfirmingCancelSub(false)}
                          className="rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#525866] hover:text-[#111214]"
                        >
                          Mantener
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        data-testid="cancel-monthly-subscription-btn"
                        onClick={() => setConfirmingCancelSub(true)}
                        className="font-semibold text-[#B84A47] underline underline-offset-2 hover:text-[#9E3C3A]"
                      >
                        Cancelar renovación
                      </button>
                    )}
                  </>
                ) : currentUser.subscriptionStatus === 'cancelled' &&
                  currentUser.subscriptionRenewsAt ? (
                  <span className="font-mono text-[11px] text-[#9A6700]">
                    Renovación cancelada · Tu plan sigue activo hasta{' '}
                    {formatShortDateEs(currentUser.subscriptionRenewsAt)}
                  </span>
                ) : currentUser.subscriptionRenewsAt ? (
                  <span className="font-mono text-[11px] text-[#525866]">
                    Plan vigente hasta {formatShortDateEs(currentUser.subscriptionRenewsAt)}
                  </span>
                ) : null}
              </div>
            )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'docente', label: 'Docente', icon: Users, locked: false },
              { id: 'estudiante', label: 'Estudiante', icon: GraduationCap, locked: false },
              { id: 'entrenador', label: canUseCoach ? 'Entrenador' : 'Entrenador (Plan)', icon: Dumbbell, locked: !canUseCoach },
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

      {/* Personalized Beta Offer Banner (e.g. Coach 3 months @ $2.990) */}
      {personalizedOffer && currentTier === 'free' && (
        <section
          data-testid="personalized-offer-banner"
          className="flex flex-col gap-4 rounded-[28px] bg-[#111214] p-6 text-white sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="space-y-1.5 max-w-2xl">
            <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#E8EE63]">
              <Dumbbell className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{personalizedOffer.badge} · Para tu perfil</span>
            </p>
            <h3 className="font-display text-lg sm:text-xl font-bold">
              {personalizedOffer.title}
            </h3>
            <p className="text-xs leading-relaxed text-white/80">
              {personalizedOffer.description}
            </p>
          </div>
          {personalizedOffer.targetTier && (
            <button
              type="button"
              data-testid="activate-personalized-coach-offer"
              onClick={() => {
                setBillingCycle('monthly');
                if (personalizedOffer.targetTier) {
                  openCheckoutForTier(personalizedOffer.targetTier);
                }
              }}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-full bg-[#E8EE63] px-5 py-2.5 text-xs font-bold text-[#111214] hover:bg-[#dfe651] whitespace-nowrap"
            >
              <span>{personalizedOffer.ctaLabel}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </section>
      )}

      {paymentBanner && (
        <div
          role={paymentBanner.kind === 'error' ? 'alert' : 'status'}
          data-testid="payment-status-banner"
          className={`flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs font-semibold ${
            paymentBanner.kind === 'success'
              ? 'bg-[#DCF9E6] text-[#1A6B40]'
              : paymentBanner.kind === 'error'
              ? 'bg-[#FCEEEC] text-[#B84A47]'
              : 'bg-[#F4F5F7] text-[#111214]'
          }`}
        >
          <span>{paymentBanner.text}</span>
          <button
            type="button"
            aria-label="Cerrar aviso de pago"
            onClick={() => setPaymentBanner(null)}
            className="rounded-lg p-1 hover:bg-black/5"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Billing Cycle Toggle (Monthly vs Annual 2 months free) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-1 rounded-full bg-[#F4F5F7] p-1"
          role="group"
          aria-label="Frecuencia de facturación"
        >
          <button
            type="button"
            data-testid="billing-cycle-monthly"
            onClick={() => setBillingCycle('monthly')}
            className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
              billingCycle === 'monthly'
                ? 'bg-[#111214] text-white'
                : 'text-[#525866] hover:text-[#111214]'
            }`}
          >
            Mensual
          </button>
          <button
            type="button"
            data-testid="billing-cycle-annual"
            onClick={() => setBillingCycle('annual')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
              billingCycle === 'annual'
                ? 'bg-[#111214] text-[#E8EE63]'
                : 'text-[#525866] hover:text-[#111214]'
            }`}
          >
            <span>Anual</span>
            <span className="font-mono text-[10px] opacity-90">· 2 meses gratis</span>
          </button>
        </div>
        <p className="text-xs text-[#6B7280]">
          {isAnnual
            ? 'Plan anual: pagas 10 meses y disfrutas los 12 meses completos.'
            : 'Precios especiales de lanzamiento en pesos chilenos (CLP).'}
        </p>
      </div>

      {/* 4 Tier Cards with Beta Pricing + Real Checkout CTA */}
      <section aria-label="Planes disponibles" className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => {
          const info = PLAN_CATALOG[card.tier];
          const isCurrent = currentTier === card.tier;
          const isYellowCard = card.tier === 'coach';
          const isLightCard = card.tier === 'free' || isYellowCard;
          const isPaid = card.tier !== 'free';
          const paidTier = isPaid ? (card.tier as PaidSubscriptionTier) : null;
          const canUpgrade = paidTier ? canTierUpgradeTo(currentTier, paidTier) : false;
          const activeDiscount = paidTier
            ? getBestActiveDiscountForTier(benefits, paidTier)
            : null;
          const quote = paidTier
            ? computeCheckoutQuote({
                targetTier: paidTier,
                billingCycle,
                promoDiscountPercent: activeDiscount?.discountPercent ?? 0,
                promoDiscountCode: activeDiscount?.code ?? null,
              })
            : null;
          const openTransferOrder = paidTier
            ? orders.find((o) => o.targetTier === paidTier && o.status === 'awaiting_review')
            : undefined;
          const isPersonalizedHighlight =
            card.tier === 'coach' &&
            currentUser?.personalizedOffer === 'coach_3m_2990' &&
            currentTier === 'free';

          return (
            <article
              key={card.tier}
              data-testid={`plan-card-${card.tier}`}
              className={`flex flex-col justify-between rounded-[30px] p-6 transition-transform ${card.surface} ${
                isCurrent
                  ? 'ring-2 ring-[#111214] ring-offset-2'
                  : isPersonalizedHighlight
                  ? 'ring-2 ring-[#111214] shadow-[0_14px_34px_rgba(17,18,20,0.12)]'
                  : ''
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                  <span
                    className={
                      isYellowCard
                        ? 'text-[#111214]/75 font-semibold'
                        : isLightCard
                        ? 'text-[#6B7280]'
                        : 'text-white/75'
                    }
                  >
                    {info.targetAudience}
                  </span>
                </div>

                <div className="mt-3 flex items-baseline justify-between gap-2">
                  <h3 className="font-display text-2xl font-bold">{info.label}</h3>
                  {isCurrent ? (
                    <span
                      className={`font-mono text-[11px] font-bold ${
                        card.tier === 'pro'
                          ? 'text-[#E8EE63]'
                          : isLightCard
                          ? 'text-[#111214]'
                          : 'text-white'
                      }`}
                    >
                      Plan activo
                    </span>
                  ) : quote ? (
                    <span
                      className={`font-mono text-[11px] font-bold ${
                        card.tier === 'pro'
                          ? 'text-[#E8EE63]'
                          : isYellowCard
                          ? 'text-[#111214]'
                          : 'text-white'
                      }`}
                    >
                      {isAnnual
                        ? 'Anual · 2 meses gratis'
                        : card.tier === 'coach'
                        ? '3 meses · -50%'
                        : activeDiscount?.discountPercent
                        ? `Beta + -${activeDiscount.discountPercent}%`
                        : `Beta · -${quote.launchDiscountPercent}%`}
                    </span>
                  ) : null}
                </div>

                <p
                  className={`mt-1 text-xs ${
                    isYellowCard
                      ? 'text-[#111214]/80'
                      : isLightCard
                      ? 'text-[#525866]'
                      : 'text-white/80'
                  }`}
                >
                  {info.tagline}
                </p>

                <div className="mt-5 space-y-1">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="font-display text-[28px] font-bold tabular-nums leading-tight">
                      {quote
                        ? isAnnual
                          ? `${formatExactCLP(quote.finalAmountCLP)} / año`
                          : formatCLP(quote.finalAmountCLP)
                        : info.monthlyPriceCLP}
                    </span>
                    {info.regularPriceCLP && quote && (
                      <span className="font-mono text-xs line-through opacity-65 tabular-nums">
                        {isAnnual
                          ? `${formatExactCLP(quote.launchMonthlyCLP * 12)} / año`
                          : activeDiscount?.discountPercent
                          ? formatExactCLP(info.monthlyPriceAmountCLP)
                          : info.regularPriceCLP}
                      </span>
                    )}
                  </div>
                  <p
                    className={`font-mono text-[11px] ${
                      isYellowCard
                        ? 'text-[#111214]/75'
                        : isLightCard
                        ? 'text-[#8E929B]'
                        : 'text-white/75'
                    }`}
                  >
                    {isPaid && quote
                      ? isAnnual
                        ? `Equivale a ${formatExactCLP(quote.effectiveMonthlyCLP)} / mes · Ahorras ${formatExactCLP(quote.annualSavingsCLP)} al año`
                        : card.tier === 'coach'
                        ? `Primeros 3 meses (regular ${info.regularPriceCLP})`
                        : activeDiscount?.discountPercent
                        ? `Cobro mensual · Código ${activeDiscount.code} (regular ${info.regularPriceCLP})`
                        : `Cobro mensual Beta (regular ${info.regularPriceCLP})`
                      : info.monthlyPriceUSD}
                  </p>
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
                      : isYellowCard
                      ? 'bg-[#111214] text-[#E8EE63]'
                      : isLightCard
                      ? 'bg-[#F4F5F7] text-[#111214]'
                      : 'bg-white text-[#111214]'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Plan {info.label} activo</span>
                </div>
              ) : paidTier && canUpgrade ? (
                openTransferOrder ? (
                  <div
                    className={`mt-7 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold ${
                      card.tier === 'pro'
                        ? 'bg-white/15 text-[#E8EE63]'
                        : isYellowCard
                        ? 'bg-[#111214]/15 text-[#111214]'
                        : 'bg-white/20 text-white'
                    }`}
                  >
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Transferencia en revisión ({openTransferOrder.externalReference})</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    data-testid={`checkout-plan-${paidTier}`}
                    onClick={() => openCheckoutForTier(paidTier)}
                    className={`mt-7 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 text-xs font-bold transition-colors whitespace-nowrap ${
                      card.tier === 'pro'
                        ? 'bg-[#E8EE63] text-[#111214] hover:bg-[#dfe651]'
                        : isYellowCard
                        ? 'bg-[#111214] text-[#E8EE63] hover:bg-[#24262C]'
                        : 'bg-white text-[#111214] hover:bg-[#F4F5F7]'
                    }`}
                  >
                    <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      Suscribirme · {formatExactCLP(quote?.finalAmountCLP ?? info.monthlyPriceAmountCLP)}{' '}
                      {isAnnual ? '/ año' : '/ mes'}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )
              ) : paidTier ? (
                <div
                  className={`mt-7 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold ${
                    card.tier === 'pro'
                      ? 'bg-white/10 text-white/80'
                      : isYellowCard
                      ? 'bg-[#111214]/10 text-[#111214]'
                      : 'bg-white/20 text-white'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {currentTier === 'coach' && card.tier === 'plus'
                      ? 'Enfocado en aula escolar'
                      : 'Incluido en tu Plan PRO'}
                  </span>
                </div>
              ) : (
                <div className="mt-7 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#F4F5F7] px-5 py-2.5 text-xs font-semibold text-[#525866]">
                  <span>Plan base gratuito</span>
                </div>
              )}
            </article>
          );
        })}
      </section>

      {/* Redeem a Code Card */}
      <section
        id="canjear"
        data-testid="redeem-code-section"
        className="rounded-[28px] border border-[#ECEEF2] bg-white p-6"
      >
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3.5 max-w-xl">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#E8EE63] text-[#111214]">
              <KeyRound className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <h3 className="font-display text-base font-bold text-[#111214]">
                Canjear un código o Key
              </h3>
              <p className="text-xs leading-relaxed text-[#525866]">
                ¿Recibiste una Key de administración? Ingrésala aquí para activar tu plan{' '}
                <strong className="text-[#111214]">Plus</strong>,{' '}
                <strong className="text-[#111214]">Entrenador</strong> o{' '}
                <strong className="text-[#111214]">Pro</strong>, o sumar un descuento sobre el valor Beta.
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
            <div className="flex flex-wrap items-center gap-4 text-xs text-[#525866]">
              {benefits.map((b) => (
                <span key={b.id} className="inline-flex items-center gap-1.5">
                  <Tag className="h-3.5 w-3.5 text-[#6F59DF]" aria-hidden="true" />
                  <span className="font-mono font-semibold text-[#111214]">{b.code}</span>
                  <span>
                    {b.kind === 'activate_plan'
                      ? `· Activó ${b.targetTier.toUpperCase()}${
                          b.durationMonths ? ` (${formatPromoDurationLabel(b.durationMonths)})` : ''
                        }`
                      : `· -${b.discountPercent}% en ${b.targetTier.toUpperCase()}`}
                  </span>
                </span>
              ))}
            </div>

            {isAdmin && onOpenAdminPanel && (
              <button
                type="button"
                onClick={onOpenAdminPanel}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#111214] px-4 py-1.5 text-xs font-bold text-[#E8EE63] hover:bg-[#24262C] shrink-0 whitespace-nowrap"
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Panel Admin (Pagos y Keys)</span>
              </button>
            )}
          </div>
        )}
      </section>

      {/* User's Payment Orders History */}
      {orders.length > 0 && (
        <section
          aria-label="Historial de pagos y solicitudes"
          data-testid="my-payment-orders"
          className="overflow-hidden rounded-[28px] border border-[#ECEEF2] bg-white"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F2F5] px-6 py-4">
            <h3 className="font-display text-base font-bold text-[#111214]">
              Mis pagos y solicitudes ({orders.length})
            </h3>
            <span className="text-xs text-[#6B7280]">
              Registro sincronizado en tu cuenta
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#F6F7F9] text-[#525866]">
                  <th className="py-3 pl-6 pr-4 font-semibold">Referencia</th>
                  <th className="py-3 px-4 font-semibold">Plan</th>
                  <th className="py-3 px-4 font-semibold">Medio</th>
                  <th className="py-3 px-4 font-semibold text-right">Monto</th>
                  <th className="py-3 px-4 font-semibold">Estado</th>
                  <th className="py-3 pl-4 pr-6 font-semibold text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F2F5]">
                {orders.map((order) => {
                  const statusMeta = getOrderStatusMeta(order.status);
                  return (
                    <tr key={order.id} className="hover:bg-[#FAFAFB]">
                      <td className="py-3.5 pl-6 pr-4">
                        <p className="font-mono font-semibold text-[#111214]">
                          {order.externalReference}
                        </p>
                        <p className="font-mono text-[11px] text-[#6B7280]">
                          {order.createdAt.slice(0, 10)}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-[#111214]">
                        Plan {order.targetTier.toUpperCase()}
                      </td>
                      <td className="py-3.5 px-4 text-[#525866]">
                        {order.provider === 'mercadopago'
                          ? order.billingMonths >= 12
                            ? 'Mercado Pago · Anual'
                            : 'Mercado Pago · Mensual'
                          : order.billingMonths >= 12
                          ? 'Transferencia · Anual'
                          : 'Transferencia · Mensual'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-[#111214] tabular-nums">
                        {formatExactCLP(order.finalAmountCLP)} {order.billingMonths >= 12 ? '/ año' : '/ mes'}
                      </td>
                      <td className={`py-3.5 px-4 font-semibold ${statusMeta.className}`}>
                        {statusMeta.label}
                      </td>
                      <td className="py-3.5 pl-4 pr-6 text-right">
                        {order.provider === 'mercadopago' && order.status === 'pending' ? (
                          <button
                            type="button"
                            disabled={verifyingOrderId === order.id}
                            onClick={() => void handleVerifyOrder(order.id)}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F5F7] px-3 py-1.5 text-[11px] font-semibold text-[#111214] hover:bg-[#E8EAEE] whitespace-nowrap"
                          >
                            {verifyingOrderId === order.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                            ) : (
                              <RefreshCw className="h-3 w-3" aria-hidden="true" />
                            )}
                            <span>Verificar</span>
                          </button>
                        ) : (
                          <span className="text-[11px] text-[#8E929B]">
                            {order.nextPaymentDate
                              ? `Próx. ${formatShortDateEs(order.nextPaymentDate)}`
                              : order.paidAt
                              ? order.paidAt.slice(0, 10)
                              : '—'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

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
            className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F5F7] px-4 py-2 text-xs font-semibold text-[#111214] hover:bg-[#E8EAEE] whitespace-nowrap"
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
                <th className="py-3.5 px-4 font-semibold">Base Gratis ($0)</th>
                <th className="py-3.5 px-4 font-semibold text-[#503BB0]">Plus ($2.490)</th>
                <th className="py-3.5 px-4 font-semibold text-[#5C5E12]">Entrenador ($2.990)</th>
                <th className="py-3.5 pl-4 pr-6 font-semibold text-[#111214]">Pro ($4.990)</th>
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
                  <td className="py-3.5 px-4 font-medium text-[#111214]">
                    {row.coach === 'No incluido' ? (
                      <span className="inline-flex items-center gap-1 text-[#9CA3AF]">
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        No
                      </span>
                    ) : (
                      row.coach
                    )}
                  </td>
                  <td className="py-3.5 pl-4 pr-6 font-semibold text-[#111214]">{row.pro}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Checkout Modal (Mercado Pago + Transferencia Bancaria) */}
      {checkoutTier && activeModalQuote && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111214]/55 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="checkout-modal-title"
          data-testid="plan-checkout-modal"
          onClick={() => {
            if (!submittingPayment) setCheckoutTier(null);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg overflow-hidden rounded-[28px] bg-white shadow-[0_28px_80px_rgba(17,18,20,0.28)]"
          >
            {/* Modal Header */}
            <div
              className={`flex items-start justify-between gap-3 px-6 py-5 ${
                checkoutTier === 'pro'
                  ? 'bg-[#111214] text-white'
                  : checkoutTier === 'coach'
                  ? 'bg-[#E8EE63] text-[#111214]'
                  : 'bg-[#9884F4] text-white'
              }`}
            >
              <div>
                <p className="font-mono text-[11px] opacity-80">
                  {isAnnual
                    ? 'Suscripción anual · 2 meses gratis incluidos'
                    : checkoutTier === 'coach'
                    ? 'Oferta Beta Entrenador · $2.990/mes durante tus primeros 3 meses'
                    : 'Suscripción mensual automática · Valor Beta cerrada'}
                </p>
                <h3 id="checkout-modal-title" className="mt-1 font-display text-xl font-bold">
                  Suscribirme a Plan{' '}
                  {checkoutTier === 'pro'
                    ? 'PRO'
                    : checkoutTier === 'coach'
                    ? 'ENTRENADOR'
                    : 'PLUS'}{' '}
                  ({isAnnual ? 'Anual' : 'Mensual'})
                </h3>
              </div>
              <button
                type="button"
                disabled={submittingPayment}
                aria-label="Cerrar ventana de pago"
                onClick={() => setCheckoutTier(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-black/15 hover:bg-black/25 transition-colors"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Price Breakdown */}
              <div className="space-y-2 border-b border-[#F1F2F5] pb-4 text-xs">
                <div className="flex items-center justify-between text-[#525866]">
                  <span>{isAnnual ? '12 meses a tarifa de lanzamiento' : 'Precio regular mensual'}</span>
                  <span className="font-mono line-through tabular-nums">
                    {isAnnual
                      ? `${formatExactCLP(activeModalQuote.launchMonthlyCLP * 12)} CLP`
                      : `${formatExactCLP(activeModalQuote.regularMonthlyCLP)} CLP / mes`}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#111214]">
                  <span>
                    {isAnnual
                      ? 'Descuento Plan Anual (2 meses gratis)'
                      : `Valor especial de lanzamiento (-${activeModalQuote.launchDiscountPercent}%)`}
                  </span>
                  <span className="font-mono font-semibold tabular-nums">
                    {isAnnual
                      ? `-${formatExactCLP(activeModalQuote.annualSavingsCLP)} CLP`
                      : `${formatExactCLP(activeModalQuote.launchMonthlyCLP)} CLP / mes`}
                  </span>
                </div>
                {activeModalQuote.promoDiscountPercent > 0 && (
                  <div className="flex items-center justify-between text-[#1A6B40] font-semibold">
                    <span>
                      Descuento código {activeModalQuote.promoDiscountCode} (-{activeModalQuote.promoDiscountPercent}%)
                    </span>
                    <span className="font-mono tabular-nums">
                      -{formatExactCLP(
                        (isAnnual
                          ? activeModalQuote.launchMonthlyCLP * 10
                          : activeModalQuote.launchMonthlyCLP) - activeModalQuote.finalAmountCLP
                      )}{' '}
                      CLP
                    </span>
                  </div>
                )}
                <div className="flex items-baseline justify-between pt-2 border-t border-[#F1F2F5]">
                  <div>
                    <span className="font-display text-sm font-bold text-[#111214]">
                      {isAnnual ? 'Cobro anual' : 'Cobro mensual'}
                    </span>
                    <p className="text-[11px] text-[#6B7280]">
                      {isAnnual
                        ? `12 meses de acceso · Equivale a ${formatExactCLP(activeModalQuote.effectiveMonthlyCLP)} / mes`
                        : 'Renovación cada 1 mes · Cancelable cuando quieras'}
                    </p>
                  </div>
                  <span
                    data-testid="checkout-final-amount"
                    className="font-display text-2xl font-bold text-[#111214] tabular-nums"
                  >
                    {formatExactCLP(activeModalQuote.finalAmountCLP)} {isAnnual ? '/ año' : '/ mes'}
                  </span>
                </div>
              </div>

              {/* Payment Method Segmented Selector */}
              <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[#F4F5F7] p-1">
                <button
                  type="button"
                  data-testid="payment-method-mercadopago"
                  onClick={() => {
                    setCheckoutMethod('mercadopago');
                    setPaymentError(null);
                  }}
                  className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    checkoutMethod === 'mercadopago'
                      ? 'bg-[#111214] text-white'
                      : 'text-[#525866] hover:text-[#111214]'
                  }`}
                >
                  <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isAnnual ? 'Mercado Pago anual' : 'Mercado Pago mensual'}</span>
                </button>
                <button
                  type="button"
                  data-testid="payment-method-transfer"
                  onClick={() => {
                    setCheckoutMethod('bank_transfer');
                    setPaymentError(null);
                  }}
                  className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    checkoutMethod === 'bank_transfer'
                      ? 'bg-[#111214] text-white'
                      : 'text-[#525866] hover:text-[#111214]'
                  }`}
                >
                  <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isAnnual ? 'Transferencia (1 año)' : 'Transferencia (1 mes)'}</span>
                </button>
              </div>

              {paymentError && (
                <div
                  role="alert"
                  className="rounded-2xl bg-[#FCEEEC] px-4 py-3 text-xs font-semibold text-[#B84A47]"
                >
                  {paymentError}
                </div>
              )}

              {checkoutMethod === 'mercadopago' ? (
                <div className="space-y-4">
                  <p className="text-xs leading-relaxed text-[#525866]">
                    Autoriza el cobro {isAnnual ? 'anual automático' : 'mensual automático'} de{' '}
                    <strong className="text-[#111214]">
                      {formatExactCLP(activeModalQuote.finalAmountCLP)} CLP {isAnnual ? '/ año' : '/ mes'}
                    </strong>{' '}
                    en Mercado Pago Chile. Al aprobarse, tu plan se activa de inmediato y podrás cancelar la renovación en cualquier momento desde esta pantalla.
                  </p>

                  {paymentConfig && !paymentConfig.mercadopagoEnabled ? (
                    <div className="rounded-2xl bg-[#F6F7F9] p-4 space-y-2 text-xs text-[#525866]">
                      <p className="font-semibold text-[#111214]">
                        Suscripción automática pendiente de conectar credenciales
                      </p>
                      <p className="leading-relaxed">
                        {isAdmin
                          ? 'Para activar las suscripciones en Mercado Pago Chile, agrega MERCADOPAGO_ACCESS_TOKEN en los secretos del servidor y activa los eventos de Planes y suscripciones en Webhooks.'
                          : 'El cobro automático con tarjeta estará disponible muy pronto. Mientras tanto, puedes usar la pestaña Transferencia o canjear una Key.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => setCheckoutMethod('bank_transfer')}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#111214] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#24262C]"
                      >
                        <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Cambiar a Transferencia</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={submittingPayment}
                      data-testid="mercadopago-pay-submit"
                      onClick={() => void handleOnlineCheckout()}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#111214] px-5 py-2.5 text-xs font-bold text-[#E8EE63] hover:bg-[#24262C] disabled:opacity-60"
                    >
                      {submittingPayment ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <CreditCard className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>
                        Suscribirme · {formatExactCLP(activeModalQuote.finalAmountCLP)}{' '}
                        {isAnnual ? '/ año' : '/ mes'} en Mercado Pago
                      </span>
                    </button>
                  )}
                </div>
              ) : (
                <form onSubmit={(e) => void handleBankTransferSubmit(e)} className="space-y-4">
                  <div className="rounded-2xl bg-[#F6F7F9] p-4 space-y-1.5 text-xs text-[#525866]">
                    <p className="font-semibold text-[#111214]">
                      {isAnnual
                        ? 'Activación anual (12 meses) mediante transferencia bancaria'
                        : 'Activación mensual (30 días) mediante transferencia bancaria'}
                    </p>
                    {paymentConfig?.bankInstructions ? (
                      <p className="whitespace-pre-line leading-relaxed text-[#111214]">
                        {paymentConfig.bankInstructions}
                      </p>
                    ) : (
                      <p className="leading-relaxed">
                        Registra tu transferencia {isAnnual ? 'anual' : 'mensual'} por{' '}
                        <strong className="text-[#111214]">
                          {formatExactCLP(activeModalQuote.finalAmountCLP)} CLP
                        </strong>
                        . Administración validará el comprobante y activará tu plan por{' '}
                        {isAnnual ? '12 meses completos' : '1 mes completo'}.
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="transfer-reference-input"
                      className="mb-1.5 block text-xs font-semibold text-[#111214]"
                    >
                      Número de comprobante, banco o nota (opcional)
                    </label>
                    <input
                      id="transfer-reference-input"
                      data-testid="transfer-reference-input"
                      type="text"
                      value={transferNote}
                      onChange={(e) => setTransferNote(e.target.value)}
                      placeholder="Ej. BancoEstado · Folio #48210"
                      maxLength={180}
                      className="min-h-[42px] w-full rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] px-4 py-2 text-xs text-[#111214] placeholder:text-[#9CA3AF] focus:border-[#111214] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submittingPayment}
                    data-testid="transfer-submit-btn"
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#111214] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#24262C] disabled:opacity-60"
                  >
                    {submittingPayment ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Check className="h-4 w-4 text-[#E8EE63]" aria-hidden="true" />
                    )}
                    <span>
                      Registrar solicitud {isAnnual ? 'anual' : 'mensual'} ({formatExactCLP(activeModalQuote.finalAmountCLP)} CLP)
                    </span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
