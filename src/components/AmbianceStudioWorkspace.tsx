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
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import {
  AMBIANCE_ARCHETYPE_OPTIONS,
  AMBIANCE_MOTION_MOOD_OPTIONS,
  AMBIANCE_SOUNDSCAPE_PRESETS,
  applyAmbianceStudioConfig,
  applyAmbianceWorldProfileToProject,
  getAmbianceLibraryReferences,
  replaceAmbianceSlotReference,
  resetAmbianceProjectFromScratch,
} from '../data/ambianceStudioEngine';
import {
  buildContextualAnimationPrompt,
  runAdaptivePromptEngine,
} from '../services/adaptivePromptEngine';
import {
  applyAllContinuityQuickFixes,
  evaluateSceneVisualContinuity,
} from '../services/continuityChecker';
import {
  analyzeAmbianceReferencesWithGemini,
  prepareVisionDataUrl,
} from '../services/geminiClient';
import {
  AmbianceCreationMode,
  AmbianceFidelityMode,
  AmbianceMotionMood,
  AmbianceWorldArchetype,
  AspectRatioId,
  Project,
  Scene,
  SceneImageVersion,
} from '../types/project';
import { LightboxImageItem } from './ImageLightbox';
import { ResilientImage } from './ResilientImage';

interface AmbianceStudioWorkspaceProps {
  project: Project;
  activeScene: Scene;
  onSelectScene: (sceneId: string) => void;
  onUpdateProject: (updater: (project: Project) => Project) => void;
  onUpdateScene: (sceneId: string, updater: (scene: Scene) => Scene) => void;
  onApproveAndChainScene: (scene: Scene, version: SceneImageVersion) => void;
  onOpenLightbox: (image: LightboxImageItem) => void;
  onNotify: (type: 'success' | 'info' | 'warning' | 'error', message: string) => void;
}

function getAmbianceShortChipLabel(scene: Scene): string {
  switch (scene.number) {
    case 0:
      return 'Ref / Loop';
    case 1:
      return 'Apertura';
    case 2:
      return 'Recorrido';
    case 3:
      return 'Detalle';
    case 4:
      return 'Perspectiva';
    case 5:
      return 'Luz / Sombra';
    case 6:
      return 'Textura';
    case 7:
      return 'Atmósfera';
    case 8:
      return 'Cierre';
    default:
      return scene.name.slice(0, 14);
  }
}

export const AmbianceStudioWorkspace: React.FC<AmbianceStudioWorkspaceProps> = ({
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
  const [uploadingSlot, setUploadingSlot] = useState<'seed' | 'mood' | 'scene' | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const seedInputRef = useRef<HTMLInputElement | null>(null);
  const moodInputRef = useRef<HTMLInputElement | null>(null);
  const sceneUploadInputRef = useRef<HTMLInputElement | null>(null);

  const creationMode: AmbianceCreationMode = project.ambianceCreationMode ?? 'from_seed';
  const archetype: AmbianceWorldArchetype = project.ambianceArchetype ?? 'ancient_sanctuary';
  const motionMood: AmbianceMotionMood = project.ambianceMotionMood ?? 'gentle_drift';
  const fidelityMode: AmbianceFidelityMode =
    project.ambianceFidelityMode ?? 'strict_world_lock';
  const currentAspect: AspectRatioId = activeScene.aspectRatio ?? '16:9';

  const { seedRef, moodRef } = useMemo(
    () => getAmbianceLibraryReferences(project),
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
      updatedAt: Date.now(),
    }));
    setRenaming(false);
    onNotify('success', `Proyecto renombrado a "${trimmed}".`);
  };

  const updateStudioConfig = (patch: {
    mode?: AmbianceCreationMode;
    archetype?: AmbianceWorldArchetype;
    motionMood?: AmbianceMotionMood;
    fidelityMode?: AmbianceFidelityMode;
    aspectRatio?: AspectRatioId;
    soundscapeProfile?: string;
    rerollConcept?: boolean;
  }) => {
    onUpdateProject((prev) => {
      const rawAspect =
        patch.aspectRatio ?? prev.ambianceAspectRatio ?? prev.scenes[0]?.aspectRatio ?? '16:9';
      const safeAspect: '16:9' | '9:16' = rawAspect === '9:16' ? '9:16' : '16:9';
      return applyAmbianceStudioConfig(prev, {
        mode: patch.mode ?? prev.ambianceCreationMode ?? prev.ambianceMode ?? 'seed_reference',
        archetype: patch.archetype ?? prev.ambianceArchetype ?? 'sacred',
        motionMood: patch.motionMood ?? prev.ambianceMotionMood ?? 'gentle_drift',
        fidelityMode: patch.fidelityMode ?? prev.ambianceFidelityMode ?? 'strict_world_lock',
        aspectRatio: safeAspect,
        soundscapeNote:
          patch.soundscapeProfile ?? prev.ambianceSoundscapeProfile ?? prev.ambianceSoundscapeNote,
        rerollConcept: patch.rerollConcept,
      });
    });
  };

  const handleUploadSlot = async (
    slot: 'seed' | 'mood',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingSlot(slot);
    try {
      const dataUrl = await prepareVisionDataUrl(file, 1500, 0.86);
      onUpdateProject((prev) =>
        replaceAmbianceSlotReference(prev, slot, {
          dataUrl,
          fileName: file.name,
          name: file.name.replace(/\.[^.]+$/, ''),
        })
      );
      onNotify(
        'success',
        slot === 'seed'
          ? 'Imagen Semilla fijada en Escena 00. Pulsa "Sincronizar ADN Vision" para extraer el mundo.'
          : 'Referencia de Atmósfera cargada. Pulsa "Sincronizar ADN Vision" para unificar luz y paleta.'
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'No se pudo cargar la imagen.');
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleClearSlot = (slot: 'seed' | 'mood') => {
    onUpdateProject((prev) => replaceAmbianceSlotReference(prev, slot, null));
  };

  const handleSyncVisionDna = async () => {
    if (!seedRef && !moodRef) {
      onNotify('warning', 'Sube al menos una Imagen Semilla o una Referencia de Atmósfera.');
      return;
    }
    setSyncingDna(true);
    try {
      const profile = await analyzeAmbianceReferencesWithGemini({
        seedImage: seedRef ? { name: seedRef.name, dataUrl: seedRef.dataUrl } : null,
        moodImage: moodRef ? { name: moodRef.name, dataUrl: moodRef.dataUrl } : null,
        requestedArchetype: archetype === 'random' ? 'auto' : archetype,
      });
      onUpdateProject((prev) => applyAmbianceWorldProfileToProject(prev, profile));
      onNotify('success', `ADN del mundo sincronizado: ${profile.worldSummaryEs}`);
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'No se pudo analizar la referencia Ambiance.'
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
        id: `amb_ver_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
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
      `amb_batch_${kind}`,
      blocks.join('\n\n'),
      kind === 'image'
        ? `Todos los prompts de imagen (${project.scenes.length} escenas)`
        : `Todos los prompts de video (${project.scenes.length} escenas)`
    );
  };

  const handleResetProject = () => {
    onUpdateProject((prev) => resetAmbianceProjectFromScratch(prev));
    setConfirmReset(false);
    onNotify('info', 'Estudio Ambiance reiniciado desde cero.');
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
      <input
        ref={seedInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void handleUploadSlot('seed', e)}
      />
      <input
        ref={moodInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void handleUploadSlot('mood', e)}
      />
      <input
        ref={sceneUploadInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void handleUploadSceneRender(e)}
      />

      <div className="max-w-6xl mx-auto space-y-6">
        {/* Studio Header */}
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
                  className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-[#0B0C0E] border border-[#38BDF8]/60 text-[15px] font-semibold text-[#F4F5F7] focus:outline-none"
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
                  title="Renombrar proyecto Ambiance"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-[11px] text-[#9AA2AE] hover:text-[#ECEEF2] transition-colors shrink-0"
                >
                  <Edit3 className="w-3 h-3" />
                  <span>Renombrar</span>
                </button>
              </div>
            )}

            <p className="text-[12px] text-[#9AA2AE] leading-relaxed">
              Estudio Ambiance · {currentAspect} · Escena 00 trípode fijo · solo sonido ambiental natural (sin música)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto md:shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyAllPrompts('image')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-[11.5px] text-[#ECEEF2] transition-colors"
            >
              <ClipboardList className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
              <span>Copiar {project.scenes.length} imágenes</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCopyAllPrompts('video')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-[11.5px] text-[#ECEEF2] transition-colors"
            >
              <Film className="w-3.5 h-3.5 text-[#E5A93C] shrink-0" />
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
                title="Reiniciar mundo Ambiance"
                className="p-2 rounded-lg bg-white/[0.04] hover:bg-red-500/15 border border-white/[0.08] text-[#9AA2AE] hover:text-red-300 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Step 1 & 2: World Config + Seed/Mood Vision DNA Sync */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Step 1: World & Motion Config */}
          <div className="lg:col-span-5 rounded-2xl border border-white/[0.08] bg-[#111317] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#38BDF8]">
                1 · Mundo, formato y ritmo
              </span>
              {creationMode === 'free_world' && (
                <button
                  type="button"
                  onClick={() => {
                    updateStudioConfig({ mode: 'free_world', rerollConcept: true });
                    onNotify('success', 'Nuevo mundo atmosférico generado.');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#38BDF8]/15 hover:bg-[#38BDF8]/25 text-[#7DD3FC] text-[11px] font-medium"
                >
                  <Dices className="w-3.5 h-3.5" />
                  <span>Nuevo mundo</span>
                </button>
              )}
            </div>

            {/* Creation mode */}
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'from_seed', label: 'Desde Imagen Semilla' },
                  { id: 'free_world', label: 'Mundo Libre' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() =>
                    updateStudioConfig({
                      mode: m.id,
                      rerollConcept: m.id === 'free_world' && !project.ambianceWorldConcept,
                    })
                  }
                  className={`px-3 py-2 rounded-xl border text-[12px] font-medium transition-colors ${
                    creationMode === m.id
                      ? 'bg-[#38BDF8]/15 border-[#38BDF8]/55 text-[#F4F5F7]'
                      : 'bg-[#0C0E11] border-white/[0.08] text-[#9AA2AE] hover:text-[#ECEEF2]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {/* Archetype */}
            <div className="space-y-1.5">
              <span className="text-[11.5px] text-[#9AA2AE]">Arquetipo ambiental</span>
              <div className="flex flex-wrap gap-1.5">
                {AMBIANCE_ARCHETYPE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      updateStudioConfig({
                        archetype: opt.id,
                        rerollConcept: creationMode === 'free_world',
                      })
                    }
                    className={`px-2.5 py-1.5 rounded-lg border text-[11.5px] font-medium transition-colors ${
                      archetype === opt.id
                        ? 'bg-white/[0.1] border-[#38BDF8]/55 text-[#F4F5F7]'
                        : 'bg-[#0C0E11] border-white/[0.08] text-[#9AA2AE] hover:text-[#ECEEF2]'
                    }`}
                  >
                    {opt.shortLabelEs}
                  </button>
                ))}
              </div>
            </div>

            {/* Aspect Ratio & Fidelity */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <span className="text-[11.5px] text-[#9AA2AE]">Formato</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['16:9', '9:16'] as AspectRatioId[]).map((ar) => (
                    <button
                      key={ar}
                      type="button"
                      onClick={() => updateStudioConfig({ aspectRatio: ar })}
                      className={`px-2.5 py-1.5 rounded-lg border font-mono text-[11.5px] font-medium transition-colors ${
                        currentAspect === ar
                          ? 'bg-[#38BDF8]/15 border-[#38BDF8]/55 text-[#E0F2FE]'
                          : 'bg-[#0C0E11] border-white/[0.08] text-[#9AA2AE]'
                      }`}
                    >
                      {ar}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-[11.5px] text-[#9AA2AE]">Bloqueo de mundo</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'strict_world_lock', label: 'Estricto' },
                      { id: 'balanced_world', label: 'Flexible' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => updateStudioConfig({ fidelityMode: f.id })}
                      className={`px-2 py-1.5 rounded-lg border text-[11.5px] font-medium transition-colors ${
                        fidelityMode === f.id
                          ? 'bg-[#34D399]/15 border-[#34D399]/50 text-[#D1FAE5]'
                          : 'bg-[#0C0E11] border-white/[0.08] text-[#9AA2AE]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Motion mood */}
            <div className="space-y-1.5">
              <span className="text-[11.5px] text-[#9AA2AE]">Movimiento en Escenas 01–08</span>
              <div className="grid grid-cols-3 gap-1.5">
                {AMBIANCE_MOTION_MOOD_OPTIONS.map((mm) => (
                  <button
                    key={mm.id}
                    type="button"
                    onClick={() => updateStudioConfig({ motionMood: mm.id })}
                    className={`px-2 py-1.5 rounded-lg border text-[11px] font-medium transition-colors ${
                      motionMood === mm.id
                        ? 'bg-white/[0.1] border-[#38BDF8]/50 text-[#F4F5F7]'
                        : 'bg-[#0C0E11] border-white/[0.08] text-[#9AA2AE]'
                    }`}
                  >
                    {mm.labelEs}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Step 2: Seed + Mood References + Vision Sync + Soundscape */}
          <div className="lg:col-span-7 rounded-2xl border border-white/[0.08] bg-[#111317] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#38BDF8]">
                2 · Imagen Semilla, Atmósfera y ADN Vision
              </span>
              <button
                type="button"
                disabled={syncingDna || (!seedRef && !moodRef)}
                onClick={() => void handleSyncVisionDna()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#38BDF8] hover:bg-[#60CCF9] text-[#0B0C0E] text-[12px] font-semibold disabled:opacity-45 transition-colors"
              >
                {syncingDna ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>{syncingDna ? 'Sincronizando…' : 'Sincronizar ADN Vision'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Slot A: Seed Image */}
              <div className="rounded-xl border border-white/[0.08] bg-[#0C0E11] p-3 flex items-center gap-3">
                <div className="w-16 h-16 rounded-lg overflow-hidden bg-[#151820] border border-white/[0.08] shrink-0 flex items-center justify-center">
                  {seedRef ? (
                    <ResilientImage
                      src={seedRef.dataUrl}
                      alt={seedRef.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <ImageIcon className="w-5 h-5 text-[#6B7380]" />
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="text-[12px] font-semibold text-[#F4F5F7] truncate">
                    {seedRef ? seedRef.name : 'Semilla · Mundo Esc. 00'}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={uploadingSlot === 'seed'}
                      onClick={() => seedInputRef.current?.click()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-[11px] text-[#ECEEF2]"
                    >
                      <Upload className="w-3 h-3" />
                      <span>{seedRef ? 'Cambiar' : 'Subir'}</span>
                    </button>
                    {seedRef && (
                      <button
                        type="button"
                        onClick={() => handleClearSlot('seed')}
                        className="p-1 rounded-md hover:bg-red-500/15 text-[#7E8794] hover:text-red-300"
                        title="Quitar semilla"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Slot B: Mood / Lighting */}
              <div className="rounded-xl border border-white/[0.08] bg-[#0C0E11] p-3 flex items-center gap-3">
                <div className="w-16 h-16 rounded-lg overflow-hidden bg-[#151820] border border-white/[0.08] shrink-0 flex items-center justify-center">
                  {moodRef ? (
                    <ResilientImage
                      src={moodRef.dataUrl}
                      alt={moodRef.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <ImageIcon className="w-5 h-5 text-[#6B7380]" />
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="text-[12px] font-semibold text-[#F4F5F7] truncate">
                    {moodRef ? moodRef.name : 'Atmósfera / Luz (opcional)'}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={uploadingSlot === 'mood'}
                      onClick={() => moodInputRef.current?.click()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-[11px] text-[#ECEEF2]"
                    >
                      <Upload className="w-3 h-3" />
                      <span>{moodRef ? 'Cambiar' : 'Subir'}</span>
                    </button>
                    {moodRef && (
                      <button
                        type="button"
                        onClick={() => handleClearSlot('mood')}
                        className="p-1 rounded-md hover:bg-red-500/15 text-[#7E8794] hover:text-red-300"
                        title="Quitar atmósfera"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Soundscape Selector (Pure Natural Ambience — zero music) */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center gap-1.5 text-[11.5px] text-[#9AA2AE]">
                <Volume2 className="w-3.5 h-3.5 text-[#38BDF8]" />
                <span>Paisaje sonoro natural (solo ambiente real · sin música)</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {AMBIANCE_SOUNDSCAPE_PRESETS.map((preset) => {
                  const active =
                    (project.ambianceSoundscapeProfile ?? project.ambianceSoundscapeNote) ===
                    preset.value;
                  return (
                    <button
                      key={preset.labelEs}
                      type="button"
                      onClick={() => updateStudioConfig({ soundscapeProfile: preset.value })}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] transition-colors ${
                        active
                          ? 'bg-[#38BDF8]/15 border-[#38BDF8]/50 text-[#E0F2FE]'
                          : 'bg-[#0C0E11] border-white/[0.08] text-[#9AA2AE] hover:text-[#ECEEF2]'
                      }`}
                    >
                      {preset.labelEs}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Palette & World Readout */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11.5px] text-[#9AA2AE]">
              <div className="flex items-center gap-1.5 min-w-0">
                {project.visualDna.colorPalette.slice(0, 5).map((sw) => (
                  <span
                    key={sw.id}
                    title={`${sw.name} (${sw.hex})`}
                    className="w-4 h-4 rounded-full border border-white/20 shrink-0"
                    style={{ backgroundColor: sw.hex }}
                  />
                ))}
                <span className="ml-1 truncate">
                  {project.ambianceWorldProfile?.worldSummaryEs ||
                    project.ambianceWorldConcept?.titleEs ||
                    project.description}
                </span>
              </div>
              {seedRef && (
                <span className="inline-flex items-center gap-1 text-[#34D399] font-medium shrink-0">
                  <Lock className="w-3 h-3" />
                  Mundo anclado
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Step 3: 9-Scene Ambiance Strip (00–08) */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#38BDF8]">
              3 · Secuencia atmosférica (Escenas 00–08)
            </span>
            <span className="font-mono text-[11.5px] text-[#9AA2AE] tabular-nums">
              {project.scenes.filter((s) => s.status === 'approved').length}/{project.scenes.length} aprobadas
            </span>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2">
            {project.scenes.map((sc) => {
              const selected = sc.id === activeScene.id;
              const isApproved = sc.status === 'approved';
              const isSceneZero = sc.number === 0;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => onSelectScene(sc.id)}
                  className={`px-2.5 py-2.5 rounded-xl border text-left transition-colors ${
                    selected
                      ? 'bg-[#15202B] border-[#38BDF8]/65 text-[#F4F5F7]'
                      : isSceneZero
                        ? 'bg-[#0F1720] border-[#38BDF8]/25 text-[#BAE6FD] hover:border-[#38BDF8]/50'
                        : 'bg-[#111317] border-white/[0.07] text-[#9AA2AE] hover:border-white/[0.16] hover:text-[#ECEEF2]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-semibold tabular-nums">
                      {String(sc.number).padStart(2, '0')}
                    </span>
                    {isApproved && <CheckCircle2 className="w-3.5 h-3.5 text-[#34D399]" />}
                  </div>
                  <p className="text-[11px] font-medium truncate mt-1">
                    {getAmbianceShortChipLabel(sc)}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Inline Fidelity Audit Strip */}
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
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#38BDF8]/15 hover:bg-[#38BDF8]/25 text-[#7DD3FC] text-[11.5px] font-medium"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>Corregir</span>
            </button>
          )}
        </div>

        {/* Step 4: Active Scene Prompts + Manifest + Render Upload */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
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
                  Sin referencias adjuntas aún. Sube una Imagen Semilla arriba o aprueba la Escena 00 para encadenar continuidad automáticamente.
                </p>
              ) : (
                <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                  {manifestRefs.map((ref, idx) => (
                    <div
                      key={ref.id}
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#0C0E11] border border-white/[0.08] shrink-0"
                    >
                      <span className="font-mono text-[10.5px] font-semibold text-[#38BDF8]">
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

            {/* Image Prompt */}
            <div className="rounded-2xl border border-white/[0.09] bg-[#111317] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-[13px] font-semibold text-[#F4F5F7]">
                    Prompt de Imagen — Escena {String(activeScene.number).padStart(2, '0')}:{' '}
                    {activeScene.name}
                  </h3>
                  <p className="text-[11px] text-[#7E8794]">
                    Nano Banana Pro / Google Flow · {fidelityMode === 'strict_world_lock' ? 'Bloqueo estricto de mundo' : 'Exploración coherente'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void copyText('amb_img', apeResult.optimizedPrompt, 'Prompt de imagen')
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#38BDF8] hover:bg-[#60CCF9] text-[#0B0C0E] text-[12px] font-semibold transition-colors shrink-0"
                >
                  {copiedId === 'amb_img' ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedId === 'amb_img' ? 'Copiado' : 'Copiar imagen'}</span>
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
                    {activeScene.number === 0
                      ? 'Escena 00: trípode 100% fijo para loop continuo · solo sonido ambiental natural'
                      : 'Movimiento contemplativo · arquitectura rígida · solo sonido ambiental natural'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void copyText('amb_vid', animResult.prompt, 'Prompt de video')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#E5A93C] hover:bg-[#EEB752] text-[#0B0C0E] text-[12px] font-semibold transition-colors shrink-0"
                >
                  {copiedId === 'amb_vid' ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedId === 'amb_vid' ? 'Copiado' : 'Copiar video'}</span>
                </button>
              </div>
              <pre className="whitespace-pre-wrap rounded-xl bg-[#0B0C0E] border border-white/[0.07] p-3.5 text-[12px] font-mono text-[#E2E6ED] leading-relaxed max-h-56 overflow-y-auto">
                {animResult.prompt}
              </pre>
            </div>
          </div>

          {/* Right 4 cols: Scene Render Preview & Upload */}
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

              <div
                className={`relative mx-auto rounded-xl overflow-hidden bg-[#0B0C0E] border border-white/[0.08] flex items-center justify-center ${
                  currentAspect === '9:16'
                    ? 'aspect-[9/16] max-h-[420px]'
                    : 'aspect-video w-full'
                }`}
              >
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
                          subtitle: `${project.name} · ${currentAspect}`,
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
                  <div className="text-center px-5 py-8 space-y-2 text-[#7E8794]">
                    <ImageIcon className="w-8 h-8 mx-auto opacity-45" />
                    <p className="text-[12px]">
                      Sube aquí tu imagen generada para aprobarla y encadenar automáticamente la continuidad a la siguiente escena.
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
