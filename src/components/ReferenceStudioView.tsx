import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ImagePlus,
  Loader2,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { ASPECT_RATIO_OPTIONS, REFERENCE_CATEGORIES } from '../data/catalogs';
import {
  DirectorReferenceHandoffQueue,
  getReferenceCategoryMetaEs,
} from '../services/directorReferenceHandoff';
import {
  generateReferencePromptWithGemini,
  prepareVisionDataUrl,
  ReferenceStudioPromptResult,
  ReferenceVariationMode,
} from '../services/geminiClient';
import { compileLocalReferencePrompt } from '../services/referencePromptCompiler';
import {
  AspectRatioId,
  Project,
  ReferenceCategoryId,
  VisualReference,
} from '../types/project';
import { ReferenceStudioChatPanel } from './ReferenceStudioChatPanel';
import { ResilientImage } from './ResilientImage';
import { VoiceDictationButton } from './VoiceDictationButton';

interface ReferenceStudioViewProps {
  project: Project;
  handoffQueue?: DirectorReferenceHandoffQueue | null;
  onClearHandoff?: () => void;
  onSaveReferenceToLibrary: (ref: VisualReference) => void;
  onNotify: (type: 'success' | 'info' | 'warning' | 'error', message: string) => void;
}

export const ReferenceStudioView: React.FC<ReferenceStudioViewProps> = ({
  project,
  handoffQueue,
  onClearHandoff,
  onSaveReferenceToLibrary,
  onNotify,
}) => {
  const [category, setCategory] = useState<ReferenceCategoryId>('master');
  const [name, setName] = useState('');
  const [briefEs, setBriefEs] = useState('');
  const [notesEs, setNotesEs] = useState('');
  const [aspectRatio, setAspectRatio] = useState<AspectRatioId>(
    project.scenes[0]?.aspectRatio ?? '16:9'
  );
  const [variationMode, setVariationMode] =
    useState<ReferenceVariationMode>('balanced_adaptation');
  const [inspirationImages, setInspirationImages] = useState<
    Array<{ name: string; dataUrl: string }>
  >([]);
  const [generatedPrompt, setGeneratedPrompt] = useState('');
  const [guidanceEs, setGuidanceEs] = useState('');
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);

  const inspoInputRef = useRef<HTMLInputElement | null>(null);
  const saveResultInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!handoffQueue || handoffQueue.directives.length === 0) return;
    const active = handoffQueue.directives[handoffQueue.activeIndex] ?? handoffQueue.directives[0];
    if (!active) return;
    setCategory(active.category);
    setName(active.name ?? active.titleEs ?? '');
    setBriefEs(active.briefEs ?? active.subjectBrief ?? '');
    setNotesEs(active.notesEs ?? active.notes ?? '');
    if (active.aspectRatio) setAspectRatio(active.aspectRatio);
    setVariationMode(active.variationMode);
    if (active.suggestedPromptEn) setGeneratedPrompt(active.suggestedPromptEn);
    if (handoffQueue.chatAttachments?.length) {
      setInspirationImages(handoffQueue.chatAttachments.slice(0, 3));
    }
    onClearHandoff?.();
  }, [handoffQueue, onClearHandoff]);

  const catMeta = getReferenceCategoryMetaEs(category);

  const handleUploadInspiration = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, 3);
    e.target.value = '';
    if (files.length === 0) return;

    try {
      const prepared = await Promise.all(
        files.map(async (f) => ({
          name: f.name,
          dataUrl: await prepareVisionDataUrl(f, 960, 0.82),
        }))
      );
      setInspirationImages((prev) => [...prev, ...prepared].slice(0, 3));
    } catch {
      onNotify('error', 'No se pudo procesar la imagen de inspiración.');
    }
  };

  const handleGeneratePrompt = async (useGemini: boolean) => {
    if (!briefEs.trim() && !name.trim()) {
      onNotify('warning', 'Describe brevemente qué referencia deseas generar.');
      return;
    }

    if (!useGemini) {
      const localPrompt = compileLocalReferencePrompt({
        project,
        category,
        name: name || catMeta.label,
        briefEs,
        notesEs,
        aspectRatio,
        variationMode,
      });
      setGeneratedPrompt(localPrompt);
      setGuidanceEs('Prompt compilado localmente con el ADN visual actual del proyecto.');
      onNotify('success', 'Prompt de referencia generado.');
      return;
    }

    setGenerating(true);
    try {
      const res = await generateReferencePromptWithGemini(
        project,
        {
          category,
          categoryLabelEs: catMeta.label,
          name: name || catMeta.label,
          briefEs,
          notesEs,
          aspectRatio,
          variationMode,
        },
        inspirationImages
      );
      applyResult(res);
      onNotify('success', 'Prompt de referencia generado con Gemini.');
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'No se pudo generar el prompt con Gemini.'
      );
    } finally {
      setGenerating(false);
    }
  };

  const applyResult = (res: ReferenceStudioPromptResult) => {
    if (res.suggestedName && !name.trim()) setName(res.suggestedName);
    setGeneratedPrompt(res.englishPrompt);
    setGuidanceEs(res.guidanceEs);
  };

  const handleCopyPrompt = async () => {
    if (!generatedPrompt.trim()) return;
    try {
      await navigator.clipboard.writeText(generatedPrompt);
      setCopied(true);
      onNotify('success', 'Prompt de referencia copiado.');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify('error', 'No se pudo copiar al portapapeles.');
    }
  };

  const handleSaveGeneratedImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await prepareVisionDataUrl(file, 1600, 0.88);
      const newRef: VisualReference = {
        id: `ref_gen_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        category,
        role:
          category === 'characters'
            ? 'character'
            : category === 'architecture' || category === 'interiors'
              ? 'architecture'
              : 'aesthetic',
        name: name.trim() || file.name.replace(/\.[^.]+$/, ''),
        description: briefEs.trim() || `Referencia generada (${catMeta.label}).`,
        priority: project.references.length + 1,
        dataUrl,
        fileName: file.name,
        mimeType: file.type || 'image/jpeg',
        uploadedAt: Date.now(),
      };
      onSaveReferenceToLibrary(newRef);
      onNotify('success', `Referencia "${newRef.name}" guardada en la biblioteca.`);
    } catch {
      onNotify('error', 'No se pudo guardar la imagen en la biblioteca.');
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-5 lg:p-7">
      <input
        ref={inspoInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => void handleUploadInspiration(e)}
      />
      <input
        ref={saveResultInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void handleSaveGeneratedImage(e)}
      />

      <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Form */}
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-2xl border border-white/[0.08] bg-[#111317] p-5 space-y-4">
            <h2 className="text-[15px] font-semibold text-[#F4F5F7]">
              Generador de prompts para referencias
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[11.5px] font-medium text-[#9AA2AE]">Categoría</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ReferenceCategoryId)}
                  className="w-full px-3 py-2 rounded-xl bg-[#0C0E11] border border-white/[0.1] text-[12.5px] text-[#ECEEF2]"
                >
                  {REFERENCE_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11.5px] font-medium text-[#9AA2AE]">Formato</label>
                <select
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value as AspectRatioId)}
                  className="w-full px-3 py-2 rounded-xl bg-[#0C0E11] border border-white/[0.1] text-[12.5px] text-[#ECEEF2]"
                >
                  {ASPECT_RATIO_OPTIONS.map((ar) => (
                    <option key={ar.id} value={ar.id}>
                      {ar.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11.5px] font-medium text-[#9AA2AE]">
                Nombre de la referencia
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej: Ref Maestra — Santuario de piedra al amanecer"
                className="w-full px-3 py-2 rounded-xl bg-[#0C0E11] border border-white/[0.1] text-[12.5px] text-[#ECEEF2]"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11.5px] font-medium text-[#9AA2AE]">
                  Qué debe mostrar esta referencia
                </label>
                <VoiceDictationButton
                  compact
                  onTranscript={(text) =>
                    setBriefEs((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text))
                  }
                  onNotify={onNotify}
                />
              </div>
              <textarea
                rows={4}
                value={briefEs}
                onChange={(e) => setBriefEs(e.target.value)}
                placeholder="Describe el sujeto, arquitectura, materiales o luz deseada..."
                className="w-full px-3 py-2 rounded-xl bg-[#0C0E11] border border-white/[0.1] text-[12.5px] text-[#ECEEF2] resize-y"
              />
            </div>

            {/* Inspiration thumbnails */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11.5px] font-medium text-[#9AA2AE]">
                  Imágenes de inspiración opcionales ({inspirationImages.length}/3)
                </span>
                <button
                  type="button"
                  onClick={() => inspoInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-[11.5px] text-[#D1D5DB]"
                >
                  <ImagePlus className="w-3.5 h-3.5 text-[#E5A93C]" />
                  <span>Adjuntar</span>
                </button>
              </div>
              {inspirationImages.length > 0 && (
                <div className="flex items-center gap-2">
                  {inspirationImages.map((img, i) => (
                    <div
                      key={`${img.name}_${i}`}
                      className="relative w-16 h-16 rounded-lg overflow-hidden border border-white/[0.12]"
                    >
                      <ResilientImage
                        src={img.dataUrl}
                        alt={img.name}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setInspirationImages((prev) => prev.filter((_, idx) => idx !== i))
                        }
                        className="absolute top-0.5 right-0.5 p-0.5 rounded bg-black/75 text-white"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                disabled={generating}
                onClick={() => void handleGeneratePrompt(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#E5A93C] hover:bg-[#EEB752] text-[#0B0C0E] text-[12.5px] font-semibold disabled:opacity-50 transition-colors"
              >
                {generating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>Generar con Gemini</span>
              </button>

              <button
                type="button"
                disabled={generating}
                onClick={() => void handleGeneratePrompt(false)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-[12.5px] text-[#ECEEF2] transition-colors"
              >
                <span>Compilar local</span>
              </button>
            </div>
          </div>

          {/* Output prompt */}
          <div className="rounded-2xl border border-white/[0.1] bg-[#111317] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[13px] font-semibold text-[#F4F5F7]">
                Prompt listo para Google Flow / Nano Banana Pro
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => saveResultInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#34D399]/15 hover:bg-[#34D399]/25 border border-[#34D399]/35 text-[12px] text-[#86EFAC]"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Guardar imagen generada</span>
                </button>
                <button
                  type="button"
                  disabled={!generatedPrompt.trim()}
                  onClick={() => void handleCopyPrompt()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E5A93C] hover:bg-[#EEB752] text-[#0B0C0E] text-[12px] font-semibold disabled:opacity-45"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copiado' : 'Copiar'}</span>
                </button>
              </div>
            </div>

            {guidanceEs && <p className="text-[11.5px] text-[#9AA2AE]">{guidanceEs}</p>}

            <textarea
              rows={7}
              value={generatedPrompt}
              onChange={(e) => setGeneratedPrompt(e.target.value)}
              placeholder="Aquí aparecerá el prompt limpio en inglés..."
              className="w-full px-3.5 py-3 rounded-xl bg-[#0B0C0E] border border-white/[0.08] text-[12.5px] font-mono text-[#E2E6ED] leading-relaxed resize-y"
            />
          </div>
        </div>

        {/* Right: Chat refiner */}
        <div className="lg:col-span-5">
          <ReferenceStudioChatPanel
            project={project}
            category={category}
            categoryLabelEs={catMeta.label}
            aspectRatio={aspectRatio}
            variationMode={variationMode}
            attachments={inspirationImages}
            onApplyPromptResult={applyResult}
            onNotify={onNotify}
          />
        </div>
      </div>
    </div>
  );
};
