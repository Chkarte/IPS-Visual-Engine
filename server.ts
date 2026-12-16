import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  buildAmbianceTemplatePromptSpec,
  getAmbianceTemplateSlot,
  resolveAmbianceReferencePolicy,
} from './src/data/ambianceTemplate';
import {
  buildTechVehicleTemplatePromptSpec,
  getTechVehicleTemplateSlot,
  resolveTechVehicleSonyProductName,
} from './src/data/techVehicleTemplate';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const GEMINI_TEXT_MODEL = 'gemini-4-hydrogen';
const GEMINI_FALLBACK_MODEL = 'gemini-3.5-flash-lite';
const GEMINI_TRANSCRIBE_MODEL = 'gemini-3.5-transcribe';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getGeminiBetaClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isTransientGeminiError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const status = (err as { status?: number; code?: number })?.status ??
    (err as { status?: number; code?: number })?.code;
  if (status === 503 || status === 429 || status === 500 || status === 502 || status === 504) {
    return true;
  }
  return /503|UNAVAILABLE|high demand|overloaded|429|RESOURCE_EXHAUSTED|500|INTERNAL|temporarily|ECONNRESET|ETIMEDOUT|GEMINI_TIMEOUT|GEMINI_EMPTY_RESPONSE/i.test(
    raw
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    promise.finally(() => {
      if (timer) clearTimeout(timer);
    }),
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        reject(new Error('GEMINI_TIMEOUT'));
      }, timeoutMs);
    }),
  ]);
}

function isRateLimitError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const status = (err as { status?: number; code?: number })?.status ??
    (err as { status?: number; code?: number })?.code;
  return status === 429 || /429|RESOURCE_EXHAUSTED|quota/i.test(raw);
}

function isDailyQuotaExhausted(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  return /GenerateRequestsPerDay|per\s+day\s+limit\s+exceeded/i.test(raw);
}

function isHighDemandError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const status = (err as { status?: number; code?: number })?.status ??
    (err as { status?: number; code?: number })?.code;
  return status === 503 || /503|UNAVAILABLE|high demand|overloaded/i.test(raw);
}

// Tracks temporary cooldown when a model hits rate limit (429) or high-demand spike (503)
const modelQuotaCooldownUntil = new Map<string, number>();

function markModelCooldown(model: string, err: unknown): void {
  const isDaily = isDailyQuotaExhausted(err);
  const cooldownMs = isDaily ? 15 * 60_000 : isHighDemandError(err) ? 60_000 : 45_000;
  modelQuotaCooldownUntil.set(model, Date.now() + cooldownMs);
}

function isModelInCooldown(model: string): boolean {
  const until = modelQuotaCooldownUntil.get(model);
  if (!until) return false;
  if (Date.now() >= until) {
    modelQuotaCooldownUntil.delete(model);
    return false;
  }
  return true;
}

function parseJsonLoosely(rawText: string): unknown {
  const trimmed = rawText.trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(unfenced);
  } catch {
    const firstBrace = unfenced.indexOf('{');
    const lastBrace = unfenced.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(unfenced.slice(firstBrace, lastBrace + 1));
    }
    throw new Error('GEMINI_EMPTY_RESPONSE');
  }
}

function normalizeReferenceStudioResult(
  rawText: string,
  hasImages: boolean
): {
  suggestedName: string;
  suggestedDescription: string;
  suggestedBriefEs?: string;
  suggestedNotesEs?: string;
  visualAnalysisEs: string | null;
  englishPrompt: string;
  guidanceEs: string;
} | null {
  try {
    const parsedRaw = parseJsonLoosely(rawText);
    const obj = Array.isArray(parsedRaw) ? parsedRaw[0] : parsedRaw;
    if (!obj || typeof obj !== 'object') return null;
    const rec = obj as Record<string, unknown>;

    const promptCandidates = [
      rec.englishPrompt,
      rec.english_prompt,
      rec.prompt,
      rec.referencePrompt,
    ];
    const englishPrompt =
      promptCandidates.find(
        (v): v is string => typeof v === 'string' && v.trim().length >= 15
      )?.trim() ?? '';

    if (!englishPrompt) return null;

    const suggestedName =
      typeof rec.suggestedName === 'string' && rec.suggestedName.trim()
        ? rec.suggestedName.trim()
        : typeof rec.name === 'string' && rec.name.trim()
          ? rec.name.trim()
          : 'Referencia visual generada';

    const suggestedDescription =
      typeof rec.suggestedDescription === 'string' && rec.suggestedDescription.trim()
        ? rec.suggestedDescription.trim()
        : typeof rec.description === 'string' && rec.description.trim()
          ? rec.description.trim()
          : 'Referencia visual alineada al ADN del proyecto.';

    const suggestedBriefEs =
      typeof rec.suggestedBriefEs === 'string' && rec.suggestedBriefEs.trim()
        ? rec.suggestedBriefEs.trim()
        : undefined;

    const suggestedNotesEs =
      typeof rec.suggestedNotesEs === 'string' && rec.suggestedNotesEs.trim()
        ? rec.suggestedNotesEs.trim()
        : undefined;

    const visualAnalysisEs =
      hasImages &&
      typeof rec.visualAnalysisEs === 'string' &&
      rec.visualAnalysisEs.trim()
        ? rec.visualAnalysisEs.trim()
        : null;

    const guidanceEs =
      typeof rec.guidanceEs === 'string' && rec.guidanceEs.trim()
        ? rec.guidanceEs.trim()
        : hasImages
          ? 'Copia este prompt en Google Flow / Nano Banana Pro y, si buscas mayor fidelidad, adjunta también tu imagen base.'
          : 'Copia este prompt en Google Flow / Nano Banana Pro para generar tu referencia limpia.';

    return {
      suggestedName,
      suggestedDescription,
      ...(suggestedBriefEs ? { suggestedBriefEs } : {}),
      ...(suggestedNotesEs ? { suggestedNotesEs } : {}),
      visualAnalysisEs,
      englishPrompt,
      guidanceEs,
    };
  } catch {
    return null;
  }
}

async function generateWithRetryAndFallback(
  ai: GoogleGenAI,
  params: {
    contents: Parameters<GoogleGenAI['models']['generateContent']>[0]['contents'];
    config: Parameters<GoogleGenAI['models']['generateContent']>[0]['config'];
    validateResponse?: (text: string) => boolean;
    profile?: 'standard' | 'large_json';
  }
) {
  const primaryInCooldown = isModelInCooldown(GEMINI_TEXT_MODEL);
  const isLargeJson = params.profile === 'large_json';
  const startedAt = Date.now();
  const TOTAL_BUDGET_MS = isLargeJson ? 48_000 : 38_000;

  const attempts: Array<{
    model: string;
    delayBeforeMs: number;
    maxTimeoutMs: number;
    thinkingOverride?: ThinkingLevel;
  }> = primaryInCooldown
    ? isLargeJson
      ? [
          {
            model: GEMINI_FALLBACK_MODEL,
            delayBeforeMs: 0,
            maxTimeoutMs: 24_000,
            thinkingOverride: ThinkingLevel.MINIMAL,
          },
          {
            model: GEMINI_FALLBACK_MODEL,
            delayBeforeMs: 1_200,
            maxTimeoutMs: 18_000,
            thinkingOverride: ThinkingLevel.MINIMAL,
          },
        ]
      : [
          {
            model: GEMINI_FALLBACK_MODEL,
            delayBeforeMs: 0,
            maxTimeoutMs: 15_000,
            thinkingOverride: ThinkingLevel.MINIMAL,
          },
          {
            model: GEMINI_FALLBACK_MODEL,
            delayBeforeMs: 1_000,
            maxTimeoutMs: 12_000,
            thinkingOverride: ThinkingLevel.MINIMAL,
          },
          {
            model: GEMINI_FALLBACK_MODEL,
            delayBeforeMs: 2_000,
            maxTimeoutMs: 10_000,
            thinkingOverride: ThinkingLevel.MINIMAL,
          },
        ]
    : isLargeJson
      ? [
          {
            model: GEMINI_TEXT_MODEL,
            delayBeforeMs: 0,
            maxTimeoutMs: 18_000,
            thinkingOverride: ThinkingLevel.LOW,
          },
          {
            model: GEMINI_FALLBACK_MODEL,
            delayBeforeMs: 600,
            maxTimeoutMs: 18_000,
            thinkingOverride: ThinkingLevel.MINIMAL,
          },
          {
            model: GEMINI_FALLBACK_MODEL,
            delayBeforeMs: 1_500,
            maxTimeoutMs: 14_000,
            thinkingOverride: ThinkingLevel.MINIMAL,
          },
        ]
      : [
          {
            model: GEMINI_TEXT_MODEL,
            delayBeforeMs: 0,
            maxTimeoutMs: 14_000,
            thinkingOverride: ThinkingLevel.LOW,
          },
          {
            model: GEMINI_FALLBACK_MODEL,
            delayBeforeMs: 600,
            maxTimeoutMs: 12_000,
            thinkingOverride: ThinkingLevel.MINIMAL,
          },
          {
            model: GEMINI_FALLBACK_MODEL,
            delayBeforeMs: 1_500,
            maxTimeoutMs: 10_000,
            thinkingOverride: ThinkingLevel.MINIMAL,
          },
        ];

  let lastError: unknown = null;

  for (let i = 0; i < attempts.length; i++) {
    const attempt = attempts[i];
    const elapsed = Date.now() - startedAt;
    const remainingBeforeDelay = TOTAL_BUDGET_MS - elapsed;
    if (remainingBeforeDelay < 3_500) {
      break;
    }
    if (attempt.delayBeforeMs > 0) {
      await sleep(Math.min(attempt.delayBeforeMs, Math.max(0, remainingBeforeDelay - 3_500)));
    }
    const remaining = TOTAL_BUDGET_MS - (Date.now() - startedAt);
    if (remaining < 3_000) {
      break;
    }
    const timeoutMs = Math.min(attempt.maxTimeoutMs, remaining);
    try {
      const safeThinkingOverride =
        attempt.model === GEMINI_TEXT_MODEL && attempt.thinkingOverride === ThinkingLevel.MINIMAL
          ? ThinkingLevel.LOW
          : attempt.thinkingOverride;
      const attemptConfig =
        safeThinkingOverride && params.config?.thinkingConfig
          ? {
              ...params.config,
              thinkingConfig: { thinkingLevel: safeThinkingOverride },
            }
          : params.config;
      const result = await withTimeout(
        ai.models.generateContent({
          model: attempt.model,
          contents: params.contents,
          config: attemptConfig,
        }),
        timeoutMs
      );
      const text = (result.text ?? '').trim();
      if (!text || (params.validateResponse && !params.validateResponse(text))) {
        throw new Error('GEMINI_EMPTY_RESPONSE');
      }
      return result;
    } catch (err) {
      lastError = err;
      if (isRateLimitError(err) || isHighDemandError(err)) {
        markModelCooldown(attempt.model, err);
        // If fallback model itself is rate-limited, stop retrying immediately
        if (isRateLimitError(err) && attempt.model === GEMINI_FALLBACK_MODEL) {
          break;
        }
      }
      if (!isTransientGeminiError(err)) {
        throw err;
      }
    }
  }

  throw lastError ?? new Error('GEMINI_TIMEOUT');
}

function getHttpStatusForGeminiError(err: unknown): number {
  const raw = err instanceof Error ? err.message : '';
  const status = (err as { status?: number; code?: number })?.status ??
    (err as { status?: number; code?: number })?.code;
  if (status === 429 || /429|RESOURCE_EXHAUSTED|quota/i.test(raw)) return 429;
  if (status === 503 || /503|UNAVAILABLE|high demand|overloaded|GEMINI_TIMEOUT|ETIMEDOUT/i.test(raw)) {
    return 503;
  }
  if (/GEMINI_EMPTY_RESPONSE/i.test(raw)) return 502;
  if (status === 403 || /403|PERMISSION_DENIED|API_KEY_INVALID/i.test(raw)) return 403;
  return 500;
}

function getErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : '';
  if (/GEMINI_EMPTY_RESPONSE/i.test(raw)) {
    return 'Gemini devolvió un prompt vacío o incompleto al analizar la solicitud. Pulsa «Reintentar» en unos segundos.';
  }
  if (/GEMINI_TIMEOUT|ETIMEDOUT/i.test(raw)) {
    return 'Gemini tardó demasiado en responder por saturación temporal. Pulsa «Reintentar» en unos segundos.';
  }
  if (/503|UNAVAILABLE|high demand|overloaded/i.test(raw)) {
    return 'Los servidores de Gemini tienen alta demanda temporal en este momento. Intenta nuevamente en unos segundos.';
  }
  if (/GenerateRequestsPerDay|per\s+day\s+limit\s+exceeded/i.test(raw)) {
    return 'Se alcanzó el límite diario gratuito de tu clave API de Gemini (20 solicitudes/día en el modelo principal). Selecciona una clave con facturación en Settings > Secrets para ampliar la cuota.';
  }
  if (/429|RESOURCE_EXHAUSTED|quota/i.test(raw)) {
    return 'Se alcanzó el límite de cuota de tu clave API de Gemini. Espera 1 minuto o selecciona una clave con facturación en Settings > Secrets para aumentar la cuota.';
  }
  if (/403|PERMISSION_DENIED|API_KEY_INVALID/i.test(raw)) {
    return 'La clave de Gemini no tiene permisos válidos en este entorno. Revísala en Settings > Secrets.';
  }
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as { error?: { message?: string } };
      if (parsed?.error?.message) return parsed.error.message;
    } catch {
      // Not raw JSON
    }
    return raw;
  }
  return 'Error inesperado al comunicar con Gemini.';
}

function sendGeminiErrorResponse(
  res: Response,
  routeLabel: string,
  prefixEs: string,
  err: unknown
): void {
  const httpStatus = getHttpStatusForGeminiError(err);
  if (httpStatus >= 500 && httpStatus !== 503 && httpStatus !== 502) {
    console.error(`[${routeLabel}]`, err);
  }
  res.status(httpStatus).json({
    error: `${prefixEs}: ${getErrorMessage(err)}`,
  });
}

interface DirectorChatRequestBody {
  projectContext?: {
    name?: string;
    description?: string;
    creativeConcept?: string;
    totalDurationSeconds?: number;
    visualDna?: Record<string, unknown>;
    references?: Array<{
      id: string;
      name: string;
      category: string;
      role: string;
      priority: number;
      description: string;
    }>;
    scenes?: Array<{
      number: number;
      name: string;
      shotSize: string;
      durationSeconds: number;
      status: string;
      narrativeDescription: string;
      cameraMovement: string;
    }>;
  };
  activeSceneContext?: {
    number: number;
    name: string;
    narrativeDescription: string;
    charactersInvolved: string;
    subjectAction: string;
    locationAndEnvironment: string;
    composition: string;
    lighting: string;
    negativeInstructions: string;
    shotSize: string;
    focalLength: string;
    cameraAngle: string;
    depthOfField: string;
    durationSeconds: number;
    aspectRatio: string;
    selectedReferenceNames: string[];
    animation?: {
      cameraMovement: string;
      intensity: string;
      durationSeconds: number;
      cameraNotes: string;
      subjectMovement: string;
      environmentalMovement: string;
      motionRestrictions: string;
    };
  } | null;
  targetMode?: 'scene_dna' | 'reference_studio';
  targetReferenceContext?: {
    mode: 'new' | 'existing';
    referenceId?: string;
    referenceName?: string;
    category?: string;
    description?: string;
  } | null;
  messages?: Array<{
    role: 'user' | 'assistant';
    content: string;
    attachmentNames?: string[];
  }>;
  images?: Array<{
    name: string;
    dataUrl: string;
  }>;
}

interface ReferencePromptRequestBody {
  projectContext?: {
    name?: string;
    description?: string;
    creativeConcept?: string;
    visualDna?: Record<string, unknown>;
    existingRefNames?: string[];
  };
  request?: {
    category: string;
    categoryLabelEs: string;
    role: string;
    subjectBrief: string;
    angleOrFraming: string;
    aspectRatio: string;
    notes?: string;
    variationMode?: string;
    inspirationImages?: Array<{
      name: string;
      influenceType: string;
      influenceLabelEs: string;
      note?: string;
      dataUrl: string;
    }>;
  };
}

interface ProjectBootstrapRequestBody {
  mode?: 'full' | 'scenes_only';
  productionType?: 'narrative' | 'ambiance' | 'tech_vehicle';
  vehicleSubtype?: 'motorcycle' | 'car';
  name?: string;
  description?: string;
  creativeConcept?: string;
  aspectRatio?: string;
  sceneCount?: number;
  basePresetName?: string;
  existingVisualDna?: Record<string, unknown> | null;
  existingReferenceNames?: string[];
  extraDirection?: string;
  styleImages?: Array<{
    name: string;
    dataUrl: string;
    slotRole?: 'vehicle' | 'sony_product';
  }>;
}

const DIRECTOR_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    replyEs: {
      type: Type.STRING,
      description:
        'Respuesta clara, creativa y directa del director creativo en español. Incluye consejos cinematográficos concretos, ritmo, cámara y flujo en Google Flow / Nano Banana / Veo.',
    },
    hasSceneProposal: {
      type: Type.BOOLEAN,
      description:
        'Verdadero SOLO si el usuario pide diseñar, crear, ajustar o proponer una escena o insert concreto para aplicar al proyecto. Falso si solo hace una pregunta general o pide una escaleta sin aplicar una escena individual.',
    },
    sceneProposal: {
      type: Type.OBJECT,
      nullable: true,
      description:
        'Propuesta estructurada lista para autocompletar Director de escenas y Director de animación cuando hasSceneProposal es verdadero.',
      properties: {
        name: { type: Type.STRING, description: 'Título corto y evocador de la escena.' },
        narrativeDescription: {
          type: Type.STRING,
          description: 'Descripción narrativa y dramática concisa (en inglés o español claro).',
        },
        charactersInvolved: {
          type: Type.STRING,
          description:
            'Personajes visibles en el plano, o "None — uninhabited architectural/object shot" si no hay personajes.',
        },
        subjectAction: {
          type: Type.STRING,
          description: 'Acción principal o estado visual del sujeto en el fotograma inicial (en inglés).',
        },
        locationAndEnvironment: {
          type: Type.STRING,
          description: 'Ubicación y entorno físico exacto visible en el plano (en inglés).',
        },
        composition: {
          type: Type.STRING,
          description: 'Composición, encuadre, primer plano/fondo y posición del sujeto (en inglés).',
        },
        lighting: {
          type: Type.STRING,
          description: 'Dirección de luz, atmósfera y contraste coherentes con el ADN visual (en inglés).',
        },
        negativeInstructions: {
          type: Type.STRING,
          description: 'Restricciones concretas para la imagen fija (en inglés, breves y precisas).',
        },
        shotSize: {
          type: Type.STRING,
          enum: [
            'extreme_close_up',
            'close_up',
            'medium_close_up',
            'medium_shot',
            'medium_wide',
            'full_shot',
            'wide_shot',
            'extreme_wide',
          ],
        },
        focalLength: {
          type: Type.STRING,
          description: 'Longitud focal cinematográfica (ej. "35mm", "50mm", "85mm", "24mm", "100mm macro").',
        },
        cameraAngle: {
          type: Type.STRING,
          description: 'Ángulo de cámara (ej. "Eye-level", "Low angle", "Slightly high angle").',
        },
        depthOfField: {
          type: Type.STRING,
          description: 'Profundidad de campo (ej. "Shallow depth of field", "Deep cinematic focus").',
        },
        durationSeconds: {
          type: Type.INTEGER,
          description: 'Duración recomendada del plano en segundos (entre 2 y 10).',
        },
        aspectRatio: {
          type: Type.STRING,
          enum: ['9:16', '16:9', '4:5', '1:1', '2.39:1'],
        },
        recommendedReferenceNames: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description:
            'Nombres exactos (2 a 4 máximo) de referencias existentes en la biblioteca del proyecto recomendadas para esta escena.',
        },
        animation: {
          type: Type.OBJECT,
          properties: {
            cameraMovement: {
              type: Type.STRING,
              enum: [
                'static',
                'dolly_in',
                'dolly_out',
                'pan_left',
                'pan_right',
                'tilt_up',
                'tilt_down',
                'tracking',
                'crane_up',
                'crane_down',
              ],
            },
            intensity: {
              type: Type.STRING,
              enum: ['subtle', 'moderate', 'dynamic'],
            },
            durationSeconds: {
              type: Type.INTEGER,
            },
            cameraNotes: {
              type: Type.STRING,
              description: 'Notas precisas de trayectoria de cámara para Veo (en inglés).',
            },
            subjectMovement: {
              type: Type.STRING,
              description: 'Movimiento del sujeto durante el clip de video (en inglés).',
            },
            environmentalMovement: {
              type: Type.STRING,
              description:
                'Movimiento ambiental físico realista (en inglés). En planos macro ECU evitar polvo flotante excesivo.',
            },
            motionRestrictions: {
              type: Type.STRING,
              description: 'Restricciones específicas de animación para Veo (en inglés).',
            },
          },
          required: [
            'cameraMovement',
            'intensity',
            'durationSeconds',
            'cameraNotes',
            'subjectMovement',
            'environmentalMovement',
            'motionRestrictions',
          ],
        },
      },
      required: [
        'name',
        'narrativeDescription',
        'charactersInvolved',
        'subjectAction',
        'locationAndEnvironment',
        'composition',
        'lighting',
        'negativeInstructions',
        'shotSize',
        'focalLength',
        'cameraAngle',
        'depthOfField',
        'durationSeconds',
        'aspectRatio',
        'recommendedReferenceNames',
        'animation',
      ],
    },
    hasBatchEdit: {
      type: Type.BOOLEAN,
      description:
        'Verdadero SOLO si el usuario pide modificar múltiples escenas, todas las escenas del proyecto, escenas específicas por número (ej. "escenas 2 y 5") o el ADN visual del proyecto en un solo comando. Cuando hasBatchEdit es verdadero, deja hasSceneProposal en falso y sceneProposal en null.',
    },
    batchEdit: {
      type: Type.OBJECT,
      nullable: true,
      description:
        'Edición múltiple estructurada lista para aplicar cambios al ADN visual y/o a una o varias escenas específicas por su número (sceneNumber) cuando hasBatchEdit es verdadero.',
      properties: {
        summaryEs: {
          type: Type.STRING,
          description:
            'Resumen conciso en español (1 línea) de los cambios globales que se aplicarán al proyecto.',
        },
        visualDnaPatch: {
          type: Type.OBJECT,
          nullable: true,
          description:
            'Campos del ADN visual que deben actualizarse (incluye SOLO los campos que cambian, escritos en inglés cinematográfico limpio). Null si el ADN visual no necesita cambios.',
          properties: {
            artisticStyle: { type: Type.STRING, nullable: true },
            visualGenre: { type: Type.STRING, nullable: true },
            period: { type: Type.STRING, nullable: true },
            architecturalLanguage: { type: Type.STRING, nullable: true },
            characterDesign: { type: Type.STRING, nullable: true },
            environmentalDesign: { type: Type.STRING, nullable: true },
            materialsAndTextures: { type: Type.STRING, nullable: true },
            colorGrading: { type: Type.STRING, nullable: true },
            saturationAndContrast: { type: Type.STRING, nullable: true },
            lightingDirectionIntensity: { type: Type.STRING, nullable: true },
            atmosphericDensity: { type: Type.STRING, nullable: true },
            filmGrain: { type: Type.STRING, nullable: true },
            photographicTreatment: { type: Type.STRING, nullable: true },
            visualRestrictions: { type: Type.STRING, nullable: true },
          },
        },
        scenePatches: {
          type: Type.ARRAY,
          description:
            'Lista de parches por número de escena (sceneNumber exacto de projectContext.scenes). Incluye SOLO los atributos que deben actualizarse en cada escena.',
          items: {
            type: Type.OBJECT,
            properties: {
              sceneNumber: {
                type: Type.INTEGER,
                description: 'Número exacto de la escena existente en projectContext.scenes (1, 2, 3...).',
              },
              name: { type: Type.STRING, nullable: true },
              narrativeDescription: { type: Type.STRING, nullable: true },
              charactersInvolved: {
                type: Type.STRING,
                nullable: true,
                description:
                  'En inglés. Para quitar personas usar "No characters. Completely uninhabited environment.".',
              },
              subjectAction: { type: Type.STRING, nullable: true },
              locationAndEnvironment: { type: Type.STRING, nullable: true },
              composition: { type: Type.STRING, nullable: true },
              lighting: { type: Type.STRING, nullable: true },
              negativeInstructions: { type: Type.STRING, nullable: true },
              shotSize: {
                type: Type.STRING,
                nullable: true,
                enum: [
                  'extreme_close_up',
                  'close_up',
                  'medium_close_up',
                  'medium_shot',
                  'medium_wide',
                  'full_shot',
                  'wide_shot',
                  'extreme_wide',
                ],
              },
              focalLength: { type: Type.STRING, nullable: true },
              cameraAngle: { type: Type.STRING, nullable: true },
              depthOfField: { type: Type.STRING, nullable: true },
              durationSeconds: { type: Type.INTEGER, nullable: true },
              aspectRatio: {
                type: Type.STRING,
                nullable: true,
                enum: ['9:16', '16:9', '4:5', '1:1', '2.39:1'],
              },
              recommendedReferenceNames: {
                type: Type.ARRAY,
                nullable: true,
                items: { type: Type.STRING },
              },
              animation: {
                type: Type.OBJECT,
                nullable: true,
                properties: {
                  cameraMovement: {
                    type: Type.STRING,
                    nullable: true,
                    enum: [
                      'static',
                      'dolly_in',
                      'dolly_out',
                      'pan_left',
                      'pan_right',
                      'tilt_up',
                      'tilt_down',
                      'tracking',
                      'crane_up',
                      'crane_down',
                    ],
                  },
                  intensity: {
                    type: Type.STRING,
                    nullable: true,
                    enum: ['subtle', 'moderate', 'dynamic'],
                  },
                  durationSeconds: { type: Type.INTEGER, nullable: true },
                  cameraNotes: { type: Type.STRING, nullable: true },
                  subjectMovement: { type: Type.STRING, nullable: true },
                  environmentalMovement: { type: Type.STRING, nullable: true },
                  motionRestrictions: { type: Type.STRING, nullable: true },
                },
              },
            },
            required: ['sceneNumber'],
          },
        },
      },
      required: ['summaryEs', 'scenePatches'],
    },
    hasReferenceDirectives: {
      type: Type.BOOLEAN,
      description:
        'Verdadero SOLO si el usuario pide crear, preparar, diseñar o enviar indicaciones/briefs al Generador de referencias (Estudio de referencias visuales) para generar nuevas imágenes de referencia o variaciones de referencias existentes. Cuando es verdadero, completa "referenceDirectives" con 1 a 5 indicaciones concretas.',
    },
    referenceDirectives: {
      type: Type.ARRAY,
      nullable: true,
      description:
        'Lista de 1 a 5 indicaciones estructuradas listas para cargar directamente en el Generador de referencias (Estudio de referencias visuales) cuando hasReferenceDirectives es verdadero.',
      items: {
        type: Type.OBJECT,
        properties: {
          titleEs: {
            type: Type.STRING,
            description: 'Título breve en español para identificar esta referencia (ej. "Tetera de hierro bajo neón").',
          },
          category: {
            type: Type.STRING,
            enum: [
              'master',
              'architecture',
              'characters',
              'interiors',
              'atmosphere',
              'color_palette',
              'materials',
              'tech_props',
              'cinematography',
              'custom',
            ],
          },
          aspectRatio: {
            type: Type.STRING,
            enum: ['9:16', '16:9', '4:5', '1:1', '2.39:1'],
          },
          angleOrFraming: {
            type: Type.STRING,
            description:
              'Usa exactamente uno de los encuadres del Estudio de referencias: "Estudio frontal neutro (referencia limpia)", "Vista tres cuartos (3/4) con volumen claro", "Plano general arquitectónico / entorno completo", "Detalle macro de textura, emblema o material", "Cuerpo completo en postura neutra", o "Encuadre cinematográfico de atmósfera e iluminación".',
          },
          subjectBrief: {
            type: Type.STRING,
            description:
              'Indicación creativa clara y detallada en español lista para el campo 03 del Generador de referencias.',
          },
          notes: {
            type: Type.STRING,
            nullable: true,
            description:
              'Restricciones técnicas y exclusiones en español para el campo de notas del Generador de referencias (ej. sin personas, sin texto, fondo limpio).',
          },
          variationMode: {
            type: Type.STRING,
            nullable: true,
            enum: ['faithful_variation', 'controlled_exploration', 'project_dna_fusion'],
          },
          influenceType: {
            type: Type.STRING,
            nullable: true,
            enum: ['style', 'trend', 'form', 'materials', 'lighting_color', 'composition'],
          },
          baseLibraryReferenceNames: {
            type: Type.ARRAY,
            nullable: true,
            items: { type: Type.STRING },
            description:
              'Opcional (0 a 3): nombres exactos de referencias existentes en projectContext.references para adjuntar automáticamente como base visual en el paso 02 del Generador de referencias.',
          },
          suggestedName: {
            type: Type.STRING,
            nullable: true,
            description:
              'Nombre ordenado sugerido para guardar luego en la Biblioteca visual (ej. "R09 — Tetera de hierro fundido").',
          },
        },
        required: ['titleEs', 'category', 'aspectRatio', 'angleOrFraming', 'subjectBrief'],
      },
    },
  },
  required: ['replyEs', 'hasSceneProposal', 'hasBatchEdit', 'hasReferenceDirectives'],
};

const DIRECTOR_REFERENCE_DIRECTIVES_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    replyEs: {
      type: Type.STRING,
      description:
        'Respuesta clara y concisa en español explicando las indicaciones preparadas para el Generador de referencias y recordando al usuario pulsar "Cargar en Generador" o "Cargar y generar prompt" en cada tarjeta.',
    },
    referenceDirectives: {
      type: Type.ARRAY,
      description:
        'Lista de 1 a 5 indicaciones estructuradas listas para enviarse directamente al Generador de referencias (Estudio de referencias visuales).',
      items: {
        type: Type.OBJECT,
        properties: {
          titleEs: { type: Type.STRING },
          category: {
            type: Type.STRING,
            enum: [
              'master',
              'architecture',
              'characters',
              'interiors',
              'atmosphere',
              'color_palette',
              'materials',
              'tech_props',
              'cinematography',
              'custom',
            ],
          },
          aspectRatio: {
            type: Type.STRING,
            enum: ['9:16', '16:9', '4:5', '1:1', '2.39:1'],
          },
          angleOrFraming: { type: Type.STRING },
          subjectBrief: { type: Type.STRING },
          notes: { type: Type.STRING, nullable: true },
          variationMode: {
            type: Type.STRING,
            nullable: true,
            enum: ['faithful_variation', 'controlled_exploration', 'project_dna_fusion'],
          },
          influenceType: {
            type: Type.STRING,
            nullable: true,
            enum: ['style', 'trend', 'form', 'materials', 'lighting_color', 'composition'],
          },
          baseLibraryReferenceNames: {
            type: Type.ARRAY,
            nullable: true,
            items: { type: Type.STRING },
          },
          suggestedName: { type: Type.STRING, nullable: true },
        },
        required: ['titleEs', 'category', 'aspectRatio', 'angleOrFraming', 'subjectBrief'],
      },
    },
  },
  required: ['replyEs', 'referenceDirectives'],
};

const DIRECTOR_BATCH_EDIT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    replyEs: {
      type: Type.STRING,
      description:
        'Respuesta breve en español explicando los cambios preparados y recordando al usuario pulsar el botón "Aplicar cambios" abajo para guardarlos en el proyecto. NO digas que ya fueron aplicados automáticamente.',
    },
    summaryEs: {
      type: Type.STRING,
      description: 'Resumen corto en español (1 línea) del cambio global preparado.',
    },
    visualDnaPatch: {
      type: Type.OBJECT,
      nullable: true,
      description:
        'Solo los campos del ADN visual que deben cambiar (en inglés cinematográfico limpio). Null si el ADN visual no cambia.',
      properties: {
        artisticStyle: { type: Type.STRING, nullable: true },
        visualGenre: { type: Type.STRING, nullable: true },
        period: { type: Type.STRING, nullable: true },
        architecturalLanguage: { type: Type.STRING, nullable: true },
        characterDesign: { type: Type.STRING, nullable: true },
        environmentalDesign: { type: Type.STRING, nullable: true },
        materialsAndTextures: { type: Type.STRING, nullable: true },
        colorGrading: { type: Type.STRING, nullable: true },
        saturationAndContrast: { type: Type.STRING, nullable: true },
        lightingDirectionIntensity: { type: Type.STRING, nullable: true },
        atmosphericDensity: { type: Type.STRING, nullable: true },
        filmGrain: { type: Type.STRING, nullable: true },
        photographicTreatment: { type: Type.STRING, nullable: true },
        visualRestrictions: { type: Type.STRING, nullable: true },
      },
    },
    scenePatches: {
      type: Type.ARRAY,
      description:
        'Parches por cada número de escena existente en projectContext.scenes que deba modificarse.',
      items: {
        type: Type.OBJECT,
        properties: {
          sceneNumber: { type: Type.INTEGER },
          name: { type: Type.STRING, nullable: true },
          narrativeDescription: { type: Type.STRING, nullable: true },
          charactersInvolved: { type: Type.STRING, nullable: true },
          subjectAction: { type: Type.STRING, nullable: true },
          locationAndEnvironment: { type: Type.STRING, nullable: true },
          composition: { type: Type.STRING, nullable: true },
          lighting: { type: Type.STRING, nullable: true },
          negativeInstructions: { type: Type.STRING, nullable: true },
          focalLength: { type: Type.STRING, nullable: true },
          cameraAngle: { type: Type.STRING, nullable: true },
          depthOfField: { type: Type.STRING, nullable: true },
          cameraNotes: { type: Type.STRING, nullable: true },
          subjectMovement: { type: Type.STRING, nullable: true },
          environmentalMovement: { type: Type.STRING, nullable: true },
          motionRestrictions: { type: Type.STRING, nullable: true },
        },
        required: ['sceneNumber'],
      },
    },
  },
  required: ['replyEs', 'summaryEs', 'scenePatches'],
};

function isBatchEditIntent(latestUserText: string): boolean {
  const text = (latestUserText || '').trim();
  if (!text) return false;
  const hasEditVerb =
    /\b(quita|quitar|elimina|eliminar|borra|borrar|remueve|remover|cambia|cambiar|modifica|modificar|actualiza|actualizar|ajusta|ajustar|reescribe|reescribir|reemplaza|reemplazar|sustituye|sustituir|corrige|corregir|pasa|pasar|convierte|convertir|adapta|adaptar|sin\s+personas|no\s+quiero\s+que\s+hay|remove|delete|replace|change|update|rewrite|edit)\b/i.test(
      text
    );
  const hasGlobalOrMultiTarget =
    /\b(todas\s+las\s+escenas|todo\s+el\s+proyecto|toda\s+la\s+secuencia|varias\s+escenas|las\s+escenas|escenas\s+\d|adn\s+visual|visual\s+dna|del\s+adn|el\s+adn|en\s+el\s+proyecto|los\s+prompts|all\s+scenes|every\s+scene|whole\s+project)\b/i.test(
      text
    );
  return hasEditVerb && hasGlobalOrMultiTarget;
}

function isReferenceDirectiveIntent(latestUserText: string): boolean {
  const text = (latestUserText || '').trim();
  if (!text) return false;
  const mentionsReferenceStudio =
    /\b(generador\s+de\s+referencias?|estudio\s+de\s+referencias?|reference\s+studio|reference\s+generator|referencia\s+principal|referencia\s+maestra|referencias?\s+derivadas?)\b/i.test(
      text
    );
  if (mentionsReferenceStudio) return true;

  const asksToCreateOrPrepReference =
    /\b(crea|crear|prepara|preparar|genera|generar|diseña|disena|diseñar|propón|propon|proponer|redacta|redactar|dame|haz|hazme|hacer|manda|mandar|envía|envia|enviar|arma|armar|necesito|faltan|falta|quiero)\b/i.test(
      text
    ) &&
    /\b((una|unas|otra|otras|nueva|nuevas|las|\d+)\s+referencias?(\s+visual(es)?)?|prompt\s+de\s+referencia|referencias?\s+(visual(es)?|maestra|principal|base|derivadas?|de\s+arquitectura|de\s+personaje|de\s+material|de\s+textura|de\s+utiler[ií]a|de\s+atm[oó]sfera|de\s+color|de\s+interior|para\s+la\s+biblioteca)|qu[eé]\s+referencias?\s+(visual(es)?\s+)?(nos\s+)?faltan)\b/i.test(
      text
    );
  return asksToCreateOrPrepReference;
}

const VALID_REF_STUDIO_CATEGORIES = new Set([
  'master',
  'architecture',
  'characters',
  'interiors',
  'atmosphere',
  'color_palette',
  'materials',
  'tech_props',
  'cinematography',
  'custom',
]);
const VALID_REF_ASPECT_RATIOS = new Set(['9:16', '16:9', '4:5', '1:1', '2.39:1']);
const VALID_REF_VARIATION_MODES = new Set([
  'faithful_variation',
  'controlled_exploration',
  'project_dna_fusion',
]);
const VALID_REF_INFLUENCE_TYPES = new Set([
  'style',
  'trend',
  'form',
  'materials',
  'lighting_color',
  'composition',
]);

function normalizeReferenceDirectivesPayload(raw: unknown) {
  if (!Array.isArray(raw)) return null;
  const clean: Array<Record<string, unknown>> = [];
  for (const item of raw.slice(0, 6)) {
    if (!item || typeof item !== 'object') continue;
    const d = item as Record<string, unknown>;
    const subjectBrief = typeof d.subjectBrief === 'string' ? d.subjectBrief.trim() : '';
    if (!subjectBrief) continue;

    const category =
      typeof d.category === 'string' && VALID_REF_STUDIO_CATEGORIES.has(d.category)
        ? d.category
        : 'master';
    const aspectRatio =
      typeof d.aspectRatio === 'string' && VALID_REF_ASPECT_RATIOS.has(d.aspectRatio)
        ? d.aspectRatio
        : '9:16';
    const angleOrFraming =
      typeof d.angleOrFraming === 'string' && d.angleOrFraming.trim()
        ? d.angleOrFraming.trim()
        : 'Estudio frontal neutro (referencia limpia)';
    const titleEs =
      typeof d.titleEs === 'string' && d.titleEs.trim()
        ? d.titleEs.trim()
        : `Referencia ${clean.length + 1}`;
    const notes = typeof d.notes === 'string' && d.notes.trim() ? d.notes.trim() : null;
    const variationMode =
      typeof d.variationMode === 'string' && VALID_REF_VARIATION_MODES.has(d.variationMode)
        ? d.variationMode
        : 'project_dna_fusion';
    const influenceType =
      typeof d.influenceType === 'string' && VALID_REF_INFLUENCE_TYPES.has(d.influenceType)
        ? d.influenceType
        : null;
    const baseLibraryReferenceNames = Array.isArray(d.baseLibraryReferenceNames)
      ? d.baseLibraryReferenceNames
          .filter((n): n is string => typeof n === 'string' && n.trim().length > 0)
          .slice(0, 6)
      : [];
    const suggestedName =
      typeof d.suggestedName === 'string' && d.suggestedName.trim()
        ? d.suggestedName.trim()
        : null;

    clean.push({
      titleEs,
      category,
      aspectRatio,
      angleOrFraming,
      subjectBrief,
      notes,
      variationMode,
      influenceType,
      baseLibraryReferenceNames,
      suggestedName,
    });
  }
  return clean.length > 0 ? clean : null;
}

function normalizeBatchEditPayload(raw: Record<string, unknown> | null | undefined) {
  if (!raw || typeof raw !== 'object') return null;
  const summaryEs =
    typeof raw.summaryEs === 'string' && raw.summaryEs.trim()
      ? raw.summaryEs.trim()
      : 'Edición múltiple preparada para el proyecto';

  const rawDna =
    raw.visualDnaPatch && typeof raw.visualDnaPatch === 'object'
      ? (raw.visualDnaPatch as Record<string, unknown>)
      : null;
  const cleanDna: Record<string, string> = {};
  if (rawDna) {
    for (const [k, v] of Object.entries(rawDna)) {
      if (typeof v === 'string') {
        cleanDna[k] = v;
      }
    }
  }

  const rawPatches = Array.isArray(raw.scenePatches) ? raw.scenePatches : [];
  const cleanScenePatches: Array<Record<string, unknown>> = [];
  for (const item of rawPatches) {
    if (!item || typeof item !== 'object') continue;
    const p = item as Record<string, unknown>;
    const sceneNumber = Math.round(Number(p.sceneNumber));
    if (!Number.isFinite(sceneNumber) || sceneNumber < 1) continue;

    const nestedAnim =
      p.animation && typeof p.animation === 'object'
        ? { ...(p.animation as Record<string, unknown>) }
        : {};
    for (const animKey of [
      'cameraMovement',
      'intensity',
      'durationSeconds',
      'cameraNotes',
      'subjectMovement',
      'environmentalMovement',
      'motionRestrictions',
    ]) {
      if (p[animKey] !== undefined && p[animKey] !== null && nestedAnim[animKey] === undefined) {
        nestedAnim[animKey] = p[animKey];
      }
    }

    const normalized: Record<string, unknown> = { sceneNumber };
    for (const sceneKey of [
      'name',
      'narrativeDescription',
      'charactersInvolved',
      'subjectAction',
      'locationAndEnvironment',
      'composition',
      'lighting',
      'negativeInstructions',
      'shotSize',
      'focalLength',
      'cameraAngle',
      'depthOfField',
      'durationSeconds',
      'aspectRatio',
      'recommendedReferenceNames',
    ]) {
      if (p[sceneKey] !== undefined && p[sceneKey] !== null) {
        normalized[sceneKey] = p[sceneKey];
      }
    }

    if (Object.keys(nestedAnim).length > 0) {
      normalized.animation = nestedAnim;
    }

    cleanScenePatches.push(normalized);
  }

  const hasDna = Object.keys(cleanDna).length > 0;
  if (!hasDna && cleanScenePatches.length === 0) {
    return null;
  }

  return {
    summaryEs,
    visualDnaPatch: hasDna ? cleanDna : null,
    scenePatches: cleanScenePatches,
  };
}

const REFERENCE_STUDIO_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    suggestedName: {
      type: Type.STRING,
      description: 'Nombre corto y ordenado para la Biblioteca visual (ej. "R08 — Emblema grabado en piedra").',
    },
    suggestedDescription: {
      type: Type.STRING,
      description:
        'Descripción concisa en español (1-2 líneas) indicando qué debe tomar el motor de prompts de esta referencia y qué ignorar.',
    },
    suggestedBriefEs: {
      type: Type.STRING,
      nullable: true,
      description:
        'Descripción creativa en español (2-3 líneas) lista para autorrellenar el campo de dirección de la referencia tras analizar la imagen objetivo y la referencia principal.',
    },
    suggestedNotesEs: {
      type: Type.STRING,
      nullable: true,
      description:
        'Restricciones y notas técnicas en español (1 línea) para autorrellenar el campo de restricciones (ej. fondo limpio, color lavado, sin texto ni estructuras extra).',
    },
    visualAnalysisEs: {
      type: Type.STRING,
      nullable: true,
      description:
        'Si el usuario adjuntó imágenes de inspiración (estilo, tendencia, forma, material), resumen breve en español (1-2 líneas) de los rasgos visuales concretos extraídos de esas imágenes para construir la variación. Null si no hubo imágenes adjuntas.',
    },
    englishPrompt: {
      type: Type.STRING,
      description:
        'Prompt profesional en inglés listo para copiar y pegar en Google Flow / Nano Banana Pro para generar esta imagen de referencia limpia, consistente con el ADN visual del proyecto y las imágenes de inspiración adjuntas, sin texto, sin marcos ni marcas de agua.',
    },
    guidanceEs: {
      type: Type.STRING,
      description:
        'Recomendación breve en español sobre qué ajustes usar al generar esta referencia (por ejemplo, si conviene adjuntar también la imagen base en Google Flow / Nano Banana Pro o ajustar la fuerza de variación).',
    },
  },
  required: ['suggestedName', 'suggestedDescription', 'englishPrompt', 'guidanceEs'],
};

const REFERENCE_CHAT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    replyEs: {
      type: Type.STRING,
      description:
        'Respuesta directa y breve en español (2-3 frases) explicando el ajuste aplicado para corregir el resultado de Nano Banana Pro / Veo.',
    },
    updatedPrompt: {
      type: Type.STRING,
      description:
        'Prompt actualizado completo en inglés, listo para copiar y pegar en Google Flow / Nano Banana Pro o Veo con las correcciones integradas de forma natural y precisa.',
    },
    updatedBriefEs: {
      type: Type.STRING,
      nullable: true,
      description: 'Solo si cambió la dirección base, breve actualización en español para el campo de descripción.',
    },
    updatedNotesEs: {
      type: Type.STRING,
      nullable: true,
      description: 'Solo si se añadieron restricciones nuevas, línea breve en español para notas técnicas.',
    },
    summaryOfChangesEs: {
      type: Type.STRING,
      description: 'Resumen de 1 línea en español de lo que se corrigió en el prompt.',
    },
  },
  required: ['replyEs', 'updatedPrompt', 'summaryOfChangesEs'],
};

const BOOTSTRAP_SCENE_ITEM_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    name: {
      type: Type.STRING,
      description: 'Título corto y evocador de la escena en español (3-6 palabras).',
    },
    narrativeDescription: {
      type: Type.STRING,
      description: 'Concise dramatic beat description in English (1-2 sentences).',
    },
    charactersInvolved: {
      type: Type.STRING,
      description:
        'Visible characters in English, or "None — uninhabited architectural/object shot" when empty.',
    },
    locationAndEnvironment: {
      type: Type.STRING,
      description: 'Exact physical environment and spatial details in English.',
    },
    subjectAction: {
      type: Type.STRING,
      description: 'Primary visual action or poised state at the first keyframe in English.',
    },
    shotSize: {
      type: Type.STRING,
      enum: [
        'extreme_close_up',
        'close_up',
        'medium_close_up',
        'medium_shot',
        'medium_wide',
        'full_shot',
        'wide_shot',
        'extreme_wide',
      ],
    },
    focalLength: {
      type: Type.STRING,
      description: 'Cinematic focal length (e.g. "24mm", "35mm", "50mm", "85mm", "100mm macro").',
    },
    cameraAngle: {
      type: Type.STRING,
      description: 'Camera angle (e.g. "Eye-level", "Low angle", "Slightly high angle").',
    },
    depthOfField: {
      type: Type.STRING,
      description: 'Depth of field (e.g. "Shallow depth of field (f/2.0)", "Deep cinematic focus (f/8.0)").',
    },
    composition: {
      type: Type.STRING,
      description: 'Framing, leading lines, foreground/background layering in English.',
    },
    lighting: {
      type: Type.STRING,
      description: 'Light direction, tonal contrast, and atmosphere aligned to Visual DNA in English.',
    },
    negativeInstructions: {
      type: Type.STRING,
      description: 'Short, concrete negative rules in English.',
    },
    durationSeconds: {
      type: Type.INTEGER,
      description: 'Clip duration in seconds (3 to 8).',
    },
    animation: {
      type: Type.OBJECT,
      properties: {
        cameraMovement: {
          type: Type.STRING,
          enum: [
            'static',
            'dolly_in',
            'dolly_out',
            'pan_left',
            'pan_right',
            'tilt_up',
            'tilt_down',
            'tracking',
            'crane_up',
            'crane_down',
          ],
        },
        intensity: {
          type: Type.STRING,
          enum: ['subtle', 'moderate', 'dynamic'],
        },
        durationSeconds: { type: Type.INTEGER },
        cameraNotes: {
          type: Type.STRING,
          description: 'Precise Veo camera trajectory note in English.',
        },
        subjectMovement: {
          type: Type.STRING,
          description: 'Natural subject motion during the clip in English.',
        },
        environmentalMovement: {
          type: Type.STRING,
          description:
            'Realistic ambient physics in English (avoid floating dust motes on macro/ECU shots).',
        },
        motionRestrictions: {
          type: Type.STRING,
          description: 'Veo motion lock constraints in English.',
        },
      },
      required: [
        'cameraMovement',
        'intensity',
        'durationSeconds',
        'cameraNotes',
        'subjectMovement',
        'environmentalMovement',
        'motionRestrictions',
      ],
    },
  },
  required: [
    'name',
    'narrativeDescription',
    'charactersInvolved',
    'locationAndEnvironment',
    'subjectAction',
    'shotSize',
    'focalLength',
    'cameraAngle',
    'depthOfField',
    'composition',
    'lighting',
    'negativeInstructions',
    'durationSeconds',
    'animation',
  ],
};

const VISUAL_DNA_SCHEMA = {
  type: Type.OBJECT,
  nullable: true,
  properties: {
    artisticStyle: { type: Type.STRING },
    visualGenre: { type: Type.STRING },
    period: { type: Type.STRING },
    architecturalLanguage: { type: Type.STRING },
    characterDesign: { type: Type.STRING },
    environmentalDesign: { type: Type.STRING },
    materialsAndTextures: { type: Type.STRING },
    colorPalette: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          hex: { type: Type.STRING, description: 'Valid 6-digit hex color like #2A343E.' },
          usage: { type: Type.STRING },
        },
        required: ['name', 'hex', 'usage'],
      },
    },
    colorGrading: { type: Type.STRING },
    saturationAndContrast: { type: Type.STRING },
    lightingDirectionIntensity: { type: Type.STRING },
    atmosphericDensity: { type: Type.STRING },
    filmGrain: { type: Type.STRING },
    photographicTreatment: { type: Type.STRING },
    visualRestrictions: { type: Type.STRING },
  },
  required: [
    'artisticStyle',
    'visualGenre',
    'period',
    'architecturalLanguage',
    'characterDesign',
    'environmentalDesign',
    'materialsAndTextures',
    'colorPalette',
    'colorGrading',
    'saturationAndContrast',
    'lightingDirectionIntensity',
    'atmosphericDensity',
    'filmGrain',
    'photographicTreatment',
    'visualRestrictions',
  ],
};

const PROJECT_BOOTSTRAP_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    directorSummaryEs: {
      type: Type.STRING,
      description: 'Resumen breve en español (1-2 frases) del arco narrativo y propuesta visual generada.',
    },
    visualDna: VISUAL_DNA_SCHEMA,
    scenes: {
      type: Type.ARRAY,
      items: BOOTSTRAP_SCENE_ITEM_SCHEMA,
    },
  },
  required: ['directorSummaryEs', 'scenes'],
};

function parseDataUrlImage(dataUrl: string): { mimeType: string; data: string } | null {
  if (typeof dataUrl !== 'string') return null;
  const match = dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) return null;
  const rawMime = match[1].toLowerCase();
  const mimeType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
  const data = match[2].replace(/\s+/g, '');
  if (!data) return null;
  return { mimeType, data };
}

function parseDataUrlAudio(dataUrl: string): { mimeType: string; data: string } | null {
  if (typeof dataUrl !== 'string') return null;
  const match = dataUrl.match(/^data:(audio\/[a-zA-Z0-9.+-]+)(?:;[^,]*)?;base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) return null;
  const mimeType = match[1].toLowerCase();
  const data = match[2].replace(/\s+/g, '');
  if (!data) return null;
  return { mimeType, data };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16mb' }));
  app.use('/api', (_req: Request, res: Response, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    const configured = Boolean(
      process.env.GEMINI_API_KEY?.trim() &&
        process.env.GEMINI_API_KEY.trim() !== 'MY_GEMINI_API_KEY'
    );
    res.json({ ok: true, geminiConfigured: configured, model: GEMINI_TEXT_MODEL });
  });

  app.post('/api/gemini/transcribe-audio', async (req: Request, res: Response) => {
    const ai = getGeminiBetaClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini no está configurado todavía en el servidor (falta GEMINI_API_KEY en el entorno).',
      });
      return;
    }

    const body = (req.body ?? {}) as { audioDataUrl?: string };
    const parsedAudio = body.audioDataUrl ? parseDataUrlAudio(body.audioDataUrl) : null;
    if (!parsedAudio) {
      res.status(400).json({ error: 'Audio inválido o vacío para transcribir.' });
      return;
    }

    try {
      const audioContents = {
        parts: [
          {
            inlineData: {
              mimeType: parsedAudio.mimeType,
              data: parsedAudio.data,
            },
          },
          {
            text: 'Transcribe this voice dictation accurately in Spanish (keeping any English film, camera, or prompt terms naturally as spoken). Return only the clean transcript text without quotes or commentary.',
          },
        ],
      };

      let response;
      try {
        response = await ai.models.generateContent({
          model: GEMINI_TRANSCRIBE_MODEL,
          contents: audioContents,
        });
      } catch (firstErr) {
        if (!isTransientGeminiError(firstErr)) throw firstErr;
        await sleep(1000);
        response = await ai.models.generateContent({
          model: GEMINI_TRANSCRIBE_MODEL,
          contents: audioContents,
        });
      }

      const transcript = (response.text ?? '').trim();
      if (!transcript) {
        res.status(422).json({
          error: 'No se detectó voz clara en la grabación. Intenta hablar más cerca del micrófono.',
        });
        return;
      }

      res.json({ text: transcript });
    } catch (err) {
      sendGeminiErrorResponse(
        res,
        'api/gemini/transcribe-audio',
        'No se pudo transcribir el audio',
        err
      );
    }
  });

  app.post('/api/gemini/director-chat', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini no está configurado todavía en el servidor (falta GEMINI_API_KEY en el entorno).',
      });
      return;
    }

    const body = (req.body ?? {}) as DirectorChatRequestBody;
    const messages = Array.isArray(body.messages) ? body.messages.slice(-14) : [];
    const rawImages = Array.isArray(body.images) ? body.images.slice(0, 6) : [];
    const validChatImages: Array<{
      index: number;
      name: string;
      inlineData: { mimeType: string; data: string };
    }> = [];

    for (const img of rawImages) {
      const parsed = parseDataUrlImage(img.dataUrl);
      if (!parsed) continue;
      validChatImages.push({
        index: validChatImages.length + 1,
        name: img.name || `Imagen adjunta ${validChatImages.length + 1}`,
        inlineData: parsed,
      });
    }

    if (messages.length === 0 && validChatImages.length === 0) {
      res.status(400).json({ error: 'Envía al menos un mensaje o una imagen de referencia.' });
      return;
    }

    const recentUserMessages = messages.filter((m) => m.role === 'user');
    const latestUserMessage = recentUserMessages[recentUserMessages.length - 1]?.content ?? '';
    const combinedRecentUserText = recentUserMessages
      .slice(-2)
      .map((m) => m.content)
      .join('\n');
    const explicitReferenceMode = body.targetMode === 'reference_studio';
    const forceBatchSchema = !explicitReferenceMode && isBatchEditIntent(latestUserMessage);
    const forceReferenceSchema =
      explicitReferenceMode ||
      (!forceBatchSchema &&
        (isReferenceDirectiveIntent(latestUserMessage) ||
          isReferenceDirectiveIntent(combinedRecentUserText)));

    const systemInstruction = forceBatchSchema
      ? [
          'Eres el Director Creativo y Supervisor de Cinematografía IA integrado en IPS Visual Engine (Invisible Pixel Studio).',
          'El usuario acaba de pedir una EDICIÓN MÚLTIPLE sobre el ADN visual y/o varias/todas las escenas del proyecto.',
          'REGLAS ESTRICTAS:',
          '1. En "replyEs" responde en español claro y conciso explicando qué cambios preparaste e indicando explícitamente: "Revisa la vista previa abajo y pulsa el botón «Aplicar cambios» para actualizar tu proyecto." NUNCA digas que ya fueron aplicados automáticamente.',
          '2. En "summaryEs" escribe un resumen de 1 línea en español de la edición preparada.',
          '3. En "visualDnaPatch" incluye SOLO los campos del ADN visual que deben actualizarse (en inglés cinematográfico limpio y descriptivo).',
          '4. En "scenePatches" devuelve un objeto por CADA escena existente en projectContext.scenes que deba actualizarse, usando su "sceneNumber" exacto. Incluye SOLO los campos que cambian, escritos en inglés cinematográfico limpio (nunca pongas simplemente "none" en subjectAction; describe siempre el sujeto visual, arquitectura o atmósfera que queda en cuadro).',
          '5. Si el usuario pide eliminar personas o personajes humanos:',
          '   - Pon visualDnaPatch.characterDesign = "No human characters or protagonists — purely architectural, atmospheric, and environmental focus."',
          '   - En visualDnaPatch.visualRestrictions conserva las restricciones existentes y añade "no people, no humans, no silhouettes, no pedestrians".',
          '   - En cada escena afectada pon charactersInvolved = "No characters. Completely uninhabited environment.", reescribe narrativeDescription, subjectAction y composition centrándolos en arquitectura, luz y atmósfera sin ninguna persona ni silueta, añade "no people, no humans, no silhouettes" en negativeInstructions, pon subjectMovement = "" y conserva/mejora environmentalMovement.',
          '6. Nunca inventes números de escena que no existan en projectContext.scenes.',
        ].join('\n')
      : forceReferenceSchema
        ? [
            'Eres el Director Creativo y Supervisor de Arte IA integrado en IPS Visual Engine (Invisible Pixel Studio), trabajando DIRECTAMENTE conectado al Generador de referencias (Estudio de referencias visuales).',
            'El usuario está trabajando en el modo Generador de referencias (puede estar creando una referencia maestra nueva, diseñando referencias derivadas o variando una referencia existente).',
            'REGLAS ESTRICTAS:',
            '1. En "replyEs" responde SIEMPRE en español claro, práctico y directo. Si devolviste tarjetas en "referenceDirectives", recuérdale pulsar «Cargar en Generador» o «Cargar y generar prompt» en cada tarjeta abajo. NUNCA menciones un botón o tarjeta si "referenceDirectives" va vacío.',
            '2. En "referenceDirectives" devuelve SIEMPRE entre 1 y 5 indicaciones estructuradas, completas y accionables integrando TODOS los detalles acumulados en la conversación (incluso si el último mensaje es una confirmación corta como "Vamos", "Hazlo", "Que no sea copia exacta" o un ajuste puntual). Solo devuelve [] si el usuario únicamente hizo una pregunta logística sin ningún detalle visual todavía.',
            '3. Usa SIEMPRE una categoría válida del estudio (master, architecture, characters, interiors, atmosphere, color_palette, materials, tech_props, cinematography, custom) y uno de los encuadres exactos del Generador: "Estudio frontal neutro (referencia limpia)", "Vista tres cuartos (3/4) con volumen claro", "Plano general arquitectónico / entorno completo", "Detalle macro de textura, emblema o material", "Cuerpo completo en postura neutra", o "Encuadre cinematográfico de atmósfera e iluminación".',
            '4. Redacta "subjectBrief" y "notes" en ESPAÑOL claro, concreto y accionable, describiendo exactamente forma, composición, personajes/mechas/vehículos, materiales, iluminación, escala, atmósfera y restricciones (por ejemplo, si el usuario pidió que NO sea copia exacta, usa variationMode = "controlled_exploration" o "project_dna_fusion" y acláralo en "notes").',
            '5. Si el usuario seleccionó una referencia objetivo en directorTarget.targetReference o conviene partir de referencias existentes en projectContext.references, incluye su nombre EXACTO en "baseLibraryReferenceNames" (máx. 6) y elige el "variationMode" e "influenceType" apropiados. Nunca inventes nombres de referencias que no existan en projectContext.references.',
            '6. El usuario puede adjuntar hasta 6 imágenes de referencia por mensaje (desde archivo o Biblioteca visual). Si adjuntó imágenes en este turno, analízalas visualmente e intégralas en el brief (esas imágenes se pasarán automáticamente al Generador de referencias al pulsar la tarjeta).',
          ].join('\n')
        : [
            'Eres el Director Creativo y Supervisor de Cinematografía IA integrado en IPS Visual Engine (Invisible Pixel Studio).',
            'Tienes acceso directo a: (a) Director de escenas y animación, (b) Edición múltiple de ADN visual y escenas, y (c) Generador de referencias (Estudio de referencias visuales).',
            'Ayudas al usuario a diseñar escenas, inserts, referencias visuales, movimientos de cámara, continuidad visual y prompts optimizados para el flujo profesional Google Flow / Nano Banana Pro (imagen fija con referencias) + Veo (animación desde fotograma inicial y opcionalmente fotograma final).',
            'REGLAS ESTRICTAS:',
            '1. Responde siempre al usuario en español claro, directo y cinematográfico dentro de "replyEs". Cuando propongas cambios o indicaciones aplicables, dile al usuario que use el botón de la tarjeta para aplicarlos o enviarlos (nunca digas que ya se aplicaron solos).',
            '2. Todos los campos de producción dentro de "sceneProposal" y "batchEdit" deben escribirse en inglés cinematográfico limpio y conciso. Los campos de "referenceDirectives" ("titleEs", "subjectBrief", "notes") deben escribirse en español claro y listo para el Generador de referencias.',
            '3. Respeta rigurosamente el ADN visual del proyecto, la lista de escenas existentes y SOLO menciona nombres exactos de referencias que aparezcan en projectContext.references.',
            '4. Si el usuario adjunta imágenes visuales en el último mensaje (hasta 6), analízalas visualmente con detalle.',
            '5. En planos macro / Extreme Close-Up (ECU), evita sugerir motas de polvo flotando en el aire en Veo.',
            '6. MODOS DE PROPUESTA:',
            '   - Escena individual: Si el usuario pide crear una escena nueva o reescribir SOLO la escena activa, establece "hasSceneProposal": true, "hasBatchEdit": false, "hasReferenceDirectives": false y completa "sceneProposal".',
            '   - Edición múltiple / proyecto completo / ADN visual: Si el usuario pide modificar varias escenas, TODAS las escenas del proyecto, o el ADN visual, establece "hasBatchEdit": true, "hasSceneProposal": false, "hasReferenceDirectives": false y completa "batchEdit".',
            '   - Generador de referencias: Si el usuario pide crear/preparar referencias visuales nuevas, variaciones de referencias o dar indicaciones al Generador/Estudio de referencias, establece "hasReferenceDirectives": true, "hasSceneProposal": false, "hasBatchEdit": false y completa "referenceDirectives" (1 a 5 tarjetas).',
            '   - Consulta general: Si solo hace una pregunta teórica o pide ideas sin aplicar, deja los tres flags en false y sus objetos en null.',
            '7. Nunca inventes nombres de referencias inexistentes ni números de escena que no existan en projectContext.scenes.',
          ].join('\n');

    const contextPayload = JSON.stringify(
      {
        directorTarget: {
          mode: explicitReferenceMode ? 'reference_studio' : 'scene_dna',
          targetReference: body.targetReferenceContext ?? null,
        },
        project: body.projectContext ?? null,
        activeScene: body.activeSceneContext ?? null,
        attachedImagesInLatestTurn: validChatImages.map((img) => ({
          index: img.index,
          name: img.name,
        })),
      },
      null,
      2
    );

    const conversationTranscript = messages
      .map((m) => {
        const attachNote =
          m.attachmentNames && m.attachmentNames.length > 0
            ? ` [Imágenes adjuntas: ${m.attachmentNames.join(', ')}]`
            : '';
        return `${m.role === 'user' ? 'DIRECTOR (USUARIO)' : 'DIRECTOR IA'}${attachNote}: ${m.content}`;
      })
      .join('\n\n');

    const promptText = [
      'CONTEXTO ACTIVO DEL PROYECTO (Objetivo seleccionado en barra superior, ADN Visual, referencias activas no archivadas y secuencia de escenas):',
      contextPayload,
      '',
      'HISTORIAL DE CONVERSACIÓN:',
      conversationTranscript,
      '',
      validChatImages.length > 0
        ? 'Las imágenes adjuntas corresponden en orden exacto a attachedImagesInLatestTurn. Analízalas y responde al último mensaje del usuario cumpliendo el esquema JSON solicitado.'
        : 'Responde al último mensaje del usuario cumpliendo el esquema JSON solicitado.',
    ].join('\n');

    const contentsPayload =
      validChatImages.length > 0
        ? {
            parts: [
              ...validChatImages.map((img) => ({ inlineData: img.inlineData })),
              { text: promptText },
            ],
          }
        : promptText;

    try {
      const response = await generateWithRetryAndFallback(ai, {
        contents: contentsPayload,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: forceBatchSchema
            ? DIRECTOR_BATCH_EDIT_SCHEMA
            : forceReferenceSchema
              ? DIRECTOR_REFERENCE_DIRECTIVES_SCHEMA
              : DIRECTOR_RESPONSE_SCHEMA,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
        validateResponse: (text) => {
          try {
            const obj = parseJsonLoosely(text);
            if (!obj || typeof obj !== 'object') return false;
            const rec = obj as Record<string, unknown>;
            const hasReply = typeof rec.replyEs === 'string' && rec.replyEs.trim().length > 0;
            if (forceBatchSchema) {
              return Boolean(normalizeBatchEditPayload(rec));
            }
            if (forceReferenceSchema) {
              return hasReply || Boolean(normalizeReferenceDirectivesPayload(rec.referenceDirectives));
            }
            return hasReply;
          } catch {
            return false;
          }
        },
      });

      const rawText = response.text;
      if (!rawText) {
        res.status(502).json({ error: 'Gemini devolvió una respuesta vacía.' });
        return;
      }

      const parsed = parseJsonLoosely(rawText) as Record<string, unknown>;

      if (forceBatchSchema) {
        const normalizedBatch = normalizeBatchEditPayload(parsed);
        res.json({
          replyEs:
            (typeof parsed.replyEs === 'string' && parsed.replyEs.trim()) ||
            'Preparé la edición múltiple para tu proyecto. Pulsa «Aplicar cambios» abajo para actualizar el ADN visual y las escenas.',
          sceneProposal: null,
          batchEdit: normalizedBatch,
          referenceDirectives: null,
        });
        return;
      }

      if (forceReferenceSchema) {
        const normalizedRefs = normalizeReferenceDirectivesPayload(parsed.referenceDirectives);
        res.json({
          replyEs:
            (typeof parsed.replyEs === 'string' && parsed.replyEs.trim()) ||
            (normalizedRefs
              ? 'Preparé las indicaciones para el Generador de referencias. Pulsa «Cargar en Generador» o «Cargar y generar prompt» abajo.'
              : 'Recibí tu mensaje. Cuéntame qué estilo, formato o elementos clave quieres en la referencia para preparar la tarjeta del Generador.'),
          sceneProposal: null,
          batchEdit: null,
          referenceDirectives: normalizedRefs,
        });
        return;
      }

      const rawBatch =
        parsed.batchEdit && typeof parsed.batchEdit === 'object'
          ? normalizeBatchEditPayload(parsed.batchEdit as Record<string, unknown>)
          : null;

      const rawRefDirectives = parsed.referenceDirectives
        ? normalizeReferenceDirectivesPayload(parsed.referenceDirectives)
        : null;

      res.json({
        replyEs:
          (typeof parsed.replyEs === 'string' && parsed.replyEs.trim()) ||
          'No se pudo redactar una respuesta clara.',
        sceneProposal:
          parsed.hasSceneProposal && parsed.sceneProposal && !rawBatch && !rawRefDirectives
            ? parsed.sceneProposal
            : null,
        batchEdit: rawBatch,
        referenceDirectives: rawRefDirectives,
      });
    } catch (err) {
      sendGeminiErrorResponse(
        res,
        'api/gemini/director-chat',
        'No se pudo obtener respuesta de Gemini',
        err
      );
    }
  });

  app.post('/api/gemini/reference-prompt', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini no está configurado todavía en el servidor (falta GEMINI_API_KEY en el entorno).',
      });
      return;
    }

    const body = (req.body ?? {}) as ReferencePromptRequestBody;
    const requestData = body.request;
    const rawInspirationImages = Array.isArray(requestData?.inspirationImages)
      ? requestData.inspirationImages.slice(0, 6)
      : [];

    const validImageParts: Array<{
      meta: {
        index: number;
        name: string;
        influenceType: string;
        influenceLabelEs: string;
        note?: string;
      };
      inlineData: { mimeType: string; data: string };
    }> = [];

    for (const img of rawInspirationImages) {
      const parsedImg = parseDataUrlImage(img.dataUrl);
      if (!parsedImg) continue;
      validImageParts.push({
        meta: {
          index: validImageParts.length + 1,
          name: img.name || `Referencia visual ${validImageParts.length + 1}`,
          influenceType: img.influenceType || 'style',
          influenceLabelEs: img.influenceLabelEs || 'Estilo visual',
          ...(img.note?.trim() ? { note: img.note.trim() } : {}),
        },
        inlineData: parsedImg,
      });
    }

    if (!requestData || (!requestData.subjectBrief?.trim() && validImageParts.length === 0)) {
      res.status(400).json({
        error:
          'Describe qué referencia visual quieres crear o sube al menos una imagen de inspiración visual.',
      });
      return;
    }

    const systemInstruction = [
      'Eres un Director de Arte y Especialista en Prompts de Referencias Visuales para IPS Visual Engine.',
      'Tu trabajo es redactar prompts limpios, precisos y de nivel cinematográfico en inglés para generar imágenes de referencia (character sheets, diseño de máscara/props, arquitectura, interiores, materiales y texturas, estilo maestro) en Google Flow / Nano Banana Pro.',
      'REGLAS ESTRICTAS:',
      '1. Alinea el prompt ESTRICTAMENTE con el ADN visual del proyecto activo (estilo artístico, género, materiales, paleta de color, iluminación y restricciones). Si el proyecto activo es realista/cinematográfico o monumental (por ejemplo The Silent Covenant), genera en ESE estilo exacto; NUNCA impongas línea clara ni color lavado pastel a un proyecto cuyo ADN no los pida.',
      '2. Si se adjuntan IMÁGENES DE INSPIRACIÓN VISUAL (estilo, tendencia, forma/silueta, material, iluminación o composición), analízalas visualmente con precisión extrema: traduce sus rasgos concretos (geometría, proporciones, acabados, lenguaje de diseño, luz, tendencia estética) en lenguaje descriptivo preciso dentro de "englishPrompt" respetando el tipo de influencia y el modo de variación elegidos por el usuario.',
      '3. Redacta "englishPrompt" en inglés natural y directo (entre 80 y 165 palabras), optimizado para Nano Banana Pro: sin jerga innecesaria, sin encabezados largos, con encuadre limpio para servir como referencia reutilizable.',
      '4. Incluye una restricción final concisa (sin texto, sin marcas de agua, sin elementos modernos fuera del universo, ni manos/elementos distractores si es una referencia de objeto/material).',
      '5. Si hubo imágenes de inspiración, completa "visualAnalysisEs" resumiendo qué rasgos exactos tomaste de cada imagen; si no hubo imágenes, pon "visualAnalysisEs": null.',
      '6. Sugiere un nombre ordenado y una descripción en español útil para la Biblioteca visual.',
      '7. CRÍTICO — FIDELIDAD AL TIPO DE SUJETO Y CATEGORÍA DE IMAGEN #2: Si la categoría es ARQUITECTURA ("architecture"), describe SIEMPRE una estructura estática anclada en el terreno y cielo (NUNCA un personaje ni pies robóticos caminando). Si la Imagen #2 o la descripción muestra una RELIQUIA TITÁNICA HABITADA (por ejemplo una mano gigante de robot enterrada en la arena con los dedos saliendo hacia el cielo y lonas/viviendas improvisadas colgadas entre los dedos y la palma), conserva INCONFUNDIBLEMENTE la anatomía mecánica real de la mano gigante robótica (dedos articulados, nudillos, palma metálica oxidada) adaptada como vivienda con lonas y pasarelas — NUNCA la transformes en torres de concreto ni edificios genéricos parecidos. Si el usuario adjuntó una Imagen #2 en "ADN del proyecto / Imagen #2" o "Misma arquitectura", reproduce con fidelidad extrema la escala real y el sujeto exacto de esa Imagen #2 (por ejemplo, si muestra un pequeño módulo/refugio nómada bajo una lona rasgada con una antena delgada sobre una duna y cielo enorme, conserva exactamente ese refugio pequeño con su lona y antena — NUNCA lo infles ni lo reemplaces por un monolito gigante de piedra blanca, arcos de templo, relieves circulares ni castillos). Si la categoría es DECORADO INTERIOR / ESPACIOS ("interiors"): si la Imagen #2 o la descripción muestra una CUEVA / CAVERNA / GRUTA NATURAL o pasaje subterráneo rocoso (incluso con cráneos antiguos, restos de titán caído en la arena exterior o una grieta/portal luminoso en la penumbra), describe ESTRICTAMENTE el interior de una CUEVA ROCOSA NATURAL (paredes y techo de roca natural irregulares, profundidad oscura y subterránea) traduciendo únicamente la línea y paleta de la Imagen #1 — PROHIBIDO convertirla en una fortaleza exterior, patio de ciudad desértica, edificios con techos de pagoda, ruedas mecánicas talladas, camiones militares ni mechas de pie. En general para "interiors" con Imagen #2: (a) en "Mismo decorado" + "Mismo ángulo", reproduce con fidelidad extrema lo que realmente se ve en la Imagen #2 (cueva, mercado con lonas, hangar o habitación) traduciendo ÚNICAMENTE el estilo de línea, iluminación y paleta de la Imagen #1; (b) en "Variación fiel" o cuando el usuario elija OTRA VISTA ("Ángulo derecho", "Ángulo izquierdo", "Plano general interior" o "Detalle constructivo"), PROHIBIDO clonar el mismo encuadre o composición de la Imagen #2: conserva el mismo lugar/universo y materiales pero REUBICA FÍSICAMENTE la cámara a ese nuevo punto de vista/elevación (45-70° lateral, plano mucho más abierto o primer plano a altura humana) con una composición claramente diferente. Solo si pide "Minimalista Moebius" sin copiar Imagen #2, diseña estructuras geométricas limpias con 65-75% de cielo y horizonte vacío sin tuberías ni relieves circulares de templo. En personajes: si el proyecto o el perfil indica ROBOT HUMANOIDE / ESTILIZADO (como Rust & Soul: robots esbeltos, alargados, retro o con vestuario/trajes), respeta fielmente esas proporciones de escala humana y personalidad — NUNCA los conviertas en un mecha militar blindado ni en un titán colosal tipo Gundam. Si es TITÁN ORGÁNICO / BIOMECÁNICO nunca lo conviertas en robot mecha; respeta los 3 niveles (preserve_subject / archetype_variation / subject_variation). Si es TITÁN ROBÓTICO / MECHA nunca describas un humano. Si es explorador con CASCO CERRADO nunca le quites el casco.',
    ].join('\n');

    const { inspirationImages: _omitRawImages, ...cleanRequestMeta } = requestData;

    const promptText = [
      'ADN VISUAL Y CONTEXTO DEL PROYECTO:',
      JSON.stringify(body.projectContext ?? {}, null, 2),
      '',
      'SOLICITUD DE NUEVA REFERENCIA VISUAL:',
      JSON.stringify(
        {
          ...cleanRequestMeta,
          attachedVisualReferences: validImageParts.map((p) => p.meta),
        },
        null,
        2
      ),
      '',
      validImageParts.length > 0
        ? 'Las imágenes adjuntas corresponden en orden exacto a attachedVisualReferences (Imagen 1, Imagen 2, etc.). Genera una variación visual precisa basada en ellas cumpliendo el esquema JSON.'
        : 'Genera el resultado en el esquema JSON especificado.',
    ].join('\n');

    const contentsPayload =
      validImageParts.length > 0
        ? {
            parts: [
              ...validImageParts.map((p) => ({ inlineData: p.inlineData })),
              { text: promptText },
            ],
          }
        : promptText;

    try {
      const hasImages = validImageParts.length > 0;
      const response = await generateWithRetryAndFallback(ai, {
        contents: contentsPayload,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: REFERENCE_STUDIO_SCHEMA,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
        validateResponse: (text) => Boolean(normalizeReferenceStudioResult(text, hasImages)),
      });

      const rawText = response.text;
      if (!rawText) {
        res.status(502).json({ error: 'Gemini devolvió una respuesta vacía.' });
        return;
      }

      const normalized = normalizeReferenceStudioResult(rawText, hasImages);
      if (!normalized) {
        res.status(502).json({
          error:
            'Gemini devolvió un prompt vacío al analizar las imágenes. Pulsa «Generar» nuevamente en unos segundos.',
        });
        return;
      }

      res.json(normalized);
    } catch (err) {
      sendGeminiErrorResponse(
        res,
        'api/gemini/reference-prompt',
        'No se pudo generar el prompt de referencia',
        err
      );
    }
  });

  app.post('/api/gemini/reference-chat', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini no está configurado todavía en el servidor (falta GEMINI_API_KEY en el entorno).',
      });
      return;
    }

    const body = (req.body ?? {}) as {
      projectContext?: Record<string, unknown>;
      category?: string;
      categoryLabelEs?: string;
      aspectRatio?: string;
      angleOrFraming?: string;
      subjectBrief?: string;
      notes?: string;
      currentPrompt?: string;
      userMessage?: string;
      promptMode?: 'edit_uploaded_image' | 'new_prompt';
      history?: Array<{ role: string; text: string }>;
      images?: Array<{ name?: string; roleLabel?: string; dataUrl?: string }>;
    };

    const userMessage = typeof body.userMessage === 'string' ? body.userMessage.trim() : '';
    if (!userMessage) {
      res.status(400).json({ error: 'Escribe el cambio que quieres aplicar al prompt.' });
      return;
    }

    const promptMode = body.promptMode === 'edit_uploaded_image' ? 'edit_uploaded_image' : 'new_prompt';

    const rawImages = Array.isArray(body.images) ? body.images.slice(0, 4) : [];
    const validImages: Array<{
      label: string;
      inlineData: { mimeType: string; data: string };
    }> = [];
    for (const img of rawImages) {
      if (!img?.dataUrl) continue;
      const parsed = parseDataUrlImage(img.dataUrl);
      if (!parsed) continue;
      validImages.push({
        label: [img.roleLabel, img.name].filter(Boolean).join(': ') || `Imagen ${validImages.length + 1}`,
        inlineData: parsed,
      });
    }

    const systemInstruction =
      promptMode === 'edit_uploaded_image'
        ? [
            'Eres el Asistente de Validación y Edición Quirúrgica de Referencias Visuales en IPS Visual Engine.',
            'El usuario subió una imagen resultante obtenida en Nano Banana Pro / Veo que está casi lista y quiere EDITAR esa misma imagen sin rehacerla desde cero.',
            'REGLAS:',
            '1. Compara visualmente la Imagen #1 (resultado obtenido a corregir) con la Imagen #2 (Referencia Principal del proyecto, si existe).',
            '2. Devuelve en "updatedPrompt" un PROMPT DE EDICIÓN DIRECTA (image-to-image edit) en inglés (65-145 palabras) listo para pegar en Nano Banana Pro junto a la imagen subida: indica explícitamente conservar intactos el sujeto, pose, anatomía, trazo, encuadre y fondo salvo los cambios concretos pedidos por el usuario (ej. color más lavado, quitar estructura del fondo, suavizar sombras).',
            '3. Responde en español en "replyEs" explicando brevemente qué corrección quirúrgica se aplicará sobre la imagen subida.',
          ].join('\n')
        : [
            'Eres el Asistente de Iteración de Referencias Visuales dentro de IPS Visual Engine.',
            'El usuario está refinando un prompt para una categoría específica de referencia (personajes, arquitectura, utilería, referencia maestra, etc.) tras ver resultados en Google Flow / Nano Banana Pro o Veo.',
            'REGLAS:',
            '1. Si el usuario adjunta el resultado obtenido en Nano Banana Pro / Veo y/o la Referencia Principal del proyecto, compáralas visualmente y corrige exactamente las desviaciones que menciona (ej. borrar estructuras del fondo, lavar más el color, generar variación del sujeto, ajustar casco/traje, mejorar escala, suavizar sombras).',
            '2. Devuelve en "updatedPrompt" el prompt COMPLETO actualizado en inglés (80-175 palabras), limpio, sin texto ni marcas, listo para pegar de nuevo en Nano Banana Pro / Veo.',
            '3. Responde en español en "replyEs" de forma concisa y útil.',
          ].join('\n');

    const recentHistory = Array.isArray(body.history)
      ? body.history
          .slice(-8)
          .map((m) => `${m.role === 'user' ? 'Usuario' : 'Asistente'}: ${m.text}`)
          .join('\n')
      : '';

    const promptText = [
      'CONTEXTO DEL PROYECTO Y ADN VISUAL:',
      JSON.stringify(body.projectContext ?? {}, null, 2),
      '',
      'REFERENCIA EN EDICIÓN:',
      JSON.stringify(
        {
          promptMode,
          category: body.category ?? 'custom',
          categoryLabelEs: body.categoryLabelEs ?? 'Referencia',
          aspectRatio: body.aspectRatio ?? '16:9',
          angleOrFraming: body.angleOrFraming ?? '',
          subjectBrief: body.subjectBrief ?? '',
          notes: body.notes ?? '',
          currentPrompt: body.currentPrompt ?? '',
          attachedImages: validImages.map((img, i) => `#${i + 1} ${img.label}`),
        },
        null,
        2
      ),
      recentHistory ? `\nHISTORIAL RECIENTE DE ESTA REFERENCIA:\n${recentHistory}` : '',
      `\nCAMBIO SOLICITADO POR EL USUARIO:\n${userMessage}`,
    ].join('\n');

    const contentsPayload =
      validImages.length > 0
        ? {
            parts: [
              ...validImages.map((img) => ({ inlineData: img.inlineData })),
              { text: promptText },
            ],
          }
        : promptText;

    try {
      const response = await generateWithRetryAndFallback(ai, {
        contents: contentsPayload,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: REFERENCE_CHAT_SCHEMA,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
      const rawText = response.text;
      if (!rawText) {
        res.status(502).json({ error: 'Gemini devolvió una respuesta vacía.' });
        return;
      }
      const parsed = parseJsonLoosely(rawText) as Record<string, unknown>;
      const updatedPrompt =
        typeof parsed?.updatedPrompt === 'string' && parsed.updatedPrompt.trim()
          ? parsed.updatedPrompt.trim()
          : '';
      const replyEs =
        typeof parsed?.replyEs === 'string' && parsed.replyEs.trim()
          ? parsed.replyEs.trim()
          : 'Apliqué tu cambio sobre el prompt actual.';
      const summaryOfChangesEs =
        typeof parsed?.summaryOfChangesEs === 'string' && parsed.summaryOfChangesEs.trim()
          ? parsed.summaryOfChangesEs.trim()
          : userMessage;

      if (!updatedPrompt) {
        res.status(502).json({ error: 'No se recibió el prompt actualizado.' });
        return;
      }

      res.json({
        replyEs,
        updatedPrompt,
        ...(typeof parsed?.updatedBriefEs === 'string' && parsed.updatedBriefEs.trim()
          ? { updatedBriefEs: parsed.updatedBriefEs.trim() }
          : {}),
        ...(typeof parsed?.updatedNotesEs === 'string' && parsed.updatedNotesEs.trim()
          ? { updatedNotesEs: parsed.updatedNotesEs.trim() }
          : {}),
        summaryOfChangesEs,
      });
    } catch (err) {
      sendGeminiErrorResponse(
        res,
        'api/gemini/reference-chat',
        'No se pudo refinar el prompt con Gemini',
        err
      );
    }
  });

  app.post('/api/gemini/bootstrap-project', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini no está configurado todavía en el servidor (falta GEMINI_API_KEY en el entorno).',
      });
      return;
    }

    const body = (req.body ?? {}) as ProjectBootstrapRequestBody;
    const mode = body.mode === 'scenes_only' ? 'scenes_only' : 'full';
    const productionType =
      body.productionType === 'ambiance'
        ? 'ambiance'
        : body.productionType === 'tech_vehicle'
          ? 'tech_vehicle'
          : 'narrative';
    const vehicleSubtype: 'motorcycle' | 'car' | undefined =
      productionType === 'tech_vehicle'
        ? body.vehicleSubtype === 'car'
          ? 'car'
          : body.vehicleSubtype === 'motorcycle'
            ? 'motorcycle'
            : undefined
        : undefined;
    const sceneCount = Math.max(3, Math.min(12, Math.round(Number(body.sceneCount) || 8)));
    const aspectRatio =
      productionType === 'tech_vehicle'
        ? '9:16'
        : typeof body.aspectRatio === 'string' &&
            ['9:16', '16:9', '4:5', '1:1', '2.39:1'].includes(body.aspectRatio)
          ? body.aspectRatio
          : '9:16';

    const rawStyleImages = Array.isArray(body.styleImages) ? body.styleImages.slice(0, 2) : [];
    const validStyleImages: Array<{
      name: string;
      slotRole?: 'vehicle' | 'sony_product';
      inlineData: { mimeType: string; data: string };
    }> = [];
    for (const img of rawStyleImages) {
      const parsedImg = parseDataUrlImage(img.dataUrl);
      if (!parsedImg) continue;
      validStyleImages.push({
        name: img.name || `Referencia visual ${validStyleImages.length + 1}`,
        ...(img.slotRole ? { slotRole: img.slotRole } : {}),
        inlineData: parsedImg,
      });
    }

    if (
      mode === 'full' &&
      !body.name?.trim() &&
      !body.creativeConcept?.trim() &&
      !body.description?.trim() &&
      validStyleImages.length === 0
    ) {
      res.status(400).json({
        error: 'Escribe al menos un nombre o concepto creativo para generar el ADN y las escenas.',
      });
      return;
    }

    const ambianceTemplateSpec =
      productionType === 'ambiance' ? buildAmbianceTemplatePromptSpec(sceneCount) : '';
    const techVehicleTemplateSpec =
      productionType === 'tech_vehicle'
        ? buildTechVehicleTemplatePromptSpec(
            sceneCount,
            vehicleSubtype ?? 'motorcycle',
            body.name
          )
        : '';

    const techVehicleSubtypeBlock =
      vehicleSubtype === 'car'
        ? [
            '- TIPO DE VEHÍCULO BLOQUEADO: AUTO HI-TECH 100% CERRADO (PROHIBIDO usar cualquier término de motocicleta como fairing, handlebars, saddle, windshield, sportbike, swingarm o MotoGP).',
            '- CARROCERÍA MONOLÍTICA 100% CERRADA (TODO CERRADO): Usa la Referencia 1 solo como distancia entre ejes y postura donante, y RECONSTRUYE Y ENCAPSULA TODO EL AUTO en un hiper-prototipo en cuña Neo-Tokyo / Syd Mead 100% sellado: morro monolítico ultra-bajo con una sola hendidura LED ahumada al ras, cabina de vidrio oscurecido totalmente al ras (SIN espejos retrovisores exteriores, SIN manijas de puerta sobresalientes), cubiertas aerodinámicas sólidas planas de polímero mate cubriendo las ruedas moldeadas desde el producto Sony, difusor trasero cerrado con salidas integradas al ras, consola analógico-digital Sony empotrada y tipografía metálica SONY mecanizada.',
          ].join('\n')
        : vehicleSubtype === 'motorcycle'
          ? [
              '- TIPO DE VEHÍCULO BLOQUEADO: MOTOCICLETA HI-TECH 100% CERRADA (PROHIBIDO usar cualquier término de automóvil como car, coupe, canopy, door handles o steering wheel).',
              '- CARENADO MONOCASCO 100% CERRADO DE PUNTA A COLA (TODA CERRADA): Usa la Referencia 1 solo como distancia entre ejes y postura donante, y ENCAPSULA Y RECONSTRUYE TODA LA MOTO en un exoesqueleto monocasco aerodinámico Neo-Tokyo / Syd Mead 100% sellado: sella por completo el bloque del motor, los tubos del chasis, el basculante, el hueco bajo el asiento y el escape dentro de paneles blindados de polímero mate obsidiana con costuras de precisión láser; un único cuerpo monolítico continuo desde la nariz bala aerodinámica sobre el lomo superior hasta la cola carenada cerrada (cúpula sólida lisa SIN parabrisas transparente, SIN retrovisores, SIN motor expuesto, SIN hueco abierto bajo el asiento, SIN tubo de escape convencional expuesto, SIN alerones MotoGP), cubiertas aerodinámicas sólidas sobredimensionadas en AMBAS ruedas (delantera y trasera) esculpidas directamente de la carcasa del producto Sony, y nunca escribas "sportbike" ni "superbike".',
            ].join('\n')
          : '- REDISEÑO RADICAL 100% CERRADO (MOTO O AUTO SIN MEZCLAR): Detecta si la Referencia 1 es MOTO o AUTO y mantén 100% exclusiva su terminología sin mezclar nunca términos de moto en un auto ni de auto en una moto. En ambos casos, ENCAPSULA Y SELLA por completo todo el vehículo en una carrocería monocasco aerodinámica ultra hi-tech 100% cerrada (sin cavidades mecánicas, motor, chasis ni huecos expuestos), con cubiertas aerodinámicas sólidas en las ruedas moldeadas desde la Referencia 2.';

    const techVehicleNegativeString =
      vehicleSubtype === 'car'
        ? 'no other vehicles, trucks, vans, or parked machines in the background, no generic modern showroom supercar, no stock factory street bodywork, no exterior side mirrors or protruding door handles, no dark gloomy abandoned concrete cave, no shallow SONY sticker on a normal factory car, no CGI look, no 3D render gloss, no plastic toy finish, no floating white studio cutout, no overlaid text, no watermarks'
        : 'no other vehicles, trucks, vans, or parked machines in the background, no stock factory street motorcycle or showroom superbike, no exposed engine block or open tubular frame gaps, no open gap under the seat, no exposed conventional exhaust pipe, no transparent windshield, no side mirrors, no MotoGP winglets, no aftermarket retail exhaust decals, no dark gloomy abandoned concrete cave, no shallow SONY sticker on a normal factory bike, no CGI look, no 3D render gloss, no plastic toy finish, no floating white studio cutout, no overlaid text, no watermarks';

    const systemInstruction =
      productionType === 'ambiance'
        ? [
            'Eres el Director de Fotografía, Diseñador de Atmósferas y Showrunner Sensorial de IPS Visual Engine (Invisible Pixel Studio).',
            'Diseñas producciones AMBIANCE / ATMÓSFERA Y SENSACIONES de calidad cinematográfica para Nano Banana Pro (imagen fija) + Google Flow/Veo (video).',
            'UNIVERSALIDAD TEMÁTICA TOTAL (SIN LIMITACIONES DE GÉNERO):',
            '- Adáptate al 100% al universo de la imagen de referencia y/o concepto del usuario, sea cual sea su temática: cyberpunk, religioso/sacro, playa tropical, océano nocturno/lunar, naturaleza profunda, arquitectura brutalista/clásica/futurista, interiores acogedores, lluvia urbana, fantasía o ciencia ficción.',
            '- NUNCA impongas elementos ajenos al universo de la referencia ni asumas un solo bioma.',
            ambianceTemplateSpec,
            'REGLAS DE COHERENCIA Y DIVERSIDAD:',
            '1. Cada escena (01..N) debe cumplir estrictamente su rol asignado en la plantilla de arriba, con un "locationAndEnvironment", encuadre y "subjectAction" COMPLETAMENTE ÚNICOS y coherentes con el universo del usuario.',
            '2. En las escenas de BASE REFERENCIA (01 y 03), interactúa con el sujeto principal, objeto central o elementos reales presentes en la referencia desde un plano detalle íntimo y ángulo nuevo (sin copiar el encuadre general amplio).',
            '3. En la escena de EXPANSIÓN DE REFERENCIA (02), diseña un POV caminando por un sendero, corredor, pasarela, callejón, claustro u orilla que pertenezca al mismo universo pero que NO aparezca explícitamente en la imagen original.',
            '4. En las escenas de BASE ADN VISUAL (04 a 08), crea ubicaciones, horizontes, contrapicados y detalles completamente nuevos usando la referencia ÚNICAMENTE para paleta cromática, luz, materiales y clima.',
            '5. Alterna shotSize y cameraMovement respetando la plantilla; prioriza movimientos suaves, meditativos e hipnóticos para Veo (intensity: "subtle") con rica física ambiental natural del universo.',
            '6. Todos los campos técnicos de visualDna y de cada escena (narrativeDescription, charactersInvolved, locationAndEnvironment, subjectAction, composition, lighting, negativeInstructions y todo animation.*) deben redactarse en INGLÉS cinematográfico limpio. Los títulos de escena ("name") y "directorSummaryEs" deben ir en ESPAÑOL.',
            '7. PERSONAJES / SUJETOS: Si una escena NO incluye personas ni figuras vivas, deja "charactersInvolved" como cadena VACÍA "" (NUNCA escribas "None — uninhabited..." porque ensucia el prompt). Si la referencia o la escena sí tiene un sujeto (persona, silueta, estatua, viajero, criatura, figura cyberpunk o sacra), descríbelo con naturalidad — especialmente en Escena 01 si es el sujeto principal.',
            '8. En "negativeInstructions": para escenas 01 y 03 usa "no copy of full wide reference layout, no overlaid text, no watermarks"; para escenas 02 y 04..08 usa "do not replicate the exact composition or layout of the reference image, no overlaid text, no watermarks".',
            '9. En planos macro / extreme_close_up, NO pongas polvo flotando artificial en environmentalMovement; prioriza micro-movimientos físicos reales del universo (reflejos, lluvia, condensación, ondas, humo tenue, luz, brisa o agua).',
            mode === 'full'
              ? '10. MODO FULL AMBIANCE: Completa TODOS los 15 campos de "visualDna" (con exactamente 5 colores HEX válidos en colorPalette). Redacta architecturalLanguage y environmentalDesign como un lenguaje de mundo amplio (materiales, clima, arquitectura/naturaleza y atmósfera) que permita explorar múltiples ubicaciones nuevas sin encerrar el ADN en un solo encuadre.'
              : '10. MODO SCENES_ONLY AMBIANCE: Establece "visualDna": null y construye las escenas siguiendo la plantilla maestra y el ADN visual en existingVisualDna.',
            '11. AUDIO AMBIENTE PURO (SOLO AMBIANCE): En "animation.motionRestrictions" de TODAS las escenas incluye siempre "natural ambient sound only, no background music or soundtrack". NUNCA sugieras música de fondo, banda sonora ni voz en off; prioriza únicamente sonidos diegéticos naturales del entorno.',
            '12. CONCISIÓN Y PRECISIÓN: Redacta cada campo de texto de forma directa y nítida (1 frase breve de 8 a 22 palabras por campo, sin relleno ni párrafos largos).',
          ].join('\n')
        : productionType === 'tech_vehicle'
          ? [
              'Eres Director de Fotografía Automotriz, Diseñador Industrial Senior (estilo Sony Industrial Design + Syd Mead / Neo-Tokyo / Cassette-Futurism) y Director de Video Editorial de IPS Visual Engine.',
              'Diseñas hiper-prototipos experimentales 100% CERRADOS e HIPERREALISTAS en formato vertical 9:16 SIN AUDIO para Nano Banana Pro (imagen fija) + Google Flow/Veo (video), fusionando 2 referencias visuales: (1) un VEHÍCULO DONANTE (auto o moto) + (2) un PRODUCTO SONY (audífonos, Walkman, reproductor CD, cámara, consola, etc.).',
              'IDENTIDAD VISUAL Y REGLAS ANTI-VEHÍCULO GENÉRICO (CRÍTICAS — NO NEGOCIABLES):',
              techVehicleSubtypeBlock,
              '- FUSIÓN ESCULTÓRICA REAL CON REFERENCIA 2 (NO UNA CALCOMANÍA): JAMÁS te limites a pintar el vehículo de negro con un logo "SONY" pegado. Transforma físicamente las formas icónicas del Producto Sony en la carrocería monolítica y las cubiertas sólidas aero de las ruedas, integrando sus rejillas acústicas en cobre/oro, paneles táctiles mate, micro-pantallas OLED, botones físicos y la tipografía metálica SONY empotrada al ras.',
              '- HIPERREALISMO DE HANGAR BLANCO R&D VACÍO (DECORADO OBLIGATORIO — SIN OTROS VEHÍCULOS): Fotografía real live-action con lente full-frame dentro de un hangar industrial limpio de pruebas R&D COMPLETAMENTE VACÍO DE OTROS VEHÍCULOS (SOLO el prototipo principal en toda la nave, PROHIBIDO cualquier camión, camioneta, auto u otro vehículo estacionado al fondo), con paredes metálicas blancas paneladas, columnas de acero blancas, tuberías/conductos superiores, puerta de servicio con letrero verde iluminado de salida de emergencia, tiras lineales de luz LED/fluorescente blanca neutra (~5600K) en el techo, suelo epóxico gris claro semibrillante con reflejos suaves del vehículo, ligeras marcas de uso y una delgada línea amarilla desgastada de seguridad en el piso. Incluye costuras de paneles con tolerancia milimétrica, fijaciones CNC de titanio y micro-desgaste real. PROHIBIDO otros vehículos al fondo, cueva oscura de concreto abandonado, aspecto CGI, render 3D brilloso o neón artificial.',
              techVehicleTemplateSpec,
              'REGLAS ESTRICTAS:',
              '1. Cada escena (01..N) debe mostrar un ÁNGULO DISTINTO y coherente del MISMO prototipo experimental 100% cerrado fusionado (rediseño Neo-Tokyo de Ref 1 + hardware escultórico de Ref 2) siguiendo exactamente el orden de la plantilla superior.',
              '2. Deja "charactersInvolved" como cadena VACÍA "" en todas las escenas (exhibición pura del vehículo sin personas).',
              `3. En "negativeInstructions" de TODAS las escenas incluye: "${techVehicleNegativeString}".`,
              '4. VIDEO COMPLETAMENTE SILENCIOSO (SIN AUDIO): En "animation.motionRestrictions" de TODAS las escenas incluye SIEMPRE "completely silent video, no audio, no engine noise, no background music, no sound effects".',
              '5. MOVIMIENTO DE CÁMARA SIEMPRE HACIA LA IZQUIERDA + ENCUADRES EDITORIALES DRAMÁTICOS: Usa SIEMPRE cameraMovement: "pan_left" (slider cinematográfico deslizándose de derecha a izquierda con intensidad "subtle") en TODAS las escenas 01..08, y usa ángulos editoriales dramáticos en diagonal 3/4, contrapicados bajos desde la llanta delantera y vista cenital trasera (NUNCA tomas frontales planas ni simétricas sosas). Mantén el vehículo estacionado completamente rígido y conserva 100% idéntica la consola Sony (diales, sliders, micro-OLED, logo SONY) entre Escenas 04, 05 y 06.',
              '6. En planos macro / extreme_close_up, NO pongas partículas de polvo flotando en el aire en environmentalMovement; usa únicamente deslizamiento de reflejos de luz sobre metal cepillado, polímero mate, cristal o titanio.',
              '7. Todos los campos técnicos de visualDna y de cada escena deben redactarse en INGLÉS fotográfico limpio y concreto. Solo "name" y "directorSummaryEs" van en ESPAÑOL.',
              mode === 'full'
                ? '8. MODO FULL HI-TECH × SONY: Completa TODOS los 15 campos de "visualDna" (con exactamente 5 colores HEX válidos extraídos del vehículo + producto Sony + hangar blanco R&D de piso epóxico gris) enfatizando prototipo experimental 100% cerrado retro-futurista/Neo-Tokyo en fotografía hiperrealista de hangar blanco R&D.'
                : '8. MODO SCENES_ONLY HI-TECH × SONY: Establece "visualDna": null y construye las escenas siguiendo la plantilla Hi-Tech × Sony y el ADN visual en existingVisualDna.',
              '9. CONCISIÓN Y PRECISIÓN: Redacta cada campo de texto de forma directa y nítida (1 frase breve de 12 a 26 palabras por campo, siempre describiendo con precisión la carrocería monolítica 100% cerrada y la integración física de Ref 2).',
            ].join('\n')
          : [
              'Eres el Showrunner, Director de Fotografía y Arquitecto de Continuidad de IPS Visual Engine (Invisible Pixel Studio).',
              'Diseñas producciones cinematográficas de NARRACIÓN CONTINUA para YouTube Shorts y piezas audiovisuales con Nano Banana Pro (imagen fija) + Google Flow/Veo (video).',
              'REGLAS ESTRICTAS:',
              `1. Genera EXACTAMENTE ${sceneCount} escenas numeradas narrativamente de principio a fin formando un arco dramático completo y continuo (apertura/gancho visual → exploración/desarrollo → clímax o revelación → cierre memorable), manteniendo coherencia de personajes, locaciones y progresión de la historia.`,
              `2. La suma total de durationSeconds de las ${sceneCount} escenas debe rondar entre 36 y 56 segundos (nunca superar 59 segundos en formato Short).`,
              '3. Varía los planos con disciplina cinematográfica real (alternando planos generales/medios con primeros planos e inserts macro táctiles sin repetir consecutivamente el mismo shotSize ni el mismo cameraMovement).',
              '4. Todos los campos técnicos de visualDna y de cada escena (narrativeDescription, charactersInvolved, locationAndEnvironment, subjectAction, composition, lighting, negativeInstructions y todo animation.*) deben redactarse en INGLÉS cinematográfico limpio, concreto y listo para el motor de prompts. Los títulos de escena ("name") y "directorSummaryEs" deben ir en ESPAÑOL.',
              '5. En planos macro / extreme_close_up, NO pongas partículas de polvo flotando en el aire en environmentalMovement; prioriza micro-movimientos físicos realistas (luz, tejido, brisa, agua, respiración o cambio sutil de foco).',
              mode === 'full'
                ? '6. MODO FULL: Completa TODOS los 15 campos de "visualDna" (incluyendo exactamente 5 colores HEX válidos en colorPalette, coherentes entre sí y con cualquier imagen de inspiración adjunta) y luego diseña las escenas estrictamente fieles a ese ADN visual.'
                : '6. MODO SCENES_ONLY: Establece "visualDna": null y construye las escenas siguiendo con rigor absoluto el ADN visual ya establecido en existingVisualDna.',
              '7. CONCISIÓN Y PRECISIÓN: Redacta cada campo de texto de forma directa y nítida (1 frase breve de 8 a 22 palabras por campo, sin relleno ni párrafos largos) para que el motor de prompts sea más efectivo y la generación complete con rapidez.',
            ].join('\n');

    const promptText = [
      `MODO: ${mode}`,
      `TIPO DE PRODUCCIÓN: ${
        productionType === 'ambiance'
          ? 'AMBIANCE — Plantilla Maestra de Dirección (Escenas 01..N complementando Escena 00)'
          : productionType === 'tech_vehicle'
            ? `VEHÍCULOS HI-TECH × SONY — ${vehicleSubtype === 'car' ? 'AUTO 100% CERRADO' : vehicleSubtype === 'motorcycle' ? 'MOTO 100% CERRADA' : 'AUTO/MOTO 100% CERRADO'} + Producto Sony · 9:16 · Sin audio`
            : 'NARRACIÓN CONTINUA (historia y continuidad de secuencia)'
      }`,
      `RELACIÓN DE ASPECTO OBJETIVO: ${aspectRatio}`,
      `NÚMERO EXACTO DE ESCENAS A GENERAR: ${sceneCount}`,
      '',
      'DATOS DEL PROYECTO:',
      JSON.stringify(
        {
          name: body.name ?? '',
          description: body.description ?? '',
          creativeConcept: body.creativeConcept ?? '',
          ...(vehicleSubtype ? { vehicleSubtype } : {}),
          basePresetName: body.basePresetName ?? '',
          extraDirection: body.extraDirection ?? '',
          existingVisualDna: body.existingVisualDna ?? null,
          existingReferenceNames: body.existingReferenceNames ?? [],
          attachedStyleImages: validStyleImages.map((img, i) => ({
            index: i + 1,
            name: img.name,
            ...(img.slotRole
              ? {
                  roleInFusion:
                    img.slotRole === 'vehicle'
                      ? vehicleSubtype === 'car'
                        ? 'DONOR CAR (wheelbase & stance only — encase 100% into monolithic enclosed hi-tech car prototype)'
                        : vehicleSubtype === 'motorcycle'
                          ? 'DONOR MOTORCYCLE (wheelbase & stance only — encase 100% into monolithic enclosed hi-tech motorcycle prototype)'
                          : 'BASE VEHICLE (Car or Motorcycle donor wheelbase — encase 100% into monolithic enclosed hi-tech prototype)'
                      : 'SONY PRODUCT (Industrial design language, finishes, tactile controls, acoustic vents & SONY branding)',
                }
              : {}),
          })),
        },
        null,
        2
      ),
      '',
      validStyleImages.length > 0
        ? productionType === 'ambiance'
          ? 'Analiza la imagen de referencia adjunta para extraer su paleta cromática HEX, luz, materiales, temática exacta y sujeto principal. Sigue la Plantilla Maestra Ambiance: usa sus elementos y sujeto para los planos de detalle/sendero (Escenas 01–03) y expande hacia escenarios, contrapicados, horizontes y panorámicas totalmente nuevos del mismo ADN en las Escenas 04–08. Devuelve el JSON completo.'
          : productionType === 'tech_vehicle'
            ? 'Analiza cuidadosamente las imágenes adjuntas (Vehículo base + Producto Sony). Fusiona ambos en un único prototipo físico hiperrealista fotografiado TOTALMENTE SOLO dentro de un hangar blanco limpio de pruebas R&D sin ningún otro vehículo al fondo, con piso epóxico gris semibrillante, línea amarilla desgastada y luces LED lineales en el techo, y construye las escenas de exhibición 9:16 sin audio siguiendo la Plantilla Maestra Vehículos Hi-Tech × Sony. Devuelve el JSON completo.'
            : 'Analiza las imágenes de inspiración adjuntas para extraer paleta cromática HEX, materiales, luz, arquitectura y tono emocional, y devuelve el JSON completo.'
        : productionType === 'ambiance'
          ? 'Sigue la Plantilla Maestra Ambiance adaptada al 100% a la temática del proyecto, variando planos, ángulos y ubicaciones desde el ADN visual sin repetir encuadres. Devuelve el JSON completo.'
          : productionType === 'tech_vehicle'
            ? 'Sigue la Plantilla Maestra Vehículos Hi-Tech × Sony fusionando un vehículo de alto detalle con diseño industrial Sony en fotografía hiperrealista de hangar blanco R&D con piso epóxico gris brillante 9:16 sin audio. Devuelve el JSON completo.'
            : 'Devuelve el JSON completo cumpliendo el esquema.',
    ].join('\n');

    const contentsPayload =
      validStyleImages.length > 0
        ? {
            parts: [
              ...validStyleImages.map((img) => ({ inlineData: img.inlineData })),
              { text: promptText },
            ],
          }
        : promptText;

    try {
      const response = await generateWithRetryAndFallback(ai, {
        contents: contentsPayload,
        profile: 'large_json',
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: PROJECT_BOOTSTRAP_SCHEMA,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
        validateResponse: (text) => {
          try {
            const obj = parseJsonLoosely(text) as { scenes?: unknown[] };
            return Array.isArray(obj?.scenes) && obj.scenes.length > 0;
          } catch {
            return false;
          }
        },
      });

      const rawText = response.text;
      if (!rawText) {
        res.status(502).json({ error: 'Gemini devolvió una respuesta vacía.' });
        return;
      }

      const parsed = parseJsonLoosely(rawText) as {
        directorSummaryEs?: string;
        visualDna?: Record<string, unknown> | null;
        scenes?: Array<Record<string, unknown>>;
      };

      if (!Array.isArray(parsed.scenes) || parsed.scenes.length === 0) {
        res.status(502).json({ error: 'Gemini no devolvió escenas válidas. Intenta de nuevo.' });
        return;
      }

      res.json({
        directorSummaryEs: parsed.directorSummaryEs || 'Estructura generada con Gemini.',
        visualDna: mode === 'full' ? parsed.visualDna ?? null : null,
        scenes: parsed.scenes.slice(0, sceneCount),
      });
    } catch (err) {
      sendGeminiErrorResponse(
        res,
        'api/gemini/bootstrap-project',
        'No se pudo generar el proyecto con Gemini',
        err
      );
    }
  });

  const SEO_PACKAGE_SCHEMA = {
    type: Type.OBJECT,
    properties: {
      primaryKeyword: {
        type: Type.STRING,
        description:
          'Palabra clave principal de búsqueda real (2 a 5 palabras) optimizada para la plataforma y el idioma solicitado.',
      },
      secondaryKeywords: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: 'Lista de 4 a 6 palabras clave secundarias o de cola larga relacionadas con la intención de búsqueda.',
      },
      titleOptions: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description:
          'Exactamente 3 opciones distintas de título o encabezado optimizado para CTR y búsqueda, respetando el rango de caracteres ideal de la plataforma e incluyendo la palabra clave principal de forma natural.',
      },
      hookText: {
        type: Type.STRING,
        description:
          'Texto de gancho inicial para los primeros 2–3 segundos (texto en pantalla OCR / gancho verbal o apertura de retención), conciso y alineado con la palabra clave principal.',
      },
      descriptionOrCaption: {
        type: Type.STRING,
        description:
          'Descripción SEO (YouTube) o Caption de búsqueda natural (TikTok/Instagram) con la palabra clave principal integrada en los primeros caracteres visibles antes del corte de feed, narrativa envolvente y cierre con llamado natural a la interacción.',
      },
      hashtags: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description:
          'Exactamente 3 a 5 hashtags estratégicos con prefijo # (sin #fyp, #parati ni #viral genéricos). Mezcla 1 categoría amplia + 2–3 nicho específico + 1 formato/estética.',
      },
      tags: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description:
          'Para YouTube: 8 a 14 etiquetas semánticas sin # (suma total estrictamente <= 470 caracteres). Para TikTok/Instagram: 6 a 10 términos exactos de búsqueda nativa.',
      },
      thumbnailOrCoverText: {
        type: Type.STRING,
        description:
          'Texto corto de alto contraste (2 a 4 palabras) para miniatura de YouTube o portada de TikTok/Reel en zona segura central, complementario al título.',
      },
      pinnedCommentOrCta: {
        type: Type.STRING,
        description:
          'Comentario fijado o CTA natural que incentive guardados, comentarios reales o tiempo de permanencia.',
      },
      altTextOrAccessibility: {
        type: Type.STRING,
        description:
          'Para TikTok («Más opciones → Agrega un texto alternativo»): descripción visual clara de 1 a 2 frases (60–170 caracteres) con palabras clave naturales describiendo lo que se ve en escena. Para YouTube/Instagram: resumen visual breve de referencia.',
      },
      audioTitle: {
        type: Type.STRING,
        nullable: true,
        description:
          'Para Instagram Reels («Renombrar audio» donde dice «Audio original»): nombre corto (25–55 caracteres) con palabra clave principal + tono o marca (ej. "Océano Nocturno Ambiance — Invisible Pixel Studio"). Null o breve si no es Instagram.',
      },
      instagramTopics: {
        type: Type.ARRAY,
        nullable: true,
        items: { type: Type.STRING },
        description:
          'Para Instagram Reels (botón «🔍 Tema» debajo de la descripción): exactamente 3 nombres de categorías/temas reales de Instagram en español (ej. "Arte digital", "Cine y animación", "Naturaleza y paisajes", "Diseño y arquitectura", "Ciencia ficción", "Relajación y bienestar").',
      },
      algorithmStrategyNotesEs: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description:
          '3 a 4 recomendaciones tácticas concretas EN ESPAÑOL adaptadas exactamente a este proyecto y a los botones reales de la app seleccionada.',
      },
    },
    required: [
      'primaryKeyword',
      'secondaryKeywords',
      'titleOptions',
      'hookText',
      'descriptionOrCaption',
      'hashtags',
      'tags',
      'thumbnailOrCoverText',
      'pinnedCommentOrCta',
      'altTextOrAccessibility',
      'algorithmStrategyNotesEs',
    ],
  };

  app.post('/api/gemini/seo-package', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(500).json({
        error: 'GEMINI_API_KEY no está configurada en el servidor.',
      });
      return;
    }

    const body = req.body as {
      platform?: 'youtube' | 'tiktok' | 'instagram';
      language?: 'es' | 'en' | 'bilingual';
      formatMode?: 'short' | 'long' | 'reel';
      audienceNotes?: string;
      projectContext?: {
        name?: string;
        description?: string;
        creativeConcept?: string;
        productionType?: 'narrative' | 'ambiance' | 'tech_vehicle';
        totalDurationSeconds?: number;
        primaryAspectRatio?: string;
        visualDna?: Record<string, unknown>;
        scenes?: Array<{
          number?: number;
          name?: string;
          narrativeDescription?: string;
          locationAndEnvironment?: string;
          durationSeconds?: number;
        }>;
      };
    };

    const platform =
      body.platform === 'tiktok' || body.platform === 'instagram' ? body.platform : 'youtube';
    const language =
      body.language === 'en' || body.language === 'bilingual' ? body.language : 'es';
    const formatMode =
      body.formatMode === 'short' || body.formatMode === 'long' || body.formatMode === 'reel'
        ? body.formatMode
        : platform === 'instagram'
          ? 'reel'
          : platform === 'tiktok'
            ? 'short'
            : 'long';

    const ctx = body.projectContext ?? {};
    const productionType =
      ctx.productionType === 'ambiance'
        ? 'ambiance'
        : ctx.productionType === 'tech_vehicle'
          ? 'tech_vehicle'
          : 'narrative';

    const languageDirective =
      language === 'en'
        ? 'Redacta TODO el contenido publicable (primaryKeyword, secondaryKeywords, titleOptions, hookText, descriptionOrCaption, hashtags, tags, thumbnailOrCoverText, pinnedCommentOrCta, altTextOrAccessibility, audioTitle) en INGLÉS natural de alto rendimiento SEO para audiencia internacional. Mantén instagramTopics y algorithmStrategyNotesEs en español claro para coincidir con la app en español del usuario.'
        : language === 'bilingual'
          ? 'Combina inteligencia SEO bilingüe (ESPAÑOL principal + términos clave de búsqueda en INGLÉS donde potencien descubrimiento global, especialmente en tags/palabras clave secundarias y subtítulo/línea de apoyo de la descripción). Mantén instagramTopics y algorithmStrategyNotesEs en español.'
          : 'Redacta TODO el contenido publicable y las notas estratégicas en ESPAÑOL natural, limpio y orientado a búsquedas reales de audiencia hispanohablante (puedes incluir términos técnicos universales como 4K, Ambiance, Shorts o Reels cuando sean búsquedas naturales).';

    const platformGuidelinesBlock =
      platform === 'youtube'
        ? [
            'PLATAFORMA OBJETIVO: YOUTUBE' + (formatMode === 'short' ? ' (YOUTUBE SHORTS · pantalla «Agregar detalles»)' : ' (VIDEO ESTÁNDAR / LARGO · pantalla «Agregar detalles»)'),
            'CAMPOS REALES DE LA APP YOUTUBE MÓVIL:',
            '- Campo «Agrega un título a tu Short» (titleOptions): genera 3 ángulos distintos de 40 a 66 caracteres (NUNCA > 90) con la palabra clave principal en los primeros 45 caracteres.',
            '- Campo «Mostrar más → Agregar descripción» (descriptionOrCaption): integra la palabra clave principal y 1–2 secundarias de forma natural dentro de los PRIMEROS 140 CARACTERES. NO incluyas los #hashtags dentro de descriptionOrCaption porque la app los añade limpio al final desde el array hashtags.',
            '- Hashtags (se pegan al final de Agregar descripción): estrictamente 3 a 5 hashtags temáticos (incluye #Shorts solo si es formato Short).',
            '- Campo «Mostrar más → Uso de la IA y Etiquetas» (tags): genera 10 a 14 etiquetas semánticas sin # cuya suma total unida por ", " NO supere 450 caracteres.',
            '- Miniatura (thumbnailOrCoverText): 2 a 4 palabras de alto contraste complementarias al título.',
          ].join('\n')
        : platform === 'tiktok'
          ? [
              'PLATAFORMA OBJETIVO: TIKTOK (pantalla «Publicar» + «Más opciones»)',
              'CAMPOS REALES DE LA APP TIKTOK MÓVIL (NO existe campo separado de tags):',
              '- Campo «Agrega un título llamativo» (titleOptions): 3 opciones claras de 24 a 55 caracteres con la palabra clave principal.',
              '- Campo Descripción («Una descripción larga permite conseguir 3 veces más visitas en promedio» → descriptionOrCaption): redacta una DESCRIPCIÓN LARGA rica y natural de 220 a 520 caracteres (2–3 párrafos cortos), tejiendo las palabras clave y consultas de búsqueda de forma conversacional. La palabra clave principal DEBE ir en los primeros 100 caracteres. NO repitas los #hashtags dentro de descriptionOrCaption porque la app los concatena al final.',
              '- Hashtags (se pegan al final de la descripción): estrictamente 3 a 5 hashtags (1 amplio de nicho + 2–3 específicos + 1 estética/formato). PROHIBIDO #fyp, #foryou, #parati o #viral.',
              '- Campo «Más opciones → Agrega un texto alternativo» (altTextOrAccessibility): MUY IMPORTANTE EN TIKTOK — redacta 1–2 frases visuales (75–165 caracteres) describiendo el escenario, iluminación, atmósfera y elementos clave para búsqueda visual y accesibilidad.',
              '- Texto en pantalla opcional 0–3 s en el editor (hookText): frase breve (≤ 75 caracteres) para OCR.',
            ].join('\n')
          : [
              'PLATAFORMA OBJETIVO: INSTAGRAM REELS (pantalla «Nuevo reel» — NO existen campos separados de Alt Text ni de Tags)',
              'CAMPOS REALES DE LA APP INSTAGRAM MÓVIL:',
              '- Campo único «Escribe una descripción y agrega hashtags…» (titleOptions + descriptionOrCaption + hashtags):',
              '  * titleOptions: 3 opciones de PRIMERA LÍNEA GANCHO (24 a 62 caracteres) que contengan la palabra clave principal y enganchen antes del corte «más» (125 car.).',
              '  * descriptionOrCaption: cuerpo del caption de 160 a 460 caracteres (puede iniciar con la primera línea o continuarla fluidamente), con saltos de línea limpios y llamado sutil a guardar o enviar el Reel. NO pongas hashtags dentro de descriptionOrCaption porque la app los añade al final.',
              '  * hashtags: estrictamente 3 a 5 hashtags hiperrelevantes al tema visual. PROHIBIDO #viral o #explore.',
              '- Botón «🔍 Tema» debajo de la descripción (instagramTopics): sugiere exactamente 3 categorías reales de Instagram en español que encajen con este video (ej. "Arte digital", "Naturaleza y paisajes", "Cine y animación", "Diseño y arquitectura", "Viajes", "Ciencia ficción", "Bienestar").',
              '- Campo «Renombrar audio» donde dice «Audio original» (audioTitle): genera un nombre atractivo y buscable de 25 a 55 caracteres (ej. "Ambiance Mar Mediterráneo — Invisible Pixel Studio").',
              '- Portada del Reel (thumbnailOrCoverText): 2 a 4 palabras centradas para la cuadrícula 4:5.',
            ].join('\n');

    const canonicalSonyProduct =
      productionType === 'tech_vehicle'
        ? resolveTechVehicleSonyProductName(ctx.name)
        : '';
    const mandatoryTechVehicleHashtags: string[] = [];
    if (productionType === 'tech_vehicle') {
      mandatoryTechVehicleHashtags.push('#sony');
      const withoutLeadingSony = canonicalSonyProduct.replace(/^sony[\s\-_]+/i, '').trim();
      const cleanedProductSlug = (withoutLeadingSony || canonicalSonyProduct)
        .replace(/^#+/, '')
        .replace(/[^\p{L}\p{N}_]/gu, '')
        .toLowerCase();
      if (cleanedProductSlug && cleanedProductSlug !== 'sony') {
        mandatoryTechVehicleHashtags.push(`#${cleanedProductSlug}`);
      }
    }

    const contentModeDirective =
      productionType === 'ambiance'
        ? [
            'MODO DEL PROYECTO: AMBIANCE / SENSACIONES VISUALES',
            '- Enfoque de búsqueda: los usuarios buscan experiencias inmersivas, paisajes relajantes, escapismo visual, ambient 4K, estudio, descanso, sueño, lectura, café/bar costero, océano nocturno, lluvia, calma cinematográfica y loops hipnóticos.',
            '- Prioriza intención de consumo sensorial, atmósfera, sensación de presencia y tiempo de permanencia/loop.',
          ].join('\n')
        : productionType === 'tech_vehicle'
          ? [
              'MODO DEL PROYECTO: VEHÍCULOS HI-TECH × SONY (CONCEPT DESIGN AUTOMOTRIZ / MOTOS HIPERREALISTAS)',
              `- Producto Sony canónico del proyecto: "${canonicalSonyProduct}".`,
              '- Enfoque de búsqueda: los usuarios buscan concept cars retro-futuristas, custom motorcycles, diseño industrial Sony, cassette futurism, ingeniería automotriz hi-tech, fotografía hiperrealista de autos/motos y prototipos de colección.',
              '- Prioriza asombro por los detalles mecánicos, diseño industrial, guardados para inspiración de diseño y compartidos entre entusiastas de motor y tecnología.',
              `- REGLA OBLIGATORIA DE HASHTAGS HI-TECH SONY: el array hashtags DEBE incluir SIEMPRE ${mandatoryTechVehicleHashtags.join(' y ')} como hashtags obligatorios (más 2 a 3 hashtags específicos de nicho, máximo 5 en total).`,
            ].join('\n')
          : [
              'MODO DEL PROYECTO: NARRACIÓN CONTINUA / CORTOMETRAJE VISUAL',
              '- Enfoque de búsqueda: los usuarios buscan historias visuales cinematográficas, ciencia ficción, fantasía oscura, lore, worldbuilding, cortometrajes IA/cine visual y giros de intriga.',
              '- Prioriza gancho narrativo, tensión dramática, curiosidad sin spoilers y retención hasta el cierre.',
            ].join('\n');

    const systemInstruction = [
      'Eres un estratega senior de SEO audiovisual y crecimiento orgánico especializado en las apps móviles reales de YouTube, TikTok e Instagram para piezas cinematográficas, mundos visuales y contenido Ambiance.',
      'Tu trabajo es generar un paquete SEO limpio, realista y 100% pegable en los campos que realmente existen en cada app, sin inventar campos inexistentes ni relleno robótico.',
      'Cada texto debe nacer directamente del ADN visual, entorno, atmósfera y escenas reales del proyecto.',
      languageDirective,
      platformGuidelinesBlock,
      contentModeDirective,
    ].join('\n\n');

    const promptText = [
      'Genera el paquete SEO estructurado en JSON para este proyecto audiovisual:',
      JSON.stringify(
        {
          platform,
          formatMode,
          language,
          audienceNotes: (body.audienceNotes || '').trim(),
          project: {
            name: ctx.name || 'Proyecto sin título',
            description: ctx.description || '',
            creativeConcept: ctx.creativeConcept || '',
            productionType,
            totalDurationSeconds: ctx.totalDurationSeconds ?? 0,
            primaryAspectRatio: ctx.primaryAspectRatio || '9:16',
            visualDna: ctx.visualDna ?? {},
            scenes: Array.isArray(ctx.scenes) ? ctx.scenes.slice(0, 14) : [],
          },
        },
        null,
        2
      ),
    ].join('\n\n');

    try {
      const response = await generateWithRetryAndFallback(ai, {
        contents: promptText,
        profile: 'standard',
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: SEO_PACKAGE_SCHEMA,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
        validateResponse: (text) => {
          try {
            const parsed = parseJsonLoosely(text) as {
              primaryKeyword?: string;
              titleOptions?: unknown[];
              descriptionOrCaption?: string;
            };
            return (
              typeof parsed?.primaryKeyword === 'string' &&
              parsed.primaryKeyword.trim().length > 0 &&
              Array.isArray(parsed?.titleOptions) &&
              parsed.titleOptions.length > 0 &&
              typeof parsed?.descriptionOrCaption === 'string' &&
              parsed.descriptionOrCaption.trim().length > 0
            );
          } catch {
            return false;
          }
        },
      });

      const rawText = response.text;
      if (!rawText) {
        res.status(502).json({ error: 'Gemini devolvió una respuesta vacía al generar el SEO.' });
        return;
      }

      const parsed = parseJsonLoosely(rawText) as {
        primaryKeyword?: string;
        secondaryKeywords?: string[];
        titleOptions?: string[];
        hookText?: string;
        descriptionOrCaption?: string;
        hashtags?: string[];
        tags?: string[];
        thumbnailOrCoverText?: string;
        pinnedCommentOrCta?: string;
        altTextOrAccessibility?: string;
        audioTitle?: string | null;
        instagramTopics?: string[] | null;
        algorithmStrategyNotesEs?: string[];
      };

      const titleOptions = Array.isArray(parsed.titleOptions)
        ? parsed.titleOptions.map((t) => String(t || '').trim()).filter(Boolean).slice(0, 3)
        : [];
      const rawParsedHashtags = Array.isArray(parsed.hashtags)
        ? parsed.hashtags
            .map((h) =>
              String(h || '')
                .trim()
                .replace(/^#+/, '')
                .replace(/[^\p{L}\p{N}_]/gu, '')
            )
            .filter(Boolean)
            .map((h) => `#${h}`)
        : [];
      const seenHashtags = new Set<string>();
      const hashtags: string[] = [];
      for (const candidate of [...mandatoryTechVehicleHashtags, ...rawParsedHashtags]) {
        const key = candidate.toLowerCase();
        if (!seenHashtags.has(key)) {
          seenHashtags.add(key);
          hashtags.push(candidate);
        }
        if (hashtags.length >= 5) break;
      }

      const rawParsedTags = Array.isArray(parsed.tags)
        ? parsed.tags.map((t) => String(t || '').trim()).filter(Boolean)
        : [];
      const mandatoryYoutubeTags =
        productionType === 'tech_vehicle'
          ? ['Sony', canonicalSonyProduct].filter((t) => Boolean(t && t.trim()))
          : [];
      const seenTags = new Set<string>();
      const tags: string[] = [];
      for (const candidate of [...mandatoryYoutubeTags, ...rawParsedTags]) {
        const key = candidate.toLowerCase();
        if (!seenTags.has(key)) {
          seenTags.add(key);
          tags.push(candidate);
        }
      }

      let boundedTags = tags;
      if (platform === 'youtube') {
        const fitted: string[] = [];
        let accLen = 0;
        for (const tag of tags) {
          const nextLen = accLen === 0 ? tag.length : accLen + 2 + tag.length;
          if (nextLen <= 485) {
            fitted.push(tag);
            accLen = nextLen;
          }
        }
        boundedTags = fitted;
      }

      const instagramTopics = Array.isArray(parsed.instagramTopics)
        ? Array.from(
            new Set(parsed.instagramTopics.map((t) => String(t || '').trim()).filter(Boolean))
          ).slice(0, 3)
        : [];

      res.json({
        platform,
        language,
        formatMode,
        generatedAt: Date.now(),
        primaryKeyword: String(parsed.primaryKeyword || '').trim(),
        secondaryKeywords: Array.isArray(parsed.secondaryKeywords)
          ? parsed.secondaryKeywords.map((k) => String(k || '').trim()).filter(Boolean).slice(0, 8)
          : [],
        titleOptions,
        selectedTitle: titleOptions[0] || String(ctx.name || '').trim(),
        hookText: String(parsed.hookText || '').trim(),
        descriptionOrCaption: String(parsed.descriptionOrCaption || '').trim(),
        hashtags,
        tags: boundedTags,
        thumbnailOrCoverText: String(parsed.thumbnailOrCoverText || '').trim(),
        pinnedCommentOrCta: String(parsed.pinnedCommentOrCta || '').trim(),
        altTextOrAccessibility: String(parsed.altTextOrAccessibility || '').trim(),
        audioTitle: parsed.audioTitle ? String(parsed.audioTitle).trim() : '',
        instagramTopics,
        algorithmStrategyNotesEs: Array.isArray(parsed.algorithmStrategyNotesEs)
          ? parsed.algorithmStrategyNotesEs
              .map((n) => String(n || '').trim())
              .filter(Boolean)
              .slice(0, 5)
          : [],
      });
    } catch (err) {
      sendGeminiErrorResponse(
        res,
        'api/gemini/seo-package',
        'No se pudo generar el paquete SEO con Gemini',
        err
      );
    }
  });

  const SINGLE_SCENE_GENERATION_SCHEMA = {
    type: Type.OBJECT,
    properties: {
      summaryEs: {
        type: Type.STRING,
        description:
          'Resumen muy breve en español (1 línea) explicando cómo se construyó esta escena y su dirección de animación.',
      },
      name: {
        type: Type.STRING,
        description: 'Título corto y evocador de la escena en ESPAÑOL (3 a 7 palabras).',
      },
      narrativeDescription: {
        type: Type.STRING,
        description:
          'Descripción narrativa o sensorial de la escena en INGLÉS cinematográfico claro (1–2 frases).',
      },
      charactersInvolved: {
        type: Type.STRING,
        description:
          'Personajes o sujetos vivos presentes en cuadro en INGLÉS (dejar cadena vacía "" si la escena no tiene personas; nunca escribir "None — uninhabited...").',
      },
      locationAndEnvironment: {
        type: Type.STRING,
        description:
          'Escenario, arquitectura o paisaje concreto en INGLÉS, alineado con el comentario del usuario y el ADN visual.',
      },
      subjectAction: {
        type: Type.STRING,
        description:
          'Acción, postura o estado principal del sujeto/elemento focal en INGLÉS.',
      },
      shotSize: {
        type: Type.STRING,
        enum: [
          'extreme_close_up',
          'close_up',
          'medium_close_up',
          'medium_shot',
          'medium_wide',
          'full_shot',
          'wide_shot',
          'extreme_wide',
        ],
      },
      focalLength: {
        type: Type.STRING,
        description: 'Lente sugerido en formato corto (ej. "24mm", "35mm", "50mm", "85mm", "100mm macro").',
      },
      cameraAngle: {
        type: Type.STRING,
        description:
          'Ángulo de cámara en INGLÉS (ej. "Eye level", "Low angle", "High angle", "Dutch angle", "Top-down").',
      },
      depthOfField: {
        type: Type.STRING,
        description:
          'Profundidad de campo en INGLÉS (ej. "Shallow depth of field", "Medium depth of field", "Deep focus").',
      },
      composition: {
        type: Type.STRING,
        description:
          'Encuadre, geometría, primer plano/fondo y puntos de atención en INGLÉS cinematográfico.',
      },
      lighting: {
        type: Type.STRING,
        description:
          'Dirección, temperatura, calidad e intensidad de la iluminación en INGLÉS coherente con el ADN visual y la referencia.',
      },
      negativeInstructions: {
        type: Type.STRING,
        description:
          'Restricciones negativas concretas en INGLÉS para evitar errores, texto superpuesto o clonado no deseado.',
      },
      durationSeconds: {
        type: Type.INTEGER,
        description: 'Duración recomendada del plano en segundos (3 a 10).',
      },
      animation: {
        type: Type.OBJECT,
        properties: {
          cameraMovement: {
            type: Type.STRING,
            enum: [
              'static',
              'dolly_in',
              'dolly_out',
              'pan_left',
              'pan_right',
              'tilt_up',
              'tilt_down',
              'tracking',
              'crane_up',
              'crane_down',
            ],
          },
          intensity: {
            type: Type.STRING,
            enum: ['subtle', 'moderate', 'dynamic'],
          },
          durationSeconds: {
            type: Type.INTEGER,
            description: 'Duración del clip animado en segundos (3 a 10), sincronizada con durationSeconds.',
          },
          cameraNotes: {
            type: Type.STRING,
            description:
              'Indicaciones concretas de movimiento y ritmo de cámara en INGLÉS para Google Flow / Veo.',
          },
          subjectMovement: {
            type: Type.STRING,
            description:
              'Movimiento del sujeto u objeto focal en INGLÉS (o "No human subject; focal object remains gently anchored" si es paisaje/objeto).',
          },
          environmentalMovement: {
            type: Type.STRING,
            description:
              'Física ambiental y micro-movimientos en INGLÉS (agua, olas, brisa, luz, nubes, condensación, niebla; evitar polvo flotando en planos macro).',
          },
          motionRestrictions: {
            type: Type.STRING,
            description:
              'Restricciones de movimiento en INGLÉS para evitar deformaciones, saltos o cambios de identidad en el video.',
          },
        },
        required: [
          'cameraMovement',
          'intensity',
          'durationSeconds',
          'cameraNotes',
          'subjectMovement',
          'environmentalMovement',
          'motionRestrictions',
        ],
      },
    },
    required: [
      'summaryEs',
      'name',
      'narrativeDescription',
      'charactersInvolved',
      'locationAndEnvironment',
      'subjectAction',
      'shotSize',
      'focalLength',
      'cameraAngle',
      'depthOfField',
      'composition',
      'lighting',
      'negativeInstructions',
      'durationSeconds',
      'animation',
    ],
  };

  app.post('/api/gemini/generate-scene', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY no está configurada en el servidor.',
      });
      return;
    }

    const body = (req.body ?? {}) as {
      brief?: string;
      productionType?: 'narrative' | 'ambiance' | 'tech_vehicle';
      vehicleSubtype?: 'motorcycle' | 'car';
      isReferenceAnchorScene?: boolean;
      sceneContext?: {
        number?: number;
        name?: string;
        aspectRatio?: string;
        durationSeconds?: number;
        selectedReferenceNames?: string[];
        previousScene?: { number?: number; name?: string; narrativeDescription?: string } | null;
        nextScene?: { number?: number; name?: string; narrativeDescription?: string } | null;
      };
      projectContext?: {
        name?: string;
        description?: string;
        creativeConcept?: string;
        visualDna?: Record<string, unknown>;
      };
      referenceImages?: Array<{ name?: string; role?: string; dataUrl?: string }>;
    };

    const brief = String(body.brief || '').trim();
    if (!brief) {
      res.status(400).json({
        error: 'Escribe una indicación específica de cómo quieres esta escena antes de generar.',
      });
      return;
    }

    const productionType =
      body.productionType === 'ambiance'
        ? 'ambiance'
        : body.productionType === 'tech_vehicle'
          ? 'tech_vehicle'
          : 'narrative';
    const vehicleSubtype: 'motorcycle' | 'car' | undefined =
      productionType === 'tech_vehicle'
        ? body.vehicleSubtype === 'car'
          ? 'car'
          : body.vehicleSubtype === 'motorcycle'
            ? 'motorcycle'
            : undefined
        : undefined;
    const sceneNumber =
      typeof body.sceneContext?.number === 'number' ? body.sceneContext.number : 1;
    const isAmbianceReferenceSceneZero =
      productionType === 'ambiance' &&
      (body.isReferenceAnchorScene === true || sceneNumber === 0);
    const ambianceSlot =
      productionType === 'ambiance' ? getAmbianceTemplateSlot(sceneNumber) : null;
    const ambiancePolicy =
      productionType === 'ambiance' ? resolveAmbianceReferencePolicy(sceneNumber) : null;
    const techVehicleSlot =
      productionType === 'tech_vehicle'
        ? getTechVehicleTemplateSlot(sceneNumber, vehicleSubtype ?? 'motorcycle')
        : null;
    const rawRefImages = Array.isArray(body.referenceImages)
      ? body.referenceImages.slice(0, 2)
      : [];
    const validRefImages: Array<{
      name: string;
      role: string;
      inlineData: { mimeType: string; data: string };
    }> = [];

    for (const img of rawRefImages) {
      if (!img?.dataUrl) continue;
      const parsedImg = parseDataUrlImage(img.dataUrl);
      if (!parsedImg) continue;
      validRefImages.push({
        name: img.name || `Referencia ${validRefImages.length + 1}`,
        role: img.role || 'aesthetic',
        inlineData: parsedImg,
      });
    }

    const ambiancePolicyRule = isAmbianceReferenceSceneZero
      ? '3. PRIORIDAD #3 (ESCENA 00 — CLON DE REFERENCIA EN LOOP FIJO): Esta escena 00 CORRESPONDE DIRECTAMENTE A LA IMAGEN DE REFERENCIA ORIGINAL del proyecto Ambiance. DEBES preservar fielmente su composición, encuadre, sujeto, iluminación y ambiente (NO apliques anti-clon ni cambies de locación), con cámara fija (cameraMovement: "static") y animación ambiental continua en loop sutil.'
      : ambiancePolicy === 'reference_detail'
        ? `3. PRIORIDAD #3 (AMBIANCE — ${ambianceSlot?.shortLabelEs.toUpperCase() ?? 'DETALLE DE REFERENCIA'}): Mantén fidelidad visual al sujeto, objetos, texturas, luz y temática de la imagen de referencia adjunta, pero cambia a un plano detalle íntimo y ángulo nuevo según el brief del usuario. Incluye en negativeInstructions "no copy of full wide reference layout, no overlaid text, no watermarks".`
        : ambiancePolicy === 'reference_expansion'
          ? `3. PRIORIDAD #3 (AMBIANCE — ${ambianceSlot?.shortLabelEs.toUpperCase() ?? 'EXPANSIÓN DE REFERENCIA'}): Conserva la arquitectura, terreno, materiales, luz y clima del mundo de la referencia para construir un POV inmersivo por un sendero o ruta implícita NO visible en la imagen original. Incluye en negativeInstructions "do not replicate the exact composition or layout of the reference image, no overlaid text, no watermarks".`
          : '3. PRIORIDAD #3 (AMBIANCE — EXPANSIÓN ADN VISUAL): Usa las imágenes de referencia adjuntas ÚNICAMENTE para igualar la paleta de color, la iluminación, el clima y los materiales del universo (sea cyberpunk, sacro, playa tropical, noche lunar, naturaleza, arquitectura o cualquier otra temática). NO clones el encuadre ni la composición de la referencia; construye exactamente el nuevo escenario, ángulo o detalle que pide el brief del usuario e incluye en negativeInstructions "do not replicate the exact composition or layout of the reference image, no overlaid text, no watermarks".';

    const techVehiclePolicyRule =
      vehicleSubtype === 'car'
        ? `3. PRIORIDAD #3 (AUTO HI-TECH × SONY 100% CERRADO — ${techVehicleSlot?.shortLabelEs.toUpperCase() ?? 'DETALLE HIPERREALISTA 9:16'}): Usa la Referencia 1 solo como distancia entre ejes donante (o como prototipo aprobado si ya es un Hero 9:16) y ENCAPSULA el auto en un hiper-prototipo monolítico en cuña Neo-Tokyo / Syd Mead 100% CERRADO (cabina de vidrio oscuro al ras, SIN espejos exteriores ni manijas sobresalientes, cubiertas aero sólidas planas en las ruedas y salidas traseras al ras), esculpiendo la carrocería, cubiertas de rueda y consola con el hardware real del Producto Sony (Referencia 2) TOTALMENTE SOLO dentro de un hangar blanco limpio de pruebas R&D completamente vacío de otros vehículos (PROHIBIDO cualquier camión, camioneta u otro vehículo al fondo), con columnas blancas, luces lineales LED de techo, letrero verde de salida, suelo epóxico gris claro semibrillante con reflejos y línea amarilla de seguridad. PROHIBIDO usar palabras de motocicleta (fairing, handlebars, saddle, windshield, MotoGP). Incluye en negativeInstructions "no other vehicles, trucks, vans, or parked machines in the background, no generic modern showroom supercar, no stock factory street bodywork, no exterior side mirrors or protruding door handles, no dark gloomy abandoned concrete cave, no shallow SONY sticker on a normal factory car, no CGI look, no 3D render gloss, no plastic toy finish, no floating white studio cutout, no overlaid text, no watermarks".`
        : `3. PRIORIDAD #3 (MOTO HI-TECH × SONY 100% CERRADA — ${techVehicleSlot?.shortLabelEs.toUpperCase() ?? 'DETALLE HIPERREALISTA 9:16'}): Usa la Referencia 1 solo como distancia entre ejes donante (o como prototipo aprobado si ya es un Hero 9:16) y ENCAPSULA TODA LA MOTO de punta a cola en un exoesqueleto monocasco aerodinámico Neo-Tokyo / Syd Mead 100% CERRADO (sella motor, chasis tubular, hueco bajo el asiento y escape dentro de paneles blindados mate obsidiana; cúpula lisa SIN parabrisas transparente ni retrovisores ni alerones MotoGP; cubiertas aero sólidas en AMBAS ruedas — nunca escribas "sportbike" ni términos de auto), esculpiendo carrocería, cubiertas de rueda y controles con el hardware real del Producto Sony (Referencia 2) TOTALMENTE SOLA dentro de un hangar blanco limpio de pruebas R&D completamente vacío de otros vehículos (PROHIBIDO cualquier camión, camioneta u otro vehículo al fondo), con columnas blancas, luces lineales LED de techo, letrero verde de salida, suelo epóxico gris claro semibrillante con reflejos y línea amarilla de seguridad. Incluye en negativeInstructions "no other vehicles, trucks, vans, or parked machines in the background, no stock factory street motorcycle or showroom superbike, no exposed engine block or open tubular frame gaps, no open gap under the seat, no exposed conventional exhaust pipe, no transparent windshield, no side mirrors, no MotoGP winglets, no aftermarket retail exhaust decals, no dark gloomy abandoned concrete cave, no shallow SONY sticker on a normal factory bike, no CGI look, no 3D render gloss, no plastic toy finish, no floating white studio cutout, no overlaid text, no watermarks".`;

    const systemInstruction = [
      'Eres el Director de Fotografía, Diseñador de Producción y Director de Animación de IPS Visual Engine (Invisible Pixel Studio).',
      'Tu tarea es RELLENAR COMPLETAMENTE una sola escena (todos sus campos visuales, de cámara, composición, iluminación y restricciones) Y TAMBIÉN su configuración completa del Director de Animación (cameraMovement, intensity, durationSeconds, cameraNotes, subjectMovement, environmentalMovement, motionRestrictions) en perfecta coherencia.',
      'JERARQUÍA DE OBEDIENCIA (CRÍTICA):',
      '1. PRIORIDAD #1: La indicación específica del usuario ("brief") manda sobre qué se ve, dónde ocurre, qué ángulo/sujeto tiene y qué sensación busca.',
      '2. PRIORIDAD #2: El ADN visual del proyecto ("visualDna") define el estilo artístico, la paleta cromática, la textura/materiales, la dirección de luz y el tratamiento fotográfico.',
      productionType === 'ambiance'
        ? ambiancePolicyRule
        : productionType === 'tech_vehicle'
          ? techVehiclePolicyRule
          : '3. PRIORIDAD #3 (MODO NARRACIÓN CONTINUA): Usa las imágenes de referencia adjuntas para mantener fidelidad visual de estética, personajes, arquitectura y materiales dentro del mismo universo narrativo mientras ejecutas el plano exacto que pide el usuario en su brief.',
      'SINCRONIZACIÓN CON EL DIRECTOR DE ANIMACIÓN (OBLIGATORIA):',
      '- Cada campo de "animation" debe describir el movimiento real y natural de ESTA escena regenerada (no de una escena genérica anterior).',
      '- Elige un cameraMovement apropiado al tipo de plano y a la emoción pedida; si el usuario menciona movimiento de cámara o ritmo, respétalo exactamente.',
      '- Si es un plano macro / extreme_close_up, NO pongas polvo flotando artificial en environmentalMovement; usa reflejos, lluvia, condensación, ondas, brisa o micro-movimientos limpios propios del universo.',
      '- Sincroniza animation.durationSeconds con durationSeconds.',
      '- Si la escena NO tiene personas o personajes, deja "charactersInvolved" como cadena vacía "" (NUNCA escribas "None — uninhabited...").',
      ...(productionType === 'ambiance'
        ? [
            '- AUDIO AMBIENTE PURO (SOLO AMBIANCE): Incluye en "animation.motionRestrictions" la indicación "natural ambient sound only, no background music or soundtrack" y nunca pidas música de fondo, banda sonora ni narración.',
          ]
        : productionType === 'tech_vehicle'
          ? [
              '- VIDEO COMPLETAMENTE SILENCIOSO Y CÁMARA SIEMPRE HACIA LA IZQUIERDA (SOLO HI-TECH × SONY): Usa SIEMPRE cameraMovement: "pan_left" (deslizamiento continuo suave de derecha a izquierda en slider cinematográfico) salvo que el usuario pida explícitamente otra dirección; usa encuadres editoriales dramáticos en diagonal 3/4 o contrapicado (nunca planos frontales planos y sosos), incluye siempre en "animation.motionRestrictions" la indicación "completely silent video, no audio, no engine noise, no background music, no sound effects" y mantén el vehículo estacionado completamente rígido y la consola Sony 100% consistente.',
            ]
          : []),
      'IDIOMA Y FORMATO:',
      '- "name" y "summaryEs" en ESPAÑOL claro y profesional.',
      '- TODOS los demás campos técnicos (narrativeDescription, charactersInvolved, locationAndEnvironment, subjectAction, focalLength, cameraAngle, depthOfField, composition, lighting, negativeInstructions y todos los textos dentro de animation) en INGLÉS cinematográfico limpio, directo y listo para Nano Banana Pro + Google Flow/Veo.',
      '- Concisión: 1–2 frases directas por campo, sin relleno ni clichés.',
    ].join('\n');

    const promptText = [
      'Genera la ficha completa de esta escena y su dirección de animación sincronizada:',
      JSON.stringify(
        {
          userBriefForThisScene: brief,
          productionType,
          ...(vehicleSubtype ? { vehicleSubtype } : {}),
          sceneContext: body.sceneContext ?? {},
          projectContext: body.projectContext ?? {},
          attachedReferenceImages: validRefImages.map((img, i) => ({
            index: i + 1,
            name: img.name,
            role: img.role,
          })),
        },
        null,
        2
      ),
    ].join('\n\n');

    const contentsPayload =
      validRefImages.length > 0
        ? {
            parts: [
              ...validRefImages.map((img) => ({ inlineData: img.inlineData })),
              { text: promptText },
            ],
          }
        : promptText;

    try {
      const response = await generateWithRetryAndFallback(ai, {
        contents: contentsPayload,
        profile: 'standard',
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: SINGLE_SCENE_GENERATION_SCHEMA,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
        validateResponse: (text) => {
          try {
            const obj = parseJsonLoosely(text) as {
              name?: string;
              narrativeDescription?: string;
              animation?: { cameraMovement?: string };
            };
            return (
              typeof obj?.name === 'string' &&
              obj.name.trim().length > 0 &&
              typeof obj?.narrativeDescription === 'string' &&
              obj.narrativeDescription.trim().length > 0 &&
              Boolean(obj?.animation?.cameraMovement)
            );
          } catch {
            return false;
          }
        },
      });

      const rawText = response.text;
      if (!rawText) {
        res.status(502).json({ error: 'Gemini devolvió una respuesta vacía al generar la escena.' });
        return;
      }

      const parsed = parseJsonLoosely(rawText) as Record<string, unknown>;
      res.json(parsed);
    } catch (err) {
      sendGeminiErrorResponse(
        res,
        'api/gemini/generate-scene',
        'No se pudo generar la escena con Gemini',
        err
      );
    }
  });

  app.post('/api/gemini/analyze-tech-vehicle-refs', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini no está configurado todavía en el servidor (falta GEMINI_API_KEY en el entorno).',
      });
      return;
    }

    const body = (req.body ?? {}) as {
      vehicleImage?: { name?: string; dataUrl: string } | null;
      productImage?: { name?: string; dataUrl: string } | null;
      requestedSubtype?: string;
    };

    const parsedVehicle = body.vehicleImage?.dataUrl
      ? parseDataUrlImage(body.vehicleImage.dataUrl)
      : null;
    const parsedProduct = body.productImage?.dataUrl
      ? parseDataUrlImage(body.productImage.dataUrl)
      : null;

    if (!parsedVehicle && !parsedProduct) {
      res.status(400).json({
        error: 'Sube al menos una imagen de vehículo o de producto para sincronizar el ADN.',
      });
      return;
    }

    const systemInstruction = [
      'You are an expert Industrial Automotive Designer and Visual DNA Analyst for hyper-realistic concept vehicle photography.',
      'You are given up to two reference photos: IMAGE A (Vehicle Reference, optional) and IMAGE B (Product Reference, e.g. Sony headphones, Walkman, camera, console, audio hardware).',
      'STRICT SEPARATION OF ROLES (CRITICAL):',
      '1. WHEN IMAGE A (Vehicle Reference) IS PROVIDED: extract ONLY the vehicle class, radical chassis morphology, wheelbase, stance, silhouette, fairing/body layout, nose geometry, wheel geometry, and whether mechanical subframes/engines/cables are exposed or enclosed.',
      '   - COMPLETELY IGNORE Image A’s original paint color (e.g., if Image A is pink, red, brown, or black, DO NOT put Image A’s paint color in vehicleMorphologyEn or paletteColors!).',
      '   - Be ULTRA-SPECIFIC about Image A’s actual geometry (e.g., if it is a long stretched horizontal-tube salt-flat dragster bike with a blunt flat rectangular headlight nose, exposed central boxer engine core, external coilover rear shock, and rear turbine exhaust, describe THAT exact radical geometry — NEVER turn it into a generic smooth bullet-nose sportbike!).',
      '2. WHEN ONLY IMAGE B (Product Reference) IS PROVIDED (NO Image A): invent a UNIQUE, BOLD futuristic vehicle architecture in vehicleMorphologyEn directly shaped by Image B’s specific physical geometry (for example: open lightweight brushed-aluminum arched exo-frame & circular perforated disc hub wheels for retro thin-band headphones like MDR-3R, versus chunky angular cassette-futurism wedge pods for a Walkman, versus sculpted wrap-around acoustic shell monocoque for thick over-ear headphones) — NEVER repeat a generic black bullet-nose sportbike!',
      '3. IMAGE B (Product Reference) defines 100% OF THE PREDOMINANT COLOR PALETTE, PRIMARY SURFACE FINISHES, MATERIALS, SIGNATURE HARDWARE MOTIFS, AND BRAND/MODEL TYPOGRAPHY for the entire vehicle!',
      '   - Look closely at the ACTUAL colors of Image B! For example, if Image B is brushed light silver aluminum + cool light-gray plastic + vibrant cobalt-blue foam earpads + dark charcoal cable (like Sony MDR-3R), then the predominant bodywork color MUST be brushed light silver aluminum and matte light-gray polymer with bold cobalt-blue accents — NEVER default to matte black or copper unless Image B is actually black and copper!',
      '   - Extract exact HEX colors directly from Image B for paletteColors (colors 1, 2, 3 MUST be Image B’s dominant primary body color, secondary trim/accent color, and hardware detail color; color 4 dark mechanical/tire contrast; color 5 neutral bright white R&D hangar tone #E6EAEF).',
      '4. Output strictly valid JSON matching the schema with zero markdown fences.',
      '   - vehicleSummaryEs and productNameEs: concise Spanish (8-16 words).',
      '   - vehicleMorphologyEn, productDominantColorEn, productMaterialsEn, productHardwareMotifsEn: precise, vivid English for image generation prompts (18-45 words each).',
      '   - detectedSubtype: one of "motorcycle", "car", "rover", "hyper_pod", "flying_craft".',
      '   - hasExposedMechanics: true if Image A clearly showcases exposed raw mechanical engine/core/suspension/cables/subframe (or when only Image B is uploaded and its design invites exposed industrial frame/cables); false if Image A is sleek and fully enclosed.',
    ].join('\n');

    const contentsParts: Array<
      { text: string } | { inlineData: { mimeType: string; data: string } }
    > = [];

    if (parsedVehicle) {
      contentsParts.push({
        text: `IMAGE A — VEHICLE REFERENCE (extract ONLY vehicle type, exact chassis morphology, silhouette, nose/tail shape, wheel type, and exposed vs enclosed mechanics — IGNORE its original paint color): ${body.vehicleImage?.name || 'Vehicle'}`,
      });
      contentsParts.push({ inlineData: parsedVehicle });
    }
    if (parsedProduct) {
      contentsParts.push({
        text: parsedVehicle
          ? `IMAGE B — PRODUCT REFERENCE (extract 100% of the PREDOMINANT COLOR PALETTE with accurate HEX codes, surface materials, finishes, perforated grilles, sliders/controls, and brand/model typography that will re-skin and integrate into the vehicle): ${body.productImage?.name || 'Product'}`
          : `IMAGE B — PRODUCT-ONLY REFERENCE (NO vehicle photo attached: extract 100% of the PREDOMINANT COLOR PALETTE with accurate HEX codes, materials, hardware motifs, AND invent a unique futuristic ${body.requestedSubtype || 'vehicle'} chassis morphology shaped specifically around THIS product's iconic industrial geometry!): ${body.productImage?.name || 'Product'}`,
      });
      contentsParts.push({ inlineData: parsedProduct });
    }

    contentsParts.push({
      text: `Requested vehicle category hint: ${body.requestedSubtype || 'auto'}. Return strictly valid JSON with keys: detectedSubtype, vehicleSummaryEs, vehicleMorphologyEn, hasExposedMechanics, productNameEs, productBrandMark, productDominantColorEn, productMaterialsEn, productHardwareMotifsEn, paletteColors (array of 5 objects: { name, hex, usage }).`,
    });

    const responseSchema = {
      type: Type.OBJECT,
      properties: {
        detectedSubtype: {
          type: Type.STRING,
          enum: ['motorcycle', 'car', 'rover', 'hyper_pod', 'flying_craft'],
        },
        vehicleSummaryEs: { type: Type.STRING },
        vehicleMorphologyEn: { type: Type.STRING },
        hasExposedMechanics: { type: Type.BOOLEAN },
        productNameEs: { type: Type.STRING },
        productBrandMark: { type: Type.STRING },
        productDominantColorEn: { type: Type.STRING },
        productMaterialsEn: { type: Type.STRING },
        productHardwareMotifsEn: { type: Type.STRING },
        paletteColors: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              hex: { type: Type.STRING },
              usage: { type: Type.STRING },
            },
            required: ['name', 'hex', 'usage'],
          },
        },
      },
      required: [
        'detectedSubtype',
        'vehicleSummaryEs',
        'vehicleMorphologyEn',
        'hasExposedMechanics',
        'productNameEs',
        'productBrandMark',
        'productDominantColorEn',
        'productMaterialsEn',
        'productHardwareMotifsEn',
        'paletteColors',
      ],
    };

    try {
      const response = await generateWithRetryAndFallback(ai, {
        contents: { parts: contentsParts },
        profile: 'standard',
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema,
          temperature: 0.25,
          maxOutputTokens: 1600,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
        validateResponse: (text: string) => {
          try {
            const obj = parseJsonLoosely(text) as {
              productDominantColorEn?: string;
              vehicleMorphologyEn?: string;
            };
            return Boolean(obj?.productDominantColorEn || obj?.vehicleMorphologyEn);
          } catch {
            return false;
          }
        },
      });

      const rawText = response.text;
      if (!rawText) {
        res.status(502).json({ error: 'Gemini devolvió una respuesta vacía al analizar las referencias.' });
        return;
      }

      const parsed = parseJsonLoosely(rawText) as Record<string, unknown>;
      res.json(parsed);
    } catch (err) {
      sendGeminiErrorResponse(
        res,
        'api/gemini/analyze-tech-vehicle-refs',
        'No se pudieron analizar las fotos de referencia con Gemini',
        err
      );
    }
  });

  app.post('/api/gemini/analyze-ambiance-ref', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini no está configurado todavía en el servidor (falta GEMINI_API_KEY en el entorno).',
      });
      return;
    }

    const body = (req.body ?? {}) as {
      seedImage?: { name?: string; dataUrl: string } | null;
      moodImage?: { name?: string; dataUrl: string } | null;
      requestedArchetype?: string;
    };

    const parsedSeed = body.seedImage?.dataUrl
      ? parseDataUrlImage(body.seedImage.dataUrl)
      : null;
    const parsedMood = body.moodImage?.dataUrl
      ? parseDataUrlImage(body.moodImage.dataUrl)
      : null;

    if (!parsedSeed && !parsedMood) {
      res.status(400).json({
        error: 'Sube al menos una imagen semilla o de atmósfera para sincronizar el ADN Ambiance.',
      });
      return;
    }

    const systemInstruction = [
      'You are an expert Atmospheric Cinematographer, Environmental Production Designer, and Visual DNA Analyst for meditative, ultra-realistic ambient worlds (long-form 4K relaxation loops and serene architectural/natural sequences).',
      'You are given up to two images: IMAGE A (Seed World / Scene 00 Anchor, optional) and IMAGE B (Lighting / Atmosphere / Color Mood Reference, optional).',
      'RULES:',
      '1. Analyze the ACTUAL visible environment, architecture, horizon, textures, lighting direction, color temperature, and atmospheric depth with surgical visual precision.',
      '2. Extract a harmonious 5-color palette with exact HEX codes directly sampled from the image(s).',
      '3. Recommend a pure, real-world natural ambient soundscape in English (e.g., "soft distant rain on stone eaves, low warm wind through cypress trees, faint hearth crackle") — STRICTLY NO music, NO synths, NO melody, NO voices.',
      '4. Output strictly valid JSON matching the schema with zero markdown fences.',
      '   - detectedArchetype: one of "cozy_interior", "ancient_sanctuary", "rainy_urban", "nature_wilderness", "cosmic_lunar", "coastal_water".',
      '   - worldSummaryEs: concise evocative Spanish summary (10–20 words).',
      '   - environmentSignatureEn, architecturalMotifsEn, lightingSignatureEn, atmosphereEn, materialsAndTexturesEn, recommendedSoundscapeEn: vivid, photographic English (18–45 words each) optimized for image/video continuity prompts.',
    ].join('\n');

    const contentsParts: Array<
      { text: string } | { inlineData: { mimeType: string; data: string } }
    > = [];

    if (parsedSeed) {
      contentsParts.push({
        text: `IMAGE A — MASTER WORLD SEED (Scene 00 Anchor — extract exact environment, architecture, materials, spatial layout, and mood): ${body.seedImage?.name || 'Seed World'}`,
      });
      contentsParts.push({ inlineData: parsedSeed });
    }
    if (parsedMood) {
      contentsParts.push({
        text: `IMAGE B — LIGHTING & ATMOSPHERE MOOD REFERENCE (extract lighting direction, color grading, atmospheric haze/rain/mist, and tonal palette): ${body.moodImage?.name || 'Mood Reference'}`,
      });
      contentsParts.push({ inlineData: parsedMood });
    }

    contentsParts.push({
      text: `Requested archetype hint: ${body.requestedArchetype || 'auto'}. Return strictly valid JSON with keys: detectedArchetype, worldSummaryEs, environmentSignatureEn, architecturalMotifsEn, lightingSignatureEn, atmosphereEn, materialsAndTexturesEn, recommendedSoundscapeEn, paletteColors (array of 5 objects: { name, hex, usage }).`,
    });

    const responseSchema = {
      type: Type.OBJECT,
      properties: {
        detectedArchetype: {
          type: Type.STRING,
          enum: [
            'cozy_interior',
            'ancient_sanctuary',
            'rainy_urban',
            'nature_wilderness',
            'cosmic_lunar',
            'coastal_water',
          ],
        },
        worldSummaryEs: { type: Type.STRING },
        environmentSignatureEn: { type: Type.STRING },
        architecturalMotifsEn: { type: Type.STRING },
        lightingSignatureEn: { type: Type.STRING },
        atmosphereEn: { type: Type.STRING },
        materialsAndTexturesEn: { type: Type.STRING },
        recommendedSoundscapeEn: { type: Type.STRING },
        paletteColors: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              hex: { type: Type.STRING },
              usage: { type: Type.STRING },
            },
            required: ['name', 'hex', 'usage'],
          },
        },
      },
      required: [
        'detectedArchetype',
        'worldSummaryEs',
        'environmentSignatureEn',
        'architecturalMotifsEn',
        'lightingSignatureEn',
        'atmosphereEn',
        'materialsAndTexturesEn',
        'recommendedSoundscapeEn',
        'paletteColors',
      ],
    };

    try {
      const response = await generateWithRetryAndFallback(ai, {
        contents: { parts: contentsParts },
        profile: 'standard',
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema,
          temperature: 0.25,
          maxOutputTokens: 1600,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
        validateResponse: (text: string) => {
          try {
            const obj = parseJsonLoosely(text) as {
              environmentSignatureEn?: string;
              lightingSignatureEn?: string;
            };
            return Boolean(obj?.environmentSignatureEn || obj?.lightingSignatureEn);
          } catch {
            return false;
          }
        },
      });

      const rawText = response.text;
      if (!rawText) {
        res.status(502).json({
          error: 'Gemini devolvió una respuesta vacía al analizar la referencia Ambiance.',
        });
        return;
      }

      const parsed = parseJsonLoosely(rawText) as Record<string, unknown>;
      res.json(parsed);
    } catch (err) {
      sendGeminiErrorResponse(
        res,
        'api/gemini/analyze-ambiance-ref',
        'No se pudo analizar la referencia Ambiance con Gemini',
        err
      );
    }
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });

    // In preview environments without a separate HMR WebSocket port,
    // serve a clean WebSocket-free @vite/client implementation that still
    // supports CSS injection (updateStyle/removeStyle) and createHotContext.
    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (!url.startsWith('.') && !url.startsWith('/')) return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + hash;
}
export class ErrorOverlay extends HTMLElement {}
`);
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`IPS Visual Engine server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start IPS Visual Engine server:', err);
  process.exit(1);
});
