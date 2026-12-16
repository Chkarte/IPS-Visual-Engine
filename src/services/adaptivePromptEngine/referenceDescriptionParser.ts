import { ResolvedFramingDefinition } from '../../data/catalogs';
import {
  ReferenceSourceFramingTag,
  SceneReferenceControl,
  SceneReferenceRole,
  VisualReference,
} from '../../types/project';
import {
  CompiledReferenceDescription,
  ParsedReferenceDescription,
  ReferenceDescriptionBucketKey,
  SceneVisibilityProfile,
} from './types';

const COMPOSITION_RESTRICTION_RX =
  /\b(wide\s+shot|close[\s-]?up|full\s+body|three[\s-]?quarter\s+shot|portrait\s+crop|centered\s+composition|turnaround|front\s+view\s+only|white\s+background|plain\s+studio\s+backdrop|fondo\s+blanco|encuadre|plano\s+general|plano\s+medio|primer\s+plano)\b/i;

const ENVIRONMENT_RX =
  /\b(hangar|corridor|street|forest|mountain|moon|lunar|desert|room|interior|architecture|wall|floor|ceiling|sky|landscape|horizon|studio\s+floor|concrete|pavement|bosque|paisaje|arquitectura|pared|suelo|techo|entorno)\b/i;

const STYLE_RX =
  /\b(photorealistic|cinematic|editorial|analog|35mm|film\s+grain|palette|grading|lighting|chiaroscuro|minimalist|industrial\s+design|Sony|fotorrealista|cinematogr[aá]fico|iluminaci[oó]n|est[eé]tica)\b/i;

const MATERIALS_RX =
  /\b(matte|metallic|brushed|anodized|aluminum|titanium|carbon|ceramic|glass|fabric|leather|rubber|polymer|textured|weathered|surface|finish|material|textura|acabado|aluminio|carbono|cer[aá]mica)\b/i;

const MORPHOLOGY_RX =
  /\b(silhouette|proportion|chassis|frame|bodywork|wheelbase|suspension|fork|visor|helmet|anatomy|posture|symmetry|geometry|form\s+factor|silueta|proporci[oó]n|geometr[ií]a|chasis|carrocer[ií]a)\b/i;

const IDENTITY_RX =
  /\b(logo|badge|emblem|insignia|marking|model\s+name|serial|headlight|taillight|face|scar|eye|mask|hair|signature|unique|SONY|identidad|emblema|rostro|m[aá]scara|faro)\b/i;

export function detectReferenceSourceFramingFromMetadata(
  ref: VisualReference,
  control?: SceneReferenceControl
): ReferenceSourceFramingTag {
  if (ref.sourceFramingTag && ref.sourceFramingTag !== 'unspecified') {
    return ref.sourceFramingTag;
  }

  const hay = `${ref.name ?? ''} ${ref.fileName ?? ''} ${ref.description ?? ''} ${
    control?.instructions ?? ''
  }`.toLowerCase();

  if (/\b(turnaround|sheet|orthographic|multi[\s-]?view|model\s+sheet|hoja\s+de\s+modelo)\b/i.test(hay)) {
    return 'turnaround';
  }
  if (/\b(extreme\s+close|macro|ecu|detalle\s+macro|micro[\s-]?detail)\b/i.test(hay)) {
    return 'extreme_close_up';
  }
  if (/\b(close[\s-]?up|portrait|headshot|face|primer\s+plano|rostro)\b/i.test(hay)) {
    return 'close_up';
  }
  if (/\b(bust|shoulders|upper\s+chest|mcu|plano\s+medio\s+corto)\b/i.test(hay)) {
    return 'medium_close_up';
  }
  if (/\b(medium\s+shot|waist\s+up|plano\s+medio|half\s+body)\b/i.test(hay)) {
    return 'medium_shot';
  }
  if (/\b(wide\s+shot|establishing|environment|landscape|hangar|panorama|plano\s+general)\b/i.test(hay)) {
    return 'wide_shot';
  }
  if (/\b(full\s+body|full\s+view|entire\s+vehicle|hero\s+profile|three[\s-]?quarter\s+view|cuerpo\s+completo)\b/i.test(hay)) {
    return 'full_body';
  }
  return 'unspecified';
}

export function parseReferenceDescription(
  rawDescription: string,
  ref: VisualReference,
  control?: SceneReferenceControl
): ParsedReferenceDescription {
  const identity: string[] = [];
  const morphology: string[] = [];
  const materials: string[] = [];
  const compositionRestrictions: string[] = [];
  const environment: string[] = [];
  const style: string[] = [];

  const clauses = (rawDescription ?? '')
    .split(/(?<=[.;])\s+/)
    .map((c) => c.trim())
    .filter(Boolean);

  for (const clause of clauses) {
    if (COMPOSITION_RESTRICTION_RX.test(clause)) {
      compositionRestrictions.push(clause);
    }
    if (IDENTITY_RX.test(clause)) {
      identity.push(clause);
    } else if (MORPHOLOGY_RX.test(clause)) {
      morphology.push(clause);
    } else if (MATERIALS_RX.test(clause)) {
      materials.push(clause);
    } else if (ENVIRONMENT_RX.test(clause)) {
      environment.push(clause);
    } else if (STYLE_RX.test(clause)) {
      style.push(clause);
    } else {
      identity.push(clause);
    }
  }

  return {
    rawDescription: rawDescription ?? '',
    identity,
    morphology,
    materials,
    compositionRestrictions,
    environment,
    style,
    detectedSourceFraming: detectReferenceSourceFramingFromMetadata(ref, control),
    hasIndividualContinuityDetail: identity.length > 0 || morphology.length > 0 || materials.length > 0,
  };
}

const ROLE_ALLOWED_BUCKETS: Record<SceneReferenceRole, ReferenceDescriptionBucketKey[]> = {
  aesthetic: ['style', 'materials'],
  character_identity: ['identity', 'morphology', 'materials'],
  character_design_language: ['morphology', 'materials', 'style'],
  mask_object_design: ['identity', 'morphology', 'materials'],
  costume_accessories: ['materials', 'morphology', 'identity'],
  materials_textures: ['materials', 'style'],
  architectural: ['environment', 'materials', 'style'],
  lighting_atmosphere: ['style', 'environment'],
  lighting: ['style', 'environment'],
  atmosphere: ['style', 'environment'],
  color_palette: ['style', 'materials'],
  composition_framing: ['compositionRestrictions', 'environment', 'style'],
  composition: ['compositionRestrictions', 'environment', 'style'],
  framing: ['compositionRestrictions', 'environment', 'style'],
  pose: ['morphology', 'identity'],
  visual_continuity: ['identity', 'morphology', 'materials', 'environment', 'style'],
  custom: ['identity', 'morphology', 'materials', 'environment', 'style'],
};

export function compileRoleRelevantReferenceDescription(
  ref: VisualReference,
  control: SceneReferenceControl,
  framingSpec: ResolvedFramingDefinition,
  _visibility: SceneVisibilityProfile | undefined,
  normalizedRawDescription: string,
  _sceneContextText?: string
): CompiledReferenceDescription {
  const parsed = parseReferenceDescription(normalizedRawDescription, ref, control);
  const allowedBuckets = ROLE_ALLOWED_BUCKETS[control.role] ?? ['identity', 'morphology', 'materials'];
  const allBuckets: ReferenceDescriptionBucketKey[] = [
    'identity',
    'morphology',
    'materials',
    'compositionRestrictions',
    'environment',
    'style',
  ];

  const includedBuckets: ReferenceDescriptionBucketKey[] = [];
  const excludedBuckets: ReferenceDescriptionBucketKey[] = [];
  const includedClauses: string[] = [];
  const excludedCompositionClauses: string[] = [];
  const conflictNotesEs: string[] = [];

  const isCompRole =
    control.role === 'composition' ||
    control.role === 'composition_framing' ||
    control.role === 'framing';

  for (const bucket of allBuckets) {
    const items = parsed[bucket];
    if (items.length === 0) continue;

    if (bucket === 'compositionRestrictions' && framingSpec.enabled && !isCompRole) {
      excludedBuckets.push(bucket);
      excludedCompositionClauses.push(...items);
      conflictNotesEs.push(
        `Se omitieron cláusulas de encuadre originales de "${ref.name}" para proteger el Bloqueo de encuadre (${framingSpec.shotCode}).`
      );
      continue;
    }

    if (allowedBuckets.includes(bucket)) {
      includedBuckets.push(bucket);
      for (const item of items) {
        if (!includedClauses.includes(item)) includedClauses.push(item);
      }
    } else {
      excludedBuckets.push(bucket);
      if (bucket === 'compositionRestrictions') {
        excludedCompositionClauses.push(...items);
      }
    }
  }

  const injectedText = includedClauses.join(' ').trim();
  const compactInjectedText = includedClauses.slice(0, 2).join(' ').trim();

  return {
    parsed,
    injectedText,
    compactInjectedText,
    includedBuckets,
    excludedBuckets,
    excludedCompositionClauses,
    conflictNotesEs,
  };
}
