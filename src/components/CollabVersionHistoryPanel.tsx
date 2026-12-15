import React, { useMemo, useState } from 'react';
import { BookmarkPlus, ChevronDown, ChevronUp, History, RotateCcw } from 'lucide-react';
import type { CollabPlanVersion, LessonPlan } from '../types';
import { computePlanSectionChanges } from '../utils/collabEnhancementsLogic';

interface CollabVersionHistoryPanelProps {
  versions: CollabPlanVersion[];
  currentPlan: LessonPlan;
  loading?: boolean;
  onSaveCheckpoint: (label: string) => Promise<void>;
  onRestoreVersion: (versionId: string) => Promise<void>;
}

export const CollabVersionHistoryPanel: React.FC<CollabVersionHistoryPanelProps> = ({
  versions,
  currentPlan,
  loading = false,
  onSaveCheckpoint,
  onRestoreVersion,
}) => {
  const [checkpointLabel, setCheckpointLabel] = useState('');
  const [saving, setSaving] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await onSaveCheckpoint(checkpointLabel.trim() || 'Punto de control manual');
      setCheckpointLabel('');
    } finally {
      setSaving(false);
    }
  };

  const handleRestore = async (versionId: string) => {
    setRestoringId(versionId);
    try {
      await onRestoreVersion(versionId);
    } finally {
      setRestoringId(null);
    }
  };

  const versionDiffs = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computePlanSectionChanges>>();
    for (const v of versions) {
      map.set(v.id, computePlanSectionChanges(v.planSnapshot, currentPlan));
    }
    return map;
  }, [versions, currentPlan]);

  return (
    <div className="flex flex-1 flex-col min-h-0 space-y-3" data-testid="collab-version-history-panel">
      <div className="rounded-2xl border border-[#ECEEF2] bg-[#F8F9FB] p-3 space-y-2">
        <p className="text-xs font-semibold text-[#111214]">
          Guardar versión de respaldo
        </p>
        <p className="text-[11px] text-[#6B7280] leading-snug">
          Al restaurar una versión anterior, el sistema crea automáticamente un respaldo de la versión actual para que nunca pierdas cambios.
        </p>
        <form onSubmit={handleSave} className="flex items-center gap-1.5">
          <input
            type="text"
            value={checkpointLabel}
            onChange={(e) => setCheckpointLabel(e.target.value)}
            data-testid="collab-checkpoint-input"
            placeholder="Ej. Antes de ajustar cierre y DUA"
            className="flex-1 rounded-xl border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs text-[#111214] focus:border-[#111214] focus:outline-none"
          />
          <button
            type="submit"
            disabled={saving}
            data-testid="collab-checkpoint-save-btn"
            className="inline-flex h-8 items-center gap-1 rounded-xl bg-[#111214] px-3 text-xs font-semibold text-[#E8EE63] hover:bg-[#26282E] disabled:opacity-50 whitespace-nowrap"
          >
            <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
            {saving ? 'Guardando...' : 'Guardar'}
          </button>
        </form>
      </div>

      <div className="flex-1 overflow-y-auto space-y-2 pr-0.5">
        {loading && versions.length === 0 ? (
          <div className="space-y-2">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-16 animate-pulse rounded-2xl bg-[#F4F5F7]" />
            ))}
          </div>
        ) : versions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#E5E7EB] p-6 text-center space-y-1">
            <History className="mx-auto h-5 w-5 text-[#9CA3AF]" aria-hidden="true" />
            <p className="text-xs font-semibold text-[#111214]">Aún no hay versiones guardadas</p>
            <p className="text-[11px] text-[#6B7280]">
              Las instantáneas se crean al guardar hitos, aplicar IA o editar la clase.
            </p>
          </div>
        ) : (
          versions.map((ver) => {
            const diffs = versionDiffs.get(ver.id) || [];
            const isExpanded = expandedId === ver.id;
            const isBusy = restoringId === ver.id;
            return (
              <div
                key={ver.id}
                data-testid={`collab-version-item-${ver.id}`}
                className="rounded-2xl border border-[#ECEEF2] bg-white p-3 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[#111214] truncate">{ver.label}</p>
                    <p className="mt-0.5 text-[11px] text-[#6B7280]">
                      {ver.authorName} · <span className="font-mono text-[10px]">{ver.createdAt}</span>
                      {ver.sectionChanged ? ` · ${ver.sectionChanged}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isBusy || diffs.length === 0}
                    data-testid={`collab-version-restore-${ver.id}`}
                    onClick={() => void handleRestore(ver.id)}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#E5E7EB] bg-[#F8F9FB] px-2.5 py-1 text-[11px] font-semibold text-[#111214] hover:bg-[#111214] hover:text-white disabled:opacity-40 transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    {isBusy ? 'Restaurando...' : diffs.length === 0 ? 'Actual' : 'Restaurar'}
                  </button>
                </div>

                {diffs.length > 0 && (
                  <div>
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : ver.id)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#503BB0] hover:underline"
                    >
                      {isExpanded ? (
                        <ChevronUp className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-3 w-3" aria-hidden="true" />
                      )}
                      {diffs.length}{' '}
                      {diffs.length === 1 ? 'sección distinta' : 'secciones distintas'} respecto a ahora
                    </button>
                    {isExpanded && (
                      <div className="mt-2 space-y-2 border-t border-[#F1F2F5] pt-2">
                        {diffs.map((d) => (
                          <div key={String(d.field)} className="rounded-xl bg-[#F8F9FB] p-2 text-[11px]">
                            <p className="font-semibold text-[#111214]">{d.label}</p>
                            <p className="mt-0.5 text-[#525866] line-clamp-3">
                              <span className="font-medium text-[#111214]">En esta versión:</span>{' '}
                              {d.before || '(vacío)'}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
