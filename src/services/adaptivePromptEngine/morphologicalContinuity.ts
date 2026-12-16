import {
  MORPHOLOGICAL_CONTINUITY_MODE_OPTIONS,
  MORPHOLOGICAL_DIMENSION_OPTIONS,
  resolveSceneCompositionIsolation,
  resolveSceneMorphologicalContinuity,
  resolveSceneReferenceControl,
} from '../../data/catalogs';
import {
  MorphologicalContinuityDimensionId,
  MorphologicalContinuityMode,
  Project,
  Scene,
  SceneCompositionIsolationConfig,
  SubjectCategoryId,
  VisualReference,
} from '../../types/project';
import { SubjectIntelligenceProfile } from './subjectIntelligence';
import {
  ContinuityConflictNotice,
  ResolvedMorphologicalContinuity,
} from './types';

const NEW_INDIVIDUAL_INTENT_RE =
  /\b(new\s+(?:distinct\s+|unique\s+|original\s+|unseen\s+|unnamed\s+|separate\s+|different\s+)?(?:individual|character|subject|unit|robot|figure|creature|animal|specimen|person|inhabitant|vehicle|model|prototype|variant|building|structure|product|member|design)|previously\s+undefined|not\s+previously\s+(?:seen|defined)|different\s+(?:individual|character|subject|unit|person|specimen|variant)|distinct\s+(?:new\s+)?(?:individual|character|unit|subject|specimen)|another\s+(?:distinct\s+)?(?:individual|unit|member|specimen|character)\s+(?:of|from)\s+(?:the\s+same|this)|unseen\s+(?:member|individual|unit|character)|without\s+cloning|do\s+not\s+clone|no\s+clonar|nuevo\s+(?:individuo|personaje|sujeto|ejemplar|modelo|dise[nñ]o|robot|veh[ií]culo)|nueva\s+(?:criatura|unidad|variante|figura|edificaci[oó]n)|individuo\s+(?:nuevo|distinto|no\s+definido|in[eé]dito)|distinto\s+individuo|no\s+definido\s+previamente|sin\s+clonar)\b/i;

const MORPHOLOGICAL_FAMILY_REF_SIGNAL_RE =
  /\b(morphology|morphological|proportions?|silhouette|anatomy|anatomical|chassis|neck|shoulders?|torso|limbs?|head[\s-]?shape|slender|compact|hydraulic|articulated|lineup|family|species|breed|architectural\s+grammar|structural\s+proportions?|morfolog[ií]a|proporciones|silueta|anatom[ií]a|familia)\b/i;

function hasActiveRole(
  scene: Scene,
  refs: VisualReference[],
  roles: string[]
): boolean {
  const set = new Set(roles);
  return refs.some((ref) => set.has(resolveSceneReferenceControl(scene, ref).role));
}

function hasHighPriorityIdentityRef(scene: Scene, refs: VisualReference[]): boolean {
  return refs.some((ref) => {
    const ctrl = resolveSceneReferenceControl(scene, ref);
    return (
      (ctrl.role === 'character_identity' || ctrl.role === 'mask_object_design') &&
      ctrl.priority === 'high'
    );
  });
}

function formatPossessive(noun: string): string {
  const trimmed = noun.trim();
  if (!trimmed) return '';
  return /s$/i.test(trimmed) ? `${trimmed}’` : `${trimmed}’s`;
}

/**
 * APE 1.3.2: Detects whether the active scene explicitly calls for a new / distinct /
 * previously undefined individual rather than cloning an established single subject.
 */
export function detectNewIndividualIntent(
  scene: Scene,
  subjectProfile?: SubjectIntelligenceProfile
): boolean {
  const sceneIntentText = [
    scene.name,
    scene.charactersInvolved,
    scene.narrativeDescription,
    scene.subjectAction,
    scene.composition,
  ]
    .filter(Boolean)
    .join(' ');

  if (NEW_INDIVIDUAL_INTENT_RE.test(sceneIntentText)) {
    return true;
  }

  // Also inspect per-reference instructions for explicit new-individual directives
  const refInstructions = Object.values(scene.referenceControls ?? {})
    .map((ctrl) => ctrl?.instructions ?? '')
    .filter(Boolean)
    .join(' ');
  if (NEW_INDIVIDUAL_INTENT_RE.test(refInstructions)) {
    return true;
  }

  return subjectProfile?.identityScope === 'design_family' &&
    /\b(new|distinct|different|variant|nuevo|distinto|variante)\b/i.test(sceneIntentText);
}

function hasMorphologicalFamilyRefContent(
  scene: Scene,
  orderedRefs: VisualReference[]
): boolean {
  return orderedRefs.some((ref) => {
    const ctrl = resolveSceneReferenceControl(scene, ref);
    if (ctrl.role !== 'character_design_language') return false;
    const text = `${ref.name} ${ref.description} ${ctrl.instructions}`;
    return (
      ref.sourceFramingTag === 'multi_subject' ||
      ref.sourceFramingTag === 'turnaround' ||
      MORPHOLOGICAL_FAMILY_REF_SIGNAL_RE.test(text)
    );
  });
}

function resolveEffectiveMode(
  requested: MorphologicalContinuityMode,
  scene: Scene,
  orderedRefs: VisualReference[],
  newIndividualIntent: boolean,
  subjectProfile?: SubjectIntelligenceProfile
): Exclude<MorphologicalContinuityMode, 'automatic'> {
  if (requested !== 'automatic') {
    return requested;
  }

  const hasIdentityRef = hasActiveRole(scene, orderedRefs, [
    'character_identity',
    'mask_object_design',
  ]);
  const hasDesignFamilyRef = hasActiveRole(scene, orderedRefs, [
    'character_design_language',
  ]);

  if (newIndividualIntent && !hasIdentityRef) {
    return hasDesignFamilyRef || hasMorphologicalFamilyRefContent(scene, orderedRefs)
      ? 'morphological_family'
      : 'morphological_family';
  }

  if (hasIdentityRef) {
    return hasHighPriorityIdentityRef(scene, orderedRefs)
      ? 'strict_morphological'
      : 'individual_identity';
  }
  if (hasDesignFamilyRef) {
    return hasMorphologicalFamilyRefContent(scene, orderedRefs)
      ? 'morphological_family'
      : 'design_family';
  }
  if (subjectProfile?.identityScope === 'design_family') {
    return 'design_family';
  }
  if (
    subjectProfile?.identityScope === 'individual_identity' ||
    subjectProfile?.identityScope === 'object_instance'
  ) {
    return 'individual_identity';
  }
  return 'design_family';
}

function shouldContinuityApply(
  requested: MorphologicalContinuityMode,
  scene: Scene,
  orderedRefs: VisualReference[],
  subjectProfile?: SubjectIntelligenceProfile
): boolean {
  if (
    requested === 'strict_morphological' ||
    requested === 'morphological_family' ||
    requested === 'custom'
  ) {
    return true;
  }

  const hasIdentityOrObjectRef = hasActiveRole(scene, orderedRefs, [
    'character_identity',
    'mask_object_design',
    'character_design_language',
    'costume_accessories',
  ]);
  if (hasIdentityOrObjectRef) {
    return true;
  }

  const primary = subjectProfile?.primaryCategory;
  if (
    primary === 'no_subject' ||
    primary === 'natural_environment' ||
    primary === 'abstract_subject'
  ) {
    return false;
  }

  if (
    (primary === 'architecture' || primary === 'interior_environment') &&
    requested === 'automatic'
  ) {
    return hasActiveRole(scene, orderedRefs, ['architectural', 'visual_continuity']);
  }

  // When no visual references are attached in automatic mode, do not inject
  // abstract reference-continuity boilerplate into text-only scenes.
  if (requested === 'automatic' && orderedRefs.length === 0) {
    return false;
  }

  return subjectProfile?.visibilityState !== 'absent';
}

function getDimensionsForMode(
  effectiveMode: Exclude<MorphologicalContinuityMode, 'automatic'>,
  customDimensions?: Partial<Record<MorphologicalContinuityDimensionId, boolean>>
): MorphologicalContinuityDimensionId[] {
  const allDims: MorphologicalContinuityDimensionId[] = [
    'individual_identity',
    'structural_morphology',
    'relative_proportions',
    'distinctive_silhouette',
    'construction_or_anatomical_logic',
    'surface_materials',
    'distinctive_features',
    'accessories_and_attachments',
  ];

  switch (effectiveMode) {
    case 'design_family':
      return [
        'construction_or_anatomical_logic',
        'surface_materials',
      ];
    case 'morphological_family':
      return [
        'structural_morphology',
        'relative_proportions',
        'distinctive_silhouette',
        'construction_or_anatomical_logic',
        'surface_materials',
      ];
    case 'individual_identity':
      return [
        'individual_identity',
        'structural_morphology',
        'relative_proportions',
        'distinctive_silhouette',
        'surface_materials',
        'distinctive_features',
        'accessories_and_attachments',
      ];
    case 'strict_morphological':
      return allDims;
    case 'custom':
    default:
      return allDims.filter((d) => Boolean(customDimensions?.[d]));
  }
}

interface CategoryLexicon {
  subjectNoun: string;
  familySubjectNoun: string;
  familyVariationAllowEn: string;
  dimensionPhrases: Record<MorphologicalContinuityDimensionId, string>;
  familyDimensionPhrases: Record<MorphologicalContinuityDimensionId, string>;
}

function getCategoryLexicon(category: SubjectCategoryId): CategoryLexicon {
  switch (category) {
    case 'human':
      return {
        subjectNoun: 'this specific human subject',
        familySubjectNoun: 'a distinct new human individual within this visual family',
        familyVariationAllowEn:
          'allow individual facial structure, hairstyle, expression, markings, wardrobe details, and personal presence to vary naturally without cloning any single reference person',
        dimensionPhrases: {
          individual_identity: 'exact individual facial and personal identity',
          structural_morphology: 'established facial structure and physical build',
          relative_proportions: 'relative head-to-shoulder and anatomical proportions',
          distinctive_silhouette: 'recognizable head, hair, and wardrobe silhouette',
          construction_or_anatomical_logic: 'consistent human anatomical build and natural proportions',
          surface_materials: 'consistent skin, hair, and garment surface materials',
          distinctive_features: 'distinctive facial traits, marks, and visible details',
          accessories_and_attachments: 'established wardrobe elements and personal accessories',
        },
        familyDimensionPhrases: {
          individual_identity: 'distinct new personal identity belonging to this visual family',
          structural_morphology: 'shared family anatomical build and stylized head/body proportions',
          relative_proportions: 'characteristic family head-to-shoulder and figure proportions',
          distinctive_silhouette: 'family-consistent silhouette language with individual variation',
          construction_or_anatomical_logic: 'consistent human anatomical and tailoring logic',
          surface_materials: 'shared skin, hair, and fabric material language',
          distinctive_features: 'original individual facial traits and natural variations within the family style',
          accessories_and_attachments: 'scene-specific personal wardrobe pieces and accessories within the shared world',
        },
      };

    case 'humanoid_robot':
      return {
        subjectNoun: 'this specific humanoid mechanical unit',
        familySubjectNoun: 'a distinct new humanoid mechanical unit within this morphological family',
        familyVariationAllowEn:
          'allow unique head geometry, optical configuration, markings, accessories, wear patterns, and individual character without cloning any existing reference unit',
        dimensionPhrases: {
          individual_identity: 'exact individual unit identity and head-unit design',
          structural_morphology: 'exact chassis architecture, head geometry, and armored housing',
          relative_proportions: 'relative head-to-torso, shoulder, and limb proportions',
          distinctive_silhouette: 'unmistakable mechanical silhouette and outer profile',
          construction_or_anatomical_logic: 'articulated mechanical joint, frame, and assembly logic',
          surface_materials: 'established metallic/composite finishes, patina, and weathering',
          distinctive_features: 'optical sensors, panel seams, insignia, and wear markings',
          accessories_and_attachments: 'mounted modules, cables, harnesses, and attachments',
        },
        familyDimensionPhrases: {
          individual_identity: 'distinct new mechanical unit belonging to this design lineage',
          structural_morphology: 'shared family chassis architecture and articulated structural anatomy',
          relative_proportions: 'characteristic family head-to-torso, shoulder, and limb proportions',
          distinctive_silhouette: 'family-consistent mechanical silhouette class with unique individual contour',
          construction_or_anatomical_logic: 'shared joint engineering, hydraulic/mechanical linkage, and assembly principles',
          surface_materials: 'shared metallic/composite material language, coatings, and patina response',
          distinctive_features: 'original unit-specific optical layout, panel details, and wear markings',
          accessories_and_attachments: 'role-appropriate individual fixtures and attachments within the family vocabulary',
        },
      };

    case 'non_humanoid_robot':
      return {
        subjectNoun: 'this specific mechanical unit',
        familySubjectNoun: 'a distinct new mechanical unit within this morphological family',
        familyVariationAllowEn:
          'allow unique sensor housing geometry, functional tools, serial markings, and individual wear without cloning an existing unit',
        dimensionPhrases: {
          individual_identity: 'exact individual unit identity and chassis designation',
          structural_morphology: 'established non-humanoid hull geometry and frame layout',
          relative_proportions: 'relative chassis, sensor-pod, and actuator proportions',
          distinctive_silhouette: 'distinctive mechanical profile and contour',
          construction_or_anatomical_logic: 'mechanical linkage, propulsion, and assembly logic',
          surface_materials: 'industrial coatings, surface wear, and finish response',
          distinctive_features: 'optical arrays, vents, serial markings, and panel lines',
          accessories_and_attachments: 'attached tools, antennas, and modular fixtures',
        },
        familyDimensionPhrases: {
          individual_identity: 'distinct new mechanical model within this industrial lineage',
          structural_morphology: 'shared family hull architecture and modular structural morphology',
          relative_proportions: 'characteristic family chassis, sensor, and actuator proportions',
          distinctive_silhouette: 'family-consistent mechanical silhouette grammar with unique variant geometry',
          construction_or_anatomical_logic: 'shared linkage, propulsion, and industrial assembly principles',
          surface_materials: 'shared industrial coatings, wear language, and surface response',
          distinctive_features: 'original unit-specific sensor layouts, vents, and markings',
          accessories_and_attachments: 'task-specific modular tools and attachments consistent with the family',
        },
      };

    case 'animal':
      return {
        subjectNoun: 'this specific animal subject',
        familySubjectNoun: 'a distinct new individual of this animal species/family',
        familyVariationAllowEn:
          'allow natural individual variation in coat/plumage patterns, facial expression, minor markings, and build without cloning a specific reference animal',
        dimensionPhrases: {
          individual_identity: 'individual animal identity and recognizable markings',
          structural_morphology: 'species-accurate cranial, torso, and limb morphology',
          relative_proportions: 'relative head, neck, body, and limb proportions',
          distinctive_silhouette: 'authentic natural silhouette and posture profile',
          construction_or_anatomical_logic: 'natural zoological skeletal and muscular structure',
          surface_materials: 'consistent coat, fur, feather, or scale texture',
          distinctive_features: 'distinctive eye traits, coloration patterns, and scars',
          accessories_and_attachments: 'any established collar, harness, or natural attachments',
        },
        familyDimensionPhrases: {
          individual_identity: 'distinct new animal individual within the same species',
          structural_morphology: 'shared species-accurate cranial, torso, and limb morphology',
          relative_proportions: 'characteristic species proportions across head, neck, body, and limbs',
          distinctive_silhouette: 'authentic species silhouette with natural individual variation',
          construction_or_anatomical_logic: 'consistent zoological skeletal and muscular anatomy',
          surface_materials: 'shared coat, fur, feather, or scale texture language',
          distinctive_features: 'unique individual markings, eye traits, and natural coloration variation',
          accessories_and_attachments: 'scene-appropriate collars, harnesses, or natural attachments if present',
        },
      };

    case 'fictional_creature':
      return {
        subjectNoun: 'this specific creature',
        familySubjectNoun: 'a distinct new individual creature of this morphological species',
        familyVariationAllowEn:
          'allow individual variation in horn/crest geometry, markings, coloration accents, ornamentation, and temperament without cloning an existing reference creature',
        dimensionPhrases: {
          individual_identity: 'exact individual creature identity',
          structural_morphology: 'established cranial, torso, and appendage morphology',
          relative_proportions: 'relative scale across head, body, limbs, wings, or tail',
          distinctive_silhouette: 'unmistakable creature silhouette and contour',
          construction_or_anatomical_logic: 'internal anatomical logic and limb articulation',
          surface_materials: 'consistent skin, scale, chitin, fur, or organic surface texture',
          distinctive_features: 'distinctive crests, horns, markings, and sensory organs',
          accessories_and_attachments: 'established ornaments, gear, or symbiotic attachments',
        },
        familyDimensionPhrases: {
          individual_identity: 'distinct new creature individual within the same biological family',
          structural_morphology: 'shared species cranial, torso, and appendage morphology',
          relative_proportions: 'characteristic family proportions across head, body, limbs, wings, or tail',
          distinctive_silhouette: 'recognizable species silhouette grammar with unique individual features',
          construction_or_anatomical_logic: 'shared anatomical articulation and creature physiology',
          surface_materials: 'shared organic skin, scale, chitin, or fur material language',
          distinctive_features: 'original individual crests, horns, markings, and sensory variations',
          accessories_and_attachments: 'individual ornaments or gear consistent with the creature culture',
        },
      };

    case 'vehicle':
      return {
        subjectNoun: 'this specific vehicle',
        familySubjectNoun: 'a distinct new vehicle variant within this design/morphological family',
        familyVariationAllowEn:
          'allow unique body trim, lighting details, livery markings, external fixtures, and variant geometry without cloning an identical reference vehicle',
        dimensionPhrases: {
          individual_identity: 'exact vehicle model and individual unit identity',
          structural_morphology: 'established bodywork, cabin, and chassis geometry',
          relative_proportions: 'relative wheelbase, cabin, overhang, and volume proportions',
          distinctive_silhouette: 'recognizable exterior body silhouette and roofline',
          construction_or_anatomical_logic: 'engineering assembly, panel gaps, and mechanical layout',
          surface_materials: 'consistent paint finish, metal trim, glass, and wear',
          distinctive_features: 'headlight signatures, grilles, badges, and livery details',
          accessories_and_attachments: 'mounted racks, spoilers, lights, and external fixtures',
        },
        familyDimensionPhrases: {
          individual_identity: 'distinct new vehicle model within the same manufacturer/design lineage',
          structural_morphology: 'shared family chassis architecture, body surfacing, and cabin grammar',
          relative_proportions: 'characteristic family wheelbase, cabin, and volume proportions',
          distinctive_silhouette: 'family-consistent aerodynamic/body silhouette with unique variant profile',
          construction_or_anatomical_logic: 'shared engineering assembly, panel logic, and mechanical principles',
          surface_materials: 'shared paint, metal trim, glass, and weathering material language',
          distinctive_features: 'variant-specific lamp signatures, grilles, badges, and livery markings',
          accessories_and_attachments: 'variant-appropriate racks, housings, and mounted equipment',
        },
      };

    case 'product':
      return {
        subjectNoun: 'this specific product or object',
        familySubjectNoun: 'a distinct new product variant within this morphological product line',
        familyVariationAllowEn:
          'allow unique form details, controls, surface engravings, and functional variations without cloning a single existing reference SKU',
        dimensionPhrases: {
          individual_identity: 'exact object identity and signature form',
          structural_morphology: 'precise industrial form factor and physical geometry',
          relative_proportions: 'exact dimensional and component proportions',
          distinctive_silhouette: 'unmistakable object silhouette and edge profile',
          construction_or_anatomical_logic: 'craftsmanship, joinery, and component assembly logic',
          surface_materials: 'established material finishes, texture, and patina',
          distinctive_features: 'engravings, controls, emblems, and micro-details',
          accessories_and_attachments: 'caps, straps, fittings, and attached components',
        },
        familyDimensionPhrases: {
          individual_identity: 'distinct new product item belonging to the same product line',
          structural_morphology: 'shared industrial form-factor grammar and structural morphology',
          relative_proportions: 'characteristic product-line dimensional and ergonomic proportions',
          distinctive_silhouette: 'family-consistent contour language with unique item geometry',
          construction_or_anatomical_logic: 'shared craftsmanship, joinery, and assembly principles',
          surface_materials: 'shared material finishes, tactile textures, and patina language',
          distinctive_features: 'item-specific engravings, controls, and functional details',
          accessories_and_attachments: 'item-appropriate fittings, straps, or companion components',
        },
      };

    case 'architecture':
      return {
        subjectNoun: 'this specific architectural structure',
        familySubjectNoun: 'a distinct new building within this architectural morphological family',
        familyVariationAllowEn:
          'allow unique massing composition, aperture arrangement, ornamental details, and site adaptation without duplicating an exact reference building',
        dimensionPhrases: {
          individual_identity: 'exact building identity and monumental character',
          structural_morphology: 'established massing, facade geometry, and structural rhythm',
          relative_proportions: 'relative story, opening, column, and bay proportions',
          distinctive_silhouette: 'recognizable skyline, roof, and structural silhouette',
          construction_or_anatomical_logic: 'authentic load-bearing and architectural construction logic',
          surface_materials: 'consistent masonry, cladding, stone, metal, and weathering',
          distinctive_features: 'ornamental reliefs, carvings, mullions, and motifs',
          accessories_and_attachments: 'architectural fixtures, hardware, and mounted elements',
        },
        familyDimensionPhrases: {
          individual_identity: 'distinct new architectural work within the same vernacular/architectural family',
          structural_morphology: 'shared architectural massing grammar, structural bays, and spatial morphology',
          relative_proportions: 'characteristic family story, aperture, column, and volumetric proportions',
          distinctive_silhouette: 'family-consistent skyline and roof vocabulary with unique building form',
          construction_or_anatomical_logic: 'shared load-bearing, structural joinery, and construction principles',
          surface_materials: 'shared masonry, stone, metal, cladding, and weathering material language',
          distinctive_features: 'building-specific reliefs, fenestration motifs, and facade variations',
          accessories_and_attachments: 'building-specific fixtures, hardware, and mounted elements',
        },
      };

    case 'interior_environment':
      return {
        subjectNoun: 'this specific interior space',
        familySubjectNoun: 'a distinct new interior space within this spatial morphological family',
        familyVariationAllowEn:
          'allow unique room layout, furnishings, surface wear, and spatial details without duplicating an identical reference room',
        dimensionPhrases: {
          individual_identity: 'established room identity and spatial character',
          structural_morphology: 'room geometry, wall planes, and structural openings',
          relative_proportions: 'ceiling height, aperture, and spatial scale proportions',
          distinctive_silhouette: 'recognizable interior architectural profile',
          construction_or_anatomical_logic: 'consistent structural joinery and spatial layout logic',
          surface_materials: 'established wall, floor, trim, and surface materials',
          distinctive_features: 'distinctive moldings, wear patterns, and spatial motifs',
          accessories_and_attachments: 'established fixed furnishings and architectural fixtures',
        },
        familyDimensionPhrases: {
          individual_identity: 'distinct new room belonging to the same architectural world',
          structural_morphology: 'shared interior spatial geometry, wall-plane rhythm, and opening grammar',
          relative_proportions: 'characteristic ceiling-height, aperture, and spatial proportions',
          distinctive_silhouette: 'family-consistent interior architectural profile with unique layout',
          construction_or_anatomical_logic: 'shared structural joinery and interior construction logic',
          surface_materials: 'shared wall, floor, trim, and surface patina language',
          distinctive_features: 'room-specific moldings, wear patterns, and localized details',
          accessories_and_attachments: 'scene-specific furnishings and fixtures coherent with the environment',
        },
      };

    case 'multiple_subjects':
      return {
        subjectNoun: 'the established primary subjects',
        familySubjectNoun: 'distinct new individuals sharing this morphological family',
        familyVariationAllowEn:
          'allow each individual to vary in geometry, distinctive features, markings, accessories, and character without cloning identical reference subjects',
        dimensionPhrases: {
          individual_identity: 'each primary subject’s individual identity',
          structural_morphology: 'each subject’s established structural morphology',
          relative_proportions: 'consistent internal and relative proportions',
          distinctive_silhouette: 'recognizable silhouettes for each established subject',
          construction_or_anatomical_logic: 'category-accurate structural or anatomical logic',
          surface_materials: 'established surface materials and finish response',
          distinctive_features: 'distinctive markings and signature details',
          accessories_and_attachments: 'established gear, props, and attachments',
        },
        familyDimensionPhrases: {
          individual_identity: 'distinct individual identities within the shared visual lineage',
          structural_morphology: 'shared family structural morphology across distinct subjects',
          relative_proportions: 'characteristic family internal and relative proportions',
          distinctive_silhouette: 'family-consistent silhouette language with distinct individual contours',
          construction_or_anatomical_logic: 'shared structural or anatomical construction principles',
          surface_materials: 'shared surface material language and finish response',
          distinctive_features: 'unique individual markings and distinguishing features per subject',
          accessories_and_attachments: 'varied individual accessories and attachments within the shared world',
        },
      };

    case 'natural_environment':
    case 'abstract_subject':
    case 'no_subject':
    case 'unknown_custom':
    default:
      return {
        subjectNoun: 'the subject',
        familySubjectNoun: 'a distinct new subject within this morphological family',
        familyVariationAllowEn:
          'allow individual geometry, distinctive features, markings, accessories, and character to vary freely without cloning an existing reference subject',
        dimensionPhrases: {
          individual_identity: 'established individual visual identity',
          structural_morphology: 'consistent structural morphology and core geometry',
          relative_proportions: 'consistent relative proportions',
          distinctive_silhouette: 'recognizable outer silhouette',
          construction_or_anatomical_logic: 'consistent structural or physical logic',
          surface_materials: 'established surface materials and textures',
          distinctive_features: 'distinctive signature visual features',
          accessories_and_attachments: 'established attached elements and accessories',
        },
        familyDimensionPhrases: {
          individual_identity: 'distinct new individual belonging to this visual family',
          structural_morphology: 'shared family structural anatomy and core morphological grammar',
          relative_proportions: 'characteristic family relative proportions',
          distinctive_silhouette: 'family-consistent silhouette class with unique individual contour',
          construction_or_anatomical_logic: 'shared structural, anatomical, or construction principles',
          surface_materials: 'shared material language, finishes, and texture response',
          distinctive_features: 'original individual details and markings within the family aesthetic',
          accessories_and_attachments: 'individual accessories and attachments coherent with the world',
        },
      };
  }
}

function buildIsolationGuardSentence(
  isolation: SceneCompositionIsolationConfig,
  compact: boolean
): string {
  const isolated: string[] = [];
  if (isolation.isolatePose) isolated.push('pose');
  if (isolation.isolateCameraAngle) isolated.push('camera angle');
  if (isolation.isolateFraming) isolated.push('original reference framing');
  if (isolation.strictIsolation) isolated.push('frame position or scale');
  if (isolation.isolateBackground) isolated.push('background');
  if (isolation.isolateLighting) isolated.push('lighting');

  if (isolated.length === 0) {
    return '';
  }

  if (compact) {
    const shortList = isolated.slice(0, 5).join(', ');
    return `Keep ${shortList} governed strictly by this scene rather than reference layout.`;
  }
  return `Strictly decouple identity and morphology from ${isolated.join(', ')}; never inherit reference posture, shot distance, or background.`;
}

/**
 * APE 1.3.2 Universal Morphological Continuity Resolver.
 * Supports:
 * - Design Family (`design_family`): shared aesthetic, construction logic, and materials.
 * - Morphological Family (`morphological_family`): shared structural anatomy, characteristic proportions,
 *   construction principles, and material language across distinct/new individuals without cloning.
 * - Individual Identity (`individual_identity`): preservation of a specific subject.
 * - Strict Morphological Continuity (`strict_morphological`): exact preservation of individual identity & morphology.
 * - Custom (`custom`): independently configurable dimensions with context-aware semantic interpretation.
 */
export function resolveMorphologicalContinuity(
  _project: Project,
  scene: Scene,
  orderedRefs: VisualReference[],
  subjectProfile?: SubjectIntelligenceProfile
): ResolvedMorphologicalContinuity {
  const config = resolveSceneMorphologicalContinuity(scene);
  const isolation = resolveSceneCompositionIsolation(scene);
  const newIndividualIntent = detectNewIndividualIntent(scene, subjectProfile);

  const hasIdentityRef = hasActiveRole(scene, orderedRefs, [
    'character_identity',
    'mask_object_design',
  ]);
  const hasDesignLanguageRef = hasActiveRole(scene, orderedRefs, [
    'character_design_language',
  ]);
  const onlyDesignLanguageForSubject = hasDesignLanguageRef && !hasIdentityRef;

  const rawEffectiveMode = resolveEffectiveMode(
    config.mode,
    scene,
    orderedRefs,
    newIndividualIntent,
    subjectProfile
  );
  const appliesToScene = shouldContinuityApply(
    config.mode,
    scene,
    orderedRefs,
    subjectProfile
  );

  const primaryCategory: SubjectCategoryId =
    subjectProfile?.primaryCategory ?? 'unknown_custom';
  const subjectCategoryLabelEs = subjectProfile?.customLabel
    ? `${subjectProfile.customLabel} (personalizado)`
    : primaryCategory;

  const continuityConflicts: ContinuityConflictNotice[] = [];
  let effectiveMode: Exclude<MorphologicalContinuityMode, 'automatic'> = rawEffectiveMode;

  const isIndividualLockRequested =
    rawEffectiveMode === 'individual_identity' ||
    rawEffectiveMode === 'strict_morphological';

  // Detect & resolve deterministic conflicts between individual-identity lock and
  // new-individual intent / morphological-family references.
  if (appliesToScene && isIndividualLockRequested && newIndividualIntent) {
    continuityConflicts.push({
      code: 'new_individual_vs_exact_identity',
      autoResolved: true,
      titleEs: 'Conflicto entre sujeto nuevo y bloqueo de identidad exacta',
      detailEs:
        'La escena solicita generar un nuevo individuo distinto, pero el modo de continuidad estaba fijado en identidad individual/estricta. Para evitar clonar un sujeto existente, el compilador aplica semántica de Familia morfológica sin modificar tu configuración guardada.',
      recommendationEs:
        'Cambia el modo de continuidad a «Familia morfológica» para alinear la configuración con la creación de nuevos individuos.',
    });
    if (onlyDesignLanguageForSubject) {
      continuityConflicts.push({
        code: 'family_morphology_vs_exact_geometry',
        autoResolved: true,
        titleEs: 'Morfología familiar frente a bloqueo de geometría exacta',
        detailEs:
          'Las referencias activas tienen rol de lenguaje de diseño / familia morfológica; no deben forzar geometría individual exacta en un sujeto nuevo.',
        recommendationEs:
          'Usa «Familia morfológica» o «Familia de diseño» cuando trabajes con referencias de familia o lineup.',
      });
    }
    effectiveMode = 'morphological_family';
  } else if (appliesToScene && isIndividualLockRequested && onlyDesignLanguageForSubject) {
    continuityConflicts.push({
      code: 'reference_role_continuity_incompatible',
      autoResolved: true,
      titleEs: 'Incompatibilidad entre rol de referencia y modo de continuidad',
      detailEs:
        'Las referencias activas están asignadas como «Lenguaje de diseño / familia» (sin referencia de identidad individual), lo que entra en conflicto con el bloqueo de identidad individual/estricta. Se interpreta en registro de Familia morfológica para evitar clonar sujetos.',
      recommendationEs:
        'Si buscas el mismo individuo concreto, cambia el rol de la referencia a «Identidad de personaje»; si buscas un individuo distinto de la misma familia, selecciona «Familia morfológica».',
    });
    continuityConflicts.push({
      code: 'family_morphology_vs_exact_geometry',
      autoResolved: true,
      titleEs: 'Morfología familiar frente a geometría exacta de individuo',
      detailEs:
        'Se preservan proporciones, lógica constructiva y morfología estructural a nivel de familia sin imponer clonación exacta de un individuo.',
      recommendationEs:
        'Confirma «Familia morfológica» en Continuidad morfológica para hacer explícito este comportamiento.',
    });
    effectiveMode = 'morphological_family';
  } else if (
    appliesToScene &&
    rawEffectiveMode === 'custom' &&
    Boolean(config.dimensions?.individual_identity) &&
    (newIndividualIntent || onlyDesignLanguageForSubject)
  ) {
    continuityConflicts.push({
      code: newIndividualIntent
        ? 'new_individual_vs_exact_identity'
        : 'reference_role_continuity_incompatible',
      autoResolved: false,
      titleEs: newIndividualIntent
        ? 'Dimensión «Identidad individual» activa en escena de nuevo individuo'
        : 'Dimensión «Identidad individual» activa solo con referencias de familia',
      detailEs:
        'En modo Personalizado, la dimensión «Identidad individual» contradice el rol de lenguaje de diseño o la intención de generar un nuevo sujeto. Las demás dimensiones estructurales se interpretan a nivel de familia.',
      recommendationEs:
        'Desactiva la dimensión «Identidad individual» en modo Personalizado o cambia al modo «Familia morfológica».',
    });
  }

  const modeMeta =
    MORPHOLOGICAL_CONTINUITY_MODE_OPTIONS.find((m) => m.id === effectiveMode) ??
    MORPHOLOGICAL_CONTINUITY_MODE_OPTIONS[0];

  const activeDimensions = appliesToScene
    ? getDimensionsForMode(effectiveMode, config.dimensions)
    : [];
  const activeDimensionLabelsEs = activeDimensions.map(
    (dimId) =>
      MORPHOLOGICAL_DIMENSION_OPTIONS.find((d) => d.id === dimId)?.labelEs ?? dimId
  );

  if (!appliesToScene || activeDimensions.length === 0) {
    return {
      requestedMode: config.mode,
      effectiveMode,
      modeLabelEs: modeMeta.labelEs,
      activeDimensions: [],
      activeDimensionLabelsEs: [],
      subjectCategoryLabelEs,
      appliesToScene: false,
      compactDirectiveEn: '',
      structuredLinesEn: [],
      isolationGuardEn: '',
      summaryEs:
        'Sin sujeto individual aplicable en este encuadre; no se inyectan reglas de continuidad morfológica de sujeto.',
      semanticRegister: 'design_family',
      newIndividualIntentDetected: newIndividualIntent,
      continuityConflicts,
    };
  }

  const lexicon = getCategoryLexicon(primaryCategory);
  const hasAnyRefs = orderedRefs.length > 0;
  const isolationGuardCompact = hasAnyRefs
    ? buildIsolationGuardSentence(isolation, true)
    : '';
  const isolationGuardFull = hasAnyRefs
    ? buildIsolationGuardSentence(isolation, false)
    : '';

  if (effectiveMode === 'design_family') {
    const compactDirectiveEn = `Maintain shared design-family aesthetic, construction logic, and material language while allowing broad individual variation within this universe.${isolationGuardCompact ? ` ${isolationGuardCompact}` : ''}`;
    const structuredLinesEn = [
      `- Continuity Mode (Design Family): Preserve shared aesthetic, construction logic, and surface material language across distinct individuals without cloning any specific reference subject.`,
      ...(isolationGuardFull ? [`- Composition Isolation: ${isolationGuardFull}`] : []),
    ];
    return {
      requestedMode: config.mode,
      effectiveMode,
      modeLabelEs: modeMeta.labelEs,
      activeDimensions,
      activeDimensionLabelsEs,
      subjectCategoryLabelEs,
      appliesToScene: true,
      compactDirectiveEn,
      structuredLinesEn,
      isolationGuardEn: isolationGuardFull,
      summaryEs:
        'Modo Familia de diseño: preserva estética compartida, lógica constructiva y materiales permitiendo amplia diversidad entre individuos.',
      semanticRegister: 'design_family',
      newIndividualIntentDetected: newIndividualIntent,
      continuityConflicts,
    };
  }

  if (effectiveMode === 'morphological_family') {
    const familyPhrases = activeDimensions.map((d) => lexicon.familyDimensionPhrases[d]);
    const compactDirectiveEn = `Generate ${lexicon.familySubjectNoun}: preserve shared family structural anatomy, characteristic proportions, construction principles, and material language; ${lexicon.familyVariationAllowEn}.${isolationGuardCompact ? ` ${isolationGuardCompact}` : ''}`;
    const structuredLinesEn: string[] = [
      `- Continuity Mode (Morphological Family): Generate ${lexicon.familySubjectNoun} preserving ${familyPhrases.join('; ')}.`,
      `- Individual Diversity Guard: ${lexicon.familyVariationAllowEn.charAt(0).toUpperCase()}${lexicon.familyVariationAllowEn.slice(1)}.`,
    ];
    if (isolationGuardFull) {
      structuredLinesEn.push(`- Composition Isolation: ${isolationGuardFull}`);
    }
    return {
      requestedMode: config.mode,
      effectiveMode,
      modeLabelEs: modeMeta.labelEs,
      activeDimensions,
      activeDimensionLabelsEs,
      subjectCategoryLabelEs,
      appliesToScene: true,
      compactDirectiveEn,
      structuredLinesEn,
      isolationGuardEn: isolationGuardFull,
      summaryEs:
        continuityConflicts.length > 0
          ? `Familia morfológica aplicada automáticamente (${activeDimensions.length}/8 dimensiones familiares) para generar un nuevo individuo coherente sin clonar referencias.`
          : `Modo Familia morfológica activo (${activeDimensions.length}/8 dimensiones): preserva anatomía estructural, proporciones, lógica constructiva y materiales compartidos permitiendo nuevos individuos sin clonación.`,
      semanticRegister: 'morphological_family',
      newIndividualIntentDetected: newIndividualIntent,
      continuityConflicts,
    };
  }

  // Context-aware register for Custom mode when working with design-language references or a new individual
  const useFamilyRegisterForCustom =
    effectiveMode === 'custom' &&
    (onlyDesignLanguageForSubject || newIndividualIntent);

  if (useFamilyRegisterForCustom) {
    const filteredCustomDims = activeDimensions.filter((d) => d !== 'individual_identity');
    const resolvedCustomDims =
      filteredCustomDims.length > 0 ? filteredCustomDims : activeDimensions;
    const resolvedCustomLabelsEs = resolvedCustomDims.map(
      (dimId) =>
        MORPHOLOGICAL_DIMENSION_OPTIONS.find((d) => d.id === dimId)?.labelEs ?? dimId
    );
    const phrases = resolvedCustomDims.map((d) => lexicon.familyDimensionPhrases[d]);
    const compactDirectiveEn = `For ${lexicon.familySubjectNoun}, preserve shared family ${phrases.slice(0, 4).join(', ')}; ${lexicon.familyVariationAllowEn}.${isolationGuardCompact ? ` ${isolationGuardCompact}` : ''}`;
    const structuredLinesEn: string[] = [
      `- Morphological Continuity (Custom — Family Context): For ${lexicon.familySubjectNoun}, preserve ${phrases.join('; ')}.`,
      `- Individual Diversity Guard: ${lexicon.familyVariationAllowEn.charAt(0).toUpperCase()}${lexicon.familyVariationAllowEn.slice(1)}.`,
    ];
    if (isolationGuardFull) {
      structuredLinesEn.push(`- Composition Isolation: ${isolationGuardFull}`);
    }
    return {
      requestedMode: config.mode,
      effectiveMode,
      modeLabelEs: modeMeta.labelEs,
      activeDimensions: resolvedCustomDims,
      activeDimensionLabelsEs: resolvedCustomLabelsEs,
      subjectCategoryLabelEs,
      appliesToScene: true,
      compactDirectiveEn,
      structuredLinesEn,
      isolationGuardEn: isolationGuardFull,
      summaryEs: `Continuidad personalizada en contexto familiar (${resolvedCustomDims.length}/8 dimensiones): las dimensiones estructurales se interpretan a nivel de familia sin forzar clonación exacta.`,
      semanticRegister: 'morphological_family',
      newIndividualIntentDetected: newIndividualIntent,
      continuityConflicts,
    };
  }

  // Individual Identity / Strict Morphological / Individual-context Custom
  const selectedPhrases = activeDimensions.map((d) => lexicon.dimensionPhrases[d]);
  const subjectPossessive = formatPossessive(lexicon.subjectNoun);
  const strictPrefix =
    effectiveMode === 'strict_morphological'
      ? `Strictly lock ${subjectPossessive}`
      : `Preserve ${subjectPossessive}`;

  const compactPhrases =
    effectiveMode === 'strict_morphological'
      ? [
          'exact individual identity',
          'structural morphology',
          'relative proportions',
          'distinctive silhouette',
          'surface materials and signature features',
        ]
      : selectedPhrases.slice(0, 4);

  const compactDirectiveEn = `${strictPrefix} ${compactPhrases.join(', ')}.${isolationGuardCompact ? ` ${isolationGuardCompact}` : ''}`;

  const structuredLinesEn: string[] = [
    `- Morphological Continuity (${effectiveMode === 'strict_morphological' ? 'Strict Morphological Lock' : effectiveMode === 'custom' ? 'Custom Continuity Lock' : 'Individual Identity Lock'}): ${strictPrefix} ${selectedPhrases.join('; ')}.`,
  ];
  if (isolationGuardFull) {
    structuredLinesEn.push(`- Composition Isolation: ${isolationGuardFull}`);
  }

  const summaryEs =
    effectiveMode === 'strict_morphological'
      ? `Bloqueo morfológico estricto activo (${activeDimensions.length}/8 dimensiones) preservando morfología, proporciones, silueta y materiales de forma independiente a la pose, cámara y fondo.`
      : effectiveMode === 'custom'
        ? `Continuidad morfológica personalizada (${activeDimensions.length}/8 dimensiones activas) aislada de encuadre y pose.`
        : `Continuidad de identidad individual activa (${activeDimensions.length}/8 dimensiones) respetando la morfología y rasgos del sujeto sin heredar composición de referencia.`;

  return {
    requestedMode: config.mode,
    effectiveMode,
    modeLabelEs: modeMeta.labelEs,
    activeDimensions,
    activeDimensionLabelsEs,
    subjectCategoryLabelEs,
    appliesToScene: true,
    compactDirectiveEn,
    structuredLinesEn,
    isolationGuardEn: isolationGuardFull,
    summaryEs,
    semanticRegister: 'individual',
    newIndividualIntentDetected: newIndividualIntent,
    continuityConflicts,
  };
}
