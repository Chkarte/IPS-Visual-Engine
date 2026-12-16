import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Clapperboard,
  Cpu,
  Dna,
  FileJson,
  Film,
  FolderArchive,
  FolderKanban,
  Grid2x2,
  Images,
  LayoutGrid,
  MessageSquare,
  Scale,
  Sparkles,
  TerminalSquare,
  TrendingUp,
  Upload,
  X,
} from 'lucide-react';
import {
  getStudioAppMeta,
  STUDIO_APPS,
  StudioAppId,
} from '../data/studioApps';
import { Project, WorkspaceSection } from '../types/project';
import { PWAInstallButton } from './PWAInstallButton';

interface SidebarProps {
  activeAppId: StudioAppId;
  appProjectCounts: Record<StudioAppId, number>;
  onSelectApp: (appId: StudioAppId) => void;
  onOpenAppHub: () => void;
  projects: Project[];
  activeProject: Project | null;
  continuityWarningCount?: number;
  continuityHasCritical?: boolean;
  activeSection: WorkspaceSection;
  onSelectSection: (section: WorkspaceSection) => void;
  onSelectProject: (projectId: string) => void;
  saveStatus: 'saved' | 'saving' | 'error';
  backupBusy: boolean;
  onExportFullBackup: () => void;
  onExportFullBackupJson: () => void;
  onTriggerImportFullBackup: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const TECH_VEHICLE_PRIMARY_NAV: {
  id: WorkspaceSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'tech_vehicle_studio', label: 'Estudio Hi-Tech', icon: Cpu },
  { id: 'projects', label: 'Proyectos', icon: FolderKanban },
  { id: 'seo_studio', label: 'SEO y distribución', icon: TrendingUp },
];

const AMBIANCE_PRIMARY_NAV: {
  id: WorkspaceSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'ambiance_studio', label: 'Estudio Ambiance', icon: Sparkles },
  { id: 'projects', label: 'Proyectos', icon: FolderKanban },
  { id: 'seo_studio', label: 'SEO y distribución', icon: TrendingUp },
];

const NAV_ITEMS: {
  id: WorkspaceSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'projects', label: 'Proyectos', icon: FolderKanban },
  { id: 'director_ai', label: 'Director IA', icon: MessageSquare },
  { id: 'reference_studio', label: 'Estudio de referencias', icon: Sparkles },
  { id: 'references', label: 'Biblioteca visual', icon: Images },
  { id: 'dna', label: 'ADN visual', icon: Dna },
  { id: 'scene_director', label: 'Director de escenas', icon: Clapperboard },
  { id: 'prompt_builder', label: 'Constructor de prompts', icon: TerminalSquare },
  { id: 'animation_director', label: 'Director de animación', icon: Film },
  { id: 'storyboard', label: 'Storyboard', icon: LayoutGrid },
  { id: 'continuity', label: 'Continuidad visual', icon: Scale },
  { id: 'seo_studio', label: 'SEO y distribución', icon: TrendingUp },
];

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const APP_SWITCHER_ICONS: Record<StudioAppId, React.ComponentType<{ className?: string }>> = {
  narrative: Clapperboard,
  ambiance: Sparkles,
  tech_vehicle: Cpu,
};

export const Sidebar: React.FC<SidebarProps> = React.memo(({
  activeAppId,
  appProjectCounts,
  onSelectApp,
  onOpenAppHub,
  projects,
  activeProject,
  continuityWarningCount = 0,
  continuityHasCritical = false,
  activeSection,
  onSelectSection,
  onSelectProject,
  saveStatus,
  backupBusy,
  onExportFullBackup,
  onExportFullBackupJson,
  onTriggerImportFullBackup,
  mobileOpen,
  onCloseMobile,
}) => {
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [showTechAdvanced, setShowTechAdvanced] = useState(false);
  const activeApp = getStudioAppMeta(activeAppId);
  const isTechApp = activeAppId === 'tech_vehicle';
  const isAmbianceApp = activeAppId === 'ambiance';
  const isUnifiedStudioApp = isTechApp || isAmbianceApp;
  const primaryNavItems = isTechApp
    ? TECH_VEHICLE_PRIMARY_NAV
    : isAmbianceApp
      ? AMBIANCE_PRIMARY_NAV
      : NAV_ITEMS;
  const studioAdvancedItems = NAV_ITEMS.filter(
    (item) => item.id !== 'projects' && item.id !== 'seo_studio'
  );
  const isInStudioAdvancedSection =
    isUnifiedStudioApp && studioAdvancedItems.some((item) => item.id === activeSection);

  const totalDuration = activeProject
    ? activeProject.scenes.reduce((sum, s) => sum + (Number(s.durationSeconds) || 0), 0)
    : 0;
  const approvedCount = activeProject
    ? activeProject.scenes.filter((s) => s.status === 'approved').length
    : 0;
  const lockedDnaCount = activeProject
    ? Object.values(activeProject.lockedDna).filter(Boolean).length
    : 0;

  const activeRefCount = activeProject
    ? activeProject.references.filter((r) => !r.archived).length
    : 0;

  const getBadgeCount = (id: WorkspaceSection): string | null => {
    if (id === 'projects') return String(projects.length);
    if (!activeProject) return null;
    switch (id) {
      case 'tech_vehicle_studio':
      case 'ambiance_studio':
        return `${activeProject.scenes.filter((s) => s.versions.length > 0).length}/${activeProject.scenes.length}`;
      case 'references':
        return String(activeRefCount);
      case 'dna':
        return lockedDnaCount > 0 ? `${lockedDnaCount}/15` : null;
      case 'scene_director':
      case 'storyboard':
        return String(activeProject.scenes.length);
      case 'continuity':
        return `${approvedCount}/${activeProject.scenes.length}`;
      case 'seo_studio': {
        const seoCount = activeProject.seoStudio?.packages
          ? Object.values(activeProject.seoStudio.packages).filter(Boolean).length
          : 0;
        return seoCount > 0 ? `${seoCount}/3` : null;
      }
      default:
        return null;
    }
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#101215] border-r border-white/[0.08] select-none">
      {/* Dedicated Active Studio App Brand */}
      <div className="flex items-center justify-between px-4 h-14 border-b border-white/[0.08] shrink-0 gap-2">
        <div className="min-w-0">
          <div className="font-display text-[14px] font-semibold tracking-tight text-[#F4F5F7] whitespace-nowrap truncate">
            {activeApp.name}
          </div>
          <div className={`text-[11px] whitespace-nowrap truncate ${activeApp.accentText}`}>
            {activeApp.subtitle}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              onOpenAppHub();
              onCloseMobile();
            }}
            title="Cambiar entre las 3 Apps independientes"
            className="p-1.5 rounded-md text-[#9AA2AE] hover:text-white hover:bg-white/[0.07] border border-white/[0.08] transition-colors"
          >
            <Grid2x2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Cerrar menú lateral"
            className="lg:hidden p-1.5 rounded-md text-[#9AA2AE] hover:text-white hover:bg-white/[0.06] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 3 Isolated Apps Switcher Strip */}
      <div className="px-3 py-2 border-b border-white/[0.08] bg-[#0D0F12] shrink-0">
        <div className="grid grid-cols-3 gap-1" role="tablist" aria-label="Apps de producción">
          {STUDIO_APPS.map((app) => {
            const Icon = APP_SWITCHER_ICONS[app.id];
            const isActiveApp = app.id === activeAppId;
            return (
              <button
                key={app.id}
                type="button"
                role="tab"
                aria-selected={isActiveApp}
                title={`${app.name} (${appProjectCounts[app.id]} proyectos)`}
                onClick={() => {
                  onSelectApp(app.id);
                  setSwitcherOpen(false);
                }}
                className={`flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-lg border text-[10px] font-medium transition-colors ${
                  isActiveApp
                    ? `${app.accentSoftBg} ${app.accentBorder} ${app.accentText}`
                    : 'bg-[#14171C] border-white/[0.05] text-[#8D96A3] hover:text-white hover:border-white/[0.14]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="truncate max-w-full leading-tight">{app.shortName}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Project Switcher (Strictly Scoped to Active App) */}
      <div className="px-3.5 py-3 border-b border-white/[0.08] relative shrink-0">
        {activeProject ? (
          <>
            <button
              type="button"
              onClick={() => setSwitcherOpen((prev) => !prev)}
              className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#16191E] hover:bg-[#1B1F25] border border-white/[0.07] text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C]"
            >
              <div className="min-w-0">
                <div className="text-[11px] text-[#7D8590] leading-tight">
                  Proyecto en {activeApp.shortName}
                </div>
                <div className="text-[13px] font-medium text-[#ECEEF2] truncate mt-0.5">
                  {activeProject.name}
                </div>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-[#7D8590] shrink-0 transition-transform duration-150 ${
                  switcherOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {switcherOpen && (
              <div className="absolute left-3.5 right-3.5 top-[calc(100%-4px)] z-40 rounded-lg bg-[#181B20] border border-white/[0.12] shadow-2xl py-1.5 max-h-64 overflow-y-auto">
                {projects.map((proj) => {
                  const isSelected = proj.id === activeProject.id;
                  return (
                    <button
                      key={proj.id}
                      type="button"
                      onClick={() => {
                        onSelectProject(proj.id);
                        setSwitcherOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-[13px] transition-colors ${
                        isSelected
                          ? `${activeApp.accentSoftBg} ${activeApp.accentText}`
                          : 'text-[#C8CDD5] hover:bg-white/[0.05] hover:text-white'
                      }`}
                    >
                      <span className="truncate">{proj.name}</span>
                      {isSelected && <Check className={`w-3.5 h-3.5 shrink-0 ${activeApp.accentText}`} />}
                    </button>
                  );
                })}
                <div className="my-1 border-t border-white/[0.08]" />
                <button
                  type="button"
                  onClick={() => {
                    onSelectSection('projects');
                    setSwitcherOpen(false);
                    onCloseMobile();
                  }}
                  className="w-full text-left px-3 py-1.5 text-[12px] text-[#9AA2AE] hover:text-white hover:bg-white/[0.05] transition-colors"
                >
                  Administrar proyectos de {activeApp.shortName}
                </button>
              </div>
            )}
          </>
        ) : (
          <button
            type="button"
            onClick={() => {
              onSelectSection('projects');
              onCloseMobile();
            }}
            className={`w-full px-3 py-2 rounded-lg border text-left transition-colors ${activeApp.accentSoftBg} ${activeApp.accentBorder}`}
          >
            <div className="text-[11px] text-[#9AA2AE]">Sin proyectos en esta App</div>
            <div className={`text-[12.5px] font-medium mt-0.5 ${activeApp.accentText}`}>
              + Crear proyecto en {activeApp.shortName}
            </div>
          </button>
        )}
      </div>

      {/* Navigation Modules */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5" aria-label="Módulos de producción">
        {primaryNavItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          const isDisabled = !activeProject && item.id !== 'projects';
          const count = getBadgeCount(item.id);
          return (
            <button
              key={item.id}
              type="button"
              disabled={isDisabled}
              title={isDisabled ? 'Crea primero un proyecto en esta App' : item.label}
              onClick={() => {
                onSelectSection(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C] disabled:opacity-35 disabled:cursor-not-allowed ${
                isActive
                  ? 'bg-[#1D2026] text-[#F4F5F7]'
                  : 'text-[#9AA2AE] hover:text-[#ECEEF2] hover:bg-white/[0.04]'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? activeApp.accentText : 'text-[#6D7580]'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              <span className="flex items-center gap-1.5 shrink-0">
                {item.id === 'continuity' && continuityWarningCount > 0 && (
                  <span
                    className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded font-mono text-[10px] tabular-nums border ${
                      continuityHasCritical
                        ? 'bg-[#291418] border-[#EF4444]/40 text-[#FCA5A5]'
                        : 'bg-[#261E11] border-[#E5A93C]/45 text-[#F4C874]'
                    }`}
                    title={`${continuityWarningCount} alerta${continuityWarningCount === 1 ? '' : 's'} de continuidad en la escena activa`}
                  >
                    <AlertTriangle className="w-2.5 h-2.5" />
                    <span>{continuityWarningCount}</span>
                  </span>
                )}
                {count && (
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      isActive ? activeApp.accentText : 'text-[#6D7580]'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </span>
            </button>
          );
        })}

        {isUnifiedStudioApp && (
          <div className="pt-3 mt-3 border-t border-white/[0.07]">
            <button
              type="button"
              onClick={() => setShowTechAdvanced((prev) => !prev)}
              className="w-full flex items-center justify-between px-3 py-1.5 rounded-md text-[11.5px] font-medium text-[#7D8590] hover:text-[#C8CDD5] transition-colors"
            >
              <span>Módulos avanzados</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-150 ${
                  showTechAdvanced || isInStudioAdvancedSection ? 'rotate-180' : ''
                }`}
              />
            </button>
            {(showTechAdvanced || isInStudioAdvancedSection) && (
              <div className="mt-1 space-y-0.5">
                {studioAdvancedItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeSection === item.id;
                  const isDisabled = !activeProject;
                  const count = getBadgeCount(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={isDisabled}
                      title={item.label}
                      onClick={() => {
                        onSelectSection(item.id);
                        onCloseMobile();
                      }}
                      className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-[12.5px] font-medium transition-colors whitespace-nowrap disabled:opacity-35 disabled:cursor-not-allowed ${
                        isActive
                          ? 'bg-[#1D2026] text-[#F4F5F7]'
                          : 'text-[#8D96A3] hover:text-[#ECEEF2] hover:bg-white/[0.04]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isActive ? activeApp.accentText : 'text-[#6D7580]'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      <span className="flex items-center gap-1.5 shrink-0">
                        {item.id === 'continuity' && continuityWarningCount > 0 && (
                          <span
                            className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded font-mono text-[10px] tabular-nums border ${
                              continuityHasCritical
                                ? 'bg-[#291418] border-[#EF4444]/40 text-[#FCA5A5]'
                                : 'bg-[#261E11] border-[#E5A93C]/45 text-[#F4C874]'
                            }`}
                            title={`${continuityWarningCount} alerta${continuityWarningCount === 1 ? '' : 's'} de continuidad en la escena activa`}
                          >
                            <AlertTriangle className="w-2.5 h-2.5" />
                            <span>{continuityWarningCount}</span>
                          </span>
                        )}
                        {count && (
                          <span className="font-mono text-[10.5px] tabular-nums text-[#6D7580]">
                            {count}
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </nav>

      {/* Full Backup Quick Controls & Production Summary Footer */}
      <div className="px-3.5 py-3 border-t border-white/[0.08] bg-[#0D0F12] shrink-0 space-y-2.5">
        <PWAInstallButton />
        <div className="space-y-1.5">
          <div className="text-[10.5px] font-medium text-[#7D8590] px-0.5">
            Respaldo local
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              disabled={backupBusy}
              title="Exportar respaldo completo (.json)"
              onClick={onExportFullBackup}
              className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-[#16191E] hover:bg-[#1E222A] border border-white/[0.08] text-[11px] text-[#ECEEF2] transition-colors disabled:opacity-50"
            >
              <FolderArchive className="w-3.5 h-3.5 text-[#E5A93C] shrink-0" />
              <span>Todo</span>
            </button>
            <button
              type="button"
              disabled={backupBusy}
              title="Exportar JSON ligero compatible con móviles"
              onClick={onExportFullBackupJson}
              className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-[#14171C] hover:bg-[#1C2028] border border-white/[0.08] text-[11px] text-[#C8CDD5] hover:text-white transition-colors disabled:opacity-50"
            >
              <FileJson className="w-3.5 h-3.5 text-[#E5A93C] shrink-0" />
              <span>JSON</span>
            </button>
            <button
              type="button"
              disabled={backupBusy}
              title="Importar o restaurar respaldo (.json)"
              onClick={onTriggerImportFullBackup}
              className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-[#12151A] hover:bg-[#1A1E25] border border-white/[0.08] text-[11px] text-[#C8CDD5] hover:text-white transition-colors disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5 text-[#9AA2AE] shrink-0" />
              <span>Abrir</span>
            </button>
          </div>
        </div>

        <div className="pt-2.5 border-t border-white/[0.06] space-y-1.5 px-0.5">
          <div className="flex items-center justify-between text-[12px] text-[#9AA2AE]">
            <span>Duración total</span>
            <span className="font-mono tabular-nums text-[#ECEEF2] font-medium">
              {formatDuration(totalDuration)}
            </span>
          </div>
          <div className="flex items-center justify-between text-[11px] text-[#7D8590]">
            <span>
              {activeProject
                ? `${activeProject.scenes.length} escenas · ${activeProject.references.length} refs`
                : 'Sin proyecto activo'}
            </span>
            <span className="tabular-nums">
              {saveStatus === 'saving'
                ? 'Guardando…'
                : saveStatus === 'error'
                ? 'Error local'
                : 'Guardado local'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[248px] shrink-0 h-[100dvh] sticky top-0">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-[264px] max-w-[85vw] h-full">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
});

Sidebar.displayName = 'Sidebar';
