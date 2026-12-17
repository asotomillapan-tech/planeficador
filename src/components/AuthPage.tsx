import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  Gift,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from 'lucide-react';
import type { AuthBootstrapStatus, AuthUser } from '../types';
import {
  ADMIN_EMAIL,
  ALLOWED_REGISTRATION_DOMAINS_LABEL,
  isAllowedRegistrationEmail,
  isUfroInstitutionalEmail,
  isValidEmailFormat,
  normalizeReferralCode,
  validatePasswordRotation,
  validatePasswordStrength,
} from '../utils/authValidation';
import {
  completeAdminFirstSetup,
  fetchBootstrapStatus,
  loginWithEmail,
  registerWithUfroEmail,
  rotatePassword,
} from '../services/authClient';
import {
  CATALOG_ROUTE,
  LANDING_ROUTE,
  PRIVACY_ROUTE,
  TERMS_ROUTE,
} from '../utils/routingAndOnboarding';

type AuthMode = 'login' | 'register' | 'admin_setup';

interface AuthPageProps {
  initialMode: 'login' | 'register' | 'change_password';
  currentUser: AuthUser | null;
  onAuthSuccess: (user: AuthUser) => void;
  onLogout?: () => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({
  initialMode,
  currentUser,
  onAuthSuccess,
  onLogout,
}) => {
  const [mode, setMode] = useState<AuthMode>(
    initialMode === 'register' ? 'register' : 'login'
  );
  const [bootstrap, setBootstrap] = useState<AuthBootstrapStatus | null>(null);

  // Login / Register fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [name, setName] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Optional referral code from invite link
  const [referralCode, setReferralCode] = useState(() => {
    if (typeof window === 'undefined') return '';
    const refParam = new URLSearchParams(window.location.search).get('ref') || '';
    return normalizeReferralCode(refParam);
  });

  // Admin first-setup / password change fields
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  useEffect(() => {
    if (initialMode === 'register') setMode('register');
    if (initialMode === 'login') setMode('login');
  }, [initialMode]);

  useEffect(() => {
    let active = true;
    fetchBootstrapStatus()
      .then((status) => {
        if (active) setBootstrap(status);
      })
      .catch(() => {
        // Non-blocking: login still works directly
      });
    return () => {
      active = false;
    };
  }, []);

  const isChangePasswordScreen =
    initialMode === 'change_password' || Boolean(currentUser?.mustChangePassword);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    if (!email.trim() || !password) {
      setError('Ingresa tu correo electrónico y contraseña.');
      return;
    }

    setLoading(true);
    try {
      const { user } = await loginWithEmail(email, password);
      onAuthSuccess(user);
    } catch (err) {
      const typedErr = err as Error & { code?: string };
      if (typedErr.code === 'ADMIN_SETUP_REQUIRED') {
        setEmail(ADMIN_EMAIL);
        setMode('admin_setup');
        setInfoMessage(
          'Tu cuenta administradora está lista para activar su contraseña personal por primera vez.'
        );
      } else {
        setError(typedErr.message || 'No se pudo iniciar sesión.');
      }
    } finally {
      setLoading(false);
    }
  };

  const emailIsUfro = isUfroInstitutionalEmail(email);

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    if (name.trim().length < 2) {
      setError('Ingresa tu nombre y apellido.');
      return;
    }
    if (!isValidEmailFormat(email)) {
      setError('Ingresa un correo electrónico válido.');
      return;
    }
    if (!isAllowedRegistrationEmail(email)) {
      setError(
        `Por ahora el registro está habilitado solo para correos institucionales ${ALLOWED_REGISTRATION_DOMAINS_LABEL}.`
      );
      return;
    }
    const passCheck = validatePasswordStrength(password);
    if (!passCheck.valid) {
      setError(passCheck.reason || 'Contraseña inválida.');
      return;
    }
    if (password !== regConfirmPassword) {
      setError('Las contraseñas no coinciden. Verifica ambos campos antes de continuar.');
      return;
    }

    setLoading(true);
    try {
      const { user } = await registerWithUfroEmail({
        name: name.trim(),
        email: email.trim(),
        password,
        confirmPassword: regConfirmPassword,
        referralCode: referralCode.trim() ? normalizeReferralCode(referralCode) : undefined,
      });
      onAuthSuccess(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo completar el registro.');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const validation = validatePasswordRotation({ newPassword, confirmPassword });
    if (!validation.valid) {
      setError(validation.reason || 'Revisa la contraseña ingresada.');
      return;
    }

    setLoading(true);
    try {
      const { user } = await completeAdminFirstSetup({
        email: ADMIN_EMAIL,
        newPassword,
        confirmPassword,
      });
      onAuthSuccess(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo activar la cuenta admin.');
    } finally {
      setLoading(false);
    }
  };

  const handleChangePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!currentPassword) {
      setError('Ingresa tu contraseña actual.');
      return;
    }
    const validation = validatePasswordRotation({
      currentPassword,
      newPassword,
      confirmPassword,
    });
    if (!validation.valid) {
      setError(validation.reason || 'Revisa los datos de tu nueva contraseña.');
      return;
    }

    setLoading(true);
    try {
      const { user } = await rotatePassword({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      onAuthSuccess(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar la contraseña.');
    } finally {
      setLoading(false);
    }
  };

  // Mandatory or Voluntary Password Change Screen
  if (isChangePasswordScreen && currentUser) {
    return (
      <div className="min-h-screen bg-[#F6F7F9] text-[#111214] flex flex-col">
        <header className="mx-auto flex h-16 w-full max-w-[1160px] items-center justify-between px-4 sm:px-8">
          <Link to={LANDING_ROUTE} className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#111214] font-display text-xs font-bold text-[#E8EE63]">
              PE
            </span>
            <span className="font-display text-lg font-bold tracking-tight">PlanEFIcador</span>
          </Link>
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#525866] hover:text-[#111214]"
            >
              Cerrar sesión
            </button>
          )}
        </header>

        <main className="mx-auto flex flex-1 w-full max-w-md items-center px-4 py-8">
          <motion.section
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            data-testid="force-password-change-card"
            className="w-full rounded-[32px] border border-[#ECEEF2] bg-white p-7 sm:p-8 shadow-[0_12px_40px_rgba(17,18,20,0.06)]"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E8EE63] text-[#111214]">
              <KeyRound className="h-5 w-5" aria-hidden="true" />
            </div>
            <h1 className="mt-4 font-display text-2xl font-bold tracking-tight">
              Cambia tu contraseña
            </h1>
            <p className="mt-1.5 text-sm text-[#525866]">
              {currentUser.mustChangePassword
                ? `Por seguridad, debes establecer una contraseña personal para ${currentUser.email} antes de entrar.`
                : `Actualiza la contraseña de acceso para ${currentUser.email}.`}
            </p>

            {error && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-2xl bg-[#FCEEEC] px-3.5 py-3 text-xs font-medium text-[#B84A47]"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleChangePasswordSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="change-current-pass"
                  className="mb-1.5 block text-xs font-semibold text-[#374151]"
                >
                  Contraseña actual
                </label>
                <input
                  id="change-current-pass"
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  className="w-full rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] px-4 py-3 text-sm text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="change-new-pass"
                  className="mb-1.5 block text-xs font-semibold text-[#374151]"
                >
                  Nueva contraseña (mínimo 8 caracteres)
                </label>
                <input
                  id="change-new-pass"
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  minLength={8}
                  className="w-full rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] px-4 py-3 text-sm text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="change-confirm-pass"
                  className="mb-1.5 block text-xs font-semibold text-[#374151]"
                >
                  Confirmar nueva contraseña
                </label>
                <input
                  id="change-confirm-pass"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  minLength={8}
                  className="w-full rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] px-4 py-3 text-sm text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#111214] px-5 py-3 text-sm font-semibold text-white hover:bg-black disabled:opacity-60 transition-colors"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <>
                    <span>Guardar nueva contraseña y entrar</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </form>
          </motion.section>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#111214] flex flex-col">
      {/* Top Bar */}
      <header className="mx-auto flex h-16 w-full max-w-[1160px] items-center justify-between px-4 sm:px-8">
        <Link
          to={LANDING_ROUTE}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#525866] hover:text-[#111214] transition-colors"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Volver al inicio</span>
        </Link>

        <div className="flex items-center gap-4">
          <Link
            to={CATALOG_ROUTE}
            className="text-xs font-medium text-[#6B7280] hover:text-[#111214] transition-colors"
          >
            Catálogo público
          </Link>
          <Link
            to={PRIVACY_ROUTE}
            className="text-xs font-medium text-[#6B7280] hover:text-[#111214] transition-colors"
          >
            Privacidad
          </Link>
          <Link
            to={TERMS_ROUTE}
            className="text-xs font-medium text-[#6B7280] hover:text-[#111214] transition-colors"
          >
            Términos
          </Link>
        </div>
      </header>

      <main className="mx-auto flex flex-1 w-full max-w-[1060px] items-center px-4 py-6 sm:px-8 sm:py-10">
        <div className="grid w-full grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
          {/* Left Editorial Summary Card */}
          <section className="lg:col-span-5 flex flex-col justify-between rounded-[32px] bg-[#E8EE63] p-7 sm:p-9 text-[#111214]">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#111214] font-display text-xs font-bold text-[#E8EE63]">
                    PE
                  </span>
                  <span className="font-display text-xl font-bold tracking-tight">PlanEFIcador</span>
                </div>
                <span className="font-mono text-[11px] font-bold tracking-wider uppercase text-[#111214]/75">
                  BETA CERRADA
                </span>
              </div>

              <h1 className="mt-7 font-display text-3xl sm:text-4xl font-bold leading-[1.08] tracking-tight">
                Tus clases y entrenamientos en la nube.
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-[#111214]/80">
                Estás accediendo a la versión <strong>BETA</strong> de PlanEFIcador: planificaciones MINEDUC, gestión de cursos o planteles y soporte offline en cancha.
              </p>

              <ul className="mt-6 space-y-3 text-xs font-medium text-[#111214]/85">
                <li className="flex items-start gap-2.5">
                  <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Registro institucional directo para correos{' '}
                    <strong className="font-mono">{ALLOWED_REGISTRATION_DOMAINS_LABEL}</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Database className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Sesión persistente segura, respaldo automático en la nube y soporte offline en gimnasio.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Rúbricas MINEDUC, planificación anual y exportación a PDF institucional y Excel.
                  </span>
                </li>
              </ul>
            </div>

            {bootstrap?.adminNeedsSetup && (
              <div className="mt-8 rounded-2xl bg-[#111214] p-4 text-white">
                <p className="font-mono text-[11px] font-semibold text-[#E8EE63]">
                  PRIMER ACCESO ADMIN
                </p>
                <p className="mt-1 text-xs text-white/85">
                  La cuenta administradora <span className="font-mono">{bootstrap.adminEmail}</span> aún no define su contraseña personal.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setInfoMessage(null);
                    setMode('admin_setup');
                  }}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#E8EE63] px-3.5 py-1.5 text-xs font-bold text-[#111214] hover:bg-[#DCE352]"
                >
                  <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Activar cuenta Admin</span>
                </button>
              </div>
            )}
          </section>

          {/* Right Auth Form Card */}
          <section className="lg:col-span-7 rounded-[32px] border border-[#ECEEF2] bg-white p-7 sm:p-10 shadow-[0_12px_40px_rgba(17,18,20,0.05)]">
            {/* Mode Switcher */}
            <div className="flex items-center gap-1.5 rounded-full bg-[#F4F5F7] p-1 w-fit">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                  setInfoMessage(null);
                }}
                className={`rounded-full px-5 py-2 text-xs font-semibold transition-colors ${
                  mode === 'login'
                    ? 'bg-[#111214] text-white'
                    : 'text-[#525866] hover:text-[#111214]'
                }`}
              >
                Iniciar sesión
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                  setInfoMessage(null);
                }}
                className={`rounded-full px-5 py-2 text-xs font-semibold transition-colors ${
                  mode === 'register'
                    ? 'bg-[#111214] text-white'
                    : 'text-[#525866] hover:text-[#111214]'
                }`}
              >
                Crear cuenta
              </button>
              {bootstrap?.adminNeedsSetup && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('admin_setup');
                    setError(null);
                    setInfoMessage(null);
                  }}
                  className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                    mode === 'admin_setup'
                      ? 'bg-[#111214] text-[#E8EE63]'
                      : 'text-[#525866] hover:text-[#111214]'
                  }`}
                >
                  Admin
                </button>
              )}
            </div>

            {infoMessage && (
              <div
                role="status"
                className="mt-5 flex items-start gap-2 rounded-2xl bg-[#F9FBD8] px-4 py-3 text-xs font-medium text-[#5C5E12]"
              >
                <KeyRound className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{infoMessage}</span>
              </div>
            )}

            {error && (
              <div
                role="alert"
                data-testid="auth-error-alert"
                className="mt-5 flex items-start gap-2 rounded-2xl bg-[#FCEEEC] px-4 py-3 text-xs font-medium text-[#B84A47]"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {/* LOGIN FORM */}
            {mode === 'login' && (
              <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4" data-testid="login-form">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#111214]">
                    Bienvenido de vuelta
                  </h2>
                  <p className="mt-1 text-xs text-[#6B7280]">
                    Ingresa con tu correo registrado para sincronizar tus planificaciones y cursos.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="login-email"
                    className="mb-1.5 block text-xs font-semibold text-[#374151]"
                  >
                    Correo electrónico
                  </label>
                  <div className="relative">
                    <Mail
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8E929B]"
                      aria-hidden="true"
                    />
                    <input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      placeholder="tu.nombre@ufromail.cl o @ufrontera.cl"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      className="w-full rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] py-3 pl-10 pr-4 text-sm text-[#111214] placeholder:text-[#9CA3AF] focus:border-[#111214] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="mb-1.5 block text-xs font-semibold text-[#374151]"
                  >
                    Contraseña
                  </label>
                  <div className="relative">
                    <Lock
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8E929B]"
                      aria-hidden="true"
                    />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      className="w-full rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] py-3 pl-10 pr-11 text-sm text-[#111214] placeholder:text-[#9CA3AF] focus:border-[#111214] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#6B7280] hover:text-[#111214]"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="mt-2 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#111214] px-6 py-3 text-sm font-semibold text-white hover:bg-black disabled:opacity-60 transition-colors"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <>
                      <span>Entrar a PlanEFIcador</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </form>
            )}

            {/* REGISTER FORM (Step 1: Name -> Email -> Password -> Confirm Password -> Referral) */}
            {mode === 'register' && (
              <form
                onSubmit={handleRegisterSubmit}
                className="mt-6 space-y-4"
                data-testid="register-form"
              >
                <div>
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                    Paso 1 de 2 · Acceso Beta cerrada
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-bold text-[#111214]">
                    Crea tu cuenta gratuita
                  </h2>
                  <p className="mt-1 text-xs text-[#6B7280]">
                    Registro directo para correos institucionales{' '}
                    <strong className="font-mono text-[#111214]">{ALLOWED_REGISTRATION_DOMAINS_LABEL}</strong>. Luego podrás personalizar tu perfil.
                  </p>
                </div>

                {/* 1. Nombre completo */}
                <div>
                  <label
                    htmlFor="reg-name"
                    className="mb-1.5 block text-xs font-semibold text-[#374151]"
                  >
                    Nombre completo
                  </label>
                  <div className="relative">
                    <User
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8E929B]"
                      aria-hidden="true"
                    />
                    <input
                      id="reg-name"
                      type="text"
                      autoComplete="name"
                      placeholder="Ej. Tu nombre y apellido"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      className="w-full rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] py-3 pl-10 pr-4 text-sm text-[#111214] placeholder:text-[#9CA3AF] focus:border-[#111214] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                {/* 2. Correo electrónico */}
                <div>
                  <label
                    htmlFor="reg-email"
                    className="mb-1.5 block text-xs font-semibold text-[#374151]"
                  >
                    Correo electrónico
                  </label>
                  <div className="relative">
                    <Mail
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8E929B]"
                      aria-hidden="true"
                    />
                    <input
                      id="reg-email"
                      type="email"
                      autoComplete="email"
                      placeholder="tu.nombre@ufromail.cl o @ufrontera.cl"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      className="w-full rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] py-3 pl-10 pr-4 text-sm text-[#111214] placeholder:text-[#9CA3AF] focus:border-[#111214] focus:bg-white focus:outline-none"
                    />
                  </div>

                  {emailIsUfro && (
                    <p className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#1A6B40]">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Correo institucional UFRO válido</span>
                    </p>
                  )}
                </div>

                {/* 3. Contraseña */}
                <div>
                  <label
                    htmlFor="reg-password"
                    className="mb-1.5 block text-xs font-semibold text-[#374151]"
                  >
                    Contraseña (mínimo 8 caracteres)
                  </label>
                  <div className="relative">
                    <Lock
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8E929B]"
                      aria-hidden="true"
                    />
                    <input
                      id="reg-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Crea una contraseña segura"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      minLength={8}
                      className="w-full rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] py-3 pl-10 pr-11 text-sm text-[#111214] placeholder:text-[#9CA3AF] focus:border-[#111214] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#6B7280] hover:text-[#111214]"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {/* 4. Verificar contraseña */}
                <div>
                  <label
                    htmlFor="reg-confirm-password"
                    className="mb-1.5 block text-xs font-semibold text-[#374151]"
                  >
                    Verificar contraseña
                  </label>
                  <div className="relative">
                    <Lock
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8E929B]"
                      aria-hidden="true"
                    />
                    <input
                      id="reg-confirm-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Repite exactamente tu contraseña"
                      value={regConfirmPassword}
                      onChange={(e) => setRegConfirmPassword(e.target.value)}
                      required
                      minLength={8}
                      className={`w-full rounded-2xl border bg-[#F9FAFB] py-3 pl-10 pr-4 text-sm text-[#111214] placeholder:text-[#9CA3AF] focus:bg-white focus:outline-none ${
                        regConfirmPassword.length > 0 && regConfirmPassword !== password
                          ? 'border-[#F26666] focus:border-[#B84A47]'
                          : 'border-[#E5E7EB] focus:border-[#111214]'
                      }`}
                    />
                  </div>
                  {regConfirmPassword.length > 0 && regConfirmPassword !== password && (
                    <p className="mt-1.5 text-[11px] font-semibold text-[#B84A47]">
                      Las contraseñas no coinciden.
                    </p>
                  )}
                  {regConfirmPassword.length >= 8 && regConfirmPassword === password && (
                    <p className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#1A6B40]">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Las contraseñas coinciden</span>
                    </p>
                  )}
                </div>

                {/* 5. Código de referido */}
                <div>
                  <label
                    htmlFor="reg-referral"
                    className="mb-1.5 block text-xs font-semibold text-[#374151]"
                  >
                    Código de referido de un colega (opcional)
                  </label>
                  <div className="relative">
                    <Gift
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8E929B]"
                      aria-hidden="true"
                    />
                    <input
                      id="reg-referral"
                      type="text"
                      placeholder="Ej. REF-AB12CD"
                      value={referralCode}
                      onChange={(e) => setReferralCode(normalizeReferralCode(e.target.value))}
                      className="w-full rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] py-2.5 pl-10 pr-4 font-mono text-xs uppercase text-[#111214] placeholder:font-sans placeholder:normal-case placeholder:text-[#9CA3AF] focus:border-[#111214] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <p className="text-[11px] leading-relaxed text-[#6B7280]">
                  Al crear tu cuenta aceptas nuestros{' '}
                  <Link to={TERMS_ROUTE} className="font-semibold text-[#111214] underline">
                    Términos de Uso
                  </Link>{' '}
                  y la{' '}
                  <Link to={PRIVACY_ROUTE} className="font-semibold text-[#111214] underline">
                    Política de Privacidad
                  </Link>
                  .
                </p>

                <button
                  type="submit"
                  disabled={loading}
                  className="mt-2 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#111214] px-6 py-3 text-sm font-semibold text-white hover:bg-black disabled:opacity-60 transition-colors"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <>
                      <span>Continuar y completar perfil</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </form>
            )}

            {/* ONE-TIME ADMIN SETUP FORM */}
            {mode === 'admin_setup' && (
              <form
                onSubmit={handleAdminSetupSubmit}
                className="mt-6 space-y-4"
                data-testid="admin-setup-form"
              >
                <div>
                  <span className="inline-flex rounded-full bg-[#111214] px-3 py-1 font-mono text-[10px] font-bold text-[#E8EE63]">
                    ACTIVACIÓN ÚNICA · ROL ADMIN
                  </span>
                  <h2 className="mt-2.5 font-display text-2xl font-bold text-[#111214]">
                    Configura tu clave de Administrador
                  </h2>
                  <p className="mt-1 text-xs text-[#6B7280]">
                    Define la contraseña personal para{' '}
                    <strong className="font-mono text-[#111214]">{ADMIN_EMAIL}</strong>. Una vez guardada, este formulario se bloqueará automáticamente.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="admin-new-pass"
                    className="mb-1.5 block text-xs font-semibold text-[#374151]"
                  >
                    Nueva contraseña personal (mínimo 8 caracteres)
                  </label>
                  <input
                    id="admin-new-pass"
                    type="password"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    minLength={8}
                    className="w-full rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] px-4 py-3 text-sm text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="admin-confirm-pass"
                    className="mb-1.5 block text-xs font-semibold text-[#374151]"
                  >
                    Confirmar contraseña
                  </label>
                  <input
                    id="admin-confirm-pass"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    minLength={8}
                    className="w-full rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] px-4 py-3 text-sm text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#111214] px-6 py-3 text-sm font-semibold text-[#E8EE63] hover:bg-black disabled:opacity-60 transition-colors"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <>
                      <span>Activar cuenta Admin y entrar</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </form>
            )}
          </section>
        </div>
      </main>
    </div>
  );
};
