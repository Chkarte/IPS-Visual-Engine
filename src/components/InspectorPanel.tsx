import React from 'react';
import { X } from 'lucide-react';

interface InspectorPanelProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  open,
  onClose,
  title = 'Panel contextual',
  children,
}) => {
  if (!open) return null;

  return (
    <>
      {/* Desktop / Laptop Docked Inspector (1024px+) */}
      <aside className="hidden lg:flex w-[320px] xl:w-[340px] shrink-0 flex-col bg-[#101215] border-l border-white/[0.08] overflow-y-auto p-5 space-y-5">
        {children}
      </aside>

      {/* Tablet / Mobile Slide-Over Drawer (<1024px) */}
      <div className="fixed inset-0 z-40 lg:hidden flex justify-end">
        <div
          className="fixed inset-0 bg-black/65 backdrop-blur-xs"
          onClick={onClose}
        />
        <aside className="relative z-10 w-[330px] max-w-[90vw] h-full bg-[#101215] border-l border-white/[0.1] flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-5 h-13 border-b border-white/[0.08] shrink-0">
            <span className="font-display text-[13px] font-semibold text-[#F4F5F7]">
              {title}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar panel contextual"
              className="p-1.5 rounded-md text-[#9AA2AE] hover:text-white hover:bg-white/[0.06]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-5 space-y-5">{children}</div>
        </aside>
      </div>
    </>
  );
};
