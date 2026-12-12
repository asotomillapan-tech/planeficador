import React, { useMemo, useState } from 'react';
import {
  Calculator,
  Check,
  Download,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  CurriculumOA,
  InstitutionalBranding,
  LessonPlan,
  RubricCriterion,
  RubricDocument,
} from '../types';
import {
  buildGradeScaleTable,
  buildRubricFromPlan,
  formatRubricAsPlanText,
} from '../utils/rubricLogic';
import { exportRubricToPDF } from '../utils/exporters';

interface RubricGeneratorModalProps {
  plan: LessonPlan;
  matchingOAs: CurriculumOA[];
  branding?: InstitutionalBranding;
  onInsertIntoPlan: (rubricText: string, instrumentName: string) => void;
  onClose: () => void;
}

export const RubricGeneratorModal: React.FC<RubricGeneratorModalProps> = ({
  plan,
  matchingOAs,
  branding,
  onInsertIntoPlan,
  onClose,
}) => {
  const [rubric, setRubric] = useState<RubricDocument>(() =>
    buildRubricFromPlan(plan, matchingOAs)
  );
  const [showScale, setShowScale] = useState(false);

  const maxPoints = useMemo(() => rubric.criteria.length * 4, [rubric.criteria.length]);
  const scaleRows = useMemo(
    () => buildGradeScaleTable(maxPoints, rubric.exigenciaPct),
    [maxPoints, rubric.exigenciaPct]
  );

  const updateCriterion = (id: string, patch: Partial<RubricCriterion>) => {
    setRubric((prev) => ({
      ...prev,
      criteria: prev.criteria.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  };

  const addCriterion = () => {
    const idx = rubric.criteria.length + 1;
    setRubric((prev) => ({
      ...prev,
      criteria: [
        ...prev.criteria,
        {
          id: `crit-${Date.now()}-${idx}`,
          indicator: `Criterio ${idx}`,
          destacado: 'Logra el criterio con autonomía, precisión técnica y transferencia motriz.',
          logrado: 'Cumple el criterio de forma consistente con mínimos ajustes.',
          medianamente: 'Cumple parcialmente el criterio requiriendo apoyo guiado.',
          porLograr: 'Requiere acompañamiento directo para iniciar el desempeño esperado.',
        },
      ],
    }));
  };

  const removeCriterion = (id: string) => {
    if (rubric.criteria.length <= 1) return;
    setRubric((prev) => ({
      ...prev,
      criteria: prev.criteria.filter((c) => c.id !== id),
    }));
  };

  const handleInsert = () => {
    const formatted = formatRubricAsPlanText(rubric);
    onInsertIntoPlan(formatted, `Rúbrica analítica (${maxPoints} pts · ${rubric.exigenciaPct}%)`);
    onClose();
  };

  const handleExportPdf = () => {
    exportRubricToPDF(rubric, branding);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Generador de rúbricas e instrumentos de evaluación"
    >
      <div className="bg-white rounded-[28px] border border-[#E8EAF0] w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-6 py-5 bg-[#F6F7F9] border-b border-[#E8EAF0] flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6B7280]">
              <Sparkles className="w-3.5 h-3.5 text-[#111214]" />
              Evaluación MINEDUC · Escala chilena 1,0 a 7,0
            </div>
            <h2 className="font-display text-xl font-bold text-[#111214] mt-1">
              Generador de Rúbrica Analítica
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowScale((v) => !v)}
              className={`px-3.5 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 border transition-colors ${
                showScale
                  ? 'bg-[#111214] text-white border-[#111214]'
                  : 'bg-white text-[#111214] border-[#E8EAF0] hover:bg-[#F6F7F9]'
              }`}
            >
              <Calculator className="w-3.5 h-3.5" />
              {showScale ? 'Ver criterios' : `Tabla de notas (${maxPoints} pts)`}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar generador de rúbrica"
              className="w-9 h-9 rounded-full bg-white border border-[#E8EAF0] flex items-center justify-center text-[#111214] hover:bg-[#111214] hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Controls Strip */}
        <div className="px-6 py-4 border-b border-[#E8EAF0] grid grid-cols-1 md:grid-cols-12 gap-3 bg-white">
          <div className="md:col-span-7">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B7280] mb-1">
              Título del instrumento
            </label>
            <input
              type="text"
              value={rubric.title}
              onChange={(e) => setRubric((prev) => ({ ...prev, title: e.target.value }))}
              className="w-full px-3.5 py-2 rounded-xl border border-[#E8EAF0] text-sm font-semibold text-[#111214] focus:outline-none focus:border-[#111214]"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B7280] mb-1">
              Exigencia nota 4,0 (%)
            </label>
            <select
              value={rubric.exigenciaPct}
              onChange={(e) =>
                setRubric((prev) => ({ ...prev, exigenciaPct: Number(e.target.value) }))
              }
              className="w-full px-3.5 py-2 rounded-xl border border-[#E8EAF0] text-sm font-semibold text-[#111214] bg-white focus:outline-none focus:border-[#111214]"
            >
              <option value={50}>50% exigencia</option>
              <option value={55}>55% exigencia</option>
              <option value={60}>60% exigencia (estándar)</option>
              <option value={65}>65% exigencia</option>
              <option value={70}>70% exigencia</option>
            </select>
          </div>
          <div className="md:col-span-2 flex flex-col justify-end">
            <div className="px-3.5 py-2 rounded-xl bg-[#E8EE63]/40 border border-[#D7DE44] text-center">
              <div className="text-[10px] font-bold uppercase text-[#565A16]">Puntaje Máx.</div>
              <div className="font-display font-extrabold text-base text-[#111214]">
                {maxPoints} pts
              </div>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {showScale ? (
            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display font-bold text-base text-[#111214]">
                  Escala de calificaciones chilena ({rubric.exigenciaPct}% de exigencia · {maxPoints} pts)
                </h3>
                <span className="text-xs text-[#6B7280]">
                  Nota 4,0 desde {Math.ceil((maxPoints * rubric.exigenciaPct) / 100)} pts
                </span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2">
                {scaleRows.map((row) => {
                  const passing = row.approved;
                  return (
                    <div
                      key={row.points}
                      className={`p-2.5 rounded-xl border text-center ${
                        passing
                          ? 'bg-[#F6FBF7] border-[#CDEED7]'
                          : 'bg-[#FFF6F6] border-[#F7D4D4]'
                      }`}
                    >
                      <div className="text-[11px] font-semibold text-[#6B7280]">{row.points} pts</div>
                      <div
                        className={`font-display text-lg font-extrabold ${
                          passing ? 'text-[#166534]' : 'text-[#B91C1C]'
                        }`}
                      >
                        {row.grade.toFixed(1).replace('.', ',')}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <>
              {rubric.criteria.map((criterion, index) => (
                <div
                  key={criterion.id}
                  className="p-4 rounded-2xl border border-[#E8EAF0] bg-[#FAFBFD] space-y-3"
                >
                  <div className="flex flex-wrap items-center gap-3 justify-between">
                    <div className="flex items-center gap-2 flex-1 min-w-[220px]">
                      <span className="w-6 h-6 rounded-full bg-[#111214] text-[#E8EE63] text-xs font-bold flex items-center justify-center shrink-0">
                        {index + 1}
                      </span>
                      <input
                        type="text"
                        value={criterion.indicator}
                        onChange={(e) => updateCriterion(criterion.id, { indicator: e.target.value })}
                        placeholder="Nombre del criterio o indicador de evaluación"
                        className="flex-1 px-3 py-1.5 rounded-xl bg-white border border-[#E8EAF0] text-sm font-semibold text-[#111214]"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#6B7280]">4 pts máx.</span>
                      <button
                        type="button"
                        onClick={() => removeCriterion(criterion.id)}
                        disabled={rubric.criteria.length <= 1}
                        aria-label="Eliminar criterio"
                        className="p-1.5 rounded-xl text-[#6B7280] hover:text-[#DC2626] hover:bg-white disabled:opacity-30"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    {(
                      [
                        ['destacado', 'Destacado (4)', 'border-[#85E8A8] bg-[#F2FCF5]'],
                        ['logrado', 'Logrado (3)', 'border-[#7CD4FA] bg-[#F0FAFF]'],
                        ['medianamente', 'Med. Logrado (2)', 'border-[#E8EE63] bg-[#FCFDED]'],
                        ['porLograr', 'Por Lograr (1)', 'border-[#F26666]/40 bg-[#FFF5F5]'],
                      ] as const
                    ).map(([key, label, tone]) => (
                      <div key={key} className={`p-2.5 rounded-xl border ${tone}`}>
                        <div className="text-[11px] font-bold text-[#111214] mb-1">{label}</div>
                        <textarea
                          rows={3}
                          value={criterion[key]}
                          onChange={(e) => updateCriterion(criterion.id, { [key]: e.target.value })}
                          className="w-full text-xs text-[#2B2D33] bg-white/80 rounded-lg p-2 border border-black/5 focus:outline-none focus:border-[#111214] resize-none"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={addCriterion}
                className="w-full py-3 rounded-2xl border border-dashed border-[#CBD0DC] text-sm font-semibold text-[#111214] hover:bg-[#F6F7F9] flex items-center justify-center gap-2 transition-colors"
              >
                <Plus className="w-4 h-4" />
                Agregar criterio de evaluación
              </button>
            </>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-[#F6F7F9] border-t border-[#E8EAF0] flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-[#6B7280]">
            {rubric.criteria.length} criterios · {maxPoints} puntos totales · Nota 4,0 al {rubric.exigenciaPct}%
          </span>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportPdf}
              className="px-4 py-2.5 rounded-full bg-white border border-[#E8EAF0] text-xs font-bold text-[#111214] hover:bg-[#111214] hover:text-white flex items-center gap-2 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Descargar PDF con escala
            </button>
            <button
              type="button"
              onClick={handleInsert}
              className="px-5 py-2.5 rounded-full bg-[#111214] text-[#E8EE63] text-xs font-bold hover:opacity-90 flex items-center gap-2 transition-opacity"
            >
              <Check className="w-3.5 h-3.5" />
              Insertar en la planificación
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
