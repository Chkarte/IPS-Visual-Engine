import {
  getSceneReferencePriorityMeta,
  getSceneReferenceRoleMeta,
  ResolvedFramingDefinition,
  resolveSceneReferenceControl,
  resolveSceneReferenceIntelligence,
} from '../../data/catalogs';
import {
  GenerativeModelProfileId,
  Project,
  ReferenceIntelligenceClass,
  ReferenceTaxonomyCategory,
  Scene,
  SceneReferencePriority,
  SceneReferenceRole,
  VisualReference,
} from '../../types/project';
import { getGenerativeModelProfile } from './modelProfiles';
import { detectReferenceSourceFramingFromMetadata } from './referenceDescriptionParser';
import {
  ModelReferenceBudgetGuidance,
  ReferenceCropRecommendation,
  ReferenceDiagnosticFinding,
  ReferenceIntelligenceEvaluationItem,
  ReferenceIntelligenceResult,
  ReferenceManifestItem,
  ResolvedMorphologicalContinuity,
  SceneVisibilityProfile,
} from './types';

const MODEL_SOFT_LIMITS: Record<GenerativeModelProfileId, { softLimit: number; rangeEs: string }> = {
  google_flow_nano_banana: { softLimit: 4, rangeEs: '2–4 referencias (Nano Banana Pro / Flow)' },
  google_flow_veo: { softLimit: 3, rangeEs: '1–3 referencias (Veo / Flow)' },
  adobe_firefly: { softLimit: 3, rangeEs: '1–3 referencias (Firefly)' },
  midjourney: { softLimit: 3, rangeEs: '1–3 referencias (Midjourney)' },
  kling_ai: { softLimit: 3, rangeEs: '1–3 referencias (Kling)' },
  universal: { softLimit: 4, rangeEs: '2–4 referencias (Universal)' },
};

const CLASSIFICATION_LABELS_ES: Record<ReferenceIntelligenceClass, string> = {
  essential: 'Esencial',
  supporting: 'Soporte',
  redundant_or_weak: 'Redundante / Débil',
  text_preferred: 'Preferible en texto',
};

function classifyTaxonomy(role: SceneReferenceRole): {
  category: ReferenceTaxonomyCategory;
  labelEs: string;
} {
  if (
    role === 'character_identity' ||
    role === 'mask_object_design' ||
    role === 'visual_continuity'
  ) {
    return { category: 'exact_subject_identity', labelEs: 'Identidad exacta / Continuidad' };
  }
  if (role === 'character_design_language' || role === 'costume_accessories' || role === 'pose') {
    return { category: 'design_family', labelEs: 'Familia de diseño' };
  }
  return { category: 'environment_material_atmosphere', labelEs: 'Entorno / Material / Atmósfera' };
}

function scoreReference(
  ref: VisualReference,
  role: SceneReferenceRole,
  priority: SceneReferencePriority,
  visibility: SceneVisibilityProfile
): number {
  let score = priority === 'high' ? 85 : priority === 'medium' ? 62 : 40;

  if (role === 'visual_continuity') score += 12;
  if (role === 'character_identity' || role === 'mask_object_design') score += 10;
  if (role === 'architectural' && visibility.architectureVisible) score += 6;
  if (role === 'materials_textures' && visibility.objectDetailFocus) score += 6;
  if ((role === 'lighting_atmosphere' || role === 'atmosphere') && visibility.atmosphereVisible) score += 4;
  if (ref.description?.trim()) score += 3;

  return Math.min(100, Math.max(10, score));
}

export function evaluateReferenceIntelligence(
  project: Project,
  scene: Scene,
  orderedRefs: VisualReference[],
  framingSpec: ResolvedFramingDefinition,
  visibility: SceneVisibilityProfile,
  modelProfileId: GenerativeModelProfileId,
  morphologicalContinuity?: ResolvedMorphologicalContinuity
): ReferenceIntelligenceResult {
  const refIntelConfig = resolveSceneReferenceIntelligence(scene);
  const modelProfile = getGenerativeModelProfile(modelProfileId);
  const limitMeta = MODEL_SOFT_LIMITS[modelProfileId] ?? MODEL_SOFT_LIMITS.universal;

  const modelBudgetGuidance: ModelReferenceBudgetGuidance = {
    modelProfileId,
    modelName: modelProfile.name,
    recommendedSoftLimit: limitMeta.softLimit,
    recommendedRangeLabelEs: limitMeta.rangeEs,
    capabilityStatus: 'configurable_recommendation_unverified',
    uncertaintyNoteEs: `Presupuesto recomendado orientativo (${limitMeta.rangeEs}) para ${modelProfile.name}.`,
  };

  let effectiveBudgetLimit: number | null = null;
  if (refIntelConfig.budget.mode === 'user_limit') {
    effectiveBudgetLimit = Math.max(1, refIntelConfig.budget.maxReferences ?? limitMeta.softLimit);
  } else if (refIntelConfig.budget.mode === 'automatic') {
    effectiveBudgetLimit = limitMeta.softLimit;
  } else {
    effectiveBudgetLimit = null;
  }

  const evaluations: ReferenceIntelligenceEvaluationItem[] = [];
  const manifest: ReferenceManifestItem[] = [];
  const textualGuidanceLines: ReferenceIntelligenceResult['textualGuidanceLines'] = [];
  const cropRecommendations: ReferenceCropRecommendation[] = [];
  const diagnostics: ReferenceDiagnosticFinding[] = [];

  const scoredItems = orderedRefs.map((ref, idx) => {
    const control = resolveSceneReferenceControl(scene, ref);
    const roleMeta = getSceneReferenceRoleMeta(control.role);
    const prioMeta = getSceneReferencePriorityMeta(control.priority);
    const taxonomy = classifyTaxonomy(control.role);
    const sourceFramingTag = detectReferenceSourceFramingFromMetadata(ref, control);
    const relevanceScore = scoreReference(ref, control.role, control.priority, visibility);

    let classification: ReferenceIntelligenceClass = 'supporting';
    if (
      control.priority === 'high' ||
      control.role === 'character_identity' ||
      control.role === 'mask_object_design' ||
      control.role === 'visual_continuity'
    ) {
      classification = 'essential';
    } else if (control.priority === 'low') {
      classification = 'text_preferred';
    }

    return {
      ref,
      idx,
      control,
      roleMeta,
      prioMeta,
      taxonomy,
      sourceFramingTag,
      relevanceScore,
      classification,
    };
  });

  const forceAll =
    refIntelConfig.selectionStrategy === 'manual_selection' || effectiveBudgetLimit === null;

  const rankedIndices = [...scoredItems]
    .sort((a, b) => b.relevanceScore - a.relevanceScore || a.idx - b.idx)
    .map((item) => item.idx);

  const includedIndexSet = new Set<number>();
  if (forceAll) {
    scoredItems.forEach((item) => includedIndexSet.add(item.idx));
  } else {
    const cap = effectiveBudgetLimit ?? scoredItems.length;
    for (const idx of rankedIndices) {
      if (includedIndexSet.size >= cap) break;
      includedIndexSet.add(idx);
    }
  }

  let orderCounter = 0;

  for (const item of scoredItems) {
    const {
      ref,
      idx,
      control,
      roleMeta,
      prioMeta,
      taxonomy,
      sourceFramingTag,
      relevanceScore,
      classification,
    } = item;

    const includedInFinalManifest = includedIndexSet.has(idx);
    const convertedToTextGuidance =
      !includedInFinalManifest &&
      refIntelConfig.budget.convertSupportingToText &&
      Boolean((ref.description || control.instructions || '').trim());

    const textualLine = convertedToTextGuidance
      ? (control.instructions || ref.description || '').trim()
      : undefined;

    if (convertedToTextGuidance && textualLine) {
      textualGuidanceLines.push({
        refId: ref.id,
        refName: ref.name || ref.fileName,
        role: control.role,
        targetSlot:
          control.role === 'lighting_atmosphere' ||
          control.role === 'lighting' ||
          control.role === 'atmosphere'
            ? 'lighting_atmosphere'
            : control.role === 'character_identity' || control.role === 'mask_object_design'
              ? 'subject_identity'
              : 'visual_dna',
        textEn: textualLine,
      });
    }

    const isPreparedDerived = Boolean(ref.derivedFromReferenceId);
    const hasContinuityDescription = Boolean(ref.description?.trim());

    evaluations.push({
      refId: ref.id,
      refName: ref.name || ref.fileName,
      role: control.role,
      roleLabelEs: roleMeta.label,
      priority: control.priority,
      classification,
      classificationLabelEs: CLASSIFICATION_LABELS_ES[classification],
      relevanceScore,
      includedInFinalManifest,
      convertedToTextGuidance,
      textualGuidanceLine: textualLine,
      isPreparedDerived,
      originalRefId: ref.derivedFromReferenceId,
      sourceFramingTag,
      hasContinuityDescription,
      reasonEs: includedInFinalManifest
        ? `Incluida en el manifiesto como ${CLASSIFICATION_LABELS_ES[classification].toLowerCase()} (${roleMeta.label}).`
        : convertedToTextGuidance
          ? 'Excede el presupuesto de referencias: convertida a directriz textual.'
          : 'Excede el presupuesto de referencias activo.',
      isMetadataBased: true,
      taxonomyCategory: taxonomy.category,
      taxonomyLabelEs: taxonomy.labelEs,
    });

    if (includedInFinalManifest) {
      orderCounter += 1;
      manifest.push({
        orderNumber: orderCounter,
        refId: ref.id,
        originalRefId: ref.derivedFromReferenceId,
        isPreparedDerived,
        refName: ref.name || ref.fileName,
        fileName: ref.fileName,
        dataUrl: ref.dataUrl,
        role: control.role,
        roleLabelEs: roleMeta.label,
        roleEnglish: roleMeta.englishLabel,
        priority: control.priority,
        priorityLabelEs: prioMeta.label,
        classification,
        classificationLabelEs: CLASSIFICATION_LABELS_ES[classification],
        sourceFramingTag,
        reasonEs: `${roleMeta.label} (${prioMeta.label})`,
        taxonomyCategory: taxonomy.category,
        taxonomyLabelEs: taxonomy.labelEs,
      });
    }

    if (
      includedInFinalManifest &&
      (sourceFramingTag === 'turnaround' || sourceFramingTag === 'full_body') &&
      (framingSpec.shotSize === 'close_up' || framingSpec.shotSize === 'extreme_close_up') &&
      (control.role === 'character_identity' || control.role === 'mask_object_design')
    ) {
      const preparedRef = project.references.find((r) => r.derivedFromReferenceId === ref.id);
      cropRecommendations.push({
        refId: ref.id,
        refName: ref.name || ref.fileName,
        sourceFramingTag,
        targetShotSize: framingSpec.shotSize,
        recommendedLabelEs: 'Recorte recomendado para plano cerrado',
        reasonEs: `La referencia "${ref.name}" es de cuerpo/vehículo completo y esta escena usa ${framingSpec.shotCode}.`,
        isMetadataBased: true,
        suggestedCrop: { x: 0.15, y: 0.08, width: 0.7, height: 0.55 },
        hasPreparedDerivedAsset: Boolean(preparedRef),
        preparedRefId: preparedRef?.id,
      });
    }
  }

  if (manifest.length > limitMeta.softLimit) {
    diagnostics.push({
      id: 'ref_diag_complexity',
      code: 'excessive_reference_complexity',
      severity: 'warning',
      nature: 'heuristic',
      titleEs: `Manifiesto con ${manifest.length} referencias (recomendado ≤ ${limitMeta.softLimit})`,
      detailEs: `Se están enviando ${manifest.length} imágenes a ${modelProfile.name}. Mantener ≤ ${limitMeta.softLimit} referencias mejora la fidelidad geométrica.`,
      recommendationEs: 'Conserva la referencia maestra + la escena anterior aprobada y pasa detalles secundarios a texto.',
      isMetadataBased: true,
    });
  }

  if (morphologicalContinuity?.continuityConflicts?.length) {
    for (const conflict of morphologicalContinuity.continuityConflicts) {
      diagnostics.push({
        id: `ref_diag_morph_${conflict.code}`,
        code: conflict.code,
        severity: conflict.autoResolved ? 'info' : 'warning',
        nature: 'deterministic',
        titleEs: conflict.titleEs,
        detailEs: conflict.detailEs,
        recommendationEs: conflict.recommendationEs,
        autoResolved: conflict.autoResolved,
        isMetadataBased: true,
      });
    }
  }

  const essentialCount = evaluations.filter((e) => e.classification === 'essential').length;
  const supportingCount = evaluations.filter((e) => e.classification === 'supporting').length;
  const convertedToTextCount = evaluations.filter((e) => e.convertedToTextGuidance).length;

  return {
    selectionStrategy: refIntelConfig.selectionStrategy,
    budgetMode: refIntelConfig.budget.mode,
    effectiveBudgetLimit,
    modelBudgetGuidance,
    selectedCount: orderedRefs.length,
    manifestCount: manifest.length,
    essentialCount,
    supportingCount,
    convertedToTextCount,
    evaluations,
    manifest,
    textualGuidanceLines,
    cropRecommendations,
    diagnostics,
    manifestConsistencyOk: true,
    summaryEs:
      manifest.length === 0
        ? 'Sin referencias visuales activas en esta escena.'
        : `${manifest.length} referencia(s) en el manifiesto ordenado (${essentialCount} esencial(es), ${supportingCount} de soporte).`,
    metadataDisclaimerEs:
      'La clasificación de referencias se basa en los roles, prioridades y descripciones registradas en el proyecto.',
  };
}
