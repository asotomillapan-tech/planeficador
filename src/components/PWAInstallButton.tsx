import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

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
                  Funciona offline con guardado local directo en tu dispositivo.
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

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-full bg-[#111214] px-4 py-2 text-xs font-medium text-white shadow-lg"
    >
      <WifiOff className="h-3.5 w-3.5 text-[#E8EE63] shrink-0" aria-hidden="true" />
      <span>Sin conexión — Guardando localmente</span>
    </div>
  );
};
