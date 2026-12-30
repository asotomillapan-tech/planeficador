import React, { useEffect, useRef, useState } from 'react';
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
  isUfroInstitutionalEmail,
  isValidEmailFormat,
  isValidSixDigitCode,
  normalizeReferralCode,
  validatePasswordRotation,
  validatePasswordStrength,
} from '../utils/authValidation';
import {
  completeAdminFirstSetup,
  confirmPasswordReset,
  fetchBootstrapStatus,
  loginWithEmail,
  loginWithGoogleCredential,
  registerWithUfroEmail,
  requestPasswordResetCode,
  rotatePassword,
} from '../services/authClient';
import {
  CATALOG_ROUTE,
  LANDING_ROUTE,
  PRIVACY_ROUTE,
  TERMS_ROUTE,
} from '../utils/routingAndOnboarding';

type AuthMode = 'login' | 'register' | 'forgot_password' | 'admin_setup';

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
            auto_select?: boolean;
          }) => void;
          renderButton: (
            element: HTMLElement,
            options: Record<string, string | number>
          ) => void;
        };
      };
    };
  }
}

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

  // Forgot password / OTP reset fields
  const [resetStep, setResetStep] = useState<'request' | 'confirm'>('request');
  const [resetCode, setResetCode] = useState('');

  // Optional referral code from invite link
  const [referralCode, setReferralCode] = useState(() => {
    if (typeof window === 'undefined') return '';
    const refParam = new URLSearchParams(window.location.search).get('ref') || '';
    return normalizeReferralCode(refParam);
  });

  // Admin first-setup / password change fields
  const [adminSetupToken, setAdminSetupToken] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const googleBtnRef = useRef<HTMLDivElement | null>(null);
  const referralRef = useRef(referralCode);
  referralRef.current = referralCode;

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

  // Load Google Identity Services button when GOOGLE_CLIENT_ID is configured on the server
  useEffect(() => {
    const clientId = bootstrap?.googleClientId;
    if (!clientId || (mode !== 'login' && mode !== 'register')) return;
    let cancelled = false;

    const mountButton = () => {
      if (cancelled || !googleBtnRef.current || !window.google?.accounts?.id) return;
      googleBtnRef.current.innerHTML = '';
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async (resp) => {
          if (!resp.credential) return;
          setError(null);
          setInfoMessage(null);
          setLoading(true);
          try {
            const { user } = await loginWithGoogleCredential({
              credential: resp.credential,
              referralCode: referralRef.current.trim()
                ? normalizeReferralCode(referralRef.current)
                : undefined,
            });
            onAuthSuccess(user);
          } catch (err) {
            setError(
              err instanceof Error
                ? err.message
                : 'No se pudo iniciar sesión con Google. Intenta nuevamente.'
            );
          } finally {
            setLoading(false);
          }
        },
      });
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        type: 'standard',
        theme: 'outline',
        size: 'large',
        shape: 'pill',
        text: mode === 'register' ? 'signup_with' : 'continue_with',
        locale: 'es',
        width: 340,
      });
    };

    if (window.google?.accounts?.id) {
      mountButton();
      return () => {
        cancelled = true;
      };
    }

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existingScript) {
      existingScript.addEventListener('load', mountButton);
      return () => {
        cancelled = true;
        existingScript.removeEventListener('load', mountButton);
      };
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = mountButton;
    document.head.appendChild(script);
    return () => {
      cancelled = true;
    };
  }, [bootstrap?.googleClientId, mode, onAuthSuccess]);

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
          'Tu cuenta administradora está lista para activar su contraseña personal usando el token de activación del servidor.'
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

  const handleRequestPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    if (!isValidEmailFormat(email)) {
      setError('Ingresa un correo electrónico válido.');
      return;
    }
    setLoading(true);
    try {
      const res = await requestPasswordResetCode(email.trim());
      setInfoMessage(res.message);
      setResetStep('confirm');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No pudimos enviar el código de recuperación.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    if (!isValidEmailFormat(email)) {
      setError('Ingresa un correo electrónico válido.');
      return;
    }
    if (!isValidSixDigitCode(resetCode)) {
      setError('Ingresa el código numérico de 6 dígitos enviado a tu correo.');
      return;
    }
    const validation = validatePasswordRotation({ newPassword, confirmPassword });
    if (!validation.valid) {
      setError(validation.reason || 'Revisa la nueva contraseña.');
      return;
    }
    setLoading(true);
    try {
      const { user } = await confirmPasswordReset({
        email: email.trim(),
        code: resetCode.trim(),
        newPassword,
        confirmPassword,
      });
      onAuthSuccess(user);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No pudimos restablecer tu contraseña.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleAdminSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!adminSetupToken.trim()) {
      setError('Ingresa el token ADMIN_SETUP_TOKEN configurado en el servidor.');
      return;
    }
    const validation = validatePasswordRotation({ newPassword, confirmPassword });
    if (!validation.valid) {
      setError(validation.reason || 'Revisa la contraseña ingresada.');
      return;
    }

    setLoading(true);
    try {
      const { user } = await completeAdminFirstSetup({
        email: ADMIN_EMAIL,
        setupToken: adminSetupToken.trim(),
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
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#111214] font-display text-xs font-bold text-[#38BDF8]">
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
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0057FF] text-white">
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
          <section className="lg:col-span-5 flex flex-col justify-between rounded-[32px] bg-[#0057FF] p-7 sm:p-9 text-white">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#111214] font-display text-xs font-bold text-[#38BDF8]">
                    PE
                  </span>
                  <span className="font-display text-xl font-bold tracking-tight">PlanEFIcador</span>
                </div>
                <span className="font-mono text-[11px] font-bold tracking-wider uppercase text-white/80">
                  CHILE · ACCESO ABIERTO
                </span>
              </div>

              <h1 className="mt-7 font-display text-3xl sm:text-4xl font-bold leading-[1.08] tracking-tight">
                Tus clases y entrenamientos en la nube.
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-white/85">
                Planificaciones MINEDUC, gestión de cursos o planteles, comunidad de colegas y soporte offline en cancha.
              </p>

              <ul className="mt-6 space-y-3 text-xs font-medium text-white/90">
                <li className="flex items-start gap-2.5">
                  <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Registro gratuito abierto a docentes, practicantes y entrenadores de todo Chile (con Google o correo).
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
                <p className="font-mono text-[11px] font-semibold text-[#38BDF8]">
                  PRIMER ACCESO ADMIN
                </p>
                <p className="mt-1 text-xs text-white/85">
                  La cuenta administradora aún no define su contraseña personal.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setInfoMessage(null);
                    setMode('admin_setup');
                  }}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#0057FF] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#0046D1]"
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
                      ? 'bg-[#111214] text-[#38BDF8]'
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
                className="mt-5 flex items-start gap-2 rounded-2xl bg-[#E8F0FF] px-4 py-3 text-xs font-medium text-[#003EB8]"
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
                    Ingresa con tu correo registrado o con Google para sincronizar tus planificaciones y cursos.
                  </p>
                </div>

                {bootstrap?.googleAuthEnabled && (
                  <div className="space-y-3">
                    <div ref={googleBtnRef} className="flex justify-center min-h-[44px]" />
                    <div className="relative flex items-center py-1">
                      <div className="flex-grow border-t border-[#E5E7EB]" />
                      <span className="mx-3 shrink-0 text-[11px] font-medium text-[#8E929B]">
                        o con tu correo
                      </span>
                      <div className="flex-grow border-t border-[#E5E7EB]" />
                    </div>
                  </div>
                )}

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
                      placeholder="profe@colegio.cl o tu correo personal"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      className="w-full rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] py-3 pl-10 pr-4 text-sm text-[#111214] placeholder:text-[#9CA3AF] focus:border-[#111214] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label
                      htmlFor="login-password"
                      className="block text-xs font-semibold text-[#374151]"
                    >
                      Contraseña
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setInfoMessage(null);
                        setResetStep('request');
                        setResetCode('');
                        setNewPassword('');
                        setConfirmPassword('');
                        setMode('forgot_password');
                      }}
                      className="text-[11px] font-semibold text-[#525866] hover:text-[#111214] underline-offset-2 hover:underline"
                    >
                      ¿Olvidaste tu contraseña?
                    </button>
                  </div>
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

            {/* FORGOT / RESET PASSWORD FORM */}
            {mode === 'forgot_password' && (
              <form
                onSubmit={
                  resetStep === 'request' ? handleRequestPasswordReset : handleConfirmPasswordReset
                }
                className="mt-6 space-y-4"
                data-testid="forgot-password-form"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError(null);
                      setInfoMessage(null);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#525866] hover:text-[#111214]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Volver a iniciar sesión</span>
                  </button>
                  <h2 className="mt-2 font-display text-2xl font-bold text-[#111214]">
                    Recupera tu contraseña
                  </h2>
                  <p className="mt-1 text-xs text-[#6B7280]">
                    {resetStep === 'request'
                      ? 'Te enviaremos un código de 6 dígitos a tu correo para crear una nueva contraseña.'
                      : 'Ingresa el código de 6 dígitos que enviamos a tu correo y define tu nueva contraseña.'}
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="reset-email"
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
                      id="reset-email"
                      type="email"
                      autoComplete="email"
                      placeholder="profe@colegio.cl"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      className="w-full rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] py-3 pl-10 pr-4 text-sm text-[#111214] placeholder:text-[#9CA3AF] focus:border-[#111214] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                {resetStep === 'confirm' && (
                  <>
                    <div>
                      <label
                        htmlFor="reset-code"
                        className="mb-1.5 block text-xs font-semibold text-[#374151]"
                      >
                        Código de 6 dígitos
                      </label>
                      <input
                        id="reset-code"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        placeholder="123456"
                        value={resetCode}
                        onChange={(e) => setResetCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        required
                        className="w-full rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] px-4 py-3 font-mono text-base tracking-[0.35em] text-center text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="reset-new-pass"
                        className="mb-1.5 block text-xs font-semibold text-[#374151]"
                      >
                        Nueva contraseña (mínimo 8 caracteres)
                      </label>
                      <input
                        id="reset-new-pass"
                        type={showPassword ? 'text' : 'password'}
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
                        htmlFor="reset-confirm-pass"
                        className="mb-1.5 block text-xs font-semibold text-[#374151]"
                      >
                        Confirmar nueva contraseña
                      </label>
                      <input
                        id="reset-confirm-pass"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        required
                        minLength={8}
                        className="w-full rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] px-4 py-3 text-sm text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="mt-2 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#111214] px-6 py-3 text-sm font-semibold text-white hover:bg-black disabled:opacity-60 transition-colors"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <>
                      <span>
                        {resetStep === 'request'
                          ? 'Enviar código de recuperación'
                          : 'Guardar nueva contraseña y entrar'}
                      </span>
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
                    Paso 1 de 2 · Abierto a todo Chile
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-bold text-[#111214]">
                    Crea tu cuenta gratuita
                  </h2>
                  <p className="mt-1 text-xs text-[#6B7280]">
                    Disponible para docentes de Educación Física, estudiantes de pedagogía y entrenadores deportivos de todo Chile.
                  </p>
                </div>

                {bootstrap?.googleAuthEnabled && (
                  <div className="space-y-3">
                    <div ref={googleBtnRef} className="flex justify-center min-h-[44px]" />
                    <div className="relative flex items-center py-1">
                      <div className="flex-grow border-t border-[#E5E7EB]" />
                      <span className="mx-3 shrink-0 text-[11px] font-medium text-[#8E929B]">
                        o regístrate con correo
                      </span>
                      <div className="flex-grow border-t border-[#E5E7EB]" />
                    </div>
                  </div>
                )}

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
                      placeholder="profe@colegio.cl o tu correo personal"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      className="w-full rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] py-3 pl-10 pr-4 text-sm text-[#111214] placeholder:text-[#9CA3AF] focus:border-[#111214] focus:bg-white focus:outline-none"
                    />
                  </div>

                  {emailIsUfro && (
                    <p className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#1A6B40]">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Correo institucional UFRO detectado</span>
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
                  <span className="inline-flex rounded-full bg-[#111214] px-3 py-1 font-mono text-[10px] font-bold text-[#38BDF8]">
                    ACTIVACIÓN ÚNICA · ROL ADMIN
                  </span>
                  <h2 className="mt-2.5 font-display text-2xl font-bold text-[#111214]">
                    Configura tu clave de Administrador
                  </h2>
                  <p className="mt-1 text-xs text-[#6B7280]">
                    Requiere el secreto <strong className="font-mono text-[#111214]">ADMIN_SETUP_TOKEN</strong> configurado en el servidor. Una vez guardada, este formulario se bloqueará automáticamente.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="admin-setup-token"
                    className="mb-1.5 block text-xs font-semibold text-[#374151]"
                  >
                    Token de activación del servidor
                  </label>
                  <input
                    id="admin-setup-token"
                    type="password"
                    value={adminSetupToken}
                    onChange={(e) => setAdminSetupToken(e.target.value)}
                    required
                    className="w-full rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] px-4 py-3 font-mono text-sm text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
                  />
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
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#111214] px-6 py-3 text-sm font-semibold text-[#38BDF8] hover:bg-black disabled:opacity-60 transition-colors"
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
