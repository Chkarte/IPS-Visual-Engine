import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Dices,
  Edit3,
  Eye,
  Film,
  Image as ImageIcon,
  Loader2,
  Lock,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import {
  applyTechVehicleFusionProfileToProject,
  applyTechVehicleStudioConfig,
  applyTechVehicleVariationConfig,
  getTechVehicleLibraryReferences,
  replaceTechVehicleSlotReference,
  TECH_VEHICLE_SUBTYPE_OPTIONS,
} from '../data/techVehicleStudioEngine';
import {
  applySonyProductNameToTechVehicleVisualDna,
  resetTechVehicleProjectFromScratch,
  resolveTechVehicleSonyProductName,
} from '../data/techVehicleTemplate';
import {
  buildContextualAnimationPrompt,
  runAdaptivePromptEngine,
} from '../services/adaptivePromptEngine';
import {
  applyAllContinuityQuickFixes,
  evaluateSceneVisualContinuity,
} from '../services/continuityChecker';
import {
  analyzeTechVehicleReferencesWithGemini,
  prepareVisionDataUrl,
} from '../services/geminiClient';
import {
  Project,
  Scene,
  SceneImageVersion,
  TechVehicleArchetype,
  TechVehicleCreationMode,
  TechVehicleSubtype,
  TechVehicleVariationMode,
} from '../types/project';
import { LightboxImageItem } from './ImageLightbox';
import { ResilientImage } from './ResilientImage';

interface TechVehicleStudioWorkspaceProps {
  project: Project;
  activeScene: Scene;
  onSelectScene: (sceneId: string) => void;
  onUpdateProject: (updater: (project: Project) => Project) => void;
  onUpdateScene: (sceneId: string, updater: (scene: Scene) => Scene) => void;
  onApproveAndChainScene: (scene: Scene, version: SceneImageVersion) => void;
  onOpenLightbox: (image: LightboxImageItem) => void;
  onNotify: (type: 'success' | 'info' | 'warning' | 'error', message: string) => void;
}

function getSceneShortChipLabel(scene: Scene, isMoto: boolean): string {
  switch (scene.number) {
    case 1:
      return 'Hero 9:16';
    case 2:
      return 'Frontal';
    case 3:
      return 'Trasera';
    case 4:
      return 'Perfil';
    case 5:
      return 'Motor / Chasis';
    case 6:
      return isMoto ? 'Amortiguador' : 'Volante';
    case 7:
      return 'Cierre';
    default:
      return scene.name.slice(0, 14);
  }
}

export const TechVehicleStudioWorkspace: React.FC<TechVehicleStudioWorkspaceProps> = ({
  project,
  activeScene,
  onSelectScene,
  onUpdateProject,
  onUpdateScene,
  onApproveAndChainScene,
  onOpenLightbox,
  onNotify,
}) => {
  const [renaming, setRenaming] = useState(false);
  const [nameDraft, setNameDraft] = useState(project.name);
  const [syncingDna, setSyncingDna] = useState(false);
  const [uploadingSlot, setUploadingSlot] = useState<'vehicle' | 'product' | 'scene' | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const vehicleInputRef = useRef<HTMLInputElement | null>(null);
  const productInputRef = useRef<HTMLInputElement | null>(null);
  const sceneUploadInputRef = useRef<HTMLInputElement | null>(null);

  const creationMode: TechVehicleCreationMode =
    project.techVehicleCreationMode ?? 'reference_fusion';
  const subtype: TechVehicleSubtype = project.techVehicleSubtype ?? 'motorcycle';
  const variationMode: TechVehicleVariationMode =
    project.techVehicleVariationMode ?? 'subtle_variation';
  const isMoto = subtype === 'motorcycle';
  const canonicalSonyName = resolveTechVehicleSonyProductName(project.name);

  const { activeVehicleRef, productRef, heroRef } = useMemo(
    () => getTechVehicleLibraryReferences(project),
    [project]
  );

  const apeResult = useMemo(
    () =>
      runAdaptivePromptEngine(project, activeScene, {
        promptMode: 'reference_first',
      }),
    [project, activeScene]
  );

  const animResult = useMemo(
    () => buildContextualAnimationPrompt(project, activeScene),
    [project, activeScene]
  );

  const continuityReport = useMemo(
    () => evaluateSceneVisualContinuity(project, activeScene),
    [project, activeScene]
  );

  const approvedVersion = activeScene.activeVersionId
    ? activeScene.versions.find((v) => v.id === activeScene.activeVersionId)
    : activeScene.versions[0];

  const manifestRefs = useMemo(() => {
    const byId = new Map(project.references.map((r) => [r.id, r]));
    return activeScene.selectedReferenceIds
      .map((id) => byId.get(id))
      .filter((r): r is NonNullable<typeof r> => Boolean(r));
  }, [project.references, activeScene.selectedReferenceIds]);

  const handleSaveName = () => {
    const trimmed = nameDraft.trim();
    if (!trimmed) {
      setNameDraft(project.name);
      setRenaming(false);
      return;
    }
    onUpdateProject((prev) => ({
      ...prev,
      name: trimmed,
      visualDna: applySonyProductNameToTechVehicleVisualDna(prev.visualDna, trimmed),
      updatedAt: Date.now(),
    }));
    setRenaming(false);
    onNotify(
      'success',
      `Proyecto renombrado a "${trimmed}". El producto Sony en el ADN y prompts ahora usa "${resolveTechVehicleSonyProductName(trimmed)}".`
    );
  };

  const handleModeChange = (mode: TechVehicleCreationMode) => {
    onUpdateProject((prev) =>
      applyTechVehicleStudioConfig(prev, {
        mode,
        subtype: prev.techVehicleSubtype ?? 'motorcycle',
      })
    );
  };

  const handleSubtypeChange = (nextSubtype: TechVehicleSubtype) => {
    onUpdateProject((prev) =>
      applyTechVehicleStudioConfig(prev, {
        mode: prev.techVehicleCreationMode ?? 'reference_fusion',
        subtype: nextSubtype,
        rerollConcept: prev.techVehicleCreationMode === 'free_concept',
      })
    );
  };

  const handleRerollConcept = () => {
    onUpdateProject((prev) =>
      applyTechVehicleStudioConfig(prev, {
        mode: 'free_concept',
        subtype: prev.techVehicleSubtype ?? 'motorcycle',
        rerollConcept: true,
      })
    );
    onNotify('success', 'Nuevo concepto industrial generado.');
  };

  const handleVariationModeChange = (nextVarMode: TechVehicleVariationMode) => {
    onUpdateProject((prev) =>
      applyTechVehicleVariationConfig(prev, {
        variationMode: nextVarMode,
        rerollVariation: nextVarMode !== 'faithful_morphology',
      })
    );
  };

  const handleUploadSlot = async (
    slot: 'vehicle' | 'product',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingSlot(slot);
    try {
      const dataUrl = await prepareVisionDataUrl(file, 1400, 0.86);
      onUpdateProject((prev) =>
        replaceTechVehicleSlotReference(
          prev,
          slot,
          { dataUrl, fileName: file.name, name: file.name.replace(/\.[^.]+$/, '') },
          { clearOldStoryboardOnVehicleSwap: slot === 'vehicle' }
        )
      );
      onNotify(
        'success',
        slot === 'vehicle'
          ? 'Foto de vehículo cargada. Pulsa "Sincronizar ADN" para analizar geometría y paleta.'
          : 'Foto de producto Sony cargada. Pulsa "Sincronizar ADN" para extraer colores y acabados.'
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'No se pudo procesar la imagen.');
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleClearSlot = (slot: 'vehicle' | 'product') => {
    onUpdateProject((prev) => replaceTechVehicleSlotReference(prev, slot, null));
  };

  const handleSyncVisionDna = async () => {
    if (!activeVehicleRef && !productRef) {
      onNotify('warning', 'Sube al menos una imagen de vehículo o de producto antes de sincronizar.');
      return;
    }
    setSyncingDna(true);
    try {
      const profile = await analyzeTechVehicleReferencesWithGemini({
        vehicleImage: activeVehicleRef
          ? { name: activeVehicleRef.name, dataUrl: activeVehicleRef.dataUrl }
          : null,
        productImage: productRef
          ? { name: productRef.name, dataUrl: productRef.dataUrl }
          : null,
        requestedSubtype:
          subtype === 'random' ? 'auto' : (subtype as TechVehicleArchetype),
      });
      onUpdateProject((prev) => {
        const applied = applyTechVehicleFusionProfileToProject(prev, profile);
        return {
          ...applied,
          visualDna: applySonyProductNameToTechVehicleVisualDna(applied.visualDna, applied.name),
        };
      });
      onNotify(
        'success',
        `ADN sincronizado con Gemini Vision (${profile.productNameEs || canonicalSonyName}).`
      );
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'No se pudo sincronizar el ADN con Gemini.'
      );
    } finally {
      setSyncingDna(false);
    }
  };

  const handleUploadSceneRender = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingSlot('scene');
    try {
      const dataUrl = await prepareVisionDataUrl(file, 1600, 0.88);
      const nextNum = activeScene.versions.length + 1;
      const version: SceneImageVersion = {
        id: `tv_ver_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        label: `v${nextNum}`,
        dataUrl,
        fileName: file.name,
        uploadedAt: Date.now(),
        notes: '',
        promptSnapshot: apeResult.optimizedPrompt,
        referenceIdsSnapshot: activeScene.selectedReferenceIds,
      };
      onApproveAndChainScene(activeScene, version);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'No se pudo cargar la imagen.');
    } finally {
      setUploadingSlot(null);
    }
  };

  const copyText = async (id: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      onNotify('success', `${label} copiado al portapapeles.`);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      onNotify('error', 'No se pudo copiar al portapapeles.');
    }
  };

  const handleCopyAllPrompts = async (kind: 'image' | 'video') => {
    const blocks = project.scenes.map((sc) => {
      const text =
        kind === 'image'
          ? runAdaptivePromptEngine(project, sc, { promptMode: 'reference_first' }).optimizedPrompt
          : buildContextualAnimationPrompt(project, sc).prompt;
      return `=== ESCENA ${String(sc.number).padStart(2, '0')} — ${sc.name} ===\n${text}`;
    });
    await copyText(
      `batch_${kind}`,
      blocks.join('\n\n'),
      kind === 'image'
        ? `Todos los prompts de imagen (${project.scenes.length} escenas)`
        : `Todos los prompts de video (${project.scenes.length} escenas)`
    );
  };

  const handleResetProject = () => {
    onUpdateProject((prev) => resetTechVehicleProjectFromScratch(prev));
    setConfirmReset(false);
    onNotify('info', 'Estudio reiniciado desde cero.');
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
      <input
        ref={vehicleInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void handleUploadSlot('vehicle', e)}
      />
      <input
        ref={productInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void handleUploadSlot('product', e)}
      />
      <input
        ref={sceneUploadInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void handleUploadSceneRender(e)}
      />

      <div className="max-w-6xl mx-auto space-y-6">
        {/* Studio Header with inline rename & reset */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#111317] p-4 sm:p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="min-w-0 w-full md:flex-1 space-y-1.5">
            {renaming ? (
              <div className="flex items-center gap-2 max-w-md">
                <input
                  type="text"
                  autoFocus
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveName();
                    if (e.key === 'Escape') {
                      setNameDraft(project.name);
                      setRenaming(false);
                    }
                  }}
                  className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-[#0B0C0E] border border-[#E5A93C]/60 text-[15px] font-semibold text-[#F4F5F7] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleSaveName}
                  className="p-1.5 rounded-lg bg-[#34D399] text-[#0B0C0E] shrink-0"
                  title="Guardar nombre"
                >
                  <Check className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNameDraft(project.name);
                    setRenaming(false);
                  }}
                  className="p-1.5 rounded-lg bg-white/[0.07] text-[#D1D5DB] shrink-0"
                  title="Cancelar"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <h2 className="text-[17px] sm:text-[18px] font-semibold text-[#F4F5F7] tracking-tight break-words">
                  {project.name}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setNameDraft(project.name);
                    setRenaming(true);
                  }}
                  title="Renombrar proyecto (actualiza el nombre del producto Sony en el ADN)"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-[11px] text-[#9AA2AE] hover:text-[#ECEEF2] transition-colors shrink-0"
                >
                  <Edit3 className="w-3 h-3" />
                  <span>Renombrar</span>
                </button>
              </div>
            )}

            <p className="text-[12px] text-[#9AA2AE] leading-relaxed">
              Producto Sony bloqueado:{' '}
              <span className="font-mono font-semibold text-[#E5A93C]">{canonicalSonyName}</span>{' '}
              · 9:16 vertical · vehículo estacionado · cámara continua · sin audio
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto md:shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyAllPrompts('image')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-[11.5px] text-[#ECEEF2] transition-colors"
            >
              <ClipboardList className="w-3.5 h-3.5 text-[#E5A93C] shrink-0" />
              <span>Copiar {project.scenes.length} imágenes</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCopyAllPrompts('video')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-[11.5px] text-[#ECEEF2] transition-colors"
            >
              <Film className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
              <span>Copiar {project.scenes.length} videos</span>
            </button>

            {confirmReset ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleResetProject}
                  className="px-2.5 py-1.5 rounded-lg bg-red-500/80 hover:bg-red-500 text-white text-[11.5px] font-semibold"
                >
                  Confirmar reinicio
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-2 py-1.5 rounded-lg bg-white/[0.06] text-[11.5px] text-[#D1D5DB]"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                title="Empezar de cero"
                className="p-2 rounded-lg bg-white/[0.04] hover:bg-red-500/15 border border-white/[0.08] text-[#9AA2AE] hover:text-red-300 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Step 1 & 2: Mode + Archetype + References + Vision DNA Sync */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Mode & Archetype Card */}
          <div className="lg:col-span-5 rounded-2xl border border-white/[0.08] bg-[#111317] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#E5A93C]">
                1 · Configuración del vehículo
              </span>
              {creationMode === 'free_concept' && (
                <button
                  type="button"
                  onClick={handleRerollConcept}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#E5A93C]/15 hover:bg-[#E5A93C]/25 text-[#F6C86E] text-[11px] font-medium"
                >
                  <Dices className="w-3.5 h-3.5" />
                  <span>Nuevo concepto</span>
                </button>
              )}
            </div>

            {/* Creation mode toggle */}
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'reference_fusion', label: 'Fusión con Fotos' },
                  { id: 'free_concept', label: 'Concepto Libre' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleModeChange(m.id)}
                  className={`px-3 py-2 rounded-xl border text-[12px] font-medium transition-colors ${
                    creationMode === m.id
                      ? 'bg-[#E5A93C]/15 border-[#E5A93C]/55 text-[#F4F5F7]'
                      : 'bg-[#0C0E11] border-white/[0.08] text-[#9AA2AE] hover:text-[#ECEEF2]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {/* Subtype selector */}
            <div className="space-y-1.5">
              <span className="text-[11.5px] text-[#9AA2AE]">Tipo de vehículo</span>
              <div className="flex flex-wrap gap-1.5">
                {TECH_VEHICLE_SUBTYPE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSubtypeChange(opt.id)}
                    className={`px-2.5 py-1.5 rounded-lg border text-[11.5px] font-medium transition-colors ${
                      subtype === opt.id
                        ? 'bg-white/[0.1] border-[#E5A93C]/55 text-[#F4F5F7]'
                        : 'bg-[#0C0E11] border-white/[0.08] text-[#9AA2AE] hover:text-[#ECEEF2]'
                    }`}
                  >
                    {opt.shortLabelEs}
                  </button>
                ))}
              </div>
            </div>

            {/* Variation mode */}
            <div className="space-y-1.5">
              <span className="text-[11.5px] text-[#9AA2AE]">Fidelidad vs reinterpretación</span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'faithful_morphology', label: 'Fiel' },
                    { id: 'subtle_variation', label: 'Sutil' },
                    { id: 'creative_variation', label: 'Creativa' },
                  ] as const
                ).map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => handleVariationModeChange(v.id)}
                    className={`px-2.5 py-1.5 rounded-lg border text-[11.5px] font-medium transition-colors ${
                      variationMode === v.id
                        ? 'bg-[#38BDF8]/15 border-[#38BDF8]/50 text-[#E0F2FE]'
                        : 'bg-[#0C0E11] border-white/[0.08] text-[#9AA2AE] hover:text-[#ECEEF2]'
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 2-Slot Reference Uploader & Vision DNA Sync */}
          <div className="lg:col-span-7 rounded-2xl border border-white/[0.08] bg-[#111317] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#E5A93C]">
                2 · Referencias base y ADN Vision
              </span>
              <button
                type="button"
                disabled={syncingDna || (!activeVehicleRef && !productRef)}
                onClick={() => void handleSyncVisionDna()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E5A93C] hover:bg-[#EEB752] text-[#0B0C0E] text-[12px] font-semibold disabled:opacity-45 transition-colors"
              >
                {syncingDna ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>{syncingDna ? 'Analizando…' : 'Sincronizar ADN Vision'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Slot A: Vehicle */}
              <div className="rounded-xl border border-white/[0.08] bg-[#0C0E11] p-3 flex items-center gap-3">
                <div className="w-16 h-16 rounded-lg overflow-hidden bg-[#151820] border border-white/[0.08] shrink-0 flex items-center justify-center">
                  {activeVehicleRef ? (
                    <ResilientImage
                      src={activeVehicleRef.dataUrl}
                      alt={activeVehicleRef.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <ImageIcon className="w-5 h-5 text-[#6B7380]" />
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="text-[12px] font-semibold text-[#F4F5F7] truncate">
                    {activeVehicleRef ? activeVehicleRef.name : 'Foto A · Vehículo base'}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={uploadingSlot === 'vehicle'}
                      onClick={() => vehicleInputRef.current?.click()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-[11px] text-[#ECEEF2]"
                    >
                      <Upload className="w-3 h-3" />
                      <span>{activeVehicleRef ? 'Cambiar' : 'Subir'}</span>
                    </button>
                    {activeVehicleRef && (
                      <button
                        type="button"
                        onClick={() => handleClearSlot('vehicle')}
                        className="p-1 rounded-md hover:bg-red-500/15 text-[#7E8794] hover:text-red-300"
                        title="Quitar vehículo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Slot B: Sony Product */}
              <div className="rounded-xl border border-white/[0.08] bg-[#0C0E11] p-3 flex items-center gap-3">
                <div className="w-16 h-16 rounded-lg overflow-hidden bg-[#151820] border border-white/[0.08] shrink-0 flex items-center justify-center">
                  {productRef ? (
                    <ResilientImage
                      src={productRef.dataUrl}
                      alt={productRef.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <ImageIcon className="w-5 h-5 text-[#6B7380]" />
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="text-[12px] font-semibold text-[#F4F5F7] truncate">
                    {productRef ? productRef.name : 'Foto B · Producto Sony'}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={uploadingSlot === 'product'}
                      onClick={() => productInputRef.current?.click()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-[11px] text-[#ECEEF2]"
                    >
                      <Upload className="w-3 h-3" />
                      <span>{productRef ? 'Cambiar' : 'Subir'}</span>
                    </button>
                    {productRef && (
                      <button
                        type="button"
                        onClick={() => handleClearSlot('product')}
                        className="p-1 rounded-md hover:bg-red-500/15 text-[#7E8794] hover:text-red-300"
                        title="Quitar producto"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Active Palette & Fusion Summary */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11.5px] text-[#9AA2AE] min-w-0">
              <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-hidden">
                {project.visualDna.colorPalette.slice(0, 5).map((sw) => (
                  <span
                    key={sw.id}
                    title={`${sw.name} (${sw.hex})`}
                    className="w-4 h-4 rounded-full border border-white/20 shrink-0"
                    style={{ backgroundColor: sw.hex }}
                  />
                ))}
                <span className="ml-1 truncate min-w-0 flex-1">
                  {project.techVehicleFusionProfile?.vehicleSummaryEs ||
                    project.visualDna.materialsAndTextures.slice(0, 80)}
                </span>
              </div>
              {heroRef && (
                <span className="inline-flex items-center gap-1 text-[#34D399] font-medium shrink-0">
                  <Lock className="w-3 h-3" />
                  Hero Esc. 01 fijado
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Step 3: Scene Strip */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#E5A93C]">
              3 · Secuencia de {project.scenes.length} escenas en hangar
            </span>
            <span className="font-mono text-[11.5px] text-[#9AA2AE] tabular-nums shrink-0">
              {project.scenes.filter((s) => s.status === 'approved').length}/{project.scenes.length} aprobadas
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2">
            {project.scenes.map((sc) => {
              const selected = sc.id === activeScene.id;
              const isApproved = sc.status === 'approved';
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => onSelectScene(sc.id)}
                  className={`px-3 py-2.5 rounded-xl border text-left transition-colors ${
                    selected
                      ? 'bg-[#191D25] border-[#E5A93C]/65 text-[#F4F5F7]'
                      : 'bg-[#111317] border-white/[0.07] text-[#9AA2AE] hover:border-white/[0.16] hover:text-[#ECEEF2]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-semibold tabular-nums">
                      {String(sc.number).padStart(2, '0')}
                    </span>
                    {isApproved && <CheckCircle2 className="w-3.5 h-3.5 text-[#34D399]" />}
                  </div>
                  <p className="text-[11.5px] font-medium truncate mt-1">
                    {getSceneShortChipLabel(sc, isMoto)}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Inline Fidelity Strip */}
        <div className="rounded-xl border border-white/[0.08] bg-[#111317] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[12px]">
            {continuityReport.status === 'ready' ? (
              <ShieldCheck className="w-4 h-4 text-[#34D399] shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-[#E5A93C] shrink-0" />
            )}
            <span className="font-mono font-semibold text-[#F4F5F7] tabular-nums">
              Fidelidad {continuityReport.score}%
            </span>
            <span className="text-[#9AA2AE]">{continuityReport.summaryEs}</span>
          </div>
          {continuityReport.issues.some((i) => i.canQuickFix) && (
            <button
              type="button"
              onClick={() => {
                onUpdateScene(activeScene.id, (prev) =>
                  applyAllContinuityQuickFixes(project, prev)
                );
                onNotify('success', 'Fidelidad de la escena optimizada.');
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#E5A93C]/15 hover:bg-[#E5A93C]/25 text-[#F6C86E] text-[11.5px] font-medium"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>Corregir</span>
            </button>
          )}
        </div>

        {/* Step 4: Active Scene Prompts + Flow Manifest + Render Upload */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left 8 cols: Image & Video Prompts */}
          <div className="lg:col-span-8 space-y-4">
            {/* Flow Reference Manifest */}
            <div className="rounded-2xl border border-white/[0.08] bg-[#111317] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[12.5px] font-semibold text-[#F4F5F7]">
                  Referencias a adjuntar en Google Flow (Escena {String(activeScene.number).padStart(2, '0')})
                </h3>
                <span className="font-mono text-[11px] text-[#9AA2AE]">
                  {manifestRefs.length} activa(s)
                </span>
              </div>
              {manifestRefs.length === 0 ? (
                <p className="text-[12px] text-[#7E8794]">
                  Sin referencias adjuntas todavía. Sube Foto A / Foto B arriba o aprueba la Escena 01 para encadenar automáticamente.
                </p>
              ) : (
                <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                  {manifestRefs.map((ref, idx) => (
                    <div
                      key={ref.id}
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#0C0E11] border border-white/[0.08] shrink-0"
                    >
                      <span className="font-mono text-[10.5px] font-semibold text-[#E5A93C]">
                        #{String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="w-8 h-8 rounded-md overflow-hidden border border-white/10">
                        <ResilientImage
                          src={ref.dataUrl}
                          alt={ref.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <span className="text-[11.5px] text-[#D1D5DB] max-w-[140px] truncate">
                        {ref.name}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Still Image Prompt */}
            <div className="rounded-2xl border border-white/[0.09] bg-[#111317] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-[13px] font-semibold text-[#F4F5F7]">
                    Prompt de Imagen — Escena {String(activeScene.number).padStart(2, '0')}:{' '}
                    {activeScene.name}
                  </h3>
                  <p className="text-[11px] text-[#7E8794]">
                    Nano Banana Pro / Google Flow · Reference First
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void copyText('img_prompt', apeResult.optimizedPrompt, 'Prompt de imagen')
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#E5A93C] hover:bg-[#EEB752] text-[#0B0C0E] text-[12px] font-semibold transition-colors shrink-0"
                >
                  {copiedId === 'img_prompt' ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedId === 'img_prompt' ? 'Copiado' : 'Copiar imagen'}</span>
                </button>
              </div>
              <pre className="whitespace-pre-wrap rounded-xl bg-[#0B0C0E] border border-white/[0.07] p-3.5 text-[12px] font-mono text-[#E2E6ED] leading-relaxed max-h-64 overflow-y-auto">
                {apeResult.optimizedPrompt}
              </pre>
            </div>

            {/* Video Prompt */}
            <div className="rounded-2xl border border-white/[0.09] bg-[#111317] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-[13px] font-semibold text-[#F4F5F7]">
                    Prompt de Video — Veo / Google Flow
                  </h3>
                  <p className="text-[11px] text-[#7E8794]">
                    Vehículo 100% fijo · cámara continua · sin audio
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void copyText('vid_prompt', animResult.prompt, 'Prompt de video')
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#38BDF8] hover:bg-[#60CCF9] text-[#0B0C0E] text-[12px] font-semibold transition-colors shrink-0"
                >
                  {copiedId === 'vid_prompt' ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedId === 'vid_prompt' ? 'Copiado' : 'Copiar video'}</span>
                </button>
              </div>
              <pre className="whitespace-pre-wrap rounded-xl bg-[#0B0C0E] border border-white/[0.07] p-3.5 text-[12px] font-mono text-[#E2E6ED] leading-relaxed max-h-56 overflow-y-auto">
                {animResult.prompt}
              </pre>
            </div>
          </div>

          {/* Right 4 cols: Scene Render Preview & Approval */}
          <div className="lg:col-span-4">
            <div className="rounded-2xl border border-white/[0.08] bg-[#111317] p-4 space-y-4 sticky top-4">
              <div className="flex items-center justify-between">
                <span className="text-[12.5px] font-semibold text-[#F4F5F7]">
                  Render Escena {String(activeScene.number).padStart(2, '0')}
                </span>
                {activeScene.status === 'approved' && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#34D399] font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Aprobada
                  </span>
                )}
              </div>

              <div className="relative aspect-[9/16] max-h-[420px] mx-auto rounded-xl overflow-hidden bg-[#0B0C0E] border border-white/[0.08] flex items-center justify-center">
                {approvedVersion ? (
                  <>
                    <ResilientImage
                      src={approvedVersion.dataUrl}
                      alt={activeScene.name}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onOpenLightbox({
                          src: approvedVersion.dataUrl,
                          title: `Escena ${String(activeScene.number).padStart(2, '0')} — ${activeScene.name}`,
                          subtitle: canonicalSonyName,
                          fileName: approvedVersion.fileName,
                        })
                      }
                      className="absolute top-2.5 right-2.5 p-2 rounded-lg bg-black/75 hover:bg-black text-white border border-white/15"
                      title="Ver en grande"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                  </>
                ) : (
                  <div className="text-center px-5 space-y-2 text-[#7E8794]">
                    <ImageIcon className="w-8 h-8 mx-auto opacity-45" />
                    <p className="text-[12px]">
                      Genera esta escena en Google Flow y súbela aquí para encadenarla automáticamente como referencia de continuidad.
                    </p>
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={uploadingSlot === 'scene'}
                onClick={() => sceneUploadInputRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#34D399] hover:bg-[#4ADE80] text-[#0B0C0E] text-[12.5px] font-semibold disabled:opacity-50 transition-colors"
              >
                {uploadingSlot === 'scene' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Upload className="w-4 h-4" />
                )}
                <span>
                  {approvedVersion ? 'Subir nueva versión y aprobar' : 'Subir render y aprobar'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
