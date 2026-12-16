import React, { useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Eye,
  Film,
  ImagePlus,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { SHOT_SIZE_OPTIONS } from '../data/catalogs';

function getShotSizeMeta(shotSize: string) {
  return (
    SHOT_SIZE_OPTIONS.find((s) => s.id === shotSize) ?? {
      id: shotSize,
      label: shotSize,
      shortCode: shotSize.toUpperCase(),
    }
  );
}
import { prepareVisionDataUrl } from '../services/geminiClient';
import { Project, Scene, SceneImageVersion, WorkspaceSection } from '../types/project';
import { LightboxImageItem } from './ImageLightbox';
import { ResilientImage } from './ResilientImage';
import { formatDuration } from './Sidebar';

interface StoryboardViewProps {
  project: Project;
  activeScene: Scene | null;
  onSelectScene: (sceneId: string) => void;
  onUpdateScene: (sceneId: string, updater: (scene: Scene) => Scene) => void;
  onCreateScene: () => void;
  onDeleteScene: (sceneId: string) => void;
  onApproveVersion: (sceneId: string, version: SceneImageVersion) => void;
  onOpenLightbox: (image: LightboxImageItem) => void;
  onNavigate: (section: WorkspaceSection) => void;
  onNotify: (type: 'success' | 'info' | 'warning' | 'error', message: string) => void;
}

export const StoryboardView: React.FC<StoryboardViewProps> = ({
  project,
  activeScene,
  onSelectScene,
  onUpdateScene,
  onCreateScene,
  onDeleteScene,
  onApproveVersion,
  onOpenLightbox,
  onNavigate,
  onNotify,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadTargetSceneId, setUploadTargetSceneId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const totalDuration = project.scenes.reduce((acc, s) => acc + (s.durationSeconds || 0), 0);
  const approvedCount = project.scenes.filter((s) => s.status === 'approved').length;

  const triggerUpload = (sceneId: string) => {
    setUploadTargetSceneId(sceneId);
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = uploadTargetSceneId;
    e.target.value = '';
    if (!file || !targetId) return;

    setUploading(true);
    try {
      const dataUrl = await prepareVisionDataUrl(file, 1600, 0.88);
      const targetScene = project.scenes.find((s) => s.id === targetId);
      const nextIndex = (targetScene?.versions.length ?? 0) + 1;
      const newVersion: SceneImageVersion = {
        id: `ver_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        label: `v${nextIndex}`,
        dataUrl,
        fileName: file.name,
        uploadedAt: Date.now(),
        notes: '',
        promptSnapshot: targetScene?.generatedPrompt,
        referenceIdsSnapshot: targetScene?.selectedReferenceIds,
      };
      onUpdateScene(targetId, (prev) => ({
        ...prev,
        versions: [newVersion, ...prev.versions],
        activeVersionId: newVersion.id,
        status: prev.status === 'draft' ? 'review' : prev.status,
      }));
      onApproveVersion(targetId, newVersion);
      onNotify('success', `Imagen cargada y aprobada en Escena ${String(targetScene?.number ?? 0).padStart(2, '0')}.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'No se pudo cargar la imagen.');
    } finally {
      setUploading(false);
      setUploadTargetSceneId(null);
    }
  };

  const handleDeleteVersion = (scene: Scene, versionId: string) => {
    onUpdateScene(scene.id, (prev) => {
      const nextVersions = prev.versions.filter((v) => v.id !== versionId);
      const wasApproved = prev.activeVersionId === versionId;
      return {
        ...prev,
        versions: nextVersions,
        activeVersionId: wasApproved ? (nextVersions[0]?.id ?? null) : prev.activeVersionId,
        status:
          wasApproved && nextVersions.length === 0 ? 'draft' : prev.status,
      };
    });
  };

  return (
    <div className="flex-1 overflow-y-auto p-5 lg:p-7">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void handleFileChange(e)}
      />

      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/[0.08]">
          <div>
            <h2 className="text-[18px] font-semibold text-[#F4F5F7] tracking-tight">
              Storyboard de producción
            </h2>
            <p className="text-[12.5px] text-[#9AA2AE] mt-0.5 font-mono tabular-nums">
              {project.scenes.length} escenas · {approvedCount} aprobadas · {formatDuration(totalDuration)}
            </p>
          </div>

          <button
            type="button"
            onClick={onCreateScene}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E5A93C] hover:bg-[#EEB752] text-[#0B0C0E] text-[12.5px] font-semibold transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Agregar escena</span>
          </button>
        </div>

        {/* Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {project.scenes.map((scene) => {
            const approvedVer = scene.activeVersionId
              ? scene.versions.find((v) => v.id === scene.activeVersionId)
              : scene.versions[0];
            const shotMeta = getShotSizeMeta(scene.shotSize);
            const isSelected = activeScene?.id === scene.id;

            return (
              <div
                key={scene.id}
                onClick={() => onSelectScene(scene.id)}
                className={`group rounded-2xl border bg-[#111317] overflow-hidden flex flex-col transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-[#E5A93C]/55'
                    : 'border-white/[0.08] hover:border-white/[0.16]'
                }`}
              >
                {/* Frame preview */}
                <div className="relative aspect-video bg-[#0B0C0E] overflow-hidden">
                  {approvedVer ? (
                    <ResilientImage
                      src={approvedVer.dataUrl}
                      alt={scene.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[#6B7380]">
                      <ImagePlus className="w-7 h-7 opacity-45" />
                      <span className="text-[11.5px]">Sin render cargado</span>
                    </div>
                  )}

                  <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-md bg-black/75 backdrop-blur-sm border border-white/10 font-mono text-[11px] font-semibold text-[#F4F5F7] tabular-nums">
                      {String(scene.number).padStart(2, '0')}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-black/70 backdrop-blur-sm border border-white/10 font-mono text-[10.5px] text-[#C8CFD8]">
                      {shotMeta.shortCode} · {scene.durationSeconds}s
                    </span>
                  </div>

                  {scene.status === 'approved' && (
                    <div className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#34D399]/20 border border-[#34D399]/40 text-[#86EFAC] text-[10.5px] font-medium backdrop-blur-sm">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Aprobada</span>
                    </div>
                  )}

                  {approvedVer && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenLightbox({
                          src: approvedVer.dataUrl,
                          title: `Escena ${String(scene.number).padStart(2, '0')} — ${scene.name}`,
                          subtitle: `${shotMeta.label} · ${scene.aspectRatio}`,
                          fileName: approvedVer.fileName,
                        });
                      }}
                      className="absolute bottom-2.5 right-2.5 p-1.5 rounded-lg bg-black/70 hover:bg-black/90 text-[#F4F5F7] border border-white/15 opacity-0 group-hover:opacity-100 transition-opacity"
                      title="Ampliar imagen"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Body */}
                <div className="p-4 flex-1 flex flex-col gap-3">
                  <div>
                    <h3 className="text-[13.5px] font-semibold text-[#F4F5F7] truncate">
                      {scene.name || `Escena ${String(scene.number).padStart(2, '0')}`}
                    </h3>
                    <p className="text-[11.5px] text-[#9AA2AE] line-clamp-2 mt-1">
                      {scene.narrativeDescription || scene.composition || 'Sin descripción aún.'}
                    </p>
                  </div>

                  {/* Version thumbnails if multiple */}
                  {scene.versions.length > 1 && (
                    <div className="flex items-center gap-1.5 overflow-x-auto pt-1">
                      {scene.versions.map((ver) => {
                        const isApp = ver.id === scene.activeVersionId;
                        return (
                          <div
                            key={ver.id}
                            className={`relative w-12 h-9 rounded-md overflow-hidden border shrink-0 ${
                              isApp ? 'border-[#34D399]' : 'border-white/[0.12]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onApproveVersion(scene.id, ver);
                              }}
                              className="w-full h-full block"
                              title={`Aprobar ${ver.label}`}
                            >
                              <ResilientImage
                                src={ver.dataUrl}
                                alt={ver.label}
                                className="w-full h-full object-cover"
                              />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteVersion(scene, ver.id);
                              }}
                              className="absolute top-0 right-0 p-0.5 bg-black/75 text-red-300 hover:text-red-200"
                              title="Eliminar versión"
                            >
                              <Trash2 className="w-2.5 h-2.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Actions */}
                  <div className="mt-auto pt-2 border-t border-white/[0.06] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={uploading}
                      onClick={(e) => {
                        e.stopPropagation();
                        triggerUpload(scene.id);
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-[11.5px] text-[#ECEEF2] transition-colors"
                    >
                      <Upload className="w-3.5 h-3.5 text-[#E5A93C]" />
                      <span>Subir imagen</span>
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectScene(scene.id);
                          onNavigate('prompt_builder');
                        }}
                        title="Ir a Prompt de Imagen"
                        className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] text-[#9AA2AE] hover:text-[#ECEEF2] transition-colors"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectScene(scene.id);
                          onNavigate('animation_director');
                        }}
                        title="Ir a Director de Animación"
                        className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] text-[#9AA2AE] hover:text-[#ECEEF2] transition-colors"
                      >
                        <Film className="w-3.5 h-3.5" />
                      </button>
                      {approvedVer && scene.status !== 'approved' && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onApproveVersion(scene.id, approvedVer);
                          }}
                          title="Aprobar escena"
                          className="p-1.5 rounded-lg bg-[#34D399]/15 hover:bg-[#34D399]/25 text-[#34D399] transition-colors"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {project.scenes.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteScene(scene.id);
                          }}
                          title="Eliminar escena"
                          className="p-1.5 rounded-lg hover:bg-red-500/15 text-[#7E8794] hover:text-red-300 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
