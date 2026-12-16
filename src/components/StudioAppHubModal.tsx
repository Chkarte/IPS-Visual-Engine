import React from 'react';
import { ArrowRight, Check, Clapperboard, Cpu, Sparkles, X } from 'lucide-react';
import {
  filterProjectsByApp,
  STUDIO_APPS,
  StudioAppId,
} from '../data/studioApps';
import { Project } from '../types/project';

interface StudioAppHubModalProps {
  open: boolean;
  activeAppId: StudioAppId;
  allProjects: Project[];
  onSelectApp: (appId: StudioAppId) => void;
  onClose: () => void;
}

const APP_ICONS: Record<StudioAppId, React.ComponentType<{ className?: string }>> = {
  narrative: Clapperboard,
  ambiance: Sparkles,
  tech_vehicle: Cpu,
};

export const StudioAppHubModal: React.FC<StudioAppHubModalProps> = ({
  open,
  activeAppId,
  allProjects,
  onSelectApp,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl rounded-2xl bg-[#111318] border border-white/[0.1] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-white/[0.08]">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#8D96A3]">
              Invisible Pixel Studio · Selector de Apps Independientes
            </div>
            <h2 className="font-display text-[20px] font-semibold text-[#F4F5F7] mt-1">
              Elige tu App de producción
            </h2>
            <p className="text-[12.5px] text-[#8D96A3] mt-1 leading-relaxed">
              Cada tipo de proyecto vive en su propia app aislada con sus proyectos, ADN, plantillas y prompts sin sobreponer estilos. Todo tu contenido guardado se conserva intacto.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar selector de apps"
            className="p-2 rounded-lg text-[#8D96A3] hover:text-white hover:bg-white/[0.06] transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          {STUDIO_APPS.map((app) => {
            const Icon = APP_ICONS[app.id];
            const isCurrent = app.id === activeAppId;
            const appProjects = filterProjectsByApp(allProjects, app.id);

            return (
              <button
                key={app.id}
                type="button"
                onClick={() => {
                  onSelectApp(app.id);
                  onClose();
                }}
                className={`group text-left rounded-xl p-4 border transition-all flex flex-col justify-between gap-4 ${
                  isCurrent
                    ? `${app.accentSoftBg} ${app.accentBorder}`
                    : 'bg-[#161920] border-white/[0.08] hover:border-white/[0.2] hover:bg-[#1B1F28]'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center border ${
                        isCurrent
                          ? `${app.accentSoftBg} ${app.accentBorder}`
                          : 'bg-[#0E1014] border-white/[0.08]'
                      }`}
                    >
                      <Icon
                        className={`w-5 h-5 ${
                          isCurrent ? app.accentText : 'text-[#9AA2AE] group-hover:text-white'
                        }`}
                      />
                    </div>
                    {isCurrent ? (
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10.5px] font-semibold ${app.accentSoftBg} ${app.accentText} border ${app.accentBorder}`}
                      >
                        <Check className="w-3 h-3" />
                        Activa
                      </span>
                    ) : (
                      <span className="font-mono text-[11px] text-[#7D8590]">
                        {appProjects.length} {appProjects.length === 1 ? 'proyecto' : 'proyectos'}
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 className="font-display text-[15px] font-semibold text-[#F4F5F7]">
                      {app.name}
                    </h3>
                    <div className={`text-[11px] font-medium mt-0.5 ${app.accentText}`}>
                      {app.badge}
                    </div>
                    <p className="text-[12px] text-[#9AA2AE] mt-2 leading-relaxed">
                      {app.description}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/[0.07] flex items-center justify-between text-[12px]">
                  <span className="text-[#8D96A3]">
                    {appProjects.length} {appProjects.length === 1 ? 'proyecto guardado' : 'proyectos guardados'}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 font-medium ${
                      isCurrent ? app.accentText : 'text-[#ECEEF2] group-hover:translate-x-0.5 transition-transform'
                    }`}
                  >
                    <span>{isCurrent ? 'Continuar' : 'Abrir'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        <div className="px-6 py-3.5 bg-[#0D0F13] border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#7D8590]">
          <span>
            Tip: puedes guardar cada app como marcador directo usando <span className="font-mono text-[#AEB6C2]">?app=narrative</span>, <span className="font-mono text-[#AEB6C2]">?app=ambiance</span> o <span className="font-mono text-[#AEB6C2]">?app=tech_vehicle</span>.
          </span>
          <span className="font-mono text-[#9AA2AE]">
            Total guardado: {allProjects.length} {allProjects.length === 1 ? 'proyecto' : 'proyectos'}
          </span>
        </div>
      </div>
    </div>
  );
};
