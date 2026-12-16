import { ColorSwatch, VisualDnaFieldKey } from '../../types/project';
import { normalizeToEnglish } from './languageNormalizer';
import {
  CoordinatedConstraintClause,
  parseCoordinatedConstraintClauses,
} from './semanticSafety';
import {
  CompressionOperation,
  LanguageNormalizationMapping,
  LanguageNormalizationWarning,
  SceneVisibilityProfile,
} from './types';

export { parseCoordinatedConstraintClauses };
export type { CoordinatedConstraintClause };

export const OPTICAL_TREATMENT_PRIORITY_PATTERN =
  /\b(35mm|50mm|85mm|24mm|100mm|anamorphic|macro|telephoto|wide[\s-]?angle|depth\s+of\s+field|bokeh|film\s+grain|color\s+grading|halation|vignette|contrast|saturation|lens\s+flare|optical|focal\s+length|f\/\d(?:\.\d)?|iso\s*\d+|RAW\s+photo|editorial\s+photography|medium\s+format|Kodak|Fujifilm|cinema\s+lens)\b/i;

const NEGATIVE_POLARITY_RX =
  /^(?:strictly\s+)?(?:no|never|avoid|without|zero|do\s+not|don't|dont|exclude|forbid|prohibit|sin|nunca|evitar|ning[uú]n|cero)\b|\b(?:must\s+not|should\s+not|cannot|never\s+show|strictly\s+excluded|strictly\s+prohibited)\b/i;

const OPTIONALITY_RX =
  /\b(?:optional|optionally|if\s+needed|if\s+appropriate|if\s+visible|when\s+visible|when\s+applicable|can\s+include|may\s+include|subtle\s+optional|opcional|opcionalmente|si\s+es\s+visible|cuando\s+aplique)\b/i;

const LOWER_BODY_RX =
  /\b(boots?|shoes?|footwear|ankles?|feet|trousers?|pants|legs?|knees?|hem\s+of|full[\s-]?length\s+robe|skirt\s+hem|lower\s+body|botas?|zapatos?|piernas?|pies|pantalones?)\b/i;

const FULL_BODY_ARCHITECTURE_RX =
  /\b(distant\s+skyline|horizon\s+buildings?|city\s+blocks?|vast\s+courtyard|entire\s+cathedral\s+exterior|distant\s+mountains?|far\s+background\s+structures?)\b/i;

const IDENTITY_PROTECTED_RX =
  /\b(mask|helmet|visor|crest|emblem|logo|badge|insignia|scar|eye|eyes|cloak|hood|collar|armor|chassis|bodywork|headlight|taillight|suspension|exhaust|wheel|monocoque|livery|markings|silhouette|SONY|metallic|matte|carbon|titanium|ceramic)\b/i;

export function detectClausePolarity(clause: string): 'positive' | 'negative' {
  const clean = clause.trim();
  if (!clean) return 'positive';
  return NEGATIVE_POLARITY_RX.test(clean) ? 'negative' : 'positive';
}

export function isOptionalityClause(clause: string): boolean {
  return OPTIONALITY_RX.test(clause.trim());
}

export function truncateExcerpt(text: string, maxLen = 140): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trimEnd()}…`;
}

export function joinSentencesCleanly(sentences: string[]): string {
  const cleaned = sentences
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .map((s) => (/[.!?]$/.test(s) ? s : `${s}.`));
  return cleaned.join(' ');
}

export function filterClausesByVisibility(
  rawText: string,
  fieldKey: VisualDnaFieldKey,
  visibility: SceneVisibilityProfile,
  options?: { preserveRestrictions?: boolean }
): { keptText: string; removedClauses: string[] } {
  const clean = (rawText ?? '').trim();
  if (!clean) return { keptText: '', removedClauses: [] };

  if (options?.preserveRestrictions || fieldKey === 'visualRestrictions') {
    return { keptText: clean, removedClauses: [] };
  }

  const clauses = clean
    .split(/(?<=[.;])\s+/)
    .map((c) => c.trim())
    .filter(Boolean);

  if (clauses.length === 0) return { keptText: clean, removedClauses: [] };

  const kept: string[] = [];
  const removed: string[] = [];

  for (const clause of clauses) {
    // Never strip explicit negative rules or optical specs
    if (detectClausePolarity(clause) === 'negative' || OPTICAL_TREATMENT_PRIORITY_PATTERN.test(clause)) {
      kept.push(clause);
      continue;
    }

    // In tight / extreme tight framing without full body, filter lower-body clothing/footwear details
    if (
      !visibility.fullBodyVisible &&
      (visibility.shotTightness === 'tight' || visibility.shotTightness === 'extreme_tight') &&
      LOWER_BODY_RX.test(clause) &&
      !IDENTITY_PROTECTED_RX.test(clause)
    ) {
      removed.push(clause);
      continue;
    }

    // In no-background extreme closeups, filter distant background architecture clauses
    if (
      visibility.environmentVisible === 'none' &&
      !visibility.architectureVisible &&
      FULL_BODY_ARCHITECTURE_RX.test(clause)
    ) {
      removed.push(clause);
      continue;
    }

    kept.push(clause);
  }

  return {
    keptText: kept.join(' ').trim(),
    removedClauses: removed,
  };
}

export function summarizeAttributeText(
  text: string,
  options?: {
    maxClauses?: number;
    maxChars?: number;
    protectIdentityClauses?: boolean;
    protectStylePillars?: boolean;
  }
): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return '';

  const maxClauses = options?.maxClauses ?? 5;
  const maxChars = options?.maxChars ?? 360;
  const protectIdentity = Boolean(options?.protectIdentityClauses || options?.protectStylePillars);

  if (clean.length <= maxChars) return clean;

  const clauses = clean
    .split(/(?<=[.;])\s+|,\s+(?=[A-Z0-9])/)
    .map((c) => c.trim())
    .filter(Boolean);

  if (clauses.length <= 1) {
    return clean;
  }

  const selected: string[] = [];
  const seen = new Set<string>();
  let totalLen = 0;

  // Priority pass: protected identity, negative, or optical clauses
  for (const clause of clauses) {
    const isProtected =
      (protectIdentity && IDENTITY_PROTECTED_RX.test(clause)) ||
      detectClausePolarity(clause) === 'negative' ||
      OPTICAL_TREATMENT_PRIORITY_PATTERN.test(clause);
    if (!isProtected) continue;
    const key = clause.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (seen.has(key)) continue;
    seen.add(key);
    selected.push(clause);
    totalLen += clause.length + 2;
  }

  // Secondary pass: fill remaining budget in original order
  for (const clause of clauses) {
    if (selected.length >= maxClauses && totalLen >= maxChars) break;
    const key = clause.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (seen.has(key)) continue;
    if (selected.length >= maxClauses) break;
    if (totalLen + clause.length > maxChars && selected.length >= 2) continue;
    seen.add(key);
    selected.push(clause);
    totalLen += clause.length + 2;
  }

  return joinSentencesCleanly(selected.length > 0 ? selected : clauses.slice(0, maxClauses));
}

export function mergeAttributeClauses(
  items: { key: VisualDnaFieldKey; text: string }[],
  maxClauses = 6,
  maxChars = 460
): string {
  const seen = new Set<string>();
  const merged: string[] = [];

  for (const item of items) {
    const parts = item.text
      .split(/(?<=[.;])\s+/)
      .map((p) => p.replace(/\.+$/, '').trim())
      .filter(Boolean);
    for (const part of parts) {
      const norm = part.toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
      if (!norm || seen.has(norm)) continue;
      seen.add(norm);
      merged.push(part);
    }
  }

  const combined = joinSentencesCleanly(merged);
  if (combined.length <= maxChars && merged.length <= maxClauses) {
    return combined;
  }
  return summarizeAttributeText(combined, {
    maxClauses,
    maxChars,
    protectIdentityClauses: true,
  });
}

export function mergeDistinctTreatmentAttributes(
  items: { key: VisualDnaFieldKey; text: string }[],
  isCompact: boolean
): string {
  const seen = new Set<string>();
  const parts: string[] = [];

  for (const item of items) {
    const cleaned = item.text.replace(/\s+/g, ' ').replace(/\.+$/, '').trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (seen.has(key)) continue;
    seen.add(key);
    parts.push(isCompact && cleaned.length > 150 ? summarizeAttributeText(cleaned, { maxClauses: 2, maxChars: 150 }) : cleaned);
  }

  return joinSentencesCleanly(parts);
}

export interface CompressedPaletteResult {
  formattedText: string;
  includedSwatches: ColorSwatch[];
  excludedSwatches: ColorSwatch[];
  operation: CompressionOperation;
  reasonEs: string;
  normalizationMappings: LanguageNormalizationMapping[];
  normalizationWarnings: LanguageNormalizationWarning[];
}

export function compressColorPalette(
  swatches: ColorSwatch[],
  visibility: SceneVisibilityProfile,
  sceneCombinedText: string,
  mode: 'compact' | 'balanced' | 'full_dna',
  locked: boolean
): CompressedPaletteResult {
  const normalizationMappings: LanguageNormalizationMapping[] = [];
  const normalizationWarnings: LanguageNormalizationWarning[] = [];

  if (!swatches || swatches.length === 0) {
    return {
      formattedText: '',
      includedSwatches: [],
      excludedSwatches: [],
      operation: 'exclude',
      reasonEs: 'No hay muestras cromáticas definidas en el ADN visual.',
      normalizationMappings,
      normalizationWarnings,
    };
  }

  const sceneLower = sceneCombinedText.toLowerCase();
  const limit = mode === 'compact' && !locked ? Math.min(4, swatches.length) : swatches.length;

  // Score swatches by explicit mention in scene or role importance
  const scored = swatches.map((swatch, idx) => {
    const nameLower = (swatch.name || '').toLowerCase();
    const roleLower = (swatch.role || '').toLowerCase();
    let score = swatches.length - idx;
    if (nameLower && sceneLower.includes(nameLower)) score += 10;
    if (roleLower && sceneLower.includes(roleLower)) score += 6;
    if (/\b(primary|dominant|hero|principal|base)\b/i.test(roleLower)) score += 5;
    if (/\b(background|sky|distant)\b/i.test(roleLower) && visibility.environmentVisible === 'none') {
      score -= 8;
    }
    return { swatch, score, idx };
  });

  scored.sort((a, b) => b.score - a.score || a.idx - b.idx);

  const includedSwatches = scored.slice(0, limit).map((s) => s.swatch);
  const excludedSwatches = scored.slice(limit).map((s) => s.swatch);

  const formattedEntries = includedSwatches.map((s) => {
    const normName = normalizeToEnglish(s.name || s.hex, 'Paleta de color');
    normalizationMappings.push(...normName.mappings);
    if (normName.warning) normalizationWarnings.push(normName.warning);

    const normRole = s.role ? normalizeToEnglish(s.role, 'Rol de paleta') : null;
    if (normRole) {
      normalizationMappings.push(...normRole.mappings);
      if (normRole.warning) normalizationWarnings.push(normRole.warning);
    }

    const label = normName.normalizedText || s.hex.toUpperCase();
    const hexPart = visibility.explicitHexRequired ? ` (${s.hex.toUpperCase()})` : '';
    const rolePart = normRole?.normalizedText ? ` — ${normRole.normalizedText}` : '';
    return `${label}${hexPart}${rolePart}`;
  });

  const formattedText = formattedEntries.join(', ');
  const operation: CompressionOperation = excludedSwatches.length > 0 ? 'summarize' : 'preserve';

  return {
    formattedText,
    includedSwatches,
    excludedSwatches,
    operation,
    reasonEs:
      excludedSwatches.length > 0
        ? `Se conservaron ${includedSwatches.length} colores dominantes visibles (${excludedSwatches.length} omitidos por compacidad).`
        : `Paleta completa preservada (${includedSwatches.length} muestras).`,
    normalizationMappings,
    normalizationWarnings,
  };
}
