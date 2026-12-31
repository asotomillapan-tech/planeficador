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
  Menu,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Timer,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { SubscriptionTier, UserRoleMode } from '../types';
import { CATALOG_ROUTE, PRIVACY_ROUTE, TERMS_ROUTE } from '../utils/routingAndOnboarding';
import { applyPageSeo } from '../utils/seo';
import { BrandLogo } from './BrandLogo';
import { LandingInteractiveDemo } from './LandingInteractiveDemo';
import { CourtLinesBackdrop, OACoverageRing } from './TacticalIllustrations';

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

type PreviewSlide = 'court' | 'overview' | 'collab';

const HERO_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const LandingPage: React.FC<LandingPageProps> = ({ onEnterApp }) => {
  const [previewSlide, setPreviewSlide] = useState<PreviewSlide>('court');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    applyPageSeo({
      title: 'PlanEFIcador · Planificación de Educación Física y Deporte',
      description:
        'Planifica clases de Educación Física alineadas a las Bases MINEDUC, ejecuta sesiones en cancha con cronómetro, evalúa pruebas físicas y gestiona tus cursos en un solo lugar.',
      canonicalPath: '/',
    });
  }, []);

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#0F0F0F] selection:bg-[#C7FF2E] selection:text-[#0F0F0F]">
      {/* Strict 3-Zone Top Navigation Bar with Mobile Login & Drawer */}
      <header className="sticky top-0 z-40 border-b border-black/[0.06] bg-white/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 sm:h-[72px] max-w-[1320px] items-center justify-between gap-3 sm:gap-8 px-4 sm:px-8">
          <a
            href="#inicio"
            className="flex items-center gap-2.5 whitespace-nowrap focus-visible:outline-2 rounded-lg shrink-0"
          >
            <BrandLogo size="md" />
            <span className="font-display text-lg font-extrabold tracking-tight text-[#0F0F0F]">
              PlanEFIcador
            </span>
            <span className="hidden xs:inline-block rounded-md bg-[#F2FFCC] px-1.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#3B5200]">
              BETA
            </span>
          </a>

          <nav
            aria-label="Secciones principales"
            className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#525252]"
          >
            <a href="#demo-interactiva" className="whitespace-nowrap transition-colors hover:text-[#0F0F0F]">
              Probar demo
            </a>
            <a href="#suite-pro" className="whitespace-nowrap transition-colors hover:text-[#0F0F0F]">
              En Cancha
            </a>
            <a href="#funcionalidades" className="whitespace-nowrap transition-colors hover:text-[#0F0F0F]">
              Funciones
            </a>
            <a href="#planes" className="whitespace-nowrap transition-colors hover:text-[#0F0F0F]">
              Planes
            </a>
            <Link to={CATALOG_ROUTE} className="whitespace-nowrap transition-colors hover:text-[#0F0F0F]">
              Catálogo público
            </Link>
            <Link to={PRIVACY_ROUTE} className="whitespace-nowrap transition-colors hover:text-[#0F0F0F]">
              Privacidad
            </Link>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onEnterApp({ authMode: 'login' })}
              className="inline-flex min-h-[44px] items-center rounded-full px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-[#0F0F0F] hover:bg-[#F4F4F4] transition-colors whitespace-nowrap"
            >
              <span className="sm:hidden">Entrar</span>
              <span className="hidden sm:inline">Iniciar sesión</span>
            </button>
            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => onEnterApp({ authMode: 'register' })}
              className="inline-flex min-h-[44px] items-center gap-1.5 sm:gap-2 rounded-full bg-[#0F0F0F] px-4 sm:px-5 py-2 text-xs sm:text-sm font-bold text-[#C7FF2E] transition-colors hover:bg-[#2E2E2E] whitespace-nowrap shrink-0"
            >
              <span>Comenzar gratis</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </motion.button>
            <button
              type="button"
              aria-label={mobileMenuOpen ? 'Cerrar menú' : 'Abrir menú de navegación'}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="inline-flex lg:hidden h-11 w-11 items-center justify-center rounded-full bg-[#F4F4F4] text-[#0F0F0F] hover:bg-[#E5E5E5] transition-colors"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Clean Mobile Navigation Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.nav
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: HERO_EASE }}
              aria-label="Navegación móvil"
              className="lg:hidden overflow-hidden border-t border-[#E5E5E5] bg-white"
            >
              <div className="mx-auto max-w-[1320px] grid grid-cols-2 gap-2 px-4 py-4 text-sm font-semibold text-[#0F0F0F]">
                <a
                  href="#demo-interactiva"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[44px] items-center rounded-xl bg-[#FAFAFA] px-3.5 hover:bg-[#F4F4F4]"
                >
                  Probar demo
                </a>
                <a
                  href="#suite-pro"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[44px] items-center rounded-xl bg-[#FAFAFA] px-3.5 hover:bg-[#F4F4F4]"
                >
                  Modo Cancha
                </a>
                <a
                  href="#funcionalidades"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[44px] items-center rounded-xl bg-[#FAFAFA] px-3.5 hover:bg-[#F4F4F4]"
                >
                  Funciones
                </a>
                <a
                  href="#planes"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[44px] items-center rounded-xl bg-[#FAFAFA] px-3.5 hover:bg-[#F4F4F4]"
                >
                  Planes
                </a>
                <Link
                  to={CATALOG_ROUTE}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[44px] items-center rounded-xl bg-[#F2FFCC] px-3.5 text-[#3B5200]"
                >
                  Catálogo público
                </Link>
                <Link
                  to={PRIVACY_ROUTE}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[44px] items-center rounded-xl bg-[#FAFAFA] px-3.5 hover:bg-[#F4F4F4]"
                >
                  Privacidad
                </Link>
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>

      <main id="inicio" className="mx-auto max-w-[1320px] px-4 sm:px-8 pt-5 sm:pt-7 pb-20 space-y-20 sm:space-y-28">
        {/* EXPRESSIVE EDITORIAL HERO — FOCUSED SINGLE SCENE */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.48, ease: HERO_EASE }}
          className="relative overflow-hidden rounded-[28px] sm:rounded-[36px] bg-[#0F0F0F] text-white shadow-[0_28px_80px_rgba(15,15,15,0.18)]"
        >
          {/* Optimized Editorial Track & Gym WebP Photography + Architectural Court Lines */}
          <img
            src="/src/assets/images/hero_pe_court_chile.webp"
            alt="Pista atlética y gimnasio escolar al atardecer"
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover object-center opacity-45"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#0F0F0F] via-[#0F0F0F]/88 to-[#0F0F0F]/55"
          />
          <CourtLinesBackdrop variant="dark" className="absolute inset-0 h-full w-full opacity-70" />

          <div className="relative z-10 grid grid-cols-1 gap-10 p-6 sm:p-10 lg:grid-cols-12 lg:items-center lg:p-14">
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 backdrop-blur-xs">
                <span className="h-2 w-2 rounded-full bg-[#C7FF2E]" aria-hidden="true" />
                <span className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#C7FF2E]">
                  Chile · Educación Física y Deporte
                </span>
              </div>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-[56px] font-extrabold leading-[1.02] tracking-[-0.04em] text-white">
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
                  className="inline-flex min-h-[50px] items-center gap-2 rounded-full bg-[#C7FF2E] px-7 py-3 text-sm font-bold text-[#0F0F0F] shadow-[0_14px_32px_rgba(199,255,46,0.28)] hover:bg-[#B8F01D]"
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

              <p className="text-xs font-medium text-white/70">
                Sala Cuna a IV° Medio · Academias y Clubes · Funciona sin conexión en terreno ·{' '}
                <Link to={CATALOG_ROUTE} className="text-[#C7FF2E] underline underline-offset-2 hover:text-white">
                  Explorar catálogo público
                </Link>
              </p>
            </div>

            {/* Right Focused Interactive Product Preview (1 clean focal scene per tab) */}
            <div className="lg:col-span-6">
              <motion.div
                initial={{ opacity: 0, y: 18, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.55, delay: 0.1, ease: HERO_EASE }}
                className="rounded-[28px] border border-white/15 bg-[#1B1B1B]/95 p-5 sm:p-6 text-white shadow-[0_28px_70px_rgba(0,0,0,0.5)] backdrop-blur-md"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                  <div className="flex items-center gap-2.5">
                    <BrandLogo size="xs" />
                    <span className="font-display text-sm font-bold text-white">
                      {previewSlide === 'court'
                        ? 'Modo Clase en Cancha'
                        : previewSlide === 'overview'
                        ? 'Resumen Docente'
                        : 'Sala Colaborativa en Vivo'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 rounded-full bg-white/[0.08] p-1">
                    {(
                      [
                        { id: 'court', label: 'En Cancha' },
                        { id: 'overview', label: 'Resumen' },
                        { id: 'collab', label: 'Equipo' },
                      ] as const
                    ).map((item) => {
                      const active = previewSlide === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setPreviewSlide(item.id)}
                          className={`min-h-[34px] rounded-full px-3.5 py-1 text-xs font-bold transition-colors ${
                            active
                              ? 'bg-[#C7FF2E] text-[#0F0F0F]'
                              : 'text-white/70 hover:text-white'
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-5 min-h-[248px] flex flex-col justify-between">
                  <AnimatePresence mode="wait">
                    {previewSlide === 'court' && (
                      <motion.div
                        key="court"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.18, ease: HERO_EASE }}
                        className="space-y-5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-full bg-[#C7FF2E] px-3 py-1 font-mono text-xs font-extrabold text-[#0F0F0F]">
                            DESARROLLO · BLOQUE 2/3
                          </span>
                          <span className="font-mono text-xs text-white/75 tabular-nums">
                            Asistencia 32/34 · 5° Básico A
                          </span>
                        </div>

                        <div className="flex flex-wrap items-end justify-between gap-4 rounded-[20px] bg-[#0F0F0F] border border-white/10 p-5">
                          <div>
                            <p className="font-mono text-xs uppercase tracking-wider text-white/60">
                              Tiempo restante
                            </p>
                            <p className="mt-1 font-mono text-5xl sm:text-6xl font-extrabold text-[#C7FF2E] tabular-nums leading-none">
                              38:45
                            </p>
                          </div>
                          <div className="text-left sm:text-right space-y-1">
                            <p className="font-display text-sm font-bold text-white">
                              Circuito de Estaciones OA 1
                            </p>
                            <p className="text-xs text-white/70">
                              Tabata 40s / 20s · Silbato activo
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2.5 text-xs">
                          <div className="rounded-2xl bg-white/[0.06] p-3">
                            <p className="text-white/60">Inicio</p>
                            <p className="mt-0.5 font-mono font-bold text-white tabular-nums">15 min ✓</p>
                          </div>
                          <div className="rounded-2xl bg-[#C7FF2E]/15 border border-[#C7FF2E]/45 p-3">
                            <p className="text-[#C7FF2E] font-semibold">Desarrollo</p>
                            <p className="mt-0.5 font-mono font-bold text-white tabular-nums">60 min</p>
                          </div>
                          <div className="rounded-2xl bg-white/[0.06] p-3">
                            <p className="text-white/60">Cierre</p>
                            <p className="mt-0.5 font-mono font-bold text-white tabular-nums">15 min</p>
                          </div>
                        </div>
                      </motion.div>
                    )}

                    {previewSlide === 'overview' && (
                      <motion.div
                        key="overview"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.18, ease: HERO_EASE }}
                        className="space-y-4"
                      >
                        <div className="flex items-center justify-between gap-4 rounded-[20px] bg-white p-4 text-[#0F0F0F]">
                          <div className="space-y-1 min-w-0">
                            <p className="font-mono text-xs font-bold text-[#3B5200]">
                              PRÓXIMA CLASE · 08:30 – 10:00
                            </p>
                            <p className="font-display text-lg font-extrabold truncate">
                              5° Básico A · Juegos reducidos
                            </p>
                            <p className="text-xs text-[#525252]">
                              OA 1 · Gimnasio escolar · Ajuste DUA incluido
                            </p>
                          </div>
                          <OACoverageRing percentage={82} size={60} strokeWidth={5} className="text-[#0F0F0F]" />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div className="rounded-[20px] bg-[#0F0F0F] border border-white/10 p-4 space-y-1">
                            <p className="font-mono text-xs text-[#C7FF2E]">Promedio curso</p>
                            <p className="font-mono text-3xl font-extrabold text-white tabular-nums">6,4</p>
                            <p className="text-xs text-white/65">Escala 1,0–7,0 Chile</p>
                          </div>
                          <div className="rounded-[20px] bg-[#C7FF2E] p-4 text-[#0F0F0F] space-y-1">
                            <p className="font-mono text-xs font-bold text-[#2E2E2E]">Exportación</p>
                            <p className="font-display text-lg font-extrabold leading-tight">
                              PDF MINEDUC &amp; Excel
                            </p>
                            <p className="text-xs text-[#2E2E2E]">Listo para UTP en 1 clic</p>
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
                        className="space-y-4"
                      >
                        <div className="rounded-[20px] bg-white p-4 text-[#0F0F0F] space-y-1.5">
                          <p className="font-mono text-xs font-bold text-[#3B5200]">
                            SALA EN VIVO · 3 DOCENTES EDITANDO
                          </p>
                          <p className="font-display text-lg font-extrabold">
                            Unidad 2 · Juegos Colectivos y Fair Play
                          </p>
                          <p className="text-xs text-[#525252] leading-relaxed">
                            Edición simultánea por bloques, historial de versiones y exportación directa a PDF horizontal MINEDUC.
                          </p>
                        </div>

                        <div className="space-y-2">
                          <div className="rounded-2xl bg-white/[0.08] px-4 py-2.5 text-xs text-white">
                            <strong className="text-[#C7FF2E]">Camila:</strong> Sumé la variante DUA para estación 3 sin balón.
                          </div>
                          <div className="rounded-2xl bg-[#C7FF2E] px-4 py-2.5 text-xs text-[#0F0F0F]">
                            <strong>Tú:</strong> Impecable, guardemos esta versión final para 6° Básico.
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Unified Obsidian + Volt mini-dock preview */}
                  <div className="mt-5 flex justify-center">
                    <div className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-[#0F0F0F] px-2 py-1.5 text-xs font-semibold">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C7FF2E] px-3 py-1 text-[#0F0F0F] font-bold">
                        <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                        Resumen
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-white/75">
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        Feed
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-white/75">
                        <FilePenLine className="h-3.5 w-3.5" aria-hidden="true" />
                        Planificador
                      </span>
                      <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-white/75">
                        <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                        Equipo
                      </span>
                      <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-white/75">
                        <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                        Agenda
                      </span>
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </motion.section>

        {/* EDITORIAL SUITE PRO SHOWCASE WITH AUTHENTIC CHILEAN COURT PHOTOGRAPHY */}
        <section id="suite-pro" className="scroll-mt-24 space-y-8">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl space-y-2">
              <p className="inline-flex items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-wider text-[#3B5200]">
                <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                Herramientas de Cancha · Entrenador y PRO
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0F0F0F]">
                Diseñado para rendir al aire libre y en terreno
              </h2>
            </div>
            <p className="max-w-md text-sm text-[#525252]">
              Herramientas pensadas para el trabajo real en gimnasio, club y multicancha escolar en Plan Entrenador y Plan PRO.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Editorial Card 1: Modo Clase en Cancha (Authentic Chilean PE Court) */}
            <article className="group relative overflow-hidden rounded-[28px] bg-[#0F0F0F] text-white lg:col-span-7 flex flex-col justify-end min-h-[380px] sm:min-h-[430px]">
              <img
                src="/src/assets/images/court_mode_chile.webp"
                alt="Docente chileno dirigiendo circuito de agilidad en multicancha escolar con tablet"
                referrerPolicy="no-referrer"
                loading="lazy"
                className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-700 group-hover:scale-[1.03]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#0F0F0F] via-[#0F0F0F]/55 to-transparent"
              />
              <div className="relative z-10 p-7 sm:p-9 space-y-3">
                <div className="flex items-center gap-2 font-mono text-xs font-bold text-[#C7FF2E]">
                  <Timer className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>MODO CLASE EN CANCHA · ENTRENADOR Y PRO</span>
                </div>
                <h3 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
                  Cronómetro por bloques, Tabata con silbato y asistencia en 1 toque
                </h3>
                <p className="text-sm text-white/85 max-w-xl leading-relaxed">
                  Abre cualquier planificación en alto contraste para leer bajo el sol: controla
                  Inicio, Desarrollo y Cierre, dirige estaciones por intervalos y guarda la asistencia directo en el curso.
                </p>
              </div>
            </article>

            {/* Editorial Card 2: Batería Pruebas Físicas & Cobertura Curricular */}
            <div className="lg:col-span-5 flex flex-col gap-5">
              <article className="group relative overflow-hidden rounded-[28px] bg-[#0F0F0F] text-white flex-1 min-h-[235px] flex flex-col justify-end">
                <img
                  src="/src/assets/images/athletic_track_chile.webp"
                  alt="Pista atlética con cronómetro, conos y cinta métrica para evaluación física"
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-700 group-hover:scale-[1.03]"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#0F0F0F] via-[#0F0F0F]/60 to-transparent"
                />
                <div className="relative z-10 p-6 space-y-2">
                  <div className="flex items-center gap-2 font-mono text-xs font-bold text-[#C7FF2E]">
                    <Activity className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>BATERÍA DE PRUEBAS FÍSICAS · ENTRENADOR Y PRO</span>
                  </div>
                  <h3 className="font-display text-xl font-bold">
                    Course Navette, 50m, Salto Largo y evolución anual
                  </h3>
                  <p className="text-xs text-white/85 leading-relaxed">
                    Registra marcas en terreno, convierte automáticamente a nota 1,0–7,0 y compara Diagnóstica vs. Final.
                  </p>
                </div>
              </article>

              <article className="relative overflow-hidden rounded-[28px] border border-[#E5E5E5] bg-white p-6 flex flex-col justify-between gap-4">
                <CourtLinesBackdrop variant="light" className="absolute inset-0 h-full w-full opacity-70" />
                <div className="relative z-10 flex items-start justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 font-mono text-xs font-bold text-[#3B5200]">
                      <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>MAPA DE COBERTURA CURRICULAR · PRO</span>
                    </div>
                    <h3 className="font-display text-xl font-bold text-[#0F0F0F]">
                      Visualiza el % real de OA trabajados por nivel y eje
                    </h3>
                    <p className="text-xs text-[#525252] leading-relaxed">
                      Cruza automáticamente tus clases y unidades anuales contra el currículum MINEDUC y crea una planificación para cualquier OA pendiente en un clic.
                    </p>
                  </div>
                  <OACoverageRing percentage={78} size={58} strokeWidth={5} className="hidden sm:inline-flex text-[#0F0F0F]" />
                </div>
                <button
                  type="button"
                  onClick={() => onEnterApp({ authMode: 'register', targetPath: '/app/planes' })}
                  className="relative z-10 inline-flex min-h-[44px] w-fit items-center gap-1.5 text-xs font-bold text-[#0F0F0F] hover:underline"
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

        {/* BENTO CAPABILITIES — DISCIPLINED 60/30/10 EDITORIAL RHYTHM */}
        <section id="funcionalidades" className="scroll-mt-24 space-y-6">
          <div className="max-w-xl space-y-2">
            <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#3B5200]">
              Ecosistema completo
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0F0F0F]">
              Todo tu flujo pedagógico, sin fricción
            </h2>
            <p className="text-base text-[#525252]">
              Herramientas claras para planificar, evaluar, importar nóminas y compartir con tu comunidad.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Editorial White Card 1 (60% breathing surface) */}
            <motion.article
              whileHover={{ y: -2 }}
              className="relative overflow-hidden lg:col-span-7 flex flex-col justify-between rounded-[28px] border border-[#E5E5E5] bg-white p-7 text-[#0F0F0F]"
            >
              <CourtLinesBackdrop variant="light" className="absolute inset-0 h-full w-full opacity-55" />
              <div className="relative z-10 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-[#3B5200]">Planificador Inteligente</span>
                  <ShieldCheck className="h-5 w-5 text-[#0F0F0F]" aria-hidden="true" />
                </div>
                <h3 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
                  Planificación MINEDUC con Diagnóstico y Asistente IA
                </h3>
                <p className="text-sm text-[#525252] max-w-lg leading-relaxed">
                  Valida tiempos de clase, inclusión DUA, seguridad en cancha y alineación con los OA al instante, y exporta en PDF horizontal o Excel.
                </p>
                {/* Visual 3-phase timing telemetry bar */}
                <div className="pt-2 max-w-md space-y-1.5">
                  <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#F4F4F4]">
                    <span className="w-[18%] bg-[#C7FF2E]" />
                    <span className="w-[65%] bg-[#0F0F0F]" />
                    <span className="w-[17%] bg-[#808080]" />
                  </div>
                  <div className="flex justify-between font-mono text-xs text-[#525252] tabular-nums">
                    <span>Inicio 15m</span>
                    <span>Desarrollo 60m</span>
                    <span>Cierre 15m</span>
                  </div>
                </div>
              </div>
              <p className="relative z-10 mt-6 text-xs font-semibold text-[#2E2E2E]">
                PDF horizontal por columnas · Rúbricas automáticas · Planificación Anual Gantt
              </p>
            </motion.article>

            {/* Obsidian Structural Card 2 (30% contrast) */}
            <motion.article
              whileHover={{ y: -2 }}
              className="relative overflow-hidden lg:col-span-5 flex flex-col justify-between rounded-[28px] bg-[#0F0F0F] p-7 text-white"
            >
              <CourtLinesBackdrop variant="dark" className="absolute inset-0 h-full w-full opacity-50" />
              <div className="relative z-10 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-[#C7FF2E]">Incluido en todos los planes</span>
                  <FileSpreadsheet className="h-5 w-5 text-[#C7FF2E]" aria-hidden="true" />
                </div>
                <h3 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
                  Importa Excel/CSV e Informes PDF por estudiante
                </h3>
                <p className="text-sm text-white/80 leading-relaxed">
                  Carga tus listas completas copiando desde Excel o subiendo un archivo `.xlsx` y descarga informes individuales listos para reuniones de apoderados.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onEnterApp({ authMode: 'register', targetPath: '/app/cursos' })}
                className="relative z-10 mt-6 inline-flex min-h-[44px] w-fit items-center gap-1.5 rounded-full bg-[#C7FF2E] px-5 py-2 text-xs font-bold text-[#0F0F0F] hover:bg-[#B8F01D] transition-colors"
              >
                <span>Probar gratis</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </motion.article>

            {/* Obsidian Card 3 */}
            <motion.article
              id="comunidad"
              whileHover={{ y: -2 }}
              className="lg:col-span-4 scroll-mt-24 flex flex-col justify-between rounded-[28px] bg-[#0F0F0F] p-7 text-white"
            >
              <div className="space-y-2.5">
                <span className="font-mono text-xs font-bold text-[#C7FF2E]">Feed comunitario</span>
                <h3 className="font-display text-xl font-bold">Comparte y clona clases reales</h3>
                <p className="text-sm text-white/75 leading-relaxed">
                  Publica tus planificaciones en el catálogo abierto, sigue a colegas y guarda ideas en tu biblioteca en un clic.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onEnterApp({ targetPath: '/app/feed' })}
                className="mt-5 inline-flex min-h-[44px] w-fit items-center gap-1.5 text-xs font-bold text-[#C7FF2E] hover:underline"
              >
                <span>Explorar feed</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </motion.article>

            {/* Single Electric Volt Focal Card 4 (10% brand spark) */}
            <motion.article
              whileHover={{ y: -2 }}
              className="relative overflow-hidden lg:col-span-4 flex flex-col justify-between rounded-[28px] bg-[#C7FF2E] p-7 text-[#0F0F0F]"
            >
              <CourtLinesBackdrop variant="volt" className="absolute inset-0 h-full w-full opacity-75" />
              <div className="relative z-10 space-y-2.5">
                <span className="font-mono text-xs font-bold text-[#2E2E2E]">Colaboración en vivo</span>
                <h3 className="font-display text-xl font-extrabold">Planifica en equipo</h3>
                <p className="text-sm text-[#2E2E2E] leading-relaxed">
                  Edición simultánea por bloques, historial de versiones, comentarios anclados y chat de departamento en tiempo real.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onEnterApp({ targetPath: '/app/colaborar' })}
                className="relative z-10 mt-5 inline-flex min-h-[44px] w-fit items-center gap-1.5 rounded-full bg-[#0F0F0F] px-4 py-2 text-xs font-bold text-[#C7FF2E] hover:bg-[#2E2E2E] transition-colors"
              >
                <span>Abrir salas</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </motion.article>

            {/* Editorial White Card 5 (60% breathing surface + Chilean grade chips) */}
            <motion.article
              whileHover={{ y: -2 }}
              className="lg:col-span-4 flex flex-col justify-between rounded-[28px] border border-[#E5E5E5] bg-white p-7 text-[#0F0F0F]"
            >
              <div className="space-y-3">
                <span className="font-mono text-xs font-bold text-[#3B5200]">Gestión Escolar</span>
                <h3 className="font-display text-xl font-bold">Notas 1,0–7,0 y Buscador OA</h3>
                <p className="text-sm text-[#525252] leading-relaxed">
                  Libro de calificaciones chileno, indicadores automáticos de aprobación y buscador curricular de Sala Cuna a IV° Medio.
                </p>
                <div className="flex flex-wrap items-center gap-1.5 pt-1 font-mono text-xs font-bold tabular-nums">
                  <span className="rounded-lg bg-[#C7FF2E] px-2.5 py-1 text-[#0F0F0F]">6,8</span>
                  <span className="rounded-lg bg-[#F2FFCC] px-2.5 py-1 text-[#3B5200]">5,6</span>
                  <span className="rounded-lg bg-[#F4F4F4] px-2.5 py-1 text-[#2E2E2E]">4,5</span>
                  <span className="rounded-lg bg-[#FCEEEC] px-2.5 py-1 text-[#B84A47]">3,7</span>
                </div>
              </div>
              <span className="mt-5 text-xs font-semibold text-[#525252]">
                Bases descargables en PDF
              </span>
            </motion.article>
          </div>
        </section>

        {/* PARA QUIÉN */}
        <section id="para-quien" className="scroll-mt-24 space-y-6">
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0F0F0F]">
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
                  className="flex flex-col justify-between rounded-[28px] border border-[#E5E5E5] bg-white p-6"
                >
                  <div>
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0F0F0F] text-[#C7FF2E]">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="mt-4 font-display text-lg font-bold text-[#0F0F0F]">
                      {card.title}
                    </h3>
                    <p className="mt-1.5 text-sm text-[#525252] leading-relaxed">{card.desc}</p>
                    <ul className="mt-4 space-y-2">
                      {card.bullets.map((b) => (
                        <li key={b} className="flex items-center gap-2 text-xs text-[#2E2E2E]">
                          <Check className="h-3.5 w-3.5 shrink-0 text-[#0F0F0F]" aria-hidden="true" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={card.action}
                    className="mt-6 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#F4F4F4] px-5 py-2 text-xs font-bold text-[#0F0F0F] transition-colors hover:bg-[#0F0F0F] hover:text-[#C7FF2E]"
                  >
                    <span>{card.cta}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </article>
              );
            })}
          </div>
        </section>

        {/* PLANES DIFERENCIADOS — SINGLE FOCAL ANCHOR (PRO) */}
        <section id="planes" className="scroll-mt-24 space-y-6">
          <div className="max-w-2xl space-y-2">
            <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#3B5200]">
              Beta cerrada · Valores especiales de acceso anticipado
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0F0F0F]">
              Planes claros para cada etapa y perfil
            </h2>
            <p className="text-base text-[#525252]">
              Empieza gratis o elige el plan exacto para tu trabajo: aula escolar con IA, entrenamiento deportivo de clientes o suite completa PRO.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4 items-stretch">
            {[
              {
                tier: 'free' as SubscriptionTier,
                name: 'Base Gratis',
                price: '$0 / mes',
                regularPrice: null as string | null,
                launchNote: null as string | null,
                featuredBadge: null as string | null,
                audience: 'Profesores y estudiantes',
                surface: 'border border-[#E5E5E5] bg-white text-[#0F0F0F]',
                ctaBg: 'bg-[#F4F4F4] text-[#0F0F0F] hover:bg-[#0F0F0F] hover:text-white',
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
                launchNote: 'Anual $24.990 (2m+ gratis)',
                featuredBadge: null as string | null,
                audience: 'Docentes de establecimiento',
                surface: 'border border-[#D4D4D4] bg-white text-[#0F0F0F]',
                ctaBg: 'bg-[#0F0F0F] text-white hover:bg-[#2E2E2E]',
                ctaLabel: 'Elegir Plan Plus',
                items: [
                  'Rúbricas Analíticas MINEDUC PDF y Portafolio MBE',
                  'Banco de Juegos completo (filtros lluvia/espacio)',
                  'Libro de notas 1,0–7,0, calendario y Salas en vivo',
                  'Asistente IA · Anual $24.990 (enero y febrero gratis) o 3m $6.990',
                ],
              },
              {
                tier: 'coach' as SubscriptionTier,
                name: 'Entrenador',
                price: '$3.490 / mes',
                regularPrice: '$5.990',
                launchNote: 'Anual $29.990 (2m+ gratis)',
                featuredBadge: null as string | null,
                audience: 'Clubes, academias y clientes',
                surface: 'bg-[#2E2E2E] text-white',
                ctaBg: 'bg-white text-[#0F0F0F] hover:bg-[#F4F4F4]',
                ctaLabel: 'Elegir Plan Entrenador',
                items: [
                  'Estudio Deporte / Gimnasio + pagos clientes y Ficha IMC',
                  'Carga semanal sRPE, Modo Cancha y Pruebas Físicas',
                  'Portal Privado de Progreso (30) + envío por WhatsApp',
                  'Anual $29.990 ($2.499/mes · 2m+ gratis) o Pack 3m $8.970',
                ],
              },
              {
                tier: 'pro' as SubscriptionTier,
                name: 'Pro',
                price: '$5.490 / mes',
                regularPrice: '$9.990',
                launchNote: 'Anual $44.990 (2m+ gratis)',
                featuredBadge: 'MÁS COMPLETO',
                audience: 'Suite total: aula + cancha + IA',
                surface:
                  'relative overflow-hidden bg-[#0F0F0F] text-white ring-2 ring-[#C7FF2E] shadow-[0_24px_60px_rgba(15,15,15,0.18)]',
                ctaBg: 'bg-[#C7FF2E] text-[#0F0F0F] hover:bg-[#B8F01D]',
                ctaLabel: 'Elegir Plan Pro',
                items: [
                  'Todo Plan Plus + Todo Plan Entrenador sin límites',
                  'Portafolio Docente con IA + Cuota IA ampliada (x3)',
                  'Alertas sRPE (>25%), Portales ilimitados y Cobertura OA',
                  'Anual $44.990 ($3.749/mes · enero y feb. gratis) o 3m $12.990',
                ],
              },
            ].map((p) => {
              const isLight = p.tier === 'free' || p.tier === 'plus';
              return (
                <article
                  key={p.tier}
                  className={`flex flex-col justify-between rounded-[28px] p-6 ${p.surface}`}
                >
                  {p.tier === 'pro' && (
                    <CourtLinesBackdrop variant="dark" className="absolute inset-0 h-full w-full opacity-45" />
                  )}
                  <div className="relative z-10">
                    {p.featuredBadge && (
                      <span className="mb-3 inline-flex items-center gap-1 rounded-full bg-[#C7FF2E] px-2.5 py-0.5 font-mono text-[11px] font-extrabold tracking-wider text-[#0F0F0F]">
                        <Crown className="h-3 w-3" aria-hidden="true" />
                        {p.featuredBadge}
                      </span>
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <p
                        className={`font-mono text-xs ${
                          isLight ? 'text-[#525252]' : 'text-white/75'
                        }`}
                      >
                        {p.audience}
                      </p>
                    </div>
                    <div className="mt-2 flex items-baseline justify-between gap-2">
                      <h3 className="font-display text-2xl font-extrabold">{p.name}</h3>
                      <div className="text-right">
                        {p.regularPrice && (
                          <span className="mr-1.5 font-mono text-xs line-through opacity-65 tabular-nums">
                            {p.regularPrice}
                          </span>
                        )}
                        <span className="font-mono text-sm font-bold tabular-nums">{p.price}</span>
                      </div>
                    </div>
                    {p.launchNote && (
                      <p
                        className={`mt-1.5 font-mono text-xs font-bold ${
                          p.tier === 'pro'
                            ? 'text-[#C7FF2E]'
                            : p.tier === 'coach'
                            ? 'text-white/85'
                            : 'text-[#3B5200]'
                        }`}
                      >
                        {p.launchNote}
                      </p>
                    )}
                    <ul className="mt-5 space-y-2.5">
                      {p.items.map((item) => (
                        <li key={item} className="flex items-start gap-2 text-xs leading-relaxed">
                          <Check
                            className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                              p.tier === 'pro'
                                ? 'text-[#C7FF2E]'
                                : p.tier === 'coach'
                                ? 'text-white'
                                : 'text-[#0F0F0F]'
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
                    className={`relative z-10 mt-7 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold transition-colors ${p.ctaBg}`}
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
        <section className="relative overflow-hidden rounded-[28px] bg-[#0F0F0F] p-8 sm:p-12 text-white flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <CourtLinesBackdrop variant="dark" className="absolute inset-0 h-full w-full opacity-55" />
          <div className="relative z-10 max-w-lg space-y-2">
            <h2 className="font-display text-3xl font-extrabold tracking-tight">
              Empieza hoy con tu cuenta gratuita
            </h2>
            <p className="text-sm text-white/80 leading-relaxed">
              Sincronizado en la nube y preparado para trabajar sin conexión en cancha, gimnasio o pista.
            </p>
          </div>
          <div className="relative z-10 flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onEnterApp({ authMode: 'register' })}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#C7FF2E] px-7 py-3 text-sm font-bold text-[#0F0F0F] hover:bg-[#B8F01D]"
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
      <footer className="border-t border-[#E5E5E5] bg-white">
        <div className="mx-auto flex max-w-[1320px] flex-col gap-3 px-4 py-7 text-xs text-[#525252] sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <div className="flex items-center gap-2 font-display font-semibold text-[#0F0F0F]">
            <BrandLogo size="xs" />
            <span>PlanEFIcador</span>
            <span className="rounded-md bg-[#F2FFCC] px-1.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#3B5200]">
              BETA
            </span>
            <span className="font-normal text-[#525252]">· Chile · En desarrollo activo</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link to={CATALOG_ROUTE} className="font-medium text-[#0F0F0F] hover:underline">
              Catálogo público
            </Link>
            <Link to={PRIVACY_ROUTE} className="font-medium text-[#0F0F0F] hover:underline">
              Política de privacidad
            </Link>
            <Link to={TERMS_ROUTE} className="font-medium text-[#0F0F0F] hover:underline">
              Términos de uso
            </Link>
            <span>Web · Android · iOS</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
