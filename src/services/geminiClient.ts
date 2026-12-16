import {
  AmbianceWorldArchetype,
  AmbianceWorldProfile,
  AspectRatioId,
  CameraMovementId,
  Project,
  ReferenceCategoryId,
  Scene,
  SeoLanguageId,
  SeoPlatformId,
  SeoPlatformPackage,
  ShotSizeId,
  TechVehicleArchetype,
  TechVehicleFusionProfile,
  VisualDna,
} from '../types/project';

export const MAX_VISION_IMAGES = 4;

export interface ChatImageAttachment {
  id?: string;
  name: string;
  dataUrl: string;
  source?: 'upload' | 'library';
  refId?: string;
}

export interface DirectorSceneProposal {
  name: string;
  narrativeDescription: string;
  charactersInvolved: string;
  locationAndEnvironment: string;
  subjectAction: string;
  composition: string;
  lighting: string;
  atmosphere: string;
  shotSize: ShotSizeId;
  cameraAngle: string;
  focalLength: string;
  depthOfField: string;
  durationSeconds: number;
  aspectRatio?: AspectRatioId;
  negativeInstructions: string;
  recommendedReferenceNames: string[];
  animation: {
    cameraMovement: CameraMovementId;
    intensity: 'subtle' | 'moderate' | 'dynamic';
    cameraNotes: string;
    subjectMovement: string;
    environmentalMovement: string;
    motionRestrictions: string;
  };
}

export interface DirectorScenePatch {
  sceneNumber: number;
  name?: string;
  narrativeDescription?: string;
  charactersInvolved?: string;
  locationAndEnvironment?: string;
  subjectAction?: string;
  composition?: string;
  lighting?: string;
  atmosphere?: string;
  shotSize?: ShotSizeId;
  cameraAngle?: string;
  focalLength?: string;
  depthOfField?: string;
  durationSeconds?: number;
  aspectRatio?: AspectRatioId;
  negativeInstructions?: string;
  animation?: Partial<DirectorSceneProposal['animation']>;
}

export type DirectorVisualDnaPatch = Partial<{
  [K in Exclude<keyof VisualDna, 'colorPalette'>]: string;
}>;

export interface DirectorProjectBatchEdit {
  summaryEs: string;
  visualDnaPatch?: DirectorVisualDnaPatch;
  scenePatches?: DirectorScenePatch[];
}

export type ReferenceVariationMode =
  | 'strict_fidelity'
  | 'balanced_adaptation'
  | 'controlled_exploration'
  | 'creative_variation';

export interface DirectorReferenceDirective {
  id?: string;
  name?: string;
  titleEs?: string;
  category: ReferenceCategoryId;
  briefEs?: string;
  subjectBrief?: string;
  angleOrFraming?: string;
  notesEs?: string;
  notes?: string;
  aspectRatio?: AspectRatioId;
  variationMode: ReferenceVariationMode;
  influenceType?: string;
  suggestedPromptEn?: string;
  rationaleEs?: string;
  sourceAttachmentNames?: string[];
  baseLibraryReferenceNames?: string[];
  targetReferenceId?: string;
}

export interface DirectorTargetReferenceContext {
  mode: 'new' | 'existing';
  referenceId?: string;
  referenceName?: string;
  category?: ReferenceCategoryId;
  description?: string;
}

export interface DirectorChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  attachments?: ChatImageAttachment[];
  sceneProposal?: DirectorSceneProposal | null;
  batchEdit?: DirectorProjectBatchEdit | null;
  referenceDirectives?: DirectorReferenceDirective[] | null;
}

export interface DirectorChatResponse {
  replyEs: string;
  sceneProposal: DirectorSceneProposal | null;
  batchEdit: DirectorProjectBatchEdit | null;
  referenceDirectives?: DirectorReferenceDirective[] | null;
}

export interface ReferenceStudioPromptRequest {
  category: ReferenceCategoryId;
  categoryLabelEs: string;
  name: string;
  briefEs: string;
  notesEs: string;
  aspectRatio: AspectRatioId;
  variationMode: ReferenceVariationMode;
  targetModel?: string;
}

export interface ReferenceStudioPromptResult {
  suggestedName: string;
  suggestedDescription: string;
  suggestedBriefEs?: string;
  suggestedNotesEs?: string;
  visualAnalysisEs: string | null;
  englishPrompt: string;
  guidanceEs: string;
}

export interface ReferenceStudioChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  attachments?: Array<{ name: string; dataUrl: string }>;
  promptResult?: ReferenceStudioPromptResult | null;
}

export interface GeneratedSceneBlueprint {
  summaryEs?: string;
  name?: string;
  narrativeDescription?: string;
  charactersInvolved?: string;
  locationAndEnvironment?: string;
  subjectAction?: string;
  composition?: string;
  lighting?: string;
  atmosphere?: string;
  shotSize?: ShotSizeId;
  cameraAngle?: string;
  focalLength?: string;
  depthOfField?: string;
  durationSeconds?: number;
  negativeInstructions?: string;
  animation?: Partial<DirectorSceneProposal['animation']>;
}

export interface BootstrapProjectRequest {
  mode?: 'full' | 'scenes_only';
  productionType: Project['productionType'];
  vehicleSubtype?: TechVehicleArchetype;
  projectName: string;
  description: string;
  creativeConcept: string;
  aspectRatio: AspectRatioId;
  sceneCount: number;
  images?: Array<{ name: string; dataUrl: string }>;
  styleImages?: Array<{ name: string; dataUrl: string; slotRole?: 'vehicle' | 'sony_product' }>;
  existingDna?: VisualDna;
}

export interface BootstrapProjectResponse {
  projectName?: string;
  description?: string;
  creativeConcept?: string;
  visualDna?: Partial<VisualDna>;
  scenes?: DirectorSceneProposal[];
  summaryEs?: string;
}

export interface AnalyzeTechVehicleRefsResponse {
  detectedSubtype: TechVehicleArchetype;
  vehicleSummaryEs: string;
  vehicleMorphologyEn: string;
  hasExposedMechanics: boolean;
  productNameEs: string;
  productBrandMark: string;
  productDominantColorEn: string;
  productMaterialsEn: string;
  productHardwareMotifsEn: string;
  paletteColors: { name: string; hex: string; usage?: string }[];
}

export interface AnalyzeAmbianceRefsRequest {
  seedImage?: { name?: string; dataUrl: string } | null;
  moodImage?: { name?: string; dataUrl: string } | null;
  requestedArchetype?: AmbianceWorldArchetype | 'auto';
}

export interface AnalyzeAmbianceRefsResponse {
  detectedArchetype: AmbianceWorldArchetype;
  worldSummaryEs: string;
  environmentSignatureEn: string;
  architecturalMotifsEn: string;
  lightingSignatureEn: string;
  atmosphereEn: string;
  materialsAndTexturesEn: string;
  recommendedSoundscapeEn: string;
  paletteColors: { name: string; hex: string; usage?: string }[];
}

async function postJson<T>(url: string, body: unknown, timeoutMs = 90_000): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg =
        typeof (data as { error?: string }).error === 'string' &&
        (data as { error?: string }).error!.trim()
          ? (data as { error?: string }).error!
          : `Error HTTP ${res.status} en ${url}`;
      throw new Error(msg);
    }
    return data as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('La solicitud a Gemini excedió el tiempo de espera. Intenta de nuevo.');
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Downscales and compresses an image File or data URL to a lightweight JPEG dataUrl
 * suitable for fast multimodal Vision API payloads.
 */
export async function prepareVisionDataUrl(
  input: File | string,
  maxDim = 1024,
  quality = 0.82
): Promise<string> {
  const rawDataUrl =
    typeof input === 'string'
      ? input
      : await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result ?? ''));
          reader.onerror = () => reject(new Error('No se pudo leer el archivo de imagen.'));
          reader.readAsDataURL(input);
        });

  if (!rawDataUrl.startsWith('data:image/')) {
    return rawDataUrl;
  }

  return await new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) {
          resolve(rawDataUrl);
          return;
        }
        const scale = Math.min(1, maxDim / Math.max(w, h));
        const targetW = Math.max(1, Math.round(w * scale));
        const targetH = Math.max(1, Math.round(h * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve(compressed.length < rawDataUrl.length ? compressed : rawDataUrl);
      } catch {
        resolve(rawDataUrl);
      }
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

function serializeProjectContext(project: Project, activeScene: Scene | null) {
  return {
    id: project.id,
    name: project.name,
    description: project.description,
    creativeConcept: project.creativeConcept,
    productionType: project.productionType,
    visualDna: project.visualDna,
    references: project.references
      .filter((r) => !r.archived)
      .map((r) => ({
        id: r.id,
        name: r.name,
        category: r.category,
        role: r.role,
        description: r.description,
      })),
    scenes: project.scenes.map((s) => ({
      number: s.number,
      name: s.name,
      status: s.status,
      shotSize: s.shotSize,
      aspectRatio: s.aspectRatio,
      durationSeconds: s.durationSeconds,
      narrativeDescription: s.narrativeDescription,
      charactersInvolved: s.charactersInvolved,
      locationAndEnvironment: s.locationAndEnvironment,
      subjectAction: s.subjectAction,
      composition: s.composition,
      lighting: s.lighting,
      atmosphere: s.atmosphere,
      cameraAngle: s.cameraAngle,
      focalLength: s.focalLength,
      negativeInstructions: s.negativeInstructions,
      animation: {
        cameraMovement: s.animation.cameraMovement,
        intensity: s.animation.intensity,
        cameraNotes: s.animation.cameraNotes,
        subjectMovement: s.animation.subjectMovement,
        environmentalMovement: s.animation.environmentalMovement,
      },
    })),
    activeSceneNumber: activeScene?.number ?? null,
  };
}

export async function sendDirectorChat(
  project: Project,
  activeScene: Scene | null,
  messages: Array<{ role: 'user' | 'assistant'; content: string }>,
  images?: Array<{ name: string; dataUrl: string }>,
  options?: {
    targetMode?: 'scene_dna' | 'reference_studio';
    targetReferenceContext?: DirectorTargetReferenceContext | null;
  }
): Promise<DirectorChatResponse> {
  return postJson<DirectorChatResponse>('/api/gemini/director-chat', {
    projectContext: serializeProjectContext(project, activeScene),
    messages,
    images: (images ?? []).slice(0, MAX_VISION_IMAGES),
    targetMode: options?.targetMode ?? 'scene_dna',
    targetReferenceContext: options?.targetReferenceContext ?? null,
  });
}

export async function generateReferencePromptWithGemini(
  project: Project,
  request: ReferenceStudioPromptRequest,
  inspirationImages?: Array<{ name: string; dataUrl: string }>
): Promise<ReferenceStudioPromptResult> {
  return postJson<ReferenceStudioPromptResult>('/api/gemini/reference-prompt', {
    projectContext: serializeProjectContext(project, project.scenes[0] ?? null),
    request,
    inspirationImages: (inspirationImages ?? []).slice(0, MAX_VISION_IMAGES),
  });
}

export async function sendReferenceStudioChat(
  project: Project,
  params: {
    category: ReferenceCategoryId;
    categoryLabelEs: string;
    aspectRatio: AspectRatioId;
    variationMode: ReferenceVariationMode;
    messages: Array<{ role: 'user' | 'assistant'; content: string }>;
    images?: Array<{ name: string; dataUrl: string }>;
  }
): Promise<{
  replyEs: string;
  promptResult: ReferenceStudioPromptResult | null;
}> {
  return postJson('/api/gemini/reference-chat', {
    projectContext: serializeProjectContext(project, project.scenes[0] ?? null),
    category: params.category,
    categoryLabelEs: params.categoryLabelEs,
    aspectRatio: params.aspectRatio,
    variationMode: params.variationMode,
    messages: params.messages,
    images: (params.images ?? []).slice(0, MAX_VISION_IMAGES),
  });
}

export async function bootstrapProjectWithGemini(
  request: BootstrapProjectRequest
): Promise<BootstrapProjectResponse> {
  return postJson<BootstrapProjectResponse>('/api/gemini/bootstrap-project', request, 110_000);
}

export async function generateSceneFromBriefWithGemini(
  project: Project,
  scene: Scene,
  brief: string
): Promise<GeneratedSceneBlueprint> {
  return postJson<GeneratedSceneBlueprint>('/api/gemini/generate-scene', {
    brief,
    productionType: project.productionType,
    vehicleSubtype: project.techVehicleSubtype,
    projectContext: serializeProjectContext(project, scene),
    sceneNumber: scene.number,
    aspectRatio: scene.aspectRatio,
  });
}

export async function generateSeoPackageWithGemini(
  project: Project,
  options: {
    platform: SeoPlatformId;
    language: SeoLanguageId;
    formatMode: 'short' | 'long' | 'reel';
    audienceNotes?: string;
  }
): Promise<SeoPlatformPackage> {
  return postJson<SeoPlatformPackage>('/api/gemini/seo-package', {
    platform: options.platform,
    language: options.language,
    formatMode: options.formatMode,
    audienceNotes: options.audienceNotes ?? '',
    projectContext: serializeProjectContext(project, project.scenes[0] ?? null),
  });
}

export async function transcribeAudioWithGemini(
  audioBase64: string,
  mimeType: string
): Promise<string> {
  const res = await postJson<{ text?: string; transcript?: string }>(
    '/api/gemini/transcribe-audio',
    { audioBase64, mimeType },
    45_000
  );
  return (res.text ?? res.transcript ?? '').trim();
}

export async function analyzeTechVehicleReferencesWithGemini(params: {
  vehicleImage?: { name?: string; dataUrl: string } | null;
  productImage?: { name?: string; dataUrl: string } | null;
  requestedSubtype?: TechVehicleArchetype | 'auto';
}): Promise<TechVehicleFusionProfile> {
  const preparedVehicle = params.vehicleImage?.dataUrl
    ? {
        name: params.vehicleImage.name,
        dataUrl: await prepareVisionDataUrl(params.vehicleImage.dataUrl, 960, 0.8),
      }
    : null;
  const preparedProduct = params.productImage?.dataUrl
    ? {
        name: params.productImage.name,
        dataUrl: await prepareVisionDataUrl(params.productImage.dataUrl, 960, 0.8),
      }
    : null;

  const raw = await postJson<AnalyzeTechVehicleRefsResponse>(
    '/api/gemini/analyze-tech-vehicle-refs',
    {
      vehicleImage: preparedVehicle,
      productImage: preparedProduct,
      requestedSubtype: params.requestedSubtype ?? 'auto',
    },
    90_000
  );

  return {
    detectedSubtype: raw.detectedSubtype,
    vehicleSummaryEs: raw.vehicleSummaryEs || '',
    vehicleMorphologyEn: raw.vehicleMorphologyEn || '',
    hasExposedMechanics: Boolean(raw.hasExposedMechanics),
    productNameEs: raw.productNameEs || '',
    productBrandMark: raw.productBrandMark || '',
    productDominantColorEn: raw.productDominantColorEn || '',
    productMaterialsEn: raw.productMaterialsEn || '',
    productHardwareMotifsEn: raw.productHardwareMotifsEn || '',
    paletteColors: Array.isArray(raw.paletteColors) ? raw.paletteColors : [],
    analyzedAt: Date.now(),
  };
}

export async function analyzeAmbianceReferencesWithGemini(
  params: AnalyzeAmbianceRefsRequest
): Promise<AmbianceWorldProfile> {
  const preparedSeed = params.seedImage?.dataUrl
    ? {
        name: params.seedImage.name,
        dataUrl: await prepareVisionDataUrl(params.seedImage.dataUrl, 960, 0.82),
      }
    : null;
  const preparedMood = params.moodImage?.dataUrl
    ? {
        name: params.moodImage.name,
        dataUrl: await prepareVisionDataUrl(params.moodImage.dataUrl, 960, 0.82),
      }
    : null;

  const raw = await postJson<AnalyzeAmbianceRefsResponse>(
    '/api/gemini/analyze-ambiance-ref',
    {
      seedImage: preparedSeed,
      moodImage: preparedMood,
      requestedArchetype: params.requestedArchetype ?? 'auto',
    },
    90_000
  );

  return {
    detectedArchetype: raw.detectedArchetype,
    worldSummaryEs: raw.worldSummaryEs || '',
    environmentSignatureEn: raw.environmentSignatureEn || '',
    architecturalMotifsEn: raw.architecturalMotifsEn || '',
    lightingSignatureEn: raw.lightingSignatureEn || '',
    atmosphereEn: raw.atmosphereEn || '',
    materialsAndTexturesEn: raw.materialsAndTexturesEn || '',
    recommendedSoundscapeEn: raw.recommendedSoundscapeEn || '',
    paletteColors: Array.isArray(raw.paletteColors) ? raw.paletteColors : [],
    analyzedAt: Date.now(),
  };
}
