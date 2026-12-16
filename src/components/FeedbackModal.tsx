import React, { useEffect, useState } from 'react';
import {
  Bug,
  CheckCircle2,
  Clock,
  Lightbulb,
  Loader2,
  MessageSquarePlus,
  Send,
  X,
} from 'lucide-react';
import type { AppTab, UserFeedbackCategory, UserFeedbackItem } from '../types';
import { fetchMyFeedback, submitUserFeedback } from '../services/feedbackClient';
import {
  FEEDBACK_SECTIONS,
  FEEDBACK_STATUS_LABELS,
} from '../utils/feedbackLogic';

interface FeedbackModalProps {
  open: boolean;
  activeTab: AppTab;
  pagePath: string;
  onClose: () => void;
  onSubmitted?: (category: UserFeedbackCategory) => void;
}

function mapTabToDefaultSection(tab: AppTab): string {
  switch (tab) {
    case 'planner':
      return 'Planificador de clases';
    case 'annual':
    case 'curriculum':
      return 'Planificación anual y Cobertura';
    case 'plans':
    case 'collaborate':
      return 'Biblioteca y Colaborativo';
    case 'courses':
      return 'Cursos, Nóminas y Pruebas Físicas';
    case 'calendar':
      return 'Calendario y Recordatorios';
    case 'feed':
      return 'Feed y Comunidad';
    case 'pricing':
      return 'Planes, Pagos y Keys';
    case 'profile':
      return 'Perfil y Cuenta';
    default:
      return 'Otro / General';
  }
}

export const FeedbackModal: React.FC<FeedbackModalProps> = ({
  open,
  activeTab,
  pagePath,
  onClose,
  onSubmitted,
}) => {
  const [mode, setMode] = useState<'new' | 'history'>('new');
  const [category, setCategory] = useState<UserFeedbackCategory>('sugerencia');
  const [section, setSection] = useState<string>(() => mapTabToDefaultSection(activeTab));
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedOk, setSubmittedOk] = useState(false);

  const [myItems, setMyItems] = useState<UserFeedbackItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSection(mapTabToDefaultSection(activeTab));
    setError(null);
    setSubmittedOk(false);
  }, [open, activeTab]);

  useEffect(() => {
    if (!open || mode !== 'history') return;
    let cancelled = false;
    setLoadingHistory(true);
    fetchMyFeedback()
      .then((items) => {
        if (!cancelled) setMyItems(items);
      })
      .catch(() => {
        // Keep current list on transient fetch failure
      })
      .finally(() => {
        if (!cancelled) setLoadingHistory(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, mode]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const created = await submitUserFeedback({
        category,
        section,
        subject: subject.trim(),
        description: description.trim(),
        pagePath,
      });
      setMyItems((prev) => [created, ...prev]);
      setSubject('');
      setDescription('');
      setSubmittedOk(true);
      onSubmitted?.(category);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo enviar tu mensaje.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111214]/55 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="feedback-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl overflow-hidden rounded-[28px] border border-[#ECEEF2] bg-white shadow-[0_24px_64px_rgba(17,18,20,0.22)]">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#F1F2F5] px-6 py-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#111214] text-[#E8EE63] shrink-0">
              <MessageSquarePlus className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="feedback-modal-title"
                className="font-display text-lg font-bold text-[#111214]"
              >
                Sugerencias y reporte de errores · BETA
              </h2>
              <p className="text-xs text-[#6B7280]">
                Beta cerrada: tus comentarios y reportes guían directamente las próximas mejoras.
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Cerrar ventana"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F4F5F7] text-[#525866] hover:bg-[#E8EAEE] hover:text-[#111214]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="flex items-center gap-1.5 border-b border-[#F1F2F5] bg-[#FAFBFD] px-6 py-3">
          <button
            type="button"
            onClick={() => {
              setMode('new');
              setSubmittedOk(false);
            }}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              mode === 'new'
                ? 'bg-[#111214] text-white'
                : 'text-[#525866] hover:bg-[#ECEEF2] hover:text-[#111214]'
            }`}
          >
            Enviar nuevo
          </button>
          <button
            type="button"
            data-testid="feedback-history-tab"
            onClick={() => setMode('history')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              mode === 'history'
                ? 'bg-[#111214] text-white'
                : 'text-[#525866] hover:bg-[#ECEEF2] hover:text-[#111214]'
            }`}
          >
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Mis envíos{myItems.length > 0 ? ` (${myItems.length})` : ''}</span>
          </button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto px-6 py-5">
          {mode === 'new' ? (
            submittedOk ? (
              <div className="py-6 text-center space-y-4">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#DCF9E6] text-[#1A6B40]">
                  <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-display text-base font-bold text-[#111214]">
                    {category === 'error'
                      ? '¡Gracias por avisarnos!'
                      : '¡Gracias por tu sugerencia!'}
                  </h3>
                  <p className="text-xs text-[#525866] max-w-sm mx-auto">
                    Tu mensaje quedó registrado para el equipo. Puedes revisar su estado y respuesta
                    en la pestaña «Mis envíos».
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setSubmittedOk(false)}
                    className="rounded-full bg-[#F4F5F7] px-4 py-2 text-xs font-semibold text-[#111214] hover:bg-[#E8EAEE]"
                  >
                    Enviar otro
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSubmittedOk(false);
                      setMode('history');
                    }}
                    className="rounded-full bg-[#111214] px-4 py-2 text-xs font-semibold text-[#E8EE63] hover:bg-[#24262C]"
                  >
                    Ver mis envíos
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-[11px] font-semibold text-[#525866]">
                    ¿Qué deseas enviar?
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      data-testid="feedback-type-sugerencia"
                      onClick={() => setCategory('sugerencia')}
                      className={`flex items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-xs font-bold transition-all ${
                        category === 'sugerencia'
                          ? 'border-[#111214] bg-[#111214] text-[#E8EE63]'
                          : 'border-[#E5E7EB] bg-[#F9FAFB] text-[#525866] hover:border-[#D1D5DB]'
                      }`}
                    >
                      <Lightbulb className="h-4 w-4" aria-hidden="true" />
                      <span>Sugerencia o idea</span>
                    </button>
                    <button
                      type="button"
                      data-testid="feedback-type-error"
                      onClick={() => setCategory('error')}
                      className={`flex items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-xs font-bold transition-all ${
                        category === 'error'
                          ? 'border-[#B84A47] bg-[#FCEEEC] text-[#B84A47]'
                          : 'border-[#E5E7EB] bg-[#F9FAFB] text-[#525866] hover:border-[#D1D5DB]'
                      }`}
                    >
                      <Bug className="h-4 w-4" aria-hidden="true" />
                      <span>Notificar un error</span>
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="feedback-section-select"
                    className="mb-1.5 block text-[11px] font-semibold text-[#525866]"
                  >
                    Sección de la app
                  </label>
                  <select
                    id="feedback-section-select"
                    value={section}
                    onChange={(e) => setSection(e.target.value)}
                    className="w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2.5 text-xs font-medium text-[#111214]"
                  >
                    {FEEDBACK_SECTIONS.map((sec) => (
                      <option key={sec} value={sec}>
                        {sec}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="feedback-subject-input"
                    className="mb-1.5 block text-[11px] font-semibold text-[#525866]"
                  >
                    Asunto breve
                  </label>
                  <input
                    id="feedback-subject-input"
                    data-testid="feedback-subject-input"
                    type="text"
                    required
                    minLength={3}
                    maxLength={120}
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder={
                      category === 'error'
                        ? 'Ej. Al descargar el PDF en celular se corta el encabezado'
                        : 'Ej. Agregar filtro por semestre en la biblioteca'
                    }
                    className="w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2.5 text-xs text-[#111214] placeholder:text-[#9CA3AF]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="feedback-description-input"
                    className="mb-1.5 block text-[11px] font-semibold text-[#525866]"
                  >
                    {category === 'error'
                      ? '¿Qué ocurrió y qué estabas haciendo?'
                      : 'Cuéntanos tu propuesta en detalle'}
                  </label>
                  <textarea
                    id="feedback-description-input"
                    data-testid="feedback-description-input"
                    required
                    minLength={10}
                    maxLength={1500}
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={
                      category === 'error'
                        ? 'Indica los pasos que seguiste, en qué dispositivo estabas y qué mensaje viste...'
                        : 'Explícanos cómo te ayudaría esta mejora en tu día a día...'
                    }
                    className="w-full resize-none rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2.5 text-xs leading-relaxed text-[#111214] placeholder:text-[#9CA3AF]"
                  />
                </div>

                {error && (
                  <div
                    role="alert"
                    className="rounded-2xl bg-[#FCEEEC] px-4 py-2.5 text-xs font-semibold text-[#B84A47]"
                  >
                    {error}
                  </div>
                )}

                <div className="flex items-center justify-between gap-3 pt-1">
                  <span className="text-[11px] text-[#8E929B]">
                    Se incluirá la sección actual para ayudarte más rápido.
                  </span>
                  <button
                    type="submit"
                    disabled={submitting}
                    data-testid="feedback-submit-btn"
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#111214] px-5 py-2 text-xs font-bold text-[#E8EE63] hover:bg-[#24262C] disabled:opacity-60 shrink-0"
                  >
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>Enviar</span>
                  </button>
                </div>
              </form>
            )
          ) : loadingHistory ? (
            <div className="flex items-center justify-center gap-2 py-10 text-xs text-[#6B7280]">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Cargando tus envíos...</span>
            </div>
          ) : myItems.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#6B7280]">
              Aún no has enviado sugerencias ni reportes de error.
            </div>
          ) : (
            <div className="space-y-3">
              {myItems.map((item) => (
                <article
                  key={item.id}
                  className="rounded-2xl border border-[#ECEEF2] bg-[#FAFBFD] p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-bold ${
                          item.category === 'error'
                            ? 'bg-[#FCEEEC] text-[#B84A47]'
                            : 'bg-[#F3F0FF] text-[#503BB0]'
                        }`}
                      >
                        {item.category === 'error' ? 'Error' : 'Sugerencia'}
                      </span>
                      <span className="text-[#6B7280]">{item.section}</span>
                    </div>
                    <span
                      className={`font-semibold ${
                        item.status === 'resuelto'
                          ? 'text-[#1A6B40]'
                          : item.status === 'en_revision'
                          ? 'text-[#9A6700]'
                          : 'text-[#525866]'
                      }`}
                    >
                      {FEEDBACK_STATUS_LABELS[item.status]}
                    </span>
                  </div>
                  <h4 className="font-display text-sm font-bold text-[#111214]">{item.subject}</h4>
                  <p className="text-xs text-[#525866] whitespace-pre-wrap">{item.description}</p>
                  {item.adminNote && (
                    <div className="rounded-xl bg-[#F9FBD8] border border-[#E8EE63] px-3 py-2 text-xs text-[#111214]">
                      <span className="font-bold">Respuesta del equipo: </span>
                      <span>{item.adminNote}</span>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
