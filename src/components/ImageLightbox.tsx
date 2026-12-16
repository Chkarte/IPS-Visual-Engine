import React, { useEffect } from 'react';
import { Download, X } from 'lucide-react';
import { ResilientImage } from './ResilientImage';

export interface LightboxImageItem {
  src: string;
  title?: string;
  subtitle?: string;
  description?: string;
  fileName?: string;
  onDownload?: () => void;
}

export type LightboxImage = LightboxImageItem;

interface ImageLightboxProps {
  image: LightboxImageItem | null;
  onClose: () => void;
}

export const ImageLightbox: React.FC<ImageLightboxProps> = ({ image, onClose }) => {
  useEffect(() => {
    if (!image) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [image, onClose]);

  if (!image) return null;

  const handleDownload = () => {
    if (image.onDownload) {
      image.onDownload();
      return;
    }
    const a = document.createElement('a');
    a.href = image.src;
    a.download = image.fileName || `${(image.title || 'imagen').replace(/[^a-z0-9_-]/gi, '_')}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 sm:p-8"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="relative max-w-5xl w-full max-h-[90vh] flex flex-col bg-[#111317] border border-white/[0.1] rounded-2xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/[0.08] bg-[#14171D]">
          <div className="min-w-0">
            {image.title && (
              <h3 className="text-[13.5px] font-semibold text-[#F4F5F7] truncate">{image.title}</h3>
            )}
            {image.subtitle && (
              <p className="text-[11.5px] text-[#9AA2AE] truncate">{image.subtitle}</p>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-[12px] text-[#ECEEF2] transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Descargar</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar vista previa"
              className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-[#D1D5DB] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="flex-1 min-h-0 flex items-center justify-center bg-[#090A0C] p-4 overflow-auto">
          <ResilientImage
            src={image.src}
            alt={image.title || 'Vista previa'}
            className="max-w-full max-h-[72vh] object-contain rounded-lg"
          />
        </div>
        {image.description && (
          <div className="px-4 py-2.5 border-t border-white/[0.08] bg-[#14171D] text-[12px] text-[#B8C0CC] leading-relaxed max-h-24 overflow-y-auto">
            {image.description}
          </div>
        )}
      </div>
    </div>
  );
};
