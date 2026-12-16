import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Bug,
  CalendarClock,
  Check,
  Copy,
  CreditCard,
  Database,
  ExternalLink,
  KeyRound,
  Lightbulb,
  Loader2,
  MessageSquareText,
  Pause,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  UserX,
  Users,
  X,
} from 'lucide-react';
import type {
  AdminMetricsResponse,
  AdminPromoCode,
  AdminUserSummary,
  PaidSubscriptionTier,
  PaymentOrderStatus,
  PaymentOrderSummary,
  PromoCodeKind,
  SubscriptionTier,
  UserFeedbackItem,
  UserFeedbackStatus,
  UserRoleMode,
} from '../types';
import {
  cleanupAdminTestUsers,
  deleteAdminUser,
  fetchAdminUsers,
  patchAdminUser,
} from '../services/authClient';
import {
  createAdminPromoCode,
  deleteAdminPromoCode,
  fetchAdminPromoCodes,
  toggleAdminPromoCode,
} from '../services/codesClient';
import {
  fetchAdminPaymentOrders,
  resolveAdminPaymentOrder,
} from '../services/paymentsClient';
import {
  deleteAdminFeedback,
  fetchAdminFeedback,
  updateAdminFeedback,
} from '../services/feedbackClient';
import { fetchAdminMetrics } from '../services/workspaceCloudClient';
import { isTestAccountEmail } from '../utils/authValidation';
import { formatExactCLP, formatShortDateEs } from '../utils/paymentLogic';
import { formatPromoDurationLabel } from '../utils/promoCodeLogic';
import { FEEDBACK_STATUS_LABELS } from '../utils/feedbackLogic';
import { publicProfilePath } from '../utils/routingAndOnboarding';

interface AdminUsersViewProps {
  currentUserId?: string;
  onSelfUpdated?: (updates: { subscriptionTier: SubscriptionTier; roleMode: UserRoleMode }) => void;
}

function getPaymentStatusDisplay(status: PaymentOrderStatus): {
  label: string;
  className: string;
} {
  switch (status) {
    case 'paid':
      return { label: 'Pagado', className: 'text-[#1A6B40]' };
    case 'awaiting_review':
      return { label: 'Por aprobar', className: 'text-[#9A6700]' };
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

export const AdminUsersView: React.FC<AdminUsersViewProps> = ({
  currentUserId,
  onSelfUpdated,
}) => {
  const [section, setSection] = useState<'users' | 'payments' | 'keys' | 'feedback' | 'metrics'>('users');
  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [codes, setCodes] = useState<AdminPromoCode[]>([]);
  const [paymentOrders, setPaymentOrders] = useState<PaymentOrderSummary[]>([]);
  const [feedbackItems, setFeedbackItems] = useState<UserFeedbackItem[]>([]);
  const [feedbackFilter, setFeedbackFilter] = useState<'all' | 'error' | 'sugerencia' | 'nuevo'>('all');
  const [feedbackNoteDrafts, setFeedbackNoteDrafts] = useState<Record<string, string>>({});
  const [busyFeedbackId, setBusyFeedbackId] = useState<string | null>(null);
  const [metrics, setMetrics] = useState<AdminMetricsResponse | null>(null);
  const [mercadopagoEnabled, setMercadopagoEnabled] = useState(false);
  const [storageEngine, setStorageEngine] = useState<'turso' | 'local-sqlite'>('turso');
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null);
  const [cleaningTests, setCleaningTests] = useState(false);
  const [busyPaymentId, setBusyPaymentId] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Key generator form state
  const [kind, setKind] = useState<PromoCodeKind>('activate_plan');
  const [targetTier, setTargetTier] = useState<PaidSubscriptionTier>('plus');
  const [discountPercent, setDiscountPercent] = useState<number>(30);
  const [durationMonths, setDurationMonths] = useState<number | null>(1);
  const [maxUses, setMaxUses] = useState<number>(1);
  const [expiresAt, setExpiresAt] = useState<string>('');
  const [customCode, setCustomCode] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [creatingKey, setCreatingKey] = useState(false);
  const [lastCreatedKey, setLastCreatedKey] = useState<AdminPromoCode | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [busyCodeId, setBusyCodeId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [usersData, codesData, paymentsData, feedbackData, metricsData] = await Promise.all([
        fetchAdminUsers(),
        fetchAdminPromoCodes(),
        fetchAdminPaymentOrders(),
        fetchAdminFeedback().catch(() => []),
        fetchAdminMetrics().catch(() => null),
      ]);
      setUsers(usersData.users);
      setStorageEngine(usersData.storageEngine);
      setCodes(codesData);
      setPaymentOrders(paymentsData.orders);
      setMercadopagoEnabled(paymentsData.mercadopagoEnabled);
      setFeedbackItems(feedbackData);
      setFeedbackNoteDrafts(
        Object.fromEntries(feedbackData.map((f) => [f.id, f.adminNote || '']))
      );
      if (metricsData) setMetrics(metricsData);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudieron cargar los datos de administración.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleUpdateUser = async (
    userId: string,
    updates: { subscriptionTier?: SubscriptionTier; roleMode?: UserRoleMode }
  ) => {
    setSavingId(userId);
    setError(null);
    try {
      const res = await patchAdminUser(userId, updates);
      setUsers((prev) =>
        prev.map((u) =>
          u.id === userId
            ? { ...u, subscriptionTier: res.subscriptionTier, roleMode: res.roleMode }
            : u
        )
      );
      if (currentUserId && userId === currentUserId) {
        onSelfUpdated?.({ subscriptionTier: res.subscriptionTier, roleMode: res.roleMode });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al actualizar el usuario.');
    } finally {
      setSavingId(null);
    }
  };

  const handleDeleteUser = async (userId: string, email: string) => {
    setDeletingUserId(userId);
    setError(null);
    setStatusNotice(null);
    try {
      await deleteAdminUser(userId);
      setUsers((prev) => prev.filter((u) => u.id !== userId));
      setPaymentOrders((prev) => prev.filter((p) => p.userId !== userId));
      setConfirmDeleteUserId(null);
      setStatusNotice(`Cuenta ${email} eliminada permanentemente.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar la cuenta.');
    } finally {
      setDeletingUserId(null);
    }
  };

  const handleCleanupTestUsers = async () => {
    setCleaningTests(true);
    setError(null);
    setStatusNotice(null);
    try {
      const res = await cleanupAdminTestUsers();
      if (res.deletedCount > 0) {
        const deletedSet = new Set(res.deletedEmails.map((e) => e.toLowerCase()));
        setUsers((prev) => prev.filter((u) => !deletedSet.has(u.email.toLowerCase())));
        setStatusNotice(
          `Se eliminaron ${res.deletedCount} cuenta(s) de prueba: ${res.deletedEmails.join(', ')}.`
        );
      } else {
        setStatusNotice('No se encontraron cuentas de prueba pendientes en la base de datos.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo ejecutar la limpieza.');
    } finally {
      setCleaningTests(false);
    }
  };

  const handleResolvePayment = async (orderId: string, action: 'approve' | 'reject') => {
    setBusyPaymentId(orderId);
    setError(null);
    setStatusNotice(null);
    try {
      const res = await resolveAdminPaymentOrder(orderId, action);
      setPaymentOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
      if (action === 'approve') {
        setUsers((prev) =>
          prev.map((u) =>
            u.id === res.order.userId
              ? { ...u, subscriptionTier: res.order.targetTier }
              : u
          )
        );
      }
      setStatusNotice(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar el pago.');
    } finally {
      setBusyPaymentId(null);
    }
  };

  const handleGenerateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingKey(true);
    setError(null);
    try {
      const created = await createAdminPromoCode({
        kind,
        targetTier,
        discountPercent: kind === 'discount' ? discountPercent : undefined,
        durationMonths: kind === 'activate_plan' ? durationMonths : null,
        maxUses,
        expiresAt: expiresAt.trim() || undefined,
        customCode: customCode.trim() || undefined,
        note: note.trim() || undefined,
      });
      setCodes((prev) => [created, ...prev]);
      setLastCreatedKey(created);
      setCustomCode('');
      setNote('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo generar la key.');
    } finally {
      setCreatingKey(false);
    }
  };

  const handleUpdateFeedback = async (
    feedbackId: string,
    updates: { status?: UserFeedbackStatus; adminNote?: string }
  ) => {
    setBusyFeedbackId(feedbackId);
    setError(null);
    try {
      const updated = await updateAdminFeedback(feedbackId, updates);
      setFeedbackItems((prev) => prev.map((f) => (f.id === feedbackId ? updated : f)));
      setFeedbackNoteDrafts((prev) => ({ ...prev, [feedbackId]: updated.adminNote }));
      setStatusNotice('Estado del reporte actualizado correctamente.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar el reporte.');
    } finally {
      setBusyFeedbackId(null);
    }
  };

  const handleDeleteFeedback = async (feedbackId: string) => {
    setBusyFeedbackId(feedbackId);
    setError(null);
    try {
      await deleteAdminFeedback(feedbackId);
      setFeedbackItems((prev) => prev.filter((f) => f.id !== feedbackId));
      setStatusNotice('Reporte eliminado.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar el reporte.');
    } finally {
      setBusyFeedbackId(null);
    }
  };

  const handleCopyCode = async (codeText: string) => {
    try {
      await navigator.clipboard.writeText(codeText);
      setCopiedCode(codeText);
      window.setTimeout(() => setCopiedCode((cur) => (cur === codeText ? null : cur)), 2000);
    } catch {
      setCopiedCode(null);
    }
  };

  const handleToggleCode = async (item: AdminPromoCode) => {
    setBusyCodeId(item.id);
    setError(null);
    try {
      const res = await toggleAdminPromoCode(item.id, !item.isActive);
      setCodes((prev) =>
        prev.map((c) => (c.id === item.id ? { ...c, isActive: res.isActive } : c))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cambiar el estado de la key.');
    } finally {
      setBusyCodeId(null);
    }
  };

  const handleDeleteCode = async (codeId: string) => {
    setBusyCodeId(codeId);
    setError(null);
    try {
      await deleteAdminPromoCode(codeId);
      setCodes((prev) => prev.filter((c) => c.id !== codeId));
      if (lastCreatedKey?.id === codeId) setLastCreatedKey(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar la key.');
    } finally {
      setBusyCodeId(null);
    }
  };

  const detectedTestUsersCount = users.filter(
    (u) => u.systemRole !== 'admin' && isTestAccountEmail(u.email)
  ).length;
  const pendingReviewCount = paymentOrders.filter((o) => o.status === 'awaiting_review').length;
  const paidOrders = paymentOrders.filter((o) => o.status === 'paid');
  const totalRevenueCLP = paidOrders.reduce((acc, o) => acc + o.finalAmountCLP, 0);

  return (
    <div className="space-y-6" data-testid="admin-users-view">
      {/* Dark Admin Header */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-[28px] bg-[#111214] p-6 text-white">
        <div className="flex items-center gap-3.5">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E8EE63] text-[#111214]">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="font-mono text-[11px] font-semibold text-[#E8EE63]">
              Panel administrador · Cuentas, pagos y keys
            </p>
            <h2 className="font-display text-xl font-bold">
              Gestión comercial y usuarios registrados
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 font-mono text-xs text-white/80">
            <Database className="h-3.5 w-3.5 text-[#E8EE63]" aria-hidden="true" />
            <span>{storageEngine === 'turso' ? 'Turso Cloud' : 'SQLite local'}</span>
          </span>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20 whitespace-nowrap"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Actualizar</span>
          </button>
        </div>
      </section>

      {/* Section Switcher */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-full bg-[#F4F5F7] p-1 w-fit">
        <button
          type="button"
          onClick={() => setSection('users')}
          className={`inline-flex min-h-[38px] items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
            section === 'users'
              ? 'bg-[#111214] text-white'
              : 'text-[#525866] hover:text-[#111214]'
          }`}
        >
          <Users className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Cuentas ({users.length})</span>
        </button>
        <button
          type="button"
          data-testid="admin-payments-tab"
          onClick={() => setSection('payments')}
          className={`inline-flex min-h-[38px] items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
            section === 'payments'
              ? 'bg-[#111214] text-[#E8EE63]'
              : 'text-[#525866] hover:text-[#111214]'
          }`}
        >
          <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            Pagos ({paymentOrders.length}
            {pendingReviewCount > 0 ? ` · ${pendingReviewCount} por revisar` : ''})
          </span>
        </button>
        <button
          type="button"
          data-testid="admin-keys-tab"
          onClick={() => setSection('keys')}
          className={`inline-flex min-h-[38px] items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
            section === 'keys'
              ? 'bg-[#111214] text-[#E8EE63]'
              : 'text-[#525866] hover:text-[#111214]'
          }`}
        >
          <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Códigos y Keys ({codes.length})</span>
        </button>
        <button
          type="button"
          data-testid="admin-feedback-tab"
          onClick={() => setSection('feedback')}
          className={`inline-flex min-h-[38px] items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
            section === 'feedback'
              ? 'bg-[#111214] text-[#E8EE63]'
              : 'text-[#525866] hover:text-[#111214]'
          }`}
        >
          <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            Sugerencias y Errores ({feedbackItems.length}
            {feedbackItems.filter((f) => f.status === 'nuevo').length > 0
              ? ` · ${feedbackItems.filter((f) => f.status === 'nuevo').length} nuevos`
              : ''}
            )
          </span>
        </button>
        <button
          type="button"
          data-testid="admin-metrics-tab"
          onClick={() => setSection('metrics')}
          className={`inline-flex min-h-[38px] items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
            section === 'metrics'
              ? 'bg-[#111214] text-[#E8EE63]'
              : 'text-[#525866] hover:text-[#111214]'
          }`}
        >
          <Activity className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            Métricas y errores
            {metrics && metrics.recentErrors.length > 0 ? ` (${metrics.recentErrors.length})` : ''}
          </span>
        </button>
      </div>

      {statusNotice && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-2xl bg-[#DCF9E6] px-4 py-3 text-xs font-semibold text-[#1A6B40]"
        >
          <span>{statusNotice}</span>
          <button
            type="button"
            aria-label="Cerrar notificación"
            onClick={() => setStatusNotice(null)}
            className="rounded-lg p-1 hover:bg-black/5"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-2xl bg-[#FCEEEC] px-4 py-3 text-xs font-medium text-[#B84A47]">
          {error}
        </div>
      )}

      {section === 'users' ? (
        <section className="overflow-hidden rounded-[28px] border border-[#ECEEF2] bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F2F5] px-6 py-4">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#6B7280]" aria-hidden="true" />
              <h3 className="font-display text-sm font-bold text-[#111214]">
                Usuarios ({users.length})
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={cleaningTests}
                data-testid="cleanup-test-users-btn"
                onClick={() => void handleCleanupTestUsers()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#FCEEEC] px-3.5 py-1.5 text-xs font-semibold text-[#B84A47] hover:bg-[#FADFD9] disabled:opacity-60 whitespace-nowrap"
              >
                {cleaningTests ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  Limpiar cuentas de prueba
                  {detectedTestUsersCount > 0 ? ` (${detectedTestUsersCount})` : ''}
                </span>
              </button>
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-12 text-xs text-[#6B7280] gap-2">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Cargando cuentas...</span>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-[#F6F7F9] text-[#525866]">
                    <th className="py-3.5 pl-6 pr-4 font-semibold">Usuario</th>
                    <th className="py-3.5 px-4 font-semibold">Rol</th>
                    <th className="py-3.5 px-4 font-semibold">Plan</th>
                    <th className="py-3.5 px-4 font-semibold">Modo</th>
                    <th className="py-3.5 px-4 font-semibold text-right">Planificaciones</th>
                    <th className="py-3.5 pl-4 pr-6 font-semibold text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F2F5]">
                  {users.map((u) => {
                    const isConfirming = confirmDeleteUserId === u.id;
                    const isDeleting = deletingUserId === u.id;
                    return (
                      <tr key={u.id} className="hover:bg-[#FAFAFB]">
                        <td className="py-3.5 pl-6 pr-4">
                          <p className="font-semibold text-[#111214]">{u.name}</p>
                          <p className="font-mono text-[11px] text-[#6B7280]">{u.email}</p>
                          {u.handle && (
                            <Link
                              to={publicProfilePath(u.handle)}
                              className="mt-0.5 inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[#6F59DF] hover:underline"
                            >
                              <span>{u.handle}</span>
                              <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                            </Link>
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-medium text-[#525866]">
                          {u.systemRole === 'admin' ? (
                            <span className="font-semibold text-[#111214]">Admin</span>
                          ) : (
                            'Usuario'
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <select
                            aria-label={`Plan de ${u.email}`}
                            disabled={savingId === u.id}
                            value={u.subscriptionTier}
                            onChange={(e) =>
                              void handleUpdateUser(u.id, {
                                subscriptionTier: e.target.value as SubscriptionTier,
                              })
                            }
                            className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-1.5 text-xs font-semibold text-[#111214]"
                          >
                            <option value="free">Base Gratis</option>
                            <option value="plus">Plan PLUS</option>
                            <option value="coach">Plan ENTRENADOR</option>
                            <option value="pro">Plan PRO</option>
                          </select>
                          {u.subscriptionRenewsAt && u.subscriptionTier !== 'free' && (
                            <p className="mt-1 font-mono text-[10px] text-[#6B7280]">
                              {u.subscriptionAutoRenew ? 'Mensual auto · ' : 'Hasta '}
                              {formatShortDateEs(u.subscriptionRenewsAt)}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <select
                            aria-label={`Modo de ${u.email}`}
                            disabled={savingId === u.id}
                            value={u.roleMode}
                            onChange={(e) =>
                              void handleUpdateUser(u.id, {
                                roleMode: e.target.value as UserRoleMode,
                              })
                            }
                            className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-1.5 text-xs font-medium text-[#111214]"
                          >
                            <option value="docente">Docente</option>
                            <option value="estudiante">Estudiante</option>
                            {(u.subscriptionTier === 'pro' || u.subscriptionTier === 'coach') && (
                              <option value="entrenador">Entrenador</option>
                            )}
                          </select>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono font-semibold text-[#111214] tabular-nums">
                          {u.plansCount}
                        </td>
                        <td className="py-3.5 pl-4 pr-6 text-right">
                          {u.systemRole === 'admin' || u.id === currentUserId ? (
                            <span className="text-[11px] text-[#9CA3AF]">Protegida</span>
                          ) : isConfirming ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => void handleDeleteUser(u.id, u.email)}
                                className="inline-flex min-h-[32px] items-center gap-1 rounded-full bg-[#B84A47] px-3 py-1 text-[11px] font-bold text-white hover:bg-[#9E3C3A] disabled:opacity-60"
                              >
                                {isDeleting ? (
                                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                                ) : (
                                  <span>Confirmar</span>
                                )}
                              </button>
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => setConfirmDeleteUserId(null)}
                                className="inline-flex min-h-[32px] items-center rounded-full bg-[#F4F5F7] px-3 py-1 text-[11px] font-semibold text-[#525866] hover:text-[#111214]"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              aria-label={`Eliminar cuenta ${u.email}`}
                              onClick={() => setConfirmDeleteUserId(u.id)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#FCEEEC] text-[#B84A47] hover:bg-[#FADFD9]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : section === 'payments' ? (
        <div className="space-y-5" data-testid="admin-payments-panel">
          {/* Summary Strip */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-[24px] border border-[#ECEEF2] bg-white p-5">
              <p className="text-xs text-[#6B7280]">Suscripciones Mercado Pago Chile</p>
              <p
                className={`mt-1.5 font-display text-lg font-bold ${
                  mercadopagoEnabled ? 'text-[#1A6B40]' : 'text-[#9A6700]'
                }`}
              >
                {mercadopagoEnabled ? 'Cobro mensual listo' : 'Pendiente de token'}
              </p>
              <p className="mt-1 text-[11px] text-[#6B7280]">
                {mercadopagoEnabled
                  ? 'Cobro mensual o Pack 3 meses (Plus $2.990 · Entrenador $3.490 · Pro $5.490). Recuerda tener activos los eventos de Planes y suscripciones en Webhooks.'
                  : 'Agrega MERCADOPAGO_ACCESS_TOKEN en Secrets y activa Webhooks -> Planes y suscripciones para cobro automático.'}
              </p>
            </div>
            <div className="rounded-[24px] border border-[#ECEEF2] bg-white p-5">
              <p className="text-xs text-[#6B7280]">Transferencias por aprobar</p>
              <p className="mt-1.5 font-display text-2xl font-bold text-[#111214] tabular-nums">
                {pendingReviewCount}
              </p>
              <p className="mt-1 text-[11px] text-[#6B7280]">
                Al aprobar, el plan Plus, Entrenador o Pro se activa al instante por 1 o 3 meses según la orden.
              </p>
            </div>
            <div className="rounded-[24px] border border-[#ECEEF2] bg-white p-5">
              <p className="text-xs text-[#6B7280]">Recaudación confirmada</p>
              <p className="mt-1.5 font-display text-2xl font-bold text-[#111214] tabular-nums">
                {formatExactCLP(totalRevenueCLP)} CLP
              </p>
              <p className="mt-1 text-[11px] text-[#6B7280] tabular-nums">
                {paidOrders.length} suscripción(es) aprobada(s)
              </p>
            </div>
          </section>

          {/* Payment Orders Table */}
          <section className="overflow-hidden rounded-[28px] border border-[#ECEEF2] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F2F5] px-6 py-4">
              <div className="flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-[#6B7280]" aria-hidden="true" />
                <h3 className="font-display text-sm font-bold text-[#111214]">
                  Suscripciones y pagos ({paymentOrders.length})
                </h3>
              </div>
              <span className="text-xs text-[#6B7280]">
                Beta mensual: Plus $2.990 · Entrenador $3.490 · Pro $5.490 (Packs 3m: $6.990 / $8.970 / $12.990)
              </span>
            </div>

            {paymentOrders.length === 0 ? (
              <div className="px-6 py-12 text-center text-xs text-[#6B7280]">
                Aún no hay suscripciones registradas. Cuando un usuario autorice un cobro mensual en Mercado Pago o envíe una transferencia mensual, aparecerá aquí.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-[#F6F7F9] text-[#525866]">
                      <th className="py-3.5 pl-6 pr-4 font-semibold">Usuario</th>
                      <th className="py-3.5 px-4 font-semibold">Plan y modalidad</th>
                      <th className="py-3.5 px-4 font-semibold">Referencia / nota</th>
                      <th className="py-3.5 px-4 font-semibold text-right">Monto mensual</th>
                      <th className="py-3.5 px-4 font-semibold">Estado</th>
                      <th className="py-3.5 pl-4 pr-6 font-semibold text-right">Acciones / renovación</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F2F5]">
                    {paymentOrders.map((order) => {
                      const statusMeta = getPaymentStatusDisplay(order.status);
                      const canReview =
                        order.status === 'awaiting_review' || order.status === 'pending';
                      return (
                        <tr key={order.id} className="hover:bg-[#FAFAFB]">
                          <td className="py-3.5 pl-6 pr-4">
                            <p className="font-semibold text-[#111214]">
                              {order.userName || 'Usuario'}
                            </p>
                            <p className="font-mono text-[11px] text-[#6B7280]">
                              {order.userEmail || order.userId}
                            </p>
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="font-semibold text-[#111214]">
                              Plan {order.targetTier.toUpperCase()}
                            </p>
                            <p className="text-[11px] text-[#6B7280]">
                              {order.provider === 'mercadopago'
                                ? order.billingMonths === 3
                                  ? 'Mercado Pago · Pack 3 meses'
                                  : 'Mercado Pago · Mensual auto'
                                : order.billingMonths === 3
                                ? 'Transferencia · 3 meses'
                                : 'Transferencia · 1 mes'}
                            </p>
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="font-mono text-[11px] font-semibold text-[#111214]">
                              {order.externalReference}
                            </p>
                            {order.referenceNote && (
                              <p className="mt-0.5 text-[11px] text-[#525866]">
                                {order.referenceNote}
                              </p>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono font-bold text-[#111214] tabular-nums">
                            {formatExactCLP(order.finalAmountCLP)} {order.billingMonths === 3 ? '/ 3m' : '/ mes'}
                            {order.discountPercent > 0 && (
                              <p className="text-[10px] font-normal text-[#1A6B40]">
                                -{order.discountPercent}% ({order.discountCode})
                              </p>
                            )}
                          </td>
                          <td className={`py-3.5 px-4 font-semibold ${statusMeta.className}`}>
                            {statusMeta.label}
                          </td>
                          <td className="py-3.5 pl-4 pr-6 text-right">
                            {canReview ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={busyPaymentId === order.id}
                                  onClick={() => void handleResolvePayment(order.id, 'approve')}
                                  className="inline-flex min-h-[32px] items-center gap-1 rounded-full bg-[#111214] px-3 py-1 text-[11px] font-bold text-[#E8EE63] hover:bg-[#24262C] disabled:opacity-50 whitespace-nowrap"
                                >
                                  <Check className="h-3 w-3" aria-hidden="true" />
                                  <span>Aprobar {order.billingMonths === 3 ? '3 meses' : '1 mes'}</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={busyPaymentId === order.id}
                                  onClick={() => void handleResolvePayment(order.id, 'reject')}
                                  className="inline-flex min-h-[32px] items-center gap-1 rounded-full bg-[#FCEEEC] px-3 py-1 text-[11px] font-semibold text-[#B84A47] hover:bg-[#FADFD9] disabled:opacity-50 whitespace-nowrap"
                                >
                                  <X className="h-3 w-3" aria-hidden="true" />
                                  <span>Rechazar</span>
                                </button>
                              </div>
                            ) : (
                              <span className="font-mono text-[11px] text-[#8E929B]">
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
            )}
          </section>
        </div>
      ) : section === 'keys' ? (
        <div className="space-y-6" data-testid="admin-keys-panel">
          {/* Key Generator Form */}
          <section className="rounded-[28px] border border-[#ECEEF2] bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#F1F2F5]">
              <div>
                <h3 className="font-display text-base font-bold text-[#111214]">
                  Generar nueva Key
                </h3>
                <p className="text-xs text-[#6B7280]">
                  Solo el administrador puede crear códigos de activación directa o descuento para Plus ($2.990), Entrenador ($3.490) y Pro ($5.490).
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#5C5E12]">
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                Exclusivo Admin
              </span>
            </div>

            <form onSubmit={(e) => void handleGenerateKey(e)} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1.5 block text-[11px] font-semibold text-[#525866]">
                    Tipo de beneficio
                  </label>
                  <div className="grid grid-cols-2 gap-1 rounded-2xl bg-[#F4F5F7] p-1">
                    <button
                      type="button"
                      onClick={() => setKind('activate_plan')}
                      className={`inline-flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-semibold transition-colors ${
                        kind === 'activate_plan'
                          ? 'bg-[#111214] text-white'
                          : 'text-[#6B7280] hover:text-[#111214]'
                      }`}
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Activar plan</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setKind('discount')}
                      className={`inline-flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-semibold transition-colors ${
                        kind === 'discount'
                          ? 'bg-[#111214] text-[#E8EE63]'
                          : 'text-[#6B7280] hover:text-[#111214]'
                      }`}
                    >
                      <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Descuento</span>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-[11px] font-semibold text-[#525866]">
                    Plan destino
                  </label>
                  <div className="grid grid-cols-3 gap-1 rounded-2xl bg-[#F4F5F7] p-1">
                    <button
                      type="button"
                      onClick={() => setTargetTier('plus')}
                      className={`rounded-xl py-2 text-[11px] font-bold transition-colors ${
                        targetTier === 'plus'
                          ? 'bg-[#9884F4] text-white'
                          : 'text-[#6B7280] hover:text-[#111214]'
                      }`}
                    >
                      PLUS
                    </button>
                    <button
                      type="button"
                      onClick={() => setTargetTier('coach')}
                      className={`rounded-xl py-2 text-[11px] font-bold transition-colors ${
                        targetTier === 'coach'
                          ? 'bg-[#E8EE63] text-[#111214]'
                          : 'text-[#6B7280] hover:text-[#111214]'
                      }`}
                    >
                      COACH
                    </button>
                    <button
                      type="button"
                      onClick={() => setTargetTier('pro')}
                      className={`rounded-xl py-2 text-[11px] font-bold transition-colors ${
                        targetTier === 'pro'
                          ? 'bg-[#111214] text-[#E8EE63]'
                          : 'text-[#6B7280] hover:text-[#111214]'
                      }`}
                    >
                      PRO
                    </button>
                  </div>
                </div>

                {kind === 'discount' ? (
                  <div>
                    <label
                      htmlFor="admin-key-discount"
                      className="mb-1.5 block text-[11px] font-semibold text-[#525866]"
                    >
                      Porcentaje de descuento (%)
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        id="admin-key-discount"
                        type="number"
                        min={5}
                        max={95}
                        value={discountPercent}
                        onChange={(e) => setDiscountPercent(Number(e.target.value))}
                        className="w-20 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 font-mono text-xs font-bold text-[#111214]"
                      />
                      <div className="flex gap-1">
                        {[20, 30, 50].map((pct) => (
                          <button
                            key={pct}
                            type="button"
                            onClick={() => setDiscountPercent(pct)}
                            className={`rounded-lg px-2 py-1.5 font-mono text-[11px] font-semibold ${
                              discountPercent === pct
                                ? 'bg-[#111214] text-white'
                                : 'bg-[#F4F5F7] text-[#525866] hover:bg-[#E8EAEE]'
                            }`}
                          >
                            {pct}%
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div>
                    <label
                      htmlFor="admin-key-duration"
                      className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold text-[#525866]"
                    >
                      <CalendarClock className="h-3.5 w-3.5 text-[#6F59DF]" aria-hidden="true" />
                      <span>Duración de la suscripción (meses)</span>
                    </label>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <input
                        id="admin-key-duration"
                        data-testid="admin-key-duration-input"
                        type="number"
                        min={1}
                        max={36}
                        placeholder="∞"
                        value={durationMonths ?? ''}
                        onChange={(e) => {
                          const raw = e.target.value.trim();
                          if (!raw) {
                            setDurationMonths(null);
                            return;
                          }
                          const num = Number(raw);
                          if (Number.isFinite(num)) {
                            setDurationMonths(Math.max(1, Math.min(36, Math.round(num))));
                          }
                        }}
                        className="w-16 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-2 font-mono text-xs font-bold text-[#111214] placeholder:text-[#9CA3AF]"
                      />
                      <div className="flex flex-wrap gap-1">
                        {[
                          { label: '1m', value: 1 },
                          { label: '3m', value: 3 },
                          { label: '6m', value: 6 },
                          { label: '12m', value: 12 },
                          { label: 'Sin límite', value: null },
                        ].map((preset) => (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => setDurationMonths(preset.value)}
                            className={`rounded-lg px-2 py-1.5 font-mono text-[11px] font-semibold transition-colors ${
                              durationMonths === preset.value
                                ? 'bg-[#111214] text-[#E8EE63]'
                                : 'bg-[#F4F5F7] text-[#525866] hover:bg-[#E8EAEE]'
                            }`}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="admin-key-expires"
                    className="mb-1.5 block text-[11px] font-semibold text-[#525866]"
                  >
                    Fecha límite de canje (opcional)
                  </label>
                  <input
                    id="admin-key-expires"
                    type="date"
                    value={expiresAt}
                    onChange={(e) => setExpiresAt(e.target.value)}
                    className="w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 font-mono text-xs text-[#111214]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <label
                    htmlFor="admin-key-maxuses"
                    className="mb-1.5 block text-[11px] font-semibold text-[#525866]"
                  >
                    Límite de usos
                  </label>
                  <input
                    id="admin-key-maxuses"
                    type="number"
                    min={1}
                    max={500}
                    value={maxUses}
                    onChange={(e) => setMaxUses(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 font-mono text-xs font-bold text-[#111214]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="admin-key-custom"
                    className="mb-1.5 block text-[11px] font-semibold text-[#525866]"
                  >
                    Código personalizado (vacío = automático)
                  </label>
                  <input
                    id="admin-key-custom"
                    type="text"
                    value={customCode}
                    onChange={(e) => setCustomCode(e.target.value.toUpperCase())}
                    placeholder="Ej. UFRO-PRO-2026"
                    className="w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 font-mono text-xs uppercase text-[#111214] placeholder:normal-case placeholder:text-[#9CA3AF]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="admin-key-note"
                    className="mb-1.5 block text-[11px] font-semibold text-[#525866]"
                  >
                    Nota interna (opcional)
                  </label>
                  <input
                    id="admin-key-note"
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Ej. Beca profesores práctica UFRO"
                    className="w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs text-[#111214] placeholder:text-[#9CA3AF]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-[11px] text-[#6B7280]">
                  {kind === 'activate_plan'
                    ? durationMonths
                      ? `Al canjear esta key, la cuenta recibirá Plan ${targetTier.toUpperCase()} por ${formatPromoDurationLabel(durationMonths)} y luego volverá a Gratis automáticamente.`
                      : `Al canjear esta key, la cuenta recibirá Plan ${targetTier.toUpperCase()} sin fecha de vencimiento.`
                    : 'Cada usuario solo puede canjear un mismo código una vez.'}
                </p>
                <button
                  type="submit"
                  disabled={creatingKey}
                  data-testid="admin-generate-key-btn"
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#111214] px-5 py-2 text-xs font-bold text-[#E8EE63] hover:bg-[#24262C] disabled:opacity-60"
                >
                  {creatingKey ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>Generar Key</span>
                </button>
              </div>
            </form>

            {lastCreatedKey && (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#F9FBD8] border border-[#E8EE63] px-4 py-3.5">
                <div className="space-y-0.5">
                  <p className="text-[11px] font-semibold text-[#5C5E12]">
                    Key generada y guardada:
                    {lastCreatedKey.kind === 'activate_plan'
                      ? ` Plan ${lastCreatedKey.targetTier.toUpperCase()} · ${formatPromoDurationLabel(lastCreatedKey.durationMonths)}`
                      : ` -${lastCreatedKey.discountPercent}% en ${lastCreatedKey.targetTier.toUpperCase()}`}
                  </p>
                  <p
                    data-testid="newly-generated-key"
                    className="font-mono text-base font-bold tracking-wider text-[#111214]"
                  >
                    {lastCreatedKey.code}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyCode(lastCreatedKey.code)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#111214] px-4 py-2 text-xs font-bold text-white hover:bg-[#24262C]"
                >
                  {copiedCode === lastCreatedKey.code ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#E8EE63]" aria-hidden="true" />
                      <span>Copiada</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copiar key</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </section>

          {/* Generated Keys List */}
          <section className="overflow-hidden rounded-[28px] border border-[#ECEEF2] bg-white">
            <div className="flex items-center justify-between border-b border-[#F1F2F5] px-6 py-4">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-[#6B7280]" aria-hidden="true" />
                <h3 className="font-display text-sm font-bold text-[#111214]">
                  Keys emitidas ({codes.length})
                </h3>
              </div>
              <span className="text-xs text-[#6B7280]">
                Controla usos, vigencia o pausa cualquier código al instante.
              </span>
            </div>

            {codes.length === 0 ? (
              <div className="px-6 py-12 text-center text-xs text-[#6B7280]">
                Todavía no has generado ninguna key. Crea tu primer código arriba para activar planes o dar descuentos.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-[#F6F7F9] text-[#525866]">
                      <th className="py-3.5 pl-6 pr-4 font-semibold">Código</th>
                      <th className="py-3.5 px-4 font-semibold">Beneficio</th>
                      <th className="py-3.5 px-4 font-semibold">Duración</th>
                      <th className="py-3.5 px-4 font-semibold">Usos</th>
                      <th className="py-3.5 px-4 font-semibold">Canje hasta</th>
                      <th className="py-3.5 px-4 font-semibold">Estado</th>
                      <th className="py-3.5 pl-4 pr-6 font-semibold text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F2F5]">
                    {codes.map((c) => {
                      const depleted = c.usesCount >= c.maxUses;
                      return (
                        <tr key={c.id} className="hover:bg-[#FAFAFB]">
                          <td className="py-3.5 pl-6 pr-4">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-[#111214]">{c.code}</span>
                              <button
                                type="button"
                                aria-label={`Copiar ${c.code}`}
                                onClick={() => void handleCopyCode(c.code)}
                                className="rounded-lg p-1 text-[#6B7280] hover:bg-[#F4F5F7] hover:text-[#111214]"
                              >
                                {copiedCode === c.code ? (
                                  <Check className="h-3.5 w-3.5 text-[#1F7A4C]" aria-hidden="true" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                )}
                              </button>
                            </div>
                            {c.note && <p className="mt-0.5 text-[11px] text-[#6B7280]">{c.note}</p>}
                          </td>
                          <td className="py-3.5 px-4 font-semibold text-[#111214]">
                            {c.kind === 'activate_plan'
                              ? `Activa Plan ${c.targetTier.toUpperCase()}`
                              : `-${c.discountPercent}% en ${c.targetTier.toUpperCase()}`}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[11px] font-semibold text-[#525866]">
                            {c.kind === 'activate_plan'
                              ? formatPromoDurationLabel(c.durationMonths)
                              : '—'}
                          </td>
                          <td className="py-3.5 px-4 font-mono tabular-nums text-[#111214]">
                            {c.usesCount} / {c.maxUses}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[11px] text-[#6B7280]">
                            {c.expiresAt || 'Sin fecha'}
                          </td>
                          <td className="py-3.5 px-4 font-semibold">
                            <span
                              className={
                                depleted
                                  ? 'text-[#6B7280]'
                                  : c.isActive
                                  ? 'text-[#1A6B40]'
                                  : 'text-[#B84A47]'
                              }
                            >
                              {depleted ? 'Agotada' : c.isActive ? 'Activa' : 'Pausada'}
                            </span>
                          </td>
                          <td className="py-3.5 pl-4 pr-6 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busyCodeId === c.id}
                                aria-label={c.isActive ? `Pausar ${c.code}` : `Reactivar ${c.code}`}
                                onClick={() => void handleToggleCode(c)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#F4F5F7] text-[#111214] hover:bg-[#E8EAEE] disabled:opacity-50"
                              >
                                {c.isActive ? (
                                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                                ) : (
                                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                                )}
                              </button>
                              <button
                                type="button"
                                disabled={busyCodeId === c.id}
                                aria-label={`Eliminar ${c.code}`}
                                onClick={() => void handleDeleteCode(c.id)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#FCEEEC] text-[#B84A47] hover:bg-[#FADFD9] disabled:opacity-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : section === 'feedback' ? (
        <section
          data-testid="admin-feedback-panel"
          className="overflow-hidden rounded-[28px] border border-[#ECEEF2] bg-white"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F2F5] px-6 py-4">
            <div className="flex items-center gap-2">
              <MessageSquareText className="h-4 w-4 text-[#6B7280]" aria-hidden="true" />
              <h3 className="font-display text-sm font-bold text-[#111214]">
                Sugerencias y reportes de errores ({feedbackItems.length})
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'nuevo', label: 'Nuevos' },
                  { id: 'error', label: 'Errores' },
                  { id: 'sugerencia', label: 'Sugerencias' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFeedbackFilter(f.id)}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                    feedbackFilter === f.id
                      ? 'bg-[#111214] text-white'
                      : 'bg-[#F4F5F7] text-[#525866] hover:bg-[#E8EAEE]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {(() => {
            const visibleFeedback = feedbackItems.filter((item) => {
              if (feedbackFilter === 'nuevo') return item.status === 'nuevo';
              if (feedbackFilter === 'error') return item.category === 'error';
              if (feedbackFilter === 'sugerencia') return item.category === 'sugerencia';
              return true;
            });

            if (visibleFeedback.length === 0) {
              return (
                <div className="px-6 py-12 text-center text-xs text-[#6B7280]">
                  No hay sugerencias ni reportes de errores en esta vista.
                </div>
              );
            }

            return (
              <div className="divide-y divide-[#F1F2F5]">
                {visibleFeedback.map((item) => {
                  const isBusy = busyFeedbackId === item.id;
                  const draftNote = feedbackNoteDrafts[item.id] ?? item.adminNote ?? '';
                  return (
                    <article key={item.id} className="p-5 sm:px-6 space-y-3 hover:bg-[#FAFAFB]">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-bold ${
                                item.category === 'error'
                                  ? 'bg-[#FCEEEC] text-[#B84A47]'
                                  : 'bg-[#F3F0FF] text-[#503BB0]'
                              }`}
                            >
                              {item.category === 'error' ? (
                                <Bug className="h-3 w-3" aria-hidden="true" />
                              ) : (
                                <Lightbulb className="h-3 w-3" aria-hidden="true" />
                              )}
                              <span>{item.category === 'error' ? 'Error' : 'Sugerencia'}</span>
                            </span>
                            <span className="font-semibold text-[#525866]">{item.section}</span>
                            <span className="font-mono text-[#8E929B]">
                              · {item.createdAt.replace('T', ' ').slice(0, 16)}
                            </span>
                          </div>
                          <h4 className="font-display text-sm font-bold text-[#111214]">
                            {item.subject}
                          </h4>
                          <p className="text-xs leading-relaxed text-[#374151] whitespace-pre-wrap">
                            {item.description}
                          </p>
                          <p className="text-[11px] text-[#6B7280]">
                            Enviado por <span className="font-semibold text-[#111214]">{item.userName}</span> ({item.userEmail}) · Ruta:{' '}
                            <span className="font-mono">{item.pagePath}</span>
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <select
                            aria-label={`Estado de ${item.subject}`}
                            disabled={isBusy}
                            value={item.status}
                            onChange={(e) =>
                              void handleUpdateFeedback(item.id, {
                                status: e.target.value as UserFeedbackStatus,
                              })
                            }
                            className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-1.5 text-xs font-semibold text-[#111214]"
                          >
                            {(Object.keys(FEEDBACK_STATUS_LABELS) as UserFeedbackStatus[]).map(
                              (st) => (
                                <option key={st} value={st}>
                                  {FEEDBACK_STATUS_LABELS[st]}
                                </option>
                              )
                            )}
                          </select>
                          <button
                            type="button"
                            disabled={isBusy}
                            aria-label={`Eliminar reporte ${item.subject}`}
                            onClick={() => void handleDeleteFeedback(item.id)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#FCEEEC] text-[#B84A47] hover:bg-[#FADFD9] disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <input
                          type="text"
                          value={draftNote}
                          onChange={(e) =>
                            setFeedbackNoteDrafts((prev) => ({
                              ...prev,
                              [item.id]: e.target.value,
                            }))
                          }
                          placeholder="Escribe una respuesta o nota visible para el usuario..."
                          className="min-w-[240px] flex-1 rounded-xl border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs text-[#111214] placeholder:text-[#9CA3AF]"
                        />
                        <button
                          type="button"
                          disabled={isBusy || draftNote.trim() === (item.adminNote || '').trim()}
                          onClick={() =>
                            void handleUpdateFeedback(item.id, { adminNote: draftNote })
                          }
                          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-[#111214] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#24262C] disabled:opacity-40"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Check className="h-3.5 w-3.5 text-[#E8EE63]" aria-hidden="true" />
                          )}
                          <span>Guardar respuesta</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            );
          })()}
        </section>
      ) : (
        <div className="space-y-6" data-testid="admin-metrics-panel">
          {!metrics ? (
            <div className="rounded-[28px] border border-[#ECEEF2] bg-white p-10 text-center text-xs text-[#6B7280]">
              Cargando métricas y monitoreo...
            </div>
          ) : (
            <>
              <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {[
                  { label: 'Usuarios totales', value: metrics.totals.users },
                  { label: 'Suscriptores Plus/Pro', value: metrics.totals.paidUsers },
                  { label: 'Planificaciones guardadas', value: metrics.totals.plans },
                  { label: 'Planificaciones públicas', value: metrics.totals.publicPlans },
                  { label: 'Cursos sincronizados', value: metrics.totals.courses },
                  { label: 'Unidades Carta Gantt', value: metrics.totals.annualUnits },
                  { label: 'Referidos validados', value: metrics.totals.referralsQualified },
                  { label: 'Errores recientes', value: metrics.recentErrors.length },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-[24px] border border-[#ECEEF2] bg-white p-5"
                  >
                    <p className="text-[11px] font-semibold text-[#6B7280]">{stat.label}</p>
                    <p className="mt-1.5 font-display text-2xl font-bold text-[#111214] tabular-nums">
                      {stat.value}
                    </p>
                  </div>
                ))}
              </section>

              <section className="rounded-[28px] border border-[#ECEEF2] bg-white p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold text-[#111214]">
                    Eventos de producto (últimos 30 días)
                  </h3>
                  <span className="text-xs text-[#6B7280]">
                    Uso real agregado en la nube
                  </span>
                </div>
                {Object.keys(metrics.funnelLast30Days).length === 0 ? (
                  <p className="text-xs text-[#6B7280]">
                    Aún no se registran eventos en los últimos 30 días.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {(() => {
                      const entries = Object.entries(metrics.funnelLast30Days).sort(
                        (a, b) => b[1] - a[1]
                      );
                      const maxCount = Math.max(1, ...entries.map(([, cnt]) => cnt));
                      return entries.map(([eventName, count]) => (
                        <div key={eventName} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-mono font-semibold text-[#111214]">
                              {eventName}
                            </span>
                            <span className="font-mono font-bold text-[#503BB0] tabular-nums">
                              {count}
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-[#F1F2F5]">
                            <div
                              className="h-full rounded-full bg-[#111214]"
                              style={{ width: `${Math.max(4, (count / maxCount) * 100)}%` }}
                            />
                          </div>
                        </div>
                      ));
                    })()}
                  </div>
                )}
              </section>

              <section className="overflow-hidden rounded-[28px] border border-[#ECEEF2] bg-white">
                <div className="flex items-center justify-between border-b border-[#F1F2F5] px-6 py-4">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-[#B84A47]" aria-hidden="true" />
                    <h3 className="font-display text-sm font-bold text-[#111214]">
                      Registro de errores recientes ({metrics.recentErrors.length})
                    </h3>
                  </div>
                  <span className="text-xs text-[#6B7280]">Solo visible para administración</span>
                </div>
                {metrics.recentErrors.length === 0 ? (
                  <div className="px-6 py-10 text-center text-xs text-[#1A6B40] font-medium">
                    Sin errores registrados recientemente. Todo operando con normalidad.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="bg-[#F6F7F9] text-[#525866]">
                          <th className="py-3 pl-6 pr-4 font-semibold">Fecha</th>
                          <th className="py-3 px-4 font-semibold">Origen</th>
                          <th className="py-3 px-4 font-semibold">Ruta</th>
                          <th className="py-3 pl-4 pr-6 font-semibold">Detalle</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F2F5]">
                        {metrics.recentErrors.map((errLog) => (
                          <tr key={errLog.id} className="hover:bg-[#FAFAFB]">
                            <td className="py-3 pl-6 pr-4 font-mono text-[11px] text-[#6B7280] whitespace-nowrap">
                              {errLog.createdAt.replace('T', ' ').slice(0, 16)}
                            </td>
                            <td className="py-3 px-4 font-mono font-semibold text-[#B84A47] whitespace-nowrap">
                              {errLog.source}
                            </td>
                            <td className="py-3 px-4 font-mono text-[11px] text-[#525866]">
                              {errLog.route || '—'}
                            </td>
                            <td className="py-3 pl-4 pr-6 text-[#111214]">
                              <p className="font-medium line-clamp-2">{errLog.message}</p>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      )}
    </div>
  );
};
