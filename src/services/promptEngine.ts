import {
  CAMERA_ANGLE_PRESETS,
  CAMERA_MOVEMENT_OPTIONS,
  DEPTH_OF_FIELD_PRESETS,
  FOCAL_LENGTH_PRESETS,
  getSceneReferencePriorityMeta,
  getSceneReferenceRoleMeta,
  MODEL_CAPABILITIES,
  resolveAutomaticFramingDefinition,
  ResolvedFramingDefinition,
  resolveSceneReferenceControl,
  SHOT_SIZE_OPTIONS,
} from '../data/catalogs';
import {
  ModelCapabilitySpec,
  Project,
  ReferenceRole,
  Scene,
  SceneReferencePriority,
  SceneReferenceRole,
  VisualReference,
} from '../types/project';
import { buildContextualAnimationPrompt } from './adaptivePromptEngine/animationPromptEngine';

/**
 * Future API integration contracts for Nano Banana Pro and Google Flow / Veo.
 * In v1, execution remains strictly local via structured prompt templates.
 */
export interface GenerationAdapterResult {
  supportedInCurrentBuild: false;
  providerId: string;
  preparedPrompt: string;
  message: string;
}

export interface ImageGenerationAdapter {
  spec: ModelCapabilitySpec;
  buildPrompt: (project: Project, scene: Scene) => string;
  preparePayload: (project: Project, scene: Scene) => {
    model: string;
    prompt: string;
    aspectRatio: string;
    resolution: string;
    seed?: string;
    referenceOrder: {
      index: number;
      id: string;
      name: string;
      role: ReferenceRole;
      sceneRole: SceneReferenceRole;
      priority: SceneReferencePriority;
      instructions: string;
      fileName: string;
    }[];
  };
}

export interface VideoGenerationAdapter {
  spec: ModelCapabilitySpec;
  buildAnimationPrompt: (project: Project, scene: Scene) => string;
  preparePayload: (project: Project, scene: Scene) => {
    model: string;
    prompt: string;
    durationSeconds: number;
    aspectRatio: string;
    intensity: string;
    cameraMovement: string;
  };
}

export function getModelSpec(modelId: string): ModelCapabilitySpec {
  return (
    MODEL_CAPABILITIES.find((m) => m.id === modelId) ??
    MODEL_CAPABILITIES[0]
  );
}

/**
 * Returns scene-selected references strictly sorted in upload order (oldest uploaded = #1).
 */
export function getOrderedSceneReferences(
  project: Project,
  scene: Scene
): VisualReference[] {
  const selectedSet = new Set(scene.selectedReferenceIds);
  return project.references
    .filter((ref) => selectedSet.has(ref.id))
    .sort((a, b) => a.uploadedAt - b.uploadedAt);
}

function cleanText(value: string | undefined): string {
  return (value ?? '').trim();
}

const UI_PRESET_FALLBACK_MAP: Record<string, string> = {
  'moderada': 'Moderate depth of field',
  'moderado': 'Moderate depth of field',
  'media': 'Medium depth of field',
  'medio': 'Medium depth of field',
  'reducida': 'Shallow depth of field',
  'muy reducida': 'Very shallow depth of field',
  'equilibrada': 'Balanced depth of field',
  'profunda': 'Deep focus',
  'a nivel de ojos': 'Eye-level camera angle',
  'a nivel de los ojos': 'Eye-level camera angle',
  'a la altura de los ojos': 'Eye-level camera angle',
  'nivel de ojos': 'Eye-level camera angle',
  'picado': 'High-angle shot',
  'picado suave': 'Gentle high-angle shot',
  'picado pronunciado': 'Dramatic high-angle shot',
  'contrapicado': 'Low-angle shot',
  'contrapicado suave': 'Subtle low-angle shot',
  'contrapicado pronunciado': 'Dramatic low-angle shot',
  'cenital': 'Overhead top-down angle',
  'plano cenital': 'Overhead top-down angle',
  'ojo de gusano': 'Worm’s-eye low-angle shot',
};

function resolveEnglishPreset(
  value: string,
  presets: { label: string; english: string }[]
): string {
  const trimmed = cleanText(value);
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();
  const exact = presets.find((p) => p.label.toLowerCase() === lower);
  if (exact) return exact.english;

  // Prefix match for shortened preset names (e.g. "Moderada" -> "Moderada (f/4.0)")
  const prefixMatch = presets.find((p) =>
    p.label.toLowerCase().startsWith(`${lower} `) ||
    p.label.toLowerCase().startsWith(`${lower}(`)
  );
  if (prefixMatch) return prefixMatch.english;

  if (UI_PRESET_FALLBACK_MAP[lower]) {
    return UI_PRESET_FALLBACK_MAP[lower];
  }
  return trimmed;
}

function formatPaletteEnglish(project: Project): string {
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

function getRoleFramingIndependenceClause(
  role: SceneReferenceRole,
  shotCode: string
): string {
  switch (role) {
    case 'character_identity':
      return `Preserve identity, materials, clothing, and geometry without inheriting this reference’s original camera framing or shot distance; conform strictly to ${shotCode}.`;
    case 'mask_object_design':
      return `Preserve mask or object geometry and surface details only without inheriting original posture, background, or camera framing; conform strictly to ${shotCode}.`;
    case 'pose':
      return `Transfer body posture, gesture, and orientation only without inheriting facial identity, costume, lighting, or framing; conform strictly to ${shotCode}.`;
    case 'aesthetic':
      return `Transfer visual language, mood, and finish only without transferring this reference’s original composition or framing.`;
    case 'visual_continuity':
      return `Preserve tonal, lighting, atmospheric, and material continuity without duplicating the previous shot’s camera framing.`;
    case 'composition_framing':
    case 'composition':
    case 'framing':
      return `Adapt structural alignment and visual balance strictly to fit inside the locked ${shotCode} framing boundaries rather than reverting to the reference’s original shot size.`;
    case 'architectural':
      return `Transfer architectural language and material vocabulary only within the background visibility allowed by ${shotCode}.`;
    case 'lighting':
    case 'atmosphere':
    case 'lighting_atmosphere':
      return `Transfer lighting or atmospheric cues only without inheriting unrelated subjects or overriding ${shotCode} framing.`;
    default:
      return `Apply assigned role attributes only without overriding the locked ${shotCode} framing boundaries.`;
  }
}

function buildReferenceIndependenceSummary(
  scene: Scene,
  orderedRefs: VisualReference[],
  framingSpec: ResolvedFramingDefinition
): string {
  if (orderedRefs.length === 0) {
    return `Selected ${framingSpec.shotCode} framing boundaries govern composition exclusively.`;
  }

  const rolesPresent = new Set<SceneReferenceRole>(
    orderedRefs.map((ref) => resolveSceneReferenceControl(scene, ref).role)
  );
  const clauses: string[] = [
    `Selected ${framingSpec.shotCode} framing takes strict precedence over the composition of every reference image regardless of reference priority or upload order.`,
  ];

  if (rolesPresent.has('character_identity') || rolesPresent.has('mask_object_design')) {
    clauses.push(
      'Character Identity and Mask/Object references must preserve likeness, materials, clothing, and geometry without forcing their original camera framing or pose.'
    );
  }
  if (rolesPresent.has('pose')) {
    clauses.push(
      'Pose references must transfer body posture and orientation only without inheriting identity or framing.'
    );
  }
  if (rolesPresent.has('aesthetic')) {
    clauses.push(
      'Aesthetic references must transfer visual language without transferring original composition.'
    );
  }
  if (rolesPresent.has('visual_continuity')) {
    clauses.push(
      'Visual Continuity references must preserve visual continuity without duplicating previous shot framing.'
    );
  }
  if (
    rolesPresent.has('composition_framing') ||
    rolesPresent.has('composition') ||
    rolesPresent.has('framing')
  ) {
    clauses.push(
      `Composition & Framing references must be adapted and cropped to match the locked ${framingSpec.shotCode} boundaries.`
    );
  }

  return clauses.join(' ');
}

function formatFramingLockSection(
  scene: Scene,
  orderedRefs: VisualReference[],
  framingSpec: ResolvedFramingDefinition
): string {
  const independenceSummary = buildReferenceIndependenceSummary(
    scene,
    orderedRefs,
    framingSpec
  );

  const leadParts: string[] = [framingSpec.summaryEn];
  if (orderedRefs.length > 0) {
    leadParts.push(
      framingSpec.contextMode === 'character'
        ? 'Preserve the character and world identity from the references without inheriting their original framing.'
        : 'Preserve the visual identity and materials from the references without inheriting their original framing.'
    );
  }

  const lines: string[] = [
    'FRAMING LOCK — MANDATORY COMPOSITION CONSTRAINTS:',
    leadParts.join(' '),
    `- Selected Shot Size: ${framingSpec.shotLabelEn}`,
    `- Framing Boundaries: ${framingSpec.boundariesEn}`,
    `- Subject Scale: ${framingSpec.subjectScaleEn}`,
    `- Visible Regions / Elements: ${framingSpec.visibleRegionsEn}`,
    `- Excluded Regions / Elements: ${framingSpec.excludedRegionsEn}`,
    `- Background Visibility: ${framingSpec.backgroundVisibilityEn}`,
  ];

  if (framingSpec.customInstructions) {
    lines.push(
      `- Scene-Specific Framing Instructions: ${framingSpec.customInstructions}`
    );
  }

  lines.push(`- Negative Framing Constraints: ${framingSpec.negativeFramingEn}`);
  lines.push(`- Reference Composition Independence: ${independenceSummary}`);
  lines.push(
    `- Visual DNA Scope Boundary: Keep all locked Visual DNA attributes fully active (palette, lighting, materials, grading, optical treatment), but do not allow environmental or architectural DNA descriptions to pull back or widen the locked ${framingSpec.shotCode} framing.`
  );

  return lines.join('\n');
}

function formatVisualReferenceDirectionSection(
  scene: Scene,
  orderedRefs: VisualReference[],
  framingSpec: ResolvedFramingDefinition
): { lines: string[]; hasCompositionRef: boolean } {
  if (orderedRefs.length === 0) {
    return {
      lines: [
        'VISUAL REFERENCE DIRECTION:',
        '- No visual reference images attached to this scene. Rely strictly on the locked Visual DNA and Scene Direction.',
      ],
      hasCompositionRef: false,
    };
  }

  let hasCompositionRef = false;

  const lines: string[] = [
    'VISUAL REFERENCE DIRECTION:',
    framingSpec.enabled
      ? `- References are numbered strictly in upload order (Ref #1 to Ref #${orderedRefs.length}). Assigned Priority controls attribute influence weight without altering upload order and MUST NEVER override FRAMING LOCK (${framingSpec.shotCode}) boundaries. Explicit scene-specific instructions take precedence over default role behavior.`
      : `- References are numbered strictly in upload order (Ref #1 to Ref #${orderedRefs.length}). Assigned Priority controls influence weight without altering upload order. Explicit scene-specific instructions take precedence over default role behavior.`,
  ];

  orderedRefs.forEach((ref, idx) => {
    const orderNumber = idx + 1;
    const control = resolveSceneReferenceControl(scene, ref);
    const roleMeta = getSceneReferenceRoleMeta(control.role);
    const priorityMeta = getSceneReferencePriorityMeta(control.priority);
    const customInstruction = cleanText(control.instructions);
    const libraryDescription = cleanText(ref.description);

    if (control.role === 'composition_framing') {
      hasCompositionRef = true;
    }

    const effectiveDirective = customInstruction
      ? customInstruction
      : roleMeta.defaultEnglishDirective;

    lines.push(`- [Ref #${orderNumber}] "${cleanText(ref.name) || ref.fileName || `Reference ${orderNumber}`}"`);
    lines.push(`  * Role: ${roleMeta.englishLabel}`);
    lines.push(`  * Priority: ${priorityMeta.englishLabel} — ${priorityMeta.englishWeightDirective}`);
    lines.push(
      `  * ${customInstruction ? 'Scene-Specific Instructions' : 'Role Direction'}: ${effectiveDirective}`
    );

    if (framingSpec.enabled) {
      lines.push(
        `  * Framing Lock Alignment: ${getRoleFramingIndependenceClause(control.role, framingSpec.shotCode)}`
      );
    }

    if (
      libraryDescription &&
      libraryDescription.toLowerCase() !== effectiveDirective.toLowerCase() &&
      !effectiveDirective.toLowerCase().includes(libraryDescription.toLowerCase())
    ) {
      lines.push(`  * Reference Context: ${libraryDescription}`);
    }
  });

  return { lines, hasCompositionRef };
}

/**
 * Builds a structured English prompt optimized for Nano Banana Pro
 * combining Project Visual DNA (with locked invariants), categorized references
 * in upload order, and scene-specific direction.
 */
export function buildNanoBananaPrompt(project: Project, scene: Scene): string {
  const dna = project.visualDna;
  const locked = project.lockedDna;
  const orderedRefs = getOrderedSceneReferences(project, scene);
  const framingSpec = resolveAutomaticFramingDefinition(scene, project);

  const shotMeta = SHOT_SIZE_OPTIONS.find((s) => s.id === scene.shotSize);
  const shotEnglish = shotMeta?.english ?? 'Medium shot';
  const angleEnglish = resolveEnglishPreset(scene.cameraAngle, CAMERA_ANGLE_PRESETS);
  const focalEnglish = resolveEnglishPreset(scene.focalLength, FOCAL_LENGTH_PRESETS);
  const dofEnglish = resolveEnglishPreset(scene.depthOfField, DEPTH_OF_FIELD_PRESETS);

  const sections: string[] = [];

  // 1. Header & Delivery Frame
  sections.push(
    [
      `NANO BANANA PRO — CINEMATIC FRAME SPECIFICATION`,
      `Project: ${cleanText(project.name) || 'Untitled Production'} | Scene ${String(scene.number).padStart(2, '0')}: ${cleanText(scene.name) || 'Untitled Scene'}`,
      `Output Frame: Vertical/Aspect Ratio ${scene.aspectRatio}, Target Resolution ${scene.resolution}.`,
    ].join('\n')
  );

  // 2. Scene Core Direction
  const sceneLines: string[] = ['SCENE DIRECTION & NARRATIVE:'];
  if (cleanText(scene.narrativeDescription)) {
    sceneLines.push(`- Narrative Beat: ${cleanText(scene.narrativeDescription)}`);
  }
  if (cleanText(scene.charactersInvolved)) {
    sceneLines.push(`- Characters Present: ${cleanText(scene.charactersInvolved)}`);
  }
  if (cleanText(scene.subjectAction)) {
    sceneLines.push(`- Subject Action & Expression: ${cleanText(scene.subjectAction)}`);
  }
  if (cleanText(scene.locationAndEnvironment)) {
    sceneLines.push(`- Location & Environment: ${cleanText(scene.locationAndEnvironment)}`);
  }
  sections.push(sceneLines.join('\n'));

  // 3. Framing Lock — Mandatory Composition Constraints (inserted immediately after Scene Direction & before Cinematography)
  if (framingSpec.enabled) {
    sections.push(formatFramingLockSection(scene, orderedRefs, framingSpec));
  }

  // 4. Camera, Framing & Lighting
  const cameraLines: string[] = ['CINEMATOGRAPHY, COMPOSITION & LIGHTING:'];
  if (!framingSpec.enabled) {
    cameraLines.push(`- Shot Size: ${shotEnglish}`);
    if (framingSpec.subjectScaleId !== 'automatic') {
      cameraLines.push(`- Subject Scale Preference: ${framingSpec.subjectScaleEn}`);
    }
    if (framingSpec.backgroundVisibilityId !== 'automatic') {
      cameraLines.push(`- Background Visibility Preference: ${framingSpec.backgroundVisibilityEn}`);
    }
    if (framingSpec.customInstructions) {
      cameraLines.push(`- Scene Framing Notes: ${framingSpec.customInstructions}`);
    }
  }
  if (angleEnglish) cameraLines.push(`- Camera Angle: ${angleEnglish}`);
  if (focalEnglish) cameraLines.push(`- Optical Focal Length: ${focalEnglish}`);
  if (dofEnglish) cameraLines.push(`- Depth of Field: ${dofEnglish}`);
  if (cleanText(scene.composition)) {
    cameraLines.push(
      framingSpec.enabled
        ? `- Internal Composition & Balance (within locked ${framingSpec.shotCode} boundaries): ${cleanText(scene.composition)}`
        : `- Framing & Composition: ${cleanText(scene.composition)}`
    );
  }

  // Respect locked lighting invariant if locked in Visual DNA
  if (locked.lightingDirectionIntensity && cleanText(dna.lightingDirectionIntensity)) {
    cameraLines.push(
      `- Lighting [LOCKED DNA INVARIANT]: ${cleanText(dna.lightingDirectionIntensity)}${
        cleanText(scene.lighting)
          ? ` (Scene-local nuance within locked key light: ${cleanText(scene.lighting)})`
          : ''
      }`
    );
  } else if (cleanText(scene.lighting)) {
    cameraLines.push(`- Scene Lighting: ${cleanText(scene.lighting)}`);
  } else if (cleanText(dna.lightingDirectionIntensity)) {
    cameraLines.push(`- Lighting: ${cleanText(dna.lightingDirectionIntensity)}`);
  }
  sections.push(cameraLines.join('\n'));

  // 4. Visual DNA & Locked Identity Rules
  const dnaLines: string[] = ['PROJECT VISUAL DNA & CONTINUITY IDENTITY:'];
  const addDnaLine = (label: string, value: string, isLocked: boolean) => {
    const cleaned = cleanText(value);
    if (!cleaned) return;
    dnaLines.push(`- ${label}${isLocked ? ' [LOCKED]' : ''}: ${cleaned}`);
  };

  addDnaLine('Artistic Style', dna.artisticStyle, locked.artisticStyle);
  addDnaLine('Visual Genre', dna.visualGenre, locked.visualGenre);
  addDnaLine('Period / Era', dna.period, locked.period);
  addDnaLine('Architectural Language', dna.architecturalLanguage, locked.architecturalLanguage);
  addDnaLine('Character Design Rules', dna.characterDesign, locked.characterDesign);
  addDnaLine('Environmental Design', dna.environmentalDesign, locked.environmentalDesign);
  addDnaLine('Materials & Surface Textures', dna.materialsAndTextures, locked.materialsAndTextures);

  const paletteStr = formatPaletteEnglish(project);
  if (paletteStr) {
    addDnaLine('Master HEX Color Palette', paletteStr, locked.colorPalette);
  }

  addDnaLine('Color Grading', dna.colorGrading, locked.colorGrading);
  addDnaLine('Saturation & Contrast', dna.saturationAndContrast, locked.saturationAndContrast);
  if (!locked.lightingDirectionIntensity && cleanText(dna.lightingDirectionIntensity)) {
    addDnaLine('Base Lighting Direction', dna.lightingDirectionIntensity, false);
  }
  addDnaLine('Atmospheric Density', dna.atmosphericDensity, locked.atmosphericDensity);
  addDnaLine('Film Grain / Surface Finish', dna.filmGrain, locked.filmGrain);
  addDnaLine('Photographic & Optical Treatment', dna.photographicTreatment, locked.photographicTreatment);

  if (dnaLines.length > 1) {
    sections.push(dnaLines.join('\n'));
  }

  // 6. Visual Reference Direction (Scene-Specific Roles, Priorities & Instructions in Upload Order)
  const refDirection = formatVisualReferenceDirectionSection(scene, orderedRefs, framingSpec);
  sections.push(refDirection.lines.join('\n'));

  // 7. Continuity Integrity & Anti-Copying Rule (harmonized with Framing Lock and scene reference roles)
  const integrityRule = framingSpec.enabled
    ? refDirection.hasCompositionRef
      ? `- Enforce FRAMING LOCK (${framingSpec.shotCode}) as the authoritative camera boundary. Adapt references assigned Composition & Framing inside those locked boundaries while populating the frame with the Scene Direction subjects; never copy unrelated layout or shot distance from non-composition references.`
      : `- Enforce FRAMING LOCK (${framingSpec.shotCode}) as the authoritative camera boundary. Compose a genuinely new frame driven by Scene Direction without inheriting original composition, camera distance, or incidental objects from any reference image.`
    : refDirection.hasCompositionRef
      ? '- Follow references assigned Composition & Framing strictly for structural framing while populating the shot with the subjects, environment, and action defined in Scene Direction. Do not clone unrelated objects or layout from non-composition references.'
      : '- Compose a genuinely new cinematic frame driven by the Scene Direction above; do not clone original composition, camera framing, or incidental objects from reference images unless explicitly requested in VISUAL REFERENCE DIRECTION.';

  sections.push(
    [
      'VISUAL INTEGRITY DIRECTIVE:',
      '- Preserve the project Visual DNA, palette discipline, subject likeness, and architectural world language with strict continuity.',
      integrityRule,
    ].join('\n')
  );

  // 7. Negative Instructions & Restrictions
  const negativeParts: string[] = [];
  if (cleanText(dna.visualRestrictions)) {
    negativeParts.push(
      `${cleanText(dna.visualRestrictions)}${locked.visualRestrictions ? ' [LOCKED]' : ''}`
    );
  }
  if (cleanText(scene.negativeInstructions)) {
    negativeParts.push(cleanText(scene.negativeInstructions));
  }
  if (negativeParts.length > 0) {
    sections.push(
      ['AVOID / NEGATIVE INSTRUCTIONS:', ...negativeParts.map((n) => `- ${n}`)].join('\n')
    );
  }

  return sections.join('\n\n');
}

/**
 * Builds a structured English animation prompt for Google Flow / Veo
 * via Adaptive Prompt Engine 1.2.2 (Source Keyframe Priority, Contextual
 * Conflict Resolution, Optional Cinematic Effects & Temporal Stability Protection).
 */
export function buildVeoAnimationPrompt(project: Project, scene: Scene): string {
  return buildContextualAnimationPrompt(project, scene).prompt;
}

export const NanoBananaProAdapter: ImageGenerationAdapter = {
  spec: MODEL_CAPABILITIES[0],
  buildPrompt: buildNanoBananaPrompt,
  preparePayload: (project, scene) => {
    const orderedRefs = getOrderedSceneReferences(project, scene);
    const spec = getModelSpec(scene.targetModelId);
    return {
      model: spec.id,
      prompt: scene.isPromptManuallyEdited && cleanText(scene.generatedPrompt)
        ? scene.generatedPrompt
        : buildNanoBananaPrompt(project, scene),
      aspectRatio: scene.aspectRatio,
      resolution: scene.resolution,
      ...(spec.supportsSeed && cleanText(scene.seed) ? { seed: cleanText(scene.seed) } : {}),
      referenceOrder: orderedRefs.map((r, i) => {
        const ctrl = resolveSceneReferenceControl(scene, r);
        return {
          index: i + 1,
          id: r.id,
          name: r.name,
          role: r.role,
          sceneRole: ctrl.role,
          priority: ctrl.priority,
          instructions: ctrl.instructions,
          fileName: r.fileName,
        };
      }),
    };
  },
};

export const GoogleVeoAdapter: VideoGenerationAdapter = {
  spec: MODEL_CAPABILITIES[1],
  buildAnimationPrompt: buildVeoAnimationPrompt,
  preparePayload: (project, scene) => ({
    model: MODEL_CAPABILITIES[1].id,
    prompt: scene.animation.isPromptManuallyEdited && cleanText(scene.animation.generatedPrompt)
      ? scene.animation.generatedPrompt
      : buildVeoAnimationPrompt(project, scene),
    durationSeconds: scene.animation.durationSeconds,
    aspectRatio: scene.aspectRatio,
    intensity: scene.animation.intensity,
    cameraMovement: scene.animation.cameraMovement,
  }),
};
