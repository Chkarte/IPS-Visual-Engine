/**
 * APE 1.2.3+ Semantic Safety & Negation-Aware Parsing Utilities.
 */

export interface CoordinatedConstraintClause {
  text: string;
  polarity: 'positive' | 'negative';
  corePhrase: string;
  prohibitedCore?: string;
}

export interface FilmGrainClassification {
  kind: 'none' | 'positive_film_grain' | 'complete_prohibition' | 'intensity_limitation';
  matchedExcerpt?: string;
}

const NEGATIVE_PREFIX_RX =
  /^(?:no|never|avoid|without|zero|do\s+not|don't|dont|exclude|forbid|prohibit|strictly\s+no|strictly\s+avoid|not\s+any|sin|nunca|evitar|ning[uú]n|cero)\b/i;

const FILM_GRAIN_MENTION_RX =
  /\b(film\s+grain|35mm\s+grain|16mm\s+grain|photographic\s+grain|organic\s+grain|analog\s+grain|analog\s+film\s+grain|subtle\s+grain|fine\s+grain|grano\s+de\s+pel[ií]cula|grano\s+f[ií]lmico|grano\s+fotogr[aá]fico|grano\s+cinematogr[aá]fico)\b/i;

const FILM_GRAIN_INTENSITY_LIMIT_RX =
  /\b(?:avoid|no|zero|without|never|prevent)\s+(?:excessive|heavy|harsh|artificial|digital|aggressive|overdone|strong|coarse|excesivo|fuerte|pesado|artificial)\s+(?:noise\s+or\s+)?(?:heavy\s+)?(?:film\s+|digital\s+|photographic\s+)?(?:grain|noise|grano|ruido)\b/i;

const FILM_GRAIN_COMPLETE_PROHIBITION_RX =
  /\b(?:strictly\s+)?(?:no|zero|without|never|avoid|free\s+of|sin|cero|ning[uú]n)\s+(?:any\s+)?(?:film\s+|photographic\s+|analog\s+|visible\s+)?(?:grain|grano(?:\s+f[ií]lmico|\s+de\s+pel[ií]cula)?)\b/i;

const EXPLICIT_NO_CHARACTER_VALUE_RX =
  /^(?:none|n\/a|na|no\s+characters?|no\s+people|no\s+humans?|no\s+figures?|no\s+riders?|no\s+drivers?|empty\s+scene|ninguno|ninguna|sin\s+personajes?|sin\s+personas?|sin\s+humanos?|sin\s+piloto|sin\s+conductor|vac[ií]o)[.\s]*$/i;

const EXPLICIT_NO_CHARACTER_DIRECTIVE_RX =
  /\b(?:strictly\s+)?(?:no|zero|without|never|empty\s+of|devoid\s+of|sin|cero)\s+(?:any\s+)?(?:visible\s+)?(?:characters?|people|humans?|human\s+figures?|persons?|crowds?|pedestrians?|riders?|drivers?|pilots?|bystanders?|creatures?|animals?|silhouettes?|personajes?|personas?|humanos?|pilotos?|conductores?|multitudes?)\b/i;

export function classifyFilmGrainDirective(raw?: string | null): FilmGrainClassification {
  const text = (raw ?? '').trim();
  if (!text) return { kind: 'none' };

  const intensityMatch = text.match(FILM_GRAIN_INTENSITY_LIMIT_RX);
  if (intensityMatch) {
    return { kind: 'intensity_limitation', matchedExcerpt: intensityMatch[0] };
  }

  const prohibitMatch = text.match(FILM_GRAIN_COMPLETE_PROHIBITION_RX);
  if (prohibitMatch) {
    return { kind: 'complete_prohibition', matchedExcerpt: prohibitMatch[0] };
  }

  const positiveMatch = text.match(FILM_GRAIN_MENTION_RX);
  if (positiveMatch) {
    return { kind: 'positive_film_grain', matchedExcerpt: positiveMatch[0] };
  }

  return { kind: 'none' };
}

export function stripPhotographicFilmGrainOnly(
  raw?: string | null
): { cleaned: string; removedCount: number } {
  const text = (raw ?? '').trim();
  if (!text) return { cleaned: '', removedCount: 0 };

  const segments = text
    .split(/(?<=[.;])\s+|,\s+(?=[A-Za-z])/)
    .map((s) => s.trim())
    .filter(Boolean);

  const kept: string[] = [];
  let removedCount = 0;
  for (const seg of segments) {
    const cls = classifyFilmGrainDirective(seg);
    if (cls.kind === 'positive_film_grain') {
      removedCount += 1;
    } else {
      kept.push(seg);
    }
  }

  if (kept.length === 0) return { cleaned: '', removedCount };
  return {
    cleaned: kept.join(', ').replace(/\s+,/g, ',').replace(/,{2,}/g, ',').trim(),
    removedCount,
  };
}

export function parseCoordinatedConstraintClauses(
  raw?: string | null
): CoordinatedConstraintClause[] {
  const text = (raw ?? '').trim();
  if (!text) return [];

  const results: CoordinatedConstraintClause[] = [];
  const rawChunks = text
    .split(/[\n;]+|(?<=\.)\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  for (const chunk of rawChunks) {
    const cleanChunk = chunk.replace(/^[•\-*]\s*/, '').replace(/\.+$/, '').trim();
    if (!cleanChunk) continue;

    // Check if chunk starts with a negative operator and coordinates multiple comma-separated items
    const negPrefixMatch = cleanChunk.match(
      /^(strictly\s+(?:no|avoid)|do\s+not\s+(?:add|include|show|render|use)?|don't\s+(?:add|include|show|render|use)?|no|never|avoid|without|zero|exclude|sin|evitar)\s+(.+)$/i
    );

    if (negPrefixMatch) {
      const prefix = negPrefixMatch[1].trim();
      const rest = negPrefixMatch[2].trim();
      const normalizedPrefix = /^(do\s+not|don't)/i.test(prefix)
        ? prefix
        : /^(sin|evitar)/i.test(prefix)
          ? 'No'
          : prefix.charAt(0).toUpperCase() + prefix.slice(1).toLowerCase();

      // Split comma-separated coordinated prohibited items while keeping negation attached to EVERY item
      const subParts = rest
        .split(/,\s*(?:or\s+|and\s+|nor\s+)?/i)
        .map((p) => p.trim())
        .filter(Boolean);

      if (subParts.length > 1 && subParts.every((p) => p.length <= 72)) {
        for (const sub of subParts) {
          const alreadyNeg = NEGATIVE_PREFIX_RX.test(sub);
          const itemText = alreadyNeg ? sub : `${normalizedPrefix} ${sub}`;
          const core = sub
            .replace(NEGATIVE_PREFIX_RX, '')
            .replace(/^(?:any|the|a|an)\s+/i, '')
            .trim();
          results.push({
            text: itemText,
            polarity: 'negative',
            corePhrase: core || sub,
            prohibitedCore: core || sub,
          });
        }
      } else {
        const core = rest
          .replace(/^(?:any|the|a|an)\s+/i, '')
          .trim();
        results.push({
          text: cleanChunk,
          polarity: 'negative',
          corePhrase: core || rest,
          prohibitedCore: core || rest,
        });
      }
      continue;
    }

    // Check comma-separated mixed clauses
    const commaParts = cleanChunk
      .split(/,\s+(?=(?:no|never|avoid|without|zero|do\s+not|don't|strictly\s+no|preserve|maintain|keep)\b)/i)
      .map((p) => p.trim())
      .filter(Boolean);

    for (const part of commaParts) {
      const isNeg = NEGATIVE_PREFIX_RX.test(part);
      if (isNeg) {
        const core = part
          .replace(NEGATIVE_PREFIX_RX, '')
          .replace(/^(?:any|the|a|an)\s+/i, '')
          .trim();
        results.push({
          text: part,
          polarity: 'negative',
          corePhrase: core || part,
          prohibitedCore: core || part,
        });
      } else {
        results.push({
          text: part,
          polarity: 'positive',
          corePhrase: part,
        });
      }
    }
  }

  return results;
}

export function extractPositiveTextOnly(raw?: string | null): string {
  const clauses = parseCoordinatedConstraintClauses(raw);
  return clauses
    .filter((c) => c.polarity === 'positive')
    .map((c) => c.text)
    .join('. ')
    .trim();
}

export function isExplicitCharacterAbsenceValue(raw?: string | null): boolean {
  const text = (raw ?? '').trim();
  if (!text) return false;
  return EXPLICIT_NO_CHARACTER_VALUE_RX.test(text);
}

export function hasExplicitCharacterAbsenceDirective(raw?: string | null): boolean {
  const text = (raw ?? '').trim();
  if (!text) return false;
  if (EXPLICIT_NO_CHARACTER_VALUE_RX.test(text)) return true;
  return EXPLICIT_NO_CHARACTER_DIRECTIVE_RX.test(text);
}
