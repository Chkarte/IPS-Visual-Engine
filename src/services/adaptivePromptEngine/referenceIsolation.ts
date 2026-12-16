import {
  getSceneReferencePriorityMeta,
  getSceneReferenceRoleMeta,
  ResolvedFramingDefinition,
  resolveSceneCompositionIsolation,
  resolveSceneReferenceControl,
} from '../../data/catalogs';
import {
  AdaptivePromptConfig,
  ReferenceIntelligenceClass,
  Scene,
  SceneCompositionIsolationConfig,
  SceneReferenceRole,
  VisualReference,
} from '../../types/project';
import { normalizeToEnglish } from './languageNormalizer';
import { compileRoleRelevantReferenceDescription } from './referenceDescriptionParser';
import { detectReferenceScopes } from './referenceScopeAnalyzer';
import { filterClausesByVisibility } from './semanticCompressor';
import {
  IsolatedReferenceDirective,
  LanguageNormalizationMapping,
  LanguageNormalizationWarning,
  SceneVisibilityProfile,
} from './types';
import { filterInstructionsByContextualVisibility } from './visibilityAnalyzer';

export interface ReferenceIsolationOptions {
  manifestMetaByRefId?: Map<
    string,
    {
      classification: ReferenceIntelligenceClass;
      isPreparedDerived: boolean;
      originalRefId?: string;
    }
  >;
  compositionIsolation?: SceneCompositionIsolationConfig;
}

const MULTI_SUBJECT_REF_PATTERN =
  /\b(two\s+|three\s+|four\s+|pair\s+of|duo\b|trio\b|group\s+of|multiple\s+(?:characters?|robots?|figures?|subjects?|units?)|lineup|ensemble|cast\b|dos\s+|tres\s+|grupo\s+de|m[uú]ltiples\s+(?:personajes?|robots?|figuras?))\b/i;

const COMPOSITION_ROLES = new Set<SceneReferenceRole>([
  'composition',
  'framing',
  'composition_framing',
]);

const CONTINUITY_DETAIL_ROLES = new Set<SceneReferenceRole>([
  'character_identity',
  'mask_object_design',
  'character_design_language',
  'costume_accessories',
  'materials_textures',
  'architectural',
  'custom',
]);

function cleanText(value: string | undefined): string {
  return (value ?? '').trim();
}

function padRefNumber(n: number): string {
  return String(n).padStart(2, '0');
}

function stripTrailingPeriod(text: string): string {
  return text.trim().replace(/\.+$/, '');
}

function buildCompactRolePurpose(
  role: SceneReferenceRole,
  framingSpec: ResolvedFramingDefinition
): string {
  switch (role) {
    case 'character_identity':
      return 'individual character identity, morphology, and distinctive features only';
    case 'character_design_language':
      return 'shared morphological family (structural anatomy, characteristic proportions, construction logic, material language, and shading/linework treatment) for a distinct new individual; do not clone exact identity, accessories, pose, framing, or subject count';
    case 'mask_object_design':
      return 'exact mask/object geometry, silhouette, and surface craftsmanship only';
    case 'pose':
      return 'subject posture, gesture, and orientation only';
    case 'composition':
      return framingSpec.enabled
        ? `compositional balance adapted inside locked ${framingSpec.shotCode} framing`
        : 'compositional balance and visual flow only';
    case 'framing':
      return framingSpec.enabled
        ? `framing rhythm subordinated to locked ${framingSpec.shotCode} boundaries`
        : 'camera framing and crop proportions only';
    case 'composition_framing':
      return framingSpec.enabled
        ? `structural composition cues inside locked ${framingSpec.shotCode} boundaries`
        : 'structural composition and framing alignment only';
    case 'architectural':
      return 'architectural language and structural proportions only';
    case 'materials_textures':
      return 'material finish, surface textures, and weathering only';
    case 'color_palette':
      return 'color palette harmony and tonal temperature only';
    case 'lighting':
      return 'lighting direction, contrast, and shadow quality only';
    case 'atmosphere':
      return 'atmospheric density and air quality only';
    case 'lighting_atmosphere':
      return 'lighting quality and atmospheric mood only';
    case 'aesthetic':
      return 'visual aesthetic and artistic treatment only';
    case 'costume_accessories':
      return 'costume design, fabrics, and accessories only';
    case 'visual_continuity':
      return 'visual continuity (palette, lighting, atmosphere, material finish) only';
    case 'custom':
    default:
      return 'explicit scene-specific directive only';
  }
}

function buildIsolatedClauseForRole(
  orderNumber: number,
  refName: string,
  role: SceneReferenceRole,
  framingSpec: ResolvedFramingDefinition,
  compact: boolean,
  isolation?: SceneCompositionIsolationConfig
): { directive: string; isolationGuard: string } {
  const refTag = `Reference ${padRefNumber(orderNumber)} ("${refName}")`;
  const isolatedParts: string[] = [];
  if (!isolation || isolation.isolatePose) isolatedParts.push('pose');
  if (!isolation || isolation.isolateCameraAngle) isolatedParts.push('camera angle');
  if (!isolation || isolation.isolateFraming) isolatedParts.push('shot framing');
  if (!isolation || isolation.isolateBackground) isolatedParts.push('background');
  if (isolation?.isolateLighting) isolatedParts.push('lighting');

  const compactIdentityGuard =
    isolatedParts.length > 0
      ? `Do not inherit original ${isolatedParts.slice(0, 4).join(', ')}.`
      : 'Do not inherit original pose, framing, or background.';
  const fullIdentityGuard =
    isolatedParts.length > 0
      ? `Strictly isolate individual character identity from composition; do not inherit the reference’s ${isolatedParts.join(', ')}.`
      : 'Strictly isolate individual character identity from composition; do not inherit the reference’s posture, camera angle, background, or shot framing.';

  switch (role) {
    case 'character_identity':
      return {
        directive: `Use ${refTag} exclusively for this specific character’s identity (morphology, proportions, and distinctive features).`,
        isolationGuard: compact ? compactIdentityGuard : fullIdentityGuard,
      };

    case 'character_design_language':
      return {
        directive: `Use ${refTag} exclusively for morphological family and design language (shared structural anatomy, characteristic proportions, construction logic, material language, and visual treatment for a single distinct new individual).`,
        isolationGuard: compact
          ? 'Do not clone an existing individual’s exact geometry, incidental accessories, pose, composition, framing, or multi-subject count.'
          : 'Transfer shared family morphology and material/construction logic only without cloning any specific individual’s exact face/geometry, incidental accessories, pose, composition, camera framing, or copying multiple subjects from group/lineup references.',
      };

    case 'mask_object_design':
      return {
        directive: `Use ${refTag} exclusively for mask or object design, geometry, and surface craftsmanship.`,
        isolationGuard: compact
          ? compactIdentityGuard
          : 'Transfer only exact mask/object geometry, silhouette, and surface motifs; never inherit original camera angle, pose, or environment.',
      };

    case 'pose':
      return {
        directive: `Use ${refTag} exclusively for body posture, gesture, and subject orientation.`,
        isolationGuard: compact
          ? 'Do not inherit identity, appearance, wardrobe, lighting, or background.'
          : 'Transfer posture and spatial orientation only; never inherit facial identity, costume design, lighting, or environment.',
      };

    case 'composition':
      return {
        directive: framingSpec.enabled
          ? `Use ${refTag} exclusively for internal visual balance adapted inside locked ${framingSpec.shotCode} framing.`
          : `Use ${refTag} exclusively for visual balance, leading lines, and compositional arrangement.`,
        isolationGuard:
          'Populate strictly with this scene’s own subjects and world; do not copy unrelated objects or subjects.',
      };

    case 'framing':
      return {
        directive: framingSpec.enabled
          ? `Use ${refTag} exclusively for framing rhythm, subordinated to locked ${framingSpec.shotCode} boundaries.`
          : `Use ${refTag} exclusively for camera framing and crop proportions.`,
        isolationGuard: framingSpec.enabled
          ? `Locked ${framingSpec.shotCode} Framing Lock takes precedence over the reference’s original shot distance.`
          : 'Do not inherit unrelated subjects, colors, or style.',
      };

    case 'composition_framing':
      return {
        directive: framingSpec.enabled
          ? `Use ${refTag} exclusively for structural composition cues adapted inside locked ${framingSpec.shotCode} boundaries.`
          : `Use ${refTag} exclusively for structural composition and camera framing alignment.`,
        isolationGuard: framingSpec.enabled
          ? `Conform strictly to ${framingSpec.shotCode} Framing Lock; do not revert to the reference’s wider or tighter shot size.`
          : 'Do not copy unrelated foreground objects or characters.',
      };

    case 'architectural':
      return {
        directive: `Use ${refTag} exclusively for architectural language, structural proportions, and period craftsmanship.`,
        isolationGuard: framingSpec.enabled
          ? `Apply only within the background visibility allowed by ${framingSpec.shotCode}; do not widen the camera.`
          : 'Design a fresh spatial layout fitted to this shot without cloning exact room geometry.',
      };

    case 'materials_textures':
      return {
        directive: `Use ${refTag} exclusively for material finish, surface textures, and weathering response.`,
        isolationGuard: 'Do not inherit shapes, objects, composition, or framing.',
      };

    case 'color_palette':
      return {
        directive: `Use ${refTag} exclusively for color palette harmony, hue relationships, and tonal temperature.`,
        isolationGuard: 'Do not inherit subjects, architecture, lighting layout, or framing.',
      };

    case 'lighting':
      return {
        directive: `Use ${refTag} exclusively for lighting direction, key-to-fill contrast, and shadow quality.`,
        isolationGuard: 'Do not inherit subjects, composition, or framing.',
      };

    case 'atmosphere':
      return {
        directive: `Use ${refTag} exclusively for atmospheric density, haze/mist layering, and air quality.`,
        isolationGuard: 'Do not inherit architecture, subjects, or camera framing.',
      };

    case 'lighting_atmosphere':
      return {
        directive: `Use ${refTag} exclusively for lighting and atmosphere.`,
        isolationGuard: 'Do not inherit unrelated subjects, architecture, or camera framing.',
      };

    case 'aesthetic':
      return {
        directive: `Use ${refTag} exclusively for visual style, tonal finish, and artistic language.`,
        isolationGuard: 'Do not transfer composition, subjects, pose, or framing.',
      };

    case 'costume_accessories':
      return {
        directive: `Use ${refTag} exclusively for costume design, fabrics, wear patterns, and accessories.`,
        isolationGuard: 'Do not inherit facial identity, original pose, camera angle, or framing.',
      };

    case 'visual_continuity':
      return {
        directive: `Use ${refTag} exclusively for visual continuity (palette, lighting, atmosphere, material identity).`,
        isolationGuard:
          'Do not reproduce its original composition, character pose, architecture, or camera framing.',
      };

    case 'custom':
    default:
      return {
        directive: `Use ${refTag} strictly according to its explicit scene-specific instructions.`,
        isolationGuard: framingSpec.enabled
          ? `Do not inherit unrelated elements or override ${framingSpec.shotCode} Framing Lock.`
          : 'Do not inherit unrelated visual elements.',
      };
  }
}

/**
 * Builds a single consolidated shared reference-isolation rule (APE 1.2–1.3.1)
 * using clean natural English prose.
 */
export function buildConsolidatedReferenceIsolationRule(
  directives: IsolatedReferenceDirective[],
  framingSpec: ResolvedFramingDefinition,
  isCompact: boolean,
  compositionIsolation?: SceneCompositionIsolationConfig
): string {
  if (directives.length === 0) return '';
  const hasIdentityRef = directives.some(
    (d) =>
      d.role === 'character_identity' ||
      d.role === 'mask_object_design' ||
      d.role === 'costume_accessories'
  );
  const hasDesignLanguageRef = directives.some(
    (d) => d.role === 'character_design_language'
  );
  const hasHighPrioNonCompRef = directives.some(
    (d) => d.priority === 'high' && !COMPOSITION_ROLES.has(d.role)
  );
  const hasMaskObjRef = directives.some((d) => d.role === 'mask_object_design');
  const isolateFraming = compositionIsolation ? compositionIsolation.isolateFraming : true;
  const framingClause = framingSpec.enabled && isolateFraming
    ? ` Never let any reference override locked ${framingSpec.shotCode} framing or background visibility.`
    : ' Never inherit unrequested camera angles, backgrounds, or framing from references.';
  const identityClause = hasIdentityRef
    ? hasMaskObjRef
      ? ' Identity and mask/object references govern appearance and morphology only and never override scene posture or composition.'
      : ' Identity references govern appearance and morphology only and never override scene posture or composition.'
    : '';
  const designLangClause = hasDesignLanguageRef
    ? ' Character Design Language references transfer design family logic and material treatment without forcing identical face, proportions, accessories, pose, or multi-subject count.'
    : '';
  const highPrioClause = hasHighPrioNonCompRef
    ? ' High priority strengthens influence strictly within the assigned role and never grants composition or framing authority.'
    : '';

  if (isCompact) {
    const framingPart = framingSpec.enabled && isolateFraming
      ? `never override locked ${framingSpec.shotCode} framing`
      : 'never inherit unrequested camera angles or framing';
    const identityPart = hasIdentityRef
      ? 'identity references govern appearance and morphology only, '
      : '';
    const designLangPart = hasDesignLanguageRef
      ? 'design-language references transfer visual family without forcing identical face, individual identity, or multi-subject count, '
      : '';
    const highPrioPart = hasHighPrioNonCompRef
      ? 'high priority applies within assigned role only and '
      : '';
    return `Apply references in upload order (01–${padRefNumber(directives.length)}) strictly to their assigned roles: ${identityPart}${designLangPart}${highPrioPart}${framingPart}.`;
  }
  return `Prompt-Level Reference Isolation Guidance (strict upload order 01–${padRefNumber(directives.length)}): Extract only each reference’s assigned attribute without cross-bleeding unrelated traits.${identityClause}${designLangClause}${highPrioClause}${framingClause}`;
}

/**
 * Generates concise, role-isolated English directives for every active reference
 * while preserving exact upload order, priorities, detected scopes, normalized instructions,
 * and APE 1.3.1 role-relevant continuity description injection across Compact, Balanced, and Full DNA.
 */
export function buildIsolatedReferenceDirectives(
  scene: Scene,
  orderedRefs: VisualReference[],
  framingSpec: ResolvedFramingDefinition,
  config: AdaptivePromptConfig,
  deprioritizedRefIds?: Set<string>,
  visibility?: SceneVisibilityProfile,
  normalizationCollector?: {
    mappings: LanguageNormalizationMapping[];
    warnings: LanguageNormalizationWarning[];
  },
  options?: ReferenceIsolationOptions
): IsolatedReferenceDirective[] {
  const isCompact = config.promptMode === 'compact';
  const compositionIsolation =
    options?.compositionIsolation ?? resolveSceneCompositionIsolation(scene);

  const normRefText = (raw: string, labelEs: string, refName: string): string => {
    const cleaned = cleanText(raw);
    if (!cleaned) return '';
    const res = normalizeToEnglish(cleaned, labelEs, {
      preserveProperNames: refName ? [refName] : [],
    });
    if (normalizationCollector) {
      normalizationCollector.mappings.push(...res.mappings);
      if (res.warning) normalizationCollector.warnings.push(res.warning);
    }
    return res.normalizedText;
  };

  const sceneContextText = `${scene.name} ${scene.charactersInvolved} ${scene.narrativeDescription} ${scene.locationAndEnvironment}`;

  return orderedRefs.map((ref, idx) => {
    const orderNumber = idx + 1;
    const manifestMeta = options?.manifestMetaByRefId?.get(ref.id);
    const controlLookupRef: VisualReference =
      manifestMeta?.originalRefId && !scene.referenceControls?.[ref.id]
        ? { ...ref, id: manifestMeta.originalRefId }
        : ref;
    const control = resolveSceneReferenceControl(scene, controlLookupRef);
    const roleMeta = getSceneReferenceRoleMeta(control.role);
    const prioMeta = getSceneReferencePriorityMeta(control.priority);
    const refName =
      cleanText(ref.name) || ref.fileName || `Reference ${padRefNumber(orderNumber)}`;
    const detectedScopes = detectReferenceScopes(ref, control);

    const customInst = normRefText(
      control.instructions,
      `Referencia #${padRefNumber(orderNumber)} (${refName})`,
      refName
    );
    const rawLibraryDesc = normRefText(
      ref.description,
      `Descripción de referencia (${refName})`,
      refName
    );

    // APE 1.3.1 Role-Relevant Reference Description Parsing & Visibility Filtering
    const compiledDesc = compileRoleRelevantReferenceDescription(
      ref,
      control,
      framingSpec,
      visibility,
      rawLibraryDesc,
      sceneContextText
    );

    let filteredLibraryDesc = compiledDesc.injectedText;
    let compactContinuityDesc = compiledDesc.compactInjectedText;
    const removedList: string[] = [...compiledDesc.excludedCompositionClauses];

    if (
      rawLibraryDesc &&
      visibility &&
      config.selectiveVisualDna &&
      control.role !== 'architectural'
    ) {
      // Also run visibility filter on any remaining material/surface clauses
      const descClauses = rawLibraryDesc
        .split(/(?<=[.;])\s+/)
        .map((c) => c.trim())
        .filter(Boolean);
      const ctxFiltered = filterInstructionsByContextualVisibility(
        descClauses,
        visibility,
        visibility.subjectProfile,
        {
          source: 'reference_description',
          sceneContextText,
        }
      );
      removedList.push(...ctxFiltered.excluded.map((e) => e.clause));

      if (filteredLibraryDesc && config.promptMode !== 'full_dna') {
        const filtered = filterClausesByVisibility(
          filteredLibraryDesc,
          'materialsAndTextures',
          visibility
        );
        if (filtered.keptText) {
          filteredLibraryDesc = filtered.keptText;
        }
        removedList.push(...filtered.removedClauses);
      }
      if (compactContinuityDesc && config.promptMode !== 'full_dna') {
        const filteredCompact = filterClausesByVisibility(
          compactContinuityDesc,
          'materialsAndTextures',
          visibility
        );
        if (filteredCompact.keptText) {
          compactContinuityDesc = filteredCompact.keptText;
        }
      }
    }

    const dedupedRemoved = Array.from(new Set(removedList.filter(Boolean)));
    let filteredOutClauses: string[] | undefined =
      dedupedRemoved.length > 0 ? dedupedRemoved : undefined;

    let effectiveCustomInst = customInst;
    if (
      customInst &&
      visibility &&
      config.selectiveVisualDna &&
      isCompact &&
      control.role !== 'architectural' &&
      control.role !== 'character_identity' &&
      control.role !== 'character_design_language' &&
      control.role !== 'mask_object_design' &&
      control.role !== 'pose' &&
      control.role !== 'custom'
    ) {
      const filteredCustom = filterClausesByVisibility(
        customInst,
        'materialsAndTextures',
        visibility
      );
      if (filteredCustom.keptText && filteredCustom.removedClauses.length > 0) {
        effectiveCustomInst = filteredCustom.keptText;
        filteredOutClauses = [
          ...(filteredOutClauses ?? []),
          ...filteredCustom.removedClauses,
        ];
      }
    }

    const { directive, isolationGuard } = buildIsolatedClauseForRole(
      orderNumber,
      refName,
      control.role,
      framingSpec,
      isCompact,
      compositionIsolation
    );

    const isMultiSubjectRef = MULTI_SUBJECT_REF_PATTERN.test(
      `${refName} ${ref.description ?? ''} ${control.instructions ?? ''}`
    );
    const isHighPrioNonComp =
      control.priority === 'high' && !COMPOSITION_ROLES.has(control.role);

    const extraIsolationGuards: string[] = [];
    if (
      isMultiSubjectRef &&
      control.role !== 'composition' &&
      control.role !== 'composition_framing'
    ) {
      extraIsolationGuards.push(
        'Do not copy the reference’s subject count or reproduce additional figures from multi-subject references.'
      );
    }
    if (isHighPrioNonComp && framingSpec.enabled) {
      extraIsolationGuards.push(
        `High priority governs ${roleMeta.englishLabel.toLowerCase()} only and never overrides locked ${framingSpec.shotCode} framing.`
      );
    }

    const combinedIsolationGuard = [isolationGuard, ...extraIsolationGuards]
      .filter(Boolean)
      .join(' ');

    const isDeprioritized = deprioritizedRefIds?.has(ref.id) ?? false;
    const deprioNote = isDeprioritized
      ? ' (Yield framing/composition authority to higher-priority scene constraints.)'
      : '';
    const multiSubjectInlineNote =
      isMultiSubjectRef && control.role === 'character_design_language'
        ? ' Generate a single new individual following this morphological family only; do not clone existing individuals or inherit subject count, pose, accessories, or composition from the reference.'
        : '';

    const preparedTag = manifestMeta?.isPreparedDerived ? ' [Prepared Crop]' : '';

    let finalInstruction: string;
    if (config.referenceIsolation) {
      if (effectiveCustomInst) {
        finalInstruction = `Use Reference ${padRefNumber(orderNumber)} ("${refName}")${preparedTag} [${roleMeta.englishLabel} | Priority: ${prioMeta.englishLabel}] exclusively for: ${stripTrailingPeriod(effectiveCustomInst)}.${multiSubjectInlineNote}${deprioNote}`;
      } else {
        finalInstruction = `${directive}${preparedTag} [${roleMeta.englishLabel} | Priority: ${prioMeta.englishLabel}]${multiSubjectInlineNote}${deprioNote}`;
      }
    } else {
      const effective = effectiveCustomInst || roleMeta.defaultEnglishDirective;
      finalInstruction = `[Ref #${orderNumber}] "${refName}"${preparedTag} — Role: ${roleMeta.englishLabel} | Priority: ${prioMeta.englishLabel}. ${effective}`;
    }

    // APE 1.3.1 (Case C fix): Inject role-relevant continuity description into Compact mode
    // so Compact prompts never drop individual identity / morphology details from reference metadata.
    const compactRolePurpose = buildCompactRolePurpose(control.role, framingSpec);
    const compactBaseCore = effectiveCustomInst
      ? stripTrailingPeriod(effectiveCustomInst)
      : compactRolePurpose;

    const shouldAppendCompactContinuity =
      compactContinuityDesc.length > 0 &&
      CONTINUITY_DETAIL_ROLES.has(control.role) &&
      !compactBaseCore.toLowerCase().includes(compactContinuityDesc.toLowerCase());

    const compactCore = shouldAppendCompactContinuity
      ? `${compactBaseCore} — ${stripTrailingPeriod(compactContinuityDesc)}`
      : compactBaseCore;

    const compactInstruction = `Ref ${padRefNumber(orderNumber)} ("${refName}")${preparedTag} [${roleMeta.englishLabel} · ${prioMeta.englishLabel}]: ${compactCore}.${multiSubjectInlineNote}${deprioNote}`;

    // In Balanced and Full DNA, always attach role-relevant continuity description when not already repeated verbatim
    const shouldAttachContext =
      !isCompact &&
      filteredLibraryDesc.length > 0 &&
      filteredLibraryDesc.toLowerCase() !== effectiveCustomInst.toLowerCase() &&
      !finalInstruction.toLowerCase().includes(filteredLibraryDesc.toLowerCase());

    return {
      orderNumber,
      refId: ref.id,
      refName,
      role: control.role,
      roleLabelEs: roleMeta.label,
      roleEnglish: roleMeta.englishLabel,
      priority: control.priority,
      priorityLabelEs: prioMeta.label,
      priorityEnglish: prioMeta.englishLabel,
      instruction: finalInstruction,
      compactInstruction,
      isolationClause: config.referenceIsolation ? combinedIsolationGuard : '',
      detectedScopes,
      ...(filteredLibraryDesc ? { compiledContinuityDescription: filteredLibraryDesc } : {}),
      ...(manifestMeta?.classification ? { classification: manifestMeta.classification } : {}),
      ...(manifestMeta?.isPreparedDerived ? { isPreparedDerived: true } : {}),
      ...(shouldAttachContext ? { referenceContext: filteredLibraryDesc } : {}),
      ...(filteredOutClauses?.length ? { filteredOutClauses } : {}),
    };
  });
}

