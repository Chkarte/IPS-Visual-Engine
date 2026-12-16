import { resolveSceneReferenceControl } from '../../data/catalogs';
import {
  Project,
  Scene,
  SceneReferenceRole,
  SubjectCategoryId,
  VisualReference,
} from '../../types/project';
import {
  extractPositiveTextOnly,
  hasExplicitCharacterAbsenceDirective,
  isExplicitCharacterAbsenceValue,
} from './semanticSafety';

export type SubjectAnatomyType =
  | 'biological_human'
  | 'humanoid_mechanical'
  | 'non_humanoid_mechanical'
  | 'quadruped_or_animal'
  | 'non_humanoid_creature'
  | 'inanimate_object'
  | 'spatial_environment'
  | 'abstract_form'
  | 'mixed'
  | 'none'
  | 'unknown';

export type SubjectIdentityScope =
  | 'individual_identity'
  | 'design_family'
  | 'object_instance'
  | 'spatial_place'
  | 'abstract_motif'
  | 'none'
  | 'unknown';

export type SubjectVisibilityState =
  | 'visible'
  | 'partially_visible'
  | 'absent'
  | 'unknown';

export type SubjectOrientation =
  | 'front'
  | 'three_quarter'
  | 'profile'
  | 'rear'
  | 'overhead'
  | 'unspecified';

export type SubjectCount =
  | 'none'
  | 'single'
  | 'multiple'
  | 'crowd'
  | 'unspecified';

export type SubjectFramingTerminology =
  | 'humanoid_biological'
  | 'humanoid_mechanical'
  | 'animal_creature'
  | 'object_vehicle'
  | 'environment_architecture'
  | 'abstract'
  | 'neutral';

export type SubjectClassificationConfidence =
  | 'explicit_manual'
  | 'high'
  | 'moderate'
  | 'uncertain';

export interface SubjectIntelligenceProfile {
  primaryCategory: SubjectCategoryId;
  secondaryCategories: SubjectCategoryId[];
  allCategories: SubjectCategoryId[];
  anatomy: SubjectAnatomyType;
  identityScope: SubjectIdentityScope;
  designFamilyName?: string;
  visibilityState: SubjectVisibilityState;
  orientation: SubjectOrientation;
  subjectCount: SubjectCount;
  relevantArticulation: string[];
  framingTerminology: SubjectFramingTerminology;
  /** True when humanoid head/torso/waist/shoulder boundaries make anatomical sense (humans & humanoid robots) */
  supportsHumanoidFraming: boolean;
  /** True ONLY when biological human traits (skin, breathing, biological hair) are applicable */
  hasBiologicalAnatomy: boolean;
  confidence: SubjectClassificationConfidence;
  isManualOverride: boolean;
  customLabel?: string;
  diagnosticEs: string;
  signalsUsed: string[];
}

export interface SubjectCategoryMeta {
  id: SubjectCategoryId;
  labelEs: string;
  englishLabel: string;
  descriptionEs: string;
}

export const SUBJECT_CATEGORY_OPTIONS: SubjectCategoryMeta[] = [
  {
    id: 'human',
    labelEs: 'Humano',
    englishLabel: 'Human',
    descriptionEs: 'Persona o personaje con anatomía humana.',
  },
  {
    id: 'humanoid_robot',
    labelEs: 'Robot humanoide / Androide',
    englishLabel: 'Humanoid Robot',
    descriptionEs: 'Entidad mecánica o sintética con cabeza, torso y extremidades humanoides (sin anatomía biológica).',
  },
  {
    id: 'non_humanoid_robot',
    labelEs: 'Robot no humanoide / Dron',
    englishLabel: 'Non-Humanoid Robot',
    descriptionEs: 'Unidad robótica, dron, rover, torreta o autómata sin forma humana.',
  },
  {
    id: 'animal',
    labelEs: 'Animal / Fauna',
    englishLabel: 'Animal',
    descriptionEs: 'Fauna real o animal no humanoide.',
  },
  {
    id: 'fictional_creature',
    labelEs: 'Criatura ficticia',
    englishLabel: 'Fictional Creature',
    descriptionEs: 'Ser fantástico, alienígena o criatura diseñada con anatomía propia.',
  },
  {
    id: 'product',
    labelEs: 'Producto / Objeto focal',
    englishLabel: 'Product',
    descriptionEs: 'Objeto comercial, envase, artefacto o pieza de diseño.',
  },
  {
    id: 'vehicle',
    labelEs: 'Vehículo / Nave',
    englishLabel: 'Vehicle',
    descriptionEs: 'Automóvil, tren, barco, aeronave, nave espacial o transporte.',
  },
  {
    id: 'architecture',
    labelEs: 'Arquitectura',
    englishLabel: 'Architecture',
    descriptionEs: 'Edificios, monumentos, fachadas o estructuras espaciales.',
  },
  {
    id: 'natural_environment',
    labelEs: 'Entorno natural',
    englishLabel: 'Natural Environment',
    descriptionEs: 'Paisaje, ecosistema, montaña, océano, selva o atmósfera natural.',
  },
  {
    id: 'interior_environment',
    labelEs: 'Entorno interior',
    englishLabel: 'Interior Environment',
    descriptionEs: 'Espacio interior, habitación, galería, pasillo o recinto cerrado.',
  },
  {
    id: 'abstract_subject',
    labelEs: 'Sujeto abstracto',
    englishLabel: 'Abstract Subject',
    descriptionEs: 'Formas geométricas, pigmentos fluidos o composición no figurativa.',
  },
  {
    id: 'multiple_subjects',
    labelEs: 'Múltiples sujetos',
    englishLabel: 'Multiple Subjects',
    descriptionEs: 'Escena con varios sujetos de igual o distinta categoría.',
  },
  {
    id: 'no_subject',
    labelEs: 'Sin sujeto focal (escena vacía)',
    englishLabel: 'No Subject',
    descriptionEs: 'Escena deliberadamente sin personajes ni sujeto protagonista aislado.',
  },
  {
    id: 'unknown_custom',
    labelEs: 'Desconocido / Personalizado',
    englishLabel: 'Unknown or Custom Subject',
    descriptionEs: 'Categoría abierta o personalizada tratada con lenguaje neutral.',
  },
];

export const VALID_SUBJECT_CATEGORIES = new Set<SubjectCategoryId>(
  SUBJECT_CATEGORY_OPTIONS.map((o) => o.id)
);

export function getSubjectCategoryMeta(id: SubjectCategoryId): SubjectCategoryMeta {
  return (
    SUBJECT_CATEGORY_OPTIONS.find((o) => o.id === id) ??
    SUBJECT_CATEGORY_OPTIONS[SUBJECT_CATEGORY_OPTIONS.length - 1]
  );
}

// ============================================================================
// CONTEXTUAL SIGNAL SCORERS (Multi-signal, never an exclusive keyword dictionary)
// ============================================================================

const HUMANOID_ROBOT_CONTEXT_RX =
  /\b(humanoid\s+(?:robot|android|automaton|mech|mecha|unit|frame|figure|courier|worker|sentinel|synth|bot)|android|androide|synthet(?:ic|h)\s+(?:human|figure|person|body)|bipedal\s+(?:robot|mech|automaton|unit)|articulated\s+(?:steel|metal|titanium|robotic|mechanical)\s+(?:shoulders?|arms?|torso|hands?|limbs?|frame)|robot\s+(?:with\s+)?(?:head|shoulders?|torso|arms?|hands?|faceplate|optic\s+visor|chassis\s+torso|jacket|coat)|mechanical\s+(?:body|figure|courier|sentinel|guardian|person)|cyborg|ciborg|robot\s+humanoide|aut[oó]mata\s+humanoide|mecha\s+humanoide)\b/i;

const ROBOT_GENERAL_RX =
  /\b(robot|robots|robotic|rob[oó]tic[oa]|automaton|aut[oó]mata|mech|mecha|bot|bots|droid|droide|unit\s+[a-z0-9-]+|chassis|servos?|hydraulic\s+joints?|optic\s+(?:visor|sensor|lens)|metallic\s+frame)\b/i;

const NON_HUMANOID_ROBOT_RX =
  /\b(drone|drones|quadcopter|rover|rovers|spider[\s-]?bot|hexapod|turret|torreta|probe|sonda|wheeled\s+robot|tracked\s+robot|industrial\s+robot\s+arm|robotic\s+arm|mechanical\s+crane|non[\s-]?humanoid\s+robot|spherical\s+droid|floating\s+drone)\b/i;

const HUMAN_CONTEXT_RX =
  /\b(human|humano|humana|person|persona|man|woman|hombre|mujer|child|ni[nñ]o|ni[nñ]a|boy|girl|detective|astronaut|astronauta|warrior|guerrero|guerrera|soldier|soldado|pilot|piloto|monk|priest|scientist|cient[ií]fico|explorer|explorador|traveler|viajero|inhabitant|habitante|guardian|guardi[aá]n|skater|roller[\s-]?skater|inventor|courier|actor|actress|elder|portrait\s+of\s+a\s+(?:man|woman|girl|boy|child|person))\b/i;

const ANIMAL_CONTEXT_RX =
  /\b(leopard|snow\s+leopard|tiger|lion|wolf|fox|bear|eagle|owl|hawk|falcon|bird|whale|dolphin|shark|deer|elk|stag|horse|stallion|cat|feline|dog|canine|panther|jaguar|cheetah|elephant|gorilla|monkey|butterfly|insect|snake|serpent|turtle|wildlife|fauna|animal|leopardo|tigre|lobo|zorro|oso|[aá]guila|b[uú]ho|caballo|ballena)\b/i;

const FICTIONAL_CREATURE_RX =
  /\b(alien|extraterrestrial|extraterrestre|dragon|drag[oó]n|griffin|wyvern|phoenix|monster|monstruo|creature|criatura|beast|bestia|kaiju|goblin|elf|orc|troll|chimera|spirit\s+being|bioluminescent\s+being|antennae|tentacles?|winged\s+creature|mythical\s+creature)\b/i;

const PRODUCT_CONTEXT_RX =
  /\b(product|producto|bottle|botella|perfume|fragrance|packaging|empaque|cosmetic|watch|reloj|sneaker|shoe|headphones|camera\s+body|smartphone|ceramic\s+(?:vessel|bottle|cup|vase)|tabletop\s+(?:product|studio)|hero\s+product|commercial\s+product|plinth|pedestal)\b/i;

const VEHICLE_CONTEXT_RX =
  /\b(vehicle|veh[ií]culo|car|coche|autom[oó]vil|sedan|coupe|truck|cami[oó]n|motorcycle|motocicleta|train|tren|locomotive|locomotora|spaceship|starship|spacecraft|nave\s+espacial|aircraft|airplane|avi[oó]n|jet|helicopter|helic[oó]ptero|boat|ship|barco|yacht|submarine|submarino|tank|tanque|hovercraft|bicycle)\b/i;

const INTERIOR_ENV_RX =
  /\b(interior|room|habitaci[oó]n|hallway|corridor|pasillo|lobby|kitchen|bedroom|living\s+room|library|office|studio\s+interior|workshop|laboratory|atrium|nook|window\s+sill|cabin\s+interior|cathedral\s+interior|vaulted\s+hall|sala|sal[oó]n|recinto)\b/i;

const ARCHITECTURE_CONTEXT_RX =
  /\b(architecture|architectural|arquitectura|building|edificio|cathedral|catedral|temple|templo|palace|palacio|monument|monumento|monolith|monolito|facade|fachada|courtyard|patio|villa|pavilion|pabell[oó]n|tower|torre|citadel|ciudadela|bridge|puente|megastructure|skyscraper|alleyway|alley|callej[oó]n|streetscape|plaza|ruins|ruinas|colonnade|infinity\s+pool|terrace|terraza)\b/i;

const NATURAL_ENV_RX =
  /\b(landscape|paisaje|mountain|monta[nñ]a|valley|valle|canyon|ca[nñ][oó]n|desert|desierto|forest|bosque|jungle|selva|rainforest|ocean|oc[eé]ano|sea|coastline|costa|cliff|acantilado|glacier|glaciar|meadow|pradera|waterfall|cascada|river|r[ií]o|lake|lago|volcano|tundra|alpine|wilderness)\b/i;

const ABSTRACT_CONTEXT_RX =
  /\b(abstract|non[\s-]?representational|non[\s-]?figurative|geometric\s+(?:fluid|composition|study|forms?|arcs?)|fluid\s+(?:painting|art|pours?)|pigment\s+fields?|chromatic\s+(?:resonance|study)|pure\s+form|abstract\s+expressionis\w*|arte\s+abstracto|no\s+figurativo)\b/i;

const REAR_ORIENTATION_RX =
  /\b(rear[- ]facing|from\s+behind|seen\s+from\s+behind|viewed\s+from\s+behind|back\s+view|back\s+to\s+(?:the\s+)?camera|facing\s+away|turned\s+away|walking\s+away|de\s+espaldas|visto\s+desde\s+atr[aá]s|vista\s+posterior|dando\s+la\s+espalda)\b/i;

const PROFILE_ORIENTATION_RX =
  /\b(side\s+profile|in\s+profile|lateral\s+profile|perfil\s+lateral|de\s+perfil)\b/i;

const THREE_QUARTER_ORIENTATION_RX =
  /\b(three[\s-]?quarter|3\/4\s+view|angled\s+three[\s-]?quarter|tres\s+cuartos)\b/i;

const FRONT_ORIENTATION_RX =
  /\b(facing\s+(?:the\s+)?camera|front[\s-]?facing|frontal|looking\s+(?:straight\s+)?at\s+(?:the\s+)?camera|eye\s+contact|frente\s+a\s+c[aá]mara|mirando\s+a\s+c[aá]mara)\b/i;

const OVERHEAD_ORIENTATION_RX =
  /\b(top[\s-]?down|overhead|bird'?s[\s-]?eye|cenital|vista\s+cenital)\b/i;

const MULTIPLE_SUBJECT_RX =
  /\b(two\s+|three\s+|four\s+|pair\s+of\s+|group\s+of\s+|several\s+|multiple\s+|both\s+|together\s+with|alongside|beside\s+(?:a|an|the)\s+|dos\s+|tres\s+|grupo\s+de|varios|m[uú]ltiples|junto\s+a)\b/i;

const CROWD_RX =
  /\b(crowd|multitud|dozens\s+of|hundreds\s+of|bustling\s+street\s+of\s+people|pedestrians|audience)\b/i;

function cleanText(v: string | undefined | null): string {
  return (v ?? '').replace(/\s+/g, ' ').trim();
}

function mapCategoryToAnatomy(
  category: SubjectCategoryId,
  allCategories: SubjectCategoryId[]
): SubjectAnatomyType {
  if (category === 'multiple_subjects' && allCategories.length > 1) {
    const distinctAnatomies = new Set(
      allCategories
        .filter((c) => c !== 'multiple_subjects')
        .map((c) => mapCategoryToAnatomy(c, [c]))
    );
    if (distinctAnatomies.size === 1) {
      return Array.from(distinctAnatomies)[0];
    }
    return 'mixed';
  }

  switch (category) {
    case 'human':
      return 'biological_human';
    case 'humanoid_robot':
      return 'humanoid_mechanical';
    case 'non_humanoid_robot':
      return 'non_humanoid_mechanical';
    case 'animal':
      return 'quadruped_or_animal';
    case 'fictional_creature':
      return 'non_humanoid_creature';
    case 'product':
    case 'vehicle':
      return 'inanimate_object';
    case 'architecture':
    case 'natural_environment':
    case 'interior_environment':
      return 'spatial_environment';
    case 'abstract_subject':
      return 'abstract_form';
    case 'no_subject':
      return 'none';
    case 'multiple_subjects':
      return 'mixed';
    case 'unknown_custom':
    default:
      return 'unknown';
  }
}

function mapAnatomyToFramingTerminology(
  anatomy: SubjectAnatomyType,
  primaryCategory: SubjectCategoryId
): SubjectFramingTerminology {
  switch (anatomy) {
    case 'biological_human':
      return 'humanoid_biological';
    case 'humanoid_mechanical':
      return 'humanoid_mechanical';
    case 'quadruped_or_animal':
    case 'non_humanoid_creature':
      return 'animal_creature';
    case 'non_humanoid_mechanical':
    case 'inanimate_object':
      return 'object_vehicle';
    case 'spatial_environment':
      return 'environment_architecture';
    case 'abstract_form':
      return 'abstract';
    case 'mixed':
      return primaryCategory === 'human' || primaryCategory === 'humanoid_robot'
        ? primaryCategory === 'humanoid_robot'
          ? 'humanoid_mechanical'
          : 'humanoid_biological'
        : 'neutral';
    case 'none':
      return 'environment_architecture';
    case 'unknown':
    default:
      return 'neutral';
  }
}

function deriveRelevantArticulation(
  category: SubjectCategoryId,
  anatomy: SubjectAnatomyType,
  positiveText: string
): string[] {
  switch (anatomy) {
    case 'biological_human':
      return ['head and face', 'shoulders and torso', 'arms and hands', 'posture and stance'];
    case 'humanoid_mechanical':
      return [
        'head/optic unit',
        'articulated shoulders and torso chassis',
        'mechanical arms and manipulators',
        'bipedal chassis stance',
      ];
    case 'non_humanoid_mechanical':
      return ['chassis geometry', 'mechanical joints/actuators', 'sensors and propulsion units'];
    case 'quadruped_or_animal':
      return ['head and gaze', 'neck and upper body', 'natural stance and coat/plumage'];
    case 'non_humanoid_creature': {
      const hasHumanoidCues = /\b(shoulders?|torso|arms?|hands?|cardigan|hood|coat|bipedal)\b/i.test(
        positiveText
      );
      return hasHumanoidCues
        ? ['head and distinctive features', 'upper torso and appendages', 'posture and silhouette']
        : ['head and distinctive morphology', 'primary body silhouette', 'locomotion stance'];
    }
    case 'inanimate_object':
      return category === 'vehicle'
        ? ['bodywork silhouette', 'exterior panels and glazing', 'wheels/propulsion and stance']
        : ['primary silhouette', 'material surfaces and contours', 'focal product details'];
    case 'spatial_environment':
      return ['spatial layout', 'structural proportions', 'foreground-to-background depth'];
    case 'abstract_form':
      return ['geometric/fluid rhythm', 'chromatic fields', 'surface medium texture'];
    default:
      return ['primary visual silhouette', 'spatial balance'];
  }
}

function detectOrientation(
  scene: Scene,
  positiveSceneText: string
): SubjectOrientation {
  const orientationSource = [
    scene.charactersInvolved,
    scene.subjectAction,
    scene.composition,
    scene.narrativeDescription,
    scene.cameraAngle,
    scene.animation?.subjectMovement,
  ]
    .filter(Boolean)
    .join(' ');

  const positive = extractPositiveTextOnly(orientationSource) || positiveSceneText;
  if (REAR_ORIENTATION_RX.test(positive)) return 'rear';
  if (OVERHEAD_ORIENTATION_RX.test(positive)) return 'overhead';
  if (PROFILE_ORIENTATION_RX.test(positive)) return 'profile';
  if (THREE_QUARTER_ORIENTATION_RX.test(positive)) return 'three_quarter';
  if (FRONT_ORIENTATION_RX.test(positive)) return 'front';
  return 'unspecified';
}

/**
 * Shared, extensible Universal Subject Intelligence analyzer (APE 1.3.0).
 *
 * Combines:
 * 1. Explicit scene-level manual override (never silently overwritten).
 * 2. Scene narrative, characters, action, location, and composition cues.
 * 3. Active project Visual DNA context.
 * 4. Assigned visual reference metadata and roles.
 *
 * Used identically by both still-image and animation prompt pipelines.
 */
export function analyzeSubjectIntelligence(
  project: Project,
  scene: Scene,
  orderedRefs: VisualReference[] = []
): SubjectIntelligenceProfile {
  const signalsUsed: string[] = [];
  const rawChars = cleanText(scene.charactersInvolved);
  const explicitCharAbsence = isExplicitCharacterAbsenceValue(rawChars);

  const activeRoles = new Set<SceneReferenceRole>(
    orderedRefs.map((ref) => resolveSceneReferenceControl(scene, ref).role)
  );
  const refMetadataText = orderedRefs
    .map((ref) => {
      const ctrl = resolveSceneReferenceControl(scene, ref);
      return `${ref.name} ${ref.description} ${ctrl.instructions}`;
    })
    .filter(Boolean)
    .join('. ');

  const positiveChars = explicitCharAbsence ? '' : extractPositiveTextOnly(rawChars);
  const positiveSceneCore = extractPositiveTextOnly(
    [
      scene.name,
      scene.narrativeDescription,
      scene.subjectAction,
      scene.composition,
      scene.framingControl?.customInstructions,
    ]
      .filter(Boolean)
      .join('. ')
  );
  const positiveLocation = extractPositiveTextOnly(scene.locationAndEnvironment ?? '');
  const positiveRefText = extractPositiveTextOnly(refMetadataText);
  const positiveDnaChar = isExplicitCharacterAbsenceValue(project.visualDna.characterDesign)
    ? ''
    : extractPositiveTextOnly(project.visualDna.characterDesign ?? '');
  const positiveDnaStyle = extractPositiveTextOnly(
    `${project.visualDna.artisticStyle ?? ''}. ${project.visualDna.visualGenre ?? ''}`
  );

  const primarySubjectText = [positiveChars, positiveSceneCore].filter(Boolean).join('. ');
  const combinedPositiveText = [
    positiveChars,
    positiveSceneCore,
    positiveLocation,
    positiveRefText,
  ]
    .filter(Boolean)
    .join('. ');

  const orientation = detectOrientation(scene, combinedPositiveText);

  // Determine Identity Scope from assigned reference roles + scene cues
  let identityScope: SubjectIdentityScope = 'unknown';
  if (activeRoles.has('character_design_language') && !activeRoles.has('character_identity')) {
    identityScope = 'design_family';
    signalsUsed.push('Ref role: character_design_language');
  } else if (activeRoles.has('character_identity') || activeRoles.has('mask_object_design')) {
    identityScope = 'individual_identity';
    signalsUsed.push('Ref role: character_identity/mask_object_design');
  } else if (positiveChars) {
    identityScope = 'individual_identity';
  }

  // 1. Respect explicit user manual override unconditionally
  const override = scene.subjectClassification;
  if (
    override &&
    override.mode === 'manual' &&
    override.primaryCategory &&
    VALID_SUBJECT_CATEGORIES.has(override.primaryCategory)
  ) {
    const primary = override.primaryCategory;
    const secondary = (override.secondaryCategories ?? []).filter(
      (c) => VALID_SUBJECT_CATEGORIES.has(c) && c !== primary
    );
    const allCategories: SubjectCategoryId[] = [primary, ...secondary];
    const anatomy = mapCategoryToAnatomy(primary, allCategories);
    const framingTerminology = mapAnatomyToFramingTerminology(anatomy, primary);
    const supportsHumanoidFraming =
      anatomy === 'biological_human' ||
      anatomy === 'humanoid_mechanical' ||
      (anatomy === 'mixed' &&
        (allCategories.includes('human') || allCategories.includes('humanoid_robot')));
    const hasBiologicalAnatomy =
      anatomy === 'biological_human' ||
      (anatomy === 'mixed' && allCategories.includes('human'));

    const visibilityState: SubjectVisibilityState =
      primary === 'no_subject'
        ? 'absent'
        : scene.shotSize === 'extreme_wide'
          ? 'partially_visible'
          : 'visible';

    const subjectCount: SubjectCount =
      primary === 'no_subject'
        ? 'none'
        : primary === 'multiple_subjects' || secondary.length > 0
          ? 'multiple'
          : 'single';

    if (identityScope === 'unknown') {
      if (primary === 'no_subject') identityScope = 'none';
      else if (primary === 'abstract_subject') identityScope = 'abstract_motif';
      else if (
        primary === 'architecture' ||
        primary === 'natural_environment' ||
        primary === 'interior_environment'
      ) {
        identityScope = 'spatial_place';
      } else if (primary === 'product' || primary === 'vehicle') {
        identityScope = 'object_instance';
      } else {
        identityScope = 'individual_identity';
      }
    }

    const meta = getSubjectCategoryMeta(primary);
    signalsUsed.push(`Manual override: ${primary}`);

    return {
      primaryCategory: primary,
      secondaryCategories: secondary,
      allCategories,
      anatomy,
      identityScope,
      visibilityState,
      orientation,
      subjectCount,
      relevantArticulation: deriveRelevantArticulation(primary, anatomy, combinedPositiveText),
      framingTerminology,
      supportsHumanoidFraming,
      hasBiologicalAnatomy,
      confidence: 'explicit_manual',
      isManualOverride: true,
      customLabel: cleanText(override.customLabel) || undefined,
      diagnosticEs: `Clasificación manual activa: ${meta.labelEs}${
        override.customLabel ? ` (${cleanText(override.customLabel)})` : ''
      }${secondary.length > 0 ? ` + ${secondary.map((s) => getSubjectCategoryMeta(s).labelEs).join(', ')}` : ''}.`,
      signalsUsed,
    };
  }

  // 2. Multi-signal contextual scoring across all supported categories
  const scores = new Map<SubjectCategoryId, number>();
  const addScore = (cat: SubjectCategoryId, pts: number, reason: string) => {
    scores.set(cat, (scores.get(cat) ?? 0) + pts);
    signalsUsed.push(`${cat}+${pts}:${reason}`);
  };

  // Explicit character-absence check (e.g. "None", "Ninguno", "Sin personajes")
  const hasExplicitNoChar =
    explicitCharAbsence ||
    (!positiveChars &&
      hasExplicitCharacterAbsenceDirective(
        `${scene.negativeInstructions ?? ''} ${scene.animation?.motionRestrictions ?? ''}`
      ));

  if (!explicitCharAbsence) {
    // Humanoid Robot vs Non-Humanoid Robot vs Human — NEVER collapse humanoid robot into inanimate machine!
    const charAndRef = `${positiveChars}. ${positiveRefText}`;
    const hasHumanoidRobotCue =
      HUMANOID_ROBOT_CONTEXT_RX.test(primarySubjectText) ||
      HUMANOID_ROBOT_CONTEXT_RX.test(charAndRef) ||
      (ROBOT_GENERAL_RX.test(positiveChars) &&
        /\b(head|faceplate|visor|shoulders?|torso|arms?|hands?|waist|knees?|jacket|coat|trench|standing|walking|courier|guardian|sentinel|humanoid|bipedal)\b/i.test(
          `${positiveChars} ${positiveSceneCore}`
        ));

    const hasNonHumanoidRobotCue =
      NON_HUMANOID_ROBOT_RX.test(primarySubjectText) ||
      (ROBOT_GENERAL_RX.test(positiveChars) && !hasHumanoidRobotCue);

    if (hasHumanoidRobotCue) {
      addScore('humanoid_robot', 10, 'humanoid_robot_signals');
    }
    if (hasNonHumanoidRobotCue) {
      addScore('non_humanoid_robot', hasHumanoidRobotCue ? 4 : 9, 'non_humanoid_robot_signals');
    }

    // Check explicit human signals (independent of humanoid robot so mixed human+robot scenes detect BOTH!)
    // Strip robot/mechanical/creature-qualified occupational nouns (e.g. "courier robot", "service robot", "guardian mech")
    // so a single humanoid robot with an occupational title is never double-scored as both human + humanoid_robot.
    const ROBOT_QUALIFIED_NOUN_RX =
      /\b(?:(?:retro[\s-]?industrial|industrial|service|courier|guardian|sentinel|explorer|worker|patrol|scout|messenger|soldier|warrior|pilot|companion|helper|domestic|ancient|damaged|weathered|slender|tall|small|new|distinct)\s+){0,4}(?:android|androide|cyborg|robot|robots|robotic|automaton|aut[oó]mata|mech|mecha|bot|droid|unit[\s-]?\w+)\b/gi;
    const humanCheckText = positiveChars
      .replace(HUMANOID_ROBOT_CONTEXT_RX, ' ')
      .replace(ROBOT_QUALIFIED_NOUN_RX, ' ')
      .replace(/\b(android|androide|cyborg|robot|robotic|automaton)\b/gi, ' ');

    const hasSeparateHumanInMixedScene =
      !hasHumanoidRobotCue ||
      /\b(human|humano|humana|person|persona|man|woman|hombre|mujer|child|ni[nñ]o|ni[nñ]a|boy|girl|elder|actor|actress)\b/i.test(
        humanCheckText
      ) ||
      /\b(and\s+a|with\s+a|alongside\s+a|beside\s+a|next\s+to\s+a|y\s+un|y\s+una|con\s+un|con\s+una|junto\s+a)\b/i.test(
        positiveChars
      );

    if (HUMAN_CONTEXT_RX.test(humanCheckText) && hasSeparateHumanInMixedScene) {
      addScore('human', 9, 'explicit_human_in_characters');
    } else if (!positiveChars && !hasExplicitNoChar && HUMAN_CONTEXT_RX.test(positiveSceneCore)) {
      addScore('human', 5, 'human_in_scene_narrative');
    }

    // Check animals
    if (ANIMAL_CONTEXT_RX.test(positiveChars)) {
      addScore('animal', 10, 'animal_in_characters');
    } else if (ANIMAL_CONTEXT_RX.test(positiveSceneCore)) {
      addScore('animal', 6, 'animal_in_scene');
    }

    // Check fictional creatures (alien child, dragon, etc.)
    if (FICTIONAL_CREATURE_RX.test(positiveChars)) {
      addScore('fictional_creature', 10, 'fictional_creature_in_characters');
    } else if (FICTIONAL_CREATURE_RX.test(positiveSceneCore)) {
      addScore('fictional_creature', 6, 'fictional_creature_in_scene');
    }

    // Reference roles boost character/design categories without forcing biological human
    if (
      activeRoles.has('character_identity') ||
      activeRoles.has('character_design_language') ||
      activeRoles.has('costume_accessories') ||
      activeRoles.has('pose')
    ) {
      const alreadyHasEntity =
        (scores.get('humanoid_robot') ?? 0) > 0 ||
        (scores.get('human') ?? 0) > 0 ||
        (scores.get('animal') ?? 0) > 0 ||
        (scores.get('fictional_creature') ?? 0) > 0;
      if (!alreadyHasEntity) {
        if (HUMANOID_ROBOT_CONTEXT_RX.test(`${positiveRefText} ${positiveDnaChar}`)) {
          addScore('humanoid_robot', 7, 'ref_role+robot_dna');
        } else if (ANIMAL_CONTEXT_RX.test(`${positiveRefText} ${positiveDnaChar}`)) {
          addScore('animal', 7, 'ref_role+animal_dna');
        } else if (FICTIONAL_CREATURE_RX.test(`${positiveRefText} ${positiveDnaChar}`)) {
          addScore('fictional_creature', 7, 'ref_role+creature_dna');
        } else if (HUMAN_CONTEXT_RX.test(`${positiveRefText} ${positiveDnaChar}`)) {
          addScore('human', 7, 'ref_role+human_dna');
        } else {
          addScore('unknown_custom', 4, 'char_ref_without_specific_anatomy');
        }
      }
    }
  }

  // Non-character focal subject categories: abstract, product, vehicle, architecture, interior, natural_environment
  if (
    ABSTRACT_CONTEXT_RX.test(primarySubjectText) ||
    ABSTRACT_CONTEXT_RX.test(positiveLocation) ||
    (ABSTRACT_CONTEXT_RX.test(positiveDnaStyle) && !positiveChars)
  ) {
    addScore('abstract_subject', positiveChars ? 4 : 10, 'abstract_signals');
  }

  if (PRODUCT_CONTEXT_RX.test(primarySubjectText) || PRODUCT_CONTEXT_RX.test(positiveLocation)) {
    addScore('product', positiveChars ? 4 : 9, 'product_signals');
  }

  if (VEHICLE_CONTEXT_RX.test(primarySubjectText) || VEHICLE_CONTEXT_RX.test(positiveLocation)) {
    addScore('vehicle', positiveChars ? 5 : 9, 'vehicle_signals');
  }

  if (
    INTERIOR_ENV_RX.test(positiveLocation) ||
    orderedRefs.some((r) => r.category === 'interiors')
  ) {
    addScore('interior_environment', positiveChars ? 2 : 7, 'interior_signals');
  }

  if (
    ARCHITECTURE_CONTEXT_RX.test(positiveLocation) ||
    activeRoles.has('architectural') ||
    orderedRefs.some((r) => r.category === 'architecture')
  ) {
    addScore('architecture', positiveChars ? 3 : 8, 'architecture_signals');
  }

  if (NATURAL_ENV_RX.test(positiveLocation)) {
    addScore('natural_environment', positiveChars ? 2 : 7, 'natural_env_signals');
  }

  // Sort candidates by descending score
  const ranked = Array.from(scores.entries())
    .filter(([, score]) => score > 0)
    .sort((a, b) => b[1] - a[1]);

  let primaryCategory: SubjectCategoryId;
  let secondaryCategories: SubjectCategoryId[] = [];
  let confidence: SubjectClassificationConfidence;

  const strongEntityCategories = ranked.filter(
    ([cat, score]) =>
      score >= 6 &&
      (cat === 'human' ||
        cat === 'humanoid_robot' ||
        cat === 'non_humanoid_robot' ||
        cat === 'animal' ||
        cat === 'fictional_creature' ||
        cat === 'product' ||
        cat === 'vehicle')
  );

  if (ranked.length === 0) {
    if (hasExplicitNoChar) {
      primaryCategory = 'no_subject';
      confidence = 'high';
    } else {
      primaryCategory = 'unknown_custom';
      confidence = 'uncertain';
    }
  } else if (strongEntityCategories.length >= 2) {
    // Multiple distinct focal subject categories present in the same scene (e.g. Human + Humanoid Robot)
    primaryCategory = 'multiple_subjects';
    secondaryCategories = strongEntityCategories.map(([cat]) => cat);
    confidence = 'high';
  } else {
    primaryCategory = ranked[0][0];
    const topScore = ranked[0][1];
    secondaryCategories = ranked
      .slice(1)
      .filter(([, score]) => score >= Math.max(3, topScore * 0.4))
      .map(([cat]) => cat)
      .slice(0, 3);

    confidence = topScore >= 8 ? 'high' : topScore >= 5 ? 'moderate' : 'uncertain';
  }

  // Special case: "alien child" or "fictional_creature" with humanoid descriptors
  // Keep fictional_creature as primary when explicitly alien/creature, while supporting humanoid framing if humanoid body cues exist
  const allCategories: SubjectCategoryId[] =
    primaryCategory === 'multiple_subjects'
      ? secondaryCategories.length > 0
        ? ['multiple_subjects', ...secondaryCategories]
        : ['multiple_subjects']
      : [primaryCategory, ...secondaryCategories];

  let anatomy = mapCategoryToAnatomy(primaryCategory, allCategories);
  if (
    primaryCategory === 'fictional_creature' &&
    /\b(child|boy|girl|woman|man|humanoid|cardigan|robe|coat|shoulders?|hands?)\b/i.test(
      positiveChars
    )
  ) {
    // Humanoid alien/fantasy child — supports upper-body framing without enforcing strict human biology
    anatomy = 'non_humanoid_creature';
  }

  const framingTerminology = mapAnatomyToFramingTerminology(anatomy, primaryCategory);
  const supportsHumanoidFraming =
    anatomy === 'biological_human' ||
    anatomy === 'humanoid_mechanical' ||
    (primaryCategory === 'fictional_creature' &&
      /\b(child|boy|girl|woman|man|humanoid|cardigan|robe|coat|shoulders?)\b/i.test(
        positiveChars
      )) ||
    (anatomy === 'mixed' &&
      (allCategories.includes('human') || allCategories.includes('humanoid_robot')));

  const hasBiologicalAnatomy =
    anatomy === 'biological_human' ||
    (anatomy === 'mixed' && allCategories.includes('human'));

  // Determine subject count
  let subjectCount: SubjectCount = 'unspecified';
  if (primaryCategory === 'no_subject' || explicitCharAbsence) {
    subjectCount = 'none';
  } else if (CROWD_RX.test(primarySubjectText)) {
    subjectCount = 'crowd';
  } else if (
    primaryCategory === 'multiple_subjects' ||
    strongEntityCategories.length >= 2 ||
    MULTIPLE_SUBJECT_RX.test(positiveChars)
  ) {
    subjectCount = 'multiple';
  } else if (
    primaryCategory === 'human' ||
    primaryCategory === 'humanoid_robot' ||
    primaryCategory === 'non_humanoid_robot' ||
    primaryCategory === 'animal' ||
    primaryCategory === 'fictional_creature' ||
    primaryCategory === 'product' ||
    primaryCategory === 'vehicle'
  ) {
    subjectCount = 'single';
  }

  // Visibility state
  let visibilityState: SubjectVisibilityState = 'visible';
  if (primaryCategory === 'no_subject') {
    visibilityState = 'absent';
  } else if (confidence === 'uncertain') {
    visibilityState = 'unknown';
  } else if (scene.shotSize === 'extreme_wide' || orientation === 'rear') {
    visibilityState = 'partially_visible';
  }

  if (identityScope === 'unknown') {
    if (primaryCategory === 'no_subject') identityScope = 'none';
    else if (primaryCategory === 'abstract_subject') identityScope = 'abstract_motif';
    else if (
      primaryCategory === 'architecture' ||
      primaryCategory === 'natural_environment' ||
      primaryCategory === 'interior_environment'
    ) {
      identityScope = 'spatial_place';
    } else if (primaryCategory === 'product' || primaryCategory === 'vehicle') {
      identityScope = 'object_instance';
    } else if (primaryCategory === 'unknown_custom') {
      identityScope = 'unknown';
    } else {
      identityScope = 'individual_identity';
    }
  }

  const primaryMeta = getSubjectCategoryMeta(primaryCategory);
  const secondaryLabels = secondaryCategories.map((c) => getSubjectCategoryMeta(c).labelEs);
  const diagnosticEs =
    confidence === 'uncertain'
      ? `Clasificación incierta (${primaryMeta.labelEs}): se emplea terminología neutral. Puedes fijar la categoría manualmente en la escena.`
      : `Sujeto inferido: ${primaryMeta.labelEs}${
          secondaryLabels.length > 0 ? ` (+ ${secondaryLabels.join(', ')})` : ''
        } · Orientación: ${
          orientation === 'rear'
            ? 'de espaldas'
            : orientation === 'front'
              ? 'frontal'
              : orientation === 'profile'
                ? 'perfil'
                : orientation === 'three_quarter'
                  ? 'tres cuartos'
                  : orientation === 'overhead'
                    ? 'cenital'
                    : 'no especificada'
        }.`;

  return {
    primaryCategory,
    secondaryCategories,
    allCategories,
    anatomy,
    identityScope,
    visibilityState,
    orientation,
    subjectCount,
    relevantArticulation: deriveRelevantArticulation(
      primaryCategory,
      anatomy,
      combinedPositiveText
    ),
    framingTerminology,
    supportsHumanoidFraming,
    hasBiologicalAnatomy,
    confidence,
    isManualOverride: false,
    diagnosticEs,
    signalsUsed,
  };
}
