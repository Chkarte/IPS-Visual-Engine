import React from 'react';
import {
  LayoutGrid,
  Menu,
  PanelRight,
  PanelRightClose,
  Plus,
} from 'lucide-react';
import { Project, Scene, WorkspaceSection } from '../types/project';
import { PWAInstallButton } from './PWAInstallButton';

export interface DirectorTargetSelection {
  mode: 'scene_dna' | 'reference_studio';
  referenceId?: string | null;
}

interface TopBarProps {
  activeSection: WorkspaceSection;
  project: Project;
  activeScene: Scene | null;
  inspectorOpen: boolean;
  onToggleInspector: () => void;
  onOpenMobileNav: () => void;
  onCreateScene?: () => void;
  onOpenAppHub: () => void;
  onNotify?: (type: 'success' | 'info' | 'warning' | 'error', message: string) => void;
}

const SECTION_LABELS: Record<WorkspaceSection, { title: string; subtitle: string }> = {
  projects: {
    title: 'Proyectos',
    subtitle: 'Espacios de producción y plantillas maestras',
  },
  tech_vehicle_studio: {
    title: 'Estudio Vehículo Hi-Tech',
    subtitle: 'Flujo unificado Sony Hi-Tech · secuencia en hangar',
  },
  ambiance_studio: {
    title: 'Estudio Ambiance',
    subtitle: 'Flujo unificado de mundos atmosféricos · Escenas 00–08',
  },
  dna: {
    title: 'ADN Visual',
    subtitle: 'Identidad estética, paleta, iluminación y restricciones globales',
  },
  references: {
    title: 'Biblioteca de Referencias',
    subtitle: 'Activos visuales organizados por categoría y rol',
  },
  reference_studio: {
    title: 'Generador de Referencias',
    subtitle: 'Prompts limpios para crear nuevas referencias coherentes con el ADN',
  },
  director_ai: {
    title: 'Director IA',
    subtitle: 'Dirección creativa asistida con Gemini para escenas y ADN',
  },
  scene_director: {
    title: 'Director de Escenas',
    subtitle: 'Encuadre, lentes, referencias activas y dirección narrativa',
  },
  prompt_builder: {
    title: 'Prompts de Imagen',
    subtitle: 'Motor Adaptativo APE 1.3.2 con auditoría de continuidad',
  },
  storyboard: {
    title: 'Storyboard',
    subtitle: 'Versiones generadas, aprobación y secuencia visual',
  },
  continuity: {
    title: 'Continuidad Visual',
    subtitle: 'Auditoría transversal y lista de control entre escenas',
  },
  animation_director: {
    title: 'Director de Animación',
    subtitle: 'Prompts de video optimizados para Google Flow / Veo',
  },
  seo_studio: {
    title: 'SEO YouTube / Redes',
    subtitle: 'Títulos, descripciones y metadatos listos para publicar',
  },
};

export const TopBar: React.FC<TopBarProps> = ({
  activeSection,
  project,
  activeScene,
  inspectorOpen,
  onToggleInspector,
  onOpenMobileNav,
  onCreateScene,
  onOpenAppHub,
  onNotify,
}) => {
  const meta = SECTION_LABELS[activeSection] ?? SECTION_LABELS.scene_director;
  const isStudioWorkspace =
    activeSection === 'tech_vehicle_studio' || activeSection === 'ambiance_studio';
  const showInspectorToggle =
    !isStudioWorkspace &&
    activeSection !== 'projects' &&
    activeSection !== 'references' &&
    activeSection !== 'reference_studio' &&
    activeSection !== 'continuity' &&
    activeSection !== 'storyboard';

  return (
    <header className="h-14 shrink-0 border-b border-white/[0.07] bg-[#0F1115]/95 backdrop-blur-md px-4 lg:px-6 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Abrir navegación"
          className="lg:hidden p-2 -ml-1 rounded-lg text-[#9AA2AE] hover:text-[#F4F5F7] hover:bg-white/[0.06] transition-colors"
        >
          <Menu className="w-4 h-4" />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="text-[14px] font-semibold text-[#F4F5F7] tracking-tight truncate">
              {meta.title}
            </h1>
            {activeScene &&
              !isStudioWorkspace &&
              activeSection !== 'projects' &&
              activeSection !== 'dna' &&
              activeSection !== 'references' &&
              activeSection !== 'reference_studio' &&
              activeSection !== 'seo_studio' && (
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md bg-white/[0.05] border border-white/[0.08] text-[11px] font-mono tabular-nums text-[#C8CFD8] shrink-0">
                  Esc. {String(activeScene.number).padStart(2, '0')}
                </span>
              )}
          </div>
          <p className="hidden md:block text-[11.5px] text-[#7E8794] truncate">
            {project.name} · {meta.subtitle}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {activeSection === 'scene_director' && onCreateScene && (
          <button
            type="button"
            onClick={onCreateScene}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E5A93C] hover:bg-[#EEB752] text-[#0B0C0E] text-[12px] font-semibold transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Nueva escena</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenAppHub}
          title="Cambiar estudio o aplicación"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.09] text-[12px] text-[#D1D5DB] transition-colors"
        >
          <LayoutGrid className="w-3.5 h-3.5 text-[#E5A93C]" />
          <span className="hidden md:inline">Estudios</span>
        </button>

        <PWAInstallButton onNotify={onNotify} />

        {showInspectorToggle && (
          <button
            type="button"
            onClick={onToggleInspector}
            title={inspectorOpen ? 'Ocultar inspector' : 'Mostrar inspector'}
            className={`hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[12px] transition-colors ${
              inspectorOpen
                ? 'bg-white/[0.07] border-white/[0.14] text-[#F4F5F7]'
                : 'bg-white/[0.03] border-white/[0.08] text-[#9AA2AE] hover:text-[#ECEEF2]'
            }`}
          >
            {inspectorOpen ? (
              <PanelRightClose className="w-3.5 h-3.5" />
            ) : (
              <PanelRight className="w-3.5 h-3.5" />
            )}
            <span>Inspector</span>
          </button>
        )}
      </div>
    </header>
  );
};
