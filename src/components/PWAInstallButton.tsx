import React, { useState } from 'react';
import { Download, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  onNotify?: (type: 'success' | 'info' | 'warning' | 'error', message: string) => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  onNotify,
}) => {
  const { canNativeInstall, isInstalled, isIOS, install } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (canNativeInstall) {
      const outcome = await install();
      if (outcome === 'accepted') {
        onNotify?.('success', 'IPS Visual Engine instalado como aplicación.');
      }
      return;
    }
    setGuideOpen(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        title="Instalar IPS Visual Engine en tu teléfono u ordenador"
        className={
          compact
            ? 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#16191E] hover:bg-[#1E222A] border border-white/[0.1] text-[12px] text-[#ECEEF2] transition-colors whitespace-nowrap shrink-0'
            : 'w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#E5A93C]/12 hover:bg-[#E5A93C]/20 border border-[#E5A93C]/35 text-[12px] font-medium text-[#F4C874] transition-colors whitespace-nowrap'
        }
      >
        {canNativeInstall ? (
          <Download className="w-3.5 h-3.5 text-[#E5A93C] shrink-0" />
        ) : (
          <Smartphone className="w-3.5 h-3.5 text-[#E5A93C] shrink-0" />
        )}
        <span className={compact ? 'hidden sm:inline' : 'truncate'}>
          {canNativeInstall ? 'Instalar app' : 'Instalar en móvil'}
        </span>
      </button>

      {guideOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
          onClick={() => setGuideOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-xl bg-[#12151A] border border-white/[0.12] p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-[16px] font-semibold text-[#F4F5F7]">
                  Instalar IPS Visual Engine como app
                </h3>
                <p className="text-[12px] text-[#9AA2AE] mt-1">
                  Funciona en pantalla completa en teléfono y ordenador con dictado por voz, cámara y proyectos locales sin perder tu progreso.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                aria-label="Cerrar guía de instalación"
                className="p-1.5 rounded-md text-[#9AA2AE] hover:text-white hover:bg-white/[0.06]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-[13px] text-[#D8DCE3] bg-[#0D0F12] border border-white/[0.08] rounded-lg p-3.5">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-[11px] text-[#E5A93C] mt-0.5">01</span>
                  <span>
                    Abre esta aplicación en <strong>Safari</strong> y toca el botón{' '}
                    <span className="inline-flex items-center gap-1 text-[#F4C874] font-medium">
                      <Share className="w-3.5 h-3.5 inline" /> Compartir
                    </span>{' '}
                    en la barra inferior.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-[11px] text-[#E5A93C] mt-0.5">02</span>
                  <span>
                    Desliza hacia abajo y selecciona <strong>«Añadir a pantalla de inicio»</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-[11px] text-[#E5A93C] mt-0.5">03</span>
                  <span>
                    Pulsa <strong>Añadir</strong>. Quedará instalada con icono propio y pantalla completa.
                  </span>
                </li>
              </ol>
            ) : (
              <div className="space-y-2.5 text-[12px] text-[#C8CDD5] bg-[#0D0F12] border border-white/[0.08] rounded-lg p-3.5 leading-relaxed">
                <div>
                  <strong className="text-[#F4F5F7]">Android (Chrome / Edge):</strong> toca el menú{' '}
                  <span className="font-mono text-[#E5A93C]">⋮</span> arriba a la derecha y elige{' '}
                  <strong>«Instalar aplicación»</strong> o <strong>«Añadir a pantalla de inicio»</strong>.
                </div>
                <div className="pt-2 border-t border-white/[0.06]">
                  <strong className="text-[#F4F5F7]">iPhone / iPad (Safari):</strong> toca{' '}
                  <strong>Compartir</strong> y elige <strong>«Añadir a pantalla de inicio»</strong>.
                </div>
                <div className="pt-2 border-t border-white/[0.06]">
                  <strong className="text-[#F4F5F7]">Ordenador (Chrome / Edge):</strong> abre la URL publicada en una pestaña directa y haz clic en el icono de instalación en la barra de direcciones.
                </div>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="px-4 py-2 rounded-lg bg-[#E5A93C] hover:bg-[#EEB752] text-[#0B0C0E] text-[12px] font-semibold transition-colors"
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

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="shrink-0 bg-[#231B10] border-b border-[#E5A93C]/30 px-4 py-1.5 flex items-center justify-center gap-2 text-[11px] text-[#F4C874]">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>
        Modo sin conexión: tus proyectos, ADN visual y escenas siguen disponibles localmente. Gemini y dictado requieren internet.
      </span>
    </div>
  );
};
