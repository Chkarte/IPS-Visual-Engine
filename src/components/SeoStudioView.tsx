import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Copy,
  Layers,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  Sparkles,
} from 'lucide-react';
import type {
  Project,
  ProjectSeoStudioState,
  SeoFormatGoalId,
  SeoLanguageId,
  SeoPlatformId,
  SeoPlatformPackage,
} from '../types/project';
import { InspectorPanel } from './InspectorPanel';
import { VoiceDictationButton } from './VoiceDictationButton';
import { generateSeoPackageWithGemini } from '../services/geminiClient';
import {
  SEO_PLATFORM_GUIDELINES,
  SEO_PLATFORM_ORDER,
  buildReadyToPasteDescription,
  enforceMandatoryProjectHashtags,
  evaluateSeoPackageCompliance,
  formatFullSeoCopyText,
  getMandatoryProjectHashtags,
  normalizeHashtag,
  parseHashtagInput,
  parseTagInput,
  resolveEffectiveSeoFormat,
} from '../services/seoIntelligence';
import { formatDuration } from './Sidebar';

interface SeoStudioViewProps {
  project: Project;
  inspectorOpen: boolean;
  onCloseInspector: () => void;
  onUpdateProject: (updater: (prev: Project) => Project) => void;
  onNotify: (type: 'success' | 'info' | 'warning' | 'error', message: string) => void;
}

const DEFAULT_SEO_STATE: ProjectSeoStudioState = {
  lastPlatform: 'youtube',
  language: 'es',
  formatGoal: 'auto',
  audienceNotes: '',
  packages: {},
};

const PLATFORM_LABELS: Record<SeoPlatformId, { title: string; subtitle: string }> = {
  youtube: {
    title: 'YouTube',
    subtitle: 'Título + Descripción + Etiquetas',
  },
  tiktok: {
    title: 'TikTok',
    subtitle: 'Título + Descripción larga + ALT',
  },
  instagram: {
    title: 'Instagram',
    subtitle: 'Descripción + Tema + Audio',
  },
};

export const SeoStudioView: React.FC<SeoStudioViewProps> = ({
  project,
  inspectorOpen,
  onCloseInspector,
  onUpdateProject,
  onNotify,
}) => {
  const seoState: ProjectSeoStudioState = project.seoStudio ?? DEFAULT_SEO_STATE;
  const activePlatform: SeoPlatformId = seoState.lastPlatform ?? 'youtube';
  const language: SeoLanguageId = seoState.language ?? 'es';
  const formatGoal: SeoFormatGoalId = seoState.formatGoal ?? 'auto';
  const audienceNotes = seoState.audienceNotes ?? '';
  const rawActivePackage = seoState.packages?.[activePlatform] ?? null;
  const mandatoryHashtags = useMemo(
    () => getMandatoryProjectHashtags(project),
    [project.name, project.productionType]
  );

  const activePackage = useMemo(() => {
    if (!rawActivePackage) return null;
    if (mandatoryHashtags.length === 0) return rawActivePackage;
    return {
      ...rawActivePackage,
      hashtags: enforceMandatoryProjectHashtags(project, activePlatform, rawActivePackage.hashtags),
    };
  }, [rawActivePackage, mandatoryHashtags, project, activePlatform]);

  const [generatingPlatform, setGeneratingPlatform] = useState<SeoPlatformId | null>(null);
  const [batchProgress, setBatchProgress] = useState<{
    current: number;
    total: number;
    label: string;
  } | null>(null);
  const [copiedFieldId, setCopiedFieldId] = useState<string | null>(null);

  const [hashtagsDraft, setHashtagsDraft] = useState('');
  const [tagsDraft, setTagsDraft] = useState('');
  const [topicsDraft, setTopicsDraft] = useState('');

  useEffect(() => {
    setHashtagsDraft(
      activePackage
        ? activePackage.hashtags.map((h) => normalizeHashtag(h)).filter(Boolean).join(' ')
        : ''
    );
    setTagsDraft(activePackage ? activePackage.tags.join(', ') : '');
    setTopicsDraft(activePackage?.instagramTopics ? activePackage.instagramTopics.join(', ') : '');
  }, [project.id, project.name, activePlatform, activePackage?.generatedAt]);

  const spec = SEO_PLATFORM_GUIDELINES[activePlatform];
  const effectiveFormat = useMemo(
    () => resolveEffectiveSeoFormat(activePlatform, project, formatGoal),
    [activePlatform, project, formatGoal]
  );

  const totalDurationSeconds = useMemo(
    () => project.scenes.reduce((sum, s) => sum + (Number(s.durationSeconds) || 0), 0),
    [project.scenes]
  );

  const readyToPasteDescription = useMemo(
    () => (activePackage ? buildReadyToPasteDescription(activePackage, project) : ''),
    [activePackage, project]
  );

  const complianceChecks = useMemo(
    () => (activePackage ? evaluateSeoPackageCompliance(activePackage, project) : []),
    [activePackage, project]
  );

  const passedChecksCount = complianceChecks.filter((c) => c.status === 'ok').length;

  const updateSeoState = (updater: (prev: ProjectSeoStudioState) => ProjectSeoStudioState) => {
    onUpdateProject((prev) => {
      const current = prev.seoStudio ?? DEFAULT_SEO_STATE;
      return {
        ...prev,
        seoStudio: updater(current),
      };
    });
  };

  const updateActivePackage = (patch: Partial<SeoPlatformPackage>) => {
    updateSeoState((prev) => {
      const existing = prev.packages?.[activePlatform];
      if (!existing) return prev;
      return {
        ...prev,
        packages: {
          ...prev.packages,
          [activePlatform]: {
            ...existing,
            ...patch,
          },
        },
      };
    });
  };

  const copyText = async (fieldId: string, text: string, label: string) => {
    const clean = text.trim();
    if (!clean) {
      onNotify('warning', `No hay contenido en «${label}» para copiar.`);
      return;
    }
    try {
      await navigator.clipboard.writeText(clean);
      setCopiedFieldId(fieldId);
      onNotify('success', `${label} copiado.`);
      window.setTimeout(() => {
        setCopiedFieldId((prev) => (prev === fieldId ? null : prev));
      }, 1800);
    } catch {
      onNotify('error', 'No se pudo acceder al portapapeles en este navegador.');
    }
  };

  const handleGenerateSingle = async (targetPlatform: SeoPlatformId) => {
    if (generatingPlatform || batchProgress) return;
    setGeneratingPlatform(targetPlatform);
    try {
      const targetFormat = resolveEffectiveSeoFormat(targetPlatform, project, formatGoal);
      const generated = await generateSeoPackageWithGemini(project, {
        platform: targetPlatform,
        language,
        formatMode: targetFormat,
        audienceNotes,
      });

      const normalizedGenerated: SeoPlatformPackage = {
        ...generated,
        hashtags: enforceMandatoryProjectHashtags(project, targetPlatform, generated.hashtags),
      };

      updateSeoState((prev) => ({
        ...prev,
        lastPlatform: targetPlatform,
        packages: {
          ...prev.packages,
          [targetPlatform]: normalizedGenerated,
        },
      }));

      onNotify(
        'success',
        `SEO listo para copiar y pegar en ${SEO_PLATFORM_GUIDELINES[targetPlatform].name}.`
      );
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error
          ? err.message
          : 'No se pudo generar el paquete SEO. Intenta nuevamente.'
      );
    } finally {
      setGeneratingPlatform(null);
    }
  };

  const handleGenerateAllPlatforms = async () => {
    if (generatingPlatform || batchProgress) return;
    let successCount = 0;

    try {
      for (let i = 0; i < SEO_PLATFORM_ORDER.length; i += 1) {
        if (i > 0) {
          await new Promise((resolve) => window.setTimeout(resolve, 700));
        }
        const plat = SEO_PLATFORM_ORDER[i];
        setBatchProgress({
          current: i + 1,
          total: SEO_PLATFORM_ORDER.length,
          label: SEO_PLATFORM_GUIDELINES[plat].name,
        });
        const targetFormat = resolveEffectiveSeoFormat(plat, project, formatGoal);
        const rawPkg = await generateSeoPackageWithGemini(project, {
          platform: plat,
          language,
          formatMode: targetFormat,
          audienceNotes,
        });
        const pkg: SeoPlatformPackage = {
          ...rawPkg,
          hashtags: enforceMandatoryProjectHashtags(project, plat, rawPkg.hashtags),
        };
        successCount += 1;
        updateSeoState((prev) => ({
          ...prev,
          packages: {
            ...prev.packages,
            [plat]: pkg,
          },
        }));
      }

      if (successCount === SEO_PLATFORM_ORDER.length) {
        onNotify('success', 'SEO generado para YouTube, TikTok e Instagram.');
      }
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error
          ? `Se completaron ${successCount}/3 plataformas. ${err.message}`
          : `Error generando las 3 plataformas (${successCount}/3 completadas).`
      );
    } finally {
      setBatchProgress(null);
    }
  };

  const isBusy = generatingPlatform !== null || batchProgress !== null;
  const isGeneratingCurrent =
    generatingPlatform === activePlatform ||
    (batchProgress !== null &&
      SEO_PLATFORM_ORDER[batchProgress.current - 1] === activePlatform);

  const formatModeLabelEs =
    effectiveFormat === 'short'
      ? activePlatform === 'youtube'
        ? 'YouTube Shorts (vertical)'
        : 'TikTok vertical'
      : effectiveFormat === 'reel'
      ? 'Instagram Reel'
      : 'YouTube estándar / largo';

  const productionModeLabelEs =
    project.productionType === 'ambiance'
      ? 'Ambiance / Sensaciones'
      : project.productionType === 'tech_vehicle'
        ? 'Vehículos Hi-Tech × Sony (9:16)'
        : 'Narración continua';

  const titleLen = activePackage ? activePackage.selectedTitle.trim().length : 0;
  const readyDescLen = readyToPasteDescription.length;
  const tagsCharCount = activePackage ? activePackage.tags.join(', ').length : 0;

  return (
    <div className="flex-1 flex min-h-0 overflow-hidden bg-[#0B0C0E]">
      {/* Central SEO Studio Canvas */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-white/[0.08]">
            <div className="min-w-0">
              <h2 className="font-display text-[20px] font-semibold text-[#F4F5F7] tracking-tight">
                SEO y distribución
              </h2>
              <p className="text-[13px] text-[#9AA2AE] mt-1">
                Solo los campos reales que existen en cada app móvil, en orden de arriba a abajo y con ruta exacta de dónde pegar para <span className="text-[#ECEEF2] font-medium">{project.name}</span>.
              </p>
            </div>
            <div className="flex items-center gap-3 text-[12px] text-[#7D8590] font-mono tabular-nums shrink-0">
              <span>{productionModeLabelEs}</span>
              <span aria-hidden="true">·</span>
              <span>{project.scenes.length} esc.</span>
              <span aria-hidden="true">·</span>
              <span>{formatDuration(totalDurationSeconds)}</span>
            </div>
          </div>

          {/* Platform Segmented Selector */}
          <div
            role="tablist"
            aria-label="Seleccionar plataforma objetivo"
            className="grid grid-cols-1 sm:grid-cols-3 gap-2"
          >
            {SEO_PLATFORM_ORDER.map((platId) => {
              const isSelected = activePlatform === platId;
              const hasSaved = Boolean(seoState.packages?.[platId]);
              const meta = PLATFORM_LABELS[platId];
              return (
                <button
                  key={platId}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() =>
                    updateSeoState((prev) => ({
                      ...prev,
                      lastPlatform: platId,
                    }))
                  }
                  className={`flex items-center justify-between gap-3 px-4 py-3 rounded-lg border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C] ${
                    isSelected
                      ? 'bg-[#171A21] border-[#E5A93C]/65 text-[#F4F5F7]'
                      : 'bg-[#111318] border-white/[0.08] text-[#9AA2AE] hover:text-[#ECEEF2] hover:border-white/[0.16]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[14px] font-semibold tracking-tight">
                      {meta.title}
                    </div>
                    <div className="text-[11px] text-[#7D8590] truncate mt-0.5">
                      {meta.subtitle}
                    </div>
                  </div>
                  {hasSaved && (
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 ${
                        isSelected ? 'text-[#E5A93C]' : 'text-[#34D399]'
                      }`}
                      aria-label="Paquete generado"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Configuration & Generation Bar */}
          <section className="rounded-xl bg-[#111318] border border-white/[0.08] p-4 sm:p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="seo-language-select"
                  className="block text-[11px] font-medium uppercase tracking-wider text-[#7D8590]"
                >
                  Idioma SEO
                </label>
                <select
                  id="seo-language-select"
                  value={language}
                  disabled={isBusy}
                  onChange={(e) =>
                    updateSeoState((prev) => ({
                      ...prev,
                      language: e.target.value as SeoLanguageId,
                    }))
                  }
                  className="w-full bg-[#161920] border border-white/[0.09] rounded-lg px-3 py-2 text-[13px] text-[#ECEEF2] focus:outline-none focus:border-[#E5A93C]"
                >
                  <option value="es">Español (audiencia hispana)</option>
                  <option value="en">Inglés (alcance global)</option>
                  <option value="bilingual">Bilingüe (ES + términos EN)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="seo-format-select"
                  className="block text-[11px] font-medium uppercase tracking-wider text-[#7D8590]"
                >
                  Pantalla de la app
                </label>
                {activePlatform === 'youtube' ? (
                  <select
                    id="seo-format-select"
                    value={formatGoal}
                    disabled={isBusy}
                    onChange={(e) =>
                      updateSeoState((prev) => ({
                        ...prev,
                        formatGoal: e.target.value as SeoFormatGoalId,
                      }))
                    }
                    className="w-full bg-[#161920] border border-white/[0.09] rounded-lg px-3 py-2 text-[13px] text-[#ECEEF2] focus:outline-none focus:border-[#E5A93C]"
                  >
                    <option value="auto">Automático ({formatModeLabelEs})</option>
                    <option value="short_vertical">YouTube Shorts (vertical 9:16)</option>
                    <option value="long_landscape">Video estándar / largo (16:9)</option>
                    <option value="ambiance_loop">Sesión Ambiance / Loop largo</option>
                  </select>
                ) : (
                  <div
                    id="seo-format-select"
                    className="w-full bg-[#14171D] border border-white/[0.07] rounded-lg px-3 py-2 text-[13px] text-[#C8CDD5] truncate"
                  >
                    {spec.appScreenNameEs}
                  </div>
                )}
              </div>

              <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
                <div className="text-[11px] font-medium uppercase tracking-wider text-[#7D8590]">
                  Qué posiciona en {spec.name}
                </div>
                <div className="text-[12px] text-[#B8C0CC] leading-snug pt-0.5">
                  {spec.primaryRankingFocusEs}
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="seo-audience-notes"
                className="block text-[11px] font-medium uppercase tracking-wider text-[#7D8590]"
              >
                Enfoque o intención de búsqueda (opcional)
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="seo-audience-notes"
                  type="text"
                  value={audienceNotes}
                  disabled={isBusy}
                  onChange={(e) =>
                    updateSeoState((prev) => ({
                      ...prev,
                      audienceNotes: e.target.value,
                    }))
                  }
                  placeholder={
                    project.productionType === 'ambiance'
                      ? 'Ej. relajación nocturna, estudiar, café costero, sonidos del mar 4K…'
                      : project.productionType === 'tech_vehicle'
                        ? 'Ej. concept car hi-tech, custom motorcycle, Sony industrial design, retro-futuristic automotive reel…'
                        : 'Ej. ciencia ficción oscura, lore cinematográfico, cortometraje visual…'
                  }
                  className="flex-1 min-w-0 bg-[#161920] border border-white/[0.09] rounded-lg px-3 py-2 text-[13px] text-[#ECEEF2] placeholder:text-[#636B77] focus:outline-none focus:border-[#E5A93C]"
                />
                <VoiceDictationButton
                  compact
                  disabled={isBusy}
                  label="Dictar"
                  onNotify={onNotify}
                  onTranscript={(text) =>
                    updateSeoState((prev) => ({
                      ...prev,
                      audienceNotes: prev.audienceNotes
                        ? `${prev.audienceNotes.trim()} ${text}`
                        : text,
                    }))
                  }
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleGenerateSingle(activePlatform)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E5A93C] hover:bg-[#EEB752] text-[#0B0C0E] text-[13px] font-semibold transition-colors disabled:opacity-55 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C]"
                >
                  {generatingPlatform === activePlatform ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  ) : activePackage ? (
                    <RefreshCw className="w-4 h-4 shrink-0" />
                  ) : (
                    <Sparkles className="w-4 h-4 shrink-0" />
                  )}
                  <span>
                    {generatingPlatform === activePlatform
                      ? `Generando para ${spec.name}…`
                      : activePackage
                      ? `Regenerar SEO de ${spec.name}`
                      : `Generar SEO para ${spec.name}`}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleGenerateAllPlatforms()}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#161920] hover:bg-[#1E222B] border border-white/[0.1] text-[#ECEEF2] text-[13px] font-medium transition-colors disabled:opacity-55 whitespace-nowrap"
                >
                  {batchProgress ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#E5A93C] shrink-0" />
                  ) : (
                    <Layers className="w-4 h-4 text-[#E5A93C] shrink-0" />
                  )}
                  <span>
                    {batchProgress
                      ? `Generando ${batchProgress.label} (${batchProgress.current}/${batchProgress.total})…`
                      : 'Generar las 3 plataformas'}
                  </span>
                </button>
              </div>

              {activePackage && (
                <button
                  type="button"
                  onClick={() =>
                    void copyText(
                      'full_pack',
                      formatFullSeoCopyText(activePackage),
                      `Guía completa de ${spec.name}`
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#161920] hover:bg-[#1E232D] border border-white/[0.1] text-[#ECEEF2] text-[12px] font-medium transition-colors whitespace-nowrap"
                >
                  {copiedFieldId === 'full_pack' ? (
                    <Check className="w-3.5 h-3.5 text-[#34D399]" />
                  ) : (
                    <ClipboardCopy className="w-3.5 h-3.5 text-[#E5A93C]" />
                  )}
                  <span>Copiar guía completa</span>
                </button>
              )}
            </div>
          </section>

          {/* Loading Skeleton */}
          {isGeneratingCurrent && !activePackage && (
            <div className="rounded-xl bg-[#111318] border border-white/[0.08] p-5 space-y-5 animate-pulse">
              <div className="h-4 w-56 bg-white/[0.08] rounded" />
              <div className="h-10 w-full bg-white/[0.06] rounded-lg" />
              <div className="h-36 w-full bg-white/[0.06] rounded-lg" />
              <div className="h-20 w-full bg-white/[0.05] rounded-lg" />
            </div>
          )}

          {/* Empty State */}
          {!activePackage && !isGeneratingCurrent && (
            <div className="rounded-xl bg-[#111318] border border-white/[0.08] px-6 py-10 text-center space-y-4">
              <div className="w-10 h-10 rounded-lg bg-[#171B22] border border-white/[0.08] flex items-center justify-center mx-auto text-[#E5A93C]">
                <Search className="w-5 h-5" />
              </div>
              <div className="space-y-1.5 max-w-lg mx-auto">
                <h3 className="font-display text-[16px] font-semibold text-[#F4F5F7]">
                  Genera el SEO exacto para la app de {spec.name}
                </h3>
                <p className="text-[13px] text-[#9AA2AE] leading-relaxed">
                  {activePlatform === 'youtube'
                    ? 'Generará exactamente lo que pide «Agregar detalles»: Título del Short/Video, Descripción + Hashtags listos para pegar y Etiquetas para «Uso de la IA y Etiquetas».'
                    : activePlatform === 'tiktok'
                    ? 'Generará exactamente lo que pide TikTok: Título llamativo, Descripción larga SEO + Hashtags y el Texto alternativo para «Más opciones → ALT».'
                    : 'Generará exactamente lo que pide «Nuevo reel»: Descripción + Hashtags en un solo bloque listo para pegar, 3 categorías para «🔍 Tema» y nombre para «Renombrar audio».'}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleGenerateSingle(activePlatform)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E5A93C] hover:bg-[#EEB752] text-[#0B0C0E] text-[13px] font-semibold transition-colors disabled:opacity-55"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Generar SEO para {spec.name}</span>
                </button>
              </div>
            </div>
          )}

          {/* Populated Platform-Native Publish Guide (Strictly Real App Fields) */}
          {activePackage && (
            <div className="space-y-5">
              {/* Compact Keyword Anchor Bar */}
              <div className="rounded-lg bg-[#111318] border border-white/[0.08] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <label
                    htmlFor="seo-primary-keyword"
                    className="text-[11px] uppercase tracking-wider text-[#7D8590] whitespace-nowrap shrink-0"
                  >
                    Palabra clave eje
                  </label>
                  <input
                    id="seo-primary-keyword"
                    type="text"
                    value={activePackage.primaryKeyword}
                    onChange={(e) => updateActivePackage({ primaryKeyword: e.target.value })}
                    className="flex-1 min-w-0 bg-transparent border-b border-white/[0.08] focus:border-[#E5A93C] py-0.5 text-[13px] font-medium text-[#F4F5F7] focus:outline-none"
                  />
                </div>
                <span className="text-[11px] text-[#7D8590] shrink-0">
                  Guía interna (no se pega aparte)
                </span>
              </div>

              {/* STEP 1: Title (YouTube & TikTok have dedicated Title boxes; Instagram uses it as Hook Line 1 inside Caption) */}
              {activePlatform !== 'instagram' && (
                <section className="rounded-xl bg-[#111318] border border-white/[0.08] p-5 space-y-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-semibold text-[#E5A93C] tabular-nums">
                          PASO 01
                        </span>
                        <label
                          htmlFor="seo-selected-title"
                          className="text-[14px] font-semibold text-[#F4F5F7]"
                        >
                          {spec.titleLabelEs}
                        </label>
                      </div>
                      <p className="text-[12px] text-[#8E96A4] flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#E5A93C] shrink-0" />
                        <span>{spec.titlePlacementEs}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          titleLen > spec.titleHardMax
                            ? 'text-[#F87171]'
                            : titleLen > spec.titleIdealMax || titleLen < spec.titleIdealMin
                            ? 'text-[#E5A93C]'
                            : 'text-[#34D399]'
                        }`}
                      >
                        {titleLen} / {spec.titleIdealMax} car.
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          void copyText('title', activePackage.selectedTitle, spec.titleLabelEs)
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E5A93C]/15 hover:bg-[#E5A93C]/25 border border-[#E5A93C]/40 text-[12px] font-medium text-[#F4C874] transition-colors whitespace-nowrap"
                      >
                        {copiedFieldId === 'title' ? (
                          <Check className="w-3.5 h-3.5 text-[#34D399]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>Copiar título</span>
                      </button>
                    </div>
                  </div>

                  <input
                    id="seo-selected-title"
                    type="text"
                    value={activePackage.selectedTitle}
                    onChange={(e) => updateActivePackage({ selectedTitle: e.target.value })}
                    className="w-full bg-[#161920] border border-white/[0.1] rounded-lg px-3.5 py-2.5 text-[14px] font-medium text-[#F4F5F7] focus:outline-none focus:border-[#E5A93C]"
                  />

                  {activePackage.titleOptions.length > 0 && (
                    <div className="space-y-1.5 pt-0.5">
                      <div className="text-[11px] uppercase tracking-wider text-[#7D8590]">
                        Otras opciones (pulsa para elegir)
                      </div>
                      <div className="divide-y divide-white/[0.06] rounded-lg border border-white/[0.07] bg-[#14171D] overflow-hidden">
                        {activePackage.titleOptions.map((option, idx) => {
                          const isPicked = option.trim() === activePackage.selectedTitle.trim();
                          return (
                            <button
                              key={`${idx}-${option}`}
                              type="button"
                              onClick={() => updateActivePackage({ selectedTitle: option })}
                              className={`w-full flex items-center justify-between gap-3 px-3.5 py-2 text-left text-[13px] transition-colors ${
                                isPicked
                                  ? 'bg-[#E5A93C]/10 text-[#F4F5F7]'
                                  : 'text-[#B8C0CC] hover:bg-white/[0.03] hover:text-white'
                              }`}
                            >
                              <span className="flex items-center gap-2.5 min-w-0">
                                <span className="font-mono text-[11px] text-[#7D8590] tabular-nums shrink-0">
                                  0{idx + 1}
                                </span>
                                <span className="truncate">{option}</span>
                              </span>
                              <span className="font-mono text-[11px] text-[#7D8590] tabular-nums shrink-0">
                                {option.length} car.
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* MAIN DESCRIPTION + HASHTAGS BLOCK (Step 01 on Instagram, Step 02 on YouTube & TikTok) */}
              <section className="rounded-xl bg-[#111318] border border-white/[0.08] p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[#E5A93C] tabular-nums">
                        {activePlatform === 'instagram' ? 'PASO 01' : 'PASO 02'}
                      </span>
                      <label
                        htmlFor="seo-description-caption"
                        className="text-[14px] font-semibold text-[#F4F5F7]"
                      >
                        {spec.descriptionLabelEs}
                      </label>
                    </div>
                    <p className="text-[12px] text-[#8E96A4] flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#E5A93C] shrink-0" />
                      <span>{spec.descriptionPlacementEs}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        readyDescLen > spec.descriptionHardMax
                          ? 'text-[#F87171]'
                          : 'text-[#9AA2AE]'
                      }`}
                    >
                      {readyDescLen} / {spec.descriptionHardMax} car.
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        void copyText(
                          'ready_description',
                          readyToPasteDescription,
                          'Descripción + hashtags listos para pegar'
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E5A93C]/15 hover:bg-[#E5A93C]/25 border border-[#E5A93C]/40 text-[12px] font-medium text-[#F4C874] transition-colors whitespace-nowrap"
                    >
                      {copiedFieldId === 'ready_description' ? (
                        <Check className="w-3.5 h-3.5 text-[#34D399]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>Copiar texto + hashtags</span>
                    </button>
                  </div>
                </div>

                {/* For Instagram Reels, let the user pick/edit Line 1 (opening hook) directly inside Step 01 */}
                {activePlatform === 'instagram' && (
                  <div className="space-y-2 pb-3 border-b border-white/[0.06]">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="seo-ig-opening-line"
                        className="text-[12px] font-medium text-[#C8CDD5]"
                      >
                        Línea 1 (gancho visible antes de «más»)
                      </label>
                      <span className="font-mono text-[11px] text-[#7D8590] tabular-nums">
                        {titleLen} / {spec.titleIdealMax} car.
                      </span>
                    </div>
                    <input
                      id="seo-ig-opening-line"
                      type="text"
                      value={activePackage.selectedTitle}
                      onChange={(e) => updateActivePackage({ selectedTitle: e.target.value })}
                      className="w-full bg-[#161920] border border-white/[0.1] rounded-lg px-3.5 py-2 text-[13px] font-medium text-[#F4F5F7] focus:outline-none focus:border-[#E5A93C]"
                    />
                    {activePackage.titleOptions.length > 0 && (
                      <div className="divide-y divide-white/[0.06] rounded-lg border border-white/[0.07] bg-[#14171D] overflow-hidden">
                        {activePackage.titleOptions.map((option, idx) => {
                          const isPicked = option.trim() === activePackage.selectedTitle.trim();
                          return (
                            <button
                              key={`${idx}-${option}`}
                              type="button"
                              onClick={() => updateActivePackage({ selectedTitle: option })}
                              className={`w-full flex items-center justify-between gap-3 px-3 py-1.5 text-left text-[12px] transition-colors ${
                                isPicked
                                  ? 'bg-[#E5A93C]/10 text-[#F4F5F7]'
                                  : 'text-[#B8C0CC] hover:bg-white/[0.03] hover:text-white'
                              }`}
                            >
                              <span className="truncate">{option}</span>
                              <span className="font-mono text-[11px] text-[#7D8590] tabular-nums shrink-0">
                                {option.length} car.
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-1.5">
                  <label
                    htmlFor="seo-description-caption"
                    className="block text-[12px] font-medium text-[#C8CDD5]"
                  >
                    {activePlatform === 'tiktok'
                      ? 'Cuerpo de la descripción larga (palabras clave integradas de forma natural)'
                      : 'Cuerpo de la descripción'}
                  </label>
                  <textarea
                    id="seo-description-caption"
                    rows={5}
                    value={activePackage.descriptionOrCaption}
                    onChange={(e) =>
                      updateActivePackage({ descriptionOrCaption: e.target.value })
                    }
                    className="w-full bg-[#161920] border border-white/[0.09] rounded-lg px-3.5 py-2.5 text-[13px] text-[#ECEEF2] leading-relaxed focus:outline-none focus:border-[#E5A93C] resize-y"
                  />
                </div>

                {/* Editable Hashtags appended automatically when copying */}
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="seo-hashtags-input"
                      className="text-[12px] font-medium text-[#C8CDD5]"
                    >
                      Hashtags al final ({activePackage.hashtags.length} · ideal {spec.hashtagMin}–{spec.hashtagMax})
                    </label>
                    <button
                      type="button"
                      onClick={() => void copyText('hashtags', hashtagsDraft, 'Hashtags')}
                      className="inline-flex items-center gap-1 text-[11px] text-[#9AA2AE] hover:text-white transition-colors"
                    >
                      {copiedFieldId === 'hashtags' ? (
                        <Check className="w-3 h-3 text-[#34D399]" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>Solo hashtags</span>
                    </button>
                  </div>
                  <input
                    id="seo-hashtags-input"
                    type="text"
                    value={hashtagsDraft}
                    onChange={(e) => {
                      setHashtagsDraft(e.target.value);
                      updateActivePackage({ hashtags: parseHashtagInput(e.target.value) });
                    }}
                    className="w-full bg-[#161920] border border-white/[0.09] rounded-lg px-3.5 py-2 font-mono text-[13px] text-[#E5A93C] focus:outline-none focus:border-[#E5A93C]"
                  />
                  <p className="text-[11px] text-[#7D8590]">
                    {mandatoryHashtags.length > 0 ? (
                      <>
                        Obligatorios en Hi-Tech Sony:{' '}
                        <span className="font-mono text-[#E5A93C]">
                          {mandatoryHashtags.join(' ')}
                        </span>
                        . Al pulsar «Copiar texto + hashtags» arriba, se copia todo junto listo para pegar.
                      </>
                    ) : (
                      'Al pulsar «Copiar texto + hashtags» arriba, se copia todo junto listo para pegar de una sola vez.'
                    )}
                  </p>
                </div>
              </section>

              {/* PLATFORM-SPECIFIC STEP 03: ONLY WHAT ACTUALLY EXISTS IN THAT APP! */}

              {/* YOUTUBE ONLY: Etiquetas (Uso de la IA y Etiquetas) */}
              {activePlatform === 'youtube' && (
                <section className="rounded-xl bg-[#111318] border border-white/[0.08] p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-semibold text-[#E5A93C] tabular-nums">
                          PASO 03
                        </span>
                        <label
                          htmlFor="seo-tags-input"
                          className="text-[14px] font-semibold text-[#F4F5F7]"
                        >
                          {spec.tagsLabelEs}
                        </label>
                      </div>
                      <p className="text-[12px] text-[#8E96A4] flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#E5A93C] shrink-0" />
                        <span>{spec.tagsPlacementEs}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          spec.tagsCharMax !== null && tagsCharCount > spec.tagsCharMax
                            ? 'text-[#F87171]'
                            : 'text-[#34D399]'
                        }`}
                      >
                        {tagsCharCount} / {spec.tagsCharMax} car.
                      </span>
                      <button
                        type="button"
                        onClick={() => void copyText('tags', tagsDraft, 'Etiquetas de YouTube')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E5A93C]/15 hover:bg-[#E5A93C]/25 border border-[#E5A93C]/40 text-[12px] font-medium text-[#F4C874] transition-colors whitespace-nowrap"
                      >
                        {copiedFieldId === 'tags' ? (
                          <Check className="w-3.5 h-3.5 text-[#34D399]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>Copiar etiquetas</span>
                      </button>
                    </div>
                  </div>
                  <textarea
                    id="seo-tags-input"
                    rows={3}
                    value={tagsDraft}
                    onChange={(e) => {
                      setTagsDraft(e.target.value);
                      updateActivePackage({ tags: parseTagInput(e.target.value) });
                    }}
                    className="w-full bg-[#161920] border border-white/[0.09] rounded-lg px-3.5 py-2 text-[13px] text-[#D8DCE4] focus:outline-none focus:border-[#E5A93C] resize-y"
                  />
                </section>
              )}

              {/* TIKTOK ONLY: Más opciones → Agrega un texto alternativo (ALT) */}
              {activePlatform === 'tiktok' && (
                <section className="rounded-xl bg-[#111318] border border-white/[0.08] p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-semibold text-[#E5A93C] tabular-nums">
                          PASO 03
                        </span>
                        <label
                          htmlFor="seo-alt-text"
                          className="text-[14px] font-semibold text-[#F4F5F7]"
                        >
                          {spec.altTextLabelEs}
                        </label>
                      </div>
                      <p className="text-[12px] text-[#8E96A4] flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#E5A93C] shrink-0" />
                        <span>{spec.altTextPlacementEs}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void copyText(
                          'alt_text',
                          activePackage.altTextOrAccessibility,
                          'Texto alternativo de TikTok'
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E5A93C]/15 hover:bg-[#E5A93C]/25 border border-[#E5A93C]/40 text-[12px] font-medium text-[#F4C874] transition-colors whitespace-nowrap"
                    >
                      {copiedFieldId === 'alt_text' ? (
                        <Check className="w-3.5 h-3.5 text-[#34D399]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>Copiar texto ALT</span>
                    </button>
                  </div>
                  <textarea
                    id="seo-alt-text"
                    rows={2}
                    value={activePackage.altTextOrAccessibility}
                    onChange={(e) =>
                      updateActivePackage({ altTextOrAccessibility: e.target.value })
                    }
                    className="w-full bg-[#161920] border border-white/[0.09] rounded-lg px-3.5 py-2 text-[13px] text-[#D8DCE4] focus:outline-none focus:border-[#E5A93C] resize-y"
                  />
                </section>
              )}

              {/* INSTAGRAM REELS ONLY: Step 02 (Botón 🔍 Tema) + Step 03 (Renombrar audio) */}
              {activePlatform === 'instagram' && (
                <section className="rounded-xl bg-[#111318] border border-white/[0.08] p-5 space-y-5">
                  {/* Step 02: 🔍 Tema */}
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] font-semibold text-[#E5A93C] tabular-nums">
                            PASO 02
                          </span>
                          <label
                            htmlFor="seo-ig-topics"
                            className="text-[14px] font-semibold text-[#F4F5F7]"
                          >
                            Botón «🔍 Tema» (selecciona hasta 3)
                          </label>
                        </div>
                        <p className="text-[12px] text-[#8E96A4] flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#E5A93C] shrink-0" />
                          <span>Instagram → Nuevo reel → Pulsa «🔍 Tema» debajo de la descripción</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void copyText('ig_topics', topicsDraft, 'Temas de Instagram')}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#171B22] hover:bg-[#1F242E] border border-white/[0.09] text-[12px] text-[#D8DCE4] transition-colors whitespace-nowrap"
                      >
                        {copiedFieldId === 'ig_topics' ? (
                          <Check className="w-3.5 h-3.5 text-[#34D399]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>Copiar</span>
                      </button>
                    </div>
                    <input
                      id="seo-ig-topics"
                      type="text"
                      value={topicsDraft}
                      onChange={(e) => {
                        setTopicsDraft(e.target.value);
                        updateActivePackage({
                          instagramTopics: parseTagInput(e.target.value).slice(0, 3),
                        });
                      }}
                      placeholder="Ej. Arte digital, Naturaleza y paisajes, Cine y animación"
                      className="w-full bg-[#161920] border border-white/[0.09] rounded-lg px-3.5 py-2 text-[13px] text-[#F4F5F7] focus:outline-none focus:border-[#E5A93C]"
                    />
                  </div>

                  {/* Step 03: Renombrar audio */}
                  <div className="space-y-2.5 pt-4 border-t border-white/[0.06]">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] font-semibold text-[#E5A93C] tabular-nums">
                            PASO 03
                          </span>
                          <label
                            htmlFor="seo-ig-audio-title"
                            className="text-[14px] font-semibold text-[#F4F5F7]"
                          >
                            Renombrar audio
                          </label>
                        </div>
                        <p className="text-[12px] text-[#8E96A4] flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#E5A93C] shrink-0" />
                          <span>Instagram → Nuevo reel → Pulsa «Renombrar audio» (donde dice «Audio original»)</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          void copyText(
                            'ig_audio',
                            activePackage.audioTitle || '',
                            'Nombre del audio'
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E5A93C]/15 hover:bg-[#E5A93C]/25 border border-[#E5A93C]/40 text-[12px] font-medium text-[#F4C874] transition-colors whitespace-nowrap"
                      >
                        {copiedFieldId === 'ig_audio' ? (
                          <Check className="w-3.5 h-3.5 text-[#34D399]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>Copiar nombre</span>
                      </button>
                    </div>
                    <input
                      id="seo-ig-audio-title"
                      type="text"
                      value={activePackage.audioTitle || ''}
                      onChange={(e) => updateActivePackage({ audioTitle: e.target.value })}
                      placeholder="Ej. Ambiance Océano Nocturno — Invisible Pixel Studio"
                      className="w-full bg-[#161920] border border-white/[0.09] rounded-lg px-3.5 py-2 text-[13px] font-medium text-[#F4F5F7] focus:outline-none focus:border-[#E5A93C]"
                    />
                  </div>
                </section>
              )}

              {/* OPTIONAL EXTRAS: Cover / Thumbnail, On-Screen Hook (Editor), Pinned Comment */}
              <section className="rounded-xl bg-[#111318] border border-white/[0.08] p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-semibold text-[#9AA2AE] tabular-nums">
                      PASO 04 · OPCIONAL
                    </span>
                    <h3 className="text-[13px] font-semibold text-[#F4F5F7]">
                      Portada y primer comentario fijado
                    </h3>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="seo-cover-text"
                        className="text-[12px] font-medium text-[#C8CDD5]"
                      >
                        {spec.coverTextLabelEs}
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          void copyText(
                            'cover',
                            activePackage.thumbnailOrCoverText,
                            'Texto de portada'
                          )
                        }
                        className="inline-flex items-center gap-1 text-[11px] text-[#9AA2AE] hover:text-white transition-colors"
                      >
                        {copiedFieldId === 'cover' ? (
                          <Check className="w-3 h-3 text-[#34D399]" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>Copiar</span>
                      </button>
                    </div>
                    <input
                      id="seo-cover-text"
                      type="text"
                      value={activePackage.thumbnailOrCoverText}
                      onChange={(e) =>
                        updateActivePackage({ thumbnailOrCoverText: e.target.value })
                      }
                      className="w-full bg-[#161920] border border-white/[0.09] rounded-lg px-3 py-2 text-[13px] font-medium text-[#F4F5F7] focus:outline-none focus:border-[#E5A93C]"
                    />
                    <p className="text-[11px] text-[#7D8590]">{spec.coverTextPlacementEs}</p>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="seo-pinned-cta"
                        className="text-[12px] font-medium text-[#C8CDD5]"
                      >
                        Primer comentario fijado
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          void copyText(
                            'pinned_cta',
                            activePackage.pinnedCommentOrCta,
                            'Comentario fijado'
                          )
                        }
                        className="inline-flex items-center gap-1 text-[11px] text-[#9AA2AE] hover:text-white transition-colors"
                      >
                        {copiedFieldId === 'pinned_cta' ? (
                          <Check className="w-3 h-3 text-[#34D399]" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>Copiar</span>
                      </button>
                    </div>
                    <input
                      id="seo-pinned-cta"
                      type="text"
                      value={activePackage.pinnedCommentOrCta}
                      onChange={(e) =>
                        updateActivePackage({ pinnedCommentOrCta: e.target.value })
                      }
                      className="w-full bg-[#161920] border border-white/[0.09] rounded-lg px-3 py-2 text-[13px] text-[#D8DCE4] focus:outline-none focus:border-[#E5A93C]"
                    />
                    <p className="text-[11px] text-[#7D8590]">{spec.pinnedCommentPlacementEs}</p>
                  </div>
                </div>

                <div className="space-y-1.5 pt-2 border-t border-white/[0.06]">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="seo-hook-text"
                      className="text-[12px] font-medium text-[#C8CDD5]"
                    >
                      {spec.hookLabelEs}
                    </label>
                    <button
                      type="button"
                      onClick={() => void copyText('hook', activePackage.hookText, 'Texto en pantalla')}
                      className="inline-flex items-center gap-1 text-[11px] text-[#9AA2AE] hover:text-white transition-colors"
                    >
                      {copiedFieldId === 'hook' ? (
                        <Check className="w-3 h-3 text-[#34D399]" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>Copiar</span>
                    </button>
                  </div>
                  <input
                    id="seo-hook-text"
                    type="text"
                    value={activePackage.hookText}
                    onChange={(e) => updateActivePackage({ hookText: e.target.value })}
                    className="w-full bg-[#161920] border border-white/[0.09] rounded-lg px-3 py-2 text-[13px] text-[#D8DCE4] focus:outline-none focus:border-[#E5A93C]"
                  />
                  <p className="text-[11px] text-[#7D8590]">{spec.hookPlacementEs}</p>
                </div>
              </section>
            </div>
          )}
        </div>
      </div>

      {/* Right Contextual Inspector: Real App Switch Checklist + Live Audit + Guidelines */}
      <InspectorPanel
        open={inspectorOpen}
        onClose={onCloseInspector}
        title={`Guía ${spec.name}`}
      >
        {/* 1. Real App Toggle Checklist */}
        <div className="space-y-3">
          <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#9AA2AE]">
            Ajustes en la app ({spec.name})
          </h3>
          <div className="divide-y divide-white/[0.06] rounded-lg border border-white/[0.08] bg-[#14171D]">
            {spec.appToggleChecklistEs.map((item, idx) => (
              <div key={idx} className="p-3 space-y-1">
                <div className="text-[12px] font-medium text-[#ECEEF2] leading-snug">
                  {item.settingPathEs}
                </div>
                <div className="text-[11px] font-medium text-[#E5A93C]">
                  {item.recommendedStateEs}
                </div>
                <p className="text-[11px] text-[#8E96A4] leading-snug">
                  {item.reasonEs}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* 2. Live Deterministic Audit */}
        <div className="space-y-3 pt-4 border-t border-white/[0.08]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#9AA2AE]">
              Auditoría en vivo
            </h3>
            {activePackage && (
              <span className="font-mono text-[11px] tabular-nums text-[#ECEEF2]">
                {passedChecksCount}/{complianceChecks.length} reglas
              </span>
            )}
          </div>

          {activePackage ? (
            <div className="divide-y divide-white/[0.06] rounded-lg border border-white/[0.08] bg-[#14171D]">
              {complianceChecks.map((check) => (
                <div key={check.id} className="p-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-[12px] font-medium text-[#ECEEF2] min-w-0">
                      {check.status === 'ok' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#34D399] shrink-0" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5 text-[#E5A93C] shrink-0" />
                      )}
                      <span className="truncate">{check.labelEs}</span>
                    </span>
                    <span className="font-mono text-[11px] text-[#9AA2AE] tabular-nums shrink-0">
                      {check.metricText}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#8E96A4] leading-snug pl-5">
                    {check.detailEs}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-lg border border-white/[0.07] bg-[#14171D] p-3.5 text-[12px] text-[#8E96A4] leading-relaxed">
              Genera el paquete de {spec.name} para validar longitud, hashtags y campos nativos en vivo.
            </div>
          )}
        </div>

        {/* 3. Project-Specific Strategy Notes */}
        {activePackage && activePackage.algorithmStrategyNotesEs.length > 0 && (
          <div className="space-y-2.5 pt-4 border-t border-white/[0.08]">
            <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#9AA2AE]">
              Táctica para este video
            </h3>
            <ul className="space-y-2">
              {activePackage.algorithmStrategyNotesEs.map((note, idx) => (
                <li
                  key={idx}
                  className="text-[12px] text-[#C8CDD5] leading-relaxed flex items-start gap-2"
                >
                  <span className="font-mono text-[11px] text-[#E5A93C] tabular-nums shrink-0 mt-0.5">
                    0{idx + 1}
                  </span>
                  <span>{note}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* 4. Official Platform Rules */}
        <div className="space-y-2.5 pt-4 border-t border-white/[0.08]">
          <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#9AA2AE]">
            Reglas clave ({spec.name})
          </h3>
          <ul className="space-y-2">
            {spec.coreRulesEs.map((rule, idx) => (
              <li key={idx} className="text-[12px] text-[#9AA2AE] leading-relaxed">
                • {rule}
              </li>
            ))}
          </ul>
        </div>
      </InspectorPanel>
    </div>
  );
};
