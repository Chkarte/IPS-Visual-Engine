import type {
  Project,
  SeoFormatGoalId,
  SeoLanguageId,
  SeoPlatformId,
  SeoPlatformPackage,
} from '../types/project';
import { resolveTechVehicleSonyProductName } from '../data/techVehicleTemplate';

export interface SeoAppToggleRecommendation {
  settingPathEs: string;
  recommendedStateEs: string;
  reasonEs: string;
}

export interface SeoPlatformGuidelineSpec {
  id: SeoPlatformId;
  name: string;
  shortLabel: string;
  primaryRankingFocusEs: string;
  /** Exact top-to-bottom screen name in the Spanish mobile app */
  appScreenNameEs: string;
  titleLabelEs: string;
  titlePlacementEs: string;
  titleIdealMin: number;
  titleIdealMax: number;
  titleHardMax: number;
  hookLabelEs: string;
  hookPlacementEs: string;
  hookIdealMax: number;
  descriptionLabelEs: string;
  descriptionPlacementEs: string;
  aboveTheFoldChars: number;
  descriptionIdealMin: number;
  descriptionIdealMax: number;
  descriptionHardMax: number;
  hashtagMin: number;
  hashtagMax: number;
  /** Whether the platform actually has a dedicated tags input box (YouTube only) */
  hasDedicatedTagsField: boolean;
  tagsCharMax: number | null;
  tagsLabelEs: string;
  tagsPlacementEs: string;
  /** Whether the platform publish screen has a dedicated Alt Text box (TikTok) */
  hasAltTextField: boolean;
  altTextLabelEs: string;
  altTextPlacementEs: string;
  /** Instagram Reels native controls: 🔍 Tema & Renombrar audio */
  hasInstagramTopicsField: boolean;
  hasAudioRenameField: boolean;
  coverTextLabelEs: string;
  coverTextPlacementEs: string;
  pinnedCommentPlacementEs: string;
  appToggleChecklistEs: SeoAppToggleRecommendation[];
  coreRulesEs: string[];
  avoidRulesEs: string[];
}

export const SEO_PLATFORM_ORDER: SeoPlatformId[] = ['youtube', 'tiktok', 'instagram'];

export const SEO_PLATFORM_GUIDELINES: Record<SeoPlatformId, SeoPlatformGuidelineSpec> = {
  youtube: {
    id: 'youtube',
    name: 'YouTube',
    shortLabel: 'YouTube',
    appScreenNameEs: 'Agregar detalles (Subir Short / Video)',
    primaryRankingFocusEs:
      'Búsqueda intencional + CTR en título/miniatura + retención media (AVD).',
    titleLabelEs: 'Agrega un título a tu Short / Video',
    titlePlacementEs: 'YouTube → Agregar detalles → Campo superior «Agrega un título a tu Short»',
    titleIdealMin: 35,
    titleIdealMax: 68,
    titleHardMax: 100,
    hookLabelEs: 'Gancho visual / texto inicial en el video (0–3 s)',
    hookPlacementEs: 'Editor de video (antes de subir) · Opcional si el video es solo atmosférico',
    hookIdealMax: 110,
    descriptionLabelEs: 'Agregar descripción (incluye los hashtags al final)',
    descriptionPlacementEs: 'YouTube → Agregar detalles → Mostrar más → Agregar descripción',
    aboveTheFoldChars: 150,
    descriptionIdealMin: 200,
    descriptionIdealMax: 1800,
    descriptionHardMax: 5000,
    hashtagMin: 3,
    hashtagMax: 5,
    hasDedicatedTagsField: true,
    tagsCharMax: 500,
    tagsLabelEs: 'Etiquetas (Tags)',
    tagsPlacementEs: 'YouTube → Agregar detalles → Mostrar más → Uso de la IA y Etiquetas',
    hasAltTextField: false,
    altTextLabelEs: 'Texto descriptivo',
    altTextPlacementEs: 'No existe campo separado en YouTube móvil',
    hasInstagramTopicsField: false,
    hasAudioRenameField: false,
    coverTextLabelEs: 'Miniatura / Portada (texto breve opcional)',
    coverTextPlacementEs: 'YouTube → Ícono de lápiz sobre la miniatura (o miniatura en YT Studio)',
    pinnedCommentPlacementEs: 'Después de publicar → Abre tu video → Publica este comentario y fíjalo',
    appToggleChecklistEs: [
      {
        settingPathEs: 'Visibilidad',
        recommendedStateEs: 'Público',
        reasonEs: 'Permite indexación inmediata en búsqueda y feed de Shorts.',
      },
      {
        settingPathEs: 'Público',
        recommendedStateEs: 'No es contenido creado para niños',
        reasonEs: 'Mantiene activos comentarios, notificaciones y alcance normal.',
      },
      {
        settingPathEs: 'Mostrar más → Uso de la IA y Etiquetas',
        recommendedStateEs: 'Pegar Etiquetas · Activar IA solo si parece real',
        reasonEs: 'YouTube exige la etiqueta IA solo en escenas fotorrealistas que simulen realidad.',
      },
      {
        settingPathEs: 'Mostrar más → Agregar a playlists',
        recommendedStateEs: 'Añadir a lista temática',
        reasonEs: 'Aumenta tiempo de sesión encadenando tus videos del mismo universo.',
      },
    ],
    coreRulesEs: [
      'Coloca la palabra clave principal en los primeros 45 caracteres del título (ideal 35–68 car., máx. 100).',
      'Pega la descripción y los 3–5 hashtags juntos dentro de «Mostrar más → Agregar descripción».',
      'Usa «Uso de la IA y Etiquetas» para pegar tus etiquetas semánticas sin pasar de 500 caracteres.',
      'Mantén las primeras 2 líneas (150 car.) de la descripción claras y con la palabra clave principal.',
    ],
    avoidRulesEs: [
      'No pegues más de 5 hashtags en la descripción (YouTube ignora todos si superas 15).',
      'No dejes la descripción vacía en Shorts: ayuda a YouTube Search a clasificar el tema.',
    ],
  },
  tiktok: {
    id: 'tiktok',
    name: 'TikTok',
    shortLabel: 'TikTok',
    appScreenNameEs: 'Publicar (pantalla principal + Más opciones)',
    primaryRankingFocusEs:
      'Búsqueda nativa de TikTok (título llamativo + descripción larga + Alt Text + búsqueda visual) y retención.',
    titleLabelEs: 'Agrega un título llamativo',
    titlePlacementEs: 'TikTok → Pantalla Publicar → Campo «Agrega un título llamativo» (debajo de Portada)',
    titleIdealMin: 20,
    titleIdealMax: 58,
    titleHardMax: 90,
    hookLabelEs: 'Texto en pantalla (0–3 s · OCR en el editor)',
    hookPlacementEs: 'Editor de TikTok (antes de llegar a Publicar) · Opcional para frenar scroll',
    hookIdealMax: 85,
    descriptionLabelEs: 'Descripción larga + Hashtags (listo para pegar junto)',
    descriptionPlacementEs:
      'TikTok → Pantalla Publicar → Campo «Una descripción larga permite conseguir 3 veces más visitas…»',
    aboveTheFoldChars: 110,
    descriptionIdealMin: 180,
    descriptionIdealMax: 650,
    descriptionHardMax: 2200,
    hashtagMin: 3,
    hashtagMax: 5,
    hasDedicatedTagsField: false,
    tagsCharMax: null,
    tagsLabelEs: 'Términos de búsqueda (ya integrados en la descripción)',
    tagsPlacementEs: 'TikTok no tiene campo separado de etiquetas: van integrados en la descripción.',
    hasAltTextField: true,
    altTextLabelEs: 'Agrega un texto alternativo (ALT)',
    altTextPlacementEs: 'TikTok → Publicar → Más opciones → Ajustes avanzados → Agrega un texto alternativo',
    hasInstagramTopicsField: false,
    hasAudioRenameField: false,
    coverTextLabelEs: 'Portada (texto opcional en zona central)',
    coverTextPlacementEs: 'TikTok → Publicar → Pulsa «Portada» arriba a la izquierda',
    pinnedCommentPlacementEs: 'Después de publicar → Comenta en tu video y mantén pulsado para fijar',
    appToggleChecklistEs: [
      {
        settingPathEs: 'Más opciones → Permite la búsqueda visual',
        recommendedStateEs: 'Activado (ON)',
        reasonEs: 'Permite que TikTok identifique elementos visuales del video para recomendaciones.',
      },
      {
        settingPathEs: 'Más opciones → Agrega un texto alternativo',
        recommendedStateEs: 'Pegar texto ALT generado',
        reasonEs: 'Aporta contexto semántico directo al buscador de TikTok sin recargar el caption.',
      },
      {
        settingPathEs: 'Más opciones → Permitir comentarios y reutilización',
        recommendedStateEs: 'Activado (ON)',
        reasonEs: 'Favorece interacciones, dúos y mayor distribución orgánica.',
      },
      {
        settingPathEs: 'Más opciones → Contenido generado por IA',
        recommendedStateEs: 'Activar si es fotorrealista',
        reasonEs: 'Evita reducciones de alcance por detección automática sin declarar.',
      },
    ],
    coreRulesEs: [
      'Aprovecha el campo «Agrega un título llamativo» con la palabra clave principal clara.',
      'TikTok premia descripciones ricas y naturales (180–650 car.) con términos de búsqueda reales + 3 a 5 hashtags al final.',
      'Rellena «Más opciones → Agrega un texto alternativo» describiendo lo que se ve en escena.',
      'No existe caja de etiquetas aparte en TikTok: todo el SEO de palabras clave va en Título + Descripción larga + Texto alternativo.',
    ],
    avoidRulesEs: [
      'No uses #fyp, #parati ni #viral: no aportan nicho y desperdician tus 3–5 hashtags útiles.',
      'No dejes la descripción en una sola línea si quieres tráfico por búsqueda en TikTok.',
    ],
  },
  instagram: {
    id: 'instagram',
    name: 'Instagram',
    shortLabel: 'Instagram',
    appScreenNameEs: 'Nuevo reel (pantalla principal + Más opciones)',
    primaryRankingFocusEs:
      'Descripción con gancho en 125 car. + botón 🔍 Tema + nombre del audio + guardados y envíos.',
    titleLabelEs: 'Primera línea gancho (apertura visible antes de «más»)',
    titlePlacementEs: 'Se integra automáticamente como la línea 1 de «Escribe una descripción y agrega hashtags…»',
    titleIdealMin: 20,
    titleIdealMax: 65,
    titleHardMax: 110,
    hookLabelEs: 'Texto en pantalla inicial (0–2 s · en el editor de Reel)',
    hookPlacementEs: 'Editor de Instagram Reels (antes de «Nuevo reel») · Opcional',
    hookIdealMax: 90,
    descriptionLabelEs: 'Escribe una descripción y agrega hashtags… (listo para pegar)',
    descriptionPlacementEs: 'Instagram → Nuevo reel → Campo superior «Escribe una descripción y agrega hashtags…»',
    aboveTheFoldChars: 125,
    descriptionIdealMin: 140,
    descriptionIdealMax: 650,
    descriptionHardMax: 2200,
    hashtagMin: 3,
    hashtagMax: 5,
    hasDedicatedTagsField: false,
    tagsCharMax: null,
    tagsLabelEs: 'Palabras clave integradas en la descripción',
    tagsPlacementEs: 'Instagram Reels no tiene campo separado de etiquetas.',
    hasAltTextField: false,
    altTextLabelEs: 'Texto alternativo',
    altTextPlacementEs: 'Instagram Reels móvil no tiene campo de Alt Text (solo publicaciones de fotos).',
    hasInstagramTopicsField: true,
    hasAudioRenameField: true,
    coverTextLabelEs: 'Editar portada del Reel (texto breve en zona central 4:5)',
    coverTextPlacementEs: 'Instagram → Nuevo reel → Editar portada (mantén texto en el centro)',
    pinnedCommentPlacementEs: 'Después de publicar → Escribe este comentario y desliza para fijarlo',
    appToggleChecklistEs: [
      {
        settingPathEs: 'Nuevo reel → Botón «🔍 Tema»',
        recommendedStateEs: 'Elegir hasta 3 temas sugeridos',
        reasonEs: 'Le indica directamente a Instagram a qué audiencias mostrar primero el Reel.',
      },
      {
        settingPathEs: 'Nuevo reel → Renombrar audio',
        recommendedStateEs: 'Cambiar «Audio original» por el nombre SEO',
        reasonEs: 'Ayuda en búsqueda de audio y posiciona tu marca cuando otros guardan el sonido.',
      },
      {
        settingPathEs: 'Más opciones → Subir con la calidad más alta',
        recommendedStateEs: 'Activado (ON)',
        reasonEs: 'Evita compresión agresiva que reduce retención en videos cinematográficos/Ambiance.',
      },
      {
        settingPathEs: 'Nuevo reel → Agregar etiqueta de IA',
        recommendedStateEs: 'Activar si es video realista generado con IA',
        reasonEs: 'Cumple la política obligatoria de Meta para contenido realista con IA.',
      },
      {
        settingPathEs: 'Más opciones → Permitir descargar tus reels',
        recommendedStateEs: 'Activado (ON)',
        reasonEs: 'Facilita que los usuarios compartan el Reel fuera de Instagram.',
      },
    ],
    coreRulesEs: [
      'En Instagram Reels todo el texto visible va en «Escribe una descripción y agrega hashtags…» — pega el bloque completo (gancho + cuerpo + CTA + 3–5 hashtags).',
      'Los primeros 125 caracteres se muestran antes del corte «más»: ahí debe ir la palabra clave principal y el gancho.',
      'Pulsa el botón «🔍 Tema» debajo de la descripción y selecciona hasta 3 categorías afines.',
      'Pulsa «Renombrar audio» para reemplazar «Audio original» por un título con palabra clave y tu marca.',
    ],
    avoidRulesEs: [
      'No busques campo de Alt Text ni de Tags en Reels: no existen en la app móvil; concentra las palabras clave en la descripción, los 3 Temas y el nombre del audio.',
      'No uses muros de 20–30 hashtags: 3 a 5 hashtags precisos rinden mejor.',
    ],
  },
};

export interface SeoComplianceCheck {
  id: string;
  status: 'ok' | 'warning';
  labelEs: string;
  detailEs: string;
  metricText: string;
}

export function normalizeHashtag(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/^#+/, '')
    .replace(/[^\p{L}\p{N}_]/gu, '');
  return cleaned ? `#${cleaned}` : '';
}

/**
 * Mandatory SEO hashtags for Hi-Tech Sony (`tech_vehicle`) projects:
 * Always includes `#sony` and `#<nombredelproducto>` derived from the canonical Sony product name (= project.name).
 */
export function getMandatoryProjectHashtags(
  project?: Pick<Project, 'name' | 'productionType'> | null
): string[] {
  if (!project || project.productionType !== 'tech_vehicle') return [];
  const mandatory: string[] = ['#sony'];
  const canonicalProduct = resolveTechVehicleSonyProductName(project.name);
  const withoutLeadingSony = canonicalProduct.replace(/^sony[\s\-_]+/i, '').trim();
  const productTag = normalizeHashtag(withoutLeadingSony || canonicalProduct).toLowerCase();
  if (productTag && productTag !== '#sony') {
    mandatory.push(productTag);
  }
  return mandatory;
}

/**
 * Guarantees mandatory project hashtags (e.g. `#sony` and `#<product>` for Hi-Tech Sony)
 * are always present and deduplicated while respecting the platform's max hashtag cap.
 */
export function enforceMandatoryProjectHashtags(
  project: Pick<Project, 'name' | 'productionType'> | null | undefined,
  platform: SeoPlatformId,
  hashtags: string[]
): string[] {
  const maxCount = SEO_PLATFORM_GUIDELINES[platform].hashtagMax;
  const mandatory = getMandatoryProjectHashtags(project);
  const seen = new Set<string>();
  const result: string[] = [];

  for (const tag of mandatory) {
    const norm = normalizeHashtag(tag);
    if (!norm) continue;
    const key = norm.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(norm);
    }
  }

  for (const raw of hashtags) {
    if (result.length >= maxCount) break;
    const norm = normalizeHashtag(raw);
    if (!norm) continue;
    const key = norm.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(norm);
    }
  }

  return result.slice(0, maxCount);
}

export function parseHashtagInput(raw: string): string[] {
  const tokens = raw
    .split(/[\s,;]+/)
    .map((t) => normalizeHashtag(t))
    .filter(Boolean);
  return Array.from(new Set(tokens));
}

export function parseTagInput(raw: string): string[] {
  const tokens = raw
    .split(/[,\n;]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  return Array.from(new Set(tokens));
}

/**
 * Returns the exact text ready to paste into the platform's Description / Caption box,
 * combining the body text and hashtags (and opening line for Instagram Reels if not already included).
 */
export function buildReadyToPasteDescription(
  pkg: SeoPlatformPackage,
  project?: Pick<Project, 'name' | 'productionType'> | null
): string {
  const effectiveHashtags = project
    ? enforceMandatoryProjectHashtags(project, pkg.platform, pkg.hashtags)
    : pkg.hashtags.map((h) => normalizeHashtag(h)).filter(Boolean);
  const hashtagsLine = effectiveHashtags.join(' ');

  let body = pkg.descriptionOrCaption.trim();

  // For Instagram Reels there is no separate title input: prepend selectedTitle if not already present at start
  if (pkg.platform === 'instagram' && pkg.selectedTitle.trim()) {
    const normTitle = normalizeForMatch(pkg.selectedTitle);
    const normStart = normalizeForMatch(body.slice(0, Math.max(120, pkg.selectedTitle.length + 25)));
    if (normTitle && !normStart.includes(normTitle)) {
      body = `${pkg.selectedTitle.trim()}\n\n${body}`;
    }
  }

  if (!hashtagsLine) return body;

  // Avoid duplicating hashtags if user already pasted them inside descriptionOrCaption
  const existingHashtags = new Set(
    (body.match(/#[\p{L}\p{N}_]+/gu) || []).map((h) => h.toLowerCase())
  );
  const missingHashtags = effectiveHashtags.filter((h) => h && !existingHashtags.has(h.toLowerCase()));

  if (missingHashtags.length === 0) return body;
  return body ? `${body}\n\n${missingHashtags.join(' ')}` : missingHashtags.join(' ');
}

export function resolveEffectiveSeoFormat(
  platform: SeoPlatformId,
  project: Project,
  formatGoal: SeoFormatGoalId = 'auto'
): 'short' | 'long' | 'reel' {
  if (platform === 'instagram') return 'reel';
  if (platform === 'tiktok') return 'short';

  // YouTube
  if (formatGoal === 'short_vertical') return 'short';
  if (formatGoal === 'long_landscape' || formatGoal === 'ambiance_loop') return 'long';

  const totalDuration = project.scenes.reduce(
    (sum, s) => sum + (Number(s.durationSeconds) || 0),
    0
  );
  const firstAspect = project.scenes[0]?.aspectRatio || '9:16';
  const isVertical = firstAspect === '9:16' || firstAspect === '4:5';
  if (project.productionType === 'ambiance' && !isVertical) {
    return 'long';
  }
  if (isVertical && totalDuration > 0 && totalDuration <= 180) {
    return 'short';
  }
  return totalDuration > 180 || !isVertical ? 'long' : 'short';
}

function normalizeForMatch(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function containsKeywordLoose(haystack: string, keyword: string): boolean {
  const normKey = normalizeForMatch(keyword);
  if (!normKey) return false;
  const normHaystack = normalizeForMatch(haystack);
  if (normHaystack.includes(normKey)) return true;

  const words = normKey.split(' ').filter((w) => w.length > 2);
  if (words.length <= 1) return false;
  const hits = words.filter((w) => normHaystack.includes(w)).length;
  return hits / words.length >= 0.75;
}

export function evaluateSeoPackageCompliance(
  pkg: SeoPlatformPackage,
  project?: Pick<Project, 'name' | 'productionType'> | null
): SeoComplianceCheck[] {
  const spec = SEO_PLATFORM_GUIDELINES[pkg.platform];
  const checks: SeoComplianceCheck[] = [];

  const titleLen = pkg.selectedTitle.trim().length;
  const titleWithinIdeal = titleLen >= spec.titleIdealMin && titleLen <= spec.titleIdealMax;
  const titleOverHard = titleLen > spec.titleHardMax;
  checks.push({
    id: 'title_length',
    status: titleWithinIdeal ? 'ok' : 'warning',
    labelEs:
      pkg.platform === 'youtube'
        ? 'Longitud del título'
        : pkg.platform === 'tiktok'
        ? 'Título llamativo'
        : 'Primera línea gancho',
    detailEs: titleOverHard
      ? `Supera el máximo recomendado (${spec.titleHardMax} car.) y se recortará.`
      : titleLen < spec.titleIdealMin
      ? `Muy corto para capturar búsqueda (ideal ${spec.titleIdealMin}–${spec.titleIdealMax} car.).`
      : titleLen > spec.titleIdealMax
      ? `Puede cortarse en móvil; ideal hasta ${spec.titleIdealMax} car.`
      : `Visible completo en móvil y resultados de búsqueda.`,
    metricText: `${titleLen} / ${spec.titleIdealMax} car.`,
  });

  const primaryKw = pkg.primaryKeyword.trim();
  const readyDesc = buildReadyToPasteDescription(pkg, project);
  const kwInTitle = containsKeywordLoose(pkg.selectedTitle, primaryKw);
  const openingSnippet = readyDesc.slice(0, spec.aboveTheFoldChars + 35);
  const kwInOpening = containsKeywordLoose(openingSnippet, primaryKw);
  checks.push({
    id: 'primary_keyword_alignment',
    status: primaryKw && kwInTitle && kwInOpening ? 'ok' : 'warning',
    labelEs: 'Palabra clave principal',
    detailEs: !primaryKw
      ? 'Define una palabra clave principal.'
      : kwInTitle && kwInOpening
      ? 'Alineada en título/apertura y primeros caracteres visibles.'
      : !kwInTitle
      ? 'Incluye la palabra clave principal en el título o primera línea.'
      : `Incluye la palabra clave dentro de los primeros ${spec.aboveTheFoldChars} caracteres visibles.`,
    metricText: kwInTitle && kwInOpening ? 'Alineada' : kwInTitle ? 'Solo título' : kwInOpening ? 'Solo descripción' : 'Ausente',
  });

  const descLen = readyDesc.length;
  const descOverHard = descLen > spec.descriptionHardMax;
  const descOk = descLen >= spec.descriptionIdealMin && !descOverHard;
  checks.push({
    id: 'description_depth',
    status: descOk ? 'ok' : 'warning',
    labelEs: pkg.platform === 'tiktok' ? 'Descripción larga TikTok' : 'Descripción lista para pegar',
    detailEs: descOverHard
      ? `Excede el límite máximo de ${spec.name} (${spec.descriptionHardMax} car.).`
      : descLen < spec.descriptionIdealMin
      ? `Añade más contexto natural de búsqueda (ideal ≥ ${spec.descriptionIdealMin} car.).`
      : `Extensión óptima con contexto de búsqueda y hashtags al final.`,
    metricText: `${descLen} / ${spec.descriptionHardMax} car.`,
  });

  const cleanHashtags = pkg.hashtags.map((h) => normalizeHashtag(h)).filter(Boolean);
  const cleanHashtagsLower = new Set(cleanHashtags.map((h) => h.toLowerCase()));
  const mandatoryHashtags = getMandatoryProjectHashtags(project);
  const missingMandatory = mandatoryHashtags.filter((m) => !cleanHashtagsLower.has(m.toLowerCase()));
  const genericSpam = cleanHashtags.filter((h) =>
    /^#(fyp|foryou|foryoupage|parati|viral|trending|explore|reelsviral)$/i.test(h)
  );
  const hashtagsCountOk =
    cleanHashtags.length >= spec.hashtagMin &&
    cleanHashtags.length <= spec.hashtagMax &&
    genericSpam.length === 0 &&
    missingMandatory.length === 0;
  checks.push({
    id: 'hashtags_discipline',
    status: hashtagsCountOk ? 'ok' : 'warning',
    labelEs: 'Hashtags estratégicos',
    detailEs:
      missingMandatory.length > 0
        ? `Faltan hashtags obligatorios de Hi-Tech Sony: ${missingMandatory.join(' ')}.`
        : genericSpam.length > 0
        ? `Quita hashtags genéricos (${genericSpam.join(', ')}) y usa términos de nicho.`
        : cleanHashtags.length < spec.hashtagMin
        ? `Agrega al menos ${spec.hashtagMin} hashtags relevantes.`
        : cleanHashtags.length > spec.hashtagMax
        ? `Reduce a ${spec.hashtagMin}–${spec.hashtagMax} hashtags precisos.`
        : mandatoryHashtags.length > 0
        ? `Incluye ${mandatoryHashtags.join(' y ')} dentro del rango ideal (${spec.hashtagMin}–${spec.hashtagMax}).`
        : `Cantidad ideal (${spec.hashtagMin}–${spec.hashtagMax}) sin relleno genérico.`,
    metricText: `${cleanHashtags.length} / ${spec.hashtagMin}–${spec.hashtagMax}`,
  });

  // Platform-specific real field check!
  if (spec.hasDedicatedTagsField && spec.tagsCharMax !== null) {
    const joinedTagsLen = pkg.tags.join(', ').length;
    const tagsOk = pkg.tags.length >= 5 && joinedTagsLen <= spec.tagsCharMax;
    checks.push({
      id: 'youtube_tags_budget',
      status: tagsOk ? 'ok' : 'warning',
      labelEs: 'Etiquetas (Uso de la IA y Etiquetas)',
      detailEs:
        joinedTagsLen > spec.tagsCharMax
          ? `Supera el límite de ${spec.tagsCharMax} caracteres de YouTube.`
          : pkg.tags.length < 5
          ? 'Añade al menos 5–12 etiquetas semánticas para YouTube.'
          : 'Listas para pegar dentro del límite de 500 caracteres.',
      metricText: `${joinedTagsLen} / ${spec.tagsCharMax} car.`,
    });
  } else if (spec.hasAltTextField) {
    const altLen = pkg.altTextOrAccessibility.trim().length;
    checks.push({
      id: 'alt_text_indexing',
      status: altLen >= 35 ? 'ok' : 'warning',
      labelEs: 'Texto alternativo (Más opciones → ALT)',
      detailEs:
        altLen >= 35
          ? 'Listo para pegar en «Más opciones → Agrega un texto alternativo».'
          : 'Describe escena y estética en 1–2 frases para mejorar búsqueda visual en TikTok.',
      metricText: `${altLen} car.`,
    });
  } else if (spec.hasInstagramTopicsField) {
    const topicsCount = (pkg.instagramTopics || []).filter((t) => t.trim()).length;
    const audioLen = (pkg.audioTitle || '').trim().length;
    checks.push({
      id: 'instagram_topics_and_audio',
      status: topicsCount >= 2 && topicsCount <= 3 && audioLen >= 6 ? 'ok' : 'warning',
      labelEs: 'Botón «🔍 Tema» y «Renombrar audio»',
      detailEs:
        topicsCount >= 2 && audioLen >= 6
          ? `${topicsCount} temas listos y nombre SEO para «Renombrar audio».`
          : topicsCount < 2
          ? 'Define 2–3 categorías para el botón «🔍 Tema» en Nuevo reel.'
          : 'Añade un nombre breve con palabra clave para «Renombrar audio».',
      metricText: `${topicsCount}/3 temas`,
    });
  }

  return checks;
}

export function formatLanguageLabelEs(lang: SeoLanguageId): string {
  switch (lang) {
    case 'es':
      return 'Español';
    case 'en':
      return 'Inglés';
    case 'bilingual':
      return 'Bilingüe (ES + EN)';
  }
}

export function formatFullSeoCopyText(pkg: SeoPlatformPackage): string {
  const spec = SEO_PLATFORM_GUIDELINES[pkg.platform];
  const readyDesc = buildReadyToPasteDescription(pkg);
  const tagsLine = pkg.tags.map((t) => t.trim()).filter(Boolean).join(', ');

  const sections: string[] = [
    `=== GUÍA DE PUBLICACIÓN SEO · ${spec.name.toUpperCase()} ===`,
    '',
  ];

  if (pkg.platform === 'youtube') {
    sections.push(
      `1) AGREGA UN TÍTULO A TU SHORT / VIDEO`,
      pkg.selectedTitle.trim(),
      '',
      `2) MOSTRAR MÁS → AGREGAR DESCRIPCIÓN (pegar completo con hashtags)`,
      readyDesc,
      ''
    );
    if (tagsLine) {
      sections.push(`3) MOSTRAR MÁS → USO DE LA IA Y ETIQUETAS → ETIQUETAS`, tagsLine, '');
    }
    if (pkg.thumbnailOrCoverText.trim()) {
      sections.push(`4) MINIATURA / PORTADA`, pkg.thumbnailOrCoverText.trim(), '');
    }
    if (pkg.pinnedCommentOrCta.trim()) {
      sections.push(`5) COMENTARIO FIJADO (al publicar)`, pkg.pinnedCommentOrCta.trim());
    }
  } else if (pkg.platform === 'tiktok') {
    sections.push(
      `1) AGREGA UN TÍTULO LLAMATIVO`,
      pkg.selectedTitle.trim(),
      '',
      `2) DESCRIPCIÓN LARGA + HASHTAGS (pegar debajo del título)`,
      readyDesc,
      ''
    );
    if (pkg.altTextOrAccessibility.trim()) {
      sections.push(
        `3) MÁS OPCIONES → AGREGA UN TEXTO ALTERNATIVO (ALT)`,
        pkg.altTextOrAccessibility.trim(),
        ''
      );
    }
    if (pkg.thumbnailOrCoverText.trim()) {
      sections.push(`4) PORTADA (arriba izquierda)`, pkg.thumbnailOrCoverText.trim(), '');
    }
    if (pkg.hookText.trim()) {
      sections.push(`5) TEXTO EN PANTALLA 0–3 s (opcional en editor)`, pkg.hookText.trim(), '');
    }
    if (pkg.pinnedCommentOrCta.trim()) {
      sections.push(`6) COMENTARIO FIJADO (al publicar)`, pkg.pinnedCommentOrCta.trim());
    }
  } else {
    // Instagram Reels
    sections.push(
      `1) ESCRIBE UNA DESCRIPCIÓN Y AGREGA HASHTAGS… (pegar completo)`,
      readyDesc,
      ''
    );
    const topics = (pkg.instagramTopics || []).filter(Boolean);
    if (topics.length > 0) {
      sections.push(`2) BOTÓN «🔍 TEMA» (seleccionar hasta 3)`, topics.join(' · '), '');
    }
    if (pkg.audioTitle?.trim()) {
      sections.push(`3) RENOMBRAR AUDIO (donde dice «Audio original»)`, pkg.audioTitle.trim(), '');
    }
    if (pkg.thumbnailOrCoverText.trim()) {
      sections.push(`4) EDITAR PORTADA DEL REEL`, pkg.thumbnailOrCoverText.trim(), '');
    }
    if (pkg.pinnedCommentOrCta.trim()) {
      sections.push(`5) COMENTARIO FIJADO (al publicar)`, pkg.pinnedCommentOrCta.trim());
    }
  }

  return sections.join('\n').trim();
}
