import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  Compass,
  FilePenLine,
  GraduationCap,
  LayoutGrid,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import { SubscriptionTier, UserRoleMode } from '../types';
import { CATALOG_ROUTE, PRIVACY_ROUTE, TERMS_ROUTE } from '../utils/routingAndOnboarding';
import { applyPageSeo } from '../utils/seo';

export interface EnterAppOptions {
  roleMode?: UserRoleMode;
  subscriptionTier?: SubscriptionTier;
  targetPath?: string;
  openTour?: boolean;
  authMode?: 'login' | 'register';
}

interface LandingPageProps {
  onEnterApp: (options?: EnterAppOptions) => void;
}

type PreviewSlide = 'overview' | 'feed' | 'collab';

const HERO_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const LandingPage: React.FC<LandingPageProps> = ({ onEnterApp }) => {
  const [previewSlide, setPreviewSlide] = useState<PreviewSlide>('overview');

  useEffect(() => {
    applyPageSeo({
      title: 'PlanEFIcador · Planificación de Educación Física y Deporte',
      description:
        'Planifica clases de Educación Física alineadas a las Bases MINEDUC, genera rúbricas, organiza tu Carta Gantt anual, registra notas 1,0 a 7,0 y colabora con colegas.',
      canonicalPath: '/',
    });
  }, []);

  return (
    <div className="min-h-screen bg-white text-[#111214] selection:bg-[#E8EE63] selection:text-[#111214]">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-black/[0.05] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 sm:h-[72px] max-w-[1320px] items-center justify-between gap-8 px-4 sm:px-8">
          <a
            href="#inicio"
            className="flex items-center gap-2.5 whitespace-nowrap focus-visible:outline-2 rounded-lg"
          >
            <span
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#111214] font-display text-xs font-bold text-[#E8EE63]"
              aria-hidden="true"
            >
              PE
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-[#111214]">
              PlanEFIcador
            </span>
          </a>

          <nav
            aria-label="Secciones principales"
            className="hidden md:flex items-center gap-8 text-sm font-medium text-[#4B5563]"
          >
            <a href="#funcionalidades" className="whitespace-nowrap transition-colors hover:text-[#111214]">
              Funciones
            </a>
            <a href="#comunidad" className="whitespace-nowrap transition-colors hover:text-[#111214]">
              Comunidad
            </a>
            <a href="#planes" className="whitespace-nowrap transition-colors hover:text-[#111214]">
              Planes
            </a>
            <Link to={CATALOG_ROUTE} className="whitespace-nowrap transition-colors hover:text-[#111214]">
              Catálogo público
            </Link>
            <Link to={PRIVACY_ROUTE} className="whitespace-nowrap transition-colors hover:text-[#111214]">
              Privacidad
            </Link>
          </nav>

          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => onEnterApp()}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#111214] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#26282E] whitespace-nowrap shrink-0"
          >
            <span>Iniciar sesión</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </motion.button>
        </div>
      </header>

      <main id="inicio" className="mx-auto max-w-[1320px] px-4 sm:px-8 pt-5 sm:pt-7 pb-20 space-y-20 sm:space-y-24">
        {/* HERO SHOWCASE */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.48, ease: HERO_EASE }}
          className="relative overflow-hidden rounded-[32px] sm:rounded-[40px] bg-[#E8EE63] p-6 sm:p-10 lg:p-14"
        >
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-5 space-y-5">
              <p className="font-mono text-xs font-medium text-[#111214]/75">
                Educación Física · Sala Cuna a IV° Medio y Academias
              </p>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-[52px] font-bold leading-[1.04] tracking-[-0.035em] text-[#111214]">
                Planifica, comparte y colabora en un solo lugar
              </h1>

              <p className="text-base sm:text-[17px] leading-relaxed text-[#111214]/80 max-w-md">
                Bases MINEDUC, notas 1,0 a 7,0, revisión con Google Gemini, feed de
                planificaciones públicas y salas colaborativas con chat.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <motion.button
                  type="button"
                  whileHover={{ y: -1, scale: 1.015 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => onEnterApp()}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#111214] px-7 py-3 text-sm font-semibold text-white shadow-[0_12px_28px_rgba(17,18,20,0.18)] hover:bg-[#24262C]"
                >
                  <span>Iniciar sesión</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </motion.button>

                <motion.button
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => onEnterApp({ authMode: 'register' })}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-[#111214] hover:bg-[#F7F8FA]"
                >
                  <Compass className="h-4 w-4" aria-hidden="true" />
                  <span>Crear cuenta gratis</span>
                </motion.button>
              </div>

              <p className="text-xs font-medium text-[#111214]/70">
                Acceso con correo @ufromail.cl · Modo offline en cancha ·{' '}
                <Link to={CATALOG_ROUTE} className="underline hover:text-[#111214]">
                  Explorar catálogo público
                </Link>
              </p>
            </div>

            {/* Right Interactive Product Preview */}
            <div className="lg:col-span-7 space-y-5">
              <motion.div
                initial={{ opacity: 0, y: 18, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.55, delay: 0.1, ease: HERO_EASE }}
                className="rounded-[28px] border-[5px] border-[#111214] bg-white p-4 sm:p-5 shadow-[0_24px_60px_rgba(17,18,20,0.2)]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F2F5] pb-3">
                  <span className="font-display text-base font-bold text-[#111214]">
                    {previewSlide === 'overview'
                      ? 'Resumen'
                      : previewSlide === 'feed'
                      ? 'Feed de Planificaciones'
                      : 'Modo Colaborativo'}
                  </span>

                  <div className="flex items-center gap-1 rounded-full bg-[#F4F5F7] p-1">
                    {(
                      [
                        { id: 'overview', label: 'Resumen', activeBg: 'bg-[#111214] text-white' },
                        { id: 'feed', label: 'Feed', activeBg: 'bg-[#F26666] text-white' },
                        { id: 'collab', label: 'Colaborar', activeBg: 'bg-[#E8EE63] text-[#111214]' },
                      ] as const
                    ).map((item) => {
                      const active = previewSlide === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setPreviewSlide(item.id)}
                          className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                            active ? item.activeBg : 'text-[#6B7280] hover:text-[#111214]'
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-4 min-h-[246px]">
                  <AnimatePresence mode="wait">
                    {previewSlide === 'overview' && (
                      <motion.div
                        key="overview"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.18, ease: HERO_EASE }}
                        className="grid grid-cols-1 gap-3 sm:grid-cols-12"
                      >
                        <div className="space-y-2 sm:col-span-5">
                          <div className="rounded-2xl bg-[#F6F7F9] p-3">
                            <p className="font-mono text-[10px] text-[#8E929B]">08:30 – 10:00</p>
                            <p className="font-display text-xs font-semibold text-[#111214]">
                              5° Básico A · Gimnasio
                            </p>
                            <p className="text-[10px] text-[#6B7280]">OA 1 · Juegos reducidos</p>
                          </div>
                          <div className="rounded-2xl bg-[#F6F7F9] p-3">
                            <p className="font-mono text-[10px] text-[#8E929B]">11:15 – 12:45</p>
                            <p className="font-display text-xs font-semibold text-[#111214]">
                              II° Medio B · Pista
                            </p>
                            <p className="text-[10px] text-[#6B7280]">Principio FITT</p>
                          </div>
                          <div className="rounded-2xl bg-[#E8F3FF] p-3">
                            <p className="font-mono text-[10px] text-[#4B6B8F]">17:30 · Academia</p>
                            <p className="font-display text-xs font-semibold text-[#111214]">
                              Fútbol Sub-14
                            </p>
                            <p className="text-[10px] text-[#4B6B8F]">Sesión sin fecha fija</p>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5 sm:col-span-7">
                          <div className="rounded-2xl bg-[#F26666] p-3.5 text-white flex flex-col justify-between min-h-[104px]">
                            <span className="text-[10px] text-white/80">Hoy</span>
                            <div>
                              <p className="font-display text-sm font-semibold">5° Básico A</p>
                              <p className="text-[10px] text-white/85">Prom. 6,4 · 80% OA</p>
                            </div>
                          </div>
                          <div className="rounded-2xl bg-[#7CD4FA] p-3.5 text-[#111214] flex flex-col justify-between min-h-[104px]">
                            <span className="text-[10px] text-[#111214]/70">Mañana</span>
                            <div>
                              <p className="font-display text-sm font-semibold">II° Medio B</p>
                              <p className="text-[10px] text-[#111214]/75">Prom. 6,2 · 65% OA</p>
                            </div>
                          </div>
                          <div className="rounded-2xl bg-[#9884F4] p-3.5 text-white flex flex-col justify-between min-h-[104px]">
                            <span className="text-[10px] text-white/80">Bloc + IA</span>
                            <div>
                              <p className="font-display text-sm font-semibold">Planificador</p>
                              <p className="text-[10px] text-white/85">Gemini autorizado</p>
                            </div>
                          </div>
                          <div className="rounded-2xl bg-[#85E8A8] p-3.5 text-[#111214] flex flex-col justify-between min-h-[104px]">
                            <span className="text-[10px] text-[#111214]/70">MINEDUC</span>
                            <div>
                              <p className="font-display text-sm font-semibold">Buscador OA</p>
                              <p className="text-[10px] text-[#111214]/75">Sala Cuna a IV° M</p>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}

                    {previewSlide === 'feed' && (
                      <motion.div
                        key="feed"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.18, ease: HERO_EASE }}
                        className="space-y-3"
                      >
                        <div className="rounded-2xl bg-[#F6F7F9] p-4 space-y-2.5">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F26666] text-xs font-bold text-white">
                              EF
                            </span>
                            <div>
                              <p className="text-xs font-bold text-[#111214]">Comunidad PlanEFIcador</p>
                              <p className="text-[10px] text-[#6B7280]">Perfil público · /u/usuario</p>
                            </div>
                          </div>
                          <p className="text-xs text-[#374151]">
                            Comparte tus clases en el feed público, conecta con colegas por nombre y expón tus planificaciones.
                          </p>
                          <div className="rounded-xl bg-white p-3 border border-[#ECEEF2]">
                            <p className="font-display text-xs font-bold text-[#111214]">
                              Planificación pública descargable en PDF
                            </p>
                            <p className="mt-0.5 text-[10px] text-[#6B7280]">
                              Alineada a Bases MINEDUC · Clonable en un clic
                            </p>
                          </div>
                          <div className="flex items-center gap-4 text-[11px] font-semibold text-[#525866]">
                            <span>Me gusta</span>
                            <span>Comentarios</span>
                            <span className="text-[#111214]">Clonar a mi biblioteca</span>
                          </div>
                        </div>
                      </motion.div>
                    )}

                    {previewSlide === 'collab' && (
                      <motion.div
                        key="collab"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.18, ease: HERO_EASE }}
                        className="grid grid-cols-1 gap-3 sm:grid-cols-12"
                      >
                        <div className="rounded-2xl bg-[#F6F7F9] p-3.5 sm:col-span-7 space-y-2">
                          <p className="font-mono text-[10px] font-semibold text-[#6B7280]">
                            SALA COLABORATIVA · EQUIPO DOCENTE
                          </p>
                          <p className="font-display text-sm font-bold text-[#111214]">
                            Planificación compartida por bloques
                          </p>
                          <p className="text-xs text-[#525866]">
                            Editen objetivo, desarrollo y DUA juntos antes de exportar el PDF.
                          </p>
                        </div>
                        <div className="rounded-2xl bg-[#111214] p-3.5 text-white sm:col-span-5 space-y-2">
                          <p className="text-[10px] font-semibold text-[#E8EE63]">Chat de equipo</p>
                          <div className="rounded-xl bg-white/10 p-2 text-[11px]">
                            <strong>Colega:</strong> ¿Ajustamos tiempos del desarrollo?
                          </div>
                          <div className="rounded-xl bg-[#E8EE63] p-2 text-[11px] text-[#111214]">
                            <strong>Tú:</strong> Listo, sumé 5 min de activación.
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Color-coded mini dock preview */}
                <div className="mt-3.5 flex justify-center">
                  <div className="inline-flex items-center gap-1 rounded-full bg-[#F2F3F6] px-2 py-1 text-[10px] font-semibold">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#111214] px-2.5 py-1 text-white">
                      <LayoutGrid className="h-3 w-3" aria-hidden="true" />
                      Resumen
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[#B84A47]">
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      Feed
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[#503BB0]">
                      <FilePenLine className="h-3 w-3" aria-hidden="true" />
                      Bloc
                    </span>
                    <span className="hidden sm:inline-flex items-center gap-1 rounded-full px-2 py-1 text-[#5C5E12]">
                      <MessageSquare className="h-3 w-3" aria-hidden="true" />
                      Colaborar
                    </span>
                    <span className="hidden sm:inline-flex items-center gap-1 rounded-full px-2 py-1 text-[#0E5B7D]">
                      <Calendar className="h-3 w-3" aria-hidden="true" />
                      Agenda
                    </span>
                  </div>
                </div>
              </motion.div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 px-1">
                <div className="flex items-start gap-2.5">
                  <span className="font-display text-base font-bold text-[#111214] shrink-0">(1)</span>
                  <p className="text-xs leading-relaxed text-[#111214]/80">
                    Planificaciones MINEDUC, notas 1,0 a 7,0, calendario y PDFs con diseño limpio.
                  </p>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="font-display text-base font-bold text-[#111214] shrink-0">(2)</span>
                  <p className="text-xs leading-relaxed text-[#111214]/80">
                    Comparte tus clases en el feed público y planifica con amigos usando el chat.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </motion.section>

        {/* BENTO CAPABILITIES */}
        <section id="funcionalidades" className="scroll-mt-24 space-y-6">
          <div className="max-w-xl space-y-2">
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#111214]">
              Todo lo esencial, sin ruido
            </h2>
            <p className="text-base text-[#525866]">
              Cada sección tiene su propio color para moverte en segundos.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <motion.article
              whileHover={{ y: -2 }}
              className="lg:col-span-7 flex flex-col justify-between rounded-[30px] bg-[#9884F4] p-7 text-white"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-white/80">Planificador + IA</span>
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                  Bloc minimalista con Google Gemini autorizado
                </h3>
                <p className="text-sm text-white/90 max-w-lg">
                  Revisa cumplimiento curricular, recibe sugerencias o corrige manteniendo tu tono
                  solo cuando tú lo autorices.
                </p>
              </div>
              <p className="mt-6 text-xs font-semibold text-white/85">
                Exportación a PDF orgánico y Excel
              </p>
            </motion.article>

            <motion.article
              id="comunidad"
              whileHover={{ y: -2 }}
              className="lg:col-span-5 scroll-mt-24 flex flex-col justify-between rounded-[30px] bg-[#F26666] p-7 text-white"
            >
              <div className="space-y-3">
                <span className="font-mono text-xs text-white/80">Feed comunitario</span>
                <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                  Expón y descubre planificaciones reales
                </h3>
                <p className="text-sm text-white/90">
                  Publica tus mejores clases, comenta, guarda ideas de colegas y clónalas en un
                  clic a tu biblioteca.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onEnterApp({ targetPath: '/app/feed' })}
                className="mt-6 inline-flex w-fit items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#111214]"
              >
                <span>Explorar feed</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </motion.article>

            <motion.article
              whileHover={{ y: -2 }}
              className="lg:col-span-4 flex flex-col justify-between rounded-[30px] bg-[#E8EE63] p-7 text-[#111214]"
            >
              <div className="space-y-2.5">
                <span className="font-mono text-xs text-[#111214]/70">Colaboración + Chat</span>
                <h3 className="font-display text-xl font-bold">Planifica en equipo</h3>
                <p className="text-sm text-[#111214]/80">
                  Crea salas con amigos para redactar unidades juntos y coordinar cambios en el chat.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onEnterApp({ targetPath: '/app/colaborar' })}
                className="mt-5 inline-flex w-fit items-center gap-1.5 text-xs font-bold text-[#111214] hover:underline"
              >
                <span>Abrir salas</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </motion.article>

            <motion.article
              whileHover={{ y: -2 }}
              className="lg:col-span-4 flex flex-col justify-between rounded-[30px] bg-[#7CD4FA] p-7 text-[#111214]"
            >
              <div className="space-y-2.5">
                <span className="font-mono text-xs text-[#111214]/70">Calendario</span>
                <h3 className="font-display text-xl font-bold">Agenda con o sin fechas</h3>
                <p className="text-sm text-[#111214]/80">
                  Programa evaluaciones con alertas o trabaja por microciclos libres en academias.
                </p>
              </div>
              <span className="mt-5 text-xs font-semibold text-[#111214]/75">
                Vista diaria y semanal
              </span>
            </motion.article>

            <motion.article
              whileHover={{ y: -2 }}
              className="lg:col-span-4 flex flex-col justify-between rounded-[30px] bg-[#85E8A8] p-7 text-[#111214]"
            >
              <div className="space-y-2.5">
                <span className="font-mono text-xs text-[#111214]/70">Cursos y OA</span>
                <h3 className="font-display text-xl font-bold">Notas 1,0 a 7,0 y MINEDUC</h3>
                <p className="text-sm text-[#111214]/80">
                  Listas de cursos, promedios automáticos y buscador de OA de Sala Cuna a IV° Medio.
                </p>
              </div>
              <span className="mt-5 text-xs font-semibold text-[#111214]/75">
                Bases descargables en PDF
              </span>
            </motion.article>
          </div>
        </section>

        {/* PARA QUIÉN */}
        <section id="para-quien" className="scroll-mt-24 space-y-6">
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#111214]">
            Pensado para tu forma de enseñar
          </h2>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              {
                icon: GraduationCap,
                title: 'Profesores escolares',
                desc: 'Planificaciones MINEDUC, notas 1,0 a 7,0 y PDFs listos para entrega.',
                bullets: ['Buscador de OA por nivel', 'Perfil público y red docente'],
                cta: 'Iniciar sesión',
                action: () => onEnterApp({ authMode: 'login' }),
              },
              {
                icon: TrendingUp,
                title: 'Entrenadores y academias',
                desc: 'Modo Entrenador (Plan PRO): microciclos, RPE, planteles e indicadores deportivos.',
                bullets: ['Planificador adaptado al deporte', 'Asistente Gemini en tiempo real'],
                cta: 'Ver plan PRO',
                action: () => onEnterApp({ authMode: 'login', targetPath: '/app/planes' }),
              },
              {
                icon: BookOpen,
                title: 'Estudiantes de Pedagogía',
                desc: 'Guía paso a paso integrada, rúbricas y planificación anual para tus prácticas.',
                bullets: ['Registro directo con @ufromail.cl', 'Buscador de colegas y catálogo público'],
                cta: 'Crear cuenta gratis',
                action: () => onEnterApp({ authMode: 'register' }),
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <article
                  key={card.title}
                  className="flex flex-col justify-between rounded-[28px] border border-[#ECEEF2] bg-white p-6"
                >
                  <div>
                    <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F4F5F7] text-[#111214]">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="mt-4 font-display text-lg font-bold text-[#111214]">
                      {card.title}
                    </h3>
                    <p className="mt-1.5 text-sm text-[#525866]">{card.desc}</p>
                    <ul className="mt-3.5 space-y-1.5">
                      {card.bullets.map((b) => (
                        <li key={b} className="flex items-center gap-2 text-xs text-[#374151]">
                          <Check className="h-3.5 w-3.5 shrink-0 text-[#111214]" aria-hidden="true" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={card.action}
                    className="mt-5 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full bg-[#F4F5F7] px-5 py-2 text-xs font-semibold text-[#111214] transition-colors hover:bg-[#111214] hover:text-white"
                  >
                    <span>{card.cta}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </article>
              );
            })}
          </div>
        </section>

        {/* PLANES DIFERENCIADOS */}
        <section id="planes" className="scroll-mt-24 space-y-6">
          <div className="max-w-xl space-y-2">
            <p className="font-mono text-xs font-semibold text-[#503BB0]">
              Valor especial de lanzamiento
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#111214]">
              Planes claros para cada etapa
            </h2>
            <p className="text-base text-[#525866]">
              Empieza gratis y aprovecha el valor de lanzamiento en Plus ($1.990/mes o $19.900/año) y Pro ($2.990/mes o $29.900/año con 2 meses gratis).
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {[
              {
                tier: 'free' as SubscriptionTier,
                name: 'Base Gratis',
                price: '$0 / mes',
                regularPrice: null as string | null,
                launchNote: null as string | null,
                audience: 'Profesores y estudiantes',
                surface: 'border border-[#ECEEF2] bg-white text-[#111214]',
                ctaBg: 'bg-[#111214] text-white hover:bg-[#26282E]',
                ctaLabel: 'Crear cuenta gratis',
                items: ['Feed público, amigos y perfil /u/', 'Planificador + PDF y Excel', 'Sin integraciones de IA'],
              },
              {
                tier: 'plus' as SubscriptionTier,
                name: 'Plus',
                price: '$1.990 / mes',
                regularPrice: '$4.990',
                launchNote: 'Lanzamiento · -60%',
                audience: 'Docentes de establecimiento',
                surface: 'bg-[#9884F4] text-white',
                ctaBg: 'bg-white text-[#111214] hover:bg-[#F4F5F7]',
                ctaLabel: 'Elegir Plan Plus',
                items: ['Cursos, notas 1,0–7,0 y calendario', 'Indicadores automáticos', 'Gemini: revisar, sugerir y corregir'],
              },
              {
                tier: 'pro' as SubscriptionTier,
                name: 'Pro',
                price: '$2.990 / mes',
                regularPrice: '$9.990',
                launchNote: 'Lanzamiento · -70%',
                audience: 'Entrenadores y alto rendimiento',
                surface: 'bg-[#111214] text-white',
                ctaBg: 'bg-[#E8EE63] text-[#111214] hover:bg-[#dfe651]',
                ctaLabel: 'Elegir Plan Pro',
                items: ['Todo lo de Plus', 'Modo Entrenador adaptado', 'Asistente Gemini en tiempo real'],
              },
            ].map((p) => (
              <article
                key={p.tier}
                className={`flex flex-col justify-between rounded-[28px] p-6 ${p.surface}`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <p className={`font-mono text-[11px] ${p.tier === 'free' ? 'text-[#6B7280]' : 'text-white/75'}`}>
                      {p.audience}
                    </p>
                    {p.launchNote && (
                      <span
                        className={`font-mono text-[11px] font-bold ${
                          p.tier === 'pro' ? 'text-[#E8EE63]' : 'text-white'
                        }`}
                      >
                        {p.launchNote}
                      </span>
                    )}
                  </div>
                  <div className="mt-2 flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-2xl font-bold">{p.name}</h3>
                    <div className="text-right">
                      {p.regularPrice && (
                        <span className="mr-1.5 font-mono text-xs line-through opacity-65 tabular-nums">
                          {p.regularPrice}
                        </span>
                      )}
                      <span className="font-mono text-sm font-bold tabular-nums">{p.price}</span>
                    </div>
                  </div>
                  <ul className="mt-4 space-y-2">
                    {p.items.map((item) => (
                      <li key={item} className="flex items-center gap-2 text-xs">
                        <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onEnterApp({
                      authMode: 'register',
                      targetPath: p.tier === 'free' ? '/app' : '/app/planes',
                    })
                  }
                  className={`mt-6 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full px-5 py-2 text-xs font-bold transition-colors ${p.ctaBg}`}
                >
                  <span>{p.ctaLabel}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </article>
            ))}
          </div>
        </section>

        {/* FINAL CTA */}
        <section className="rounded-[34px] bg-[#111214] p-8 sm:p-12 text-white flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-lg space-y-2">
            <h2 className="font-display text-3xl font-bold tracking-tight">
              Empieza ahora con tu cuenta
            </h2>
            <p className="text-sm text-white/75">
              Acceso directo con tu correo institucional @ufromail.cl. Todo sincronizado en la nube y listo sin conexión en cancha.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onEnterApp()}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#E8EE63] px-7 py-3 text-sm font-bold text-[#111214] hover:bg-[#eef37a]"
            >
              <span>Iniciar sesión</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onEnterApp({ authMode: 'register' })}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-white/20 bg-white/[0.06] px-5 py-3 text-sm font-semibold text-white hover:bg-white/[0.12]"
            >
              <Users className="h-4 w-4" aria-hidden="true" />
              <span>Crear cuenta gratis</span>
            </button>
          </div>
        </section>
      </main>

      {/* Clean Footer with Catalog, Privacy & Terms Links */}
      <footer className="border-t border-[#ECEEF2] bg-white">
        <div className="mx-auto flex max-w-[1320px] flex-col gap-3 px-4 py-7 text-xs text-[#6B7280] sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <div className="flex items-center gap-2 font-display font-semibold text-[#111214]">
            <span>PlanEFIcador</span>
            <span className="font-normal text-[#8E929B]">· Educación Física y Deporte</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link to={CATALOG_ROUTE} className="font-medium text-[#111214] hover:underline">
              Catálogo público
            </Link>
            <Link to={PRIVACY_ROUTE} className="font-medium text-[#111214] hover:underline">
              Política de privacidad
            </Link>
            <Link to={TERMS_ROUTE} className="font-medium text-[#111214] hover:underline">
              Términos de uso
            </Link>
            <span>Web · Android · iOS</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
