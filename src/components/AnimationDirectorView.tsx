import React, { useMemo, useState } from 'react';
import { Check, Copy, Film, RefreshCw } from 'lucide-react';
import {
  ANIMATION_INTENSITY_OPTIONS,
  CAMERA_MOVEMENT_OPTIONS,
} from '../data/catalogs';
import { buildContextualAnimationPrompt } from '../services/adaptivePromptEngine';
import {
  AnimationIntensityId,
  CameraMovementId,
  Project,
  Scene,
} from '../types/project';
import { InspectorPanel } from './InspectorPanel';
import { ResilientImage } from './ResilientImage';
import { VoiceDictationButton } from './VoiceDictationButton';

interface AnimationDirectorViewProps {
  project: Project;
  activeScene: Scene;
  inspectorOpen: boolean;
  onCloseInspector: () => void;
  onSelectScene: (sceneId: string) => void;
  onUpdateScene: (sceneId: string, updater: (scene: Scene) => Scene) => void;
  onNotify: (type: 'success' | 'info' | 'warning' | 'error', message: string) => void;
}

export const AnimationDirectorView: React.FC<AnimationDirectorViewProps> = ({
  project,
  activeScene,
  inspectorOpen,
  onCloseInspector,
  onSelectScene,
  onUpdateScene,
  onNotify,
}) => {
  const [copied, setCopied] = useState(false);

  const animResult = useMemo(
    () => buildContextualAnimationPrompt(project, activeScene),
    [project, activeScene]
  );

  const effectivePrompt = activeScene.animation.isPromptManuallyEdited
    ? activeScene.animation.generatedPrompt || animResult.prompt
    : animResult.prompt;

  const approvedVer = activeScene.activeVersionId
    ? activeScene.versions.find((v) => v.id === activeScene.activeVersionId)
    : activeScene.versions[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(effectivePrompt);
      setCopied(true);
      onNotify('success', 'Prompt de animación copiado al portapapeles.');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify('error', 'No se pudo copiar al portapapeles.');
    }
  };

  const handleRegenerate = () => {
    const fresh = buildContextualAnimationPrompt(project, activeScene).prompt;
    onUpdateScene(activeScene.id, (prev) => ({
      ...prev,
      animation: {
        ...prev.animation,
        generatedPrompt: fresh,
        isPromptManuallyEdited: false,
      },
    }));
    onNotify('success', 'Prompt de video regenerado desde la configuración actual.');
  };

  const updateAnim = (patch: Partial<Scene['animation']>) => {
    onUpdateScene(activeScene.id, (prev) => ({
      ...prev,
      animation: {
        ...prev.animation,
        ...patch,
      },
    }));
  };

  return (
    <div className="flex flex-1 min-h-0 overflow-hidden">
      <div className="flex-1 overflow-y-auto p-5 lg:p-7">
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Scene Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-3 border-b border-white/[0.08]">
            {project.scenes.map((scene) => {
              const selected = scene.id === activeScene.id;
              return (
                <button
                  key={scene.id}
                  type="button"
                  onClick={() => onSelectScene(scene.id)}
                  className={`px-3 py-1.5 rounded-lg text-[12px] font-medium whitespace-nowrap shrink-0 border transition-colors ${
                    selected
                      ? 'bg-[#1A1D24] border-[#E5A93C]/55 text-[#F4F5F7]'
                      : 'bg-white/[0.02] border-white/[0.07] text-[#9AA2AE] hover:text-[#ECEEF2]'
                  }`}
                >
                  <span className="font-mono mr-1.5">{String(scene.number).padStart(2, '0')}</span>
                  <span>{scene.name}</span>
                </button>
              );
            })}
          </div>

          {/* Starting Keyframe Card */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#111317] p-4 flex items-center gap-4">
            <div className="w-28 aspect-video rounded-lg overflow-hidden bg-[#0B0C0E] border border-white/[0.08] shrink-0">
              {approvedVer ? (
                <ResilientImage
                  src={approvedVer.dataUrl}
                  alt={activeScene.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[#6B7380]">
                  <Film className="w-5 h-5 opacity-50" />
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold text-[#F4F5F7] truncate">
                Escena {String(activeScene.number).padStart(2, '0')} — {activeScene.name}
              </p>
              <p className="text-[12px] text-[#9AA2AE] mt-0.5">
                {animResult.validationReport.sourceKeyframeStatusEs}
              </p>
            </div>
          </div>

          {/* Motion Controls */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-[11.5px] font-medium text-[#9AA2AE]">
                Movimiento de cámara
              </label>
              <select
                value={activeScene.animation.cameraMovement}
                onChange={(e) =>
                  updateAnim({
                    cameraMovement: e.target.value as CameraMovementId,
                    isPromptManuallyEdited: false,
                  })
                }
                className="w-full px-3 py-2 rounded-xl bg-[#111317] border border-white/[0.1] text-[12.5px] text-[#ECEEF2] focus:outline-none focus:border-[#E5A93C]/60"
              >
                {CAMERA_MOVEMENT_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11.5px] font-medium text-[#9AA2AE]">Intensidad</label>
              <select
                value={activeScene.animation.intensity}
                onChange={(e) =>
                  updateAnim({
                    intensity: e.target.value as AnimationIntensityId,
                    isPromptManuallyEdited: false,
                  })
                }
                className="w-full px-3 py-2 rounded-xl bg-[#111317] border border-white/[0.1] text-[12.5px] text-[#ECEEF2] focus:outline-none focus:border-[#E5A93C]/60"
              >
                {ANIMATION_INTENSITY_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11.5px] font-medium text-[#9AA2AE]">Duración (seg)</label>
              <input
                type="number"
                min={2}
                max={30}
                value={activeScene.animation.durationSeconds}
                onChange={(e) =>
                  updateAnim({
                    durationSeconds: Math.max(2, Math.min(30, Number(e.target.value) || 6)),
                    isPromptManuallyEdited: false,
                  })
                }
                className="w-full px-3 py-2 rounded-xl bg-[#111317] border border-white/[0.1] text-[12.5px] text-[#ECEEF2] font-mono tabular-nums focus:outline-none focus:border-[#E5A93C]/60"
              />
            </div>
          </div>

          {/* Detail inputs */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11.5px] font-medium text-[#9AA2AE]">
                  Notas de trayectoria de cámara
                </label>
                <VoiceDictationButton
                  compact
                  onTranscript={(text) =>
                    updateAnim({
                      cameraNotes: activeScene.animation.cameraNotes
                        ? `${activeScene.animation.cameraNotes} ${text}`
                        : text,
                      isPromptManuallyEdited: false,
                    })
                  }
                  onNotify={onNotify}
                />
              </div>
              <textarea
                rows={3}
                value={activeScene.animation.cameraNotes}
                onChange={(e) =>
                  updateAnim({ cameraNotes: e.target.value, isPromptManuallyEdited: false })
                }
                placeholder="Ej: Dolly-in suave y constante hacia el detalle frontal..."
                className="w-full px-3 py-2 rounded-xl bg-[#111317] border border-white/[0.1] text-[12.5px] text-[#ECEEF2] focus:outline-none focus:border-[#E5A93C]/60 resize-y"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11.5px] font-medium text-[#9AA2AE]">
                Movimiento ambiental / atmósfera
              </label>
              <textarea
                rows={3}
                value={activeScene.animation.environmentalMovement}
                onChange={(e) =>
                  updateAnim({
                    environmentalMovement: e.target.value,
                    isPromptManuallyEdited: false,
                  })
                }
                placeholder="Ej: Polvo flotante sutil, reflejos suaves en la carrocería o agua..."
                className="w-full px-3 py-2 rounded-xl bg-[#111317] border border-white/[0.1] text-[12.5px] text-[#ECEEF2] focus:outline-none focus:border-[#E5A93C]/60 resize-y"
              />
            </div>
          </div>

          {/* Generated Video Prompt */}
          <div className="rounded-2xl border border-white/[0.1] bg-[#111317] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[13px] font-semibold text-[#F4F5F7]">
                  Prompt de Animación (Google Flow / Veo)
                </h3>
                <p className="text-[11.5px] text-[#7E8794]">
                  Listo para copiar en modo Image-to-Video con tu keyframe aprobado.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleRegenerate}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-[12px] text-[#D1D5DB] transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Regenerar</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#E5A93C] hover:bg-[#EEB752] text-[#0B0C0E] text-[12px] font-semibold transition-colors"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copiado' : 'Copiar prompt'}</span>
                </button>
              </div>
            </div>

            <textarea
              rows={8}
              value={effectivePrompt}
              onChange={(e) =>
                updateAnim({
                  generatedPrompt: e.target.value,
                  isPromptManuallyEdited: true,
                })
              }
              className="w-full px-3.5 py-3 rounded-xl bg-[#0B0C0E] border border-white/[0.08] text-[12.5px] leading-relaxed font-mono text-[#E2E6ED] focus:outline-none focus:border-[#E5A93C]/50 resize-y"
            />
          </div>
        </div>
      </div>

      <InspectorPanel
        open={inspectorOpen}
        onClose={onCloseInspector}
        title="Resumen de animación"
      >
        <div className="space-y-4">
          <div className="rounded-xl bg-[#14171D] border border-white/[0.08] p-3.5 space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#8C95A4]">
              Escena {String(activeScene.number).padStart(2, '0')}
            </div>
            <div className="text-[13.5px] font-semibold text-[#F4F5F7]">
              {activeScene.name}
            </div>
            <div className="text-[12px] text-[#9AA2AE]">
              Duración: {activeScene.animation.durationSeconds}s · {activeScene.aspectRatio} ·{' '}
              {activeScene.resolution}
            </div>
          </div>

          <div className="rounded-xl bg-[#14171D] border border-white/[0.08] p-3.5 space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#8C95A4]">
              Auditoría de animación
            </div>
            <p className="text-[12px] text-[#C8CDD5] leading-relaxed">
              {animResult.validationReport.sourceKeyframeStatusEs}
            </p>
            <div className="text-[11.5px] text-[#9AA2AE]">
              {project.productionType === 'tech_vehicle'
                ? 'Audio: Silencio absoluto (0 audio)'
                : project.productionType === 'ambiance'
                  ? 'Audio: Solo ambiente natural real (sin música)'
                  : 'Audio: Controlado por el clip de vídeo'}
            </div>
            {animResult.validationReport.unresolvedWarnings.length > 0 && (
              <ul className="space-y-1 pt-1 text-[11.5px] text-[#F4C874] list-disc pl-4">
                {animResult.validationReport.unresolvedWarnings.map((w, idx) => (
                  <li key={idx}>{w.titleEs}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </InspectorPanel>
    </div>
  );
};
