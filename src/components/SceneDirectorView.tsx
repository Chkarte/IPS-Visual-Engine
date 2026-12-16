import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  Copy,
  Crop,
  Film,
  Loader2,
  Lock,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  TerminalSquare,
  Trash2,
} from 'lucide-react';
import {
  ASPECT_RATIO_OPTIONS,
  CAMERA_ANGLE_PRESETS,
  createDefaultSceneFramingControl,
  DEPTH_OF_FIELD_PRESETS,
  FOCAL_LENGTH_PRESETS,
  FRAMING_BACKGROUND_VISIBILITY_OPTIONS,
  FRAMING_HEADROOM_OPTIONS,
  FRAMING_LOWER_CROP_PRESETS,
  FRAMING_NEGATIVE_SPACE_OPTIONS,
  FRAMING_SCALE_MODE_OPTIONS,
  FRAMING_SUBJECT_POSITION_OPTIONS,
  FRAMING_SUBJECT_SCALE_OPTIONS,
  getSceneReferencePriorityMeta,
  getSceneReferenceRoleMeta,
  REFERENCE_CATEGORIES,
  REFERENCE_ROLE_OPTIONS,
  RESOLUTION_OPTIONS,
  resolveAutomaticFramingDefinition,
  resolveSceneFramingControl,
  resolveSceneReferenceControl,
  SCENE_REFERENCE_PRIORITY_OPTIONS,
  SCENE_REFERENCE_ROLE_OPTIONS,
  SHOT_SIZE_OPTIONS,
  VISUAL_CONTINUITY_DEFAULT_INSTRUCTION,
} from '../data/catalogs';
import { getAmbianceTemplateSlot } from '../data/ambianceTemplate';
import { getTechVehicleTemplateSlot } from '../data/techVehicleTemplate';
import {
  createAmbianceReferenceSceneZero,
  renumberProjectScenes,
} from '../data/seedProject';
import {
  analyzeSubjectIntelligence,
  runAdaptivePromptEngine,
  SUBJECT_CATEGORY_OPTIONS,
} from '../services/adaptivePromptEngine';
import { generateSceneFromBriefWithGemini } from '../services/geminiClient';
import { getModelSpec, getOrderedSceneReferences } from '../services/promptEngine';
import { applyGeneratedSceneBlueprint } from '../services/sceneRegeneration';
import {
  AspectRatioId,
  FramingBackgroundVisibility,
  FramingHeadroomId,
  FramingNegativeSpaceId,
  FramingScaleMode,
  FramingSubjectPosition,
  FramingSubjectScale,
  Project,
  ReferenceCategoryId,
  ResolutionId,
  Scene,
  SceneFramingControl,
  SceneReferenceControl,
  SceneReferencePriority,
  SceneReferenceRole,
  ShotSizeId,
  SubjectCategoryId,
  TechVehicleSubtype,
  VisualReference,
} from '../types/project';
import { InspectorPanel } from './InspectorPanel';
import { PreGenerationContinuityAuditPanel } from './PreGenerationContinuityAuditPanel';
import { ReferenceIntelligencePanel } from './ReferenceIntelligencePanel';
import { ResilientImage } from './ResilientImage';
import { TechVehicleControlStrip } from './TechVehicleControlStrip';
import { VoiceDictationButton } from './VoiceDictationButton';

interface SceneDirectorViewProps {
  project: Project;
  activeScene: Scene | null;
  inspectorOpen: boolean;
  onCloseInspector: () => void;
  onSelectScene: (sceneId: string) => void;
  onAddScene: () => void;
  onDuplicateScene: (sceneId: string) => void;
  onDeleteScene: (sceneId: string) => void;
  onUpdateScene: (sceneId: string, updater: (scene: Scene) => Scene) => void;
  onUpdateProject?: (updater: (project: Project) => Project) => void;
  onChangeTechVehicleSubtype?: (subtype: TechVehicleSubtype) => void;
  onApplyTechVehicleMasterTemplate?: (subtype: TechVehicleSubtype) => void;
  onSyncTechVehicleStoryboardContinuity?: () => void;
  onResetTechVehicleFromScratch?: (subtype: TechVehicleSubtype) => void;
  onNotify?: (type: 'success' | 'info' | 'warning' | 'error', message: string) => void;
  onNavigate: (section: 'prompt_builder' | 'animation_director' | 'references') => void;
}

export const SceneDirectorView: React.FC<SceneDirectorViewProps> = ({
  project,
  activeScene,
  inspectorOpen,
  onCloseInspector,
  onSelectScene,
  onAddScene,
  onDuplicateScene,
  onDeleteScene,
  onUpdateScene,
  onUpdateProject,
  onChangeTechVehicleSubtype,
  onApplyTechVehicleMasterTemplate,
  onSyncTechVehicleStoryboardContinuity,
  onResetTechVehicleFromScratch,
  onNotify,
  onNavigate,
}) => {
  const [refFilterCategory, setRefFilterCategory] = useState<ReferenceCategoryId | 'all'>('all');
  const [expandedRefIds, setExpandedRefIds] = useState<Record<string, boolean>>({});
  const [framingSectionOpen, setFramingSectionOpen] = useState<boolean>(false);
  const [advancedFramingOpen, setAdvancedFramingOpen] = useState<boolean>(false);
  const [subjectSectionOpen, setSubjectSectionOpen] = useState<boolean>(false);
  const [generatingSceneId, setGeneratingSceneId] = useState<string | null>(null);
  const [lastRegenSummary, setLastRegenSummary] = useState<{
    sceneId: string;
    summaryEs: string;
  } | null>(null);

  useEffect(() => {
    setExpandedRefIds({});
  }, [activeScene?.id]);

  const deferredProject = useDeferredValue(project);
  const deferredActiveScene = useDeferredValue(activeScene);

  const rfManifest = useMemo(
    () =>
      deferredActiveScene
        ? runAdaptivePromptEngine(deferredProject, deferredActiveScene, {
            promptMode: 'reference_first',
          }).diagnostics.referenceIntelligence?.manifest ?? []
        : [],
    [deferredProject, deferredActiveScene]
  );

  if (!activeScene) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
        <p className="text-[15px] text-[#ECEEF2] font-medium">No hay escenas en este proyecto</p>
        <p className="text-[13px] text-[#7D8590] mt-1">
          Crea la primera escena para comenzar la dirección visual.
        </p>
        <button
          type="button"
          onClick={onAddScene}
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E5A93C] text-[#0B0C0E] text-[13px] font-semibold"
        >
          <Plus className="w-4 h-4" />
          <span>Crear primera escena</span>
        </button>
      </div>
    );
  }

  const modelSpec = getModelSpec(activeScene.targetModelId);
  const lightingLocked = project.lockedDna.lightingDirectionIntensity;
  const orderedSelectedRefs = getOrderedSceneReferences(project, activeScene);
  const uploadOrderMap = new Map<string, number>();
  const refById = new Map(project.references.map((r) => [r.id, r]));
  const displayOrderedRefs =
    rfManifest.length > 0
      ? rfManifest
          .map((item) => {
            const ref = refById.get(item.refId);
            return ref ? { ref, orderNumber: item.orderNumber, roleLabelEs: item.roleLabelEs, priorityLabelEs: item.priorityLabelEs } : null;
          })
          .filter((x): x is NonNullable<typeof x> => x !== null)
      : orderedSelectedRefs.map((ref, idx) => {
          const ctrl = resolveSceneReferenceControl(activeScene, ref);
          return {
            ref,
            orderNumber: idx + 1,
            roleLabelEs: getSceneReferenceRoleMeta(ctrl.role).label,
            priorityLabelEs: getSceneReferencePriorityMeta(ctrl.priority).label,
          };
        });

  if (rfManifest.length > 0) {
    rfManifest.forEach((item) => {
      uploadOrderMap.set(item.refId, item.orderNumber);
      if (item.originalRefId) {
        uploadOrderMap.set(item.originalRefId, item.orderNumber);
      }
    });
  } else {
    orderedSelectedRefs.forEach((ref, idx) => uploadOrderMap.set(ref.id, idx + 1));
  }
  const framingControl = resolveSceneFramingControl(activeScene);
  const framingSpec = resolveAutomaticFramingDefinition(activeScene, project);
  const subjectProfile = analyzeSubjectIntelligence(project, activeScene);

  const updateField = <K extends keyof Scene>(key: K, value: Scene[K]) => {
    onUpdateScene(activeScene.id, (prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const updateFramingControl = (patch: Partial<SceneFramingControl>) => {
    onUpdateScene(activeScene.id, (prev) => {
      const current = resolveSceneFramingControl(prev);
      return {
        ...prev,
        framingControl: {
          ...current,
          ...patch,
        },
      };
    });
  };

  const resetFramingControl = () => {
    onUpdateScene(activeScene.id, (prev) => ({
      ...prev,
      framingControl: createDefaultSceneFramingControl(),
    }));
  };

  const toggleReference = (refId: string) => {
    onUpdateScene(activeScene.id, (prev) => {
      const exists = prev.selectedReferenceIds.includes(refId);
      if (exists) {
        setExpandedRefIds((curr) => {
          const next = { ...curr };
          delete next[refId];
          return next;
        });
      }
      return {
        ...prev,
        selectedReferenceIds: exists
          ? prev.selectedReferenceIds.filter((id) => id !== refId)
          : [...prev.selectedReferenceIds, refId],
      };
    });
  };

  const toggleCardControls = (refId: string) => {
    setExpandedRefIds((prev) => ({
      ...prev,
      [refId]: !prev[refId],
    }));
  };

  const updateReferenceControl = (
    ref: VisualReference,
    patch: Partial<SceneReferenceControl>
  ) => {
    onUpdateScene(activeScene.id, (prev) => {
      const current = resolveSceneReferenceControl(prev, ref);
      const nextControl: SceneReferenceControl = {
        ...current,
        ...patch,
      };
      return {
        ...prev,
        referenceControls: {
          ...(prev.referenceControls ?? {}),
          [ref.id]: nextControl,
        },
      };
    });
  };

  const handleRoleChange = (ref: VisualReference, nextRole: SceneReferenceRole) => {
    onUpdateScene(activeScene.id, (prev) => {
      const current = resolveSceneReferenceControl(prev, ref);
      let nextInstructions = current.instructions;

      if (nextRole === 'visual_continuity' && current.instructions.trim() === '') {
        nextInstructions = VISUAL_CONTINUITY_DEFAULT_INSTRUCTION;
      } else if (
        current.role === 'visual_continuity' &&
        nextRole !== 'visual_continuity' &&
        current.instructions.trim() === VISUAL_CONTINUITY_DEFAULT_INSTRUCTION
      ) {
        nextInstructions = '';
      }

      return {
        ...prev,
        referenceControls: {
          ...(prev.referenceControls ?? {}),
          [ref.id]: {
            ...current,
            role: nextRole,
            instructions: nextInstructions,
          },
        },
      };
    });
  };

  const activeAvailableRefs = project.references.filter(
    (r) => !r.archived || activeScene.selectedReferenceIds.includes(r.id)
  );
  const visibleReferences = activeAvailableRefs.filter(
    (r) => refFilterCategory === 'all' || r.category === refFilterCategory
  );

  const effectiveGenRefs =
    orderedSelectedRefs.length > 0
      ? orderedSelectedRefs.slice(0, 2)
      : activeAvailableRefs.filter((r) => r.category === 'master').length > 0
        ? activeAvailableRefs.filter((r) => r.category === 'master').slice(0, 2)
        : activeAvailableRefs.slice(0, 2);

  const isGeneratingThisScene = generatingSceneId === activeScene.id;
  const customBriefValue = activeScene.customDirectionBrief ?? '';

  const handleGenerateSceneFromBrief = async () => {
    const trimmedBrief = customBriefValue.trim();
    if (!trimmedBrief) {
      onNotify?.(
        'warning',
        'Escribe primero tu indicación específica sobre cómo quieres esta escena.'
      );
      return;
    }
    if (generatingSceneId) return;

    const targetSceneId = activeScene.id;
    const targetSceneNumber = activeScene.number;
    setGeneratingSceneId(targetSceneId);
    try {
      const blueprint = await generateSceneFromBriefWithGemini(
        project,
        activeScene,
        trimmedBrief
      );
      onUpdateScene(targetSceneId, (prev) =>
        applyGeneratedSceneBlueprint(project, prev, blueprint, trimmedBrief)
      );
      const summaryText =
        blueprint.summaryEs?.trim() ||
        `Escena ${String(targetSceneNumber).padStart(2, '0')} y su Director de animación regenerados.`;
      setLastRegenSummary({ sceneId: targetSceneId, summaryEs: summaryText });
      onNotify?.(
        'success',
        `Escena ${String(targetSceneNumber).padStart(2, '0')} y su Director de animación actualizados.`
      );
    } catch (err) {
      onNotify?.(
        'error',
        err instanceof Error
          ? err.message
          : 'No se pudo generar la escena con Gemini. Intenta de nuevo.'
      );
    } finally {
      setGeneratingSceneId(null);
    }
  };

  return (
    <div className="flex flex-1 min-h-0 overflow-hidden">
      {/* Main Scene Editor */}
      <div className="flex-1 overflow-y-auto p-5 lg:p-7">
        <div className="max-w-4xl mx-auto space-y-7">
          {/* Scene Strip */}
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {project.productionType === 'ambiance' &&
                !project.scenes.some((s) => s.number === 0) &&
                onUpdateProject && (
                  <button
                    type="button"
                    onClick={() => {
                      const activeRefs = project.references.filter((r) => !r.archived);
                      const primaryRef =
                        activeRefs.find(
                          (r) => r.category === 'atmosphere' || r.category === 'master'
                        ) ??
                        activeRefs[0] ??
                        null;
                      const sceneZero = createAmbianceReferenceSceneZero({
                        primaryReference: primaryRef,
                        aspectRatio: activeScene.aspectRatio,
                        projectDescription: project.description || project.creativeConcept,
                      });
                      onUpdateProject((prev) => ({
                        ...prev,
                        scenes: renumberProjectScenes([sceneZero, ...prev.scenes], 'ambiance'),
                        updatedAt: Date.now(),
                      }));
                      onSelectScene(sceneZero.id);
                      onNotify?.(
                        'success',
                        'Escena 00 (Imagen de referencia original) añadida al inicio del proyecto Ambiance.'
                      );
                    }}
                    title="Agregar Escena 00 con la imagen de referencia original del proyecto Ambiance"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0F1B24] hover:bg-[#152532] border border-dashed border-[#38BDF8]/50 text-[12px] text-[#7DD3FC] whitespace-nowrap shrink-0 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#38BDF8]" />
                    <span className="font-mono">00</span>
                    <span>Ref original</span>
                  </button>
                )}
              {project.scenes.map((scene) => {
                const isSelected = scene.id === activeScene.id;
                const isAmbianceSceneZero =
                  project.productionType === 'ambiance' && scene.number === 0;
                return (
                  <button
                    key={scene.id}
                    type="button"
                    onClick={() => onSelectScene(scene.id)}
                    className={`px-3 py-1.5 rounded-lg text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 border ${
                      isSelected
                        ? isAmbianceSceneZero
                          ? 'bg-[#13202B] border-[#38BDF8]/65 text-[#F4F5F7]'
                          : 'bg-[#1E2229] border-[#E5A93C]/60 text-[#F4F5F7]'
                        : isAmbianceSceneZero
                          ? 'bg-[#101820] border-[#38BDF8]/25 text-[#9DD6F5] hover:text-white'
                          : 'bg-[#121418] border-white/[0.07] text-[#9AA2AE] hover:text-white'
                    }`}
                  >
                    <span
                      className={`font-mono tabular-nums mr-1.5 ${
                        isAmbianceSceneZero ? 'text-[#38BDF8]' : 'text-[#E5A93C]'
                      }`}
                    >
                      {String(scene.number).padStart(2, '0')}
                    </span>
                    <span>{scene.name || 'Sin título'}</span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={onAddScene}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#14171C] hover:bg-[#1D2129] border border-dashed border-white/[0.15] text-[12px] text-[#C8CDD5] whitespace-nowrap shrink-0 transition-colors"
              >
                <Plus className="w-3.5 h-3.5 text-[#E5A93C]" />
                <span>Escena</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onDuplicateScene(activeScene.id)}
                title="Duplicar escena"
                className="p-2 rounded-lg bg-[#14171C] hover:bg-[#1C2028] border border-white/[0.08] text-[#9AA2AE] hover:text-white transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              {project.scenes.length > 1 && (
                <button
                  type="button"
                  onClick={() => onDeleteScene(activeScene.id)}
                  title="Eliminar escena"
                  className="p-2 rounded-lg bg-[#14171C] hover:bg-[#261619] border border-white/[0.08] text-[#9AA2AE] hover:text-[#F87171] transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {project.productionType === 'tech_vehicle' &&
            onChangeTechVehicleSubtype &&
            onApplyTechVehicleMasterTemplate &&
            onSyncTechVehicleStoryboardContinuity && (
              <TechVehicleControlStrip
                project={project}
                onChangeSubtype={onChangeTechVehicleSubtype}
                onApplyMasterTemplate={onApplyTechVehicleMasterTemplate}
                onSyncStoryboardContinuity={onSyncTechVehicleStoryboardContinuity}
                onResetFromScratch={onResetTechVehicleFromScratch}
              />
            )}

          {/* Automated Pre-Generation Visual Continuity Auditing Module */}
          <PreGenerationContinuityAuditPanel
            project={project}
            activeScene={activeScene}
            onUpdateScene={onUpdateScene}
            onSelectScene={onSelectScene}
            onNotify={onNotify}
            compactDefault
          />

          {/* Directed Per-Scene AI Generation Box */}
          <section className="rounded-xl bg-[#111318] border border-white/[0.09] p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-display text-[14px] font-semibold text-[#F4F5F7] flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#E5A93C] shrink-0" />
                  <span>
                    Indicación para generar Escena {String(activeScene.number).padStart(2, '0')}
                  </span>
                </h2>
                <p className="text-[12px] text-[#8E96A4] mt-0.5">
                  Describe cómo quieres esta escena: rellena automáticamente todos los campos de abajo y sincroniza su{' '}
                  <span className="text-[#C8CDD5]">Director de animación</span> usando tu comentario, el ADN visual y{' '}
                  {effectiveGenRefs.length > 0
                    ? `${effectiveGenRefs.length} ${effectiveGenRefs.length === 1 ? 'imagen de referencia' : 'imágenes de referencia'} (${effectiveGenRefs.map((r) => r.name).join(', ')})`
                    : 'la estética del proyecto'}
                  .
                </p>
              </div>
              <span className="font-mono text-[11px] text-[#9AA2AE] shrink-0">
                {project.productionType === 'ambiance'
                  ? (() => {
                      const slot = getAmbianceTemplateSlot(activeScene.number);
                      return slot
                        ? `${slot.actEs} · ${slot.shortLabelEs}`
                        : 'Ambiance · Expansión ADN';
                    })()
                  : project.productionType === 'tech_vehicle'
                    ? (() => {
                        const slot = getTechVehicleTemplateSlot(
                          activeScene.number,
                          project.vehicleSubtype
                        );
                        return slot
                          ? `${slot.actEs} · ${slot.shortLabelEs}`
                          : 'Hi-Tech × Sony · 9:16 · Sin audio';
                      })()
                    : 'Modo Narración continua'}
              </span>
            </div>

            <textarea
              id={`scene-brief-${activeScene.id}`}
              rows={2}
              value={customBriefValue}
              disabled={Boolean(generatingSceneId)}
              onChange={(e) => updateField('customDirectionBrief', e.target.value)}
              placeholder={
                project.productionType === 'ambiance'
                  ? getAmbianceTemplateSlot(activeScene.number)?.directorBriefEs ??
                    'Describe el nuevo paisaje, ángulo o detalle sensorial adaptado a tu temática (cyberpunk, sacro, playa, bosque, arquitectura...)…'
                  : project.productionType === 'tech_vehicle'
                    ? getTechVehicleTemplateSlot(
                        activeScene.number,
                        project.vehicleSubtype
                      )?.directorBriefEs ??
                      'Describe el ángulo hiperrealista del vehículo y qué detalle del producto Sony quieres integrar (carenado, consola, rueda aero, controles táctiles)…'
                    : 'Ej. Plano contrapicado del protagonista cruzando el arco de piedra mientras el polvo dorado cae desde lo alto, cámara avanzando lento…'
              }
              className="w-full rounded-lg bg-[#161920] border border-white/[0.1] px-3.5 py-2.5 text-[13px] text-[#ECEEF2] placeholder:text-[#5E6673] focus:outline-none focus:border-[#E5A93C] resize-y disabled:opacity-60"
            />

            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={Boolean(generatingSceneId) || !customBriefValue.trim()}
                  onClick={() => void handleGenerateSceneFromBrief()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E5A93C] hover:bg-[#EEB752] text-[#0B0C0E] text-[13px] font-semibold transition-colors disabled:opacity-50 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C]"
                >
                  {isGeneratingThisScene ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  ) : (
                    <Sparkles className="w-4 h-4 shrink-0" />
                  )}
                  <span>
                    {isGeneratingThisScene
                      ? 'Generando escena y animación…'
                      : 'Generar escena y animación'}
                  </span>
                </button>

                <VoiceDictationButton
                  compact
                  disabled={Boolean(generatingSceneId)}
                  label="Dictar"
                  onNotify={(type, msg) => onNotify?.(type, msg)}
                  onTranscript={(text) =>
                    updateField(
                      'customDirectionBrief',
                      customBriefValue.trim() ? `${customBriefValue.trim()} ${text}` : text
                    )
                  }
                />
              </div>

              {lastRegenSummary && lastRegenSummary.sceneId === activeScene.id && (
                <div className="flex flex-wrap items-center gap-3 text-[12px]">
                  <span className="text-[#34D399] truncate max-w-[300px]">
                    {lastRegenSummary.summaryEs}
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('animation_director')}
                    className="inline-flex items-center gap-1 text-[#F4C874] hover:text-white font-medium whitespace-nowrap transition-colors"
                  >
                    <Film className="w-3.5 h-3.5" />
                    <span>Ver animación</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('prompt_builder')}
                    className="inline-flex items-center gap-1 text-[#C8CDD5] hover:text-white font-medium whitespace-nowrap transition-colors"
                  >
                    <TerminalSquare className="w-3.5 h-3.5" />
                    <span>Ver prompt</span>
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Block 1: Narrative & Action */}
          <section className="space-y-4">
            <h2 className="font-display text-[15px] font-semibold text-[#F4F5F7]">
              01. Identidad narrativa y puesta en escena
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-[120px_1fr] gap-4">
              <div>
                <label className="block text-[12px] text-[#9AA2AE] mb-1.5">
                  Número
                </label>
                <input
                  type="number"
                  min={project.productionType === 'ambiance' ? 0 : 1}
                  value={activeScene.number}
                  onChange={(e) => {
                    const minNum = project.productionType === 'ambiance' ? 0 : 1;
                    const parsed = Number(e.target.value);
                    updateField(
                      'number',
                      Number.isFinite(parsed) ? Math.max(minNum, Math.floor(parsed)) : minNum
                    );
                  }}
                  className="w-full font-mono tabular-nums rounded-lg bg-[#12151A] border border-white/[0.1] px-3 py-2 text-[13px] text-[#ECEEF2] focus:outline-none focus:border-[#E5A93C]"
                />
              </div>
              <div>
                <label className="block text-[12px] text-[#9AA2AE] mb-1.5">
                  Nombre de la escena
                </label>
                <input
                  type="text"
                  value={activeScene.name}
                  onChange={(e) => updateField('name', e.target.value)}
                  placeholder="Ej. Plano de apertura en el umbral..."
                  className="w-full rounded-lg bg-[#12151A] border border-white/[0.1] px-3 py-2 text-[13px] text-[#ECEEF2] placeholder:text-[#555D68] focus:outline-none focus:border-[#E5A93C]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[12px] text-[#9AA2AE] mb-1.5">
                Descripción narrativa
              </label>
              <textarea
                rows={3}
                value={activeScene.narrativeDescription}
                onChange={(e) => updateField('narrativeDescription', e.target.value)}
                placeholder="Qué ocurre dramáticamente en este plano y qué función cumple dentro del Short..."
                className="w-full rounded-lg bg-[#12151A] border border-white/[0.1] px-3 py-2 text-[13px] text-[#ECEEF2] placeholder:text-[#555D68] focus:outline-none focus:border-[#E5A93C] resize-y"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] text-[#9AA2AE] mb-1.5">
                  Personajes involucrados
                </label>
                <textarea
                  rows={2}
                  value={activeScene.charactersInvolved}
                  onChange={(e) => updateField('charactersInvolved', e.target.value)}
                  placeholder="Quién aparece en cuadro, posición, vestuario visible..."
                  className="w-full rounded-lg bg-[#12151A] border border-white/[0.1] px-3 py-2 text-[13px] text-[#ECEEF2] placeholder:text-[#555D68] focus:outline-none focus:border-[#E5A93C] resize-y"
                />
              </div>
              <div>
                <label className="block text-[12px] text-[#9AA2AE] mb-1.5">
                  Locación y entorno
                </label>
                <textarea
                  rows={2}
                  value={activeScene.locationAndEnvironment}
                  onChange={(e) => updateField('locationAndEnvironment', e.target.value)}
                  placeholder="Escenario concreto, arquitectura, clima, primer plano y fondo..."
                  className="w-full rounded-lg bg-[#12151A] border border-white/[0.1] px-3 py-2 text-[13px] text-[#ECEEF2] placeholder:text-[#555D68] focus:outline-none focus:border-[#E5A93C] resize-y"
                />
              </div>
            </div>

            <div>
              <label className="block text-[12px] text-[#9AA2AE] mb-1.5">
                Acción del sujeto
              </label>
              <textarea
                rows={2}
                value={activeScene.subjectAction}
                onChange={(e) => updateField('subjectAction', e.target.value)}
                placeholder="Postura, gesto, mirada, interacción con objetos..."
                className="w-full rounded-lg bg-[#12151A] border border-white/[0.1] px-3 py-2 text-[13px] text-[#ECEEF2] placeholder:text-[#555D68] focus:outline-none focus:border-[#E5A93C] resize-y"
              />
            </div>

            {/* Progressive-Disclosure Universal Subject Classification (APE 1.3.0) */}
            <div className="rounded-xl bg-[#111318] border border-white/[0.08] overflow-hidden">
              <button
                type="button"
                onClick={() => setSubjectSectionOpen((prev) => !prev)}
                aria-expanded={subjectSectionOpen}
                className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.02] transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[12.5px] font-semibold text-[#F4F5F7]">
                      Clasificación universal de sujeto
                    </span>
                    <span className="font-mono text-[11px] text-[#E5A93C]">
                      {SUBJECT_CATEGORY_OPTIONS.find((o) => o.id === subjectProfile.primaryCategory)?.labelEs ??
                        subjectProfile.primaryCategory}
                      {subjectProfile.isManualOverride ? ' · Manual' : ' · Auto'}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#7D8590] truncate mt-0.5">
                    {subjectProfile.diagnosticEs}
                  </div>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-[#8D96A3] shrink-0 transition-transform duration-150 ${
                    subjectSectionOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {subjectSectionOpen && (
                <div className="px-4 pb-3.5 pt-3 border-t border-white/[0.07] bg-[#0E1015] space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor={`subject-cat-${activeScene.id}`}
                        className="block text-[11.5px] text-[#9AA2AE] mb-1"
                      >
                        Categoría de sujeto (opcional, anula detección automática)
                      </label>
                      <select
                        id={`subject-cat-${activeScene.id}`}
                        value={
                          activeScene.subjectClassification?.mode === 'manual' &&
                          activeScene.subjectClassification.primaryCategory
                            ? activeScene.subjectClassification.primaryCategory
                            : 'auto'
                        }
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === 'auto') {
                            updateField('subjectClassification', undefined);
                          } else {
                            updateField('subjectClassification', {
                              mode: 'manual',
                              primaryCategory: val as SubjectCategoryId,
                              customLabel: activeScene.subjectClassification?.customLabel ?? '',
                            });
                          }
                        }}
                        className="w-full rounded-lg bg-[#14171D] border border-white/[0.1] px-2.5 py-1.5 text-[12px] text-[#ECEEF2] focus:outline-none focus:border-[#E5A93C]"
                      >
                        <option value="auto">
                          Automático (detectado:{' '}
                          {SUBJECT_CATEGORY_OPTIONS.find((o) => o.id === subjectProfile.primaryCategory)?.labelEs ??
                            subjectProfile.primaryCategory}
                          )
                        </option>
                        {SUBJECT_CATEGORY_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.labelEs}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor={`subject-custom-${activeScene.id}`}
                        className="block text-[11.5px] text-[#9AA2AE] mb-1"
                      >
                        Etiqueta descriptiva personalizada (opcional)
                      </label>
                      <input
                        id={`subject-custom-${activeScene.id}`}
                        type="text"
                        value={activeScene.subjectClassification?.customLabel ?? ''}
                        onChange={(e) =>
                          updateField('subjectClassification', {
                            mode: activeScene.subjectClassification?.mode ?? 'auto',
                            primaryCategory: activeScene.subjectClassification?.primaryCategory,
                            customLabel: e.target.value,
                          })
                        }
                        placeholder="Ej. Robot repartidor de chasis desgastado..."
                        className="w-full rounded-lg bg-[#14171D] border border-white/[0.1] px-2.5 py-1.5 text-[12px] text-[#ECEEF2] placeholder:text-[#555D68] focus:outline-none focus:border-[#E5A93C]"
                      />
                    </div>
                  </div>
                  <p className="text-[11px] text-[#7D8590] leading-snug">
                    Adapta la terminología de encuadre, visibilidad contextual y continuidad de animación sin imponer anatomía biológica a robots, animales, vehículos, productos o arquitectura.
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* Block 2: Camera & Cinematography */}
          <section className="space-y-4 pt-5 border-t border-white/[0.08]">
            <h2 className="font-display text-[15px] font-semibold text-[#F4F5F7]">
              02. Cámara, óptica y dirección fotográfica
            </h2>

            {/* Shot Size Segmented Selector */}
            <div>
              <label className="block text-[12px] text-[#9AA2AE] mb-2">
                Tamaño de plano (de primerísimo primer plano a gran plano general)
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-1.5">
                {SHOT_SIZE_OPTIONS.map((opt) => {
                  const selected = activeScene.shotSize === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateField('shotSize', opt.id as ShotSizeId)}
                      title={opt.label}
                      className={`px-2 py-2 rounded-lg border text-center transition-colors ${
                        selected
                          ? 'bg-[#E5A93C]/15 border-[#E5A93C]/60 text-[#F4C874]'
                          : 'bg-[#12151A] border-white/[0.08] text-[#9AA2AE] hover:text-white'
                      }`}
                    >
                      <div className="font-mono text-[12px] font-semibold">{opt.shortCode}</div>
                      <div className="text-[10px] truncate mt-0.5 opacity-80">
                        {opt.label.split(' (')[0]}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-[12px] text-[#9AA2AE] mb-1.5">
                  Ángulo de cámara
                </label>
                <input
                  list="camera-angle-presets"
                  value={activeScene.cameraAngle}
                  onChange={(e) => updateField('cameraAngle', e.target.value)}
                  placeholder="Selecciona o escribe..."
                  className="w-full rounded-lg bg-[#12151A] border border-white/[0.1] px-3 py-2 text-[13px] text-[#ECEEF2] focus:outline-none focus:border-[#E5A93C]"
                />
                <datalist id="camera-angle-presets">
                  {CAMERA_ANGLE_PRESETS.map((p) => (
                    <option key={p.label} value={p.label} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-[12px] text-[#9AA2AE] mb-1.5">
                  Distancia focal
                </label>
                <input
                  list="focal-length-presets"
                  value={activeScene.focalLength}
                  onChange={(e) => updateField('focalLength', e.target.value)}
                  placeholder="Ej. 35mm, 50mm, 85mm..."
                  className="w-full rounded-lg bg-[#12151A] border border-white/[0.1] px-3 py-2 text-[13px] text-[#ECEEF2] focus:outline-none focus:border-[#E5A93C]"
                />
                <datalist id="focal-length-presets">
                  {FOCAL_LENGTH_PRESETS.map((p) => (
                    <option key={p.label} value={p.label} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-[12px] text-[#9AA2AE] mb-1.5">
                  Profundidad de campo
                </label>
                <input
                  list="dof-presets"
                  value={activeScene.depthOfField}
                  onChange={(e) => updateField('depthOfField', e.target.value)}
                  placeholder="Ej. f/2.0 reducida..."
                  className="w-full rounded-lg bg-[#12151A] border border-white/[0.1] px-3 py-2 text-[13px] text-[#ECEEF2] focus:outline-none focus:border-[#E5A93C]"
                />
                <datalist id="dof-presets">
                  {DEPTH_OF_FIELD_PRESETS.map((p) => (
                    <option key={p.label} value={p.label} />
                  ))}
                </datalist>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] text-[#9AA2AE] mb-1.5">
                  Composición y encuadre
                </label>
                <textarea
                  rows={2}
                  value={activeScene.composition}
                  onChange={(e) => updateField('composition', e.target.value)}
                  placeholder="Líneas guía, tercios, espacio negativo vertical 9:16..."
                  className="w-full rounded-lg bg-[#12151A] border border-white/[0.1] px-3 py-2 text-[13px] text-[#ECEEF2] placeholder:text-[#555D68] focus:outline-none focus:border-[#E5A93C] resize-y"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="text-[12px] text-[#9AA2AE]">
                    Iluminación de la escena
                  </label>
                  {lightingLocked && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#E5A93C]">
                      <Lock className="w-3 h-3" />
                      <span>ADN lumínico bloqueado</span>
                    </span>
                  )}
                </div>
                <textarea
                  rows={2}
                  value={activeScene.lighting}
                  onChange={(e) => updateField('lighting', e.target.value)}
                  placeholder={
                    lightingLocked
                      ? 'Matiz local compatible con la luz maestra bloqueada del ADN visual...'
                      : 'Dirección de luz, focos prácticos, temperatura de color...'
                  }
                  className="w-full rounded-lg bg-[#12151A] border border-white/[0.1] px-3 py-2 text-[13px] text-[#ECEEF2] placeholder:text-[#555D68] focus:outline-none focus:border-[#E5A93C] resize-y"
                />
              </div>
            </div>

            {/* Collapsible Framing Lock & Composition Control */}
            <div className="rounded-xl bg-[#111318] border border-white/[0.08] overflow-hidden">
              <button
                type="button"
                onClick={() => setFramingSectionOpen((prev) => !prev)}
                aria-expanded={framingSectionOpen}
                className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-white/[0.02] transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Crop className="w-4 h-4 text-[#E5A93C] shrink-0" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[13px] font-semibold text-[#F4F5F7]">
                        Control de encuadre
                      </span>
                      <span
                        className={`font-mono text-[11px] ${
                          framingControl.enabled ? 'text-[#E5A93C]' : 'text-[#7D8590]'
                        }`}
                      >
                        {framingControl.enabled
                          ? `Bloqueo activo · ${framingSpec.shotCode}`
                          : `Bloqueo desactivado · ${framingSpec.shotCode}`}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#7D8590] truncate mt-0.5">
                      {framingSpec.contextLabelEs} · Escala: {framingSpec.subjectScaleLabelEs} · Fondo: {framingSpec.backgroundVisibilityLabelEs}
                    </div>
                  </div>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-[#8D96A3] shrink-0 transition-transform duration-150 ${
                    framingSectionOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {framingSectionOpen && (
                <div className="px-4 pb-4 pt-3.5 border-t border-white/[0.07] bg-[#0E1015] space-y-4">
                  {/* Top Row: Framing Lock Toggle + Reset */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={framingControl.enabled}
                        aria-label="Activar o desactivar bloqueo de encuadre"
                        onClick={() =>
                          updateFramingControl({ enabled: !framingControl.enabled })
                        }
                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors border ${
                          framingControl.enabled
                            ? 'bg-[#E5A93C]/25 border-[#E5A93C]'
                            : 'bg-[#181B22] border-white/[0.15]'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 rounded-full transition-transform ${
                            framingControl.enabled
                              ? 'translate-x-4 bg-[#E5A93C]'
                              : 'translate-x-0.5 bg-[#7D8590]'
                          }`}
                        />
                      </button>
                      <div>
                        <div className="text-[12.5px] font-medium text-[#ECEEF2]">
                          Bloqueo de encuadre{' '}
                          <span
                            className={`text-[11px] font-normal ml-1 ${
                              framingControl.enabled ? 'text-[#E5A93C]' : 'text-[#7D8590]'
                            }`}
                          >
                            ({framingControl.enabled ? 'Activado' : 'Desactivado'})
                          </span>
                        </div>
                        <p className="text-[11px] text-[#7D8590] leading-snug">
                          Impone los límites del tamaño de plano sobre la composición original de las referencias.
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={resetFramingControl}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#161920] hover:bg-[#1E222B] border border-white/[0.09] text-[11.5px] text-[#C8CDD5] hover:text-white transition-colors whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-[#E5A93C]" />
                      <span>Restablecer valores automáticos</span>
                    </button>
                  </div>

                  {/* Automatically Generated Framing Definition */}
                  <div
                    className={`rounded-lg border p-3.5 space-y-2.5 transition-opacity ${
                      framingControl.enabled
                        ? 'bg-[#13161C] border-white/[0.08]'
                        : 'bg-[#111318] border-white/[0.05] opacity-70'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11.5px] font-semibold text-[#ECEEF2]">
                        Definición automática de encuadre — {framingSpec.shotLabelEs}
                      </span>
                      <span className="font-mono text-[11px] text-[#8D96A3]">
                        Contexto: {framingSpec.contextLabelEs}
                      </span>
                    </div>
                    <p className="text-[12px] text-[#C8CDD5] leading-relaxed">
                      {framingSpec.summaryEs}
                    </p>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 pt-2 border-t border-white/[0.06] text-[11.5px]">
                      <div>
                        <dt className="text-[#7D8590]">Límites del plano</dt>
                        <dd className="text-[#D4D8E0] mt-0.5 leading-snug">
                          {framingSpec.boundariesEs}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#7D8590]">Elementos visibles</dt>
                        <dd className="text-[#D4D8E0] mt-0.5 leading-snug">
                          {framingSpec.visibleRegionsEs}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#7D8590]">Fuera de cuadro (excluido)</dt>
                        <dd className="text-[#D4D8E0] mt-0.5 leading-snug">
                          {framingSpec.excludedRegionsEs}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#7D8590]">Escala y fondo resueltos</dt>
                        <dd className="text-[#D4D8E0] mt-0.5 leading-snug">
                          Escala: {framingSpec.subjectScaleLabelEs} · Fondo: {framingSpec.backgroundVisibilityLabelEs}
                        </dd>
                      </div>
                    </dl>
                    {!framingControl.enabled && (
                      <p className="text-[11px] text-[#9AA2AE] pt-1 border-t border-white/[0.06]">
                        Bloqueo desactivado: el prompt no impondrá restricciones obligatorias de encuadre hasta que vuelvas a activarlo.
                      </p>
                    )}
                  </div>

                  {/* Optional Subject Scale & Background Visibility */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div>
                      <div className="text-[12px] text-[#9AA2AE] mb-1.5">
                        Escala del sujeto
                      </div>
                      <div
                        className="grid grid-cols-2 sm:grid-cols-5 gap-1.5"
                        role="group"
                        aria-label="Escala del sujeto en el encuadre"
                      >
                        {FRAMING_SUBJECT_SCALE_OPTIONS.map((opt) => {
                          const active = framingControl.subjectScale === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() =>
                                updateFramingControl({
                                  subjectScale: opt.id as FramingSubjectScale,
                                })
                              }
                              className={`px-2 py-1.5 rounded-lg text-[11px] font-medium border transition-colors text-center truncate ${
                                active
                                  ? 'bg-[#E5A93C]/15 border-[#E5A93C]/65 text-[#F4C874]'
                                  : 'bg-[#14171D] border-white/[0.08] text-[#9AA2AE] hover:text-white'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <div className="text-[12px] text-[#9AA2AE] mb-1.5">
                        Visibilidad del fondo
                      </div>
                      <div
                        className="grid grid-cols-2 sm:grid-cols-4 gap-1.5"
                        role="group"
                        aria-label="Visibilidad del fondo en el encuadre"
                      >
                        {FRAMING_BACKGROUND_VISIBILITY_OPTIONS.map((opt) => {
                          const active = framingControl.backgroundVisibility === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() =>
                                updateFramingControl({
                                  backgroundVisibility:
                                    opt.id as FramingBackgroundVisibility,
                                })
                              }
                              className={`px-2 py-1.5 rounded-lg text-[11px] font-medium border transition-colors text-center truncate ${
                                active
                                  ? 'bg-[#E5A93C]/15 border-[#E5A93C]/65 text-[#F4C874]'
                                  : 'bg-[#14171D] border-white/[0.08] text-[#9AA2AE] hover:text-white'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Optional Explicit Subject Scale Percentage Target (Image Generation — APE 1.2.2) */}
                  <div className="rounded-lg bg-[#13161C] border border-white/[0.07] p-3 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor={`framing-scale-pct-${activeScene.id}`}
                        className="text-[12px] font-medium text-[#ECEEF2]"
                      >
                        Altura aproximada del sujeto (% del cuadro, opcional)
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          id={`framing-scale-pct-${activeScene.id}`}
                          type="number"
                          min={1}
                          max={100}
                          placeholder="Ej. 8"
                          value={
                            framingControl.subjectScalePercent !== null &&
                            framingControl.subjectScalePercent !== undefined
                              ? framingControl.subjectScalePercent
                              : ''
                          }
                          onChange={(e) => {
                            const raw = e.target.value.trim();
                            if (!raw) {
                              updateFramingControl({ subjectScalePercent: null });
                              return;
                            }
                            const parsed = Math.round(Number(raw));
                            if (Number.isFinite(parsed)) {
                              updateFramingControl({
                                subjectScalePercent: Math.max(1, Math.min(100, parsed)),
                              });
                            }
                          }}
                          className="w-20 font-mono text-[12px] tabular-nums text-center rounded-lg bg-[#0E1015] border border-white/[0.12] px-2 py-1 text-[#ECEEF2] placeholder:text-[#555D68] focus:outline-none focus:border-[#E5A93C]"
                        />
                        <span className="font-mono text-[12px] text-[#9AA2AE]">%</span>
                        {framingControl.subjectScalePercent !== null &&
                          framingControl.subjectScalePercent !== undefined && (
                            <button
                              type="button"
                              onClick={() => updateFramingControl({ subjectScalePercent: null })}
                              className="text-[11px] text-[#8D96A3] hover:text-white underline"
                            >
                              Quitar
                            </button>
                          )}
                      </div>
                    </div>
                    <p className="text-[11px] text-[#7D8590] leading-snug">
                      Si defines un porcentaje explícito (p. ej. 8% en EWS), prevalece sobre la escala genérica del plano en la generación de imagen fija. Es un objetivo orientativo para modelos externos y nunca se impone sobre un fotograma clave aprobado en animación.
                    </p>
                  </div>

                  {/* Progressive-Disclosure Extended Framing Authority Controls (APE 1.3.0) */}
                  <div className="rounded-lg bg-[#12151B] border border-white/[0.07] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setAdvancedFramingOpen((prev) => !prev)}
                      aria-expanded={advancedFramingOpen}
                      className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-white/[0.02] transition-colors"
                    >
                      <span className="text-[11.5px] font-medium text-[#D4D8E0]">
                        Controles avanzados de encuadre (corte inferior, posición, headroom, espacio negativo)
                      </span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-[#8D96A3] shrink-0 transition-transform duration-150 ${
                          advancedFramingOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {advancedFramingOpen && (
                      <div className="px-3 pb-3 pt-2.5 border-t border-white/[0.06] space-y-3">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div>
                            <label
                              htmlFor={`framing-scale-mode-${activeScene.id}`}
                              className="block text-[11px] text-[#9AA2AE] mb-1"
                            >
                              Modo de escala del sujeto
                            </label>
                            <select
                              id={`framing-scale-mode-${activeScene.id}`}
                              value={framingControl.scaleMode ?? 'automatic'}
                              onChange={(e) => {
                                const nextMode = e.target.value as FramingScaleMode;
                                updateFramingControl({
                                  scaleMode: nextMode,
                                  ...(nextMode === 'unspecified'
                                    ? { subjectScalePercent: null }
                                    : {}),
                                });
                              }}
                              className="w-full rounded-lg bg-[#0E1015] border border-white/[0.1] px-2.5 py-1.5 text-[12px] text-[#ECEEF2] focus:outline-none focus:border-[#E5A93C]"
                            >
                              {FRAMING_SCALE_MODE_OPTIONS.map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label
                              htmlFor={`framing-lower-crop-${activeScene.id}`}
                              className="block text-[11px] text-[#9AA2AE] mb-1"
                            >
                              Límite de corte inferior (independiente del tamaño de plano)
                            </label>
                            <input
                              id={`framing-lower-crop-${activeScene.id}`}
                              list={`framing-lower-crop-presets-${activeScene.id}`}
                              type="text"
                              value={framingControl.lowerCropBoundary ?? ''}
                              onChange={(e) =>
                                updateFramingControl({ lowerCropBoundary: e.target.value })
                              }
                              placeholder="Ej. Crop at waist / mid-torso, below shoulders..."
                              className="w-full rounded-lg bg-[#0E1015] border border-white/[0.1] px-2.5 py-1.5 text-[12px] text-[#ECEEF2] placeholder:text-[#555D68] focus:outline-none focus:border-[#E5A93C]"
                            />
                            <datalist id={`framing-lower-crop-presets-${activeScene.id}`}>
                              {FRAMING_LOWER_CROP_PRESETS.map((preset) => (
                                <option key={preset} value={preset} />
                              ))}
                            </datalist>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          <div>
                            <label
                              htmlFor={`framing-pos-${activeScene.id}`}
                              className="block text-[11px] text-[#9AA2AE] mb-1"
                            >
                              Posición en cuadro
                            </label>
                            <select
                              id={`framing-pos-${activeScene.id}`}
                              value={framingControl.subjectPosition ?? 'automatic'}
                              onChange={(e) =>
                                updateFramingControl({
                                  subjectPosition: e.target.value as FramingSubjectPosition,
                                })
                              }
                              className="w-full rounded-lg bg-[#0E1015] border border-white/[0.1] px-2.5 py-1.5 text-[12px] text-[#ECEEF2] focus:outline-none focus:border-[#E5A93C]"
                            >
                              {FRAMING_SUBJECT_POSITION_OPTIONS.map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label
                              htmlFor={`framing-headroom-${activeScene.id}`}
                              className="block text-[11px] text-[#9AA2AE] mb-1"
                            >
                              Headroom / margen superior
                            </label>
                            <select
                              id={`framing-headroom-${activeScene.id}`}
                              value={framingControl.headroom ?? 'automatic'}
                              onChange={(e) =>
                                updateFramingControl({
                                  headroom: e.target.value as FramingHeadroomId,
                                })
                              }
                              className="w-full rounded-lg bg-[#0E1015] border border-white/[0.1] px-2.5 py-1.5 text-[12px] text-[#ECEEF2] focus:outline-none focus:border-[#E5A93C]"
                            >
                              {FRAMING_HEADROOM_OPTIONS.map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label
                              htmlFor={`framing-negspace-${activeScene.id}`}
                              className="block text-[11px] text-[#9AA2AE] mb-1"
                            >
                              Espacio negativo
                            </label>
                            <select
                              id={`framing-negspace-${activeScene.id}`}
                              value={framingControl.negativeSpace ?? 'automatic'}
                              onChange={(e) =>
                                updateFramingControl({
                                  negativeSpace: e.target.value as FramingNegativeSpaceId,
                                })
                              }
                              className="w-full rounded-lg bg-[#0E1015] border border-white/[0.1] px-2.5 py-1.5 text-[12px] text-[#ECEEF2] focus:outline-none focus:border-[#E5A93C]"
                            >
                              {FRAMING_NEGATIVE_SPACE_OPTIONS.map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Scene-Specific Editable Framing Instructions */}
                  <div>
                    <label
                      htmlFor={`framing-inst-${activeScene.id}`}
                      className="block text-[12px] text-[#9AA2AE] mb-1.5"
                    >
                      Instrucciones específicas de encuadre (opcional)
                    </label>
                    <textarea
                      id={`framing-inst-${activeScene.id}`}
                      rows={2}
                      value={framingControl.customInstructions}
                      onChange={(e) =>
                        updateFramingControl({ customInstructions: e.target.value })
                      }
                      placeholder="Ej. Cortar justo debajo de los hombros, el sujeto principal ocupa el tercio superior, mantener el fondo desenfocado y mínimo..."
                      className="w-full rounded-lg bg-[#14171D] border border-white/[0.1] px-3 py-2 text-[12.5px] text-[#ECEEF2] placeholder:text-[#555D68] focus:outline-none focus:border-[#E5A93C] resize-y"
                    />
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Block 3: Visual References Selection & Scene-Specific Reference Controls */}
          <section className="space-y-3.5 pt-5 border-t border-white/[0.08]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-[15px] font-semibold text-[#F4F5F7]">
                  03. Referencias visuales seleccionadas para esta escena
                </h2>
                <p className="text-[12px] text-[#7D8590] mt-0.5">
                  Activa las imágenes necesarias y ajusta su función, prioridad e instrucciones solo para esta escena sin alterar la biblioteca global.
                </p>
              </div>
              <select
                value={refFilterCategory}
                onChange={(e) =>
                  setRefFilterCategory(e.target.value as ReferenceCategoryId | 'all')
                }
                className="rounded-lg bg-[#12151A] border border-white/[0.1] px-2.5 py-1.5 text-[12px] text-[#ECEEF2] focus:outline-none focus:border-[#E5A93C]"
              >
                <option value="all">Todas las categorías ({activeAvailableRefs.length})</option>
                {REFERENCE_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            {/* APE 1.3.1 Collapsible Reference Intelligence, Morphological Continuity & Non-Destructive Crop Preparation */}
            <ReferenceIntelligencePanel
              project={project}
              activeScene={activeScene}
              onUpdateScene={onUpdateScene}
              onUpdateProject={onUpdateProject}
              onNotify={onNotify}
            />

            {project.references.length === 0 ? (
              <div className="rounded-xl bg-[#111317] border border-white/[0.08] p-5 flex items-center justify-between gap-4">
                <span className="text-[13px] text-[#9AA2AE]">
                  Aún no has cargado imágenes en la Biblioteca visual.
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('references')}
                  className="px-3 py-1.5 rounded-lg bg-[#1A1E26] hover:bg-[#222731] text-[12px] text-[#ECEEF2] whitespace-nowrap"
                >
                  Ir a Biblioteca visual
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 items-start gap-3.5">
                {visibleReferences.map((ref) => {
                  const selected = activeScene.selectedReferenceIds.includes(ref.id);
                  const globalRoleMeta = REFERENCE_ROLE_OPTIONS.find((r) => r.id === ref.role);
                  const control = resolveSceneReferenceControl(activeScene, ref);
                  const sceneRoleMeta = getSceneReferenceRoleMeta(control.role);
                  const priorityMeta = getSceneReferencePriorityMeta(control.priority);
                  const orderNum = uploadOrderMap.get(ref.id);
                  const isExpanded = selected && !!expandedRefIds[ref.id];
                  const hasCustomInstructions = control.instructions.trim().length > 0;

                  return (
                    <div
                      key={ref.id}
                      className={`rounded-lg overflow-hidden border transition-colors ${
                        selected
                          ? 'bg-[#15181E] border-[#E5A93C]/70'
                          : 'bg-[#111317] border-white/[0.08] hover:border-white/[0.18] opacity-80 hover:opacity-100'
                      }`}
                    >
                      {/* Selectable Thumbnail & Header */}
                      <button
                        type="button"
                        onClick={() => toggleReference(ref.id)}
                        className="w-full text-left block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#E5A93C]"
                      >
                        <div className="relative aspect-[4/3] bg-[#0B0C0E]">
                          <ResilientImage
                            src={ref.dataUrl}
                            alt={ref.name}
                            className="w-full h-full object-cover"
                          />
                          {selected && orderNum !== undefined && (
                            <>
                              <div className="absolute inset-x-0 top-0 h-11 bg-gradient-to-b from-black/75 to-transparent pointer-events-none" />
                              <span className="absolute top-2 left-2.5 font-mono text-[11px] font-semibold tabular-nums text-[#F4C874]">
                                Ref #{orderNum}
                              </span>
                              <div className="absolute top-2 right-2 w-5 h-5 rounded-md bg-[#E5A93C] text-[#0B0C0E] flex items-center justify-center">
                                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                              </div>
                            </>
                          )}
                        </div>
                        <div className="px-3 py-2.5">
                          <div className="text-[12px] font-medium text-[#ECEEF2] truncate">
                            {ref.name}
                          </div>
                          {selected ? (
                            <div className="text-[11px] text-[#9AA2AE] truncate mt-0.5">
                              <span className="text-[#F4C874]">{sceneRoleMeta.label}</span>
                              <span aria-hidden="true"> · </span>
                              <span>Prioridad {priorityMeta.label}</span>
                              {hasCustomInstructions && (
                                <>
                                  <span aria-hidden="true"> · </span>
                                  <span className="text-[#C8CDD5]">Con nota</span>
                                </>
                              )}
                            </div>
                          ) : (
                            <div className="text-[11px] text-[#7D8590] truncate mt-0.5">
                              {globalRoleMeta?.label}
                            </div>
                          )}
                        </div>
                      </button>

                      {/* Collapsible Scene-Specific Reference Controls (only on selected cards) */}
                      {selected && (
                        <div className="border-t border-white/[0.07]">
                          <button
                            type="button"
                            onClick={() => toggleCardControls(ref.id)}
                            aria-expanded={isExpanded}
                            className="w-full px-3 py-2 flex items-center justify-between gap-2 text-[11px] font-medium text-[#C8CDD5] hover:text-white hover:bg-white/[0.03] transition-colors"
                          >
                            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                              <SlidersHorizontal className="w-3.5 h-3.5 text-[#E5A93C]" />
                              <span>
                                {isExpanded ? 'Ocultar control de referencia' : 'Control de referencia'}
                              </span>
                            </span>
                            <ChevronDown
                              className={`w-3.5 h-3.5 text-[#7D8590] transition-transform duration-150 ${
                                isExpanded ? 'rotate-180' : ''
                              }`}
                            />
                          </button>

                          {isExpanded && (
                            <div className="px-3 pb-3 pt-2 space-y-3 bg-[#101217] border-t border-white/[0.06]">
                              {/* 1. Función de referencia */}
                              <div>
                                <label
                                  htmlFor={`ref-role-${activeScene.id}-${ref.id}`}
                                  className="block text-[11px] text-[#9AA2AE] mb-1"
                                >
                                  Función de referencia
                                </label>
                                <select
                                  id={`ref-role-${activeScene.id}-${ref.id}`}
                                  value={control.role}
                                  onChange={(e) =>
                                    handleRoleChange(
                                      ref,
                                      e.target.value as SceneReferenceRole
                                    )
                                  }
                                  className="w-full rounded-md bg-[#161920] border border-white/[0.1] px-2.5 py-1.5 text-[12px] text-[#ECEEF2] focus:outline-none focus:border-[#E5A93C]"
                                >
                                  {SCENE_REFERENCE_ROLE_OPTIONS.map((opt) => (
                                    <option key={opt.id} value={opt.id}>
                                      {opt.label}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              {/* 2. Prioridad */}
                              <div>
                                <div className="text-[11px] text-[#9AA2AE] mb-1">
                                  Prioridad
                                </div>
                                <div
                                  className="grid grid-cols-3 gap-1"
                                  role="group"
                                  aria-label={`Prioridad para ${ref.name}`}
                                >
                                  {SCENE_REFERENCE_PRIORITY_OPTIONS.map((pOpt) => {
                                    const activePriority = control.priority === pOpt.id;
                                    return (
                                      <button
                                        key={pOpt.id}
                                        type="button"
                                        onClick={() =>
                                          updateReferenceControl(ref, {
                                            priority: pOpt.id as SceneReferencePriority,
                                          })
                                        }
                                        className={`py-1.5 px-2 rounded-md text-[11px] font-medium border transition-colors whitespace-nowrap ${
                                          activePriority
                                            ? 'bg-[#E5A93C]/15 border-[#E5A93C]/65 text-[#F4C874]'
                                            : 'bg-[#161920] border-white/[0.08] text-[#9AA2AE] hover:text-white'
                                        }`}
                                      >
                                        {pOpt.label}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>

                              {/* 3. Instrucciones específicas */}
                              <div>
                                <div className="flex items-center justify-between gap-2 mb-1">
                                  <label
                                    htmlFor={`ref-inst-${activeScene.id}-${ref.id}`}
                                    className="text-[11px] text-[#9AA2AE]"
                                  >
                                    Instrucciones específicas
                                  </label>
                                  {control.role === 'visual_continuity' &&
                                    control.instructions.trim() !==
                                      VISUAL_CONTINUITY_DEFAULT_INSTRUCTION && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateReferenceControl(ref, {
                                            instructions:
                                              VISUAL_CONTINUITY_DEFAULT_INSTRUCTION,
                                          })
                                        }
                                        className="inline-flex items-center gap-1 text-[10px] text-[#E5A93C] hover:text-[#F4C874] transition-colors whitespace-nowrap"
                                      >
                                        <RotateCcw className="w-2.5 h-2.5" />
                                        <span>Sugerencia</span>
                                      </button>
                                    )}
                                </div>
                                <textarea
                                  id={`ref-inst-${activeScene.id}-${ref.id}`}
                                  rows={3}
                                  value={control.instructions}
                                  onChange={(e) =>
                                    updateReferenceControl(ref, {
                                      instructions: e.target.value,
                                    })
                                  }
                                  placeholder="Indica qué conservar, adaptar o ignorar en esta escena (en inglés o español)..."
                                  className="w-full rounded-md bg-[#161920] border border-white/[0.1] px-2.5 py-1.5 text-[11.5px] leading-snug text-[#ECEEF2] placeholder:text-[#58606B] focus:outline-none focus:border-[#E5A93C] resize-y"
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Block 4: Technical Delivery & Negative Instructions */}
          <section className="space-y-4 pt-5 border-t border-white/[0.08]">
            <h2 className="font-display text-[15px] font-semibold text-[#F4F5F7]">
              04. Parámetros técnicos e instrucciones negativas
            </h2>

            <div>
              <label className="block text-[12px] text-[#9AA2AE] mb-1.5">
                Instrucciones negativas específicas de la escena
              </label>
              <textarea
                rows={2}
                value={activeScene.negativeInstructions}
                onChange={(e) => updateField('negativeInstructions', e.target.value)}
                placeholder="Elementos a evitar estrictamente en esta toma..."
                className="w-full rounded-lg bg-[#12151A] border border-white/[0.1] px-3 py-2 text-[13px] text-[#ECEEF2] placeholder:text-[#555D68] focus:outline-none focus:border-[#E5A93C] resize-y"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Aspect Ratio */}
              <div>
                <label className="block text-[12px] text-[#9AA2AE] mb-1.5">
                  Relación de aspecto
                </label>
                <select
                  value={activeScene.aspectRatio}
                  onChange={(e) =>
                    updateField('aspectRatio', e.target.value as AspectRatioId)
                  }
                  className="w-full rounded-lg bg-[#12151A] border border-white/[0.1] px-3 py-2 text-[13px] text-[#ECEEF2] focus:outline-none focus:border-[#E5A93C]"
                >
                  {ASPECT_RATIO_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label} — {opt.note}
                    </option>
                  ))}
                </select>
              </div>

              {/* Resolution */}
              <div>
                <label className="block text-[12px] text-[#9AA2AE] mb-1.5">
                  Resolución objetivo
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {RESOLUTION_OPTIONS.map((res) => (
                    <button
                      key={res}
                      type="button"
                      onClick={() => updateField('resolution', res as ResolutionId)}
                      className={`py-2 rounded-lg font-mono text-[12px] font-medium border transition-colors ${
                        activeScene.resolution === res
                          ? 'bg-[#E5A93C]/15 border-[#E5A93C]/60 text-[#F4C874]'
                          : 'bg-[#12151A] border-white/[0.08] text-[#9AA2AE] hover:text-white'
                      }`}
                    >
                      {res}
                    </button>
                  ))}
                </div>
              </div>

              {/* Optional Seed Field (disabled unless model officially supports it) */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label htmlFor="scene-seed-input" className="text-[12px] text-[#9AA2AE]">
                    Seed (opcional)
                  </label>
                  <span className="text-[11px] text-[#7D8590]">
                    {modelSpec.supportsSeed ? 'Soportado' : 'No soportado'}
                  </span>
                </div>
                <input
                  id="scene-seed-input"
                  type="text"
                  disabled={!modelSpec.supportsSeed}
                  value={activeScene.seed}
                  onChange={(e) => updateField('seed', e.target.value)}
                  placeholder={
                    modelSpec.supportsSeed
                      ? 'Ej. 48151623'
                      : 'Deshabilitado para Nano Banana Pro'
                  }
                  className="w-full font-mono text-[12px] rounded-lg bg-[#0D0F12] border border-white/[0.07] px-3 py-2 text-[#9AA2AE] placeholder:text-[#555D68] disabled:opacity-55 disabled:cursor-not-allowed focus:outline-none focus:border-[#E5A93C]"
                />
                <p className="text-[11px] text-[#6D7580] mt-1 leading-snug">
                  {modelSpec.notes}
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Contextual Right Inspector */}
      <InspectorPanel
        open={inspectorOpen}
        onClose={onCloseInspector}
        title="Resumen técnico"
      >
          <div>
            <h3 className="font-display text-[14px] font-semibold text-[#F4F5F7]">
              Resumen técnico de escena
            </h3>
            <p className="text-[12px] text-[#7D8590] mt-0.5">
              Escena {String(activeScene.number).padStart(2, '0')} · {activeScene.status === 'approved' ? 'Aprobada' : 'Borrador'}
            </p>
          </div>

          <dl className="space-y-2.5 text-[12px] border-t border-white/[0.08] pt-4">
            <div className="flex justify-between gap-2">
              <dt className="text-[#7D8590]">Modelo destino</dt>
              <dd className="text-[#ECEEF2] font-medium">{modelSpec.name}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#7D8590]">Formato</dt>
              <dd className="font-mono tabular-nums text-[#ECEEF2]">
                {activeScene.aspectRatio} · {activeScene.resolution}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#7D8590]">Plano</dt>
              <dd className="text-[#ECEEF2]">
                {framingSpec.shotCode}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#7D8590]">Bloqueo de encuadre</dt>
              <dd
                className={
                  framingControl.enabled
                    ? 'text-[#E5A93C] font-medium'
                    : 'text-[#7D8590]'
                }
              >
                {framingControl.enabled ? 'Activo' : 'Desactivado'}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#7D8590]">Duración</dt>
              <dd className="font-mono tabular-nums text-[#ECEEF2]">
                {activeScene.durationSeconds}s
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#7D8590]">Referencias activas</dt>
              <dd className="font-mono tabular-nums text-[#E5A93C]">
                {displayOrderedRefs.length}
              </dd>
            </div>
          </dl>

          {/* Active References Preview (1:1 synced with Reference First upload order) */}
          <div className="pt-4 border-t border-white/[0.08] space-y-2">
            <div className="text-[12px] font-medium text-[#C8CDD5]">
              Orden de carga ({displayOrderedRefs.length})
            </div>
            {displayOrderedRefs.length === 0 ? (
              <p className="text-[12px] text-[#7D8590]">
                Ninguna referencia seleccionada para esta escena.
              </p>
            ) : (
              <div className="space-y-2">
                {displayOrderedRefs.map(({ ref, orderNumber, roleLabelEs, priorityLabelEs }) => (
                  <div
                    key={ref.id}
                    title={`#${String(orderNumber).padStart(2, '0')} ${ref.name}`}
                    className="flex items-center gap-2.5 p-2 rounded-lg bg-[#15181D] border border-white/[0.06]"
                  >
                    <span className="font-mono text-[11px] tabular-nums text-[#E5A93C] w-6 shrink-0">
                      #{String(orderNumber).padStart(2, '0')}
                    </span>
                    <ResilientImage
                      src={ref.dataUrl}
                      alt={ref.name}
                      className="w-9 h-9 rounded object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[12px] text-[#ECEEF2] truncate">{ref.name}</div>
                      <div className="text-[11px] text-[#8D96A3] truncate">
                        {roleLabelEs} · {priorityLabelEs}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Direct Next Steps */}
          <div className="pt-4 border-t border-white/[0.08] space-y-2">
            <button
              type="button"
              title="Ir al Constructor de prompts para compilar y copiar el prompt de imagen fija"
              onClick={() => onNavigate('prompt_builder')}
              className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-[#E5A93C] hover:bg-[#EEB752] text-[#0B0C0E] text-[12px] font-semibold transition-colors"
            >
              <TerminalSquare className="w-3.5 h-3.5" />
              <span>Abrir Constructor de prompts</span>
            </button>
            <button
              type="button"
              title="Ir al Director de animación para generar el prompt de video para Google Flow / Veo"
              onClick={() => onNavigate('animation_director')}
              className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-[#181B21] hover:bg-[#20242C] border border-white/[0.09] text-[12px] text-[#ECEEF2] transition-colors"
            >
              <Film className="w-3.5 h-3.5 text-[#9AA2AE]" />
              <span>Ir a Director de animación</span>
            </button>
          </div>
      </InspectorPanel>
    </div>
  );
};
