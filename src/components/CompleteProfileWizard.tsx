import React, { useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Camera,
  Check,
  Dumbbell,
  GraduationCap,
  Loader2,
  MapPin,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import type { AuthUser, ProfileContextTag, WorkContextOption } from '../types';
import {
  CLIENT_VOLUME_OPTIONS,
  INTEREST_OPTIONS,
  PROFILE_ROLE_DESCRIPTIONS,
  WORK_CONTEXT_OPTIONS,
  getPersonalizedOfferCopy,
  resolvePersonalizedOffer,
} from '../utils/profileOnboardingLogic';
import { processImageFileToDataUrl } from '../utils/imageUpload';
import { completeUserProfile } from '../services/authClient';
import { UserAvatar } from './UserAvatar';

interface CompleteProfileWizardProps {
  user: AuthUser;
  onCompleted: (updatedUser: AuthUser, openPricing?: boolean) => void;
  onLogout?: () => void;
}

const AVATAR_SWATCHES = ['#111214', '#9884F4', '#7CD4FA', '#85E8A8', '#F26666', '#E8EE63'];

export const CompleteProfileWizard: React.FC<CompleteProfileWizardProps> = ({
  user,
  onCompleted,
  onLogout,
}) => {
  const [profileContexts, setProfileContexts] = useState<ProfileContextTag[]>(
    user.profileContexts && user.profileContexts.length > 0 ? user.profileContexts : []
  );
  const [age, setAge] = useState<string>(user.age ? String(user.age) : '');
  const [institution, setInstitution] = useState(user.institution || '');
  const [city, setCity] = useState(user.city || '');
  const [specialty, setSpecialty] = useState(user.specialty || '');
  const [bio, setBio] = useState(user.bio || '');
  const [workContext, setWorkContext] = useState<WorkContextOption | null>(
    user.workContext ?? null
  );
  const [clientVolume, setClientVolume] = useState<string | null>(user.clientVolume ?? null);
  const [interests, setInterests] = useState<string[]>(user.interests ?? []);
  const [avatarColor, setAvatarColor] = useState(user.avatarColor || '#111214');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user.avatarUrl ?? null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const toggleProfileContext = (ctx: ProfileContextTag) => {
    setProfileContexts((prev) =>
      prev.includes(ctx) ? prev.filter((item) => item !== ctx) : [...prev, ctx]
    );
  };

  const toggleInterest = (id: string) => {
    setInterests((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const liveOfferCode = useMemo(
    () =>
      resolvePersonalizedOffer({
        profileContexts,
        workContext,
        interests,
      }),
    [profileContexts, workContext, interests]
  );

  const liveOffer = useMemo(() => getPersonalizedOfferCopy(liveOfferCode), [liveOfferCode]);

  const handlePhotoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploadingPhoto(true);
    try {
      const dataUrl = await processImageFileToDataUrl(file, { mode: 'avatar' });
      setAvatarUrl(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo procesar la foto.');
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (openPricingAfter = false) => {
    setError(null);
    const parsedAge = age.trim() ? Number(age.trim()) : null;
    if (parsedAge !== null && (!Number.isInteger(parsedAge) || parsedAge < 14 || parsedAge > 100)) {
      setError('Si ingresas tu edad, debe ser un número entero entre 14 y 100.');
      return;
    }

    setSaving(true);
    try {
      const { user: updated } = await completeUserProfile({
        profileContexts,
        age: parsedAge,
        institution: institution.trim(),
        city: city.trim(),
        specialty: specialty.trim(),
        bio: bio.trim(),
        workContext,
        clientVolume,
        interests,
        avatarColor,
        avatarUrl,
      });
      onCompleted(updated, openPricingAfter);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar tu perfil.');
    } finally {
      setSaving(false);
    }
  };

  const handleSkip = async () => {
    setError(null);
    setSaving(true);
    try {
      const { user: updated } = await completeUserProfile({ skip: true });
      onCompleted(updated, false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo continuar.');
    } finally {
      setSaving(false);
    }
  };

  const renderRoleIcon = (id: ProfileContextTag) => {
    if (id === 'estudiante') return <GraduationCap className="h-5 w-5" aria-hidden="true" />;
    if (id === 'entrenador') return <Dumbbell className="h-5 w-5" aria-hidden="true" />;
    return <Users className="h-5 w-5" aria-hidden="true" />;
  };

  return (
    <div
      className="min-h-screen bg-[#FAFBFD] text-[#111214] flex flex-col"
      data-testid="complete-profile-wizard"
    >
      {/* Clean Header */}
      <header className="border-b border-black/[0.05] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1100px] items-center justify-between gap-4 px-4 sm:px-8">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#111214] font-display text-xs font-bold text-[#E8EE63]">
              PE
            </span>
            <span className="font-display text-base sm:text-lg font-bold tracking-tight">
              PlanEFIcador
            </span>
            <span className="font-mono text-[10px] font-bold tracking-wider uppercase text-[#6B7280]">
              BETA
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSkip()}
              className="min-h-[40px] rounded-full px-3.5 py-2 text-xs font-semibold text-[#525866] hover:bg-[#F4F5F7] hover:text-[#111214] transition-colors whitespace-nowrap"
            >
              Omitir por ahora
            </button>
            {onLogout && (
              <button
                type="button"
                disabled={saving}
                onClick={onLogout}
                className="hidden sm:inline-flex min-h-[40px] items-center rounded-full border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-medium text-[#6B7280] hover:text-[#111214]"
              >
                Salir
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1040px] flex-1 px-4 py-6 sm:px-8 sm:py-10">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-8"
        >
          {/* Intro Header */}
          <div className="max-w-2xl space-y-2">
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#503BB0]">
              Paso 2 de 2 · Completa tu perfil (Opcional)
            </p>
            <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#111214]">
              Hola {user.name.split(' ')[0]}, adapta PlanEFIcador a tu realidad
            </h1>
            <p className="text-sm leading-relaxed text-[#525866]">
              Todo lo que ves aquí es opcional y puedes modificarlo cuando quieras. Nos ayuda a ajustar tus accesos y mostrarte recomendaciones o beneficios acordes a cómo trabajas.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-2xl bg-[#FCEEEC] px-4 py-3 text-xs font-semibold text-[#B84A47]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {/* SECTION 1: Profile Role Selection with Clear Differences */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold text-[#111214]">
                  1. ¿Cuál es tu perfil? (puedes elegir uno o varios)
                </h2>
                <p className="text-xs text-[#6B7280]">
                  Cada perfil prioriza herramientas distintas dentro de la aplicación.
                </p>
              </div>
              {profileContexts.length > 0 && (
                <span className="font-mono text-xs font-semibold text-[#111214]">
                  {profileContexts.length} seleccionado{profileContexts.length === 1 ? '' : 's'}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {PROFILE_ROLE_DESCRIPTIONS.map((role) => {
                const selected = profileContexts.includes(role.id);
                return (
                  <button
                    key={role.id}
                    type="button"
                    data-testid={`profile-role-card-${role.id}`}
                    onClick={() => toggleProfileContext(role.id)}
                    className={`flex flex-col justify-between rounded-[26px] border p-5 text-left transition-all ${
                      selected
                        ? 'border-[#111214] bg-white ring-2 ring-[#111214] shadow-[0_10px_28px_rgba(17,18,20,0.08)]'
                        : 'border-[#E6E8EE] bg-white hover:border-[#111214]/40'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`flex h-10 w-10 items-center justify-center rounded-2xl ${role.accentBg} ${role.accentText}`}
                        >
                          {renderRoleIcon(role.id)}
                        </span>
                        <span
                          className={`flex h-6 w-6 items-center justify-center rounded-full border transition-colors ${
                            selected
                              ? 'border-[#111214] bg-[#111214] text-[#E8EE63]'
                              : 'border-[#D1D5DB] bg-[#F9FAFB]'
                          }`}
                          aria-hidden="true"
                        >
                          {selected && <Check className="h-3.5 w-3.5" />}
                        </span>
                      </div>

                      <h3 className="mt-4 font-display text-base font-bold text-[#111214]">
                        {role.title}
                      </h3>
                      <p className="mt-0.5 text-[11px] font-medium text-[#6B7280]">
                        {role.subtitle}
                      </p>
                      <p className="mt-2.5 text-xs leading-relaxed text-[#4B5563]">
                        {role.description}
                      </p>
                    </div>

                    <ul className="mt-4 space-y-1.5 border-t border-[#F1F2F5] pt-3">
                      {role.highlights.map((h) => (
                        <li
                          key={h}
                          className="flex items-start gap-1.5 text-[11px] leading-snug text-[#374151]"
                        >
                          <Check
                            className="mt-0.5 h-3 w-3 shrink-0 text-[#111214]"
                            aria-hidden="true"
                          />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </button>
                );
              })}
            </div>

            {/* Dynamic Personalized Offer Banner */}
            {liveOffer && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                data-testid="personalized-offer-banner"
                className={`rounded-[26px] p-5 sm:p-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between ${
                  liveOfferCode === 'coach_3m_2990'
                    ? 'bg-[#111214] text-white'
                    : 'bg-[#F3F4F8] text-[#111214] border border-[#E5E7EB]'
                }`}
              >
                <div className="space-y-1.5 max-w-2xl">
                  <div className="flex items-center gap-2 font-mono text-[11px] font-bold">
                    <Sparkles
                      className={`h-3.5 w-3.5 ${
                        liveOfferCode === 'coach_3m_2990' ? 'text-[#E8EE63]' : 'text-[#503BB0]'
                      }`}
                      aria-hidden="true"
                    />
                    <span
                      className={
                        liveOfferCode === 'coach_3m_2990' ? 'text-[#E8EE63]' : 'text-[#503BB0]'
                      }
                    >
                      {liveOffer.badge}
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-bold">{liveOffer.title}</h3>
                  <p
                    className={`text-xs leading-relaxed ${
                      liveOfferCode === 'coach_3m_2990' ? 'text-white/80' : 'text-[#4B5563]'
                    }`}
                  >
                    {liveOffer.description}
                  </p>
                  <p
                    className={`font-mono text-xs font-semibold ${
                      liveOfferCode === 'coach_3m_2990' ? 'text-[#E8EE63]' : 'text-[#111214]'
                    }`}
                  >
                    {liveOffer.priceHighlight}
                  </p>
                </div>

                {liveOfferCode === 'coach_3m_2990' && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSubmit(true)}
                    className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-full bg-[#E8EE63] px-5 py-2.5 text-xs font-bold text-[#111214] hover:bg-[#dfe651] transition-colors whitespace-nowrap"
                  >
                    <span>Guardar y ver Plan Entrenador</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </motion.div>
            )}
          </section>

          {/* SECTION 2: Optional Personal & Work Context Details */}
          <section className="rounded-[28px] border border-[#E6E8EE] bg-white p-5 sm:p-7 space-y-6">
            <div>
              <h2 className="font-display text-lg font-bold text-[#111214]">
                2. Tu contexto y foto de perfil (opcional)
              </h2>
              <p className="text-xs text-[#6B7280]">
                Completa solo lo que desees compartir para personalizar tu espacio y futuras recomendaciones.
              </p>
            </div>

            {/* Avatar Photo + Color Row */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center justify-between border-b border-[#F1F2F5] pb-5">
              <div className="flex items-center gap-4">
                <UserAvatar
                  name={user.name}
                  initials={user.avatarInitials}
                  color={avatarColor}
                  avatarUrl={avatarUrl}
                  size="lg"
                />
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-[#111214]">Foto de perfil</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => void handlePhotoFile(e)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingPhoto}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#F4F5F7] px-3.5 py-1.5 text-xs font-semibold text-[#111214] hover:bg-[#E8EAEE] transition-colors"
                    >
                      {uploadingPhoto ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{avatarUrl ? 'Cambiar foto' : 'Subir foto'}</span>
                    </button>
                    {avatarUrl && (
                      <button
                        type="button"
                        onClick={() => setAvatarUrl(null)}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-[#B84A47] hover:bg-[#FCEEEC]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Quitar</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-[#6B7280]">Color de avatar</p>
                <div className="flex items-center gap-2">
                  {AVATAR_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Color ${hex}`}
                      onClick={() => setAvatarColor(hex)}
                      style={{ backgroundColor: hex }}
                      className={`h-7 w-7 rounded-full border transition-transform ${
                        avatarColor === hex
                          ? 'scale-110 ring-2 ring-[#111214] ring-offset-2 border-white'
                          : 'border-black/15'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Basic Context Inputs */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label htmlFor="onb-age" className="mb-1.5 block text-xs font-semibold text-[#374151]">
                  Edad (opcional)
                </label>
                <input
                  id="onb-age"
                  type="number"
                  min={14}
                  max={100}
                  inputMode="numeric"
                  placeholder="Ej. 26"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="w-full rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2.5 text-sm text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="onb-institution"
                  className="mb-1.5 block text-xs font-semibold text-[#374151]"
                >
                  Lugar donde trabajas o estudias
                </label>
                <div className="relative">
                  <Building2
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8E929B]"
                    aria-hidden="true"
                  />
                  <input
                    id="onb-institution"
                    type="text"
                    placeholder="Ej. Liceo, Universidad de La Frontera, Club Deportivo..."
                    value={institution}
                    onChange={(e) => setInstitution(e.target.value)}
                    className="w-full rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] py-2.5 pl-10 pr-4 text-sm text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="onb-city" className="mb-1.5 block text-xs font-semibold text-[#374151]">
                  Ciudad / Comuna
                </label>
                <div className="relative">
                  <MapPin
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8E929B]"
                    aria-hidden="true"
                  />
                  <input
                    id="onb-city"
                    type="text"
                    placeholder="Ej. Temuco"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] py-2.5 pl-10 pr-4 text-sm text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="onb-specialty"
                  className="mb-1.5 block text-xs font-semibold text-[#374151]"
                >
                  Especialidad o deporte principal
                </label>
                <input
                  id="onb-specialty"
                  type="text"
                  placeholder="Ej. Atletismo, Básquetbol, Entrenamiento Funcional, 1° Ciclo..."
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                  className="w-full rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2.5 text-sm text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="onb-bio" className="mb-1.5 block text-xs font-semibold text-[#374151]">
                  Breve descripción (opcional)
                </label>
                <input
                  id="onb-bio"
                  type="text"
                  placeholder="Ej. Profesor de EF enfocado en deportes colectivos y vida activa."
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2.5 text-sm text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {/* Work Context & Volume for Personalized Offers */}
            <div className="space-y-4 border-t border-[#F1F2F5] pt-5">
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#374151]">
                  ¿En qué entorno te desempeñas principalmente? (opcional)
                </p>
                <div className="flex flex-wrap gap-2">
                  {WORK_CONTEXT_OPTIONS.map((opt) => {
                    const active = workContext === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setWorkContext(active ? null : opt.id)}
                        className={`min-h-[38px] rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                          active
                            ? 'border-[#111214] bg-[#111214] text-white'
                            : 'border-[#E5E7EB] bg-[#F9FAFB] text-[#4B5563] hover:text-[#111214]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#374151]">
                  ¿Cuántos estudiantes o clientes gestionas aproximadamente? (opcional)
                </p>
                <div className="flex flex-wrap gap-2">
                  {CLIENT_VOLUME_OPTIONS.map((opt) => {
                    const active = clientVolume === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setClientVolume(active ? null : opt.id)}
                        className={`min-h-[38px] rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                          active
                            ? 'border-[#111214] bg-[#111214] text-white'
                            : 'border-[#E5E7EB] bg-[#F9FAFB] text-[#4B5563] hover:text-[#111214]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#374151]">
                  ¿Qué herramientas te gustaría aprovechar más? (opcional · para ofertas a medida)
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {INTEREST_OPTIONS.map((opt) => {
                    const checked = interests.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => toggleInterest(opt.id)}
                        className={`flex min-h-[42px] items-center gap-2.5 rounded-2xl border px-3.5 py-2 text-left text-xs font-medium transition-colors ${
                          checked
                            ? 'border-[#111214] bg-[#F4F5F7] text-[#111214]'
                            : 'border-[#E5E7EB] bg-white text-[#525866] hover:border-[#D1D5DB]'
                        }`}
                      >
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            checked
                              ? 'border-[#111214] bg-[#111214] text-[#E8EE63]'
                              : 'border-[#CBD5E1] bg-white'
                          }`}
                          aria-hidden="true"
                        >
                          {checked && <Check className="h-3 w-3" />}
                        </span>
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* Bottom Action Bar */}
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between pb-6">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSkip()}
              className="inline-flex min-h-[46px] items-center justify-center rounded-full border border-[#E5E7EB] bg-white px-6 py-2.5 text-xs font-semibold text-[#525866] hover:text-[#111214] transition-colors"
            >
              Completar después y entrar
            </button>

            <button
              type="button"
              data-testid="complete-profile-submit-btn"
              disabled={saving}
              onClick={() => void handleSubmit(false)}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-[#111214] px-7 py-3 text-sm font-semibold text-[#E8EE63] hover:bg-black disabled:opacity-60 transition-colors"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <>
                  <span>Guardar perfil y entrar a PlanEFIcador</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </motion.div>
      </main>
    </div>
  );
};
