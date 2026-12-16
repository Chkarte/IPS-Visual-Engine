import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import {
  applyAmbianceStudioConfig,
  syncAmbianceStoryboardContinuity,
} from './data/ambianceStudioEngine';
import {
  createAmbianceMasterTemplateScenes,
  createBlankProject,
  createNewScene,
  createStarterDemoProject,
  renumberProjectScenes,
} from './data/seedProject';
import {
  filterProjectsByApp,
  getProjectAppId,
  persistActiveStudioApp,
  resolveInitialStudioApp,
  StudioAppId,
} from './data/studioApps';
import {
  applySonyProductNameToTechVehicleVisualDna,
  applyTechVehicleHeroToFollowupScenes,
  applyTechVehicleMasterTemplateToProject,
  migrateMotoScene6BrakeToRearShock,
  resetTechVehicleProjectFromScratch,
  syncTechVehicleStoryboardContinuity,
} from './data/techVehicleTemplate';
import {
  downloadWorkspaceBackup,
  mergeImportedProjects,
} from './services/backupService';
import { evaluateProjectVisualContinuity } from './services/continuityChecker';
import {
  ApplyBatchEditOptions,
  applyDirectorBatchEditToProject,
} from './services/directorBatchEdit';
import {
  createReferenceHandoffQueue,
  DirectorReferenceHandoffQueue,
} from './services/directorReferenceHandoff';
import {
  bootstrapProjectWithGemini,
  DirectorProjectBatchEdit,
  DirectorReferenceDirective,
  DirectorSceneProposal,
} from './services/geminiClient';
import { applyGeneratedSceneBlueprint } from './services/sceneRegeneration';
import {
  cloneProjectWithFreshIds,
  deleteProjectFromDb,
  exportProjectPackage,
  loadAllProjects,
  migrateSilentCivilizationProjectName,
  migrateSilentCovenantMetalCover,
  parseImportedProjectFile,
  saveProjectToDb,
} from './services/storage';
import {
  AspectRatioId,
  Project,
  ProjectProductionType,
  SaveStatus,
  Scene,
  SceneImageVersion,
  TechVehicleSubtype,
  ToastMessage,
  VisualReference,
  WorkspaceSection,
} from './types/project';
import { AnimationDirectorView } from './components/AnimationDirectorView';
import { BackupRestoreModal } from './components/BackupRestoreModal';
import { ContinuityView } from './components/ContinuityView';
import { DirectorChatView } from './components/DirectorChatView';
import { ImageLightbox, LightboxImageItem } from './components/ImageLightbox';
import { OfflineBanner } from './components/PWAInstallButton';
import { CreateProjectWithAiInput, ProjectsView } from './components/ProjectsView';
import { PromptBuilderView } from './components/PromptBuilderView';
import { ReferenceLibraryView } from './components/ReferenceLibraryView';
import { ReferenceStudioView } from './components/ReferenceStudioView';
import { SceneDirectorView } from './components/SceneDirectorView';
import { SeoStudioView } from './components/SeoStudioView';
import { Sidebar } from './components/Sidebar';
import { StoryboardView } from './components/StoryboardView';
import { StudioAppHubModal } from './components/StudioAppHubModal';
import { ToastContainer } from './components/ToastContainer';
import { DirectorTargetSelection, TopBar } from './components/TopBar';
import { VisualDnaView } from './components/VisualDnaView';

const TechVehicleStudioWorkspace = lazy(() =>
  import('./components/TechVehicleStudioWorkspace').then((m) => ({
    default: m.TechVehicleStudioWorkspace,
  }))
);

const AmbianceStudioWorkspace = lazy(() =>
  import('./components/AmbianceStudioWorkspace').then((m) => ({
    default: m.AmbianceStudioWorkspace,
  }))
);

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
}

function getDefaultSectionForProject(project: Project | null): WorkspaceSection {
  if (!project) return 'projects';
  if (project.productionType === 'tech_vehicle') return 'tech_vehicle_studio';
  if (project.productionType === 'ambiance') return 'ambiance_studio';
  return 'scene_director';
}

function normalizeLoadedProject(raw: Project): Project {
  let p = raw;
  p = migrateSilentCivilizationProjectName(p).project;
  p = migrateSilentCovenantMetalCover(p).project;
  if (p.productionType === 'tech_vehicle') {
    p = migrateMotoScene6BrakeToRearShock(p).project;
  }
  return p;
}

export function App() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [bootLoading, setBootLoading] = useState(true);
  const [activeAppId, setActiveAppId] = useState<StudioAppId>('narrative');
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activeSceneId, setActiveSceneId] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<WorkspaceSection>('projects');
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [appHubOpen, setAppHubOpen] = useState(false);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
  const [backupBusy, setBackupBusy] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<LightboxImageItem | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [directorTarget, setDirectorTarget] = useState<DirectorTargetSelection>({
    mode: 'scene_dna',
    referenceId: null,
  });
  const [referenceHandoffQueue, setReferenceHandoffQueue] =
    useState<DirectorReferenceHandoffQueue | null>(null);

  const saveTimerRef = useRef<number | null>(null);
  const dirtyProjectIdsRef = useRef<Set<string>>(new Set());

  const notify = useCallback((type: ToastMessage['type'], message: string) => {
    const id = uid('toast');
    setToasts((prev) => [...prev.slice(-4), { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Initial load from IndexedDB
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stored = await loadAllProjects();
        let initialList: Project[];
        if (stored.length > 0) {
          initialList = stored.map(normalizeLoadedProject);
        } else {
          const demo = createStarterDemoProject();
          await saveProjectToDb(demo);
          initialList = [demo];
        }
        if (cancelled) return;

        const initialApp = resolveInitialStudioApp(initialList);
        const filtered = filterProjectsByApp(initialList, initialApp);
        const initialProj = filtered[0] ?? initialList[0] ?? null;

        setProjects(initialList);
        setActiveAppId(initialApp);
        setActiveProjectId(initialProj?.id ?? null);
        setActiveSceneId(initialProj?.scenes[0]?.id ?? null);
        setActiveSection(initialProj ? getDefaultSectionForProject(initialProj) : 'projects');
      } catch (err) {
        console.error('[App] Failed to load projects:', err);
        if (!cancelled) {
          const fallback = createStarterDemoProject();
          setProjects([fallback]);
          setActiveAppId(getProjectAppId(fallback));
          setActiveProjectId(fallback.id);
          setActiveSceneId(fallback.scenes[0]?.id ?? null);
          setActiveSection('projects');
        }
      } finally {
        if (!cancelled) setBootLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // Auto-save dirty projects to IndexedDB
  useEffect(() => {
    if (bootLoading) return;
    if (dirtyProjectIdsRef.current.size === 0) return;

    setSaveStatus('saving');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);

    saveTimerRef.current = window.setTimeout(async () => {
      const idsToSave = Array.from(dirtyProjectIdsRef.current);
      dirtyProjectIdsRef.current.clear();
      try {
        for (const id of idsToSave) {
          const proj = projects.find((p) => p.id === id);
          if (proj) {
            await saveProjectToDb(proj);
          }
        }
        setSaveStatus('saved');
      } catch (err) {
        console.error('[App] Failed to persist project:', err);
        setSaveStatus('error');
      }
    }, 350);

    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [projects, bootLoading]);

  const appProjects = useMemo(
    () => filterProjectsByApp(projects, activeAppId),
    [projects, activeAppId]
  );

  const appProjectCounts = useMemo<Record<StudioAppId, number>>(
    () => ({
      narrative: projects.filter((p) => getProjectAppId(p) === 'narrative').length,
      ambiance: projects.filter((p) => getProjectAppId(p) === 'ambiance').length,
      tech_vehicle: projects.filter((p) => getProjectAppId(p) === 'tech_vehicle').length,
    }),
    [projects]
  );

  const activeProject = useMemo<Project | null>(() => {
    if (activeProjectId) {
      const found = appProjects.find((p) => p.id === activeProjectId);
      if (found) return found;
    }
    return appProjects[0] ?? null;
  }, [appProjects, activeProjectId]);

  const activeScene = useMemo<Scene | null>(() => {
    if (!activeProject || activeProject.scenes.length === 0) return null;
    if (activeSceneId) {
      const found = activeProject.scenes.find((s) => s.id === activeSceneId);
      if (found) return found;
    }
    return activeProject.scenes[0] ?? null;
  }, [activeProject, activeSceneId]);

  useEffect(() => {
    if (!activeProject) return;
    if (!activeSceneId || !activeProject.scenes.some((s) => s.id === activeSceneId)) {
      setActiveSceneId(activeProject.scenes[0]?.id ?? null);
    }
  }, [activeProject, activeSceneId]);

  const continuitySummary = useMemo(() => {
    if (!activeProject) return { warningCount: 0, hasCritical: false };
    const report = evaluateProjectVisualContinuity(activeProject);
    const warningCount = report.reports.reduce(
      (sum, item) => sum + item.criticalCount + item.warningCount,
      0
    );
    const hasCritical = report.reports.some((item) => item.criticalCount > 0);
    return { warningCount, hasCritical };
  }, [activeProject]);

  const updateProjectById = useCallback((projectId: string, updater: (prev: Project) => Project) => {
    dirtyProjectIdsRef.current.add(projectId);
    setProjects((prev) =>
      prev.map((proj) => {
        if (proj.id !== projectId) return proj;
        const next = updater(proj);
        return {
          ...next,
          updatedAt: Date.now(),
        };
      })
    );
  }, []);

  const handleUpdateActiveProject = useCallback(
    (updater: (prev: Project) => Project) => {
      if (!activeProject) return;
      updateProjectById(activeProject.id, updater);
    },
    [activeProject, updateProjectById]
  );

  const handleUpdateScene = useCallback(
    (sceneId: string, updater: (scene: Scene) => Scene) => {
      if (!activeProject) return;
      updateProjectById(activeProject.id, (prev) => ({
        ...prev,
        scenes: prev.scenes.map((scene) => (scene.id === sceneId ? updater(scene) : scene)),
      }));
    },
    [activeProject, updateProjectById]
  );

  const handleSelectApp = useCallback(
    (appId: StudioAppId) => {
      setActiveAppId(appId);
      persistActiveStudioApp(appId);
      const filtered = filterProjectsByApp(projects, appId);
      const nextProj = filtered[0] ?? null;
      setActiveProjectId(nextProj?.id ?? null);
      setActiveSceneId(nextProj?.scenes[0]?.id ?? null);
      setActiveSection(nextProj ? getDefaultSectionForProject(nextProj) : 'projects');
      setAppHubOpen(false);
    },
    [projects]
  );

  const handleSelectProject = useCallback(
    (projectId: string) => {
      const target = projects.find((p) => p.id === projectId);
      if (!target) return;
      const projApp = getProjectAppId(target);
      if (projApp !== activeAppId) {
        setActiveAppId(projApp);
        persistActiveStudioApp(projApp);
      }
      setActiveProjectId(target.id);
      setActiveSceneId(target.scenes[0]?.id ?? null);
      if (
        (activeSection === 'tech_vehicle_studio' && target.productionType !== 'tech_vehicle') ||
        (activeSection === 'ambiance_studio' && target.productionType !== 'ambiance')
      ) {
        setActiveSection(getDefaultSectionForProject(target));
      }
    },
    [projects, activeAppId, activeSection]
  );

  const handleMoveProjectToApp = useCallback(
    (projectId: string, targetApp: StudioAppId) => {
      updateProjectById(projectId, (prev) => ({
        ...prev,
        productionType: targetApp,
      }));
      setActiveAppId(targetApp);
      persistActiveStudioApp(targetApp);
      setActiveProjectId(projectId);
      notify('success', 'Proyecto movido al espacio seleccionado.');
    },
    [updateProjectById, notify]
  );

  const handleRenameProject = useCallback(
    (newName: string, targetProjectId?: string) => {
      const cleaned = newName.trim();
      const id = targetProjectId ?? activeProject?.id;
      if (!cleaned || !id) return;
      updateProjectById(id, (prev) => {
        if (prev.productionType === 'tech_vehicle') {
          return {
            ...prev,
            name: cleaned,
            visualDna: applySonyProductNameToTechVehicleVisualDna(prev.visualDna, cleaned),
          };
        }
        return {
          ...prev,
          name: cleaned,
        };
      });
      notify('success', `Proyecto renombrado a "${cleaned}".`);
    },
    [activeProject, updateProjectById, notify]
  );

  const handleCreateProject = useCallback(
    (data: {
      name: string;
      description: string;
      creativeConcept: string;
      presetId: string;
      productionType: ProjectProductionType;
      vehicleSubtype?: TechVehicleSubtype;
    }) => {
      const created = createBlankProject(
        data.name,
        data.description,
        data.creativeConcept,
        data.presetId,
        data.productionType,
        data.vehicleSubtype ?? 'motorcycle'
      );
      dirtyProjectIdsRef.current.add(created.id);
      setProjects((prev) => [created, ...prev]);
      const appId = getProjectAppId(created);
      setActiveAppId(appId);
      persistActiveStudioApp(appId);
      setActiveProjectId(created.id);
      setActiveSceneId(created.scenes[0]?.id ?? null);
      setActiveSection(getDefaultSectionForProject(created));
      notify('success', `Proyecto "${created.name}" creado.`);
    },
    [notify]
  );

  const handleCreateProjectWithAi = useCallback(
    async (input: CreateProjectWithAiInput): Promise<boolean> => {
      try {
        const base = createBlankProject(
          input.name,
          input.description,
          input.creativeConcept,
          input.presetId,
          input.productionType,
          input.vehicleSubtype ?? 'motorcycle'
        );

        const now = Date.now();
        const uploadedRefs: VisualReference[] = input.styleImages.map((img, idx) => {
          const isVehicle = img.slotRole === 'vehicle';
          const isSony = img.slotRole === 'sony_product';
          const safeName =
            img.name ||
            (isVehicle
              ? 'Vehículo base'
              : isSony
              ? 'Producto Sony'
              : `Referencia #${idx + 1}`);
          return {
            id: uid('ref'),
            name: safeName,
            category: isVehicle ? 'architecture' : isSony ? 'tech_props' : 'master',
            role: isVehicle ? 'architecture' : 'aesthetic',
            priority: idx === 0 ? 5 : 4,
            dataUrl: img.dataUrl,
            fileName: `${safeName.replace(/[^a-z0-9_-]/gi, '_').toLowerCase()}.png`,
            mimeType: 'image/png',
            uploadedAt: now,
            description: isVehicle
              ? 'Base vehicle silhouette and proportions reference.'
              : isSony
              ? 'Sony product industrial design, materials, and branding reference.'
              : 'Uploaded visual world and lighting reference.',
            tags: isVehicle
              ? ['tech_vehicle_base', 'vehicle']
              : isSony
              ? ['tech_vehicle_sony', 'sony']
              : input.productionType === 'ambiance'
              ? idx === 0
                ? ['ambiance_seed', 'master_world']
                : ['ambiance_mood', 'style_ref']
              : ['style_ref'],
            archived: false,
          };
        });

        let projectWithRefs: Project = {
          ...base,
          references: [...uploadedRefs, ...base.references],
        };

        if (input.productionType === 'tech_vehicle') {
          projectWithRefs = applyTechVehicleMasterTemplateToProject(
            projectWithRefs,
            input.vehicleSubtype ?? 'motorcycle'
          );
          projectWithRefs = {
            ...projectWithRefs,
            visualDna: applySonyProductNameToTechVehicleVisualDna(
              projectWithRefs.visualDna,
              projectWithRefs.name
            ),
          };
        } else {
          const bootstrapped = await bootstrapProjectWithGemini({
            mode: 'full',
            projectName: input.name,
            description: input.description,
            creativeConcept: input.creativeConcept,
            productionType: input.productionType,
            vehicleSubtype: input.vehicleSubtype,
            aspectRatio: input.aspectRatio,
            sceneCount: input.sceneCount,
            images: input.styleImages.map((img) => ({
              name: img.name,
              dataUrl: img.dataUrl,
            })),
          });

          const refIds = uploadedRefs.map((r) => r.id);
          const mergedDna = {
            ...projectWithRefs.visualDna,
            ...(bootstrapped.visualDna ?? {}),
          };

          if (input.productionType === 'ambiance') {
            const firstSeed = uploadedRefs[0]
              ? {
                  dataUrl: uploadedRefs[0].dataUrl,
                  fileName: uploadedRefs[0].fileName,
                  name: uploadedRefs[0].name,
                }
              : null;
            projectWithRefs = {
              ...projectWithRefs,
              visualDna: mergedDna,
              scenes: createAmbianceMasterTemplateScenes(refIds, input.aspectRatio, firstSeed),
            };
            projectWithRefs = syncAmbianceStoryboardContinuity(projectWithRefs).updatedProject;
          } else {
            const aiScenes = (bootstrapped.scenes ?? []).map((bp, idx) =>
              applyGeneratedSceneBlueprint(
                projectWithRefs,
                createNewScene(idx + 1, refIds, input.aspectRatio),
                bp
              )
            );
            projectWithRefs = {
              ...projectWithRefs,
              visualDna: mergedDna,
              scenes: aiScenes.length > 0 ? aiScenes : projectWithRefs.scenes,
            };
          }
        }

        dirtyProjectIdsRef.current.add(projectWithRefs.id);
        setProjects((prev) => [projectWithRefs, ...prev]);
        const appId = getProjectAppId(projectWithRefs);
        setActiveAppId(appId);
        persistActiveStudioApp(appId);
        setActiveProjectId(projectWithRefs.id);
        setActiveSceneId(projectWithRefs.scenes[0]?.id ?? null);
        setActiveSection(getDefaultSectionForProject(projectWithRefs));
        notify('success', `Proyecto "${projectWithRefs.name}" generado con IA.`);
        return true;
      } catch (err) {
        notify(
          'error',
          err instanceof Error ? err.message : 'No se pudo generar el proyecto con IA.'
        );
        return false;
      }
    },
    [notify]
  );

  const handleDuplicateProject = useCallback(
    (projectId: string) => {
      const source = projects.find((p) => p.id === projectId);
      if (!source) return;
      const cloned = cloneProjectWithFreshIds(source);
      dirtyProjectIdsRef.current.add(cloned.id);
      setProjects((prev) => [cloned, ...prev]);
      setActiveProjectId(cloned.id);
      setActiveSceneId(cloned.scenes[0]?.id ?? null);
      notify('success', `Proyecto duplicado como "${cloned.name}".`);
    },
    [projects, notify]
  );

  const handleDeleteProject = useCallback(
    (projectId: string) => {
      const target = projects.find((p) => p.id === projectId);
      if (!target) return;
      void deleteProjectFromDb(projectId);
      setProjects((prev) => {
        const remaining = prev.filter((p) => p.id !== projectId);
        if (activeProjectId === projectId) {
          const sameApp = filterProjectsByApp(remaining, activeAppId);
          const next = sameApp[0] ?? remaining[0] ?? null;
          setActiveProjectId(next?.id ?? null);
          setActiveSceneId(next?.scenes[0]?.id ?? null);
        }
        return remaining;
      });
      notify('info', `Proyecto "${target.name}" eliminado.`);
    },
    [projects, activeProjectId, activeAppId, notify]
  );

  const handleExportProject = useCallback(
    (project: Project) => {
      void exportProjectPackage(project);
      notify('success', `Proyecto "${project.name}" exportado.`);
    },
    [notify]
  );

  const handleImportProjectFile = useCallback(
    async (file: File) => {
      try {
        const imported = normalizeLoadedProject(await parseImportedProjectFile(file));
        dirtyProjectIdsRef.current.add(imported.id);
        setProjects((prev) => [imported, ...prev.filter((p) => p.id !== imported.id)]);
        const appId = getProjectAppId(imported);
        setActiveAppId(appId);
        persistActiveStudioApp(appId);
        setActiveProjectId(imported.id);
        setActiveSceneId(imported.scenes[0]?.id ?? null);
        setActiveSection(getDefaultSectionForProject(imported));
        notify('success', `Proyecto "${imported.name}" importado.`);
      } catch (err) {
        notify(
          'error',
          err instanceof Error ? err.message : 'No se pudo importar el archivo del proyecto.'
        );
      }
    },
    [notify]
  );

  const handleExportFullBackup = useCallback(
    async (format: 'json' | 'zip' = 'json') => {
      setBackupBusy(true);
      try {
        await downloadWorkspaceBackup(projects, format);
        notify('success', 'Respaldo completo descargado.');
      } catch (err) {
        notify(
          'error',
          err instanceof Error ? err.message : 'No se pudo exportar el respaldo.'
        );
      } finally {
        setBackupBusy(false);
      }
    },
    [projects, notify]
  );

  const handleRestoreBackupProjects = useCallback(
    async (
      importedProjects: Project[],
      mode: 'merge' | 'replace',
      preferredActiveId?: string
    ) => {
      const normalized = importedProjects.map(normalizeLoadedProject);
      const nextList =
        mode === 'replace'
          ? normalized
          : mergeImportedProjects(projects, normalized, 'merge');

      if (mode === 'replace') {
        const incomingIds = new Set(nextList.map((p) => p.id));
        for (const existing of projects) {
          if (!incomingIds.has(existing.id)) {
            await deleteProjectFromDb(existing.id);
          }
        }
      }

      for (const proj of nextList) {
        await saveProjectToDb(proj);
      }

      setProjects(nextList);
      const preferred = preferredActiveId
        ? nextList.find((p) => p.id === preferredActiveId)
        : null;
      const nextProj =
        preferred ?? filterProjectsByApp(nextList, activeAppId)[0] ?? nextList[0] ?? null;
      setActiveProjectId(nextProj?.id ?? null);
      setActiveSceneId(nextProj?.scenes[0]?.id ?? null);
      setBackupModalOpen(false);
      notify(
        'success',
        mode === 'replace'
          ? `Respaldo restaurado (${nextList.length} proyectos).`
          : `Respaldo combinado (${nextList.length} proyectos totales).`
      );
    },
    [projects, activeAppId, notify]
  );

  const handleManualSave = useCallback(async () => {
    if (!activeProject) return;
    setSaveStatus('saving');
    try {
      await saveProjectToDb(activeProject);
      setSaveStatus('saved');
      notify('success', 'Proyecto guardado localmente.');
    } catch {
      setSaveStatus('error');
      notify('error', 'Error al guardar el proyecto.');
    }
  }, [activeProject, notify]);

  // Scene CRUD
  const handleAddScene = useCallback(() => {
    if (!activeProject) return;
    const nextNumber =
      activeProject.scenes.length > 0
        ? Math.max(...activeProject.scenes.map((s) => s.number)) + 1
        : 1;
    const defaultAspect: AspectRatioId =
      activeProject.scenes[0]?.aspectRatio ??
      (activeProject.productionType === 'ambiance' ? '16:9' : '9:16');
    const newScene = createNewScene(nextNumber, [], defaultAspect);
    handleUpdateActiveProject((prev) => ({
      ...prev,
      scenes: [...prev.scenes, newScene],
    }));
    setActiveSceneId(newScene.id);
    notify('success', `Escena ${String(nextNumber).padStart(2, '0')} añadida.`);
  }, [activeProject, handleUpdateActiveProject, notify]);

  const handleDuplicateScene = useCallback(
    (sceneId: string) => {
      if (!activeProject) return;
      const source = activeProject.scenes.find((s) => s.id === sceneId);
      if (!source) return;
      const copy: Scene = {
        ...JSON.parse(JSON.stringify(source)),
        id: uid('scene'),
        name: `${source.name} (Copia)`,
      };
      handleUpdateActiveProject((prev) => {
        const idx = prev.scenes.findIndex((s) => s.id === sceneId);
        const list = [...prev.scenes];
        list.splice(idx + 1, 0, copy);
        return {
          ...prev,
          scenes: renumberProjectScenes(list, prev.productionType),
        };
      });
      setActiveSceneId(copy.id);
      notify('success', 'Escena duplicada.');
    },
    [activeProject, handleUpdateActiveProject, notify]
  );

  const handleDeleteScene = useCallback(
    (sceneId: string) => {
      if (!activeProject || activeProject.scenes.length <= 1) {
        notify('warning', 'El proyecto debe tener al menos una escena.');
        return;
      }
      handleUpdateActiveProject((prev) => ({
        ...prev,
        scenes: renumberProjectScenes(
          prev.scenes.filter((s) => s.id !== sceneId),
          prev.productionType
        ),
      }));
      notify('info', 'Escena eliminada.');
    },
    [activeProject, handleUpdateActiveProject, notify]
  );

  // Tech Vehicle helpers
  const handleChangeTechVehicleSubtype = useCallback(
    (subtype: TechVehicleSubtype) => {
      handleUpdateActiveProject((prev) =>
        applyTechVehicleMasterTemplateToProject(prev, subtype)
      );
      notify(
        'success',
        `Plantilla actualizada a ${subtype === 'car' ? 'Auto Hi-Tech' : 'Moto Hi-Tech'}.`
      );
    },
    [handleUpdateActiveProject, notify]
  );

  const handleApplyTechVehicleMasterTemplate = useCallback(
    (subtype: TechVehicleSubtype) => {
      handleUpdateActiveProject((prev) =>
        applyTechVehicleMasterTemplateToProject(prev, subtype)
      );
      notify('success', 'Plantilla maestra Hi-Tech Sony aplicada.');
    },
    [handleUpdateActiveProject, notify]
  );

  const handleSyncTechVehicleStoryboardContinuity = useCallback(() => {
    handleUpdateActiveProject(
      (prev) => syncTechVehicleStoryboardContinuity(prev).updatedProject
    );
    notify('success', 'Continuidad del storyboard Hi-Tech sincronizada.');
  }, [handleUpdateActiveProject, notify]);

  const handleResetTechVehicleFromScratch = useCallback(
    (subtype: TechVehicleSubtype) => {
      handleUpdateActiveProject((prev) => resetTechVehicleProjectFromScratch(prev, subtype));
      notify('info', 'Proyecto Hi-Tech reiniciado desde cero.');
    },
    [handleUpdateActiveProject, notify]
  );

  const handleLockTechVehicleHero = useCallback(
    (scene: Scene, version: SceneImageVersion) => {
      handleUpdateActiveProject((prev) => {
        const updatedScenes = prev.scenes.map((s) =>
          s.id === scene.id
            ? {
                ...s,
                status: 'approved' as const,
                activeVersionId: version.id,
                versions: s.versions.map((v) => ({
                  ...v,
                  approved: v.id === version.id,
                })),
              }
            : s
        );
        const withApproved: Project = { ...prev, scenes: updatedScenes };
        return applyTechVehicleHeroToFollowupScenes(withApproved, scene, version).updatedProject;
      });
      notify(
        'success',
        `Escena ${String(scene.number).padStart(2, '0')} fijada como Hero y encadenada a las siguientes escenas.`
      );
    },
    [handleUpdateActiveProject, notify]
  );

  const handleUploadAndLockTechVehicleHero = useCallback(
    (scene: Scene, payload: { dataUrl: string; fileName: string }) => {
      const now = Date.now();
      const versionId = uid('ver');
      const newVer: SceneImageVersion = {
        id: versionId,
        label: payload.fileName || `Hero Escena ${String(scene.number).padStart(2, '0')}`,
        dataUrl: payload.dataUrl,
        fileName: payload.fileName || `hero_escena_${scene.number}.png`,
        uploadedAt: now,
        approved: true,
        notes: 'Imagen Hero subida y bloqueada para continuidad.',
      };
      handleUpdateActiveProject((prev) => {
        const updatedScenes = prev.scenes.map((s) =>
          s.id === scene.id
            ? {
                ...s,
                status: 'approved' as const,
                activeVersionId: versionId,
                versions: [newVer, ...s.versions.map((v) => ({ ...v, approved: false }))],
              }
            : s
        );
        const withApproved: Project = { ...prev, scenes: updatedScenes };
        return applyTechVehicleHeroToFollowupScenes(withApproved, scene, newVer).updatedProject;
      });
      notify('success', 'Hero subido y encadenado al storyboard.');
    },
    [handleUpdateActiveProject, notify]
  );

  // Storyboard approval with auto-chain for Tech Vehicle & Ambiance
  const handleApproveSceneVersion = useCallback(
    (sceneId: string, version: SceneImageVersion) => {
      if (!activeProject) return;
      handleUpdateActiveProject((prev) => {
        const next: Project = {
          ...prev,
          scenes: prev.scenes.map((s) =>
            s.id === sceneId
              ? {
                  ...s,
                  status: 'approved',
                  activeVersionId: version.id,
                  versions: s.versions.map((v) => ({
                    ...v,
                    approved: v.id === version.id,
                  })),
                }
              : s
          ),
        };
        if (next.productionType === 'tech_vehicle') {
          return syncTechVehicleStoryboardContinuity(next).updatedProject;
        }
        if (next.productionType === 'ambiance') {
          return syncAmbianceStoryboardContinuity(next).updatedProject;
        }
        return next;
      });
    },
    [activeProject, handleUpdateActiveProject]
  );

  // Generate scenes from Visual DNA
  const handleGenerateScenesFromDna = useCallback(
    async (options: {
      sceneCount: number;
      aspectRatio: AspectRatioId;
      mode: 'replace' | 'append';
      productionType: ProjectProductionType;
      vehicleSubtype?: TechVehicleSubtype;
      extraDirection: string;
    }): Promise<boolean> => {
      if (!activeProject) return false;
      try {
        if (options.productionType === 'tech_vehicle') {
          handleUpdateActiveProject((prev) =>
            applyTechVehicleMasterTemplateToProject(
              prev,
              options.vehicleSubtype ?? prev.vehicleSubtype ?? 'motorcycle'
            )
          );
          notify('success', 'Escenas Hi-Tech Sony regeneradas desde el ADN.');
          return true;
        }
        if (options.productionType === 'ambiance') {
          const safeAspect: '16:9' | '9:16' = options.aspectRatio === '9:16' ? '9:16' : '16:9';
          handleUpdateActiveProject((prev) =>
            applyAmbianceStudioConfig(prev, {
              aspectRatio: safeAspect,
            })
          );
          notify('success', 'Escenas Ambiance 00–08 sincronizadas con el ADN.');
          return true;
        }

        const result = await bootstrapProjectWithGemini({
          mode: 'scenes_only',
          projectName: activeProject.name,
          description: activeProject.description,
          creativeConcept: [activeProject.creativeConcept, options.extraDirection]
            .filter(Boolean)
            .join('\n'),
          productionType: options.productionType,
          aspectRatio: options.aspectRatio,
          sceneCount: options.sceneCount,
          existingDna: activeProject.visualDna,
        });

        const generated = (result.scenes ?? []).map((bp, idx) =>
          applyGeneratedSceneBlueprint(
            activeProject,
            createNewScene(idx + 1, [], options.aspectRatio),
            bp
          )
        );
        if (generated.length === 0) {
          notify('warning', 'Gemini no devolvió escenas nuevas.');
          return false;
        }
        handleUpdateActiveProject((prev) => ({
          ...prev,
          scenes: renumberProjectScenes(
            options.mode === 'replace' ? generated : [...prev.scenes, ...generated],
            prev.productionType
          ),
        }));
        notify('success', `${generated.length} escenas generadas desde el ADN.`);
        return true;
      } catch (err) {
        notify(
          'error',
          err instanceof Error ? err.message : 'No se pudieron generar escenas con IA.'
        );
        return false;
      }
    },
    [activeProject, handleUpdateActiveProject, notify]
  );

  // Director AI proposal & batch edit
  const handleApplyDirectorProposal = useCallback(
    (proposal: DirectorSceneProposal, mode: 'update_active' | 'create_new') => {
      if (!activeProject) return;
      if (mode === 'update_active' && activeScene) {
        handleUpdateScene(activeScene.id, (prev) =>
          applyGeneratedSceneBlueprint(activeProject, prev, proposal)
        );
        notify('success', `Escena ${String(activeScene.number).padStart(2, '0')} actualizada.`);
      } else {
        const nextNum =
          activeProject.scenes.length > 0
            ? Math.max(...activeProject.scenes.map((s) => s.number)) + 1
            : 1;
        const created = applyGeneratedSceneBlueprint(
          activeProject,
          createNewScene(nextNum, [], activeScene?.aspectRatio ?? '9:16'),
          proposal
        );
        handleUpdateActiveProject((prev) => ({
          ...prev,
          scenes: [...prev.scenes, created],
        }));
        setActiveSceneId(created.id);
        notify('success', `Nueva escena ${String(nextNum).padStart(2, '0')} creada.`);
      }
    },
    [activeProject, activeScene, handleUpdateScene, handleUpdateActiveProject, notify]
  );

  const handleApplyDirectorBatchEdit = useCallback(
    (batchEdit: DirectorProjectBatchEdit, options?: ApplyBatchEditOptions) => {
      if (!activeProject) return;
      const result = applyDirectorBatchEditToProject(activeProject, batchEdit, options);
      handleUpdateActiveProject(() => result.project);
      notify(
        'success',
        `Cambios aplicados: ${result.updatedScenesCount} escenas y ${result.updatedDnaCount} campos de ADN.`
      );
    },
    [activeProject, handleUpdateActiveProject, notify]
  );

  const handleSendReferenceToStudio = useCallback(
    (
      directives: DirectorReferenceDirective[],
      activeIndex: number,
      autoGenerate: boolean,
      chatAttachments?: Array<{ name: string; dataUrl: string }>
    ) => {
      const queue = createReferenceHandoffQueue(
        directives,
        activeIndex,
        autoGenerate,
        chatAttachments
      );
      setReferenceHandoffQueue(queue);
      setActiveSection('reference_studio');
    },
    []
  );

  const handleSaveReferenceToLibrary = useCallback(
    (ref: VisualReference) => {
      handleUpdateActiveProject((prev) => ({
        ...prev,
        references: [ref, ...prev.references],
      }));
      notify('success', `Referencia "${ref.name}" guardada en la biblioteca.`);
    },
    [handleUpdateActiveProject, notify]
  );

  const handleOpenSectionFromProjects = useCallback(
    (section: 'references' | 'dna' | 'scene_director') => {
      if (section === 'scene_director' && activeProject) {
        if (activeProject.productionType === 'tech_vehicle') {
          setActiveSection('tech_vehicle_studio');
          return;
        }
        if (activeProject.productionType === 'ambiance') {
          setActiveSection('ambiance_studio');
          return;
        }
      }
      setActiveSection(section);
    },
    [activeProject]
  );

  if (bootLoading) {
    return (
      <div className="h-screen w-screen bg-[#0B0C0E] text-[#ECEEF2] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 text-[#E5A93C] animate-spin" />
        <p className="text-[13px] text-[#9AA2AE]">Cargando IPS Visual Engine...</p>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#0B0C0E] text-[#ECEEF2]">
      <OfflineBanner />

      <div className="flex-1 min-h-0 flex overflow-hidden">
        <Sidebar
          activeAppId={activeAppId}
          appProjectCounts={appProjectCounts}
          onSelectApp={handleSelectApp}
          onOpenAppHub={() => setAppHubOpen(true)}
          projects={appProjects}
          activeProject={activeProject}
          continuityWarningCount={continuitySummary.warningCount}
          continuityHasCritical={continuitySummary.hasCritical}
          activeSection={activeSection}
          onSelectSection={(sec) => {
            setActiveSection(sec);
            setMobileNavOpen(false);
          }}
          onSelectProject={handleSelectProject}
          saveStatus={saveStatus}
          backupBusy={backupBusy}
          onExportFullBackup={() => void handleExportFullBackup('zip')}
          onExportFullBackupJson={() => void handleExportFullBackup('json')}
          onTriggerImportFullBackup={() => setBackupModalOpen(true)}
          mobileOpen={mobileNavOpen}
          onCloseMobile={() => setMobileNavOpen(false)}
        />

        <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
          {activeProject && (
            <TopBar
              activeSection={activeSection}
              project={activeProject}
              activeScene={activeScene}
              inspectorOpen={inspectorOpen}
              onToggleInspector={() => setInspectorOpen((prev) => !prev)}
              onOpenMobileNav={() => setMobileNavOpen(true)}
              onCreateScene={
                activeProject.productionType === 'narrative' ? handleAddScene : undefined
              }
              onOpenAppHub={() => setAppHubOpen(true)}
              onNotify={notify}
            />
          )}

          <main className="flex-1 min-h-0 flex overflow-hidden">
            {activeSection === 'projects' || !activeProject ? (
              <ProjectsView
                activeAppId={activeAppId}
                totalProjectCount={projects.length}
                projects={appProjects}
                activeProject={activeProject}
                inspectorOpen={inspectorOpen}
                onCloseInspector={() => setInspectorOpen(false)}
                onOpenAppHub={() => setAppHubOpen(true)}
                onSelectProject={handleSelectProject}
                onMoveProjectToApp={handleMoveProjectToApp}
                onCreateProject={handleCreateProject}
                onCreateProjectWithAi={handleCreateProjectWithAi}
                onUpdateProject={handleUpdateActiveProject}
                onRenameProject={handleRenameProject}
                onDuplicateProject={handleDuplicateProject}
                onDeleteProject={handleDeleteProject}
                onExportProject={handleExportProject}
                onImportProjectFile={handleImportProjectFile}
                backupBusy={backupBusy}
                onExportFullBackup={() => void handleExportFullBackup('zip')}
                onExportFullBackupJson={() => void handleExportFullBackup('json')}
                onTriggerImportFullBackup={() => setBackupModalOpen(true)}
                onManualSave={handleManualSave}
                onOpenSection={handleOpenSectionFromProjects}
                onNotify={notify}
              />
            ) : activeSection === 'tech_vehicle_studio' && activeScene ? (
              <Suspense
                fallback={
                  <div className="flex-1 flex items-center justify-center gap-2.5 text-[#9AA2AE]">
                    <Loader2 className="w-5 h-5 text-[#34D399] animate-spin" />
                    <span className="text-[13px]">Abriendo Estudio Hi-Tech Sony...</span>
                  </div>
                }
              >
                <TechVehicleStudioWorkspace
                  project={activeProject}
                  activeScene={activeScene}
                  onSelectScene={setActiveSceneId}
                  onUpdateProject={handleUpdateActiveProject}
                  onUpdateScene={handleUpdateScene}
                  onApproveAndChainScene={(scene, version) =>
                    handleApproveSceneVersion(scene.id, version)
                  }
                  onOpenLightbox={setLightboxImage}
                  onNotify={notify}
                />
              </Suspense>
            ) : activeSection === 'ambiance_studio' && activeScene ? (
              <Suspense
                fallback={
                  <div className="flex-1 flex items-center justify-center gap-2.5 text-[#9AA2AE]">
                    <Loader2 className="w-5 h-5 text-[#38BDF8] animate-spin" />
                    <span className="text-[13px]">Abriendo Estudio Ambiance...</span>
                  </div>
                }
              >
                <AmbianceStudioWorkspace
                  project={activeProject}
                  activeScene={activeScene}
                  onSelectScene={setActiveSceneId}
                  onUpdateProject={handleUpdateActiveProject}
                  onUpdateScene={handleUpdateScene}
                  onApproveAndChainScene={(scene, version) =>
                    handleApproveSceneVersion(scene.id, version)
                  }
                  onOpenLightbox={setLightboxImage}
                  onNotify={notify}
                />
              </Suspense>
            ) : activeSection === 'director_ai' ? (
              <DirectorChatView
                project={activeProject}
                activeScene={activeScene}
                directorTarget={directorTarget}
                onChangeDirectorTarget={setDirectorTarget}
                inspectorOpen={inspectorOpen}
                onCloseInspector={() => setInspectorOpen(false)}
                onApplyProposal={handleApplyDirectorProposal}
                onApplyBatchEdit={handleApplyDirectorBatchEdit}
                onSendReferenceToStudio={handleSendReferenceToStudio}
                onNavigate={setActiveSection}
                onNotify={notify}
              />
            ) : activeSection === 'reference_studio' ? (
              <ReferenceStudioView
                project={activeProject}
                handoffQueue={referenceHandoffQueue}
                onClearHandoff={() => setReferenceHandoffQueue(null)}
                onSaveReferenceToLibrary={handleSaveReferenceToLibrary}
                onNotify={notify}
              />
            ) : activeSection === 'references' ? (
              <ReferenceLibraryView
                project={activeProject}
                activeScene={activeScene}
                inspectorOpen={inspectorOpen}
                onCloseInspector={() => setInspectorOpen(false)}
                onUpdateProject={handleUpdateActiveProject}
                onOpenLightbox={setLightboxImage}
                onNotify={notify}
              />
            ) : activeSection === 'dna' ? (
              <VisualDnaView
                project={activeProject}
                inspectorOpen={inspectorOpen}
                onCloseInspector={() => setInspectorOpen(false)}
                onUpdateProject={handleUpdateActiveProject}
                onGenerateScenesFromDna={handleGenerateScenesFromDna}
                onNotify={notify}
              />
            ) : activeSection === 'scene_director' ? (
              <SceneDirectorView
                project={activeProject}
                activeScene={activeScene}
                inspectorOpen={inspectorOpen}
                onCloseInspector={() => setInspectorOpen(false)}
                onSelectScene={setActiveSceneId}
                onAddScene={handleAddScene}
                onDuplicateScene={handleDuplicateScene}
                onDeleteScene={handleDeleteScene}
                onUpdateScene={handleUpdateScene}
                onUpdateProject={handleUpdateActiveProject}
                onChangeTechVehicleSubtype={handleChangeTechVehicleSubtype}
                onApplyTechVehicleMasterTemplate={handleApplyTechVehicleMasterTemplate}
                onSyncTechVehicleStoryboardContinuity={handleSyncTechVehicleStoryboardContinuity}
                onResetTechVehicleFromScratch={handleResetTechVehicleFromScratch}
                onNotify={notify}
                onNavigate={(sec) => setActiveSection(sec)}
              />
            ) : activeSection === 'prompt_builder' ? (
              <PromptBuilderView
                project={activeProject}
                activeScene={activeScene}
                inspectorOpen={inspectorOpen}
                onCloseInspector={() => setInspectorOpen(false)}
                onUpdateScene={handleUpdateScene}
                onSelectScene={setActiveSceneId}
                onLockTechVehicleHero={handleLockTechVehicleHero}
                onUploadAndLockTechVehicleHero={handleUploadAndLockTechVehicleHero}
                onChangeTechVehicleSubtype={handleChangeTechVehicleSubtype}
                onApplyTechVehicleMasterTemplate={handleApplyTechVehicleMasterTemplate}
                onSyncTechVehicleStoryboardContinuity={handleSyncTechVehicleStoryboardContinuity}
                onResetTechVehicleFromScratch={handleResetTechVehicleFromScratch}
                onOpenLightbox={setLightboxImage}
                onNotify={notify}
              />
            ) : activeSection === 'animation_director' && activeScene ? (
              <AnimationDirectorView
                project={activeProject}
                activeScene={activeScene}
                inspectorOpen={inspectorOpen}
                onCloseInspector={() => setInspectorOpen(false)}
                onSelectScene={setActiveSceneId}
                onUpdateScene={handleUpdateScene}
                onNotify={notify}
              />
            ) : activeSection === 'storyboard' ? (
              <StoryboardView
                project={activeProject}
                activeScene={activeScene}
                onSelectScene={setActiveSceneId}
                onUpdateScene={handleUpdateScene}
                onCreateScene={handleAddScene}
                onDeleteScene={handleDeleteScene}
                onApproveVersion={handleApproveSceneVersion}
                onOpenLightbox={setLightboxImage}
                onNavigate={setActiveSection}
                onNotify={notify}
              />
            ) : activeSection === 'continuity' ? (
              <ContinuityView
                project={activeProject}
                onUpdateScene={handleUpdateScene}
                onSelectScene={(sceneId) => {
                  setActiveSceneId(sceneId);
                  setActiveSection(
                    activeProject.productionType === 'tech_vehicle'
                      ? 'tech_vehicle_studio'
                      : activeProject.productionType === 'ambiance'
                      ? 'ambiance_studio'
                      : 'scene_director'
                  );
                }}
                onNavigate={setActiveSection}
                onNotify={notify}
              />
            ) : (
              <SeoStudioView
                project={activeProject}
                inspectorOpen={inspectorOpen}
                onCloseInspector={() => setInspectorOpen(false)}
                onUpdateProject={handleUpdateActiveProject}
                onNotify={notify}
              />
            )}
          </main>
        </div>
      </div>

      <StudioAppHubModal
        open={appHubOpen}
        activeAppId={activeAppId}
        allProjects={projects}
        onSelectApp={handleSelectApp}
        onClose={() => setAppHubOpen(false)}
      />

      {activeProject && (
        <BackupRestoreModal
          open={backupModalOpen}
          projects={projects}
          activeProject={activeProject}
          onClose={() => setBackupModalOpen(false)}
          onRestoreProjects={(imported, mode, preferredId) =>
            void handleRestoreBackupProjects(imported, mode, preferredId)
          }
          onNotify={notify}
        />
      )}

      <ImageLightbox image={lightboxImage} onClose={() => setLightboxImage(null)} />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default App;
