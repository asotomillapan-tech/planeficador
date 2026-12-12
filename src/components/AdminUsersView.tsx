import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Copy,
  Database,
  ExternalLink,
  KeyRound,
  Loader2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  AdminPromoCode,
  AdminUserSummary,
  PaidSubscriptionTier,
  PromoCodeKind,
  SubscriptionTier,
  UserRoleMode,
} from '../types';
import { fetchAdminUsers, patchAdminUser } from '../services/authClient';
import {
  createAdminPromoCode,
  deleteAdminPromoCode,
  fetchAdminPromoCodes,
  toggleAdminPromoCode,
} from '../services/codesClient';
import { publicProfilePath } from '../utils/routingAndOnboarding';

interface AdminUsersViewProps {
  currentUserId?: string;
  onSelfUpdated?: (updates: { subscriptionTier: SubscriptionTier; roleMode: UserRoleMode }) => void;
}

export const AdminUsersView: React.FC<AdminUsersViewProps> = ({
  currentUserId,
  onSelfUpdated,
}) => {
  const [section, setSection] = useState<'users' | 'keys'>('users');
  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [codes, setCodes] = useState<AdminPromoCode[]>([]);
  const [storageEngine, setStorageEngine] = useState<'turso' | 'local-sqlite'>('turso');
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Key generator form state
  const [kind, setKind] = useState<PromoCodeKind>('activate_plan');
  const [targetTier, setTargetTier] = useState<PaidSubscriptionTier>('plus');
  const [discountPercent, setDiscountPercent] = useState<number>(30);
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
      const [usersData, codesData] = await Promise.all([
        fetchAdminUsers(),
        fetchAdminPromoCodes(),
      ]);
      setUsers(usersData.users);
      setStorageEngine(usersData.storageEngine);
      setCodes(codesData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron cargar los datos de administración.');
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

  const handleGenerateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingKey(true);
    setError(null);
    try {
      const created = await createAdminPromoCode({
        kind,
        targetTier,
        discountPercent: kind === 'discount' ? discountPercent : undefined,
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
              PANEL ADMINISTRADOR · PLANES Y KEYS
            </p>
            <h2 className="font-display text-xl font-bold">
              Cuentas registradas y generador de códigos
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 font-mono text-xs text-white/90">
            <Database className="h-3.5 w-3.5 text-[#E8EE63]" aria-hidden="true" />
            <span>{storageEngine === 'turso' ? 'Turso Cloud' : 'SQLite local'}</span>
          </span>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Actualizar</span>
          </button>
        </div>
      </section>

      {/* Section Switcher */}
      <div className="flex flex-wrap items-center gap-2 rounded-full bg-[#F4F5F7] p-1 w-fit">
        <button
          type="button"
          onClick={() => setSection('users')}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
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
          data-testid="admin-keys-tab"
          onClick={() => setSection('keys')}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
            section === 'keys'
              ? 'bg-[#111214] text-[#E8EE63]'
              : 'text-[#525866] hover:text-[#111214]'
          }`}
        >
          <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Códigos y Keys ({codes.length})</span>
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-2xl bg-[#FCEEEC] px-4 py-3 text-xs font-medium text-[#B84A47]">
          {error}
        </div>
      )}

      {section === 'users' ? (
        <section className="overflow-hidden rounded-[28px] border border-[#ECEEF2] bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F2F5] px-6 py-4">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#6B7280]" aria-hidden="true" />
              <h3 className="font-display text-sm font-bold text-[#111214]">
                Usuarios ({users.length})
              </h3>
            </div>
            <span className="text-xs text-[#6B7280]">
              Los cambios de plan se guardan inmediatamente en la base de datos.
            </span>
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
                    <th className="py-3.5 pl-4 pr-6 font-semibold text-right">Planificaciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F2F5]">
                  {users.map((u) => (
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
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            u.systemRole === 'admin'
                              ? 'bg-[#111214] text-[#E8EE63]'
                              : 'bg-[#F4F5F7] text-[#525866]'
                          }`}
                        >
                          {u.systemRole === 'admin' ? 'Admin' : 'Usuario'}
                        </span>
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
                          <option value="pro">Plan PRO</option>
                        </select>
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
                          {u.subscriptionTier === 'pro' && (
                            <option value="entrenador">Entrenador</option>
                          )}
                        </select>
                      </td>
                      <td className="py-3.5 pl-4 pr-6 text-right font-mono font-semibold text-[#111214] tabular-nums">
                        {u.plansCount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : (
        <div className="space-y-6" data-testid="admin-keys-panel">
          {/* Key Generator Form */}
          <section className="rounded-[28px] border border-[#ECEEF2] bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#F1F2F5]">
              <div>
                <h3 className="font-display text-base font-bold text-[#111214]">
                  Generar nueva Key
                </h3>
                <p className="text-xs text-[#6B7280]">
                  Solo el administrador puede crear códigos de activación directa o descuento para Plus y Pro.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F9FBD8] px-3 py-1 font-mono text-[11px] font-semibold text-[#5C5E12]">
                <KeyRound className="h-3 w-3" aria-hidden="true" />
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
                  <div className="grid grid-cols-2 gap-1 rounded-2xl bg-[#F4F5F7] p-1">
                    <button
                      type="button"
                      onClick={() => setTargetTier('plus')}
                      className={`rounded-xl py-2 text-xs font-bold transition-colors ${
                        targetTier === 'plus'
                          ? 'bg-[#9884F4] text-white'
                          : 'text-[#6B7280] hover:text-[#111214]'
                      }`}
                    >
                      Plan PLUS
                    </button>
                    <button
                      type="button"
                      onClick={() => setTargetTier('pro')}
                      className={`rounded-xl py-2 text-xs font-bold transition-colors ${
                        targetTier === 'pro'
                          ? 'bg-[#111214] text-[#E8EE63]'
                          : 'text-[#6B7280] hover:text-[#111214]'
                      }`}
                    >
                      Plan PRO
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
                )}

                <div>
                  <label
                    htmlFor="admin-key-expires"
                    className="mb-1.5 block text-[11px] font-semibold text-[#525866]"
                  >
                    Vencimiento (opcional)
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
                {kind === 'discount' && (
                  <div>
                    <label
                      htmlFor="admin-key-maxuses-desc"
                      className="mb-1.5 block text-[11px] font-semibold text-[#525866]"
                    >
                      Límite de usos
                    </label>
                    <input
                      id="admin-key-maxuses-desc"
                      type="number"
                      min={1}
                      max={500}
                      value={maxUses}
                      onChange={(e) => setMaxUses(Math.max(1, Number(e.target.value) || 1))}
                      className="w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 font-mono text-xs font-bold text-[#111214]"
                    />
                  </div>
                )}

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

                <div className={kind === 'discount' ? '' : 'md:col-span-2'}>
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
                  Cada usuario solo puede canjear un mismo código una vez.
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
                    Key generada y guardada en Turso:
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
                      <th className="py-3.5 px-4 font-semibold">Usos</th>
                      <th className="py-3.5 px-4 font-semibold">Vencimiento</th>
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
                          <td className="py-3.5 px-4">
                            {c.kind === 'activate_plan' ? (
                              <span
                                className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                  c.targetTier === 'pro'
                                    ? 'bg-[#111214] text-[#E8EE63]'
                                    : 'bg-[#9884F4] text-white'
                                }`}
                              >
                                Activa Plan {c.targetTier.toUpperCase()}
                              </span>
                            ) : (
                              <span className="inline-flex rounded-full bg-[#DCF9E6] px-2.5 py-0.5 text-[11px] font-bold text-[#1A6B40]">
                                -{c.discountPercent}% en {c.targetTier.toUpperCase()}
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 font-mono tabular-nums text-[#111214]">
                            {c.usesCount} / {c.maxUses}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[11px] text-[#6B7280]">
                            {c.expiresAt || 'Sin fecha'}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                depleted
                                  ? 'bg-[#F4F5F7] text-[#6B7280]'
                                  : c.isActive
                                  ? 'bg-[#DCF9E6] text-[#1A6B40]'
                                  : 'bg-[#FCEEEC] text-[#B84A47]'
                              }`}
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
      )}
    </div>
  );
};
