import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckSquare,
  Copy,
  Download,
  Expand,
  FolderArchive,
  Lock,
  RefreshCw,
  Sparkles,
  Square,
  Upload,
} from 'lucide-react';
import { getAmbianceTemplateSlot } from '../data/ambianceTemplate';
import {
  getTechVehicleTemplateSlot,
  isTechVehicleHeroReference,
} from '../data/techVehicleTemplate';
import {
  getSceneReferencePriorityMeta,
  getSceneReferenceRoleMeta,
  REFERENCE_CATEGORIES,
  resolveAdaptivePromptConfig,
  resolveAutomaticFramingDefinition,
  resolveSceneReferenceControl,
  VISUAL_DNA_FIELDS,
} from '../data/catalogs';
import { runAdaptivePromptEngine } from '../services/adaptivePromptEngine';
import {
  getModelSpec,
  getOrderedSceneReferences,
} from '../services/promptEngine';
import {
  downloadReferencesZip,
  downloadSingleReference,
  readFileAsDataUrl,
} from '../services/storage';
import {
  AdaptivePromptConfig,
  ConflictResolutionChoice,
  Project,
  Scene,
  SceneImageVersion,
  TechVehicleSubtype,
} from '../types/project';
import { AdaptivePromptEnginePanel } from './AdaptivePromptEnginePanel';
import { LightboxImage } from './ImageLightbox';
import { InspectorPanel } from './InspectorPanel';
import { PreGenerationContinuityAuditPanel } from './PreGenerationContinuityAuditPanel';
import { ResilientImage } from './ResilientImage';
import { TechVehicleControlStrip } from './TechVehicleControlStrip';
import { evaluateSceneVisualContinuity } from '../services/continuityChecker';

interface PromptBuilderViewProps {
  project: Project;
  activeScene: Scene | null;
  inspectorOpen: boolean;
  onCloseInspector: () => void;
  onUpdateScene: (sceneId: string, updater: (scene: Scene) => Scene) => void;
  onSelectScene?: (sceneId: string) => void;
  onLockTechVehicleHero?: (scene: Scene, version: SceneImageVersion) => void;
  onUploadAndLockTechVehicleHero?: (
    scene: Scene,
    payload: { dataUrl: string; fileName: string }
  ) => void;
  onChangeTechVehicleSubtype?: (subtype: TechVehicleSubtype) => void;
  onApplyTechVehicleMasterTemplate?: (subtype: TechVehicleSubtype) => void;
  onSyncTechVehicleStoryboardContinuity?: () => void;
  onResetTechVehicleFromScratch?: (subtype: TechVehicleSubtype) => void;
  onOpenLightbox: (img: LightboxImage) => void;
  onNotify: (type: 'success' | 'info' | 'warning' | 'error', message: string) => void;
}

export const PromptBuilderView: React.FC<PromptBuilderViewProps> = ({
  project,
  activeScene,
  inspectorOpen,
  onCloseInspector,
  onUpdateScene,
  onSelectScene,
  onLockTechVehicleHero,
  onUploadAndLockTechVehicleHero,
  onChangeTechVehicleSubtype,
  onApplyTechVehicleMasterTemplate,
  onSyncTechVehicleStoryboardContinuity,
  onResetTechVehicleFromScratch,
  onOpenLightbox,
  onNotify,
}) => {
  const [copied, setCopied] = useState(false);
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [checkedUploadIds, setCheckedUploadIds] = useState<Record<string, boolean>>({});
  const heroUploadInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setCheckedUploadIds({});
    setCopied(false);
  }, [activeScene?.id]);

  const deferredProject = useDeferredValue(project);
  const deferredActiveScene = useDeferredValue(activeScene);

  // Phase 3 single clean engine: always compile in Reference First mode
  const apeResult = useMemo(
    () =>
      deferredActiveScene
        ? runAdaptivePromptEngine(deferredProject, deferredActiveScene, {
            promptMode: 'reference_first',
          })
        : null,
    [deferredProject, deferredActiveScene]
  );

  if (!activeScene || !apeResult) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 text-[#9AA2AE] text-[14px]">
        Crea o selecciona una escena para construir su prompt en inglés.
      </div>
    );
  }

  const orderedRefs = getOrderedSceneReferences(project, activeScene);
  const modelSpec = getModelSpec(activeScene.targetModelId);
  const lockedFields = VISUAL_DNA_FIELDS.filter((f) => project.lockedDna[f.key]);
  const framingSpec = resolveAutomaticFramingDefinition(activeScene, project);

  const refIntel = apeResult.diagnostics.referenceIntelligence;
  const projectRefMap = new Map(project.references.map((r) => [r.id, r]));

  // Sync checklist & ZIP 1:1 with the final ordered Reference First manifest (#01 characters -> #02+ master)
  const manifestEntries =
    refIntel && refIntel.manifest.length > 0
      ? refIntel.manifest
          .map((item) => {
            const ref = projectRefMap.get(item.refId);
            if (!ref) return null;
            const controlLookup =
              item.originalRefId && !activeScene.referenceControls?.[ref.id]
                ? { ...ref, id: item.originalRefId }
                : ref;
            return {
              manifestItem: item,
              ref,
              control: resolveSceneReferenceControl(activeScene, controlLookup),
            };
          })
          .filter((x): x is NonNullable<typeof x> => x !== null)
      : orderedRefs.map((ref, idx) => {
          const control = resolveSceneReferenceControl(activeScene, ref);
          const roleMeta = getSceneReferenceRoleMeta(control.role);
          const prioMeta = getSceneReferencePriorityMeta(control.priority);
          return {
            manifestItem: {
              orderNumber: idx + 1,
              refId: ref.id,
              isPreparedDerived: Boolean(ref.derivedFromReferenceId),
              refName: ref.name,
              fileName: ref.fileName,
              dataUrl: ref.dataUrl,
              role: control.role,
              roleLabelEs: roleMeta.label,
              roleEnglish: roleMeta.englishLabel,
              priority: control.priority,
              priorityLabelEs: prioMeta.label,
              classification: 'supporting' as const,
              classificationLabelEs: 'De apoyo',
              sourceFramingTag: ref.sourceFramingTag ?? ('unspecified' as const),
              reasonEs: '',
            },
            ref,
            control,
          };
        });

  const manifestRefs = manifestEntries.map((e) => e.ref);

  const isApprovedPreserved =
    activeScene.status === 'approved' &&
    Boolean(activeScene.generatedPrompt?.trim());

  const currentPromptText =
    (activeScene.isPromptManuallyEdited && activeScene.generatedPrompt) ||
    isApprovedPreserved
      ? activeScene.generatedPrompt
      : apeResult.optimizedPrompt;

  const handleUpdateApeConfig = (patch: Partial<AdaptivePromptConfig>) => {
    onUpdateScene(activeScene.id, (prev) => {
      const current = resolveAdaptivePromptConfig(prev);
      return {
        ...prev,
        adaptivePrompt: {
          ...current,
          ...patch,
          promptMode: 'reference_first',
        },
      };
    });
  };

  const handleResolveConflict = (
    conflictId: string,
    choice: ConflictResolutionChoice
  ) => {
    onUpdateScene(activeScene.id, (prev) => {
      const current = resolveAdaptivePromptConfig(prev);
      return {
        ...prev,
        adaptivePrompt: {
          ...current,
          promptMode: 'reference_first',
          conflictResolutions: {
            ...(current.conflictResolutions ?? {}),
            [conflictId]: choice,
          },
        },
      };
    });
  };

  const handleGeneratePrompt = () => {
    const preAudit = evaluateSceneVisualContinuity(project, activeScene);
    const freshPrompt = runAdaptivePromptEngine(project, activeScene, {
      promptMode: 'reference_first',
    }).optimizedPrompt;
    onUpdateScene(activeScene.id, (prev) => ({
      ...prev,
      adaptivePrompt: {
        ...resolveAdaptivePromptConfig(prev),
        promptMode: 'reference_first',
      },
      generatedPrompt: freshPrompt,
      isPromptManuallyEdited: false,
    }));
    if (preAudit.criticalCount > 0) {
      onNotify(
        'warning',
        `Prompt generado con ${preAudit.criticalCount} advertencia(s) crítica(s) de continuidad visual. Revisa la auditoría previa.`
      );
    } else {
      onNotify(
        'success',
        `Prompt generado en modo Reference First (${apeResult.diagnostics.modelProfileLabel}).`
      );
    }
  };

  const handlePromptChange = (text: string) => {
    onUpdateScene(activeScene.id, (prev) => ({
      ...prev,
      generatedPrompt: text,
      isPromptManuallyEdited: true,
    }));
  };

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(currentPromptText);
      setCopied(true);
      onNotify('success', 'Prompt copiado al portapapeles.');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify('error', 'No se pudo copiar automáticamente; selecciona el texto manualmente.');
    }
  };

  const handleDownloadAllZip = async () => {
    if (manifestRefs.length === 0) return;
    setDownloadingZip(true);
    try {
      await downloadReferencesZip(
        project.name,
        activeScene.number,
        activeScene.name || 'escena',
        manifestRefs,
        activeScene
      );
      onNotify(
        'success',
        `Paquete ZIP descargado con ${manifestRefs.length} referencia(s) en el orden del manifiesto.`
      );
    } catch {
      onNotify('error', 'Error al empaquetar las referencias del manifiesto.');
    } finally {
      setDownloadingZip(false);
    }
  };

  const toggleChecklistItem = (refId: string) => {
    setCheckedUploadIds((prev) => ({ ...prev, [refId]: !prev[refId] }));
  };

  const wordCount = currentPromptText.trim()
    ? currentPromptText.trim().split(/\s+/).length
    : 0;

  return (
    <div className="flex flex-1 min-h-0 overflow-hidden">
      {/* Main Prompt Workspace */}
      <div className="flex-1 overflow-y-auto p-5 lg:p-7">
        <div className="max-w-4xl mx-auto space-y-5">
          {/* Header & Primary Controls */}
          <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-white/[0.08]">
            <div>
              <h2 className="font-display text-[21px] font-semibold text-[#F4F5F7]">
                Prompt de escena — {apeResult.diagnostics.modelProfileLabel}
              </h2>
              <p className="text-[13px] text-[#9AA2AE] mt-1">
                Escena {String(activeScene.number).padStart(2, '0')} · {activeScene.name || 'Sin título'} · {manifestRefs.length} referencia{manifestRefs.length === 1 ? '' : 's'} activa{manifestRefs.length === 1 ? '' : 's'}
                {project.productionType === 'ambiance'
                  ? (() => {
                      const slot = getAmbianceTemplateSlot(activeScene.number);
                      return slot ? ` · Plantilla Ambiance: ${slot.shortLabelEs}` : ' · Modo Ambiance';
                    })()
                  : project.productionType === 'tech_vehicle'
                    ? (() => {
                        const slot = getTechVehicleTemplateSlot(
                          activeScene.number,
                          project.vehicleSubtype
                        );
                        return slot
                          ? ` · Hi-Tech × Sony: ${slot.shortLabelEs} (9:16 Hiperrealista)`
                          : ' · Modo Hi-Tech × Sony (9:16 Hiperrealista)';
                      })()
                    : ''}
              </p>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <button
                type="button"
                title="Regenerar el prompt con la configuración actual de la escena"
                onClick={handleGeneratePrompt}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E5A93C] hover:bg-[#EEB752] text-[#0B0C0E] text-[13px] font-semibold transition-colors whitespace-nowrap"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Generar prompt</span>
              </button>
              <button
                type="button"
                title="Copiar el prompt al portapapeles"
                onClick={handleCopyPrompt}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#16191E] hover:bg-[#1E222A] border border-white/[0.1] text-[13px] text-[#ECEEF2] transition-colors whitespace-nowrap"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-[#34D399]" />
                    <span>Copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-[#9AA2AE]" />
                    <span>Copiar prompt</span>
                  </>
                )}
              </button>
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

          {/* 1-Click Tech Vehicle Hero 9:16 Lock Bar (Scene 01 only) */}
          {project.productionType === 'tech_vehicle' &&
            activeScene.number === 1 &&
            (onLockTechVehicleHero || onUploadAndLockTechVehicleHero) && (() => {
              const activeHeroVer =
                activeScene.versions.find((v) => v.id === activeScene.activeVersionId) ??
                activeScene.versions[activeScene.versions.length - 1] ??
                null;
              const followupScenes = project.scenes.filter((s) => s.number >= 2);
              const existingHeroRef = project.references.find(
                (r) => !r.archived && isTechVehicleHeroReference(r)
              );
              const lockedFollowupCount = existingHeroRef
                ? followupScenes.filter((s) =>
                    s.selectedReferenceIds.includes(existingHeroRef.id)
                  ).length
                : 0;
              const isAllLocked =
                followupScenes.length > 0 && lockedFollowupCount === followupScenes.length;

              return (
                <div className="rounded-xl border border-[#34D399]/30 bg-[#34D399]/[0.06] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                  <input
                    ref={heroUploadInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      if (!file.type.startsWith('image/')) {
                        onNotify('warning', 'Sube una imagen válida (PNG, JPG o WebP).');
                        return;
                      }
                      const { dataUrl } = await readFileAsDataUrl(file);
                      onUploadAndLockTechVehicleHero?.(activeScene, {
                        dataUrl,
                        fileName: file.name,
                      });
                    }}
                  />
                  <div className="flex items-center gap-3 min-w-0">
                    {activeHeroVer ? (
                      <div className="w-11 h-16 rounded-md overflow-hidden border border-[#34D399]/40 bg-[#0B0C0E] shrink-0">
                        <ResilientImage
                          src={activeHeroVer.dataUrl}
                          alt="Hero 9:16 Escena 01"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-[#34D399]/15 border border-[#34D399]/30 flex items-center justify-center shrink-0">
                        <Sparkles className="w-4 h-4 text-[#34D399]" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[12.5px] font-semibold text-[#A7F3D0]">
                          Ancla Hero 9:16 para Escenas 02–{String(Math.max(8, project.scenes.length)).padStart(2, '0')}
                        </span>
                        {isAllLocked && (
                          <span className="text-[10.5px] font-mono px-1.5 py-0.5 rounded bg-[#34D399]/15 text-[#34D399] border border-[#34D399]/30">
                            Fijado ({lockedFollowupCount}/{followupScenes.length})
                          </span>
                        )}
                      </div>
                      <p className="text-[11.5px] text-[#9AA2AE] mt-0.5 leading-relaxed">
                        {activeHeroVer
                          ? 'Reemplaza la foto base del vehículo por este Hero 9:16 ya fusionado en todas las escenas siguientes (manteniendo el producto Sony).'
                          : 'Cuando generes tu imagen Hero 9:16 de la Escena 01, súbela aquí para fijarla automáticamente en las Escenas 02–08.'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    {activeHeroVer && onLockTechVehicleHero ? (
                      <>
                        <button
                          type="button"
                          onClick={() => onLockTechVehicleHero(activeScene, activeHeroVer)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#34D399] hover:bg-[#4ADE80] text-[#08120E] text-[12px] font-semibold transition-colors whitespace-nowrap"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>
                            {isAllLocked
                              ? 'Re-fijar Hero en Escenas 02–08'
                              : 'Fijar Escena 01 como Hero para Escenas 02–08'}
                          </span>
                        </button>
                        {onUploadAndLockTechVehicleHero && (
                          <button
                            type="button"
                            onClick={() => heroUploadInputRef.current?.click()}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#16191E] hover:bg-[#1E222A] border border-white/[0.1] text-[12px] text-[#ECEEF2] transition-colors whitespace-nowrap"
                          >
                            <Upload className="w-3.5 h-3.5 text-[#34D399]" />
                            <span>Subir nuevo Hero</span>
                          </button>
                        )}
                      </>
                    ) : (
                      onUploadAndLockTechVehicleHero && (
                        <button
                          type="button"
                          onClick={() => heroUploadInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#34D399] hover:bg-[#4ADE80] text-[#08120E] text-[12px] font-semibold transition-colors whitespace-nowrap"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>Subir Hero 9:16 y fijar para Escenas 02–08</span>
                        </button>
                      )
                    )}
                  </div>
                </div>
              );
            })()}

          {/* Automated Pre-Generation Visual Continuity Auditing Module */}
          <PreGenerationContinuityAuditPanel
            project={project}
            activeScene={activeScene}
            onUpdateScene={onUpdateScene}
            onSelectScene={onSelectScene}
            onNotify={onNotify}
          />

          {/* Clean Single-Engine Control Panel */}
          <AdaptivePromptEnginePanel
            result={apeResult}
            isApprovedScenePreserved={isApprovedPreserved}
            onUpdateConfig={handleUpdateApeConfig}
            onResolveConflict={handleResolveConflict}
          />

          {/* Editable Generated Prompt Canvas */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-3 text-[12px]">
              <div className="flex items-center gap-2 text-[#9AA2AE]">
                <span className="font-medium text-[#ECEEF2]">Prompt en inglés (editable)</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{wordCount} palabras</span>
                {activeScene.isPromptManuallyEdited && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#E5A93C]">Editado manualmente</span>
                  </>
                )}
              </div>
              <span className="font-mono text-[11px] text-[#7D8590] tabular-nums">
                <span className={framingSpec.enabled ? 'text-[#E5A93C]' : undefined}>
                  {framingSpec.shotCode}
                </span>
                <span aria-hidden="true"> · </span>
                {activeScene.aspectRatio} · {activeScene.resolution}
              </span>
            </div>

            <textarea
              rows={16}
              value={currentPromptText}
              onChange={(e) => handlePromptChange(e.target.value)}
              spellCheck={false}
              className="w-full rounded-xl bg-[#0F1115] border border-white/[0.1] p-4 font-mono text-[12.5px] leading-relaxed text-[#E5E8EE] focus:outline-none focus:border-[#E5A93C] resize-y"
            />
          </div>

          {/* Locked Visual DNA Summary (only when locked attributes exist) */}
          {lockedFields.length > 0 && (
            <div className="rounded-xl bg-[#111318] border border-white/[0.08] px-4 py-3 flex items-center justify-between gap-3 flex-wrap text-[12px]">
              <div className="flex items-center gap-2 text-[#ECEEF2] min-w-0">
                <Lock className="w-3.5 h-3.5 text-[#E5A93C] shrink-0" />
                <span className="font-medium shrink-0">ADN bloqueado:</span>
                <span className="text-[#9AA2AE] truncate">
                  {lockedFields.map((f) => f.label).join(' · ')}
                </span>
              </div>
              <span className="font-mono text-[11px] tabular-nums text-[#7D8590] shrink-0">
                {lockedFields.length} activo{lockedFields.length === 1 ? '' : 's'}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Contextual Right Panel: Ordered Reference Upload Checklist + Downloads */}
      <InspectorPanel
        open={inspectorOpen}
        onClose={onCloseInspector}
        title="Checklist de referencias"
      >
        <div>
          <h3 className="font-display text-[14px] font-semibold text-[#F4F5F7]">
            Orden de carga de referencias
          </h3>
          <p className="text-[12px] text-[#7D8590] mt-1 leading-relaxed">
            Sube las imágenes en este orden exacto (<span className="font-mono text-[#C8CDD5]">#01</span> personajes primero, <span className="font-mono text-[#C8CDD5]">#02+</span> maestra después) para que coincidan 1:1 con el prompt.
          </p>
        </div>

        {manifestRefs.length > 0 && (
          <button
            type="button"
            disabled={downloadingZip}
            title="Descargar las imágenes de referencia en el orden exacto del manifiesto (#01, #02...)"
            onClick={handleDownloadAllZip}
            className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#181C23] hover:bg-[#212630] border border-white/[0.1] text-[12px] font-medium text-[#ECEEF2] transition-colors disabled:opacity-60"
          >
            <FolderArchive className="w-4 h-4 text-[#E5A93C]" />
            <span>
              {downloadingZip
                ? 'Empaquetando ZIP...'
                : `Descargar referencias (${manifestRefs.length} · .zip)`}
            </span>
          </button>
        )}

        {manifestEntries.length === 0 ? (
          <div className="rounded-lg bg-[#14171C] border border-white/[0.07] p-4 text-[12px] text-[#8D96A3] leading-relaxed">
            Esta escena no tiene imágenes de referencia activas. Selecciónalas en el Director de escenas o en la Biblioteca visual.
          </div>
        ) : (
          <ol className="space-y-2.5">
            {manifestEntries.map(({ manifestItem, ref, control }) => {
              const orderNum = manifestItem.orderNumber;
              const isChecked = !!checkedUploadIds[ref.id];
              const roleMeta = getSceneReferenceRoleMeta(control.role);
              const priorityMeta = getSceneReferencePriorityMeta(control.priority);
              const catMeta = REFERENCE_CATEGORIES.find((c) => c.id === ref.category);
              const customNote = control.instructions.trim();

              return (
                <li
                  key={ref.id}
                  className={`rounded-lg p-2.5 border transition-colors ${
                    isChecked
                      ? 'bg-[#121916] border-[#22C55E]/35'
                      : 'bg-[#14171C] border-white/[0.07]'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <button
                      type="button"
                      title={isChecked ? 'Desmarcar referencia' : 'Marcar como subida al generador'}
                      onClick={() => toggleChecklistItem(ref.id)}
                      aria-label={`Marcar referencia ${orderNum} como cargada`}
                      className="mt-0.5 text-[#9AA2AE] hover:text-white shrink-0"
                    >
                      {isChecked ? (
                        <CheckSquare className="w-4 h-4 text-[#34D399]" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </button>

                    <div
                      onClick={() =>
                        onOpenLightbox({
                          src: ref.dataUrl,
                          title: `Ref #${String(orderNum).padStart(2, '0')} — ${ref.name}`,
                          subtitle: `${catMeta?.label ?? ref.category} · ${roleMeta.label}`,
                          description: customNote || ref.description,
                          onDownload: () => downloadSingleReference(ref, orderNum),
                        })
                      }
                      className="w-12 h-12 rounded-md overflow-hidden bg-[#0B0C0E] shrink-0 cursor-zoom-in border border-white/[0.08]"
                    >
                      <ResilientImage
                        src={ref.dataUrl}
                        alt={ref.name}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-mono text-[11px] tabular-nums font-semibold text-[#E5A93C]">
                            Ref #{String(orderNum).padStart(2, '0')}
                          </span>
                          {manifestItem.isPreparedDerived && (
                            <span className="font-mono text-[9.5px] text-[#34D399] truncate">
                              [Recorte]
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            title="Ampliar imagen"
                            onClick={() =>
                              onOpenLightbox({
                                src: ref.dataUrl,
                                title: `Ref #${String(orderNum).padStart(2, '0')} — ${ref.name}`,
                                subtitle: `${roleMeta.label} · Prioridad ${priorityMeta.label}`,
                                description: customNote || ref.description,
                                onDownload: () => downloadSingleReference(ref, orderNum),
                              })
                            }
                            className="p-1 rounded text-[#7D8590] hover:text-white transition-colors"
                          >
                            <Expand className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            title="Descargar esta imagen"
                            onClick={() => downloadSingleReference(ref, orderNum)}
                            className="p-1 rounded text-[#7D8590] hover:text-[#E5A93C] transition-colors"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="text-[12px] font-medium text-[#ECEEF2] truncate">
                        {ref.name}
                      </div>
                      <div className="text-[11px] text-[#8D96A3] truncate mt-0.5">
                        <span className="text-[#C8CDD5]">{roleMeta.label}</span>
                      </div>
                      {customNote && (
                        <div className="text-[11px] text-[#7D8590] line-clamp-2 mt-1 leading-snug">
                          {customNote}
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        <div className="pt-4 border-t border-white/[0.08] space-y-1 text-[11.5px]">
          <div className="font-medium text-[#C8CDD5]">Motor objetivo</div>
          <div className="text-[#ECEEF2]">{modelSpec.name}</div>
        </div>
      </InspectorPanel>
    </div>
  );
};
