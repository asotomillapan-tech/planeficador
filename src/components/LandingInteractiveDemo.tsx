import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  CloudRain,
  FileText,
  Layers,
  ShieldCheck,
  Sparkles,
  Smartphone,
} from 'lucide-react';
import { EXERCISE_BANK, STARTER_LESSON_TEMPLATES } from '../data/exerciseBank';
import type { EnterAppOptions } from './LandingPage';

interface LandingInteractiveDemoProps {
  onEnterApp: (options?: EnterAppOptions) => void;
}

type DemoTab = 'games' | 'plan' | 'portal';

export const LandingInteractiveDemo: React.FC<LandingInteractiveDemoProps> = ({
  onEnterApp,
}) => {
  const [activeTab, setActiveTab] = useState<DemoTab>('games');

  // Games demo filter state
  const [rainOnly, setRainOnly] = useState(false);
  const [noEquipOnly, setNoEquipOnly] = useState(false);
  const [blockFilter, setBlockFilter] = useState<'todos' | 'inicio' | 'desarrollo' | 'cierre'>('todos');

  // Plan template demo state
  const [selectedTemplateIdx, setSelectedTemplateIdx] = useState(0);
  const [selectedPlanBlock, setSelectedPlanBlock] = useState<'inicio' | 'desarrollo' | 'cierre' | 'dua'>('desarrollo');

  const demoGames = useMemo(() => {
    return EXERCISE_BANK.filter((item) => item.freeAccess)
      .filter((item) => (!rainOnly ? true : item.rainSafe))
      .filter((item) => (!noEquipOnly ? true : item.equipment === 'sin_material'))
      .filter((item) => (blockFilter === 'todos' ? true : item.block === blockFilter))
      .slice(0, 4);
  }, [rainOnly, noEquipOnly, blockFilter]);

  const activeTemplate = STARTER_LESSON_TEMPLATES[selectedTemplateIdx] ?? STARTER_LESSON_TEMPLATES[0];

  return (
    <section
      id="demo-interactiva"
      aria-label="Prueba interactiva sin registro"
      className="scroll-mt-24 space-y-6"
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl space-y-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8EE63] px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[#111214]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Prueba interactiva sin registro
          </span>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#111214]">
            Explora cómo funciona antes de crear tu cuenta
          </h2>
          <p className="text-sm sm:text-base text-[#525866]">
            Filtra actividades reales del Banco de Juegos, revisa una planificación MINEDUC completa o mira cómo ve un cliente/apoderado su Portal Privado de Progreso.
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="flex w-full md:w-fit flex-nowrap items-center gap-1 overflow-x-auto no-scrollbar rounded-2xl bg-[#F1F2F6] p-1">
          {(
            [
              ['games', 'Banco de Juegos', Layers],
              ['plan', 'Planificación MINEDUC', FileText],
              ['portal', 'Portal de Progreso', Smartphone],
            ] as const
          ).map(([id, label, Icon]) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all whitespace-nowrap ${
                  active
                    ? 'bg-[#111214] text-white shadow-xs'
                    : 'text-[#525866] hover:text-[#111214]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Panel Container */}
      <div className="rounded-[32px] border border-[#E6E8EE] bg-white p-5 sm:p-8 shadow-[0_12px_40px_rgba(17,18,20,0.05)]">
        {/* TAB 1: INTERACTIVE EXERCISE BANK */}
        {activeTab === 'games' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRainOnly((v) => !v)}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    rainOnly
                      ? 'bg-[#111214] text-[#E8EE63]'
                      : 'bg-[#F4F5F7] text-[#374151] hover:bg-[#E8EAEE]'
                  }`}
                >
                  <CloudRain className="h-3.5 w-3.5" aria-hidden="true" />
                  Día de lluvia / Sala
                </button>
                <button
                  type="button"
                  onClick={() => setNoEquipOnly((v) => !v)}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    noEquipOnly
                      ? 'bg-[#111214] text-[#E8EE63]'
                      : 'bg-[#F4F5F7] text-[#374151] hover:bg-[#E8EAEE]'
                  }`}
                >
                  Sin material
                </button>
                <div className="inline-flex items-center rounded-full bg-[#F4F5F7] p-0.5">
                  {(['todos', 'inicio', 'desarrollo', 'cierre'] as const).map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setBlockFilter(b)}
                      className={`min-h-[34px] rounded-full px-3 text-[11px] font-semibold capitalize transition-colors ${
                        blockFilter === b
                          ? 'bg-white text-[#111214] shadow-xs'
                          : 'text-[#6B7280] hover:text-[#111214]'
                      }`}
                    >
                      {b === 'todos' ? 'Todos' : b}
                    </button>
                  ))}
                </div>
              </div>
              <span className="font-mono text-[11px] text-[#6B7280] tabular-nums">
                Mostrando {demoGames.length} actividades de muestra (20 en total)
              </span>
            </div>

            {demoGames.length === 0 ? (
              <div className="rounded-2xl bg-[#F6F7F9] p-6 text-center text-xs text-[#6B7280]">
                No hay actividades en la muestra gratuita con esa combinación exacta. Prueba quitar un filtro.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {demoGames.map((item) => (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-[#ECEEF2] bg-[#FAFBFD] p-4 space-y-2.5 flex flex-col justify-between"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="rounded-full bg-[#111214] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#E8EE63]">
                          {item.block} · {item.durationMin} min
                        </span>
                        <span className="font-mono text-[10px] text-[#6B7280]">
                          {item.rainSafe ? 'Apto sala/lluvia' : 'Cancha'} ·{' '}
                          {item.equipment === 'sin_material' ? 'Sin material' : 'Con material'}
                        </span>
                      </div>
                      <h3 className="font-display text-base font-bold text-[#111214]">
                        {item.title}
                      </h3>
                      <p className="text-xs leading-relaxed text-[#525866]">
                        {item.description}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#ECFDF5] px-3 py-2 text-[11px] text-[#166534]">
                      <strong>Ajuste DUA:</strong> {item.duaTip}
                    </div>
                  </article>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F1F2F5] pt-4">
              <p className="text-xs text-[#525866]">
                En la app puedes insertar cualquiera de estas actividades en <strong>1 clic</strong> directo a Inicio, Desarrollo o Cierre con su adaptación DUA.
              </p>
              <button
                type="button"
                onClick={() => onEnterApp({ authMode: 'register' })}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#111214] px-5 py-2 text-xs font-bold text-[#E8EE63] hover:bg-[#24262C] whitespace-nowrap"
              >
                <span>Usar Banco de Juegos gratis</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: INTERACTIVE MINEDUC LESSON PLAN */}
        {activeTab === 'plan' && (
          <div className="space-y-5">
            <div className="flex flex-nowrap sm:flex-wrap items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {STARTER_LESSON_TEMPLATES.slice(0, 3).map((tpl, idx) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setSelectedTemplateIdx(idx)}
                  className={`min-h-[38px] shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    selectedTemplateIdx === idx
                      ? 'bg-[#9884F4] text-white'
                      : 'bg-[#F4F5F7] text-[#374151] hover:bg-[#E8EAEE]'
                  }`}
                >
                  {tpl.tag}
                </button>
              ))}
            </div>

            <div className="rounded-3xl border border-[#ECEEF2] bg-[#FAFBFD] p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#503BB0]">
                    {activeTemplate.level} · {activeTemplate.oaCodes.join(', ')} · {activeTemplate.durationMinutes} min
                  </span>
                  <h3 className="mt-1 font-display text-lg sm:text-xl font-bold text-[#111214]">
                    {activeTemplate.title}
                  </h3>
                  <p className="mt-1 text-xs text-[#525866] leading-relaxed">
                    <strong>Objetivo:</strong> {activeTemplate.objetivoClase}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold tabular-nums">
                  <span className="rounded-lg bg-[#E8EE63] px-2.5 py-1 text-[#111214]">
                    Inicio {activeTemplate.inicioMinutes}m
                  </span>
                  <span className="rounded-lg bg-[#111214] px-2.5 py-1 text-white">
                    Desarrollo {activeTemplate.desarrolloMinutes}m
                  </span>
                  <span className="rounded-lg bg-[#ECE8FE] px-2.5 py-1 text-[#503BB0]">
                    Cierre {activeTemplate.cierreMinutes}m
                  </span>
                </div>
              </div>

              <div className="flex flex-nowrap overflow-x-auto no-scrollbar gap-1.5">
                {(
                  [
                    ['inicio', 'Inicio'],
                    ['desarrollo', 'Desarrollo'],
                    ['cierre', 'Cierre'],
                    ['dua', 'DUA y Evaluación'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedPlanBlock(key)}
                    className={`min-h-[36px] shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      selectedPlanBlock === key
                        ? 'bg-[#111214] text-white'
                        : 'bg-white text-[#525866] border border-[#ECEEF2]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="rounded-2xl bg-white border border-[#ECEEF2] p-4 text-xs sm:text-sm leading-relaxed text-[#374151] whitespace-pre-line">
                {selectedPlanBlock === 'inicio' && activeTemplate.inicio}
                {selectedPlanBlock === 'desarrollo' && activeTemplate.desarrollo}
                {selectedPlanBlock === 'cierre' && activeTemplate.cierre}
                {selectedPlanBlock === 'dua' && (
                  <div className="space-y-2.5">
                    <p>
                      <strong className="text-[#111214]">Adaptaciones DUA:</strong>{' '}
                      {activeTemplate.adaptacionesDUA}
                    </p>
                    <p>
                      <strong className="text-[#111214]">Evaluación ({activeTemplate.instrumentoEvaluacion}):</strong>{' '}
                      {activeTemplate.evaluacion}
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F1F2F5] pt-4">
              <p className="text-xs text-[#525866]">
                Clona cualquiera de las 6 plantillas rápidas en 1 clic, exporta a PDF limpio y genera su rúbrica analítica MINEDUC.
              </p>
              <button
                type="button"
                onClick={() => onEnterApp({ authMode: 'register' })}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#111214] px-5 py-2 text-xs font-bold text-[#E8EE63] hover:bg-[#24262C] whitespace-nowrap"
              >
                <span>Clonar y editar esta clase</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* TAB 3: PRIVATE PROGRESS PORTAL MOBILE PREVIEW */}
        {activeTab === 'portal' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-center">
            <div className="lg:col-span-5 space-y-4">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] px-3 py-1 font-mono text-[10px] font-bold uppercase text-[#166534]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Enlace privado por WhatsApp · Sin clave
              </span>
              <h3 className="font-display text-2xl font-bold text-[#111214]">
                Lo que ve tu cliente o apoderado desde el celular
              </h3>
              <p className="text-sm text-[#525866] leading-relaxed">
                Comparte asistencia, marcas físicas y carga semanal de entrenamiento en 1 toque. El enlace es de solo lectura, revocable y nunca expone ficha médica, IMC ni mensualidades.
              </p>
              <ul className="space-y-2 text-xs text-[#374151]">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#16A34A] shrink-0" aria-hidden="true" />
                  Plan Entrenador: hasta 30 portales activos simultáneos.
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#16A34A] shrink-0" aria-hidden="true" />
                  Plan Pro: portales ilimitados con tu logo y colores institucionales.
                </li>
              </ul>
              <button
                type="button"
                onClick={() => onEnterApp({ authMode: 'register' })}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#111214] px-5 py-2 text-xs font-bold text-[#E8EE63] hover:bg-[#24262C]"
              >
                <span>Crear mi primer portal</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="lg:col-span-7">
              <div className="rounded-[28px] border border-[#E6E8EE] bg-[#FAFBFD] p-5 space-y-4">
                <div className="rounded-2xl bg-[#111214] p-4 text-white flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-wider text-[#E8EE63]">
                      Academia Atletismo Temuco · Portal Privado
                    </p>
                    <p className="mt-0.5 font-display text-lg font-bold">
                      Matías Rojas · Sub-15 Velocidad
                    </p>
                  </div>
                  <span className="rounded-full bg-white/10 px-3 py-1 font-mono text-[10px] font-semibold">
                    Solo lectura
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div className="rounded-2xl bg-white border border-[#ECEEF2] p-3">
                    <p className="text-[10px] text-[#6B7280]">Asistencia</p>
                    <p className="mt-1 font-display text-xl font-bold text-[#111214] tabular-nums">
                      94%
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white border border-[#ECEEF2] p-3">
                    <p className="text-[10px] text-[#6B7280]">Salto Largo</p>
                    <p className="mt-1 font-display text-xl font-bold text-[#166534] tabular-nums">
                      218 cm
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white border border-[#ECEEF2] p-3">
                    <p className="text-[10px] text-[#6B7280]">Promedio</p>
                    <p className="mt-1 font-display text-xl font-bold text-[#503BB0] tabular-nums">
                      6,6
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl bg-white border border-[#ECEEF2] p-4 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#111214]">
                      <Activity className="h-3.5 w-3.5 text-[#9884F4]" aria-hidden="true" />
                      Carga semanal del grupo (sRPE)
                    </span>
                    <span className="font-mono text-[10px] text-[#6B7280]">Últimas 4 semanas</span>
                  </div>
                  <div className="grid grid-cols-4 gap-2 items-end pt-1">
                    {[
                      { label: 'Sem 1', load: 820, pct: 56 },
                      { label: 'Sem 2', load: 960, pct: 68 },
                      { label: 'Sem 3', load: 1120, pct: 82 },
                      { label: 'Sem 4', load: 1240, pct: 92 },
                    ].map((bar) => (
                      <div key={bar.label} className="flex flex-col items-center gap-1">
                        <span className="font-mono text-[10px] font-bold text-[#111214] tabular-nums">
                          {bar.load}
                        </span>
                        <div className="flex h-16 w-full items-end rounded-lg bg-[#F4F5F7] p-1">
                          <div
                            className="w-full rounded-md bg-[#9884F4]"
                            style={{ height: `${bar.pct}%` }}
                          />
                        </div>
                        <span className="font-mono text-[10px] text-[#6B7280]">{bar.label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
