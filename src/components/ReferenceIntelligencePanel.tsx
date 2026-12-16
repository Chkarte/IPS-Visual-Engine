import React, { useDeferredValue, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Crop,
  Layers,
  RotateCcw,
} from 'lucide-react';
import {
  REFERENCE_SOURCE_FRAMING_OPTIONS,
  resolveSceneMorphologicalContinuity,
  resolveSceneReferenceControl,
  resolveSceneReferenceIntelligence,
} from '../data/catalogs';
import { runAdaptivePromptEngine } from '../services/adaptivePromptEngine';
import {
  buildDerivedReferenceRecord,
  clampNormalizedCropRect,
  getRecommendedCropRectForShotSize,
  NormalizedCropRect,
  renderCroppedReferenceDataUrl,
} from '../services/referencePreparation';
import {
  MorphologicalContinuityMode,
  Project,
  ReferenceSourceFramingTag,
  Scene,
  VisualReference,
} from '../types/project';
import { ResilientImage } from './ResilientImage';

interface ReferenceIntelligencePanelProps {
  project: Project;
  activeScene: Scene;
  onUpdateScene: (sceneId: string, updater: (scene: Scene) => Scene) => void;
  onUpdateProject?: (updater: (project: Project) => Project) => void;
  onNotify?: (type: 'success' | 'info' | 'warning' | 'error', message: string) => void;
}

const IDENTITY_MODE_OPTIONS: {
  id: MorphologicalContinuityMode;
  label: string;
  description: string;
}[] = [
  {
    id: 'individual_identity',
    label: 'Mismo sujeto exacto',
    description:
      'Conserva la identidad, proporciones y rasgos exactos del personaje u objeto de la referencia.',
  },
  {
    id: 'morphological_family',
    label: 'Misma familia visual (nuevo individuo)',
    description:
      'Comparte proporciones generales, estética y materiales de la referencia pero crea un individuo distinto sin clonarlo.',
  },
];

export const ReferenceIntelligencePanel: React.FC<ReferenceIntelligencePanelProps> = ({
  project,
  activeScene,
  onUpdateScene,
  onUpdateProject,
  onNotify,
}) => {
  const [panelOpen, setPanelOpen] = useState(false);
  const [croppingRefId, setCroppingRefId] = useState<string | null>(null);
  const [cropRect, setCropRect] = useState<NormalizedCropRect>({
    x: 0.1,
    y: 0.04,
    width: 0.8,
    height: 0.6,
  });
  const [savingCrop, setSavingCrop] = useState(false);

  const deferredProject = useDeferredValue(project);
  const deferredActiveScene = useDeferredValue(activeScene);

  const apeResult = useMemo(
    () =>
      runAdaptivePromptEngine(deferredProject, deferredActiveScene, {
        promptMode: 'reference_first',
      }),
    [deferredProject, deferredActiveScene]
  );
  const refIntel = apeResult.diagnostics.referenceIntelligence;
  const morphCont = apeResult.diagnostics.morphologicalContinuity;

  const intelConfig = resolveSceneReferenceIntelligence(activeScene);
  const morphConfig = resolveSceneMorphologicalContinuity(activeScene);

  const isFamilyMode =
    morphConfig.mode === 'morphological_family' ||
    morphConfig.mode === 'design_family' ||
    (morphConfig.mode === 'automatic' &&
      (morphCont?.effectiveMode === 'morphological_family' ||
        morphCont?.effectiveMode === 'design_family'));

  const setIdentityMode = (mode: MorphologicalContinuityMode) => {
    onUpdateScene(activeScene.id, (prev) => ({
      ...prev,
      morphologicalContinuity: {
        ...resolveSceneMorphologicalContinuity(prev),
        mode,
      },
    }));
  };

  const handleUpdateSourceFramingTag = (
    refId: string,
    tag: ReferenceSourceFramingTag
  ) => {
    if (!onUpdateProject) return;
    onUpdateProject((prev) => ({
      ...prev,
      references: prev.references.map((r) =>
        r.id === refId ? { ...r, sourceFramingTag: tag } : r
      ),
    }));
  };

  const openCropToolForRef = (ref: VisualReference) => {
    const rec = refIntel?.cropRecommendations.find((c) => c.refId === ref.id);
    if (rec) {
      setCropRect(clampNormalizedCropRect(rec.suggestedCrop));
    } else {
      setCropRect(getRecommendedCropRectForShotSize(activeScene.shotSize).rect);
    }
    setCroppingRefId(ref.id);
  };

  const handleSavePreparedCrop = async (sourceRef: VisualReference) => {
    if (!onUpdateProject) {
      onNotify?.('warning', 'No se pudo actualizar la biblioteca del proyecto.');
      return;
    }
    setSavingCrop(true);
    try {
      const croppedDataUrl = await renderCroppedReferenceDataUrl(
        sourceRef.dataUrl,
        cropRect
      );
      const derivedRef = buildDerivedReferenceRecord(
        sourceRef,
        cropRect,
        activeScene.shotSize,
        croppedDataUrl
      );

      onUpdateProject((prev) => ({
        ...prev,
        references: [...prev.references, derivedRef],
      }));

      onUpdateScene(activeScene.id, (prev) => {
        const currIntel = resolveSceneReferenceIntelligence(prev);
        const sourceControl = resolveSceneReferenceControl(prev, sourceRef);
        return {
          ...prev,
          referenceControls: {
            ...(prev.referenceControls ?? {}),
            [derivedRef.id]: {
              role: sourceControl.role,
              priority: sourceControl.priority,
              instructions: sourceControl.instructions,
            },
          },
          referenceIntelligence: {
            ...currIntel,
            preparedReferenceMap: {
              ...(currIntel.preparedReferenceMap ?? {}),
              [sourceRef.id]: derivedRef.id,
            },
          },
        };
      });

      setCroppingRefId(null);
      onNotify?.(
        'success',
        `Recorte guardado ("${derivedRef.name}") y aplicado solo a esta escena. La imagen original permanece intacta.`
      );
    } catch (err) {
      onNotify?.(
        'error',
        err instanceof Error
          ? err.message
          : 'No se pudo generar la copia recortada.'
      );
    } finally {
      setSavingCrop(false);
    }
  };

  const handleRevertPreparedCrop = (originalRefId: string) => {
    onUpdateScene(activeScene.id, (prev) => {
      const currIntel = resolveSceneReferenceIntelligence(prev);
      const nextMap = { ...(currIntel.preparedReferenceMap ?? {}) };
      delete nextMap[originalRefId];
      return {
        ...prev,
        referenceIntelligence: {
          ...currIntel,
          preparedReferenceMap: nextMap,
        },
      };
    });
    onNotify?.('info', 'Escena restaurada para usar la referencia original sin recorte.');
  };

  const selectedRefs = project.references.filter((r) =>
    activeScene.selectedReferenceIds.includes(r.id)
  );
  const cropSuggestionsCount = (refIntel?.cropRecommendations ?? []).filter(
    (c) => !intelConfig.preparedReferenceMap?.[c.refId]
  ).length;

  const croppingRef = croppingRefId
    ? project.references.find((r) => r.id === croppingRefId) ?? null
    : null;

  return (
    <div className="rounded-xl bg-[#11141A] border border-white/[0.08] overflow-hidden">
      <button
        type="button"
        title="Ajustar si la referencia mantiene el mismo sujeto o crea un nuevo individuo, y preparar recortes para planos cerrados"
        onClick={() => setPanelOpen((prev) => !prev)}
        aria-expanded={panelOpen}
        className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-white/[0.02] transition-colors"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Layers className="w-4 h-4 text-[#E5A93C] shrink-0" />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[13px] font-semibold text-[#F4F5F7]">
                Identidad y recorte de referencias
              </span>
              <span className="font-mono text-[11px] text-[#E5A93C]">
                {isFamilyMode ? 'Familia visual' : 'Sujeto exacto'}
              </span>
              {cropSuggestionsCount > 0 && (
                <span className="font-mono text-[10.5px] text-[#F59E0B]">
                  · {cropSuggestionsCount} recorte sugerido
                </span>
              )}
            </div>
            <div className="text-[11px] text-[#7D8590] truncate mt-0.5">
              Define si mantienes el mismo sujeto o creas uno nuevo de la misma familia, y recorta turnarounds sin alterar el original.
            </div>
          </div>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-[#8D96A3] shrink-0 transition-transform duration-150 ${
            panelOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {panelOpen && (
        <div className="px-4 pb-4 pt-3.5 border-t border-white/[0.07] bg-[#0D1015] space-y-4">
          {/* 1. Simple 2-way Identity Mode */}
          <div className="space-y-2">
            <div className="text-[11.5px] font-semibold text-[#ECEEF2]">
              Continuidad de identidad en esta escena
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {IDENTITY_MODE_OPTIONS.map((opt) => {
                const active =
                  opt.id === 'morphological_family' ? isFamilyMode : !isFamilyMode;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    title={`${opt.label} — ${opt.description}`}
                    onClick={() => setIdentityMode(opt.id)}
                    className={`p-2.5 rounded-lg border text-left transition-colors ${
                      active
                        ? 'bg-[#E5A93C]/15 border-[#E5A93C]/65 text-[#F4C874]'
                        : 'bg-[#14171D] border-white/[0.08] text-[#9AA2AE] hover:text-white'
                    }`}
                  >
                    <div className="text-[12px] font-medium">{opt.label}</div>
                    <div className="text-[10.5px] opacity-80 mt-0.5 leading-snug">
                      {opt.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Non-Destructive Crop Preparation for Active References */}
          {selectedRefs.length > 0 && (
            <div className="pt-3.5 border-t border-white/[0.06] space-y-2.5">
              <div className="text-[11.5px] font-semibold text-[#ECEEF2]">
                Recorte no destructivo de referencias activas ({selectedRefs.length})
              </div>

              <div className="space-y-2">
                {selectedRefs.map((rawRef) => {
                  const cropRec = refIntel?.cropRecommendations.find(
                    (c) => c.refId === rawRef.id
                  );
                  const preparedId = intelConfig.preparedReferenceMap?.[rawRef.id];
                  const preparedRef = preparedId
                    ? project.references.find((r) => r.id === preparedId)
                    : undefined;

                  return (
                    <div
                      key={rawRef.id}
                      className="rounded-lg bg-[#13161C] border border-white/[0.07] p-2.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-3 flex-wrap">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <ResilientImage
                            src={preparedRef?.dataUrl ?? rawRef.dataUrl}
                            alt={rawRef.name}
                            className="w-10 h-10 rounded object-cover border border-white/[0.1] shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[12px] font-medium text-[#ECEEF2] truncate">
                                {rawRef.name}
                              </span>
                              {preparedRef && (
                                <span className="font-mono text-[10px] text-[#34D399]">
                                  · Recorte activo
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          {onUpdateProject && (
                            <select
                              aria-label={`Encuadre origen de ${rawRef.name}`}
                              title="Indica qué encuadre tiene esta imagen original (ej. cuerpo entero o turnaround)"
                              value={rawRef.sourceFramingTag ?? 'unspecified'}
                              onChange={(e) =>
                                handleUpdateSourceFramingTag(
                                  rawRef.id,
                                  e.target.value as ReferenceSourceFramingTag
                                )
                              }
                              className="rounded-md bg-[#181C24] border border-white/[0.1] px-2 py-1 text-[11px] text-[#C8CDD5] focus:outline-none focus:border-[#E5A93C]"
                            >
                              {REFERENCE_SOURCE_FRAMING_OPTIONS.map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                  Origen: {opt.labelEs}
                                </option>
                              ))}
                            </select>
                          )}

                          {onUpdateProject && (
                            <button
                              type="button"
                              title="Crear o ajustar una copia recortada no destructiva de esta referencia para esta escena"
                              onClick={() => openCropToolForRef(rawRef)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#191D26] hover:bg-[#232936] border border-white/[0.1] text-[11px] text-[#E5A93C] transition-colors"
                            >
                              <Crop className="w-3 h-3" />
                              <span>{preparedRef ? 'Reajustar recorte' : 'Recortar'}</span>
                            </button>
                          )}

                          {preparedRef && (
                            <button
                              type="button"
                              title="Volver a usar la imagen de referencia original sin recorte"
                              onClick={() => handleRevertPreparedCrop(rawRef.id)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#171A20] hover:bg-[#21252D] border border-white/[0.08] text-[11px] text-[#9AA2AE] hover:text-white transition-colors"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Usar original</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {cropRec && !preparedRef && (
                        <div className="flex items-start gap-2 text-[11px] text-[#E8C88A] bg-[#1B1710] border border-[#E5A93C]/25 rounded-md px-2.5 py-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 text-[#E5A93C] shrink-0 mt-0.5" />
                          <span>{cropRec.reasonEs}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Inline Non-Destructive Manual Crop Studio */}
          {croppingRef && (
            <div className="rounded-xl bg-[#131720] border border-[#E5A93C]/45 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[#F4F5F7]">
                  <Crop className="w-4 h-4 text-[#E5A93C]" />
                  <span>Recorte no destructivo — {croppingRef.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setCroppingRefId(null)}
                  className="text-[11px] text-[#9AA2AE] hover:text-white"
                >
                  Cancelar
                </button>
              </div>
              <p className="text-[11px] text-[#8D96A3] leading-snug">
                Crea una copia recortada solo para esta escena. La imagen original en tu biblioteca nunca se modifica.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                <div className="relative rounded-lg overflow-hidden bg-[#090B0E] border border-white/[0.1] max-h-72 flex items-center justify-center">
                  <div className="relative inline-block max-w-full">
                    <ResilientImage
                      src={croppingRef.dataUrl}
                      alt={croppingRef.name}
                      className="max-h-72 w-auto block select-none"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute border-2 border-[#E5A93C] bg-[#E5A93C]/10 pointer-events-none"
                      style={{
                        left: `${cropRect.x * 100}%`,
                        top: `${cropRect.y * 100}%`,
                        width: `${cropRect.width * 100}%`,
                        height: `${cropRect.height * 100}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="space-y-3 text-[11.5px]">
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      title="Ajustar el recorte recomendado según el tamaño de plano de la escena"
                      onClick={() =>
                        setCropRect(
                          getRecommendedCropRectForShotSize(activeScene.shotSize).rect
                        )
                      }
                      className="px-2.5 py-1 rounded-md bg-[#E5A93C]/15 border border-[#E5A93C]/50 text-[#F4C874] text-[11px]"
                    >
                      Preset para plano actual
                    </button>
                    <button
                      type="button"
                      title="Restablecer la selección al 100% de la imagen"
                      onClick={() => setCropRect({ x: 0, y: 0, width: 1, height: 1 })}
                      className="px-2.5 py-1 rounded-md bg-[#181C24] border border-white/[0.08] text-[#9AA2AE] hover:text-white text-[11px]"
                    >
                      Restablecer 100%
                    </button>
                  </div>

                  {(
                    [
                      ['x', 'Desplazamiento horizontal (X)', 0, 0.9],
                      ['y', 'Desplazamiento vertical (Y)', 0, 0.9],
                      ['width', 'Ancho del recorte', 0.15, 1],
                      ['height', 'Alto del recorte', 0.15, 1],
                    ] as [keyof NormalizedCropRect, string, number, number][]
                  ).map(([field, label, min, max]) => (
                    <div key={field} className="space-y-1">
                      <div className="flex justify-between text-[#9AA2AE]">
                        <span>{label}</span>
                        <span className="font-mono text-[#ECEEF2]">
                          {Math.round(cropRect[field] * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={min}
                        max={max}
                        step={0.01}
                        value={cropRect[field]}
                        onChange={(e) =>
                          setCropRect((prev) =>
                            clampNormalizedCropRect({
                              ...prev,
                              [field]: Number(e.target.value),
                            })
                          )
                        }
                        className="w-full accent-[#E5A93C]"
                      />
                    </div>
                  ))}

                  <button
                    type="button"
                    disabled={savingCrop}
                    onClick={() => handleSavePreparedCrop(croppingRef)}
                    className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-[#E5A93C] hover:bg-[#EEB752] text-[#0B0C0E] text-[12px] font-semibold transition-colors disabled:opacity-60"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>
                      {savingCrop
                        ? 'Generando copia recortada...'
                        : 'Guardar copia recortada'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
