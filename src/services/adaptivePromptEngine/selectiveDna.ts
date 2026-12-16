import {
  ResolvedFramingDefinition,
  resolveSceneReferenceControl,
  VISUAL_DNA_FIELDS,
} from '../../data/catalogs';
import {
  AdaptivePromptConfig,
  Project,
  Scene,
  SceneReferenceRole,
  VisualDnaFieldKey,
  VisualReference,
} from '../../types/project';
import { normalizeToEnglish } from './languageNormalizer';
import {
  compressColorPalette,
  filterClausesByVisibility,
  joinSentencesCleanly,
  mergeAttributeClauses,
  mergeDistinctTreatmentAttributes,
  parseCoordinatedConstraintClauses,
  summarizeAttributeText,
  truncateExcerpt,
} from './semanticCompressor';
import { stripPhotographicFilmGrainOnly } from './semanticSafety';
import {
  CompressionOperation,
  CompressionTraceEntry,
  DnaCategoryDiagnostic,
  DnaProtectionTier,
  IdentityHierarchyResolution,
  LanguageNormalizationMapping,
  LanguageNormalizationWarning,
  SceneVisibilityProfile,
  SelectiveDnaResult,
} from './types';
import { analyzeSceneVisibility } from './visibilityAnalyzer';

function cleanText(value: string | undefined): string {
  return (value ?? '').trim();
}

export function formatPaletteEnglish(project: Project): string {
  if (!project.visualDna.colorPalette.length) return '';
  return project.visualDna.colorPalette
    .map((swatch) => {
      const hex = swatch.hex.toUpperCase();
      const parts = [hex];
      if (cleanText(swatch.name)) parts.push(`(${cleanText(swatch.name)})`);
      if (cleanText(swatch.usage)) parts.push(`for ${cleanText(swatch.usage)}`);
      return parts.join(' ');
    })
    .join('; ');
}

function getDnaFieldValue(project: Project, key: VisualDnaFieldKey): string {
  if (key === 'colorPalette') {
    return formatPaletteEnglish(project);
  }
  return cleanText(project.visualDna[key]);
}

function getFieldMeta(key: VisualDnaFieldKey) {
  return VISUAL_DNA_FIELDS.find((f) => f.key === key)!;
}

/**
 * Classifies each DNA category into its APE 1.2 protection/inclusion tier,
 * separating Locked Source Data protection from prompt inclusion while protecting
 * applicable technical treatment and cinematic intent.
 */
function classifyDnaTier(
  key: VisualDnaFieldKey,
  value: string,
  locked: boolean,
  visibility: SceneVisibilityProfile,
  activeRoles: Set<SceneReferenceRole>,
  sceneCombinedText: string
): { tier: DnaProtectionTier; reasonEs: string } {
  const hasArchRef = activeRoles.has('architectural');
  const hasAtmRef =
    activeRoles.has('atmosphere') || activeRoles.has('lighting_atmosphere');

  switch (key) {
    case 'characterDesign': {
      if (!visibility.characterVisible) {
        return {
          tier: 'irrelevant',
          reasonEs:
            'Escena sin personajes visibles (arquitectura, entorno u objeto); el ADN bloqueado permanece intacto pero se omite en este prompt.',
        };
      }
      if (visibility.shotSize === 'extreme_wide' && !visibility.faceOrMaskFocus) {
        return {
          tier: 'optional_descriptive',
          reasonEs:
            'Gran plano general donde la figura es distante; solo se requiere silueta esencial.',
        };
      }
      return {
        tier: locked || visibility.faceOrMaskFocus ? 'mandatory_identity' : 'contextual_relevant',
        reasonEs: locked
          ? 'Restricción obligatoria de identidad del sujeto visible en cuadro.'
          : 'Relevante para la identidad del sujeto en cuadro.',
      };
    }

    case 'architecturalLanguage': {
      if (!visibility.architectureVisible && !hasArchRef) {
        const carriesDirectMaskSymbol =
          locked &&
          visibility.faceOrMaskFocus &&
          /\b(mask|m[aá]scara|sigil|emblem|symbol|s[ií]mbolo|glyph|crest|inscription)\b/i.test(
            value
          ) &&
          /\b(mask|m[aá]scara|sigil|emblem|symbol|s[ií]mbolo|glyph|crest|inscription)\b/i.test(
            sceneCombinedText
          );
        if (carriesDirectMaskSymbol) {
          return {
            tier: 'contextual_relevant',
            reasonEs:
              'Aunque la arquitectura de fondo está oculta, contiene motivos/símbolos aplicables a la pieza visible (se filtrarán cláusulas arquitectónicas).',
          };
        }
        return {
          tier: 'irrelevant',
          reasonEs:
            'Arquitectura no visible en este encuadre; el atributo bloqueado permanece protegido en el proyecto pero se excluye del prompt.',
        };
      }
      return {
        tier:
          visibility.subjectType === 'environment_architecture' && locked
            ? 'mandatory_identity'
            : 'contextual_relevant',
        reasonEs: 'Arquitectura visible y relevante para la escala del plano.',
      };
    }

    case 'environmentalDesign': {
      if (
        visibility.environmentVisible === 'none' ||
        visibility.environmentVisible === 'minimal'
      ) {
        return {
          tier: 'irrelevant',
          reasonEs:
            'Fondo mínimo o ausente en este encuadre; el diseño ambiental completo se excluye sin alterar el ADN guardado.',
        };
      }
      return {
        tier:
          visibility.environmentVisible === 'extensive' && locked
            ? 'mandatory_identity'
            : 'contextual_relevant',
        reasonEs: 'Entorno visible en el encuadre.',
      };
    }

    case 'materialsAndTextures':
      return {
        tier: locked ? 'mandatory_identity' : 'contextual_relevant',
        reasonEs:
          'Materiales y respuesta táctil directamente visibles (se filtran superficies de elementos ocultos).',
      };

    case 'colorPalette':
      return {
        tier:
          locked || visibility.explicitHexRequired
            ? 'mandatory_identity'
            : 'contextual_relevant',
        reasonEs: locked
          ? 'Identidad cromática bloqueada (se incluyen solo los colores visibles y normalizados al inglés).'
          : 'Coherencia cromática del proyecto.',
      };

    case 'lightingDirectionIntensity':
      return {
        tier: locked ? 'mandatory_identity' : 'contextual_relevant',
        reasonEs: locked
          ? 'Dirección lumínica bloqueada aplicable a la escena.'
          : 'Base lumínica contextual.',
      };

    case 'visualRestrictions':
      return {
        tier: 'mandatory_identity',
        reasonEs: 'Restricciones visuales globales obligatorias aplicables al fotograma.',
      };

    case 'artisticStyle':
      return {
        tier: locked ? 'mandatory_identity' : 'contextual_relevant',
        reasonEs:
          'Define el medio y tratamiento artístico base (fusionable de forma concisa con intención cinematográfica).',
      };

    case 'visualGenre':
      return {
        tier: 'contextual_relevant',
        reasonEs:
          'Intención cinematográfica y género visual: conservado de forma concisa en la directriz estética.',
      };

    case 'period':
      return {
        tier: 'optional_descriptive',
        reasonEs:
          'Contexto de época: integrado de forma concisa cuando aporta señal sin redundancia.',
      };

    case 'atmosphericDensity': {
      if (!visibility.atmosphereVisible && !hasAtmRef) {
        return {
          tier: 'irrelevant',
          reasonEs:
            'Encuadre cerrado sin profundidad atmosférica visible; se excluye sin modificar el ADN bloqueado.',
        };
      }
      return {
        tier:
          visibility.atmosphereVisible ||
          hasAtmRef ||
          visibility.environmentVisible === 'extensive' ||
          visibility.environmentVisible === 'moderate'
            ? 'contextual_relevant'
            : 'optional_descriptive',
        reasonEs: 'Aporta cohesión atmosférica al aire y clima visibles en el plano.',
      };
    }

    case 'colorGrading':
    case 'saturationAndContrast':
    case 'filmGrain':
    case 'photographicTreatment':
      return {
        tier: 'applicable_treatment',
        reasonEs:
          'Tratamiento tonal/fotográfico aplicable: cada dimensión (etalonaje, saturación/contraste, grano, óptica) se preserva de forma concisa sin truncar rasgos clave.',
      };

    default:
      return {
        tier: 'contextual_relevant',
        reasonEs: 'Atributo aplicable del ADN visual.',
      };
  }
}

/**
 * APE 1.2 Selective Visual DNA + Attribute-Level Filtering + Semantic Compression +
 * English Language Normalization (never mutates stored project.visualDna or project.lockedDna).
 */
export interface SelectiveDnaContextualOverrides {
  suppressDnaFilmGrain?: boolean;
  identityHierarchy?: IdentityHierarchyResolution;
}

function stripFilmGrainPhrases(text: string): string {
  return stripPhotographicFilmGrainOnly(text).cleaned;
}

export function selectRelevantVisualDna(
  project: Project,
  scene: Scene,
  framingSpec: ResolvedFramingDefinition,
  orderedRefs: VisualReference[],
  config: AdaptivePromptConfig,
  visibilityOverride?: SceneVisibilityProfile,
  contextualOverrides?: SelectiveDnaContextualOverrides
): SelectiveDnaResult {
  const visibility =
    visibilityOverride ?? analyzeSceneVisibility(project, scene, framingSpec, orderedRefs);
  const suppressFilmGrain = Boolean(contextualOverrides?.suppressDnaFilmGrain);
  const identityHierarchy = contextualOverrides?.identityHierarchy;

  const included: DnaCategoryDiagnostic[] = [];
  const excluded: DnaCategoryDiagnostic[] = [];
  const compressedLines: SelectiveDnaResult['compressedLines'] = [];
  const trace: CompressionTraceEntry[] = [];
  const normalizationMappings: LanguageNormalizationMapping[] = [];
  const normalizationWarnings: LanguageNormalizationWarning[] = [];
  let excludedClausesCount = 0;

  const normalizeFieldOutput = (text: string, labelEs: string): string => {
    const res = normalizeToEnglish(text, labelEs);
    normalizationMappings.push(...res.mappings);
    if (res.warning) normalizationWarnings.push(res.warning);
    return res.normalizedText;
  };

  const activeRoles = new Set<SceneReferenceRole>(
    orderedRefs.map((ref) => resolveSceneReferenceControl(scene, ref).role)
  );

  const sceneCombinedText = [
    scene.name,
    scene.narrativeDescription,
    scene.charactersInvolved,
    scene.locationAndEnvironment,
    scene.subjectAction,
    scene.composition,
    scene.lighting,
    framingSpec.customInstructions,
    ...orderedRefs.map((r) => resolveSceneReferenceControl(scene, r).instructions),
  ]
    .filter(Boolean)
    .join(' ');

  const isFullDna = config.promptMode === 'full_dna' || !config.selectiveVisualDna;
  const isCompact = config.promptMode === 'compact';
  const isBalanced = config.promptMode === 'balanced';

  // Full DNA mode (or Selective DNA disabled): preserve full applicable Visual DNA normalized to English
  if (isFullDna) {
    for (const field of VISUAL_DNA_FIELDS) {
      let rawValue = getDnaFieldValue(project, field.key);
      if (!rawValue) continue;
      const locked = Boolean(project.lockedDna[field.key]);

      // APE 1.2.2: Contextual scene override suppresses Visual DNA film grain without mutating stored DNA
      if (suppressFilmGrain && field.key === 'filmGrain') {
        const overrideReason =
          'Suprimido contextualmente en este prompt porque la escena prohíbe grano fílmico (ADN visual global intacto).';
        excluded.push({
          key: field.key,
          labelEs: field.label,
          englishLabel: field.englishLabel,
          locked,
          tier: 'irrelevant',
          operation: 'exclude',
          value: '',
          originalValue: rawValue,
          reasonEs: overrideReason,
        });
        trace.push({
          id: `trace_${field.key}`,
          operation: 'exclude',
          sourceAttributeKey: field.key,
          sourceLabelEs: field.label,
          locked,
          tier: 'irrelevant',
          originalCharCount: rawValue.length,
          resultingCharCount: 0,
          originalExcerpt: truncateExcerpt(rawValue),
          resultingExcerpt: '',
          reasonEs: overrideReason,
        });
        continue;
      }
      if (suppressFilmGrain && field.key === 'photographicTreatment') {
        rawValue = stripFilmGrainPhrases(rawValue);
        if (!rawValue) continue;
      }

      // APE 1.3.1: Local semantic hierarchy suppression of generic design-variation clauses
      // when individual identity / strict morphological continuity is active (stored Visual DNA intact).
      let hierarchySuppressedClauses: string[] = [];
      if (
        field.key === 'characterDesign' &&
        identityHierarchy &&
        identityHierarchy.suppressedVariationClauses.length > 0
      ) {
        hierarchySuppressedClauses = identityHierarchy.suppressedVariationClauses;
        excludedClausesCount += hierarchySuppressedClauses.length;
        const filteredChar = identityHierarchy.filteredCharacterDesignText;
        if (!filteredChar) {
          const hierarchyReason =
            'Cláusulas genéricas de variación de familia de diseño suprimidas localmente porque prevalece la identidad individual activa (ADN guardado intacto).';
          excluded.push({
            key: field.key,
            labelEs: field.label,
            englishLabel: field.englishLabel,
            locked,
            tier: 'irrelevant',
            operation: 'exclude',
            value: '',
            originalValue: rawValue,
            removedClauses: hierarchySuppressedClauses,
            reasonEs: hierarchyReason,
          });
          trace.push({
            id: `trace_${field.key}`,
            operation: 'exclude',
            sourceAttributeKey: field.key,
            sourceLabelEs: field.label,
            locked,
            tier: 'irrelevant',
            originalCharCount: rawValue.length,
            resultingCharCount: 0,
            originalExcerpt: truncateExcerpt(rawValue),
            resultingExcerpt: '',
            removedClauses: hierarchySuppressedClauses,
            reasonEs: hierarchyReason,
          });
          continue;
        }
        rawValue = filteredChar;
      }

      if (
        config.promptMode === 'full_dna' &&
        config.selectiveVisualDna &&
        field.key === 'characterDesign' &&
        !visibility.characterVisible &&
        !locked
      ) {
        excluded.push({
          key: field.key,
          labelEs: field.label,
          englishLabel: field.englishLabel,
          locked,
          tier: 'irrelevant',
          operation: 'exclude',
          value: '',
          originalValue: rawValue,
          reasonEs: 'No hay personajes presentes en esta escena.',
        });
        trace.push({
          id: `trace_${field.key}`,
          operation: 'exclude',
          sourceAttributeKey: field.key,
          sourceLabelEs: field.label,
          locked,
          tier: 'irrelevant',
          originalCharCount: rawValue.length,
          resultingCharCount: 0,
          originalExcerpt: truncateExcerpt(rawValue),
          resultingExcerpt: '',
          reasonEs: 'No hay personajes presentes en esta escena.',
        });
        continue;
      }

      let normalizedValue = rawValue;
      if (field.key === 'colorPalette') {
        const palRes = compressColorPalette(
          project.visualDna.colorPalette,
          visibility,
          sceneCombinedText,
          'full_dna',
          locked
        );
        normalizedValue = palRes.formattedText || rawValue;
        normalizationMappings.push(...palRes.normalizationMappings);
        normalizationWarnings.push(...palRes.normalizationWarnings);
      } else {
        normalizedValue = normalizeFieldOutput(rawValue, field.label);
      }

      const targetSlot =
        field.key === 'characterDesign'
          ? 'subject_identity'
          : field.key === 'lightingDirectionIntensity' ||
              field.key === 'atmosphericDensity'
            ? 'lighting_atmosphere'
            : field.key === 'visualRestrictions'
              ? 'restrictions'
              : 'visual_dna';

      included.push({
        key: field.key,
        labelEs: field.label,
        englishLabel: field.englishLabel,
        locked,
        tier: locked ? 'mandatory_identity' : 'contextual_relevant',
        operation: hierarchySuppressedClauses.length > 0 ? 'summarize' : 'preserve',
        value: normalizedValue,
        originalValue: getDnaFieldValue(project, field.key),
        ...(hierarchySuppressedClauses.length > 0
          ? { removedClauses: hierarchySuppressedClauses }
          : {}),
        reasonEs:
          hierarchySuppressedClauses.length > 0
            ? `Jerarquía de identidad aplicada: se suprimieron localmente ${hierarchySuppressedClauses.length} cláusula(s) de variación genérica conservando el ADN compartido.`
            : config.promptMode === 'full_dna'
              ? locked
                ? 'Preservado íntegro en modo ADN completo (bloqueado).'
                : 'Preservado íntegro en modo ADN completo.'
              : 'ADN selectivo desactivado: incluido íntegro.',
      });

      compressedLines.push({
        id: `dna_${field.key}`,
        key: field.key,
        englishLabel: field.englishLabel,
        locked,
        operation: hierarchySuppressedClauses.length > 0 ? 'summarize' : 'preserve',
        value: normalizedValue,
        sourceKeys: [field.key],
        targetSlot,
      });

      trace.push({
        id: `trace_${field.key}`,
        operation: hierarchySuppressedClauses.length > 0 ? 'summarize' : 'preserve',
        sourceAttributeKey: field.key,
        sourceLabelEs: field.label,
        locked,
        tier: locked ? 'mandatory_identity' : 'contextual_relevant',
        originalCharCount: getDnaFieldValue(project, field.key).length,
        resultingCharCount: normalizedValue.length,
        originalExcerpt: truncateExcerpt(getDnaFieldValue(project, field.key)),
        resultingExcerpt: truncateExcerpt(normalizedValue),
        ...(hierarchySuppressedClauses.length > 0
          ? { removedClauses: hierarchySuppressedClauses }
          : {}),
        reasonEs:
          hierarchySuppressedClauses.length > 0
            ? `Cláusulas genéricas de variación suprimidas localmente por continuidad individual activa.`
            : config.promptMode === 'full_dna'
              ? 'Preservado íntegro en modo ADN completo.'
              : 'ADN selectivo desactivado.',
      });
    }

    return {
      included,
      excluded,
      compressedLines,
      trace,
      excludedClausesCount,
      normalizationMappings,
      normalizationWarnings,
    };
  }

  // Selective + Semantic Compression pipeline for Compact & Balanced modes
  const styleMergeCandidates: {
    key: VisualDnaFieldKey;
    labelEs: string;
    locked: boolean;
    raw: string;
    filtered: string;
    removed: string[];
  }[] = [];
  const lookMergeCandidates: {
    key: VisualDnaFieldKey;
    labelEs: string;
    locked: boolean;
    raw: string;
    filtered: string;
    removed: string[];
  }[] = [];

  for (const field of VISUAL_DNA_FIELDS) {
    let rawValue = getDnaFieldValue(project, field.key);
    if (!rawValue) continue;
    const locked = Boolean(project.lockedDna[field.key]);

    // APE 1.2.2: Contextual scene override suppresses Visual DNA film grain without mutating stored DNA
    if (suppressFilmGrain && field.key === 'filmGrain') {
      const overrideReason =
        'Suprimido contextualmente en este prompt porque la escena prohíbe grano fílmico (ADN visual global intacto).';
      excluded.push({
        key: field.key,
        labelEs: field.label,
        englishLabel: field.englishLabel,
        locked,
        tier: 'irrelevant',
        operation: 'exclude',
        value: '',
        originalValue: rawValue,
        reasonEs: overrideReason,
      });
      trace.push({
        id: `trace_${field.key}`,
        operation: 'exclude',
        sourceAttributeKey: field.key,
        sourceLabelEs: field.label,
        locked,
        tier: 'irrelevant',
        originalCharCount: rawValue.length,
        resultingCharCount: 0,
        originalExcerpt: truncateExcerpt(rawValue),
        resultingExcerpt: '',
        reasonEs: overrideReason,
      });
      continue;
    }
    if (suppressFilmGrain && field.key === 'photographicTreatment') {
      rawValue = stripFilmGrainPhrases(rawValue);
      if (!rawValue) continue;
    }

    // APE 1.3.1: Suppress incompatible generic design-variation clauses locally when individual identity is active
    let hierarchySuppressedClauses: string[] = [];
    const originalUnfilteredValue = rawValue;
    if (
      field.key === 'characterDesign' &&
      identityHierarchy &&
      identityHierarchy.suppressedVariationClauses.length > 0
    ) {
      hierarchySuppressedClauses = identityHierarchy.suppressedVariationClauses;
      excludedClausesCount += hierarchySuppressedClauses.length;
      if (!identityHierarchy.filteredCharacterDesignText) {
        const hierarchyReason =
          'Cláusulas genéricas de variación de familia de diseño suprimidas localmente porque prevalece la identidad individual activa (ADN guardado intacto).';
        excluded.push({
          key: field.key,
          labelEs: field.label,
          englishLabel: field.englishLabel,
          locked,
          tier: 'irrelevant',
          operation: 'exclude',
          value: '',
          originalValue: originalUnfilteredValue,
          removedClauses: hierarchySuppressedClauses,
          reasonEs: hierarchyReason,
        });
        trace.push({
          id: `trace_${field.key}`,
          operation: 'exclude',
          sourceAttributeKey: field.key,
          sourceLabelEs: field.label,
          locked,
          tier: 'irrelevant',
          originalCharCount: originalUnfilteredValue.length,
          resultingCharCount: 0,
          originalExcerpt: truncateExcerpt(originalUnfilteredValue),
          resultingExcerpt: '',
          removedClauses: hierarchySuppressedClauses,
          reasonEs: hierarchyReason,
        });
        continue;
      }
      rawValue = identityHierarchy.filteredCharacterDesignText;
    }

    const { tier, reasonEs } = classifyDnaTier(
      field.key,
      rawValue,
      locked,
      visibility,
      activeRoles,
      sceneCombinedText
    );

    // 1. Exclude irrelevant categories EVEN IF LOCKED in source data (Locked != Always Included)
    if (tier === 'irrelevant') {
      excluded.push({
        key: field.key,
        labelEs: field.label,
        englishLabel: field.englishLabel,
        locked,
        tier,
        operation: 'exclude',
        value: '',
        originalValue: rawValue,
        reasonEs,
      });
      trace.push({
        id: `trace_${field.key}`,
        operation: 'exclude',
        sourceAttributeKey: field.key,
        sourceLabelEs: field.label,
        locked,
        tier,
        originalCharCount: rawValue.length,
        resultingCharCount: 0,
        originalExcerpt: truncateExcerpt(rawValue),
        resultingExcerpt: '',
        reasonEs,
      });
      continue;
    }

    // 2. Specialized Color Palette Compression + English Normalization
    if (field.key === 'colorPalette') {
      const paletteResult = compressColorPalette(
        project.visualDna.colorPalette,
        visibility,
        sceneCombinedText,
        isCompact ? 'compact' : 'balanced',
        locked
      );
      normalizationMappings.push(...paletteResult.normalizationMappings);
      normalizationWarnings.push(...paletteResult.normalizationWarnings);

      if (!paletteResult.formattedText) {
        excluded.push({
          key: field.key,
          labelEs: field.label,
          englishLabel: field.englishLabel,
          locked,
          tier: 'irrelevant',
          operation: 'exclude',
          value: '',
          originalValue: rawValue,
          reasonEs: paletteResult.reasonEs,
        });
        continue;
      }

      const removedSwatchLabels = paletteResult.excludedSwatches.map(
        (s) => `${s.name || s.hex} (${s.hex.toUpperCase()})`
      );
      excludedClausesCount += removedSwatchLabels.length;

      included.push({
        key: field.key,
        labelEs: field.label,
        englishLabel: field.englishLabel,
        locked,
        tier,
        operation: paletteResult.operation,
        value: paletteResult.formattedText,
        originalValue: rawValue,
        removedClauses: removedSwatchLabels.length ? removedSwatchLabels : undefined,
        reasonEs: paletteResult.reasonEs,
      });

      compressedLines.push({
        id: 'dna_colorPalette',
        key: 'colorPalette',
        englishLabel: isCompact ? 'Visible Palette' : 'Color Palette',
        locked,
        operation: paletteResult.operation,
        value: paletteResult.formattedText,
        sourceKeys: ['colorPalette'],
        targetSlot: 'visual_dna',
      });

      trace.push({
        id: 'trace_colorPalette',
        operation: paletteResult.operation,
        sourceAttributeKey: 'colorPalette',
        sourceLabelEs: field.label,
        locked,
        tier,
        originalCharCount: rawValue.length,
        resultingCharCount: paletteResult.formattedText.length,
        originalExcerpt: truncateExcerpt(rawValue),
        resultingExcerpt: truncateExcerpt(paletteResult.formattedText),
        removedClauses: removedSwatchLabels.length ? removedSwatchLabels : undefined,
        reasonEs: paletteResult.reasonEs,
      });
      continue;
    }

    // 3. Clause-Level Contextual Filtering
    const filtered = filterClausesByVisibility(rawValue, field.key, visibility, {
      preserveRestrictions: field.key === 'visualRestrictions',
    });
    excludedClausesCount += filtered.removedClauses.length;

    if (!filtered.keptText) {
      const allFilteredReason =
        'Todas las cláusulas de este atributo correspondían a elementos no visibles en este encuadre (ADN guardado intacto).';
      excluded.push({
        key: field.key,
        labelEs: field.label,
        englishLabel: field.englishLabel,
        locked,
        tier: 'irrelevant',
        operation: 'exclude',
        value: '',
        originalValue: rawValue,
        removedClauses: filtered.removedClauses,
        reasonEs: allFilteredReason,
      });
      trace.push({
        id: `trace_${field.key}`,
        operation: 'exclude',
        sourceAttributeKey: field.key,
        sourceLabelEs: field.label,
        locked,
        tier: 'irrelevant',
        originalCharCount: rawValue.length,
        resultingCharCount: 0,
        originalExcerpt: truncateExcerpt(rawValue),
        resultingExcerpt: '',
        removedClauses: filtered.removedClauses,
        reasonEs: allFilteredReason,
      });
      continue;
    }

    // Normalize filtered output to English without altering stored Visual DNA
    const normalizedFiltered = normalizeFieldOutput(filtered.keptText, field.label);

    // 4. Route overlapping Style/Genre/Period attributes for Semantic Merge
    if (
      field.key === 'artisticStyle' ||
      field.key === 'visualGenre' ||
      field.key === 'period'
    ) {
      styleMergeCandidates.push({
        key: field.key,
        labelEs: field.label,
        locked,
        raw: rawValue,
        filtered: normalizedFiltered,
        removed: filtered.removedClauses,
      });
      continue;
    }

    // 5. Route Look/Grading/Saturation-Contrast/Film Grain/Optics attributes for Distinct Preservation Merge
    if (
      field.key === 'colorGrading' ||
      field.key === 'saturationAndContrast' ||
      field.key === 'filmGrain' ||
      field.key === 'photographicTreatment'
    ) {
      lookMergeCandidates.push({
        key: field.key,
        labelEs: field.label,
        locked,
        raw: rawValue,
        filtered: normalizedFiltered,
        removed: filtered.removedClauses,
      });
      continue;
    }

    // 6. Individual attribute Preserve vs Summarize
    let finalText = normalizedFiltered;
    let operation: CompressionOperation =
      filtered.removedClauses.length > 0 ? 'summarize' : 'preserve';
    let finalReasonEs = reasonEs;

    if (field.key === 'characterDesign') {
      // APE 1.2: Protect ALL concrete visible identity features (including lateral mask panels, ornaments, robes)
      if (isCompact) {
        const summarized = summarizeAttributeText(normalizedFiltered, {
          maxClauses: 6,
          maxChars: 480,
          protectIdentityClauses: true,
        });
        if (summarized && summarized.length < normalizedFiltered.length * 0.92) {
          finalText = summarized;
          operation = 'summarize';
          finalReasonEs =
            'Identidad obligatoria visible (rasgos distintivos, accesorios y vestuario visible) preservada y condensada sin omitir atributos.';
        } else {
          operation = filtered.removedClauses.length > 0 ? 'summarize' : 'preserve';
          finalReasonEs =
            filtered.removedClauses.length > 0
              ? 'Identidad visible preservada íntegra; se filtraron cláusulas de cuerpo no visible.'
              : 'Identidad obligatoria de personaje preservada íntegra.';
        }
      } else if (isBalanced && filtered.removedClauses.length > 0) {
        finalReasonEs =
          'Identidad de personaje preservada; se filtraron cláusulas fuera de encuadre.';
      }
    } else if (field.key === 'visualRestrictions') {
      // APE 1.2.1: Never drop or split negative restrictions without preserving explicit negation
      // on every prohibited item, and preserve positive preservation directives intact.
      const parsedRestrictions = parseCoordinatedConstraintClauses(normalizedFiltered);
      const uniqueRestrTexts: string[] = [];
      const seenR = new Set<string>();
      for (const p of parsedRestrictions) {
        const key = `${p.polarity}:${p.text.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim()}`;
        if (!key || seenR.has(key)) continue;
        seenR.add(key);
        uniqueRestrTexts.push(p.text);
      }
      finalText =
        uniqueRestrTexts.length > 0
          ? joinSentencesCleanly(uniqueRestrTexts)
          : normalizedFiltered;
      operation =
        filtered.removedClauses.length > 0 || finalText.length < rawValue.length * 0.92
          ? 'summarize'
          : 'preserve';
      finalReasonEs =
        'Restricciones visuales globales preservadas con polaridad semántica íntegra.';
    } else if (field.key === 'materialsAndTextures') {
      const summarized = summarizeAttributeText(normalizedFiltered, {
        maxClauses: isCompact ? 4 : 6,
        maxChars: isCompact ? 240 : 380,
        protectIdentityClauses: true,
      });
      if (summarized && summarized.length < normalizedFiltered.length * 0.92) {
        finalText = summarized;
        operation = 'summarize';
      }
      if (filtered.removedClauses.length > 0) {
        finalReasonEs = `Materiales visibles conservados; se eliminaron ${filtered.removedClauses.length} cláusula(s) de superficies ocultas.`;
      } else if (operation === 'summarize') {
        finalReasonEs = 'Materiales táctiles visibles sintetizados para mayor claridad.';
      }
    } else if (field.key === 'lightingDirectionIntensity') {
      const summarized = summarizeAttributeText(normalizedFiltered, {
        maxClauses: isCompact ? 2 : 4,
        maxChars: isCompact ? 190 : 320,
        protectIdentityClauses: false,
      });
      if (summarized && summarized.length < normalizedFiltered.length * 0.92) {
        finalText = summarized;
        operation = 'summarize';
        finalReasonEs =
          filtered.removedClauses.length > 0
            ? `Iluminación sintetizada eliminando ${filtered.removedClauses.length} cláusula(s) de espacio oculto.`
            : 'Dirección lumínica sintetizada sin perder contraste ni motivación.';
      } else if (filtered.removedClauses.length > 0) {
        finalReasonEs = `Iluminación filtrada (${filtered.removedClauses.length} cláusula(s) de entorno oculto removidas).`;
      }
    } else if (field.key === 'atmosphericDensity') {
      const summarized = summarizeAttributeText(normalizedFiltered, {
        maxClauses: isCompact ? 2 : 3,
        maxChars: isCompact ? 140 : 240,
      });
      if (summarized && summarized.length < normalizedFiltered.length * 0.92) {
        finalText = summarized;
        operation = 'summarize';
        finalReasonEs = 'Atmósfera condensada al aire visible en el plano.';
      }
    } else {
      const summarized = summarizeAttributeText(normalizedFiltered, {
        maxClauses: isCompact ? 3 : 5,
        maxChars: isCompact ? 220 : 420,
        protectIdentityClauses: true,
      });
      if (summarized && summarized.length < normalizedFiltered.length * 0.92) {
        finalText = summarized;
        operation = 'summarize';
        finalReasonEs = 'Atributo contextual sintetizado preservando rasgos visibles clave.';
      }
    }

    const targetSlot =
      field.key === 'characterDesign'
        ? 'subject_identity'
        : field.key === 'lightingDirectionIntensity' ||
            field.key === 'atmosphericDensity'
          ? 'lighting_atmosphere'
          : field.key === 'visualRestrictions'
            ? 'restrictions'
            : 'visual_dna';

    const allRemovedForField = [
      ...hierarchySuppressedClauses,
      ...filtered.removedClauses,
    ];
    if (hierarchySuppressedClauses.length > 0) {
      operation = 'summarize';
      finalReasonEs = `Jerarquía de identidad aplicada: se suprimieron localmente ${hierarchySuppressedClauses.length} cláusula(s) de variación genérica conservando la lógica constructiva compartida.`;
    }

    included.push({
      key: field.key,
      labelEs: field.label,
      englishLabel: field.englishLabel,
      locked,
      tier,
      operation,
      value: finalText,
      originalValue: originalUnfilteredValue,
      removedClauses: allRemovedForField.length ? allRemovedForField : undefined,
      reasonEs: finalReasonEs,
    });

    compressedLines.push({
      id: `dna_${field.key}`,
      key: field.key,
      englishLabel: field.englishLabel,
      locked,
      operation,
      value: finalText,
      sourceKeys: [field.key],
      targetSlot,
    });

    trace.push({
      id: `trace_${field.key}`,
      operation,
      sourceAttributeKey: field.key,
      sourceLabelEs: field.label,
      locked,
      tier,
      originalCharCount: originalUnfilteredValue.length,
      resultingCharCount: finalText.length,
      originalExcerpt: truncateExcerpt(originalUnfilteredValue),
      resultingExcerpt: truncateExcerpt(finalText),
      removedClauses: allRemovedForField.length ? allRemovedForField : undefined,
      reasonEs: finalReasonEs,
    });
  }

  // 7. Semantic Merge Group A: Artistic Style + Visual Genre + Period (APE 1.2 preserves cinematic intent from visualGenre!)
  if (styleMergeCandidates.length > 0) {
    const hasStyleAndGenre =
      styleMergeCandidates.some((c) => c.key === 'artisticStyle') &&
      styleMergeCandidates.some((c) => c.key === 'visualGenre');
    const activeForMerge = isCompact && hasStyleAndGenre
      ? styleMergeCandidates.filter((c) => c.key !== 'period' || c.locked)
      : styleMergeCandidates;

    const omittedFromStyle = styleMergeCandidates.filter(
      (c) => !activeForMerge.includes(c)
    );
    for (const omitted of omittedFromStyle) {
      const meta = getFieldMeta(omitted.key);
      excluded.push({
        key: omitted.key,
        labelEs: meta.label,
        englishLabel: meta.englishLabel,
        locked: omitted.locked,
        tier: 'optional_descriptive',
        operation: 'exclude',
        value: '',
        originalValue: omitted.raw,
        removedClauses: omitted.removed.length ? omitted.removed : undefined,
        reasonEs:
          'Omitido en modo Compacto (no bloqueado) al estar ya cubierto por estilo artístico e intención cinematográfica.',
      });
      trace.push({
        id: `trace_${omitted.key}`,
        operation: 'exclude',
        sourceAttributeKey: omitted.key,
        sourceLabelEs: meta.label,
        locked: omitted.locked,
        tier: 'optional_descriptive',
        originalCharCount: omitted.raw.length,
        resultingCharCount: 0,
        originalExcerpt: truncateExcerpt(omitted.raw),
        resultingExcerpt: '',
        removedClauses: omitted.removed.length ? omitted.removed : undefined,
        reasonEs: 'Omitido en modo Compacto (cubierto por estilo y género visual).',
      });
    }

    if (activeForMerge.length === 1) {
      const single = activeForMerge[0];
      const meta = getFieldMeta(single.key);
      const isArtistic = single.key === 'artisticStyle';
      const summarized = summarizeAttributeText(single.filtered, {
        maxClauses: isArtistic ? (isCompact ? 6 : 8) : isCompact ? 2 : 4,
        maxChars: isArtistic ? (isCompact ? 360 : 520) : isCompact ? 180 : 300,
        protectIdentityClauses: true,
        protectStylePillars: isArtistic,
      });
      const op: CompressionOperation =
        summarized.length < single.raw.length * 0.92 ? 'summarize' : 'preserve';
      included.push({
        key: single.key,
        labelEs: meta.label,
        englishLabel: meta.englishLabel,
        locked: single.locked,
        tier: single.locked ? 'mandatory_identity' : 'contextual_relevant',
        operation: op,
        value: summarized,
        originalValue: single.raw,
        removedClauses: single.removed.length ? single.removed : undefined,
        reasonEs:
          single.removed.length > 0
            ? `Estilo sintetizado preservando pilares semánticos y eliminando ${single.removed.length} cláusula(s) no visibles.`
            : 'Pilares semánticos del estilo artístico preservados.',
      });
      compressedLines.push({
        id: `dna_${single.key}`,
        key: single.key,
        englishLabel: meta.englishLabel,
        locked: single.locked,
        operation: op,
        value: summarized,
        sourceKeys: [single.key],
        targetSlot: 'visual_dna',
      });
      trace.push({
        id: `trace_${single.key}`,
        operation: op,
        sourceAttributeKey: single.key,
        sourceLabelEs: meta.label,
        locked: single.locked,
        tier: single.locked ? 'mandatory_identity' : 'contextual_relevant',
        originalCharCount: single.raw.length,
        resultingCharCount: summarized.length,
        originalExcerpt: truncateExcerpt(single.raw),
        resultingExcerpt: truncateExcerpt(summarized),
        removedClauses: single.removed.length ? single.removed : undefined,
        reasonEs:
          single.removed.length > 0
            ? `Cláusulas no visibles eliminadas (${single.removed.length}) y pilares de estilo preservados.`
            : 'Pilares esenciales del estilo artístico preservados sin truncado destructivo.',
      });
    } else {
      const mergedText = mergeAttributeClauses(
        activeForMerge.map((c) => ({ key: c.key, text: c.filtered })),
        isCompact ? Math.max(6, activeForMerge.length + 3) : 8,
        isCompact ? 380 : 540
      );
      const anyLocked = activeForMerge.some((c) => c.locked);
      const combinedOriginalLen = activeForMerge.reduce((s, c) => s + c.raw.length, 0);
      const allRemoved = activeForMerge.flatMap((c) => c.removed);
      const mergedKeys = activeForMerge.map((c) => c.key);
      const mergedLabels = activeForMerge.map((c) => c.labelEs);

      for (const c of activeForMerge) {
        const meta = getFieldMeta(c.key);
        included.push({
          key: c.key,
          labelEs: meta.label,
          englishLabel: meta.englishLabel,
          locked: c.locked,
          tier:
            c.key === 'artisticStyle'
              ? 'mandatory_identity'
              : c.key === 'visualGenre'
                ? 'contextual_relevant'
                : 'optional_descriptive',
          operation: 'merge',
          value: mergedText,
          originalValue: c.raw,
          removedClauses: c.removed.length ? c.removed : undefined,
          reasonEs: `Fusionado en directriz estética e intención cinematográfica (${mergedLabels.join(' + ')}).`,
        });
      }

      compressedLines.push({
        id: 'dna_merged_style_era',
        key: 'merged_style_era',
        englishLabel: 'Visual Style & Cinematic Tone',
        locked: anyLocked,
        operation: 'merge',
        value: mergedText,
        sourceKeys: mergedKeys,
        targetSlot: 'visual_dna',
      });

      trace.push({
        id: 'trace_merged_style_era',
        operation: 'merge',
        sourceAttributeKey: 'artisticStyle',
        sourceLabelEs: mergedLabels.join(' + '),
        locked: anyLocked,
        tier: anyLocked ? 'mandatory_identity' : 'contextual_relevant',
        originalCharCount: combinedOriginalLen,
        resultingCharCount: mergedText.length,
        originalExcerpt: truncateExcerpt(activeForMerge.map((c) => c.raw).join(' | ')),
        resultingExcerpt: truncateExcerpt(mergedText),
        removedClauses: allRemoved.length ? allRemoved : undefined,
        mergedFromKeys: mergedKeys,
        mergedFromLabelsEs: mergedLabels,
        reasonEs: `Fusionados ${activeForMerge.length} atributos estilísticos preservando la intención cinematográfica sin inventar rasgos.`,
      });
    }
  }

  // 8. Semantic Merge Group B: Color Grading + Saturation/Contrast + Film Grain + Photographic Treatment
  // APE 1.2 fix: preserve every distinct technical treatment dimension concisely (never drop grain/contrast/saturation/optics!)
  if (lookMergeCandidates.length > 0) {
    const mergedLook = mergeDistinctTreatmentAttributes(
      lookMergeCandidates.map((c) => ({ key: c.key, text: c.filtered })),
      isCompact
    );
    const anyLocked = lookMergeCandidates.some((c) => c.locked);
    const combinedOriginalLen = lookMergeCandidates.reduce((s, c) => s + c.raw.length, 0);
    const allRemoved = lookMergeCandidates.flatMap((c) => c.removed);
    const mergedKeys = lookMergeCandidates.map((c) => c.key);
    const mergedLabels = lookMergeCandidates.map((c) => c.labelEs);

    if (lookMergeCandidates.length === 1) {
      const single = lookMergeCandidates[0];
      const meta = getFieldMeta(single.key);
      const op: CompressionOperation =
        mergedLook.length < single.raw.length * 0.92 ? 'summarize' : 'preserve';
      included.push({
        key: single.key,
        labelEs: meta.label,
        englishLabel: meta.englishLabel,
        locked: single.locked,
        tier: 'applicable_treatment',
        operation: op,
        value: mergedLook,
        originalValue: single.raw,
        removedClauses: single.removed.length ? single.removed : undefined,
        reasonEs: 'Tratamiento tonal/fotográfico preservado.',
      });
      compressedLines.push({
        id: `dna_${single.key}`,
        key: single.key,
        englishLabel: meta.englishLabel,
        locked: single.locked,
        operation: op,
        value: mergedLook,
        sourceKeys: [single.key],
        targetSlot: 'visual_dna',
      });
      trace.push({
        id: `trace_${single.key}`,
        operation: op,
        sourceAttributeKey: single.key,
        sourceLabelEs: meta.label,
        locked: single.locked,
        tier: 'applicable_treatment',
        originalCharCount: single.raw.length,
        resultingCharCount: mergedLook.length,
        originalExcerpt: truncateExcerpt(single.raw),
        resultingExcerpt: truncateExcerpt(mergedLook),
        removedClauses: single.removed.length ? single.removed : undefined,
        reasonEs: 'Tratamiento tonal/óptico preservado.',
      });
    } else {
      for (const c of lookMergeCandidates) {
        const meta = getFieldMeta(c.key);
        included.push({
          key: c.key,
          labelEs: meta.label,
          englishLabel: meta.englishLabel,
          locked: c.locked,
          tier: 'applicable_treatment',
          operation: 'merge',
          value: mergedLook,
          originalValue: c.raw,
          removedClauses: c.removed.length ? c.removed : undefined,
          reasonEs: `Preservado dentro del tratamiento fotográfico unificado (${mergedLabels.join(' + ')}).`,
        });
      }

      compressedLines.push({
        id: 'dna_merged_look_optics',
        key: 'merged_look_optics',
        englishLabel: 'Grading, Contrast & Photographic Finish',
        locked: anyLocked,
        operation: 'merge',
        value: mergedLook,
        sourceKeys: mergedKeys,
        targetSlot: 'visual_dna',
      });

      trace.push({
        id: 'trace_merged_look_optics',
        operation: 'merge',
        sourceAttributeKey: 'colorGrading',
        sourceLabelEs: mergedLabels.join(' + '),
        locked: anyLocked,
        tier: 'applicable_treatment',
        originalCharCount: combinedOriginalLen,
        resultingCharCount: mergedLook.length,
        originalExcerpt: truncateExcerpt(lookMergeCandidates.map((c) => c.raw).join(' | ')),
        resultingExcerpt: truncateExcerpt(mergedLook),
        removedClauses: allRemoved.length ? allRemoved : undefined,
        mergedFromKeys: mergedKeys,
        mergedFromLabelsEs: mergedLabels,
        reasonEs: `Fusionados ${lookMergeCandidates.length} atributos de etalonaje, saturación/contraste, grano y óptica preservando cada dimensión activa.`,
      });
    }
  }

  return {
    included,
    excluded,
    compressedLines,
    trace,
    excludedClausesCount,
    normalizationMappings,
    normalizationWarnings,
  };
}
