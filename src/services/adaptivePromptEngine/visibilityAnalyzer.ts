import {
  ResolvedFramingDefinition,
  resolveSceneReferenceControl,
} from '../../data/catalogs';
import {
  CameraMovementId,
  Project,
  Scene,
  SceneReferenceRole,
  VisualReference,
} from '../../types/project';
import { isExplicitCharacterAbsenceValue } from './semanticSafety';
import {
  analyzeSubjectIntelligence,
  SubjectIntelligenceProfile,
} from './subjectIntelligence';
import {
  InstructionVisibilityStatus,
  SceneVisibilityProfile,
} from './types';

const EXPLICIT_HEX_REQUEST_PATTERN =
  /#[0-9a-f]{3,6}\b|\b(exact hex|hex color|hex code|exact palette|match exact colors|mantener hex|paleta exacta)\b/i;

const ARCHITECTURE_SCENE_FOCUS_PATTERN =
  /\b(architecture|architectural|building|buildings|monument|cathedral|temple|palace|tower|citadel|cityscape|skyline|plaza|courtyard|corridor|facade|interior|hall|staircase|sanctuary|bridge|colonnade|alley|alleyway|street|megastructure|urban|walls?|room|nook|window|bookshel\w*|pavilion|villa|terrace|concrete|walkway|pool|arquitectura|edificio|monumento|templo|plaza|patio|fachada|escalinata|ciudad|callej[oó]n|calle|urbano|muro|habitaci[oó]n|interior)\b/i;

const OBJECT_DETAIL_PATTERN =
  /\b(artifact|relic|mechanism|device|gadget|clockwork|weapon|blade|watch|compass|book|scroll|map|chart|vessel|chalice|sculpture|bottle|packaging|product|isolated object|macro detail|artefacto|reliquia|mecanismo|objeto|dispositivo|botella|producto|mapa|carta n[aá]utica)\b/i;

const FACE_MASK_PATTERN =
  /\b(face|facial|mask|eyes|gaze|expression|helmet|visor|portrait|head|profile|rostro|m[aá]scara|ojos|mirada|expresi[oó]n|casco|retrato|cabeza)\b/i;

export const REAR_FACING_ORIENTATION_PATTERN =
  /\b(rear[- ]facing|from behind|seen from behind|viewed from behind|back view|back to (?:the )?camera|facing away|turned away|turning away|away from (?:the )?camera|looking away toward|de espaldas|visto desde atr[aá]s|vista posterior|dando la espalda)\b/i;

// ============================================================================
// APE 1.3.0 CONTEXTUAL VISIBILITY EVALUATION PATTERNS
// ============================================================================

const NEGATIVE_EXCLUSION_PREFIX_RX =
  /^\s*(?:no|avoid|never|without|exclude|do not|don't|strictly no|zero|sin|evitar|nunca)\b/i;

const CHARACTER_ABSENCE_RULE_RX =
  /\b(no|without|avoid|exclude|zero|sin)\s+(?:any\s+)?(?:characters?|people|humans?|figures?|crowds?|pedestrians?|persons?|bystanders?|inhabitant|personas?|personajes?|humanos?|figuras?)\b/i;

const CHARACTER_OR_MASK_DIRECTIVE_RX =
  /\b(mask\s+design|established\s+mask|ceremonial\s+mask|character(?:'s)?\s+(?:face|facial|identity|likeness|anatomy|costume|wardrobe|robes?|hood|garment|hair|hands?|posture|silhouette)|facial\s+(?:features?|likeness|microdetails?|expressions?|proportions?|identity)|skin\s+(?:pores?|texture)|hair\s+(?:strands?|style)|eye\s+(?:openings?|expression|gaze)|wardrobe|robes?|costume|garment|attire|cloak|tunic|hood|character\s+design|personaje|m[aá]scara|rostro|vestuario)\b/i;

const FRONTAL_FACIAL_DETAIL_RX =
  /\b(facial\s+(?:features?|microdetails?|expression|likeness|symmetry|proportions?)|eye\s+(?:openings?|contact|gaze|expression|color|detail)|eyes?\b|eyebrows?|nose\b|lips?\b|mouth\b|chin\b|cheeks?|forehead|mask\s+(?:design|front|face|openings?|ornaments?|detail|motifs?|surface)|established\s+mask|front\s+of\s+(?:the\s+)?(?:face|mask|visor|faceplate)|optic\s+visor\s+expression|rasgos\s+faciales|expresi[oó]n\s+facial|ojos|mirada|m[aá]scara)\b/i;

const REAR_PRESERVED_IDENTITY_RX =
  /\b(silhouette|from\s+behind|rear[- ]facing|back\s+(?:view|of\s+(?:the\s+)?(?:hood|cloak|robe|coat|head|helmet|chassis|shoulders?))|hood\b|cloak|robe|coat|jacket|garment|costume|shoulders?|posture|stance|backplate|rear\s+chassis|cape)\b/i;

const LOWER_BODY_DETAIL_RX =
  /\b(boots?|shoes?|footwear|sandals?|feet\b|ankles?|calves|knees?|legs?|trousers|pants|lower\s+hem|floor-length\s+hem|skirt\s+hem|lower\s+legs?|calzado|botas|zapatos|pies|piernas|rodillas)\b/i;

const EXPANSIVE_ARCH_ENV_RX =
  /\b(skyline|horizon|panoramic|megastructure|distant\s+(?:towers?|peaks?|mountains?|buildings?|city|ruins|horizon)|sweeping\s+(?:landscape|vista|valley|terrain)|vast\s+(?:desert|landscape|architecture|cityscape)|colonnade|courtyard|plaza|streetscape|cathedral\s+exterior|building\s+elevation|facade\s+proportion)\b/i;

const DISCRETE_UNSEEN_OBJECT_PROP_RX =
  /\b(stone\s+spheres?|floating\s+spheres?|monolithic\s+spheres?|spheres?|statues?|sculptures?|obelisks?|banners?|flags?|tapestries|vehicles?|cars?|trucks?|carts?|wagons?|chariots?|carriages?|boats?|ships?|drones?|furniture|tables?|chairs?|benches?|desks?|shelves?|bookshelves?|crates?|barrels?|lanterns?|torches?|braziers?|altars?|pedestals?|fountains?|pillars?\s+with\s+carvings|ornamental\s+urns?|vessels?|artifacts?|props?|esferas?\s+de\s+piedra|estatuas?|estandartes?|veh[ií]culos?|carruajes?|mobiliario|mesas?|sillas?)\b/i;

const REVEALING_CAMERA_MOVEMENTS = new Set<CameraMovementId>([
  'dolly_out',
  'pan_left',
  'pan_right',
  'tilt_up',
  'tilt_down',
  'tracking',
  'crane_up',
  'crane_down',
  'orbit',
]);

export interface ContextualVisibilityEvalOptions {
  source:
    | 'global_dna'
    | 'preservation_directive'
    | 'continuity_requirement'
    | 'reference_description'
    | 'mandatory_constraint'
    | 'animation_continuity'
    | 'scene_instruction';
  /** Active scene positive text used to confirm whether a specific prop/element is explicitly in this scene */
  sceneContextText?: string;
  /** True during animation generation anchored to an approved source keyframe */
  hasApprovedKeyframe?: boolean;
  /** Active camera movement during animation */
  cameraMovementId?: CameraMovementId;
  /** If true, negative framing/absence clauses are always preserved unless contradicted */
  preserveNegativeRules?: boolean;
}

export interface InstructionVisibilityEvaluation {
  clause: string;
  status: InstructionVisibilityStatus;
  keep: boolean;
  reasonEs?: string;
}

/**
 * Evaluates a single instruction clause against the active SceneVisibilityProfile
 * and SubjectIntelligenceProfile (APE 1.3.0 Contextual Visibility Engine).
 *
 * Uses structured metadata and textual context only (never claims pixel-level vision analysis).
 */
export function evaluateInstructionVisibility(
  clause: string,
  visibility: SceneVisibilityProfile,
  subjectProfile?: SubjectIntelligenceProfile,
  options: ContextualVisibilityEvalOptions = { source: 'global_dna' }
): InstructionVisibilityEvaluation {
  const trimmed = (clause ?? '').trim();
  if (!trimmed) {
    return { clause: trimmed, status: 'explicitly_excluded', keep: false };
  }

  const effectiveSubject = subjectProfile ?? visibility.subjectProfile;
  const sceneCtx = (options.sceneContextText ?? '').toLowerCase();
  const isNegativeClause = NEGATIVE_EXCLUSION_PREFIX_RX.test(trimmed);

  // Explicit character-absence negative rules ("No people", "No characters") remain valid in character-free scenes
  if (isNegativeClause && CHARACTER_ABSENCE_RULE_RX.test(trimmed)) {
    return {
      clause: trimmed,
      status: 'visible_relevant',
      keep: true,
    };
  }

  // 1. Character-free scenes: suppress character/mask/face preservation or design directives
  const isCharacterFree =
    !visibility.characterVisible || effectiveSubject?.primaryCategory === 'no_subject';

  if (isCharacterFree && options.source !== 'scene_instruction') {
    const mentionsMask = /\b(mask|m[aá]scara)\b/i.test(trimmed);
    const sceneExplicitlyHasMaskObject =
      visibility.objectDetailFocus && /\b(mask|m[aá]scara)\b/i.test(sceneCtx);

    if (
      !isNegativeClause &&
      CHARACTER_OR_MASK_DIRECTIVE_RX.test(trimmed) &&
      !(mentionsMask && sceneExplicitlyHasMaskObject)
    ) {
      return {
        clause: trimmed,
        status: 'explicitly_excluded',
        keep: false,
        reasonEs:
          'Excluido por visibilidad contextual: la escena no contiene personajes ni ese elemento focal.',
      };
    }
  }

  // 2. Rear-facing subjects: suppress frontal facial/mask microdetails while keeping silhouette/garment/rear rules
  const isRearFacing = visibility.isRearFacing || effectiveSubject?.orientation === 'rear';
  if (isRearFacing && !isNegativeClause && options.source !== 'scene_instruction') {
    if (
      FRONTAL_FACIAL_DETAIL_RX.test(trimmed) &&
      !REAR_PRESERVED_IDENTITY_RX.test(trimmed)
    ) {
      return {
        clause: trimmed,
        status: 'outside_framing',
        keep: false,
        reasonEs:
          'Omitido por visibilidad contextual: el sujeto está de espaldas y los detalles faciales/frontales no son visibles.',
      };
    }
  }

  // 3. Tight framing crops: suppress unseen lower-body details (never suppress negative crop exclusions!)
  if (
    !isNegativeClause &&
    visibility.characterVisible &&
    !visibility.fullBodyVisible &&
    (visibility.shotSize === 'extreme_close_up' ||
      visibility.shotSize === 'close_up' ||
      visibility.shotSize === 'medium_close_up' ||
      visibility.shotSize === 'medium_shot') &&
    options.source !== 'scene_instruction'
  ) {
    if (LOWER_BODY_DETAIL_RX.test(trimmed)) {
      const lowerBodyMentionedInScene = LOWER_BODY_DETAIL_RX.test(sceneCtx);
      if (!lowerBodyMentionedInScene) {
        return {
          clause: trimmed,
          status: 'outside_framing',
          keep: false,
          reasonEs: `Fuera de encuadre (${visibility.shotSize}): detalle de cuerpo inferior no visible en plano cerrado/medio.`,
        };
      }
    }
  }

  // 4. Hidden architecture / minimal background on tight shots
  if (
    !isNegativeClause &&
    !visibility.architectureVisible &&
    (visibility.environmentVisible === 'none' || visibility.environmentVisible === 'minimal') &&
    options.source !== 'scene_instruction'
  ) {
    if (EXPANSIVE_ARCH_ENV_RX.test(trimmed) && !EXPANSIVE_ARCH_ENV_RX.test(sceneCtx)) {
      return {
        clause: trimmed,
        status: 'outside_framing',
        keep: false,
        reasonEs:
          'Fuera de encuadre: arquitectura o paisaje extenso oculto en plano cerrado con fondo mínimo.',
      };
    }
  }

  // 5. Approved-keyframe animation continuity: prevent unseen global props/objects from leaking into animation
  if (
    options.hasApprovedKeyframe &&
    !isNegativeClause &&
    (options.source === 'global_dna' || options.source === 'animation_continuity')
  ) {
    const matchedProp = trimmed.match(DISCRETE_UNSEEN_OBJECT_PROP_RX);
    if (matchedProp) {
      const propWord = matchedProp[0].toLowerCase().trim();
      const propRoot = propWord.replace(/s$/, '');
      const isMentionedInScene =
        sceneCtx.includes(propWord) || (propRoot.length >= 4 && sceneCtx.includes(propRoot));

      if (!isMentionedInScene) {
        return {
          clause: trimmed,
          status: 'outside_framing',
          keep: false,
          reasonEs: `Excluido en animación con keyframe aprobado: "${matchedProp[0]}" proviene del ADN global y no está presente en la escena activa.`,
        };
      }
    }

    // If camera is revealing new space (dolly_out/pan/tilt/crane), general architectural style is potentially_visible
    if (
      options.cameraMovementId &&
      REVEALING_CAMERA_MOVEMENTS.has(options.cameraMovementId)
    ) {
      return {
        clause: trimmed,
        status: 'potentially_visible',
        keep: true,
      };
    }
  }

  // 6. Uncertain subject classification: preserve conservatively without fabricating certainty
  if (effectiveSubject?.confidence === 'uncertain') {
    return {
      clause: trimmed,
      status: 'unknown_visibility',
      keep: true,
      reasonEs:
        'Visibilidad no verificable automáticamente con los metadatos actuales; se conserva de forma conservadora.',
    };
  }

  return {
    clause: trimmed,
    status: 'visible_relevant',
    keep: true,
  };
}

export interface ContextualVisibilityFilterResult {
  kept: string[];
  excluded: InstructionVisibilityEvaluation[];
  evaluations: InstructionVisibilityEvaluation[];
}

/**
 * Filters a list of instruction clauses through the APE 1.3.0 Contextual Visibility Engine.
 */
export function filterInstructionsByContextualVisibility(
  clauses: string[],
  visibility: SceneVisibilityProfile,
  subjectProfile?: SubjectIntelligenceProfile,
  options: ContextualVisibilityEvalOptions = { source: 'global_dna' }
): ContextualVisibilityFilterResult {
  const kept: string[] = [];
  const excluded: InstructionVisibilityEvaluation[] = [];
  const evaluations: InstructionVisibilityEvaluation[] = [];

  for (const clause of clauses) {
    const trimmed = (clause ?? '').trim();
    if (!trimmed) continue;
    const ev = evaluateInstructionVisibility(trimmed, visibility, subjectProfile, options);
    evaluations.push(ev);
    if (ev.keep) {
      kept.push(trimmed);
    } else {
      excluded.push(ev);
    }
  }

  return { kept, excluded, evaluations };
}

/**
 * Performs domain-agnostic Scene Visibility Analysis from existing scene direction,
 * shot size, framing boundaries, subject scale, background visibility, active references,
 * and APE 1.3.0 Universal Subject Intelligence.
 */
export function analyzeSceneVisibility(
  project: Project,
  scene: Scene,
  framingSpec: ResolvedFramingDefinition,
  orderedRefs: VisualReference[]
): SceneVisibilityProfile {
  const subjectProfile = analyzeSubjectIntelligence(project, scene, orderedRefs);

  const activeRoles = new Set<SceneReferenceRole>(
    orderedRefs.map((ref) => resolveSceneReferenceControl(scene, ref).role)
  );

  const sceneText = [
    scene.name,
    scene.narrativeDescription,
    scene.charactersInvolved,
    scene.locationAndEnvironment,
    scene.subjectAction,
    scene.composition,
    scene.lighting,
    framingSpec.customInstructions,
  ]
    .filter(Boolean)
    .join(' ');

  const refText = orderedRefs
    .map((r) => resolveSceneReferenceControl(scene, r).instructions)
    .filter(Boolean)
    .join(' ');

  const shotSize = framingSpec.shotSize;
  const shotTightness: SceneVisibilityProfile['shotTightness'] =
    shotSize === 'extreme_close_up'
      ? 'extreme_tight'
      : shotSize === 'close_up'
        ? 'tight'
        : shotSize === 'wide_shot' || shotSize === 'extreme_wide'
          ? 'wide'
          : 'medium';

  const hasArchRef =
    activeRoles.has('architectural') ||
    orderedRefs.some(
      (r) => r.category === 'architecture' || r.category === 'interiors'
    );
  const hasCharRole =
    activeRoles.has('character_identity') ||
    activeRoles.has('character_design_language') ||
    activeRoles.has('costume_accessories') ||
    activeRoles.has('pose');
  const hasMaskObjRole = activeRoles.has('mask_object_design');
  const hasColorPaletteRef = activeRoles.has('color_palette');
  const hasAtmosphereRef =
    activeRoles.has('atmosphere') || activeRoles.has('lighting_atmosphere');

  const rawChars = (scene.charactersInvolved ?? '').trim();
  const hasExplicitCharacterText =
    rawChars.length > 0 && !isExplicitCharacterAbsenceValue(rawChars);

  const isSubjectCharacterLike =
    subjectProfile.primaryCategory === 'human' ||
    subjectProfile.primaryCategory === 'humanoid_robot' ||
    subjectProfile.primaryCategory === 'animal' ||
    subjectProfile.primaryCategory === 'fictional_creature' ||
    (subjectProfile.primaryCategory === 'multiple_subjects' &&
      subjectProfile.allCategories.some(
        (c) =>
          c === 'human' ||
          c === 'humanoid_robot' ||
          c === 'animal' ||
          c === 'fictional_creature'
      ));

  const isExplicitlyNoSubject =
    subjectProfile.primaryCategory === 'no_subject' ||
    isExplicitCharacterAbsenceValue(rawChars) ||
    subjectProfile.primaryCategory === 'abstract_subject';

  const characterVisible =
    !isExplicitlyNoSubject &&
    (isSubjectCharacterLike ||
      framingSpec.contextMode === 'character' ||
      hasCharRole ||
      hasExplicitCharacterText ||
      (hasMaskObjRole && FACE_MASK_PATTERN.test(sceneText)));

  const isRearFacing =
    characterVisible &&
    (subjectProfile.orientation === 'rear' ||
      REAR_FACING_ORIENTATION_PATTERN.test(
        [
          scene.charactersInvolved,
          scene.subjectAction,
          scene.composition,
          scene.narrativeDescription,
          scene.animation?.subjectMovement,
        ]
          .filter(Boolean)
          .join(' ')
      ));

  const objectDetailFocus =
    subjectProfile.primaryCategory === 'product' ||
    subjectProfile.primaryCategory === 'vehicle' ||
    subjectProfile.primaryCategory === 'non_humanoid_robot' ||
    framingSpec.contextMode === 'object_machine' ||
    (!characterVisible && (hasMaskObjRole || OBJECT_DETAIL_PATTERN.test(sceneText)));

  let subjectType: SceneVisibilityProfile['subjectType'] = framingSpec.contextMode;
  if (
    subjectProfile.primaryCategory === 'product' ||
    subjectProfile.primaryCategory === 'vehicle' ||
    subjectProfile.primaryCategory === 'non_humanoid_robot'
  ) {
    subjectType = 'object_machine';
  } else if (isSubjectCharacterLike) {
    subjectType = 'character';
  } else if (
    subjectProfile.primaryCategory === 'architecture' ||
    subjectProfile.primaryCategory === 'natural_environment' ||
    subjectProfile.primaryCategory === 'interior_environment' ||
    subjectProfile.primaryCategory === 'no_subject' ||
    subjectProfile.primaryCategory === 'abstract_subject'
  ) {
    subjectType = 'environment_architecture';
  } else if (
    !characterVisible &&
    objectDetailFocus &&
    !hasArchRef &&
    !ARCHITECTURE_SCENE_FOCUS_PATTERN.test(sceneText)
  ) {
    subjectType = 'object_machine';
  } else if (
    framingSpec.contextMode === 'environment_architecture' &&
    characterVisible &&
    shotTightness !== 'wide'
  ) {
    subjectType = 'mixed';
  }

  // Resolve effective background visibility
  let environmentVisible: SceneVisibilityProfile['environmentVisible'];
  if (framingSpec.backgroundVisibilityId === 'extensive') {
    environmentVisible = 'extensive';
  } else if (framingSpec.backgroundVisibilityId === 'moderate') {
    environmentVisible = 'moderate';
  } else if (framingSpec.backgroundVisibilityId === 'minimal') {
    environmentVisible = shotTightness === 'extreme_tight' ? 'none' : 'minimal';
  } else {
    if (shotSize === 'extreme_close_up') {
      environmentVisible = 'none';
    } else if (shotSize === 'close_up') {
      environmentVisible =
        subjectType === 'environment_architecture' ? 'moderate' : 'minimal';
    } else if (shotSize === 'medium_close_up') {
      environmentVisible =
        subjectType === 'environment_architecture' ? 'moderate' : 'minimal';
    } else if (
      shotSize === 'medium_shot' ||
      shotSize === 'medium_wide' ||
      shotSize === 'full_shot'
    ) {
      environmentVisible = 'moderate';
    } else {
      environmentVisible = 'extensive';
    }
  }

  const architectureVisible =
    subjectProfile.primaryCategory === 'architecture' ||
    subjectProfile.primaryCategory === 'interior_environment' ||
    subjectType === 'environment_architecture' ||
    hasArchRef ||
    environmentVisible === 'extensive' ||
    (environmentVisible === 'moderate' &&
      (shotTightness === 'wide' ||
        shotSize === 'full_shot' ||
        shotSize === 'medium_wide' ||
        ARCHITECTURE_SCENE_FOCUS_PATTERN.test(scene.locationAndEnvironment ?? '') ||
        ARCHITECTURE_SCENE_FOCUS_PATTERN.test(scene.composition ?? '') ||
        ARCHITECTURE_SCENE_FOCUS_PATTERN.test(scene.narrativeDescription ?? '') ||
        ARCHITECTURE_SCENE_FOCUS_PATTERN.test(scene.name ?? '')));

  const faceOrMaskFocus =
    characterVisible &&
    !isRearFacing &&
    shotSize !== 'extreme_wide' &&
    (shotTightness === 'extreme_tight' ||
      shotTightness === 'tight' ||
      shotSize === 'medium_close_up' ||
      FACE_MASK_PATTERN.test(sceneText) ||
      hasMaskObjRole);

  const upperGarmentVisible =
    characterVisible &&
    shotSize !== 'extreme_close_up' &&
    shotSize !== 'extreme_wide';

  const fullBodyVisible =
    characterVisible &&
    (shotSize === 'full_shot' ||
      shotSize === 'wide_shot' ||
      shotSize === 'extreme_wide');

  const atmosphereVisible =
    environmentVisible === 'extensive' ||
    environmentVisible === 'moderate' ||
    hasAtmosphereRef ||
    /\b(fog|mist|haze|smoke|dust|rain|snow|steam|atmospher|niebla|bruma|humo|lluvia|polvo)\b/i.test(
      `${scene.lighting} ${scene.locationAndEnvironment} ${scene.narrativeDescription}`
    );

  const explicitHexRequired =
    hasColorPaletteRef ||
    EXPLICIT_HEX_REQUEST_PATTERN.test(`${sceneText} ${refText}`);

  const visibleDomainsEs: string[] = [];
  const hiddenDomainsEs: string[] = [];

  if (characterVisible) {
    if (isRearFacing) {
      visibleDomainsEs.push('Silueta, vestuario y orientación de espaldas');
      hiddenDomainsEs.push('Rasgos faciales y expresión frontal (sujeto de espaldas)');
    } else if (shotSize === 'extreme_wide') {
      visibleDomainsEs.push('Silueta y escala de figura distante');
      hiddenDomainsEs.push('Microdetalles faciales (gran plano general)');
    } else if (shotSize === 'extreme_close_up') {
      visibleDomainsEs.push('Rasgo o detalle focal del sujeto');
    } else if (faceOrMaskFocus) {
      visibleDomainsEs.push(
        subjectProfile.primaryCategory === 'humanoid_robot'
          ? 'Cabeza / unidad óptica y diseño superior del robot'
          : 'Identidad facial o rasgo focal principal'
      );
    } else {
      visibleDomainsEs.push('Silueta y presencia del sujeto');
    }
    if (upperGarmentVisible) {
      visibleDomainsEs.push(
        subjectProfile.primaryCategory === 'humanoid_robot'
          ? 'Chasis superior, hombros articulados y equipamiento'
          : 'Vestuario superior / hombros'
      );
    }
    if (fullBodyVisible) visibleDomainsEs.push('Cuerpo completo y postura integral');
    else hiddenDomainsEs.push('Cuerpo inferior / piernas / base');
  } else {
    hiddenDomainsEs.push('Anatomía y vestuario de personajes');
  }

  if (objectDetailFocus) {
    visibleDomainsEs.push('Geometría y detalles de objeto/vehículo/unidad');
  }

  visibleDomainsEs.push('Materiales y texturas visibles', 'Iluminación directa');

  if (architectureVisible) {
    visibleDomainsEs.push('Arquitectura y escala estructural');
  } else {
    hiddenDomainsEs.push('Arquitectura extensa / estructuras de fondo');
  }

  if (environmentVisible === 'extensive') {
    visibleDomainsEs.push('Entorno amplio y profundidad espacial');
  } else if (environmentVisible === 'moderate') {
    visibleDomainsEs.push('Entorno inmediato');
  } else if (environmentVisible === 'minimal') {
    visibleDomainsEs.push('Fondo mínimo desenfocado');
    hiddenDomainsEs.push('Paisaje / entorno extenso');
  } else {
    hiddenDomainsEs.push('Fondo y entorno circundante');
  }

  if (atmosphereVisible) {
    visibleDomainsEs.push('Atmósfera / aire visible');
  } else {
    hiddenDomainsEs.push('Perspectiva atmosférica profunda');
  }

  const subjectLabelEs =
    subjectProfile.primaryCategory === 'humanoid_robot'
      ? 'Robot humanoide'
      : subjectProfile.primaryCategory === 'non_humanoid_robot'
        ? 'Robot no humanoide / dron'
        : subjectProfile.primaryCategory === 'animal'
          ? 'Animal / fauna'
          : subjectProfile.primaryCategory === 'fictional_creature'
            ? 'Criatura ficticia'
            : subjectProfile.primaryCategory === 'product'
              ? 'Producto / objeto'
              : subjectProfile.primaryCategory === 'vehicle'
                ? 'Vehículo'
                : subjectProfile.primaryCategory === 'abstract_subject'
                  ? 'Sujeto abstracto'
                  : subjectProfile.primaryCategory === 'no_subject'
                    ? 'Sin personajes'
                    : subjectType === 'character'
                      ? 'Personaje'
                      : subjectType === 'object_machine'
                        ? 'Objeto / máquina'
                        : subjectType === 'environment_architecture'
                          ? 'Arquitectura / entorno'
                          : 'Mixto (sujeto + arquitectura)';

  const envLabelEs =
    environmentVisible === 'none'
      ? 'sin fondo'
      : environmentVisible === 'minimal'
        ? 'fondo mínimo'
        : environmentVisible === 'moderate'
          ? 'entorno moderado'
          : 'entorno amplio';

  const summaryEs = `${subjectLabelEs}${isRearFacing ? ' (de espaldas)' : ''} · ${framingSpec.shotCode} (${envLabelEs}) · Arquitectura ${
    architectureVisible ? 'visible' : 'oculta/irrelevante'
  }`;

  return {
    subjectType,
    shotSize,
    shotTightness,
    subjectScale: framingSpec.subjectScaleId,
    backgroundVisibility: framingSpec.backgroundVisibilityId,
    architectureVisible,
    environmentVisible,
    characterVisible,
    isRearFacing,
    faceOrMaskFocus,
    upperGarmentVisible,
    fullBodyVisible,
    objectDetailFocus,
    atmosphereVisible,
    explicitHexRequired,
    visibleDomainsEs,
    hiddenDomainsEs,
    summaryEs,
    subjectProfile,
  };
}
