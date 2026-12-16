import {
  ADAPTIVE_PROMPT_MODE_OPTIONS,
  getSceneReferencePriorityMeta,
  getSceneReferenceRoleMeta,
  resolveAdaptivePromptConfig,
  resolveAutomaticFramingDefinition,
  resolveSceneReferenceControl,
} from '../../data/catalogs';
import {
  AdaptivePromptConfig,
  Project,
  Scene,
  VisualReference,
} from '../../types/project';
import { detectAndResolveConflicts } from './conflictResolver';
import {
  restoreMissingMandatoryAttributes,
  runFinalValidation,
} from './finalValidator';
import { normalizeToEnglish } from './languageNormalizer';
import { collectMandatoryConstraints } from './mandatoryConstraintRegistry';
import { getGenerativeModelProfile } from './modelProfiles';
import { resolveMorphologicalContinuity } from './morphologicalContinuity';
import { removePromptRedundancies } from './redundancyRemover';
import { compileReferenceFirstPrompt } from './referenceFirstCompiler';
import { evaluateReferenceIntelligence } from './referenceIntelligence';
import {
  buildConsolidatedReferenceIsolationRule,
  buildIsolatedReferenceDirectives,
} from './referenceIsolation';
import { analyzeReferenceRelationships } from './referenceScopeAnalyzer';
import { checkSceneSourceConsistency } from './sceneConsistency';
import { selectRelevantVisualDna } from './selectiveDna';
import {
  analyzeSubjectIntelligence,
  getSubjectCategoryMeta,
  SUBJECT_CATEGORY_OPTIONS,
} from './subjectIntelligence';
import {
  AdaptivePromptResult,
  AnimationPromptResult,
  LanguageNormalizationMapping,
  LanguageNormalizationWarning,
  PromptBlock,
  PromptDiagnostics,
  PromptValidationReport,
} from './types';
import { analyzeSceneVisibility } from './visibilityAnalyzer';

export * from './types';
export { buildContextualAnimationPrompt } from './animationPromptEngine';
export {
  analyzeSubjectIntelligence,
  SUBJECT_CATEGORY_OPTIONS,
  getSubjectCategoryMeta,
};

function clean(value?: string | null): string {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

function resolveOrderedRefs(project: Project, scene: Scene): VisualReference[] {
  const map = new Map(project.references.map((r) => [r.id, r]));
  const ids = scene.selectedReferenceIds ?? [];
  const seen = new Set<string>();
  const out: VisualReference[] = [];
  for (const id of ids) {
    if (seen.has(id)) continue;
    seen.add(id);
    const ref = map.get(id);
    if (ref) out.push(ref);
  }
  return out;
}

function detectNonPhotographicMedium(project: Project, scene: Scene): boolean {
  const hay = [
    project.visualDna.artisticStyle,
    project.visualDna.visualGenre,
    scene.composition,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return /\b(oil\s+painting|watercolor|anime|manga|2d\s+illustration|cel[\s-]?shaded|gouache|charcoal\s+drawing|woodcut|pixel\s+art|claymation|stop[\s-]?motion|acuarela|pintura\s+al\s+[oó]leo|ilustraci[oó]n\s+2d)\b/i.test(
    hay
  );
}

export function runAdaptivePromptEngine(
  project: Project,
  scene: Scene,
  configOverride?: Partial<AdaptivePromptConfig>
): AdaptivePromptResult {
  const baseConfig = resolveAdaptivePromptConfig(scene);
  const config: AdaptivePromptConfig = {
    ...baseConfig,
    ...(configOverride ?? {}),
  };

  const orderedRefs = resolveOrderedRefs(project, scene);
  const framingSpec = resolveAutomaticFramingDefinition(scene, project);
  const visibility = analyzeSceneVisibility(project, scene, framingSpec, orderedRefs);
  const subjectProfile =
    visibility.subjectProfile ?? analyzeSubjectIntelligence(project, scene, orderedRefs);
  const morphologicalContinuity = resolveMorphologicalContinuity(
    project,
    scene,
    orderedRefs,
    subjectProfile
  );
  const referenceRelationships = analyzeReferenceRelationships(scene, orderedRefs);
  const referenceIntelligence = evaluateReferenceIntelligence(
    project,
    scene,
    orderedRefs,
    framingSpec,
    visibility,
    config.modelProfile,
    morphologicalContinuity
  );

  const manifestRefIdSet = new Set(referenceIntelligence.manifest.map((m) => m.refId));
  const activeRefs =
    referenceIntelligence.manifest.length > 0
      ? orderedRefs.filter((r) => manifestRefIdSet.has(r.id))
      : orderedRefs;

  const conflictAnalysis = detectAndResolveConflicts(
    project,
    scene,
    framingSpec,
    activeRefs,
    config,
    referenceRelationships
  );

  const selectiveDna = selectRelevantVisualDna(
    project,
    scene,
    framingSpec,
    activeRefs,
    config,
    visibility,
    {
      suppressDnaFilmGrain: conflictAnalysis.suppressDnaFilmGrain,
    }
  );

  const normalizationMappings: LanguageNormalizationMapping[] = [
    ...selectiveDna.normalizationMappings,
  ];
  const normalizationWarnings: LanguageNormalizationWarning[] = [
    ...selectiveDna.normalizationWarnings,
  ];

  const norm = (raw: string | undefined, labelEs: string): string => {
    const t = clean(raw);
    if (!t) return '';
    const res = normalizeToEnglish(t, labelEs);
    normalizationMappings.push(...res.mappings);
    if (res.warning) normalizationWarnings.push(res.warning);
    return res.normalizedText;
  };

  const isNonPhotographic = detectNonPhotographicMedium(project, scene);
  const modelProfile = getGenerativeModelProfile(config.modelProfile);
  const modeMeta =
    ADAPTIVE_PROMPT_MODE_OPTIONS.find((m) => m.id === config.promptMode) ??
    ADAPTIVE_PROMPT_MODE_OPTIONS[0];

  const mandatoryConstraints = collectMandatoryConstraints(
    project,
    scene,
    framingSpec,
    activeRefs,
    selectiveDna
  );

  let optimizedPrompt = '';
  let baselinePrompt = '';
  let removedRedundancies: PromptDiagnostics['removedRedundancies'] = [];
  let restoredIds = new Set<string>();

  if (config.promptMode === 'reference_first') {
    const compiled = compileReferenceFirstPrompt({
      project,
      scene,
      orderedRefs: activeRefs,
      framingSpec,
      subjectProfile,
      morphologicalContinuity,
      isNonPhotographic,
      modelProfile: config.modelProfile,
    });
    optimizedPrompt = compiled.prompt;
    baselinePrompt = compiled.prompt;
    normalizationMappings.push(...compiled.normalizationMappings);
    normalizationWarnings.push(...compiled.normalizationWarnings);
  } else {
    const refDirectives = buildIsolatedReferenceDirectives(
      scene,
      activeRefs,
      framingSpec,
      config,
      conflictAnalysis.deprioritizedRefIds,
      visibility,
      { mappings: normalizationMappings, warnings: normalizationWarnings }
    );

    const blocks: PromptBlock[] = [];

    if (refDirectives.length > 0) {
      const refLines = refDirectives.map((d) =>
        config.promptMode === 'compact' ? d.compactInstruction : d.instruction
      );
      if (config.referenceIsolation) {
        const isoRule = buildConsolidatedReferenceIsolationRule(
          refDirectives,
          framingSpec,
          config.promptMode === 'compact',
          scene.referenceIntelligence?.compositionIsolation
        );
        if (isoRule) refLines.push(isoRule);
      }
      blocks.push({
        id: 'references',
        heading: 'Visual References',
        lines: refLines,
        protected: true,
      });
    }

    const framingLines: string[] = [];
    framingLines.push(
      `- Shot & Framing: ${framingSpec.shotLabelEn} (${framingSpec.shotCode}), ${scene.cameraAngle || 'eye-level'}, ${scene.focalLength || '50mm'} lens, ${scene.aspectRatio} aspect ratio.`
    );
    if (framingSpec.enabled && framingSpec.summaryEn) {
      framingLines.push(`- Framing Lock: ${framingSpec.summaryEn}`);
    }
    const compEn = norm(scene.composition, 'Composición');
    if (compEn) framingLines.push(`- Composition: ${compEn}`);
    blocks.push({
      id: 'shot_framing',
      heading: 'Framing & Camera',
      lines: framingLines,
      protected: true,
    });

    const sceneLines: string[] = [];
    const narrativeEn = norm(scene.narrativeDescription, 'Descripción narrativa');
    const actionEn = norm(scene.subjectAction, 'Acción del sujeto');
    const charsEn = norm(scene.charactersInvolved, 'Sujetos');
    const envEn = norm(scene.locationAndEnvironment, 'Entorno');
    if (narrativeEn) sceneLines.push(`- Scene Intent: ${narrativeEn}`);
    if (charsEn) sceneLines.push(`- Subject: ${charsEn}`);
    if (actionEn) sceneLines.push(`- Subject State / Action: ${actionEn}`);
    if (envEn) sceneLines.push(`- Environment: ${envEn}`);
    if (sceneLines.length > 0) {
      blocks.push({
        id: 'scene_action',
        heading: 'Scene & Subject',
        lines: sceneLines,
      });
    }

    const identityLines = selectiveDna.compressedLines
      .filter((l) => l.targetSlot === 'subject_identity')
      .map((l) => `- ${l.englishLabel}: ${l.value}`);
    if (morphologicalContinuity.appliesToScene && morphologicalContinuity.compactDirectiveEn) {
      identityLines.push(`- Morphological Continuity: ${morphologicalContinuity.compactDirectiveEn}`);
    }
    if (identityLines.length > 0) {
      blocks.push({
        id: 'subject_identity',
        heading: 'Subject Identity',
        lines: identityLines,
      });
    }

    const dnaLines = selectiveDna.compressedLines
      .filter((l) => l.targetSlot === 'visual_dna')
      .map((l) => `- ${l.englishLabel}: ${l.value}`);
    if (dnaLines.length > 0) {
      blocks.push({
        id: 'visual_dna',
        heading: 'Visual DNA',
        lines: dnaLines,
      });
    }

    const lightLines = selectiveDna.compressedLines
      .filter((l) => l.targetSlot === 'lighting_atmosphere')
      .map((l) => `- ${l.englishLabel}: ${l.value}`);
    const sceneLightEn = norm(scene.lighting, 'Iluminación de escena');
    const sceneAtmoEn = norm(scene.atmosphere, 'Atmósfera de escena');
    if (sceneLightEn && !conflictAnalysis.suppressSceneLighting) {
      lightLines.unshift(`- Scene Lighting: ${sceneLightEn}`);
    }
    if (sceneAtmoEn) {
      lightLines.push(`- Scene Atmosphere: ${sceneAtmoEn}`);
    }
    if (lightLines.length > 0) {
      blocks.push({
        id: 'lighting_atmosphere',
        heading: 'Lighting & Atmosphere',
        lines: lightLines,
      });
    }

    const restrLines = selectiveDna.compressedLines
      .filter((l) => l.targetSlot === 'restrictions')
      .map((l) => `- ${l.value}`);
    const sceneNegEn = norm(scene.negativeInstructions, 'Restricciones de escena');
    if (sceneNegEn) restrLines.unshift(`- ${sceneNegEn}`);
    if (restrLines.length > 0) {
      blocks.push({
        id: 'restrictions',
        heading: 'Restrictions',
        lines: restrLines,
      });
    }

    const formatCtx = {
      projectName: project.name,
      sceneNumber: scene.number,
      sceneName: scene.name,
      aspectRatio: scene.aspectRatio,
      resolution: scene.resolution,
      durationSeconds: scene.durationSeconds,
      shotCode: framingSpec.shotCode,
      shotLabelEn: framingSpec.shotLabelEn,
      framingLockEnabled: framingSpec.enabled,
      promptMode: config.promptMode,
      compositionFirst: config.compositionFirst,
      referenceIsolation: config.referenceIsolation,
      hasReferences: activeRefs.length > 0,
      isNonPhotographic,
      requestsCinematicStyle: !isNonPhotographic,
    };

    baselinePrompt = modelProfile.formatPrompt(blocks, formatCtx);

    const dedup = removePromptRedundancies(blocks, config.redundancyRemoval, config.promptMode);
    removedRedundancies = dedup.removed;

    const prelimPrompt = modelProfile.formatPrompt(dedup.blocks, formatCtx);
    const prelimCheck = runFinalValidation({
      scene,
      framingSpec,
      finalPrompt: prelimPrompt,
      mandatoryConstraints,
      restoredIds: new Set<string>(),
      referenceRelationships,
      normalizationMappings,
      normalizationWarnings,
      sceneConsistencyWarnings: [],
      promptMode: config.promptMode,
    });

    const missingRestorable = prelimCheck.coverageReport.items
      .filter((i) => i.status === 'missing' && i.constraint.restorable)
      .map((i) => i.constraint);

    if (missingRestorable.length > 0) {
      const restored = restoreMissingMandatoryAttributes(dedup.blocks, missingRestorable);
      restoredIds = restored.restoredIds;
      optimizedPrompt = modelProfile.formatPrompt(restored.blocks, formatCtx);
    } else {
      optimizedPrompt = prelimPrompt;
    }
  }

  const sceneConsistencyWarnings = checkSceneSourceConsistency(
    project,
    scene,
    framingSpec,
    activeRefs.length
  );

  const finalVal = runFinalValidation({
    scene,
    framingSpec,
    finalPrompt: optimizedPrompt,
    mandatoryConstraints,
    restoredIds,
    referenceRelationships,
    normalizationMappings,
    normalizationWarnings,
    sceneConsistencyWarnings,
    promptMode: config.promptMode,
  });

  const targetRange = modelProfile.lengthTargets[config.promptMode] ?? null;
  const optLen = optimizedPrompt.length;
  const baseLen = Math.max(1, baselinePrompt.length);
  const deltaPercent = Math.round(((optLen - baseLen) / baseLen) * 100);
  const storedLen = scene.generatedPrompt?.trim() ? scene.generatedPrompt.trim().length : null;
  const deltaVsStoredPercent =
    storedLen && storedLen > 0 ? Math.round(((optLen - storedLen) / storedLen) * 100) : null;

  let lengthStatus: PromptDiagnostics['lengthStatus'] = 'unbounded';
  let lengthWarningEs: string | undefined;
  if (targetRange) {
    if (optLen > targetRange.max) {
      lengthStatus = 'above_target';
      lengthWarningEs = `Prompt por encima del objetivo sugerido (${optLen} vs ${targetRange.max} chars).`;
    } else if (optLen < targetRange.min) {
      lengthStatus = 'below_target';
    } else {
      lengthStatus = 'within_target';
    }
  }

  const validationReport: PromptValidationReport = {
    engineVersion: '1.3.2',
    mode: 'image',
    sourceKeyframePriorityActive: false,
    sourceKeyframeStatusEs: 'Modo imagen fija: prioridad a referencias maestras y encuadre de escena.',
    detectedContradictions: conflictAnalysis.conflicts
      .filter((c) => c.severity === 'mandatory_warning')
      .map((c) => ({
        id: c.id,
        categoryLabelEs: c.domainLabelEs,
        titleEs: c.titleEs,
        detailEs: c.descriptionEs,
        severity: 'warning',
      })),
    autoResolvedConflicts: conflictAnalysis.conflicts
      .filter((c) => c.severity === 'auto_resolved')
      .map((c) => ({
        id: c.id,
        categoryLabelEs: c.domainLabelEs,
        titleEs: c.titleEs,
        detailEs: c.resolutionEs,
        severity: 'resolved',
      })),
    appliedOverrides: (conflictAnalysis.appliedOverridesEs ?? []).map((text, idx) => ({
      id: `ovr_${idx}`,
      categoryLabelEs: 'Prioridad aplicada',
      titleEs: text,
      detailEs: text,
      severity: 'info',
    })),
    suppressedIrrelevant: selectiveDna.excluded.map((ex) => ({
      id: `sup_${ex.key}`,
      categoryLabelEs: ex.labelEs,
      titleEs: `${ex.labelEs} omitido por visibilidad`,
      detailEs: ex.reasonEs,
      severity: 'info',
    })),
    activeCinematicEffects: [],
    unresolvedWarnings: finalVal.findings
      .filter((f) => f.severity === 'error' || f.severity === 'warning')
      .map((f) => ({
        id: f.id,
        categoryLabelEs: f.domainLabelEs,
        titleEs: f.titleEs,
        detailEs: f.detailEs,
        severity: f.severity === 'error' ? 'error' : 'warning',
      })),
  };

  const activeReferenceRoles = activeRefs.map((ref, idx) => {
    const ctrl = resolveSceneReferenceControl(scene, ref);
    const roleMeta = getSceneReferenceRoleMeta(ctrl.role);
    const prioMeta = getSceneReferencePriorityMeta(ctrl.priority);
    return {
      orderNumber: idx + 1,
      refId: ref.id,
      refName: ref.name || ref.fileName,
      roleLabelEs: roleMeta.label,
      priorityLabelEs: prioMeta.label,
    };
  });

  const diagnostics: PromptDiagnostics = {
    engineVersion: '1.3.2',
    originalCharCount: baseLen,
    unoptimizedCharCount: baseLen,
    storedPromptCharCount: storedLen,
    storedPromptIsApproved: scene.status === 'approved',
    deltaVsStoredPercent,
    optimizedCharCount: optLen,
    deltaPercent,
    visibilityProfile: visibility,
    subjectProfile,
    includedDnaCategories: selectiveDna.included,
    excludedDnaCategories: selectiveDna.excluded,
    compressionTrace: selectiveDna.trace,
    excludedClausesCount: selectiveDna.excludedClausesCount,
    activeReferenceRoles,
    referenceRelationships,
    removedRedundancies,
    detectedConflicts: conflictAnalysis.conflicts,
    sceneConsistencyWarnings,
    constraintCoverage: finalVal.coverageReport,
    languageNormalizationMappings: normalizationMappings,
    languageNormalizationWarnings: normalizationWarnings,
    validationFindings: finalVal.findings,
    validationReport,
    targetLengthRange: targetRange,
    lengthStatus,
    lengthWarningEs,
    technicalDeliveryNoteEs: finalVal.technicalDeliveryNoteEs,
    semanticEngineNoteEs:
      config.promptMode === 'reference_first'
        ? 'Modo Referencia Primero: prioriza fidelidad visual directa a las referencias adjuntas.'
        : `Motor Adaptativo APE 1.3.2 (${modeMeta.label}) para ${modelProfile.name}.`,
    modelProfileId: config.modelProfile,
    modelProfileLabel: modelProfile.name,
    promptMode: config.promptMode,
    promptModeLabelEs: modeMeta.label,
    referenceIntelligence,
    morphologicalContinuity,
  };

  return {
    optimizedPrompt,
    baselinePrompt,
    diagnostics,
    config,
  };
}

export type { AdaptivePromptResult, AnimationPromptResult };
