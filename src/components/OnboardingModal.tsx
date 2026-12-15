import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  FilePenLine,
  GraduationCap,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { AppTab, UserRoleMode } from '../types';

interface OnboardingModalProps {
  isOpen: boolean;
  roleMode: UserRoleMode;
  onSetRoleMode: (mode: UserRoleMode) => void;
  onComplete: (navigateTo?: AppTab) => void;
  onSkip: () => void;
}

const TOTAL_STEPS = 4;
const MODAL_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  isOpen,
  roleMode,
  onSetRoleMode,
  onComplete,
  onSkip,
}) => {
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);

  useEffect(() => {
    if (isOpen) {
      setStep(0);
      setDirection(1);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onSkip();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onSkip]);

  const goToStep = (next: number) => {
    setDirection(next > step ? 1 : -1);
    setStep(next);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111214]/55 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="onboarding-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.24, ease: MODAL_EASE }}
            className="relative w-full max-w-lg overflow-hidden rounded-[30px] bg-white shadow-[0_28px_80px_rgba(17,18,20,0.28)]"
          >
            <div className="flex items-center justify-between border-b border-[#F1F2F5] px-6 py-4">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#111214] font-display text-[11px] font-bold text-[#E8EE63]">
                  PE
                </span>
                <span className="font-mono text-xs text-[#6B7280] tabular-nums">
                  Paso {step + 1} de {TOTAL_STEPS}
                </span>
              </div>
              <button
                type="button"
                aria-label="Cerrar guía"
                onClick={onSkip}
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#6B7280] hover:bg-[#F4F5F7] hover:text-[#111214]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="min-h-[290px] px-6 py-6 sm:px-7">
              <AnimatePresence mode="wait" custom={direction}>
                <motion.div
                  key={step}
                  custom={direction}
                  initial={{ opacity: 0, x: direction > 0 ? 18 : -18 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: direction > 0 ? -18 : 18 }}
                  transition={{ duration: 0.2, ease: MODAL_EASE }}
                  className="space-y-4"
                >
                  {step === 0 && (
                    <>
                      <div className="rounded-3xl bg-[#E8EE63] p-5 text-[#111214]">
                        <h2 id="onboarding-title" className="font-display text-2xl font-bold">
                          Bienvenido a PlanEFIcador
                        </h2>
                        <p className="mt-1 text-sm text-[#111214]/80">
                          Elige cómo quieres comenzar:
                        </p>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <button
                          type="button"
                          onClick={() => onSetRoleMode('docente')}
                          className={`rounded-2xl border-2 p-4 text-left transition-colors ${
                            roleMode === 'docente'
                              ? 'border-[#111214] bg-[#F6F7F9]'
                              : 'border-[#ECEEF2] bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <Users className="h-5 w-5 text-[#111214]" aria-hidden="true" />
                            {roleMode === 'docente' && (
                              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#111214] text-white">
                                <Check className="h-3 w-3" aria-hidden="true" />
                              </span>
                            )}
                          </div>
                          <p className="mt-2.5 font-display text-sm font-bold">Docente / Entrenador</p>
                          <p className="mt-0.5 text-xs text-[#6B7280]">Vista directa y rápida.</p>
                        </button>

                        <button
                          type="button"
                          onClick={() => onSetRoleMode('estudiante')}
                          className={`rounded-2xl border-2 p-4 text-left transition-colors ${
                            roleMode === 'estudiante'
                              ? 'border-[#111214] bg-[#F9FBD8]'
                              : 'border-[#ECEEF2] bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <GraduationCap className="h-5 w-5 text-[#111214]" aria-hidden="true" />
                            {roleMode === 'estudiante' && (
                              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#111214] text-white">
                                <Check className="h-3 w-3" aria-hidden="true" />
                              </span>
                            )}
                          </div>
                          <p className="mt-2.5 font-display text-sm font-bold">Estudiante</p>
                          <p className="mt-0.5 text-xs text-[#6B7280]">Guía pedagógica incluida.</p>
                        </button>
                      </div>
                    </>
                  )}

                  {step === 1 && (
                    <>
                      <h2 id="onboarding-title" className="font-display text-2xl font-bold">
                        Colores claros en tu barra inferior
                      </h2>
                      <p className="text-sm text-[#525866]">
                        Cada sección tiene su propio color para ubicarte rápido:
                      </p>
                      <div className="grid grid-cols-2 gap-2.5">
                        {[
                          { label: 'Feed público', color: 'bg-[#F26666] text-white' },
                          { label: 'Planificador + IA', color: 'bg-[#9884F4] text-white' },
                          { label: 'Colaborar + Chat', color: 'bg-[#E8EE63] text-[#111214]' },
                          { label: 'Calendario', color: 'bg-[#7CD4FA] text-[#111214]' },
                          { label: 'Mis Cursos', color: 'bg-[#85E8A8] text-[#111214]' },
                          { label: 'Perfil y Amigos', color: 'bg-[#1F242D] text-[#E8EE63]' },
                        ].map((item) => (
                          <div
                            key={item.label}
                            className={`rounded-2xl px-3.5 py-3 text-xs font-bold ${item.color}`}
                          >
                            {item.label}
                          </div>
                        ))}
                      </div>
                    </>
                  )}

                  {step === 2 && (
                    <>
                      <h2 id="onboarding-title" className="font-display text-2xl font-bold">
                        Planificador e IA bajo tu control
                      </h2>
                      <p className="text-sm text-[#525866]">
                        Redacta tu clase, descarga el PDF con diseño limpio y usa el Asistente IA solo cuando
                        marques la autorización.
                      </p>
                      <div className="rounded-3xl bg-[#111214] p-5 text-white space-y-3">
                        <div className="flex items-center gap-2 text-[#E8EE63] text-xs font-semibold">
                          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                          <span>Revisar · Sugerencias · Corregir en tu tono</span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-white/80">
                          <FilePenLine className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>Tus planificaciones se sincronizan de forma segura en la nube.</span>
                        </div>
                      </div>
                    </>
                  )}

                  {step === 3 && (
                    <>
                      <h2 id="onboarding-title" className="font-display text-2xl font-bold">
                        Comparte en el Feed y colabora con amigos
                      </h2>
                      <p className="text-sm text-[#525866]">
                        Publica planificaciones en tu perfil, clona ideas de otros profesores y crea
                        salas con chat para planificar en equipo.
                      </p>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="rounded-2xl bg-[#FCEEEC] p-4 text-[#B84A47]">
                          <Sparkles className="h-4 w-4" aria-hidden="true" />
                          <p className="mt-2 font-display text-sm font-bold text-[#111214]">Feed</p>
                          <p className="mt-0.5 text-xs text-[#525866]">Publica, comenta y guarda.</p>
                        </div>
                        <div className="rounded-2xl bg-[#F9FBD8] p-4 text-[#5C5E12]">
                          <MessageSquare className="h-4 w-4" aria-hidden="true" />
                          <p className="mt-2 font-display text-sm font-bold text-[#111214]">Colaborar</p>
                          <p className="mt-0.5 text-xs text-[#525866]">Edita y chatea con amigos.</p>
                        </div>
                      </div>
                    </>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-[#F1F2F5] bg-[#FAFAFB] px-6 py-4">
              {step > 0 ? (
                <button
                  type="button"
                  onClick={() => goToStep(step - 1)}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-full px-3 py-2 text-xs font-semibold text-[#525866] hover:bg-black/5"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Atrás
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onSkip}
                  className="inline-flex min-h-[40px] items-center rounded-full px-3 py-2 text-xs font-medium text-[#6B7280] hover:bg-black/5"
                >
                  Saltar
                </button>
              )}

              <div className="flex items-center gap-1.5">
                {Array.from({ length: TOTAL_STEPS }).map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`Paso ${idx + 1}`}
                    onClick={() => goToStep(idx)}
                    className={`h-2 rounded-full transition-all ${
                      idx === step ? 'w-6 bg-[#111214]' : 'w-2 bg-[#D1D5DB]'
                    }`}
                  />
                ))}
              </div>

              {step < TOTAL_STEPS - 1 ? (
                <button
                  type="button"
                  onClick={() => goToStep(step + 1)}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-full bg-[#111214] px-5 py-2 text-xs font-semibold text-white hover:bg-[#26282E]"
                >
                  <span>Siguiente</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onComplete('home')}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-full bg-[#111214] px-5 py-2 text-xs font-semibold text-white hover:bg-[#26282E]"
                >
                  <span>Comenzar</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
