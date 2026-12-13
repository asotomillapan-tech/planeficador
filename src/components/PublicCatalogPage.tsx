import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Clock,
  Copy,
  Download,
  Loader2,
  Search,
  Sparkles,
} from 'lucide-react';
import type { CatalogPlanItem, LessonPlan } from '../types';
import { EDUCATION_LEVELS } from '../data/curriculum';
import { fetchPublicCatalog, fetchPublicCatalogPlan } from '../services/workspaceCloudClient';
import { exportPlanToPDF } from '../utils/exporters';
import { applyPageSeo } from '../utils/seo';
import { UserAvatar } from './UserAvatar';

interface PublicCatalogPageProps {
  isAuthenticated: boolean;
  currentUserId?: string;
  followingIds?: string[];
  onToggleFollow?: (targetUserId: string) => Promise<void> | void;
  onClonePlan?: (plan: LessonPlan) => void;
}

export const PublicCatalogPage: React.FC<PublicCatalogPageProps> = ({
  isAuthenticated,
  currentUserId,
  followingIds = [],
  onToggleFollow,
  onClonePlan,
}) => {
  const { planId } = useParams<{ planId?: string }>();
  const navigate = useNavigate();

  const [items, setItems] = useState<CatalogPlanItem[]>([]);
  const [selectedItem, setSelectedItem] = useState<CatalogPlanItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState('Todos');
  const [contextFilter, setContextFilter] = useState<'todos' | 'escolar' | 'academia'>('todos');

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        if (planId) {
          const item = await fetchPublicCatalogPlan(planId);
          if (!active) return;
          setSelectedItem(item);
          applyPageSeo({
            title: `${item.plan.title} (${item.plan.level}) — Catálogo PlanEFIcador`,
            description:
              item.plan.objetivoClase ||
              `Planificación pública de Educación Física para ${item.plan.level} compartida por ${item.authorName} en PlanEFIcador.`,
            canonicalPath: `/catalogo/${encodeURIComponent(item.id)}`,
            jsonLd: {
              '@context': 'https://schema.org',
              '@type': 'LearningResource',
              name: item.plan.title,
              description: item.plan.objetivoClase || item.plan.desarrollo.slice(0, 220),
              educationalLevel: item.plan.level,
              learningResourceType: 'Lesson Plan',
              inLanguage: 'es-CL',
              author: {
                '@type': 'Person',
                name: item.authorName,
              },
            },
          });
        } else {
          setSelectedItem(null);
          const list = await fetchPublicCatalog({
            q: query,
            level: levelFilter,
            context: contextFilter,
          });
          if (!active) return;
          setItems(list);
          applyPageSeo({
            title: 'Catálogo Público de Planificaciones de Educación Física — PlanEFIcador',
            description:
              'Explora planificaciones públicas de Educación Física y Salud alineadas al currículum MINEDUC y sesiones deportivas compartidas por docentes chilenos.',
            canonicalPath: '/catalogo',
            jsonLd: {
              '@context': 'https://schema.org',
              '@type': 'CollectionPage',
              name: 'Catálogo Público PlanEFIcador',
              inLanguage: 'es-CL',
              description: 'Planificaciones públicas de Educación Física MINEDUC y entrenamiento.',
            },
          });
        }
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'No pudimos cargar el catálogo público.');
      } finally {
        if (active) setLoading(false);
      }
    };
    const timer = window.setTimeout(() => void load(), planId ? 0 : 180);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [planId, query, levelFilter, contextFilter]);

  const handleClone = (plan: LessonPlan) => {
    if (isAuthenticated && onClonePlan) {
      onClonePlan(plan);
      navigate('/app/planificador');
    } else {
      navigate('/app');
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFBFD] text-[#111214]">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-[#E8EAF0]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#111214] text-[#E8EE63] font-display font-extrabold text-sm flex items-center justify-center">
              PE
            </div>
            <div>
              <div className="font-display font-extrabold text-base leading-none">PlanEFIcador</div>
              <div className="text-[11px] text-[#6B7280] font-medium">Catálogo público docente</div>
            </div>
          </Link>

          <div className="flex items-center gap-2.5">
            <Link
              to="/app"
              className="px-4 py-2 rounded-full bg-[#111214] text-[#E8EE63] text-xs font-bold hover:opacity-90"
            >
              {isAuthenticated ? 'Ir a mi espacio' : 'Crear cuenta gratis'}
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {planId ? (
          loading ? (
            <div className="py-20 flex flex-col items-center justify-center text-[#6B7280] gap-3">
              <Loader2 className="w-6 h-6 animate-spin" />
              <span className="text-sm font-medium">Cargando planificación pública...</span>
            </div>
          ) : error || !selectedItem ? (
            <div className="bg-white rounded-[28px] border border-[#E8EAF0] p-10 text-center space-y-4">
              <h1 className="font-display text-2xl font-bold">Planificación no encontrada</h1>
              <p className="text-sm text-[#6B7280]">{error || 'Puede haber sido marcada como privada.'}</p>
              <Link
                to="/catalogo"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#111214] text-white text-xs font-bold"
              >
                <ArrowLeft className="w-4 h-4" />
                Volver al catálogo
              </Link>
            </div>
          ) : (
            <article className="space-y-6">
              <Link
                to="/catalogo"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6B7280] hover:text-[#111214]"
              >
                <ArrowLeft className="w-4 h-4" />
                Volver al catálogo público
              </Link>

              <div className="bg-[#E8EE63] rounded-[28px] p-6 sm:p-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                    <span className="px-2.5 py-1 rounded-lg bg-[#111214] text-[#E8EE63]">
                      {selectedItem.plan.level}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-white/80 text-[#111214]">
                      {selectedItem.plan.durationMinutes} min
                    </span>
                    {selectedItem.plan.oaCodes.map((oa) => (
                      <span key={oa} className="px-2.5 py-1 rounded-lg bg-white/80 text-[#111214]">
                        {oa}
                      </span>
                    ))}
                  </div>
                  <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-[#111214] tracking-tight">
                    {selectedItem.plan.title}
                  </h1>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <div className="flex items-center gap-2.5">
                      <UserAvatar
                        name={selectedItem.authorName}
                        initials={selectedItem.authorInitials}
                        color={selectedItem.authorColor}
                        avatarUrl={selectedItem.authorAvatarUrl}
                        size="sm"
                      />
                      <div className="text-xs">
                        <Link
                          to={`/u/${encodeURIComponent(selectedItem.authorHandle.replace(/^@/, ''))}`}
                          className="font-bold text-[#111214] hover:underline"
                        >
                          {selectedItem.authorName}
                        </Link>
                        <div className="text-[#111214]/70">{selectedItem.authorInstitution}</div>
                      </div>
                    </div>
                    {isAuthenticated &&
                      onToggleFollow &&
                      currentUserId &&
                      selectedItem.authorId !== currentUserId && (
                        <button
                          type="button"
                          onClick={() => void onToggleFollow(selectedItem.authorId)}
                          className={`rounded-full px-3.5 py-1.5 text-[11px] font-bold transition-colors ${
                            followingIds.includes(selectedItem.authorId)
                              ? 'bg-[#111214] text-[#E8EE63]'
                              : 'bg-white/90 text-[#111214] hover:bg-white'
                          }`}
                        >
                          {followingIds.includes(selectedItem.authorId)
                            ? 'Siguiendo al autor'
                            : '+ Seguir autor'}
                        </button>
                      )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => exportPlanToPDF(selectedItem.plan)}
                    className="px-4 py-2.5 rounded-full bg-white text-[#111214] text-xs font-bold hover:bg-[#F6F7F9] flex items-center gap-1.5"
                  >
                    <Download className="w-4 h-4" />
                    Descargar PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => handleClone(selectedItem.plan)}
                    className="px-5 py-2.5 rounded-full bg-[#111214] text-[#E8EE63] text-xs font-bold hover:opacity-90 flex items-center gap-1.5"
                  >
                    <Copy className="w-4 h-4" />
                    {isAuthenticated ? 'Clonar en mi biblioteca' : 'Usar en PlanEFIcador'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[
                  ['Objetivo de la clase', selectedItem.plan.objetivoClase],
                  ['Descripción OA', selectedItem.plan.oaText],
                  ['Inicio / Activación', selectedItem.plan.inicio],
                  ['Desarrollo / Parte principal', selectedItem.plan.desarrollo],
                  ['Cierre / Vuelta a la calma', selectedItem.plan.cierre],
                  ['Evaluación e indicadores', selectedItem.plan.evaluacion],
                  ['Recursos y espacio', selectedItem.plan.recursos],
                  ['Adaptaciones DUA', selectedItem.plan.adaptacionesDUA],
                ]
                  .filter(([, value]) => Boolean(value && value.trim()))
                  .map(([label, value]) => (
                    <section
                      key={label}
                      className="bg-white rounded-2xl border border-[#E8EAF0] p-5 space-y-2"
                    >
                      <h2 className="font-display font-bold text-sm text-[#111214]">{label}</h2>
                      <p className="text-sm text-[#374151] whitespace-pre-line leading-relaxed">
                        {value}
                      </p>
                    </section>
                  ))}
              </div>
            </article>
          )
        ) : (
          <div className="space-y-6">
            {/* Hero */}
            <div className="bg-white rounded-[28px] border border-[#E8EAF0] p-6 sm:p-8 space-y-5">
              <div className="max-w-2xl">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#6B7280]">
                  <BookOpen className="w-4 h-4 text-[#111214]" />
                  Biblioteca abierta para Educación Física
                </div>
                <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#111214] tracking-tight mt-1">
                  Catálogo Público de Planificaciones
                </h1>
                <p className="text-sm sm:text-base text-[#6B7280] mt-2">
                  Descubre sesiones escolares MINEDUC y entrenamientos compartidos abiertamente por la comunidad docente. Descarga en PDF o clona cualquier clase en tu biblioteca.
                </p>
              </div>

              {/* Filters */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-6 relative">
                  <Search className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Buscar por OA, deporte, tema, nivel o docente..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#E8EAF0] text-sm focus:outline-none focus:border-[#111214]"
                  />
                </div>
                <div className="sm:col-span-3">
                  <select
                    value={levelFilter}
                    onChange={(e) => setLevelFilter(e.target.value)}
                    aria-label="Filtrar por nivel"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E8EAF0] text-sm bg-white"
                  >
                    <option value="Todos">Todos los niveles</option>
                    {EDUCATION_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <select
                    value={contextFilter}
                    onChange={(e) =>
                      setContextFilter(e.target.value as 'todos' | 'escolar' | 'academia')
                    }
                    aria-label="Filtrar por contexto"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E8EAF0] text-sm bg-white"
                  >
                    <option value="todos">Escolar y Academia</option>
                    <option value="escolar">Escolar MINEDUC</option>
                    <option value="academia">Academia / Deporte</option>
                  </select>
                </div>
              </div>
            </div>

            {loading ? (
              <div className="py-16 flex flex-col items-center justify-center text-[#6B7280] gap-3">
                <Loader2 className="w-6 h-6 animate-spin" />
                <span className="text-sm font-medium">Buscando planificaciones públicas...</span>
              </div>
            ) : error ? (
              <div className="bg-white rounded-2xl border border-[#F8C4C4] p-6 text-sm text-[#991B1B]">
                {error}
              </div>
            ) : items.length === 0 ? (
              <div className="bg-white rounded-[28px] border border-[#E8EAF0] p-10 text-center space-y-3">
                <Sparkles className="w-8 h-8 mx-auto text-[#111214]" />
                <h2 className="font-display text-lg font-bold">
                  Aún no hay planificaciones públicas que coincidan
                </h2>
                <p className="text-sm text-[#6B7280] max-w-md mx-auto">
                  Cuando los docentes marcan una planificación como pública o la comparten en la comunidad, aparece aquí lista para indexarse y ayudar a otros colegas.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {items.map((item) => (
                  <article
                    key={item.id}
                    className="bg-white rounded-[24px] border border-[#E8EAF0] p-5 flex flex-col justify-between gap-4 hover:border-[#111214] transition-colors"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                        <span className="px-2.5 py-1 rounded-lg bg-[#E8EE63]/50 text-[#111214]">
                          {item.plan.level}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[#6B7280]">
                          <Clock className="w-3.5 h-3.5" />
                          {item.plan.durationMinutes} min
                        </span>
                      </div>

                      <Link to={`/catalogo/${encodeURIComponent(item.id)}`}>
                        <h2 className="font-display font-bold text-lg text-[#111214] leading-snug hover:underline">
                          {item.plan.title}
                        </h2>
                      </Link>

                      <p className="text-xs text-[#6B7280] line-clamp-3 leading-relaxed">
                        {item.plan.objetivoClase || item.plan.desarrollo || 'Planificación lista para usar en cancha o gimnasio.'}
                      </p>

                      {item.plan.oaCodes.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {item.plan.oaCodes.slice(0, 4).map((oa) => (
                            <span
                              key={oa}
                              className="px-2 py-0.5 rounded-md bg-[#F6F7F9] text-[11px] font-bold text-[#374151]"
                            >
                              {oa}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-t border-[#F0F2F5] flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <UserAvatar
                          name={item.authorName}
                          initials={item.authorInitials}
                          color={item.authorColor}
                          avatarUrl={item.authorAvatarUrl}
                          size="xs"
                        />
                        <span className="text-xs font-semibold text-[#374151] truncate">
                          {item.authorName}
                        </span>
                      </div>
                      <Link
                        to={`/catalogo/${encodeURIComponent(item.id)}`}
                        className="text-xs font-bold text-[#111214] hover:underline shrink-0"
                      >
                        Ver clase →
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};
