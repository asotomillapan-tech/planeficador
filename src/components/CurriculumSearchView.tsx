import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Download,
  ExternalLink,
  FileText,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  CURRICULUM_OAS,
  EDUCATION_LEVELS,
  MINISTRY_DOCUMENTS,
} from '../data/curriculum';
import {
  CurriculumOA,
  CurriculumSubject,
  EducationLevel,
} from '../types';
import {
  filterOAs,
  getEjesForLevel,
  getSubjectsForLevel,
} from '../utils/curriculumLogic';
import { downloadMinistryDocumentPDF } from '../utils/exporters';
import { getCourseTheme } from '../utils/themeTokens';

interface CurriculumSearchViewProps {
  customDocNotes: Record<string, string>;
  onSaveDocNote: (docId: string, note: string) => void;
  onUseOAInPlanner: (oa: CurriculumOA) => void;
}

export const CurriculumSearchView: React.FC<CurriculumSearchViewProps> = ({
  customDocNotes,
  onSaveDocNote,
  onUseOAInPlanner,
}) => {
  const [subTab, setSubTab] = useState<'oas' | 'documents'>('oas');
  const [query, setQuery] = useState('');
  const [level, setLevel] = useState<EducationLevel | 'todos'>('todos');
  const [subject, setSubject] = useState<CurriculumSubject | 'todas'>('todas');
  const [eje, setEje] = useState<string>('todos');
  const [editingNoteDocId, setEditingNoteDocId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  const availableSubjects = useMemo(
    () => getSubjectsForLevel(level, CURRICULUM_OAS),
    [level]
  );

  const availableEjes = useMemo(
    () => getEjesForLevel(level, CURRICULUM_OAS, subject),
    [level, subject]
  );

  const handleLevelChange = (nextLevel: EducationLevel | 'todos') => {
    setLevel(nextLevel);
    const nextSubjects = getSubjectsForLevel(nextLevel, CURRICULUM_OAS);
    const nextSubject: CurriculumSubject | 'todas' =
      subject !== 'todas' && !nextSubjects.includes(subject) ? 'todas' : subject;
    if (nextSubject !== subject) {
      setSubject(nextSubject);
    }
    const nextEjes = getEjesForLevel(nextLevel, CURRICULUM_OAS, nextSubject);
    if (eje !== 'todos' && !nextEjes.includes(eje)) {
      setEje('todos');
    }
  };

  const filteredOAs = useMemo(
    () => filterOAs(CURRICULUM_OAS, { query, level, subject, eje }),
    [query, level, subject, eje]
  );

  const resetFilters = () => {
    setQuery('');
    setLevel('todos');
    setSubject('todas');
    setEje('todos');
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation Segmented Toggle */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label="Secciones curriculares"
          className="inline-flex w-fit rounded-2xl bg-[#F4F5F7] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'oas'}
            onClick={() => setSubTab('oas')}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition-all whitespace-nowrap ${
              subTab === 'oas'
                ? 'bg-[#111214] text-white shadow-xs'
                : 'text-[#6B7280] hover:text-[#111214]'
            }`}
          >
            Buscador de OA ({CURRICULUM_OAS.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'documents'}
            onClick={() => setSubTab('documents')}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition-all whitespace-nowrap ${
              subTab === 'documents'
                ? 'bg-[#111214] text-white shadow-xs'
                : 'text-[#6B7280] hover:text-[#111214]'
            }`}
          >
            Bases y Planes MINEDUC ({MINISTRY_DOCUMENTS.length})
          </button>
        </div>

        <p className="text-xs text-[#6B7280]">
          Currículum nacional desde Sala Cuna hasta IV° Medio y Entrenamiento Deportivo
        </p>
      </div>

      {subTab === 'oas' ? (
        <>
          {/* Filter Bar */}
          <section
            aria-label="Filtros del buscador de OA"
            className="rounded-[26px] bg-[#F6F7F9] p-5"
          >
            <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
              <div className="md:col-span-5">
                <label htmlFor="oa-search-input" className="block text-[11px] font-medium text-[#6B7280]">
                  Buscar por palabra clave, código o verbo
                </label>
                <div className="relative mt-1">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]"
                    aria-hidden="true"
                  />
                  <input
                    id="oa-search-input"
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Ej. motrices, FITT, equilibrio, EF05, fisiología..."
                    className="w-full rounded-2xl bg-white py-2.5 pl-10 pr-3 text-sm text-[#111214] focus:outline-2 focus:outline-[#111214]"
                  />
                </div>
              </div>

              <div className="md:col-span-2">
                <label htmlFor="oa-level-filter" className="block text-[11px] font-medium text-[#6B7280]">
                  Nivel educativo
                </label>
                <select
                  id="oa-level-filter"
                  value={level}
                  onChange={(e) => handleLevelChange(e.target.value as EducationLevel | 'todos')}
                  className="mt-1 w-full rounded-2xl bg-white px-3 py-2.5 text-xs text-[#111214]"
                >
                  <option value="todos">Todos los niveles</option>
                  {EDUCATION_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3">
                <label htmlFor="oa-subject-filter" className="block text-[11px] font-medium text-[#6B7280]">
                  Asignatura / Área
                </label>
                <select
                  id="oa-subject-filter"
                  value={subject}
                  onChange={(e) => {
                    const nextSub = e.target.value as CurriculumSubject | 'todas';
                    setSubject(nextSub);
                    const nextEjes = getEjesForLevel(level, CURRICULUM_OAS, nextSub);
                    if (eje !== 'todos' && !nextEjes.includes(eje)) {
                      setEje('todos');
                    }
                  }}
                  className="mt-1 w-full rounded-2xl bg-white px-3 py-2.5 text-xs text-[#111214]"
                >
                  <option value="todas">Todas las asignaturas</option>
                  {availableSubjects.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <label htmlFor="oa-eje-filter" className="block text-[11px] font-medium text-[#6B7280]">
                  Eje temático
                </label>
                <select
                  id="oa-eje-filter"
                  value={eje}
                  onChange={(e) => setEje(e.target.value)}
                  className="mt-1 w-full rounded-2xl bg-white px-3 py-2.5 text-xs text-[#111214]"
                >
                  <option value="todos">Todos los ejes</option>
                  {availableEjes.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B7280]">
              <span className="tabular-nums">
                Mostrando <strong className="text-[#111214]">{filteredOAs.length}</strong> objetivos de aprendizaje
              </span>
              {(query || level !== 'todos' || subject !== 'todas' || eje !== 'todos') && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#111214] hover:bg-[#ECEEF2]"
                >
                  Limpiar filtros
                </button>
              )}
            </div>
          </section>

          {/* OA Results */}
          {filteredOAs.length === 0 ? (
            <div className="rounded-[28px] border border-dashed border-[#E5E7EB] bg-[#F6F7F9] p-10 text-center">
              <p className="text-sm font-semibold text-[#111214]">
                No encontramos objetivos que coincidan con tu búsqueda.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 rounded-full bg-[#111214] px-4 py-2 text-xs font-semibold text-white"
              >
                Restablecer búsqueda
              </button>
            </div>
          ) : (
            <div className="space-y-3" data-testid="oa-results-list">
              {filteredOAs.map((oa, idx) => {
                const theme = getCourseTheme(idx);
                return (
                  <article
                    key={oa.id}
                    className="rounded-[24px] border border-[#ECEEF2] bg-white p-5 transition-colors hover:border-[#111214]/25"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="rounded-lg bg-[#111214] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-white">
                            {oa.code}
                          </span>
                          <span className={`rounded-lg px-2.5 py-0.5 text-[11px] font-semibold ${theme.softBg} ${theme.softText}`}>
                            {oa.level}
                          </span>
                          <span className="text-[#6B7280]">{oa.subject}</span>
                          {oa.eje !== oa.subject && (
                            <span className="text-[#8E929B]">· {oa.eje}</span>
                          )}
                        </div>
                        <p className="mt-2.5 text-sm leading-relaxed text-[#111214]">
                          {oa.description}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => onUseOAInPlanner(oa)}
                        className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full bg-[#111214] px-4 py-2 text-xs font-semibold text-white hover:bg-[#26282E] transition-colors whitespace-nowrap shrink-0"
                      >
                        Usar en Planificador
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#F1F2F5] pt-3.5 md:grid-cols-2">
                      <div className="rounded-2xl bg-[#F6F7F9] p-3.5">
                        <p className="text-xs font-semibold text-[#111214]">
                          Indicadores de evaluación sugeridos
                        </p>
                        <ul className="mt-1.5 space-y-1 text-xs text-[#4B5563] list-disc pl-4">
                          {oa.indicadores.map((ind, i) => (
                            <li key={i}>{ind}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-2xl bg-[#F6F7F9] p-3.5">
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-[#111214]">
                          <Sparkles className="h-3.5 w-3.5 text-[#111214]" aria-hidden="true" />
                          Orientación del Plan ({oa.unidadSugerida})
                        </p>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#4B5563]">
                          {oa.sugerenciaPedagogica}
                        </p>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      ) : (
        /* Bases Curriculares & Planes de Estudio Downloads */
        <section className="space-y-4">
          <div className="rounded-[26px] bg-[#F6F7F9] p-5">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#111214] text-white shrink-0">
                <BookOpen className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display text-sm font-semibold text-[#111214]">
                  Documentos Ministeriales de Referencia (Sala Cuna a IV° Medio)
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#6B7280]">
                  Toda la clasificación de niveles, OA y revisiones con Google Gemini se basa en estos marcos curriculares. Descarga cada compendio en PDF listo para consulta offline o agrega notas propias de tu establecimiento.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {MINISTRY_DOCUMENTS.map((doc, idx) => {
              const matchingOAs = CURRICULUM_OAS.filter((oa) => doc.levels.includes(oa.level));
              const savedNote = customDocNotes[doc.id] ?? '';
              const isEditing = editingNoteDocId === doc.id;
              const theme = getCourseTheme(idx);

              return (
                <article
                  key={doc.id}
                  className="flex flex-col justify-between rounded-[26px] border border-[#ECEEF2] bg-white p-5"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className={`rounded-lg px-2.5 py-0.5 font-semibold ${theme.softBg} ${theme.softText}`}>
                        {doc.type}
                      </span>
                      <span className="text-[#6B7280]">{doc.cycle}</span>
                      <span className="rounded-lg bg-[#F4F5F7] px-2 py-0.5 font-mono text-[11px] font-medium text-[#111214]">
                        {matchingOAs.length} OA
                      </span>
                    </div>
                    <h3 className="mt-2.5 font-display text-base font-semibold text-[#111214]">
                      {doc.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#8E929B]">{doc.year}</p>
                    <p className="mt-3 text-sm leading-relaxed text-[#4B5563]">
                      {doc.summary}
                    </p>

                    <div className="mt-3.5 rounded-2xl bg-[#F6F7F9] p-3.5">
                      <p className="text-[11px] font-semibold text-[#111214]">Ejes principales</p>
                      <p className="mt-1 text-xs text-[#4B5563]">
                        {doc.keyAxes.join(' · ')}
                      </p>
                    </div>

                    {savedNote && !isEditing && (
                      <div className="mt-3 rounded-2xl bg-[#F9FBD8] p-3 text-xs text-[#111214]">
                        <span className="font-semibold">Nota local: </span>
                        {savedNote}
                      </div>
                    )}

                    {isEditing && (
                      <div className="mt-3 space-y-2">
                        <label htmlFor={`note-${doc.id}`} className="block text-xs font-medium text-[#4B5563]">
                          Nota o lineamiento de tu colegio / academia
                        </label>
                        <textarea
                          id={`note-${doc.id}`}
                          rows={2}
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          placeholder="Ej. Priorizar OA 01 y OA 06 en primer semestre según PME..."
                          className="w-full rounded-2xl bg-[#F6F7F9] p-3 text-xs text-[#111214]"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingNoteDocId(null)}
                            className="rounded-full px-3 py-1.5 text-xs text-[#6B7280]"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onSaveDocNote(doc.id, noteDraft.trim());
                              setEditingNoteDocId(null);
                            }}
                            className="rounded-full bg-[#111214] px-3.5 py-1.5 text-xs font-semibold text-white"
                          >
                            Guardar nota
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[#F1F2F5] pt-4">
                    <button
                      type="button"
                      onClick={() => downloadMinistryDocumentPDF(doc, matchingOAs, savedNote)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#111214] px-4 py-2 text-xs font-semibold text-white hover:bg-[#26282E] transition-colors whitespace-nowrap"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      Descargar PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingNoteDocId(doc.id);
                        setNoteDraft(savedNote);
                      }}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#F4F5F7] px-3.5 py-2 text-xs font-medium text-[#111214] hover:bg-[#E8EAEE] whitespace-nowrap"
                    >
                      <FileText className="h-3.5 w-3.5 text-[#4B5563]" aria-hidden="true" />
                      {savedNote ? 'Editar nota' : 'Agregar nota'}
                    </button>
                    <a
                      href={doc.officialUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-[38px] items-center gap-1 px-2.5 py-2 text-xs font-medium text-[#6B7280] hover:text-[#111214] whitespace-nowrap"
                    >
                      Portal oficial
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
