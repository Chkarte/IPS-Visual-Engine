import { AdaptivePromptMode } from '../../types/project';
import {
  detectClausePolarity,
  isOptionalityClause,
  OPTICAL_TREATMENT_PRIORITY_PATTERN,
  parseCoordinatedConstraintClauses,
} from './semanticCompressor';
import {
  PromptBlock,
  RedundancyCategory,
  RemovedRedundancyEntry,
} from './types';

// Polarity words ("no", "not", "without", "never", "avoid") are intentionally excluded from STOP_WORDS
// so positive and negative clauses can never collapse into identical token sets.
const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'of', 'in', 'on', 'at', 'to', 'for', 'with',
  'by', 'from', 'as', 'is', 'are', 'be', 'must', 'that', 'this', 'its', 'into',
  'only', 'strictly', 'all', 'any', 'very',
  'el', 'la', 'los', 'las', 'de', 'del', 'en', 'con', 'por', 'para', 'y', 'o',
]);

/**
 * Normalizes synonymous cinematic and negative phrases into canonical semantic tokens
 * so semantically equivalent descriptions of the SAME polarity are detected globally across
 * all sections (APE 1.2.1).
 */
const SEMANTIC_SYNONYM_REPLACEMENTS: [RegExp, string][] = [
  [/\b(extreme close[- ]?up|ecu|macro detail)\b/gi, 'shot_ecu'],
  [/\b(tight cinematic close[- ]?up|close[- ]?up|closeup|cu|head and upper shoulders)\b/gi, 'shot_cu'],
  [/\b(medium close[- ]?up|mcu|head to upper chest)\b/gi, 'shot_mcu'],
  [/\b(medium shot|ms|head to waist)\b/gi, 'shot_ms'],
  [/\b(medium long shot|medium wide shot|mls|mws|head to knees)\b/gi, 'shot_mls'],
  [/\b(full shot|full[- ]?body|head to feet|head to toe|fs)\b/gi, 'shot_fs'],
  [/\b(wide shot|ws|broad environmental framing)\b/gi, 'shot_ws'],
  [/\b(extreme wide shot|ews|establishing vista)\b/gi, 'shot_ews'],
  [/\b(shallow depth of field|blurred background|creamy bokeh|bokeh falloff)\b/gi, 'opt_shallow_dof'],
  [/\b(deep focus|extended focus|sharp foreground and background)\b/gi, 'opt_deep_dof'],
  [/\b(overlaid text|text overlays?|embedded text|typography|watermarks?)\b/gi, 'neg_text_watermark'],
  [/\b(plastic cgi|cgi sheen|glossy 3d|artificial plastic|cgi look|glossy plastic)\b/gi, 'neg_cgi_plastic'],
  [/\b(oversaturated neon|bright neon|neon lighting|neon lights?|neon signs?|fluorescent neon|neon colors?|neon accents?|neon)\b/gi, 'neg_neon'],
  [/\b(glowing eyes?|luminous eyes?|lit eyes?|emitting light from eyes?|ojos brillantes|ojos luminosos)\b/gi, 'neg_glowing_eyes'],
  [/\b(artificial lens flares?|lens flares?)\b/gi, 'neg_lens_flare'],
  [/\b(deformed hands|extra limbs|anatomical artifacts?|malformed faces?)\b/gi, 'neg_anatomy'],
  [/\b(modern technology|modern clothing|modern elements?|contemporary technology|sci[- ]?fi hud|holograms?)\b/gi, 'neg_modern_tech'],
  // Keep organic analog film grain strictly distinct from prohibited artificial/digital grain
  [/\b(artificial grain|synthetic grain|fake grain|digital grain|heavy digital noise|digital noise)\b/gi, 'neg_artificial_grain'],
  [/\b(35mm film grain|kodak vision3|organic film grain|organic grain|natural film grain|analog film grain|film grain)\b/gi, 'tex_organic_film_grain'],
  [/\b(live[- ]?action cinematic photorealism|cinematic photorealism|photorealistic cinema|photorealistic cinematic|photorealistic film|naturalistic cinema|live[- ]?action cinema|cinematic photography|cinematic realism)\b/gi, 'style_cinematic'],
  [/\b(preserve character identity|maintain facial likeness|exact character identity)\b/gi, 'id_char_preserve'],
  [/\b(do not inherit (?:the )?(?:original )?(?:camera )?framing(?:\s+of\s+reference\s+images)?|without inheriting (?:their |its )?original (?:camera )?framing|never copy original composition|never override locked\s+\w+\s+framing)\b/gi, 'rule_no_ref_framing'],
  [/\b(warm amber tungsten|warm tungsten|amber practical lights?)\b/gi, 'light_warm_tungsten'],
  [/\b(blue[- ]?hour twilight|cool overcast twilight|twilight sky)\b/gi, 'light_cool_twilight'],
];

/**
 * Atomic negative concept keys used specifically inside the global negative deduplicator
 * so distinct exclusions remain distinct, while duplicate mentions of the SAME negative
 * restriction across sections are eliminated cleanly without ever losing negative polarity.
 */
const ATOMIC_NEGATIVE_CANONICAL_PATTERNS: [RegExp, string][] = [
  [/\b(glowing eyes?|luminous eyes?|lit eyes?|ojos brillantes)\b/i, 'neg_atomic_glowing_eyes'],
  [/\b(neon lighting|neon lights?|neon colors?|neon signs?|fluorescent neon|bright neon|oversaturated neon(?:\s+colors?)?)\b/i, 'neg_atomic_neon_lighting'],
  [/\b(oversaturated(?!\s+neon)(?:\s+colors?)?|saturated colors?|hyper[- ]?saturated|vivid colors?|colores?\s+saturados?)\b/i, 'neg_atomic_saturation'],
  [/\b(artificial grain|synthetic grain|fake grain|digital grain|digital noise)\b/i, 'neg_atomic_artificial_grain'],
  [/\b(waist|midriff|cintura)\b/i, 'neg_atomic_waist'],
  [/\b(lower torso|torso below|below (?:the )?shoulders)\b/i, 'neg_atomic_lower_torso'],
  [/^(?:no|never|avoid|without)\s+(?:arms?|forearms?|elbows?|brazos?)$/i, 'neg_atomic_arms'],
  [/^(?:no|never|avoid|without)\s+(?:hands?|fingers?|manos?)$/i, 'neg_atomic_hands'],
  [/\b(hips?|pelvis|caderas?)\b/i, 'neg_atomic_hips'],
  [/^(?:no|never|avoid|without)\s+(?:legs?|knees?|thighs?|feet|piernas?|pies)$/i, 'neg_atomic_legs'],
  [/\b(full[- ]?body|entire body|head to toe|head to feet|cuerpo completo)\b/i, 'neg_atomic_full_body'],
  [/\b(inherit(?:ing)?\s+(?:the\s+)?(?:original\s+)?(?:camera\s+)?framing|reference\s+framing|widen(?:ing)?\s+(?:the\s+)?(?:shot|frame|camera))\b/i, 'neg_atomic_ref_framing'],
  [/\b(text overlays?|overlaid text|embedded text|typography|floating text|on[- ]?screen text)\b/i, 'neg_atomic_text'],
  [/\b(watermarks?|logos?)\b/i, 'neg_atomic_watermark'],
  [/\b(lens flares?)\b/i, 'neg_atomic_lens_flare'],
  [/\b(plastic cgi|cgi sheen|glossy 3d|glossy plastic|artificial plastic)\b/i, 'neg_atomic_cgi_plastic'],
  [/\b(architectural\s+(?:morphing|warping|melting|shifting|instability)|structure\s+(?:morphing|warping)|building\s+morphing|warping\s+architecture)\b/i, 'neg_atomic_arch_morph'],
  [/\b(lighting\s+(?:instability|flicker|pumping|shifting)|exposure\s+pumping|temporal\s+flicker(?:ing)?|luminance\s+instability)\b/i, 'neg_atomic_lighting_instability'],
  [/\b(extra\s+(?:characters?|people|figures?|persons?)|additional\s+(?:characters?|people|figures?)|unrequested\s+(?:characters?|people|figures?|background\s+characters?)|spontaneous\s+(?:characters?|people))\b/i, 'neg_atomic_extra_chars'],
  [/\b(spontaneous\s+objects?|unintended\s+objects?|unprompted\s+(?:objects?|elements?)|random\s+objects?|appearing\s+objects?)\b/i, 'neg_atomic_unintended_objects'],
  [/\b(organic\s+(?:skin|flesh|anatomy|human\s+skin|biological\s+anatomy)|biological\s+(?:skin|flesh|anatomy)|human\s+skin)\b/i, 'neg_atomic_organic_anatomy'],
];

/**
 * Extracts a semantic scope key from a restriction clause (APE 1.3.0 Section 10).
 * Ensures scoped restrictions such as "No organic skin on robotic characters"
 * NEVER merge with global bans or suppress skin on human subjects in mixed scenes.
 */
export function extractRestrictionScopeKey(clause: string): string {
  const lower = (clause ?? '').toLowerCase();
  const scopeParts: string[] = [];

  const targetMatch = lower.match(
    /\b(?:on|for|in|to|among|regarding)\s+(?:the\s+|any\s+)?(robotic\s+(?:characters?|subjects?|units?|figures?)|robots?|androids?|droids?|machines?|humans?|human\s+(?:characters?|subjects?|figures?)|animals?|creatures?|vehicles?|buildings?|architecture|background|foreground|secondary\s+subjects?|primary\s+subject)\b/i
  );
  if (targetMatch) {
    scopeParts.push(`target:${targetMatch[1].replace(/\s+/g, '_')}`);
  }

  const exceptMatch = lower.match(/\b(except|unless|other\s+than|outside\s+of)\s+([^,.;]+)/i);
  if (exceptMatch) {
    scopeParts.push(`exc:${exceptMatch[2].trim().replace(/\s+/g, '_').slice(0, 32)}`);
  }

  const timeMatch = lower.match(/\b(during\s+\d+s?\s*[-–to]+\s*\d+s?|at\s+the\s+(?:start|end|opening|closing)|from\s+\d+s)\b/i);
  if (timeMatch) {
    scopeParts.push(`time:${timeMatch[1].replace(/\s+/g, '_')}`);
  }

  return scopeParts.length > 0 ? scopeParts.join('|') : 'global';
}

/**
 * Cleans duplicate punctuation artifacts ("..", ".;", "; ;", ",,") without altering wording.
 */
export function cleanPromptPunctuation(text: string): string {
  return text
    .replace(/([.;,])\s*\1+/g, '$1')
    .replace(/\.\s*;/g, ';')
    .replace(/;\s*\./g, '.')
    .replace(/,\s*\./g, '.')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Scope-aware deduplication of negative restriction clauses (shared by still-image & animation).
 */
export function deduplicateNegativeClausesScopeAware(clauses: string[]): string[] {
  const kept: string[] = [];
  const seenExact = new Set<string>();
  const seenAtoms = new Set<string>();
  const seenScopedKeys = new Set<string>();

  for (const raw of clauses) {
    const clean = cleanPromptPunctuation(raw).replace(/\.+$/, '').trim();
    if (!clean) continue;

    const scopeKey = extractRestrictionScopeKey(clean);
    const normFull = `${scopeKey}::${normalizeForExact(clean)}`;
    const normAtom = `${scopeKey}::${normalizeNegativeAtom(clean)}`;
    const atomicKeys = getAtomicNegativeKeys(clean).map((k) => `${scopeKey}::${k}`);

    const isExactDup = seenExact.has(normFull) || (normAtom.length > scopeKey.length + 5 && seenAtoms.has(normAtom));
    const isAtomicDup = atomicKeys.length > 0 && atomicKeys.every((k) => seenScopedKeys.has(k));

    if (isExactDup || isAtomicDup) continue;

    seenExact.add(normFull);
    seenAtoms.add(normAtom);
    atomicKeys.forEach((k) => seenScopedKeys.add(k));
    kept.push(clean);
  }

  return kept;
}

/**
 * Semantically deduplicates positive continuity / preservation directives
 * (e.g., "Preserve established mask design" vs "Preserve the established mask design").
 */
export function deduplicatePositiveDirectives(clauses: string[]): string[] {
  const kept: string[] = [];
  const seenTokenSets: Set<string>[] = [];
  const seenNorm = new Set<string>();

  for (const raw of clauses) {
    const clean = cleanPromptPunctuation(raw).replace(/\.+$/, '').trim();
    if (!clean) continue;
    const norm = normalizeForExact(clean.replace(/\b(the|a|an)\b/gi, ' '));
    if (!norm || seenNorm.has(norm)) continue;

    const toks = extractSemanticTokens(clean);
    const isSemanticDup =
      toks.size >= 2 &&
      seenTokenSets.some(
        (prev) =>
          jaccardSimilarity(toks, prev) >= 0.78 ||
          (toks.size >= 3 && containmentScore(toks, prev) >= 0.9)
      );
    if (isSemanticDup) continue;

    seenNorm.add(norm);
    if (toks.size > 0) seenTokenSets.push(toks);
    kept.push(clean);
  }

  return kept;
}

const CATEGORY_LABELS_ES: Record<RedundancyCategory, string> = {
  duplicate: 'Duplicado exacto',
  semantic_overlap: 'Solapamiento semántico',
  cinematic_term: 'Terminología cinematográfica repetida',
  style: 'Descripción de estilo redundante',
  negative: 'Instrucción negativa redundante',
  irrelevant_dna: 'ADN visual redundante',
  reference: 'Instrucción de referencia repetida',
};

function stripLabelPrefix(line: string): { prefix: string; body: string } {
  const match = line.match(/^(\s*[-*]\s+[^:]{2,55}:\s*)(.+)$/);
  if (!match) {
    return { prefix: '', body: line.trim() };
  }
  return { prefix: match[1], body: match[2].trim() };
}

function normalizeForExact(text: string): string {
  return text
    .toLowerCase()
    .replace(/['’"`]/g, '')
    .replace(/[^a-z0-9áéíóúñ\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeNegativeAtom(clause: string): string {
  return normalizeForExact(
    clause
      .replace(/\[LOCKED\]/gi, '')
      .replace(/^(no|never|avoid|without|exclude|do not include|do not show|do not|don't|sin)\s+/i, '')
  );
}

function getAtomicNegativeKeys(clause: string): string[] {
  const keys: string[] = [];
  for (const [rx, key] of ATOMIC_NEGATIVE_CANONICAL_PATTERNS) {
    if (rx.test(clause)) {
      keys.push(key);
    }
  }
  return keys;
}

function extractSemanticTokens(text: string): Set<string> {
  let canonical = text.toLowerCase();
  for (const [pattern, replacement] of SEMANTIC_SYNONYM_REPLACEMENTS) {
    canonical = canonical.replace(pattern, ` ${replacement} `);
  }
  const rawTokens = canonical
    .replace(/[^a-z0-9_áéíóúñ\s]/gi, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !STOP_WORDS.has(t));

  const stemmed = rawTokens.map((tok) => {
    if (
      tok.startsWith('shot_') ||
      tok.startsWith('neg_') ||
      tok.startsWith('opt_') ||
      tok.startsWith('light_') ||
      tok.startsWith('style_') ||
      tok.startsWith('tex_') ||
      tok.startsWith('id_') ||
      tok.startsWith('rule_')
    ) {
      return tok;
    }
    return tok
      .replace(/(ing|tion|ment|ness)$/i, '')
      .replace(/(ies)$/i, 'y')
      .replace(/(s|es)$/i, '');
  });

  return new Set(stemmed.filter((t) => t.length >= 3));
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) intersection += 1;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function containmentScore(smaller: Set<string>, larger: Set<string>): number {
  if (smaller.size === 0) return 0;
  let hits = 0;
  for (const token of smaller) {
    if (larger.has(token)) hits += 1;
  }
  return hits / smaller.size;
}

function isLockedLine(line: string): boolean {
  return (
    /\[LOCKED/i.test(line) ||
    /FRAMING LOCK/i.test(line) ||
    /\[Ref #|Reference \d{2}|Ref \d{2}/i.test(line)
  );
}

function classifyCategory(
  blockId: string,
  text: string,
  exact: boolean
): RedundancyCategory {
  if (blockId.includes('negative') || blockId.includes('restriction')) return 'negative';
  if (blockId.includes('reference')) return 'reference';
  if (blockId.includes('dna')) {
    if (/style|genre|aesthetic|cinematic/i.test(text)) return 'style';
    return 'irrelevant_dna';
  }
  if (/shot_|opt_|angle|focal|lens|crop|framing/i.test(text)) return 'cinematic_term';
  return exact ? 'duplicate' : 'semantic_overlap';
}

/**
 * Global cross-section negative deduplication (APE 1.2.1).
 * Uses polarity-safe coordinated parsing so EVERY prohibited attribute strictly retains
 * its negative operator ("No neon lighting", "No glowing eyes", "Avoid artificial textures")
 * and positive directives are NEVER collapsed into negative restrictions.
 */
function deduplicateNegativeClauseList(
  lines: string[],
  seenSemanticSets: {
    tokens: Set<string>;
    text: string;
    blockId: string;
    polarity: 'positive' | 'negative';
  }[],
  removed: RemovedRedundancyEntry[],
  mode: AdaptivePromptMode
): string[] {
  const keptLines: string[] = [];
  const seenAtomicKeys = new Set<string>();
  const seenNormalizedAtoms = new Set<string>();
  const seenExactNeg = new Set<string>();

  // Harvest reference-framing rule if already expressed in References block
  for (const entry of seenSemanticSets) {
    if (entry.tokens.has('rule_no_ref_framing')) {
      seenAtomicKeys.add('global::neg_atomic_ref_framing');
    }
  }

  for (const line of lines) {
    const isFullDnaLocked = mode === 'full_dna' && /\[LOCKED/i.test(line);
    const { prefix, body } = stripLabelPrefix(line);
    const parsedClauses = parseCoordinatedConstraintClauses(
      body.replace(/\[LOCKED\]/gi, '')
    );

    const keptClauses: string[] = [];
    for (const parsed of parsedClauses) {
      // Never allow positive preservation directives inside negative restriction deduplication
      if (parsed.polarity !== 'negative') {
        continue;
      }

      const cleanClause = cleanPromptPunctuation(
        parsed.text.replace(/\[LOCKED\]/gi, '')
      )
        .replace(/\.+$/, '')
        .trim();
      if (!cleanClause) continue;

      const scopeKey = extractRestrictionScopeKey(cleanClause);
      const normFull = `${scopeKey}::${normalizeForExact(cleanClause)}`;
      const normAtom = `${scopeKey}::${normalizeNegativeAtom(parsed.corePhrase || cleanClause)}`;
      const atomicKeys = getAtomicNegativeKeys(cleanClause).map(
        (k) => `${scopeKey}::${k}`
      );

      const isExactDup =
        (normFull.length > scopeKey.length + 2 && seenExactNeg.has(normFull)) ||
        (normAtom.length >= scopeKey.length + 5 && seenNormalizedAtoms.has(normAtom));

      const isAtomicKeyDup =
        atomicKeys.length > 0 && atomicKeys.every((k) => seenAtomicKeys.has(k));

      if (!isFullDnaLocked && (isExactDup || isAtomicKeyDup)) {
        removed.push({
          category: 'negative',
          categoryLabelEs: CATEGORY_LABELS_ES.negative,
          removedText: cleanClause,
          keptContext: 'Restricciones previas / reglas de aislamiento',
          reasonEs: isExactDup
            ? 'Instrucción negativa duplicada entre secciones (mismo alcance).'
            : 'Restricción negativa semánticamente equivalente con el mismo alcance ya cubierta en el prompt.',
        });
        continue;
      }

      if (
        mode === 'compact' &&
        !isFullDnaLocked &&
        keptClauses.length >= 5 &&
        /\b(unrequested background characters|incidental clutter)\b/i.test(cleanClause)
      ) {
        removed.push({
          category: 'negative',
          categoryLabelEs: CATEGORY_LABELS_ES.negative,
          removedText: cleanClause,
          keptContext: 'Modo Compacto',
          reasonEs: 'Cláusula negativa secundaria recortada en modo Compacto.',
        });
        continue;
      }

      if (normFull) seenExactNeg.add(normFull);
      if (normAtom) seenNormalizedAtoms.add(normAtom);
      atomicKeys.forEach((k) => seenAtomicKeys.add(k));
      keptClauses.push(cleanClause);
    }

    if (keptClauses.length > 0) {
      const joined = cleanPromptPunctuation(keptClauses.join(', ')).replace(/\.+$/, '');
      keptLines.push(`${prefix || '- '}${joined}.`);
    }
  }

  return keptLines;
}

/**
 * Deduplicates comma-separated positive descriptor phrases (e.g. repeated materials
 * or repeated "cinematic photorealism") against earlier SAME-POLARITY blocks, while
 * strictly protecting concrete photographic/optical traits and HEX palettes.
 */
function deduplicatePositiveCommaDescriptors(
  body: string,
  blockId: string,
  blockHeading: string,
  seenSemantic: {
    tokens: Set<string>;
    text: string;
    blockId: string;
    polarity: 'positive' | 'negative';
  }[],
  removed: RemovedRedundancyEntry[]
): string | null {
  if (blockId !== 'visual_dna' || /#[0-9a-f]{3,6}\b/i.test(body)) {
    return null;
  }
  const cleanBody = body.replace(/\.+$/, '').trim();
  if (
    !cleanBody.includes(',') ||
    cleanBody.includes('. ') ||
    detectClausePolarity(cleanBody) === 'negative' ||
    isOptionalityClause(cleanBody)
  ) {
    return null;
  }

  const parts = cleanBody
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length < 2) return null;

  const kept: string[] = [];
  const localTokenSets: Set<string>[] = [];

  for (const part of parts) {
    const polarity = detectClausePolarity(part);
    if (polarity === 'negative' || OPTICAL_TREATMENT_PRIORITY_PATTERN.test(part)) {
      kept.push(part);
      localTokenSets.push(extractSemanticTokens(part));
      continue;
    }

    const pTokens = extractSemanticTokens(part);
    const isStylePhotorealDup =
      pTokens.size >= 1 &&
      pTokens.has('style_cinematic') &&
      pTokens.size <= 2 &&
      seenSemantic.some(
        (prev) => prev.polarity === 'positive' && prev.tokens.has('style_cinematic')
      );

    const isMaterialOrPhraseDup =
      pTokens.size >= 2 &&
      (localTokenSets.some(
        (prevToks) =>
          jaccardSimilarity(pTokens, prevToks) >= 0.72 ||
          containmentScore(pTokens, prevToks) >= 0.9
      ) ||
        seenSemantic.some(
          (prev) =>
            prev.polarity === 'positive' &&
            (jaccardSimilarity(pTokens, prev.tokens) >= 0.72 ||
              (pTokens.size >= 2 && containmentScore(pTokens, prev.tokens) >= 0.92))
        ));

    if (isStylePhotorealDup || isMaterialOrPhraseDup) {
      const cat = classifyCategory(blockId, part, false);
      removed.push({
        category: cat,
        categoryLabelEs: CATEGORY_LABELS_ES[cat],
        removedText: part,
        keptContext: blockHeading,
        reasonEs: isStylePhotorealDup
          ? 'Mención repetida de fotorrealismo cinematográfico ya establecida.'
          : 'Descriptor material o estilístico ya descrito en una sección anterior.',
      });
      continue;
    }

    kept.push(part);
    if (pTokens.size > 0) localTokenSets.push(pTokens);
  }

  if (kept.length === parts.length) return null;
  if (kept.length === 0) return '';
  const joined = kept.join(', ');
  return `${joined[0].toUpperCase() + joined.slice(1)}.`;
}

/**
 * Multi-stage global prompt redundancy removal (APE 1.2.1).
 * Deduplicates across Composition, Identity, Visual DNA, Lighting, References,
 * and Restrictions ONLY among same-polarity instructions, preserving every distinct
 * visual, optical, preservation, and negative constraint.
 */
export function removePromptRedundancies(
  blocks: PromptBlock[],
  enabled: boolean,
  mode: AdaptivePromptMode
): { blocks: PromptBlock[]; removed: RemovedRedundancyEntry[] } {
  if (!enabled) {
    return { blocks, removed: [] };
  }

  const removed: RemovedRedundancyEntry[] = [];
  const seenExact = new Map<string, string>();
  const seenSemantic: {
    tokens: Set<string>;
    text: string;
    blockId: string;
    polarity: 'positive' | 'negative';
  }[] = [];

  const cleanedBlocks: PromptBlock[] = [];

  for (const block of blocks) {
    if (block.id === 'restrictions') {
      const cleanedNegLines = deduplicateNegativeClauseList(
        block.lines,
        seenSemantic,
        removed,
        mode
      );
      if (cleanedNegLines.length > 0) {
        cleanedBlocks.push({ ...block, lines: cleanedNegLines });
      }
      continue;
    }

    const nextLines: string[] = [];

    for (const line of block.lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;

      const { prefix, body } = stripLabelPrefix(trimmed);
      const polarity = detectClausePolarity(body);
      const norm = normalizeForExact(body);
      const polarityNormKey = `${polarity}:${norm}`;
      const tokens = extractSemanticTokens(body);
      const protectedLine =
        Boolean(block.protected) ||
        isLockedLine(trimmed) ||
        block.id === 'continuity_preservation';

      // 1. Exact duplicate check across blocks (STRICTLY SAME POLARITY ONLY!)
      if (
        norm.length >= 12 &&
        seenExact.has(polarityNormKey) &&
        !/Reference \d{2}|Ref \d{2}|\[Ref #/i.test(trimmed)
      ) {
        const cat = classifyCategory(block.id, body, true);
        removed.push({
          category: cat,
          categoryLabelEs: CATEGORY_LABELS_ES[cat],
          removedText: body,
          keptContext: seenExact.get(polarityNormKey) ?? 'Bloque previo',
          reasonEs: 'Instrucción duplicada eliminada para evitar repetición literal.',
        });
        continue;
      }

      // 2. Whole-line semantic overlap check across previously kept blocks (SAME POLARITY ONLY!)
      let matchedPrevious: { text: string; blockId: string; reason: string } | null = null;
      if (!protectedLine && tokens.size >= 3 && !OPTICAL_TREATMENT_PRIORITY_PATTERN.test(body)) {
        for (const prev of seenSemantic) {
          if (prev.polarity !== polarity) continue;
          const jaccard = jaccardSimilarity(tokens, prev.tokens);
          const contained = containmentScore(tokens, prev.tokens);
          if (jaccard >= 0.62 || (tokens.size >= 4 && contained >= 0.82)) {
            matchedPrevious = {
              text: prev.text,
              blockId: prev.blockId,
              reason:
                jaccard >= 0.62
                  ? 'Descripción semánticamente equivalente a una directiva ya presente.'
                  : 'Concepto ya contenido por completo en una instrucción anterior más específica.',
            };
            break;
          }
        }
      }

      if (matchedPrevious) {
        const cat = classifyCategory(block.id, body, false);
        removed.push({
          category: cat,
          categoryLabelEs: CATEGORY_LABELS_ES[cat],
          removedText: body,
          keptContext: matchedPrevious.text.slice(0, 72),
          reasonEs: matchedPrevious.reason,
        });
        continue;
      }

      // 2b. Comma-separated positive descriptor deduplication inside Visual DNA
      if (!protectedLine && polarity === 'positive') {
        const dedupedCommaBody = deduplicatePositiveCommaDescriptors(
          body,
          block.id,
          block.heading,
          seenSemantic,
          removed
        );
        if (dedupedCommaBody !== null) {
          if (dedupedCommaBody) {
            const rebuiltLine = prefix ? `${prefix}${dedupedCommaBody}` : dedupedCommaBody;
            nextLines.push(rebuiltLine);
            const rNorm = normalizeForExact(dedupedCommaBody);
            if (rNorm) seenExact.set(`positive:${rNorm}`, block.heading);
            const rTokens = extractSemanticTokens(dedupedCommaBody);
            if (rTokens.size > 0) {
              seenSemantic.push({
                tokens: rTokens,
                text: dedupedCommaBody,
                blockId: block.id,
                polarity: 'positive',
              });
            }
          }
          continue;
        }
      }

      // 3. Intra-line sentence & semicolon-clause deduplication (SAME POLARITY ONLY!)
      const segments = body
        .split(/(?<=[.!?])\s+|;\s+/)
        .map((s) => s.trim())
        .filter(Boolean);

      if (segments.length > 1) {
        const keptSegments: string[] = [];
        const localSeenNorm = new Set<string>();
        const localSeenTokens: { tokens: Set<string>; polarity: 'positive' | 'negative' }[] = [];

        for (const seg of segments) {
          const sPolarity = detectClausePolarity(seg);
          const sNorm = normalizeForExact(seg);
          const sPolarityKey = `${sPolarity}:${sNorm}`;
          const sTokens = extractSemanticTokens(seg);
          const isOpticalProtected = OPTICAL_TREATMENT_PRIORITY_PATTERN.test(seg);

          const isLocalExact = sNorm.length >= 10 && localSeenNorm.has(sPolarityKey);
          const isLocalSem =
            !protectedLine &&
            !isOpticalProtected &&
            sTokens.size >= 2 &&
            localSeenTokens.some(
              (prev) =>
                prev.polarity === sPolarity &&
                (jaccardSimilarity(sTokens, prev.tokens) >= 0.68 ||
                  (sTokens.size >= 3 && containmentScore(sTokens, prev.tokens) >= 0.85))
            );
          const isGlobalRepeat =
            !protectedLine &&
            !isOpticalProtected &&
            sTokens.size >= 2 &&
            seenSemantic.some(
              (prev) =>
                prev.polarity === sPolarity &&
                ((sTokens.has('style_cinematic') &&
                  sTokens.size <= 2 &&
                  prev.tokens.has('style_cinematic')) ||
                  jaccardSimilarity(sTokens, prev.tokens) >= 0.68 ||
                  (sTokens.size >= 4 && containmentScore(sTokens, prev.tokens) >= 0.84))
            );

          if (isLocalExact || isLocalSem || isGlobalRepeat) {
            const cat = classifyCategory(block.id, seg, isLocalExact);
            removed.push({
              category: cat,
              categoryLabelEs: CATEGORY_LABELS_ES[cat],
              removedText: seg,
              keptContext: block.heading,
              reasonEs: isLocalExact
                ? 'Cláusula repetida eliminada dentro del mismo bloque.'
                : 'Descripción repetida o ya cubierta en una sección anterior.',
            });
            continue;
          }

          if (sNorm) localSeenNorm.add(sPolarityKey);
          if (sTokens.size > 0) localSeenTokens.push({ tokens: sTokens, polarity: sPolarity });
          keptSegments.push(seg.replace(/\.+$/, ''));
        }

        if (keptSegments.length > 0) {
          const rebuiltBody = keptSegments
            .map((s) => `${s[0].toUpperCase() + s.slice(1)}.`)
            .join(' ');
          const rebuiltLine = prefix ? `${prefix}${rebuiltBody}` : rebuiltBody;
          nextLines.push(rebuiltLine);
          if (norm) seenExact.set(`${polarity}:${normalizeForExact(rebuiltBody)}`, block.heading);
          const rebuiltTokens = extractSemanticTokens(rebuiltBody);
          if (rebuiltTokens.size > 0) {
            seenSemantic.push({
              tokens: rebuiltTokens,
              text: rebuiltBody,
              blockId: block.id,
              polarity,
            });
          }
        }
        continue;
      }

      nextLines.push(trimmed);
      if (norm) seenExact.set(polarityNormKey, block.heading);
      if (tokens.size > 0) {
        seenSemantic.push({ tokens, text: body, blockId: block.id, polarity });
      }
    }

    if (nextLines.length > 0) {
      cleanedBlocks.push({ ...block, lines: nextLines });
    }
  }

  return { blocks: cleanedBlocks, removed };
}
