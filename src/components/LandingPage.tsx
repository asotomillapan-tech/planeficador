import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  Compass,
  Crown,
  FilePenLine,
  FileSpreadsheet,
  GraduationCap,
  LayoutGrid,
  Map as MapIcon,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Timer,
  TrendingUp,
  Users,
} from 'lucide-react';
import { SubscriptionTier, UserRoleMode } from '../types';
import { CATALOG_ROUTE, PRIVACY_ROUTE, TERMS_ROUTE } from '../utils/routingAndOnboarding';
import { applyPageSeo } from '../utils/seo';
import { LandingInteractiveDemo } from './LandingInteractiveDemo';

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

type PreviewSlide = 'overview' | 'court' | 'collab';

const HERO_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const LandingPage: React.FC<LandingPageProps> = ({ onEnterApp }) => {
  const [previewSlide, setPreviewSlide] = useState<PreviewSlide>('overview');

  useEffect(() => {
    applyPageSeo({
      title: 'PlanEFIcador · Planificación de Educación Física y Deporte',
      description:
        'Planifica clases de Educación Física alineadas a las Bases MINEDUC, ejecuta sesiones en cancha con cronómetro, evalúa pruebas físicas y gestiona tus cursos en un solo lugar.',
      canonicalPath: '/',
    });
  }, []);

  return (
    <div className="min-h-screen bg-[#FAFBFD] text-[#111214] selection:bg-[#E8EE63] selection:text-[#111214]">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-black/[0.05] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 sm:h-[72px] max-w-[1320px] items-center justify-between gap-8 px-4 sm:px-8">
          <a
            href="#inicio"
            className="flex items-center gap-2.5 whitespace-nowrap focus-visible:outline-2 rounded-lg"
          >
            <span
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#111214] font-display text-xs font-extrabold tracking-tight text-[#E8EE63]"
              aria-hidden="true"
            >
              PE
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-[#111214]">
              PlanEFIcador
            </span>
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#503BB0]">
              BETA
            </span>
          </a>

          <nav
            aria-label="Secciones principales"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#4B5563]"
          >
            <a href="#demo-interactiva" className="whitespace-nowrap transition-colors hover:text-[#111214]">
              Probar demo
            </a>
            <a href="#suite-pro" className="whitespace-nowrap transition-colors hover:text-[#111214]">
              En Cancha
            </a>
            <a href="#funcionalidades" className="whitespace-nowrap transition-colors hover:text-[#111214]">
              Funciones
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

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onEnterApp({ authMode: 'login' })}
              className="hidden sm:inline-flex min-h-[40px] items-center rounded-full px-4 py-2 text-sm font-semibold text-[#111214] hover:bg-[#F4F5F7] transition-colors whitespace-nowrap"
            >
              Iniciar sesión
            </button>
            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => onEnterApp({ authMode: 'register' })}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#111214] px-5 py-2 text-sm font-semibold text-[#E8EE63] transition-colors hover:bg-[#24262C] whitespace-nowrap shrink-0"
            >
              <span>Comenzar gratis</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </motion.button>
          </div>
        </div>
      </header>

      <main id="inicio" className="mx-auto max-w-[1320px] px-4 sm:px-8 pt-5 sm:pt-7 pb-20 space-y-20 sm:space-y-28">
        {/* EDITORIAL FULL-BLEED ATMOSPHERIC HERO */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.48, ease: HERO_EASE }}
          className="relative overflow-hidden rounded-[34px] sm:rounded-[44px] bg-[#111214] text-white shadow-[0_28px_80px_rgba(17,18,20,0.16)]"
        >
          {/* Full-Bleed Generated Photography with Directional Contrast Scrim */}
          <img
            src="/src/assets/images/hero_pe_court_1797365222914.jpg"
            alt="Pista atlética escolar y multicancha al atardecer"
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover object-center opacity-55"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#0C0E12]/95 via-[#0C0E12]/80 to-[#0C0E12]/45"
          />

          <div className="relative z-10 grid grid-cols-1 gap-10 p-6 sm:p-10 lg:grid-cols-12 lg:items-center lg:p-14">
            <div className="lg:col-span-6 space-y-6">
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#E8EE63]">
                Beta cerrada · Educación Física y Deporte
              </p>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] font-bold leading-[1.03] tracking-[-0.035em] text-white">
                Del escritorio a la cancha, con precisión profesional
              </h1>

              <p className="text-base sm:text-[17px] leading-relaxed text-white/80 max-w-lg">
                Planifica clases alineadas a las Bases MINEDUC, importa tus cursos desde Excel,
                colabora en tiempo real con tu departamento y dirige cada sesión en vivo desde la cancha.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <motion.button
                  type="button"
                  whileHover={{ y: -1, scale: 1.015 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => onEnterApp({ authMode: 'register' })}
                  className="inline-flex min-h-[50px] items-center gap-2 rounded-full bg-[#E8EE63] px-7 py-3 text-sm font-bold text-[#111214] shadow-[0_14px_32px_rgba(232,238,99,0.25)] hover:bg-[#eff478]"
                >
                  <span>Crear cuenta gratis</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </motion.button>

                <motion.button
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => onEnterApp({ authMode: 'login' })}
                  className="inline-flex min-h-[50px] items-center gap-2 rounded-full border border-white/25 bg-white/10 px-6 py-3 text-sm font-semibold text-white backdrop-blur-md hover:bg-white/15"
                >
                  <Compass className="h-4 w-4" aria-hidden="true" />
                  <span>Iniciar sesión</span>
                </motion.button>
              </div>

              <p className="text-xs font-medium text-white/65">
                Sala Cuna a IV° Medio · Academias y Clubes · Funciona sin conexión en terreno ·{' '}
                <Link to={CATALOG_ROUTE} className="text-[#E8EE63] underline underline-offset-2 hover:text-white">
                  Explorar catálogo público
                </Link>
              </p>
            </div>

            {/* Right Interactive Product Preview */}
            <div className="lg:col-span-6 space-y-4">
              <motion.div
                initial={{ opacity: 0, y: 18, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.55, delay: 0.1, ease: HERO_EASE }}
                className="rounded-[28px] border border-white/15 bg-white p-4 sm:p-5 text-[#111214] shadow-[0_28px_70px_rgba(0,0,0,0.45)]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F2F5] pb-3">
                  <span className="font-display text-sm font-bold text-[#111214]">
                    {previewSlide === 'overview'
                      ? 'Espacio Docente'
                      : previewSlide === 'court'
                      ? 'Modo Clase en Cancha · PRO'
                      : 'Planificación Colaborativa'}
                  </span>

                  <div className="flex items-center gap-1 rounded-full bg-[#F4F5F7] p-1">
                    {(
                      [
                        { id: 'overview', label: 'Resumen', activeBg: 'bg-[#111214] text-white' },
                        { id: 'court', label: 'En Cancha', activeBg: 'bg-[#E8EE63] text-[#111214]' },
                        { id: 'collab', label: 'Equipo', activeBg: 'bg-[#9884F4] text-white' },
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

                <div className="mt-4 min-h-[250px]">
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
                            <p className="text-[10px] text-[#6B7280]">Batería Course Navette</p>
                          </div>
                          <div className="rounded-2xl bg-[#E8F3FF] p-3">
                            <p className="font-mono text-[10px] text-[#4B6B8F]">17:30 · Academia</p>
                            <p className="font-display text-xs font-semibold text-[#111214]">
                              Fútbol Sub-14
                            </p>
                            <p className="text-[10px] text-[#4B6B8F]">Microciclo táctico</p>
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
                            <span className="text-[10px] text-[#111214]/70">Importación</span>
                            <div>
                              <p className="font-display text-sm font-semibold">Excel & PDF</p>
                              <p className="text-[10px] text-[#111214]/75">Informes por alumno</p>
                            </div>
                          </div>
                          <div className="rounded-2xl bg-[#9884F4] p-3.5 text-white flex flex-col justify-between min-h-[104px]">
                            <span className="text-[10px] text-white/80">Planificador</span>
                            <div>
                              <p className="font-display text-sm font-semibold">Asistente IA</p>
                              <p className="text-[10px] text-white/85">Bases MINEDUC y DUA</p>
                            </div>
                          </div>
                          <div className="rounded-2xl bg-[#85E8A8] p-3.5 text-[#111214] flex flex-col justify-between min-h-[104px]">
                            <span className="text-[10px] text-[#111214]/70">Cobertura</span>
                            <div>
                              <p className="font-display text-sm font-semibold">Mapa de OA</p>
                              <p className="text-[10px] text-[#111214]/75">Sala Cuna a IV° M</p>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}

                    {previewSlide === 'court' && (
                      <motion.div
                        key="court"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.18, ease: HERO_EASE }}
                        className="rounded-2xl bg-[#0D0F12] p-4 text-white space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-full bg-[#E8EE63] px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-[#111214]">
                            DESARROLLO · BLOQUE 2/3
                          </span>
                          <span className="font-mono text-xs text-white/70">Asistencia: 32/34</span>
                        </div>
                        <div className="flex items-baseline justify-between">
                          <p className="font-mono text-4xl font-extrabold text-[#E8EE63] tabular-nums">
                            38:45
                          </p>
                          <div className="text-right text-[11px] text-white/75">
                            <p className="font-semibold text-white">Circuito de Estaciones</p>
                            <p>Tabata 40s / 20s · Silbato activo</p>
                          </div>
                        </div>
                        <div className="grid grid-cols-3 gap-2 pt-1 text-[10px]">
                          <div className="rounded-xl bg-white/10 p-2">
                            <p className="text-white/60">Inicio</p>
                            <p className="font-bold text-white">15 min ✓</p>
                          </div>
                          <div className="rounded-xl bg-[#E8EE63]/15 border border-[#E8EE63]/40 p-2">
                            <p className="text-[#E8EE63]">Desarrollo</p>
                            <p className="font-bold text-white">60 min</p>
                          </div>
                          <div className="rounded-xl bg-white/10 p-2">
                            <p className="text-white/60">Cierre</p>
                            <p className="font-bold text-white">15 min</p>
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
                          <p className="font-mono text-[10px] font-semibold text-[#503BB0]">
                            SALA EN VIVO · 3 DOCENTES CONECTADOS
                          </p>
                          <p className="font-display text-sm font-bold text-[#111214]">
                            Unidad 2 · Juegos Colectivos y Fair Play
                          </p>
                          <p className="text-xs text-[#525866]">
                            Edición simultánea por bloques, historial de versiones y exportación directa a PDF horizontal MINEDUC.
                          </p>
                        </div>
                        <div className="rounded-2xl bg-[#111214] p-3.5 text-white sm:col-span-5 space-y-2">
                          <p className="text-[10px] font-semibold text-[#E8EE63]">Chat del departamento</p>
                          <div className="rounded-xl bg-white/10 p-2 text-[11px]">
                            <strong>Camila:</strong> Sumé la variante DUA en estación 3.
                          </div>
                          <div className="rounded-xl bg-[#E8EE63] p-2 text-[11px] text-[#111214]">
                            <strong>Tú:</strong> Perfecto, guardemos versión final.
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
                      Planificador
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
            </div>
          </div>
        </motion.section>

        {/* EDITORIAL SUITE PRO SHOWCASE WITH GENERATED PHOTOGRAPHY */}
        <section id="suite-pro" className="scroll-mt-24 space-y-8">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl space-y-2">
              <p className="inline-flex items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-wider text-[#503BB0]">
                <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                Herramientas de Cancha · Entrenador y PRO
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#111214]">
                Diseñado para rendir al aire libre y en terreno
              </h2>
            </div>
            <p className="max-w-md text-sm text-[#525866]">
              Herramientas pensadas para el trabajo real en gimnasio, club y multicancha en Plan Entrenador y Plan PRO.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Editorial Card 1: Modo Clase en Cancha */}
            <article className="group relative overflow-hidden rounded-[32px] bg-[#111214] text-white lg:col-span-7 flex flex-col justify-end min-h-[380px] sm:min-h-[420px]">
              <img
                src="/src/assets/images/court_mode_tablet_1797365223278.jpg"
                alt="Docente dirigiendo circuito en gimnasio con tablet en Modo Clase en Cancha"
                referrerPolicy="no-referrer"
                className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-700 group-hover:scale-[1.03]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#0D0F12]/95 via-[#0D0F12]/60 to-transparent"
              />
              <div className="relative z-10 p-7 sm:p-9 space-y-3">
                <div className="flex items-center gap-2 font-mono text-[11px] font-bold text-[#E8EE63]">
                  <Timer className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>MODO CLASE EN CANCHA · ENTRENADOR Y PRO</span>
                </div>
                <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                  Cronómetro por bloques, Tabata con silbato y asistencia en 1 toque
                </h3>
                <p className="text-sm text-white/80 max-w-xl leading-relaxed">
                  Abre cualquier planificación en alto contraste para leer bajo el sol: controla
                  Inicio, Desarrollo y Cierre, dirige estaciones por intervalos y guarda la asistencia directo en el curso.
                </p>
              </div>
            </article>

            {/* Editorial Card 2: Batería Pruebas Físicas & Cobertura Curricular */}
            <div className="lg:col-span-5 flex flex-col gap-5">
              <article className="group relative overflow-hidden rounded-[32px] bg-[#111214] text-white flex-1 min-h-[230px] flex flex-col justify-end">
                <img
                  src="/src/assets/images/athletic_assessment_track_1797365223368.jpg"
                  alt="Pista atlética con cronómetro, conos y cinta métrica para evaluación física"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-700 group-hover:scale-[1.03]"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#0D0F12]/95 via-[#0D0F12]/65 to-transparent"
                />
                <div className="relative z-10 p-6 space-y-2">
                  <div className="flex items-center gap-2 font-mono text-[11px] font-bold text-[#E8EE63]">
                    <Activity className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>BATERÍA DE PRUEBAS FÍSICAS · ENTRENADOR Y PRO</span>
                  </div>
                  <h3 className="font-display text-xl font-bold">
                    Course Navette, 50m, Salto Largo y evolución anual
                  </h3>
                  <p className="text-xs text-white/80 leading-relaxed">
                    Registra marcas en terreno, convierte automáticamente a nota 1,0–7,0 y compara Diagnóstica vs. Final.
                  </p>
                </div>
              </article>

              <article className="rounded-[32px] border border-[#E6E8EE] bg-white p-6 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 font-mono text-[11px] font-bold text-[#503BB0]">
                    <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>MAPA DE COBERTURA CURRICULAR · PRO</span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#111214]">
                    Visualiza el % real de OA trabajados por nivel y eje
                  </h3>
                  <p className="text-xs text-[#525866] leading-relaxed">
                    Cruza automáticamente tus clases y unidades anuales contra el currículum MINEDUC y crea una planificación para cualquier OA pendiente en un clic.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onEnterApp({ authMode: 'register', targetPath: '/app/planes' })}
                  className="inline-flex w-fit items-center gap-1.5 text-xs font-bold text-[#111214] hover:underline"
                >
                  <span>Explorar Plan PRO</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </article>
            </div>
          </div>
        </section>

        {/* INTERACTIVE ZERO-LOGIN DEMO */}
        <LandingInteractiveDemo onEnterApp={onEnterApp} />

        {/* BENTO CAPABILITIES */}
        <section id="funcionalidades" className="scroll-mt-24 space-y-6">
          <div className="max-w-xl space-y-2">
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#111214]">
              Todo tu flujo pedagógico, sin fricción
            </h2>
            <p className="text-base text-[#525866]">
              Herramientas claras para planificar, evaluar, importar nóminas y compartir con tu comunidad.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <motion.article
              whileHover={{ y: -2 }}
              className="lg:col-span-7 flex flex-col justify-between rounded-[30px] bg-[#9884F4] p-7 text-white"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-white/80">Planificador Inteligente</span>
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                  Planificación MINEDUC con Diagnóstico y Asistente IA
                </h3>
                <p className="text-sm text-white/90 max-w-lg">
                  Valida tiempos de clase, inclusión DUA, seguridad en cancha y alineación con los OA al instante, y exporta en PDF horizontal o Excel.
                </p>
              </div>
              <p className="mt-6 text-xs font-semibold text-white/85">
                PDF horizontal por columnas · Rúbricas automáticas · Planificación Anual Gantt
              </p>
            </motion.article>

            <motion.article
              whileHover={{ y: -2 }}
              className="lg:col-span-5 flex flex-col justify-between rounded-[30px] bg-[#111214] p-7 text-white"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-[#E8EE63]">Incluido en todos los planes</span>
                  <FileSpreadsheet className="h-5 w-5 text-[#E8EE63]" aria-hidden="true" />
                </div>
                <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                  Importa Excel/CSV e Informes PDF por estudiante
                </h3>
                <p className="text-sm text-white/80">
                  Carga tus listas completas copiando desde Excel o subiendo un archivo `.xlsx` y descarga informes individuales listos para reuniones de apoderados.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onEnterApp({ authMode: 'register', targetPath: '/app/cursos' })}
                className="mt-6 inline-flex w-fit items-center gap-1.5 rounded-full bg-[#E8EE63] px-4 py-2 text-xs font-bold text-[#111214]"
              >
                <span>Probar gratis</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </motion.article>

            <motion.article
              id="comunidad"
              whileHover={{ y: -2 }}
              className="lg:col-span-4 scroll-mt-24 flex flex-col justify-between rounded-[30px] bg-[#F26666] p-7 text-white"
            >
              <div className="space-y-2.5">
                <span className="font-mono text-xs text-white/80">Feed comunitario</span>
                <h3 className="font-display text-xl font-bold">Comparte y clona clases reales</h3>
                <p className="text-sm text-white/90">
                  Publica tus planificaciones en el catálogo abierto, sigue a colegas y guarda ideas en tu biblioteca en un clic.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onEnterApp({ targetPath: '/app/feed' })}
                className="mt-5 inline-flex w-fit items-center gap-1.5 text-xs font-bold text-white hover:underline"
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
                <span className="font-mono text-xs text-[#111214]/70">Colaboración en vivo</span>
                <h3 className="font-display text-xl font-bold">Planifica en equipo</h3>
                <p className="text-sm text-[#111214]/80">
                  Edición simultánea por bloques, historial de versiones, comentarios anclados y chat de departamento en tiempo real.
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
              className="lg:col-span-4 flex flex-col justify-between rounded-[30px] bg-[#85E8A8] p-7 text-[#111214]"
            >
              <div className="space-y-2.5">
                <span className="font-mono text-xs text-[#111214]/70">Gestión Escolar</span>
                <h3 className="font-display text-xl font-bold">Notas 1,0–7,0 y Buscador OA</h3>
                <p className="text-sm text-[#111214]/80">
                  Libro de calificaciones chileno, indicadores automáticos de aprobación y buscador curricular de Sala Cuna a IV° Medio.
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
            Adaptado a tus 3 formas de trabajar
          </h2>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              {
                icon: GraduationCap,
                title: 'Profesores escolares',
                desc: 'Planificaciones MINEDUC, importación de listas Excel, informes PDF y libro de notas 1,0–7,0.',
                bullets: ['Buscador oficial de OA por nivel', 'Carta Gantt anual y perfil docente'],
                cta: 'Comenzar como Docente',
                action: () => onEnterApp({ authMode: 'register', roleMode: 'docente' }),
              },
              {
                icon: BookOpen,
                title: 'Estudiantes de Pedagogía',
                desc: 'Guía didáctica paso a paso, diagnóstico instantáneo de coherencia y rúbricas listas para tus prácticas.',
                bullets: ['Importación de cursos e informes PDF', 'Catálogo comunitario de clases reales'],
                cta: 'Comenzar como Estudiante',
                action: () => onEnterApp({ authMode: 'register', roleMode: 'estudiante' }),
              },
              {
                icon: TrendingUp,
                title: 'Entrenadores y academias',
                desc: 'Plan Entrenador ($2.990/mes los primeros 3 meses): gestión de clientes, sesiones con RPE, Modo Cancha y Pruebas Físicas sin pagar por IA escolar.',
                bullets: ['Cronómetro Tabata con silbato integrado', 'Control de clientes, asistencia y evolución'],
                cta: 'Ver Plan Entrenador',
                action: () => onEnterApp({ authMode: 'register', targetPath: '/app/planes' }),
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <article
                  key={card.title}
                  className="flex flex-col justify-between rounded-[28px] border border-[#E6E8EE] bg-white p-6"
                >
                  <div>
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F4F5F7] text-[#111214]">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="mt-4 font-display text-lg font-bold text-[#111214]">
                      {card.title}
                    </h3>
                    <p className="mt-1.5 text-sm text-[#525866] leading-relaxed">{card.desc}</p>
                    <ul className="mt-4 space-y-2">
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
                    className="mt-6 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full bg-[#F4F5F7] px-5 py-2 text-xs font-semibold text-[#111214] transition-colors hover:bg-[#111214] hover:text-white"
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
          <div className="max-w-2xl space-y-2">
            <p className="font-mono text-xs font-semibold text-[#503BB0]">
              Beta cerrada · Valores especiales de acceso anticipado
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#111214]">
              Planes claros para cada etapa y perfil
            </h2>
            <p className="text-base text-[#525866]">
              Empieza gratis o elige el plan exacto para tu trabajo: aula escolar con IA, entrenamiento deportivo de clientes o suite completa PRO.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {[
              {
                tier: 'free' as SubscriptionTier,
                name: 'Base Gratis',
                price: '$0 / mes',
                regularPrice: null as string | null,
                launchNote: null as string | null,
                audience: 'Profesores y estudiantes',
                surface: 'border border-[#E6E8EE] bg-white text-[#111214]',
                ctaBg: 'bg-[#111214] text-white hover:bg-[#26282E]',
                ctaLabel: 'Crear cuenta gratis',
                items: [
                  'Planificador MINEDUC con PDF horizontal y Excel',
                  'Plantillas Rápidas + Banco de Juegos básico (8 actividades)',
                  'Diagnóstico Curricular Instantáneo e Informes PDF',
                  'Feed público, comunidad y Buscador de OA',
                ],
              },
              {
                tier: 'plus' as SubscriptionTier,
                name: 'Plus',
                price: '$2.990 / mes',
                regularPrice: '$4.990',
                launchNote: 'Beta · 3m $6.990',
                audience: 'Docentes de establecimiento',
                surface: 'bg-[#9884F4] text-white',
                ctaBg: 'bg-white text-[#111214] hover:bg-[#F4F5F7]',
                ctaLabel: 'Elegir Plan Plus',
                items: [
                  'Rúbricas Analíticas MINEDUC PDF y Portafolio MBE',
                  'Banco de Juegos completo (filtros lluvia/espacio)',
                  'Libro de notas 1,0–7,0, calendario y Salas en vivo',
                  'Asistente Pedagógico IA · Pack 3 meses a $2.330/mes',
                ],
              },
              {
                tier: 'coach' as SubscriptionTier,
                name: 'Entrenador',
                price: '$3.490 / mes',
                regularPrice: '$5.990',
                launchNote: '3m $8.970 ($2.990/m)',
                audience: 'Clubes, academias y clientes',
                surface: 'bg-[#E8EE63] text-[#111214]',
                ctaBg: 'bg-[#111214] text-[#E8EE63] hover:bg-[#24262C]',
                ctaLabel: 'Elegir Plan Entrenador',
                items: [
                  'Pagos/mensualidades de clientes + Ficha Médica e IMC',
                  'Carga semanal sRPE, Modo Cancha y Pruebas Físicas',
                  'Portal Privado de Progreso (30) + envío por WhatsApp',
                  'Sin IA escolar · Pack 3 meses especial a $2.990/mes',
                ],
              },
              {
                tier: 'pro' as SubscriptionTier,
                name: 'Pro',
                price: '$5.490 / mes',
                regularPrice: '$9.990',
                launchNote: 'Beta · 3m $12.990',
                audience: 'Suite total: aula + cancha + IA',
                surface: 'bg-[#111214] text-white',
                ctaBg: 'bg-[#E8EE63] text-[#111214] hover:bg-[#dfe651]',
                ctaLabel: 'Elegir Plan Pro',
                items: [
                  'Todo Plan Plus + Todo Plan Entrenador sin límites',
                  'Portafolio Docente con IA + Cuota IA ampliada (x3)',
                  'Alertas sRPE (>25%), Portales ilimitados y Cobertura OA',
                  'Pack 3 meses especial a $4.330/mes ($12.990 total)',
                ],
              },
            ].map((p) => {
              const isLight = p.tier === 'free' || p.tier === 'coach';
              return (
                <article
                  key={p.tier}
                  className={`flex flex-col justify-between rounded-[28px] p-6 ${p.surface}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <p
                        className={`font-mono text-[11px] ${
                          p.tier === 'coach'
                            ? 'text-[#111214]/75 font-semibold'
                            : isLight
                            ? 'text-[#6B7280]'
                            : 'text-white/75'
                        }`}
                      >
                        {p.audience}
                      </p>
                      {p.launchNote && (
                        <span
                          className={`font-mono text-[11px] font-bold ${
                            p.tier === 'pro'
                              ? 'text-[#E8EE63]'
                              : p.tier === 'coach'
                              ? 'text-[#111214]'
                              : 'text-white'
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
                    <ul className="mt-5 space-y-2.5">
                      {p.items.map((item) => (
                        <li key={item} className="flex items-start gap-2 text-xs leading-relaxed">
                          <Check
                            className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                              p.tier === 'pro' ? 'text-[#E8EE63]' : ''
                            }`}
                            aria-hidden="true"
                          />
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
                    className={`mt-7 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold transition-colors ${p.ctaBg}`}
                  >
                    <span>{p.ctaLabel}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </article>
              );
            })}
          </div>
        </section>

        {/* FINAL CTA */}
        <section className="rounded-[34px] bg-[#111214] p-8 sm:p-12 text-white flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-lg space-y-2">
            <h2 className="font-display text-3xl font-bold tracking-tight">
              Empieza hoy con tu cuenta gratuita
            </h2>
            <p className="text-sm text-white/75 leading-relaxed">
              Sincronizado en la nube y preparado para trabajar sin conexión en cancha, gimnasio o pista.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onEnterApp({ authMode: 'register' })}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#E8EE63] px-7 py-3 text-sm font-bold text-[#111214] hover:bg-[#eef37a]"
            >
              <span>Crear cuenta gratis</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onEnterApp({ authMode: 'login' })}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-white/20 bg-white/[0.06] px-5 py-3 text-sm font-semibold text-white hover:bg-white/[0.12]"
            >
              <Users className="h-4 w-4" aria-hidden="true" />
              <span>Iniciar sesión</span>
            </button>
          </div>
        </section>
      </main>

      {/* Clean Footer with Catalog, Privacy & Terms Links */}
      <footer className="border-t border-[#ECEEF2] bg-white">
        <div className="mx-auto flex max-w-[1320px] flex-col gap-3 px-4 py-7 text-xs text-[#6B7280] sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <div className="flex items-center gap-2 font-display font-semibold text-[#111214]">
            <span>PlanEFIcador</span>
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#503BB0]">
              BETA
            </span>
            <span className="font-normal text-[#8E929B]">· Beta cerrada en desarrollo activo</span>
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
