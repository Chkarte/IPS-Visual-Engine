import React, { useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Check,
  Download,
  Expand,
  MessageSquarePlus,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  buildAutoReferenceComment,
  REFERENCE_CATEGORIES,
  REFERENCE_ROLE_OPTIONS,
} from '../data/catalogs';
import { downloadSingleReference, readFileAsDataUrl } from '../services/storage';
import {
  Project,
  ReferenceCategoryId,
  ReferenceRole,
  Scene,
  VisualReference,
} from '../types/project';
import { LightboxImage } from './ImageLightbox';
import { InspectorPanel } from './InspectorPanel';
import { ResilientImage } from './ResilientImage';

interface ReferenceLibraryViewProps {
  project: Project;
  activeScene: Scene | null;
  inspectorOpen: boolean;
  onCloseInspector: () => void;
  onUpdateProject: (updater: (prev: Project) => Project) => void;
  onOpenLightbox: (img: LightboxImage) => void;
  onNotify: (type: 'success' | 'info' | 'warning' | 'error', message: string) => void;
}

export const ReferenceLibraryView: React.FC<ReferenceLibraryViewProps> = ({
  project,
  activeScene,
  inspectorOpen,
  onCloseInspector,
  onUpdateProject,
  onOpenLightbox,
  onNotify,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<ReferenceCategoryId | 'all'>('all');
  const [selectedRefId, setSelectedRefId] = useState<string | null>(
    project.references[0]?.id ?? null
  );
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const uploadCategory: ReferenceCategoryId =
    selectedCategory === 'all' ? 'master' : selectedCategory;

  const archivedCount = useMemo(
    () => project.references.filter((r) => Boolean(r.archived)).length,
    [project.references]
  );

  const missingCommentsCount = useMemo(
    () => project.references.filter((r) => !r.description || !r.description.trim()).length,
    [project.references]
  );

  const handleFillMissingComments = () => {
    if (missingCommentsCount === 0) return;
    const count = missingCommentsCount;
    onUpdateProject((prev) => ({
      ...prev,
      references: prev.references.map((ref) =>
        ref.description && ref.description.trim()
          ? ref
          : { ...ref, description: buildAutoReferenceComment(ref, prev.name) }
      ),
      updatedAt: Date.now(),
    }));
    onNotify(
      'success',
      `Se completaron los comentarios en ${count} referencia${count === 1 ? '' : 's'}.`
    );
  };

  const activeTotalCount = project.references.length - archivedCount;

  const filteredRefs = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return project.references
      .filter((ref) => {
        if (!showArchived && ref.archived) return false;
        if (selectedCategory !== 'all' && ref.category !== selectedCategory) return false;
        if (
          query &&
          !ref.name.toLowerCase().includes(query) &&
          !ref.description.toLowerCase().includes(query)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => Number(Boolean(a.archived)) - Number(Boolean(b.archived)) || b.priority - a.priority || a.uploadedAt - b.uploadedAt);
  }, [project.references, selectedCategory, searchTerm, showArchived]);

  const selectedRef =
    project.references.find((r) => r.id === selectedRefId) ??
    filteredRefs[0] ??
    null;

  const activeCategoryMeta =
    selectedCategory === 'all'
      ? null
      : REFERENCE_CATEGORIES.find((c) => c.id === selectedCategory) ?? null;

  const handleFilesAdded = async (files: FileList | File[]) => {
    const imageFiles = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (imageFiles.length === 0) {
      onNotify('warning', 'Selecciona uno o más archivos de imagen válidos (JPG, PNG, WebP).');
      return;
    }

    const catMeta = REFERENCE_CATEGORIES.find((c) => c.id === uploadCategory)!;
    const baseTime = Date.now();
    const created: VisualReference[] = [];

    for (let i = 0; i < imageFiles.length; i++) {
      const file = imageFiles[i];
      const { dataUrl, width, height } = await readFileAsDataUrl(file);
      const cleanBase = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
      created.push({
        id: `ref_${baseTime}_${i}_${Math.random().toString(36).slice(2, 6)}`,
        category: uploadCategory,
        role: catMeta.defaultRole,
        name: cleanBase || `Referencia ${i + 1}`,
        description: '',
        priority: uploadCategory === 'master' ? 5 : 3,
        dataUrl,
        fileName: file.name,
        mimeType: file.type || 'image/jpeg',
        uploadedAt: baseTime + i,
        width,
        height,
      });
    }

    onUpdateProject((prev) => ({
      ...prev,
      references: [...prev.references, ...created],
      updatedAt: Date.now(),
    }));
    setSelectedRefId(created[0].id);
    onNotify(
      'success',
      created.length === 1
        ? `Referencia añadida a ${catMeta.shortLabel}.`
        : `${created.length} referencias añadidas a ${catMeta.shortLabel}.`
    );
  };

  const updateRef = (refId: string, patch: Partial<VisualReference>) => {
    onUpdateProject((prev) => ({
      ...prev,
      references: prev.references.map((r) => (r.id === refId ? { ...r, ...patch } : r)),
      updatedAt: Date.now(),
    }));
  };

  const deleteRef = (refId: string) => {
    onUpdateProject((prev) => ({
      ...prev,
      references: prev.references.filter((r) => r.id !== refId),
      scenes: prev.scenes.map((scene) => {
        if (!scene.referenceControls || !(refId in scene.referenceControls)) {
          return {
            ...scene,
            selectedReferenceIds: scene.selectedReferenceIds.filter((id) => id !== refId),
          };
        }
        const nextControls = { ...scene.referenceControls };
        delete nextControls[refId];
        return {
          ...scene,
          selectedReferenceIds: scene.selectedReferenceIds.filter((id) => id !== refId),
          referenceControls: nextControls,
        };
      }),
      updatedAt: Date.now(),
    }));
    if (selectedRefId === refId) {
      setSelectedRefId(null);
    }
    onNotify('info', 'Referencia eliminada de la biblioteca.');
  };

  const toggleRefInScene = (sceneId: string, refId: string) => {
    onUpdateProject((prev) => ({
      ...prev,
      scenes: prev.scenes.map((scene) => {
        if (scene.id !== sceneId) return scene;
        const exists = scene.selectedReferenceIds.includes(refId);
        return {
          ...scene,
          selectedReferenceIds: exists
            ? scene.selectedReferenceIds.filter((id) => id !== refId)
            : [...scene.selectedReferenceIds, refId],
        };
      }),
      updatedAt: Date.now(),
    }));
  };

  const toggleArchiveRef = (ref: VisualReference) => {
    const nextArchived = !ref.archived;
    updateRef(ref.id, { archived: nextArchived });
    onNotify(
      'info',
      nextArchived
        ? `"${ref.name}" archivada. Ya no aparecerá al seleccionar referencias de escena.`
        : `"${ref.name}" restaurada a la biblioteca activa.`
    );
  };

  const getCategoryCount = (catId: ReferenceCategoryId) =>
    project.references.filter((r) => r.category === catId && (showArchived || !r.archived)).length;

  return (
    <div className="flex flex-1 min-h-0 overflow-hidden">
      {/* Category Rail + Gallery */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {/* Independent Categories Column */}
        <div className="w-full lg:w-[250px] shrink-0 bg-[#0E1013] border-b lg:border-b-0 lg:border-r border-white/[0.08] overflow-y-auto p-3">
          <div className="text-[11px] font-medium text-[#7D8590] px-2.5 pb-2">
            Categorías independientes (11)
          </div>
          <div className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-x-visible pb-1 lg:pb-0">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 lg:w-full ${
                selectedCategory === 'all'
                  ? 'bg-[#1D2026] text-[#F4F5F7]'
                  : 'text-[#9AA2AE] hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              <span className="truncate">Todas las referencias</span>
              <span className="font-mono text-[11px] tabular-nums text-[#7D8590]">
                {showArchived ? project.references.length : activeTotalCount}
              </span>
            </button>

            {REFERENCE_CATEGORIES.map((cat) => {
              const count = getCategoryCount(cat.id);
              const isSelected = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-[12px] transition-colors whitespace-nowrap shrink-0 lg:w-full text-left ${
                    isSelected
                      ? 'bg-[#1D2026] text-[#F4F5F7] font-medium'
                      : 'text-[#9AA2AE] hover:text-white hover:bg-white/[0.04]'
                  }`}
                >
                  <span className="truncate">{cat.label}</span>
                  <span
                    className={`font-mono text-[11px] tabular-nums shrink-0 ${
                      isSelected ? 'text-[#E5A93C]' : 'text-[#6D7580]'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Gallery Area */}
        <div className="flex-1 overflow-y-auto p-5 lg:p-6 space-y-5">
          {/* Category Header & Controls */}
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <h2 className="font-display text-[19px] font-semibold text-[#F4F5F7]">
                {activeCategoryMeta ? activeCategoryMeta.label : 'Todas las referencias visuales'}
              </h2>
              <p className="text-[13px] text-[#9AA2AE] mt-0.5 max-w-2xl">
                {activeCategoryMeta
                  ? activeCategoryMeta.description
                  : 'Administra referencias por categoría, prioridad y rol para asignarlas selectivamente a cada escena.'}
              </p>
            </div>
            <div className="flex items-center gap-2.5 flex-wrap">
              {missingCommentsCount > 0 && (
                <button
                  type="button"
                  onClick={handleFillMissingComments}
                  title="Generar comentarios automáticos solo para referencias sin descripción"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5A93C]/40 bg-[#E5A93C]/10 hover:bg-[#E5A93C]/20 text-[#F4C874] text-[12px] font-medium transition-colors whitespace-nowrap"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5 shrink-0" />
                  <span>Completar comentarios ({missingCommentsCount})</span>
                </button>
              )}
              {archivedCount > 0 && (
                <button
                  type="button"
                  onClick={() => setShowArchived((v) => !v)}
                  title="Mostrar u ocultar referencias archivadas"
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[12px] transition-colors whitespace-nowrap ${
                    showArchived
                      ? 'bg-[#E5A93C]/15 border-[#E5A93C]/50 text-[#F4C874]'
                      : 'bg-[#14171C] border-white/[0.09] text-[#9AA2AE] hover:text-white'
                  }`}
                >
                  <Archive className="w-3.5 h-3.5 shrink-0" />
                  <span>Archivadas ({archivedCount})</span>
                </button>
              )}
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar referencia..."
                className="w-48 rounded-lg bg-[#14171C] border border-white/[0.09] px-3 py-1.5 text-[12px] text-[#ECEEF2] placeholder:text-[#5B636E] focus:outline-none focus:border-[#E5A93C]"
              />
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files) handleFilesAdded(e.target.files);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-[#E5A93C] hover:bg-[#EEB752] text-[#0B0C0E] text-[12px] font-semibold transition-colors whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Subir imágenes</span>
              </button>
            </div>
          </div>

          {/* Drag & Drop Upload Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingOver(true);
            }}
            onDragLeave={() => setIsDraggingOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingOver(false);
              if (e.dataTransfer.files?.length) {
                handleFilesAdded(e.dataTransfer.files);
              }
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`rounded-xl border border-dashed px-5 py-5 text-center cursor-pointer transition-colors ${
              isDraggingOver
                ? 'border-[#E5A93C] bg-[#E5A93C]/10'
                : 'border-white/[0.14] bg-[#111418] hover:border-white/[0.24] hover:bg-[#14181E]'
            }`}
          >
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2 text-[13px] text-[#C8CDD5]">
              <Upload className="w-4 h-4 text-[#E5A93C] shrink-0" />
              <span>
                Arrastra y suelta múltiples imágenes aquí o haz clic para explorar — destino:{' '}
                <strong className="text-white font-medium">
                  {REFERENCE_CATEGORIES.find((c) => c.id === uploadCategory)?.label}
                </strong>
              </span>
            </div>
          </div>

          {/* Thumbnails Grid */}
          {filteredRefs.length === 0 ? (
            <div className="rounded-xl bg-[#111317] border border-white/[0.07] p-10 text-center">
              <p className="text-[14px] text-[#C8CDD5] font-medium">
                No hay referencias en esta categoría todavía
              </p>
              <p className="text-[12px] text-[#7D8590] mt-1">
                Sube una o varias imágenes para construir el catálogo visual del proyecto.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredRefs.map((ref) => {
                const isSelected = selectedRef?.id === ref.id;
                const inActiveScene = activeScene
                  ? activeScene.selectedReferenceIds.includes(ref.id)
                  : false;
                const catMeta = REFERENCE_CATEGORIES.find((c) => c.id === ref.category);
                const roleMeta = REFERENCE_ROLE_OPTIONS.find((r) => r.id === ref.role);

                return (
                  <div
                    key={ref.id}
                    onClick={() => setSelectedRefId(ref.id)}
                    className={`group rounded-xl overflow-hidden bg-[#121418] border transition-colors cursor-pointer flex flex-col ${
                      ref.archived ? 'opacity-65' : ''
                    } ${
                      isSelected
                        ? 'border-[#E5A93C]/75'
                        : 'border-white/[0.08] hover:border-white/[0.2]'
                    }`}
                  >
                    <div className="relative aspect-[4/3] bg-[#0C0E11] overflow-hidden">
                      <ResilientImage
                        src={ref.dataUrl}
                        alt={ref.name}
                        className={`w-full h-full object-cover ${ref.archived ? 'grayscale-[40%]' : ''}`}
                      />
                      <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />

                      {/* Top Action Bar */}
                      <div
                        className="absolute top-2.5 right-2.5 flex items-center gap-1.5 opacity-95"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          title={ref.archived ? 'Restaurar referencia' : 'Archivar (ocultar en selector de escenas)'}
                          onClick={() => toggleArchiveRef(ref)}
                          className="p-1.5 rounded-md bg-black/70 hover:bg-black/90 text-white border border-white/[0.12] transition-colors"
                        >
                          {ref.archived ? (
                            <ArchiveRestore className="w-3.5 h-3.5 text-[#E5A93C]" />
                          ) : (
                            <Archive className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          title="Vista a pantalla completa"
                          onClick={() =>
                            onOpenLightbox({
                              src: ref.dataUrl,
                              title: ref.name,
                              subtitle: `${catMeta?.label ?? ref.category} · ${roleMeta?.label ?? ref.role} · Prioridad ${ref.priority}/5`,
                              description: ref.description,
                              onDownload: () => downloadSingleReference(ref),
                            })
                          }
                          className="p-1.5 rounded-md bg-black/70 hover:bg-black/90 text-white border border-white/[0.12] transition-colors"
                        >
                          <Expand className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Eliminar referencia"
                          onClick={() => deleteRef(ref.id)}
                          className="p-1.5 rounded-md bg-black/70 hover:bg-[#991B1B] text-white border border-white/[0.12] transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Bottom Metadata */}
                      <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between text-[11px] text-[#E5E8ED]">
                        <span className="truncate">
                          {catMeta?.shortLabel}
                          {ref.archived ? ' · Archivada' : ''}
                        </span>
                        <span className="font-mono tabular-nums text-[#E5A93C] shrink-0">
                          P{ref.priority}/5
                        </span>
                      </div>
                    </div>

                    <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                      <div>
                        <h4 className="font-display text-[13px] font-semibold text-[#F4F5F7] truncate">
                          {ref.name}
                        </h4>
                        <div className="text-[11px] text-[#8D96A3] mt-0.5 truncate">
                          {roleMeta?.label}
                          {ref.archived ? ' · Oculta en escenas' : ''}
                        </div>
                        {ref.description && (
                          <p className="text-[12px] text-[#9AA2AE] mt-1.5 line-clamp-2 leading-snug">
                            {ref.description}
                          </p>
                        )}
                      </div>

                      {activeScene && (
                        <div
                          className="pt-2.5 border-t border-white/[0.06] flex items-center justify-between"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => toggleRefInScene(activeScene.id, ref.id)}
                            className={`w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12px] font-medium transition-colors ${
                              inActiveScene
                                ? 'bg-[#E5A93C]/15 text-[#F4C874] border border-[#E5A93C]/40'
                                : 'bg-[#171A20] text-[#9AA2AE] hover:text-white border border-white/[0.08]'
                            }`}
                          >
                            {inActiveScene && <Check className="w-3.5 h-3.5" />}
                            <span className="truncate">
                              {inActiveScene
                                ? `Activa en Escena ${String(activeScene.number).padStart(2, '0')}`
                                : `Usar en Escena ${String(activeScene.number).padStart(2, '0')}`}
                            </span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Contextual Right Inspector */}
      <InspectorPanel
        open={inspectorOpen}
        onClose={onCloseInspector}
        title="Propiedades de referencia"
      >
          {selectedRef ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-[14px] font-semibold text-[#F4F5F7]">
                  Propiedades de referencia
                </h3>
                <button
                  type="button"
                  onClick={() => downloadSingleReference(selectedRef)}
                  title="Descargar imagen original"
                  className="p-1.5 rounded-md bg-[#181B21] hover:bg-[#22262F] border border-white/[0.08] text-[#C8CDD5] transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
              </div>

              <div
                onClick={() =>
                  onOpenLightbox({
                    src: selectedRef.dataUrl,
                    title: selectedRef.name,
                    description: selectedRef.description,
                    onDownload: () => downloadSingleReference(selectedRef),
                  })
                }
                className="relative aspect-[4/3] rounded-lg overflow-hidden bg-[#0D0F12] border border-white/[0.08] cursor-zoom-in"
              >
                <ResilientImage
                  src={selectedRef.dataUrl}
                  alt={selectedRef.name}
                  className="w-full h-full object-cover"
                />
              </div>

              <div>
                <label className="block text-[12px] text-[#9AA2AE] mb-1">Nombre</label>
                <input
                  type="text"
                  value={selectedRef.name}
                  onChange={(e) => updateRef(selectedRef.id, { name: e.target.value })}
                  className="w-full rounded-lg bg-[#16191E] border border-white/[0.09] px-3 py-1.5 text-[13px] text-[#ECEEF2] focus:outline-none focus:border-[#E5A93C]"
                />
              </div>

              <div>
                <label className="block text-[12px] text-[#9AA2AE] mb-1">Categoría</label>
                <select
                  value={selectedRef.category}
                  onChange={(e) => {
                    const nextCat = e.target.value as ReferenceCategoryId;
                    const meta = REFERENCE_CATEGORIES.find((c) => c.id === nextCat);
                    updateRef(selectedRef.id, {
                      category: nextCat,
                      role: meta ? meta.defaultRole : selectedRef.role,
                    });
                  }}
                  className="w-full rounded-lg bg-[#16191E] border border-white/[0.09] px-3 py-1.5 text-[12px] text-[#ECEEF2] focus:outline-none focus:border-[#E5A93C]"
                >
                  {REFERENCE_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[12px] text-[#9AA2AE] mb-1">
                  Rol en el Constructor de Prompts
                </label>
                <select
                  value={selectedRef.role}
                  onChange={(e) =>
                    updateRef(selectedRef.id, { role: e.target.value as ReferenceRole })
                  }
                  className="w-full rounded-lg bg-[#16191E] border border-white/[0.09] px-3 py-1.5 text-[12px] text-[#ECEEF2] focus:outline-none focus:border-[#E5A93C]"
                >
                  {REFERENCE_ROLE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-[#7D8590] mt-1 leading-snug">
                  {REFERENCE_ROLE_OPTIONS.find((r) => r.id === selectedRef.role)?.description}
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[12px] text-[#9AA2AE]">Prioridad de influencia</label>
                  <span className="font-mono text-[12px] tabular-nums text-[#E5A93C]">
                    {selectedRef.priority} / 5
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {([1, 2, 3, 4, 5] as const).map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => updateRef(selectedRef.id, { priority: level })}
                      className={`flex-1 py-1.5 rounded-md border text-[12px] font-mono tabular-nums flex items-center justify-center gap-1 transition-colors ${
                        selectedRef.priority >= level
                          ? 'bg-[#E5A93C]/15 border-[#E5A93C]/50 text-[#F4C874]'
                          : 'bg-[#16191E] border-white/[0.08] text-[#6D7580] hover:text-white'
                      }`}
                    >
                      <Star className="w-3 h-3" />
                      <span>{level}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[12px] text-[#9AA2AE] mb-1">
                  Descripción individual para continuidad
                </label>
                <textarea
                  rows={3}
                  value={selectedRef.description}
                  onChange={(e) => updateRef(selectedRef.id, { description: e.target.value })}
                  placeholder="Describe exactamente qué tomar de esta imagen (y qué ignorar)..."
                  className="w-full rounded-lg bg-[#16191E] border border-white/[0.09] px-3 py-2 text-[12px] text-[#ECEEF2] placeholder:text-[#5B636E] focus:outline-none focus:border-[#E5A93C] resize-none"
                />
              </div>

              {/* Assign to specific scenes */}
              <div className="pt-3 border-t border-white/[0.08] space-y-2">
                <div className="text-[12px] font-medium text-[#C8CDD5]">
                  Asignación por escena
                </div>
                <div className="space-y-1.5 max-h-44 overflow-y-auto">
                  {project.scenes.map((scene) => {
                    const checked = scene.selectedReferenceIds.includes(selectedRef.id);
                    return (
                      <button
                        key={scene.id}
                        type="button"
                        onClick={() => toggleRefInScene(scene.id, selectedRef.id)}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-left text-[12px] transition-colors ${
                          checked
                            ? 'bg-[#E5A93C]/12 border-[#E5A93C]/40 text-[#F4C874]'
                            : 'bg-[#15181D] border-white/[0.07] text-[#9AA2AE] hover:text-white'
                        }`}
                      >
                        <span className="truncate">
                          Esc. {String(scene.number).padStart(2, '0')} — {scene.name || 'Sin título'}
                        </span>
                        <span className="text-[11px] shrink-0">
                          {checked ? 'Activa' : 'Inactiva'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-white/[0.08] space-y-2">
                <button
                  type="button"
                  onClick={() => toggleArchiveRef(selectedRef)}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#16191E] hover:bg-[#1E222A] border border-white/[0.1] text-[12px] text-[#ECEEF2] transition-colors"
                >
                  {selectedRef.archived ? (
                    <>
                      <ArchiveRestore className="w-3.5 h-3.5 text-[#E5A93C]" />
                      <span>Restaurar referencia</span>
                    </>
                  ) : (
                    <>
                      <Archive className="w-3.5 h-3.5 text-[#9AA2AE]" />
                      <span>Archivar (ocultar en escenas)</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => deleteRef(selectedRef.id)}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#1A1315] hover:bg-[#2A171B] border border-[#EF4444]/25 text-[12px] text-[#F87171] transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Eliminar referencia</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center text-[#7D8590] px-4">
              <p className="text-[13px]">Selecciona una referencia para editar sus propiedades, prioridad y asignación a escenas.</p>
            </div>
          )}
      </InspectorPanel>
    </div>
  );
};
