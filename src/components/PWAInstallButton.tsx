import React, { useState } from 'react';
import {
  ChevronUp,
  CloudUpload,
  Download,
  Loader2,
  RefreshCw,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { OfflineMutation, describeOfflineMutation } from '../utils/offlineSyncQueue';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  return (
    <>
      {isInstallable ? (
        <button
          type="button"
          onClick={() => void install()}
          className="w-full flex items-center justify-center gap-2 rounded-2xl bg-[#111214] px-3 py-2 text-xs font-semibold text-white hover:bg-[#26282E] transition-colors whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Instalar en dispositivo
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="w-full flex items-center justify-center gap-2 rounded-2xl bg-[#F4F5F7] px-3 py-2 text-xs font-semibold text-[#111214] hover:bg-[#E8EAEE] transition-colors whitespace-nowrap"
        >
          <Smartphone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {isIOS ? 'Instalar en iPhone / iPad' : 'Instalar (Android / iOS)'}
        </button>
      )}

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-[2px] p-4"
        >
          <div className="w-full max-w-md rounded-[28px] bg-white p-6 shadow-[0_24px_64px_rgba(17,18,20,0.2)]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 id="pwa-guide-title" className="font-display text-base font-semibold text-[#111214]">
                  Instalar PlanEFIcador en Android, iOS o escritorio
                </h3>
                <p className="mt-1 text-xs text-[#6B7280]">
                  Funciona en cancha sin señal: guarda asistencia, evaluaciones y planificaciones localmente y sincroniza al reconectar.
                </p>
              </div>
              <button
                type="button"
                aria-label="Cerrar guía de instalación"
                onClick={() => setShowGuide(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#6B7280] hover:bg-[#F4F5F7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs text-[#4B5563]">
              <div className="rounded-2xl bg-[#F6F7F9] p-3.5">
                <p className="font-semibold text-[#111214]">En iPhone o iPad (Safari)</p>
                <p className="mt-1">
                  1. Toca <strong>Compartir</strong> en la barra inferior de Safari.<br />
                  2. Selecciona <strong>Agregar a inicio</strong> y confirma.
                </p>
              </div>
              <div className="rounded-2xl bg-[#F6F7F9] p-3.5">
                <p className="font-semibold text-[#111214]">En Android (Chrome) o Escritorio</p>
                <p className="mt-1">
                  Abre el menú del navegador y elige <strong>Instalar aplicación</strong> o <strong>Agregar a la pantalla principal</strong>.
                </p>
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-full bg-[#111214] px-5 py-2 text-xs font-semibold text-white hover:bg-[#26282E]"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

interface OfflineIndicatorProps {
  pendingMutations?: OfflineMutation[];
  isSyncing?: boolean;
  onSyncNow?: () => void;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({
  pendingMutations = [],
  isSyncing = false,
  onSyncNow,
}) => {
  const isOnline = useOnlineStatus();
  const [expanded, setExpanded] = useState(false);

  if (isOnline && pendingMutations.length === 0) return null;

  return (
    <div
      role="status"
      data-testid="offline-cancha-indicator"
      className="fixed bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 z-50 w-[min(92vw,420px)]"
    >
      {expanded && pendingMutations.length > 0 && (
        <div className="mb-2 overflow-hidden rounded-2xl border border-[#26282E] bg-[#111214] text-white shadow-[0_18px_48px_rgba(17,18,20,0.35)]">
          <div className="flex items-center justify-between border-b border-white/10 px-3.5 py-2.5 text-[11px] font-semibold">
            <span>Cambios guardados en dispositivo ({pendingMutations.length})</span>
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="text-white/60 hover:text-white"
              aria-label="Cerrar detalle de cola offline"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <ul className="max-h-44 overflow-y-auto divide-y divide-white/10 px-3.5 py-1 text-[11px]">
            {pendingMutations.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-2 py-2">
                <span className="truncate text-white/90">{describeOfflineMutation(m)}</span>
                <span className="shrink-0 font-mono text-[10px] text-[#E8EE63]">Pendiente</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex items-center justify-between gap-2 rounded-full bg-[#111214] px-4 py-2 text-xs font-medium text-white shadow-lg">
        <button
          type="button"
          onClick={() => pendingMutations.length > 0 && setExpanded((prev) => !prev)}
          className="flex items-center gap-2 min-w-0 text-left"
        >
          {!isOnline ? (
            <WifiOff className="h-3.5 w-3.5 text-[#E8EE63] shrink-0" aria-hidden="true" />
          ) : (
            <CloudUpload className="h-3.5 w-3.5 text-[#E8EE63] shrink-0" aria-hidden="true" />
          )}
          <span className="truncate">
            {!isOnline
              ? pendingMutations.length > 0
                ? `Modo cancha sin señal · ${pendingMutations.length} cambio(s) locales`
                : 'Modo cancha sin señal — Guardando en dispositivo'
              : `${pendingMutations.length} cambio(s) listos para sincronizar`}
          </span>
          {pendingMutations.length > 0 && (
            <ChevronUp
              className={`h-3.5 w-3.5 shrink-0 text-white/70 transition-transform ${
                expanded ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          )}
        </button>

        {isOnline && pendingMutations.length > 0 && onSyncNow && (
          <button
            type="button"
            disabled={isSyncing}
            onClick={onSyncNow}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#E8EE63] px-3 py-1 text-[11px] font-bold text-[#111214] hover:bg-[#dce34f] disabled:opacity-60 whitespace-nowrap"
          >
            {isSyncing ? (
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
            )}
            Sincronizar ahora
          </button>
        )}
      </div>
    </div>
  );
};
