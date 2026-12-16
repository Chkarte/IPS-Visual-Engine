import {
  AdaptivePromptConfig,
  AdaptivePromptMode,
  AnimationIntensityId,
  AspectRatioId,
  CameraMovementId,
  CinematicEffectId,
  CinematicEffectIntensity,
  CinematicEffectSetting,
  CinematicEffectTimingMode,
  ConflictResolutionChoice,
  ContinuityCriterionKey,
  FramingBackgroundVisibility,
  FramingContextMode,
  FramingHeadroomId,
  FramingNegativeSpaceId,
  FramingScaleMode,
  FramingSubjectPosition,
  FramingSubjectScale,
  GenerativeModelProfileId,
  LockedDnaMap,
  ModelCapabilitySpec,
  MorphologicalContinuityDimensionId,
  MorphologicalContinuityMode,
  Project,
  ReferenceBudgetMode,
  ReferenceCategoryId,
  ReferenceRole,
  ReferenceSourceFramingTag,
  ResolutionId,
  Scene,
  SceneCinematicEffectsConfig,
  SceneCompositionIsolationConfig,
  SceneFramingControl,
  SceneMorphologicalContinuityConfig,
  SceneReferenceBudgetConfig,
  SceneReferenceControl,
  SceneReferenceIntelligenceConfig,
  SceneReferencePriority,
  SceneReferenceRole,
  ShotSizeId,
  VisualDna,
  VisualDnaFieldKey,
  VisualReference,
} from '../types/project';

export interface ReferenceCategoryMeta {
  id: ReferenceCategoryId;
  label: string;
  shortLabel: string;
  description: string;
  defaultRole: ReferenceRole;
  englishLabel: string;
}

export const REFERENCE_CATEGORIES: ReferenceCategoryMeta[] = [
  {
    id: 'master',
    label: 'Referencia visual maestra',
    shortLabel: 'Maestra',
    description: 'Imagen ancla que define la identidad estética general, tono y atmósfera de toda la obra.',
    defaultRole: 'aesthetic',
    englishLabel: 'Master Visual Reference',
  },
  {
    id: 'architecture',
    label: 'Arquitectura y exteriores',
    shortLabel: 'Arquitectura',
    description: 'Lenguaje estructural, volúmenes, fachadas, monumentos, urbanismo y escalas exteriores.',
    defaultRole: 'architecture',
    englishLabel: 'Architecture & Exteriors',
  },
  {
    id: 'characters',
    label: 'Personajes y sujetos',
    shortLabel: 'Personajes',
    description: 'Identidad visual, siluetas, proporciones, morfología, vestuario, acabados y rasgos distintivos.',
    defaultRole: 'character',
    englishLabel: 'Characters & Subjects',
  },
  {
    id: 'interiors',
    label: 'Interiores y entornos',
    shortLabel: 'Interiores',
    description: 'Espacios habitables, distribución interior, mobiliario, biomas y ambientación escenográfica.',
    defaultRole: 'architecture',
    englishLabel: 'Interiors & Environments',
  },
  {
    id: 'atmosphere',
    label: 'Atmósfera e iluminación',
    shortLabel: 'Atmósfera',
    description: 'Dirección de luz, densidad de niebla, hora del día, sombras y comportamiento volumétrico.',
    defaultRole: 'aesthetic',
    englishLabel: 'Atmosphere & Lighting',
  },
  {
    id: 'color_palette',
    label: 'Paleta de color',
    shortLabel: 'Paleta',
    description: 'Armonía cromática, contraste tonal, relaciones de temperatura y esquema de etalonaje.',
    defaultRole: 'aesthetic',
    englishLabel: 'Color Palette',
  },
  {
    id: 'materials',
    label: 'Materiales y texturas',
    shortLabel: 'Materiales',
    description: 'Superficies, desgaste, acabados textiles, metales, piedra, madera y micro-detalles táctiles.',
    defaultRole: 'aesthetic',
    englishLabel: 'Materials & Textures',
  },
  {
    id: 'tech_props',
    label: 'Tecnología, vehículos y utilería',
    shortLabel: 'Utilería',
    description: 'Objetos narrativos, herramientas, vehículos, dispositivos y elementos mecánicos o artesanales.',
    defaultRole: 'architecture',
    englishLabel: 'Technology, Vehicles & Props',
  },
  {
    id: 'cinematography',
    label: 'Tratamiento visual y óptica',
    shortLabel: 'Tratamiento',
    description: 'Óptica, encuadre, textura del soporte, grano, trazo o acabado visual característico del medio.',
    defaultRole: 'aesthetic',
    englishLabel: 'Visual Treatment & Optics',
  },
  {
    id: 'approved_scenes',
    label: 'Escenas previas aprobadas',
    shortLabel: 'Aprobadas',
    description: 'Fotogramas ya validados promovidos desde el storyboard para asegurar continuidad directa.',
    defaultRole: 'composition',
    englishLabel: 'Previously Approved Scenes',
  },
  {
    id: 'custom',
    label: 'Referencias personalizadas adicionales',
    shortLabel: 'Adicionales',
    description: 'Bocetos de composición, poses específicas, referencias pictóricas o notas visuales libres.',
    defaultRole: 'composition',
    englishLabel: 'Additional Custom References',
  },
];

export const REFERENCE_ROLE_OPTIONS: {
  id: ReferenceRole;
  label: string;
  description: string;
  englishDirective: string;
}[] = [
  {
    id: 'aesthetic',
    label: 'Referencia estética',
    description: 'Transfiere color, luz, atmósfera, textura y tratamiento fotográfico sin copiar objetos ni encuadre.',
    englishDirective: 'Aesthetic & Atmospheric Reference (extract palette, lighting, texture and photographic mood only)',
  },
  {
    id: 'character',
    label: 'Identidad de personaje / sujeto',
    description: 'Preserva identidad visual, morfología, proporciones y rasgos distintivos adaptando la pose a la nueva escena.',
    englishDirective: 'Character Identity Reference (preserve visual identity, morphology, proportions and distinctive design features; adapt pose naturally)',
  },
  {
    id: 'architecture',
    label: 'Referencia arquitectónica',
    description: 'Mantiene el lenguaje estructural, materiales y época diseñando un espacio coherente pero nuevo.',
    englishDirective: 'Architectural & World Reference (preserve structural vocabulary, materials and era without duplicating layout)',
  },
  {
    id: 'composition',
    label: 'Referencia de composición / continuidad',
    description: 'Alinea ritmo visual, perspectiva y continuidad espacial con escenas previas sin clonar detalles no pedidos.',
    englishDirective: 'Composition & Continuity Reference (align framing balance and visual continuity without cloning unintended foreground elements)',
  },
];

export const VISUAL_CONTINUITY_DEFAULT_INSTRUCTION =
  'Preserve the reference color palette, lighting, atmosphere, material textures and cinematic identity. Do not reproduce its original composition, character pose, architecture or camera framing unless explicitly requested.';

export interface SceneReferenceRoleOption {
  id: SceneReferenceRole;
  label: string;
  englishLabel: string;
  defaultEnglishDirective: string;
}

export const SCENE_REFERENCE_ROLE_OPTIONS: SceneReferenceRoleOption[] = [
  {
    id: 'aesthetic',
    label: 'Referencia estética / Estilo visual',
    englishLabel: 'Visual Style / Aesthetic Reference',
    defaultEnglishDirective:
      'Adopt the overarching visual style, tonal sensibility, and artistic finish without copying foreground objects, figures, or original composition.',
  },
  {
    id: 'character_identity',
    label: 'Identidad de personaje',
    englishLabel: 'Character Identity',
    defaultEnglishDirective:
      'Strictly preserve this specific individual character’s identity, morphology, proportions, and distinctive design features without inheriting original pose, angle, or framing.',
  },
  {
    id: 'character_design_language',
    label: 'Lenguaje de diseño de personaje',
    englishLabel: 'Character Design Language',
    defaultEnglishDirective:
      'Follow the established character design system, construction logic, material language, linework/shading treatment, and visual family cohesion for a distinct individual subject; do not force identical facial features, identical proportions, incidental accessories, original pose, or copying every subject from multi-character references.',
  },
  {
    id: 'mask_object_design',
    label: 'Diseño de máscara u objeto',
    englishLabel: 'Mask or Object Design',
    defaultEnglishDirective:
      'Preserve the exact mask or focal object geometry, silhouette, proportions, surface motifs, and craftsmanship without inheriting original camera framing or background.',
  },
  {
    id: 'pose',
    label: 'Postura / Pose',
    englishLabel: 'Pose',
    defaultEnglishDirective:
      'Match body posture, limb placement, gesture, and subject orientation only; do not inherit facial identity, costume, lighting, or background.',
  },
  {
    id: 'composition_framing',
    label: 'Composición y encuadre',
    englishLabel: 'Composition & Framing',
    defaultEnglishDirective:
      'Use as a structural guide for camera framing, visual balance, focal placement, and spatial geometry while populating the shot strictly with this scene’s own subjects and world.',
  },
  {
    id: 'composition',
    label: 'Composición',
    englishLabel: 'Composition',
    defaultEnglishDirective:
      'Follow the visual balance, leading lines, and spatial arrangement only while respecting the scene’s own subjects and locked framing boundaries.',
  },
  {
    id: 'framing',
    label: 'Encuadre',
    englishLabel: 'Framing',
    defaultEnglishDirective:
      'Reference camera framing proportions and crop rhythm only, subordinated to active Framing Lock constraints.',
  },
  {
    id: 'architectural',
    label: 'Referencia arquitectónica',
    englishLabel: 'Architecture',
    defaultEnglishDirective:
      'Preserve the architectural vocabulary, structural proportions, period craftsmanship, and spatial scale while designing a fresh arrangement fitted to this shot.',
  },
  {
    id: 'lighting_atmosphere',
    label: 'Iluminación y atmósfera',
    englishLabel: 'Lighting & Atmosphere',
    defaultEnglishDirective:
      'Match the light direction, shadow softness, tonal contrast, atmospheric density, and volumetric air quality without reproducing unrelated subjects or framing.',
  },
  {
    id: 'lighting',
    label: 'Iluminación',
    englishLabel: 'Lighting',
    defaultEnglishDirective:
      'Match light direction, key-to-fill contrast, practical light motivation, and shadow softness only without inheriting subjects or composition.',
  },
  {
    id: 'atmosphere',
    label: 'Atmósfera',
    englishLabel: 'Atmosphere',
    defaultEnglishDirective:
      'Match atmospheric density, mist, haze, air clarity, and depth falloff only without inheriting unrelated architecture or framing.',
  },
  {
    id: 'color_palette',
    label: 'Paleta de color',
    englishLabel: 'Color Palette',
    defaultEnglishDirective:
      'Match the hue harmony, color temperature balance, saturation restraint, and grading relationships only; do not borrow shapes, objects, or layout.',
  },
  {
    id: 'materials_textures',
    label: 'Materiales y texturas',
    englishLabel: 'Materials & Textures',
    defaultEnglishDirective:
      'Replicate the tactile materiality, surface weathering, micro-grain, and specular response on corresponding surfaces in this scene.',
  },
  {
    id: 'costume_accessories',
    label: 'Vestuario y accesorios',
    englishLabel: 'Costume & Accessories',
    defaultEnglishDirective:
      'Preserve garment silhouette, fabrics, wear patterns, and key accessories faithfully while adapting folds and movement naturally to the scene pose.',
  },
  {
    id: 'visual_continuity',
    label: 'Continuidad visual',
    englishLabel: 'Continuity',
    defaultEnglishDirective: VISUAL_CONTINUITY_DEFAULT_INSTRUCTION,
  },
  {
    id: 'custom',
    label: 'Referencia personalizada',
    englishLabel: 'Custom Reference',
    defaultEnglishDirective:
      'Apply selectively according to the explicit scene-specific reference instructions while respecting the project Visual DNA.',
  },
];

export interface SceneReferencePriorityOption {
  id: SceneReferencePriority;
  label: string;
  englishLabel: string;
  englishWeightDirective: string;
}

export const SCENE_REFERENCE_PRIORITY_OPTIONS: SceneReferencePriorityOption[] = [
  {
    id: 'high',
    label: 'Alta',
    englishLabel: 'High',
    englishWeightDirective:
      'Primary governing reference for this role; enforce with strict fidelity.',
  },
  {
    id: 'medium',
    label: 'Media',
    englishLabel: 'Medium',
    englishWeightDirective:
      'Balanced reference weight; harmonize smoothly with scene direction and locked Visual DNA.',
  },
  {
    id: 'low',
    label: 'Baja',
    englishLabel: 'Low',
    englishWeightDirective:
      'Subtle secondary cue only; yield to higher-priority references and explicit scene direction.',
  },
];

const VALID_SCENE_ROLES = new Set<SceneReferenceRole>(
  SCENE_REFERENCE_ROLE_OPTIONS.map((o) => o.id)
);

const VALID_SCENE_PRIORITIES = new Set<SceneReferencePriority>([
  'high',
  'medium',
  'low',
]);

export function mapLibraryReferenceToDefaultSceneRole(
  ref: VisualReference
): SceneReferenceRole {
  if (ref.category === 'atmosphere' && ref.role === 'aesthetic') {
    return 'lighting_atmosphere';
  }
  if (ref.category === 'color_palette' && ref.role === 'aesthetic') {
    return 'color_palette';
  }
  if (ref.category === 'materials' && ref.role === 'aesthetic') {
    return 'materials_textures';
  }
  if (ref.category === 'approved_scenes' && ref.role === 'composition') {
    return 'visual_continuity';
  }
  if (ref.category === 'custom' && ref.role === 'composition') {
    return 'custom';
  }
  switch (ref.role) {
    case 'character':
      return 'character_identity';
    case 'architecture':
      return 'architectural';
    case 'composition':
      return 'composition_framing';
    case 'aesthetic':
    default:
      return 'aesthetic';
  }
}

export function resolveSceneReferenceControl(
  scene: Scene,
  ref: VisualReference
): SceneReferenceControl {
  const stored = scene.referenceControls?.[ref.id];
  const defaultRole = mapLibraryReferenceToDefaultSceneRole(ref);
  if (!stored) {
    return {
      role: defaultRole,
      priority: 'medium',
      instructions: '',
    };
  }
  return {
    role: VALID_SCENE_ROLES.has(stored.role) ? stored.role : defaultRole,
    priority: VALID_SCENE_PRIORITIES.has(stored.priority)
      ? stored.priority
      : 'medium',
    instructions: typeof stored.instructions === 'string' ? stored.instructions : '',
  };
}

export function getSceneReferenceRoleMeta(
  role: SceneReferenceRole
): SceneReferenceRoleOption {
  return (
    SCENE_REFERENCE_ROLE_OPTIONS.find((o) => o.id === role) ??
    SCENE_REFERENCE_ROLE_OPTIONS[0]
  );
}

export function getSceneReferencePriorityMeta(
  priority: SceneReferencePriority
): SceneReferencePriorityOption {
  return (
    SCENE_REFERENCE_PRIORITY_OPTIONS.find((o) => o.id === priority) ??
    SCENE_REFERENCE_PRIORITY_OPTIONS[1]
  );
}

export interface DnaFieldMeta {
  key: VisualDnaFieldKey;
  label: string;
  englishLabel: string;
  placeholder: string;
  helper: string;
  group: 'identity' | 'world' | 'color_light' | 'camera_rules';
  multiline?: boolean;
}

export const VISUAL_DNA_FIELDS: DnaFieldMeta[] = [
  {
    key: 'artisticStyle',
    label: 'Estilo artístico',
    englishLabel: 'Artistic Style',
    placeholder: 'Ej. Cine naturalista en 35mm, ilustración gouache artesanal, stop-motion táctil, fotorrealismo editorial...',
    helper: 'Define el medio visual fundamental y la sensibilidad plástica de la producción.',
    group: 'identity',
  },
  {
    key: 'visualGenre',
    label: 'Género visual',
    englishLabel: 'Visual Genre',
    placeholder: 'Ej. Drama costero atmosférico, fábula histórica, documental arquitectónico, fantasía botánica...',
    helper: 'Marco narrativo-visual que gobierna el tono y el lenguaje escénico.',
    group: 'identity',
  },
  {
    key: 'period',
    label: 'Periodo histórico o ficticio',
    englishLabel: 'Historical or Fictional Period',
    placeholder: 'Ej. Finales del siglo XIX atlántico, era contemporánea atemporal, antigüedad mediterránea imaginada...',
    helper: 'Ancla vestuario, tecnología, señalética y envejecimiento de objetos.',
    group: 'identity',
  },
  {
    key: 'architecturalLanguage',
    label: 'Lenguaje arquitectónico',
    englishLabel: 'Architectural Language',
    placeholder: 'Ej. Mampostería en caliza erosionada, volúmenes monolíticos en basalto, carpintería de cedro envejecido...',
    helper: 'Geometría, escala, proporciones y tradiciones constructivas del universo.',
    group: 'world',
    multiline: true,
  },
  {
    key: 'characterDesign',
    label: 'Diseño de personajes',
    englishLabel: 'Character Design',
    placeholder: 'Ej. Rostros naturales sin retoque, proporciones realistas, vestuario utilitario en lona encerada y lana gruesa...',
    helper: 'Reglas anatómicas, vestuario, expresiones y nivel de estilización.',
    group: 'world',
    multiline: true,
  },
  {
    key: 'environmentalDesign',
    label: 'Diseño ambiental',
    englishLabel: 'Environmental Design',
    placeholder: 'Ej. Acantilados oscuros húmedos, vegetación escasa azotada por el viento, costas brumosas sin elementos modernos...',
    helper: 'Geografía, clima, vegetación, densidad de elementos y sensación de escala.',
    group: 'world',
    multiline: true,
  },
  {
    key: 'materialsAndTextures',
    label: 'Materiales y texturas',
    englishLabel: 'Materials and Textures',
    placeholder: 'Ej. Piedra húmeda con liquen, latón oxidado por salitre, textiles pesados de trama visible, madera desgastada...',
    helper: 'Respuesta táctil de superficies frente a la luz y paso del tiempo.',
    group: 'world',
    multiline: true,
  },
  {
    key: 'colorPalette',
    label: 'Paleta de color (HEX)',
    englishLabel: 'Color Palette',
    placeholder: '',
    helper: 'Colores maestros con código HEX editable para mantener disciplina cromática.',
    group: 'color_light',
  },
  {
    key: 'colorGrading',
    label: 'Color grading / Etalonaje',
    englishLabel: 'Color Grading',
    placeholder: 'Ej. Sombras azul pizarra profundas, tonos medios neutros ligeramente fríos, altas luces cálidas ámbar tungsteno...',
    helper: 'Curva tonal, separación de sombras/altas luces y carácter del etalonaje.',
    group: 'color_light',
    multiline: true,
  },
  {
    key: 'saturationAndContrast',
    label: 'Saturación y contraste',
    englishLabel: 'Saturation and Contrast',
    placeholder: 'Ej. Saturación contenida natural (-15%), contraste fílmico suave con negros profundos sin empastar...',
    helper: 'Control del rango dinámico y la intensidad cromática global.',
    group: 'color_light',
  },
  {
    key: 'lightingDirectionIntensity',
    label: 'Dirección e intensidad de iluminación',
    englishLabel: 'Lighting Direction and Intensity',
    placeholder: 'Ej. Luz difusa crepuscular desde cielo cubierto con acentos puntuales cálidos de lámpara tungsteno lateral...',
    helper: 'Motivación de luz principal, relleno, contraste lumínico y dirección.',
    group: 'color_light',
    multiline: true,
  },
  {
    key: 'atmosphericDensity',
    label: 'Densidad atmosférica',
    englishLabel: 'Atmospheric Density',
    placeholder: 'Ej. Bruma marina de densidad media en planos lejanos, aire limpio en primer plano con humedad sutil...',
    helper: 'Perspectiva aérea, niebla, polvo en suspensión y claridad del aire.',
    group: 'color_light',
  },
  {
    key: 'filmGrain',
    label: 'Grano fílmico',
    englishLabel: 'Film Grain',
    placeholder: 'Ej. Grano orgánico fino tipo Kodak Vision3 500T, sin ruido digital ni nitidez artificial...',
    helper: 'Textura fotoquímica o limpieza óptica del soporte final.',
    group: 'camera_rules',
  },
  {
    key: 'photographicTreatment',
    label: 'Tratamiento visual / óptico',
    englishLabel: 'Visual / Optical Treatment',
    placeholder: 'Ej. Óptica clásica con caída suave, cámara multiplano de animación, acabado editorial limpio o trazo ilustrado...',
    helper: 'Carácter óptico, tratamiento visual del medio, enfoque y respuesta a reflejos.',
    group: 'camera_rules',
    multiline: true,
  },
  {
    key: 'visualRestrictions',
    label: 'Restricciones visuales',
    englishLabel: 'Visual Restrictions',
    placeholder: 'Ej. Sin texto ni tipografía incrustada, sin aspecto CGI plástico, sin neones modernos ni destellos artificiales...',
    helper: 'Elementos y tratamientos estrictamente prohibidos en toda la producción.',
    group: 'camera_rules',
    multiline: true,
  },
];

export const SHOT_SIZE_OPTIONS: {
  id: ShotSizeId;
  label: string;
  shortCode: string;
  english: string;
}[] = [
  { id: 'extreme_close_up', label: 'Primerísimo primer plano (ECU)', shortCode: 'ECU', english: 'Extreme close-up shot (ECU)' },
  { id: 'close_up', label: 'Primer plano (CU)', shortCode: 'CU', english: 'Close-up shot (CU)' },
  { id: 'medium_close_up', label: 'Plano medio corto (MCU)', shortCode: 'MCU', english: 'Medium close-up shot (MCU)' },
  { id: 'medium_shot', label: 'Plano medio (MS)', shortCode: 'MS', english: 'Medium shot (MS)' },
  { id: 'medium_wide', label: 'Plano medio largo (MLS)', shortCode: 'MLS', english: 'Medium long shot (MLS)' },
  { id: 'full_shot', label: 'Plano entero (FS)', shortCode: 'FS', english: 'Full shot (FS)' },
  { id: 'wide_shot', label: 'Plano general (WS)', shortCode: 'WS', english: 'Wide shot (WS)' },
  { id: 'extreme_wide', label: 'Gran plano general (EWS)', shortCode: 'EWS', english: 'Extreme wide shot (EWS)' },
];

export const FRAMING_SUBJECT_SCALE_OPTIONS: {
  id: FramingSubjectScale;
  label: string;
  englishLabel: string;
  englishDirective: string;
}[] = [
  {
    id: 'automatic',
    label: 'Automático',
    englishLabel: 'Automatic',
    englishDirective: '',
  },
  {
    id: 'small',
    label: 'Pequeño',
    englishLabel: 'Small',
    englishDirective:
      'Small subject scale within the frame (subject occupies a modest proportion while emphasizing surrounding space).',
  },
  {
    id: 'medium',
    label: 'Mediano',
    englishLabel: 'Medium',
    englishDirective:
      'Medium balanced subject scale within the frame (clear focal presence harmonized with immediate surroundings).',
  },
  {
    id: 'large',
    label: 'Grande',
    englishLabel: 'Large',
    englishDirective:
      'Large prominent subject scale filling most of the frame height and width.',
  },
  {
    id: 'dominant',
    label: 'Dominante',
    englishLabel: 'Dominant',
    englishDirective:
      'Dominant frame-filling subject scale commanding the overwhelming majority of the composition.',
  },
];

export const FRAMING_BACKGROUND_VISIBILITY_OPTIONS: {
  id: FramingBackgroundVisibility;
  label: string;
  englishLabel: string;
  englishDirective: string;
}[] = [
  {
    id: 'automatic',
    label: 'Automático',
    englishLabel: 'Automatic',
    englishDirective: '',
  },
  {
    id: 'minimal',
    label: 'Mínima',
    englishLabel: 'Minimal',
    englishDirective:
      'Minimal background visibility; tightly cropped periphery with restrained, softly diffused environmental cues only.',
  },
  {
    id: 'moderate',
    label: 'Moderada',
    englishLabel: 'Moderate',
    englishDirective:
      'Moderate background visibility; immediate setting remains legible without expanding into a wide view.',
  },
  {
    id: 'extensive',
    label: 'Amplia',
    englishLabel: 'Extensive',
    englishDirective:
      'Extensive background visibility; broad surrounding environment, spatial depth, and architectural or natural context clearly readable.',
  },
];

export const FRAMING_SCALE_MODE_OPTIONS: {
  id: FramingScaleMode;
  label: string;
  englishLabel: string;
}[] = [
  { id: 'automatic', label: 'Automático (según plano)', englishLabel: 'Automatic' },
  { id: 'qualitative', label: 'Cualitativo (escala)', englishLabel: 'Qualitative Scale' },
  { id: 'explicit_percent', label: 'Porcentaje explícito (%)', englishLabel: 'Explicit Percentage' },
  { id: 'unspecified', label: 'No especificar escala (solo límites de recorte)', englishLabel: 'Unspecified' },
];

export const FRAMING_SUBJECT_POSITION_OPTIONS: {
  id: FramingSubjectPosition;
  label: string;
  englishDirective: string;
}[] = [
  { id: 'automatic', label: 'Automático', englishDirective: '' },
  { id: 'centered', label: 'Centrado', englishDirective: 'Subject centered within the frame' },
  { id: 'left_third', label: 'Tercio izquierdo', englishDirective: 'Subject positioned along the left vertical third' },
  { id: 'right_third', label: 'Tercio derecho', englishDirective: 'Subject positioned along the right vertical third' },
  { id: 'foreground', label: 'Primer plano espacial', englishDirective: 'Subject anchored prominently in the foreground plane' },
  { id: 'midground', label: 'Plano medio espacial', englishDirective: 'Subject positioned clearly in the midground plane' },
  { id: 'background', label: 'Fondo espacial', englishDirective: 'Subject situated deep in the background plane' },
];

export const FRAMING_HEADROOM_OPTIONS: {
  id: FramingHeadroomId;
  label: string;
  englishDirective: string;
}[] = [
  { id: 'automatic', label: 'Automático', englishDirective: '' },
  { id: 'tight', label: 'Muy ajustado', englishDirective: 'Tight headroom just above the top edge of the subject' },
  { id: 'minimal', label: 'Mínimo', englishDirective: 'Minimal disciplined headroom above the subject' },
  { id: 'balanced', label: 'Equilibrado', englishDirective: 'Balanced natural headroom above the subject' },
  { id: 'generous', label: 'Amplio', englishDirective: 'Generous headroom emphasizing vertical space above the subject' },
];

export const FRAMING_NEGATIVE_SPACE_OPTIONS: {
  id: FramingNegativeSpaceId;
  label: string;
  englishDirective: string;
}[] = [
  { id: 'automatic', label: 'Automático', englishDirective: '' },
  { id: 'minimal', label: 'Mínimo', englishDirective: 'Minimal negative space around the focal subject' },
  { id: 'balanced', label: 'Equilibrado', englishDirective: 'Balanced negative space framing the subject cleanly' },
  { id: 'generous', label: 'Generoso', englishDirective: 'Generous negative space breathing around the subject' },
  { id: 'expansive', label: 'Expansivo', englishDirective: 'Expansive negative space emphasizing environmental scale' },
];

export const FRAMING_LOWER_CROP_PRESETS: string[] = [
  'Crop immediately below the upper shoulders',
  'Crop cleanly at the upper chest',
  'Crop strictly at the waist; no full-body framing',
  'Crop at mid-thigh / above the knees',
  'Crop at knee level',
  'Include full subject from top to ground contact',
];

interface FramingDefinitionTemplate {
  summaryEn: string;
  summaryEs: string;
  boundariesEn: string;
  boundariesEs: string;
  defaultScale: Exclude<FramingSubjectScale, 'automatic'>;
  defaultScaleEn: string;
  visibleRegionsEn: string;
  visibleRegionsEs: string;
  excludedRegionsEn: string;
  excludedRegionsEs: string;
  defaultBackground: Exclude<FramingBackgroundVisibility, 'automatic'>;
  defaultBackgroundEn: string;
  negativeFramingEn: string;
}

const CHARACTER_FRAMING_TEMPLATES: Record<ShotSizeId, FramingDefinitionTemplate> = {
  extreme_close_up: {
    summaryEn:
      'Mandatory extreme close-up (ECU). Isolate a specific facial feature, focal subject detail, or tactile surface detail tightly inside the frame. Exclude the complete head, shoulders, and surrounding environment.',
    summaryEs:
      'Aísla un rasgo facial concreto, detalle focal del sujeto o textura específica. Excluye la cabeza completa, los hombros y el entorno circundante.',
    boundariesEn:
      'Ultra-tight macro-like crop locked strictly around a single isolated facial feature, focal detail, or tactile surface.',
    boundariesEs: 'Recorte ultra cerrado centrado en un único rasgo o microdetalle.',
    defaultScale: 'dominant',
    defaultScaleEn:
      'Dominant (isolated feature fills nearly the entire frame, 85–100%).',
    visibleRegionsEn:
      'Only the targeted facial feature, focal area, eye/gaze area, or tight tactile detail.',
    visibleRegionsEs: 'Solo el rasgo facial, detalle focal o textura puntual.',
    excludedRegionsEn:
      'Complete head silhouette, neck, shoulders, torso, arms, and surrounding environment.',
    excludedRegionsEs: 'Cabeza completa, hombros, torso, brazos y entorno.',
    defaultBackground: 'minimal',
    defaultBackgroundEn:
      'Minimal (virtually absent or completely abstracted out-of-focus edge falloff).',
    negativeFramingEn:
      'No full head, no shoulders, no chest, no torso, no arms, no wide room or environmental reveal.',
  },
  close_up: {
    summaryEn:
      'Mandatory tight close-up (CU). Show only the head and upper shoulders. The head and primary facial area must dominate the frame. Crop immediately below the shoulders. Minimal background visibility.',
    summaryEs:
      'Muestra únicamente la cabeza y la parte superior de los hombros. El rostro o rasgo principal domina el cuadro. Excluye torso inferior, cintura y brazos; visibilidad mínima del fondo.',
    boundariesEn:
      'Tight close-up crop: top frame edge sits just above the crown of the head and bottom frame edge intersects immediately below the upper shoulders.',
    boundariesEs: 'Corte ajustado desde la coronilla hasta justo debajo de los hombros.',
    defaultScale: 'dominant',
    defaultScaleEn:
      'Dominant (head and primary facial area command 70–85% of frame area).',
    visibleRegionsEn:
      'Head, primary facial area, neck, and upper shoulders only.',
    visibleRegionsEs: 'Cabeza, área facial principal, cuello y hombros superiores.',
    excludedRegionsEn:
      'Lower chest, torso below shoulders, arms, waist, lower body, and expansive scenery remain outside the visible frame.',
    excludedRegionsEs: 'Torso inferior, cintura, brazos y entorno amplio fuera del cuadro.',
    defaultBackground: 'minimal',
    defaultBackgroundEn:
      'Minimal (tightly restricted backdrop behind the subject; never widens to reveal full spaces).',
    negativeFramingEn:
      'Keep lower torso, waist, and lower body outside the bottom frame edge; no full-body framing, no wide pull-back.',
  },
  medium_close_up: {
    summaryEn:
      'Mandatory medium close-up (MCU). Bottom frame edge intersects across the upper chest; waist and lower body remain outside the visible frame.',
    summaryEs:
      'Encuadra desde la cabeza hasta la parte superior del pecho. La cintura y el cuerpo inferior quedan fuera del cuadro.',
    boundariesEn:
      'Upper-body crop: natural headroom above the head with the bottom frame edge intersecting cleanly across the upper chest.',
    boundariesEs: 'Corte limpio desde la cabeza hasta el pecho superior.',
    defaultScale: 'large',
    defaultScaleEn:
      'Large (subject head and upper chest occupy ~55–70% of the vertical frame).',
    visibleRegionsEn:
      'Head, primary facial area, shoulders, upper arms, and upper chest.',
    visibleRegionsEs: 'Cabeza, hombros, parte superior de brazos y pecho superior.',
    excludedRegionsEn:
      'Mid-abdomen, waist, hips, and lower body remain outside the bottom frame edge.',
    excludedRegionsEs: 'Cintura, caderas y cuerpo inferior fuera del borde inferior.',
    defaultBackground: 'minimal',
    defaultBackgroundEn:
      'Minimal to restrained immediate backdrop providing subtle spatial tone without widening the shot.',
    negativeFramingEn:
      'Keep waist and lower body outside the visible frame; no full-body framing, no wide environmental pull-back.',
  },
  medium_shot: {
    summaryEn:
      'Mandatory medium shot (MS). Bottom frame edge intersects the subject cleanly at waist level, balancing upper-body posture with immediate surroundings.',
    summaryEs:
      'Encuadra desde la cabeza hasta la cintura, equilibrando acción superior y contexto inmediato.',
    boundariesEn:
      'Mid-body crop: modest headroom above the head with the bottom frame edge intersecting cleanly at waist level; lower body remains outside the visible frame.',
    boundariesEs: 'Recorte limpio desde la cabeza hasta la línea de la cintura.',
    defaultScale: 'medium',
    defaultScaleEn:
      'Medium (head-to-waist figure commands ~50–65% of vertical frame height).',
    visibleRegionsEn:
      'Head, shoulders, full torso, arms, and hands down to the waist crop boundary.',
    visibleRegionsEs: 'Cabeza, hombros, torso completo y brazos hasta la cintura.',
    excludedRegionsEn:
      'Everything below waist level remains outside the bottom frame edge.',
    excludedRegionsEs: 'Todo lo situado bajo la cintura queda fuera del borde inferior.',
    defaultBackground: 'moderate',
    defaultBackgroundEn:
      'Moderate (immediate setting clearly legible behind and beside the subject without turning into a wide establishing view).',
    negativeFramingEn:
      'No full-body framing; keep lower body below the waist outside the bottom frame edge; no wide pull-back, no tight close-up crop excluding the torso.',
  },
  medium_wide: {
    summaryEn:
      'Mandatory medium long shot (MLS). Bottom frame edge intersects at approximately knee level, keeping posture and immediate environment balanced.',
    summaryEs:
      'Encuadra desde la cabeza hasta aproximadamente las rodillas, mostrando lenguaje corporal y entorno cercano.',
    boundariesEn:
      'Three-quarter figure crop: clear headroom above the head with the bottom frame edge intersecting at approximately knee level.',
    boundariesEs: 'Recorte tres cuartos desde la cabeza hasta la altura de las rodillas.',
    defaultScale: 'medium',
    defaultScaleEn:
      'Medium (three-quarter figure spans ~55–70% of vertical frame while preserving immediate environment).',
    visibleRegionsEn:
      'Head, torso, arms, hips, and upper legs down to approximately knee level.',
    visibleRegionsEs: 'Cabeza, torso, brazos, caderas y piernas hasta las rodillas.',
    excludedRegionsEn:
      'Lower shins, ankles, feet, and distant full-horizon expanse remain outside the visible frame.',
    excludedRegionsEs: 'Espinillas inferiores, tobillos y pies fuera del cuadro.',
    defaultBackground: 'moderate',
    defaultBackgroundEn:
      'Moderate (surrounding spatial cues, architecture, or terrain readable around the figure).',
    negativeFramingEn:
      'Keep feet and ground contact outside the bottom frame edge; no full-body ground-contact crop, no tight head-and-shoulders close-up.',
  },
  full_shot: {
    summaryEn:
      'Mandatory full shot (FS). Show the entire subject completely from head to feet without cropping the crown or footwear.',
    summaryEs:
      'Muestra al sujeto completo de pies a cabeza sin recortes en coronilla ni calzado.',
    boundariesEn:
      'Complete vertical figure framing from top of head to bottom of feet with clean, disciplined headroom and footroom margins.',
    boundariesEs: 'Sujeto íntegro de pies a cabeza con márgenes superior e inferior limpios.',
    defaultScale: 'medium',
    defaultScaleEn:
      'Medium to Large (complete head-to-feet subject spans ~65–82% of frame height).',
    visibleRegionsEn:
      'Entire subject silhouette from head to feet, including full wardrobe, stance, and immediate ground contact.',
    visibleRegionsEs: 'Figura completa de cabeza a pies, vestuario íntegro y apoyo en suelo.',
    excludedRegionsEn:
      'Do not crop head, limbs, or feet; do not pull back so far that the subject becomes tiny.',
    excludedRegionsEs: 'Sin recortes de cabeza o pies; evitar alejamiento excesivo.',
    defaultBackground: 'moderate',
    defaultBackgroundEn:
      'Moderate (immediate floor plane and surrounding environment clearly visible while subject remains the clear anchor).',
    negativeFramingEn:
      'No cropped head, no cropped feet, no waist-up close crop, no distant tiny-figure extreme wide shot.',
  },
  wide_shot: {
    summaryEn:
      'Mandatory wide shot (WS). Show the complete subject from head to feet positioned clearly within a broad, legible surrounding environment.',
    summaryEs:
      'Muestra al sujeto completo integrado dentro de un entorno circundante amplio y claramente visible.',
    boundariesEn:
      'Broad environmental framing capturing the entire subject silhouette plus generous surrounding architecture, ground plane, and spatial context.',
    boundariesEs: 'Encuadre amplio con sujeto completo y contexto espacial generoso.',
    defaultScale: 'small',
    defaultScaleEn:
      'Small to Medium (complete subject occupies ~25–45% of frame height within the wider space).',
    visibleRegionsEn:
      'Complete subject from head to feet plus substantial surrounding architecture, terrain, foreground, and background depth.',
    visibleRegionsEs: 'Sujeto completo más entorno circundante, suelo y profundidad espacial.',
    excludedRegionsEn:
      'Avoid tight portrait cropping or isolating the figure from its surrounding location.',
    excludedRegionsEs: 'Evitar recortes cerrados o aislar al sujeto de su locación.',
    defaultBackground: 'extensive',
    defaultBackgroundEn:
      'Extensive (full surrounding environment, spatial depth, and architectural or landscape setting clearly visible).',
    negativeFramingEn:
      'No tight close-up, no waist-up crop, no cut-off body parts, no claustrophobic background suppression.',
  },
  extreme_wide: {
    summaryEn:
      'Mandatory extreme wide shot (EWS). Prioritize environmental scale, vastness, and sweeping spatial relationships. Any characters present must appear small within the landscape.',
    summaryEs:
      'Prioriza la escala ambiental, la vastedad y las relaciones espaciales. Los personajes aparecen pequeños en el entorno.',
    boundariesEn:
      'Monumental establishing frame encompassing vast horizon, landscape, or architectural scale with deep foreground-to-background separation.',
    boundariesEs: 'Encuadre monumental dominado por la inmensidad del entorno y horizonte.',
    defaultScale: 'small',
    defaultScaleEn:
      'Small (characters appear tiny, occupying <15% of frame height, subordinate to environmental vastness).',
    visibleRegionsEn:
      'Expansive geography, sweeping architectural silhouettes, atmospheric distance, sky/horizon, and tiny distant figure(s) if present.',
    visibleRegionsEs: 'Paisaje vasto, escala monumental, atmósfera y figura distante reducida.',
    excludedRegionsEn:
      'No close facial visibility, no large foreground portraits, no tight framing around figures.',
    excludedRegionsEs: 'Sin primeros planos ni figuras dominantes en primer término.',
    defaultBackground: 'extensive',
    defaultBackgroundEn:
      'Extensive (environment, horizon, and macro spatial architecture completely dominate the frame).',
    negativeFramingEn:
      'No close-up, no medium portrait, no large foreground character dominating the frame.',
  },
};

const OBJECT_MACHINE_FRAMING_TEMPLATES: Record<ShotSizeId, FramingDefinitionTemplate> = {
  extreme_close_up: {
    summaryEn:
      'Mandatory extreme close-up (ECU). Isolate a single mechanical detail, lens/sensor housing, surface seam, emblem, or material texture tightly inside the frame. Exclude the complete structure and surrounding environment.',
    summaryEs:
      'Aísla un microdetalle mecánico, junta, emblema o superficie material. Excluye la estructura completa y el entorno.',
    boundariesEn:
      'Ultra-tight macro crop locked around a single isolated component, fastener, optical housing, or tactile surface zone.',
    boundariesEs: 'Recorte macro sobre un único componente o textura superficial.',
    defaultScale: 'dominant',
    defaultScaleEn: 'Dominant (isolated component or surface fills 85–100% of frame).',
    visibleRegionsEn: 'Only the targeted detail, seam, emblem, or material surface.',
    visibleRegionsEs: 'Solo el detalle puntual, junta o superficie seleccionada.',
    excludedRegionsEn: 'Complete chassis, full vehicle/object silhouette, support base, and surrounding environment.',
    excludedRegionsEs: 'Estructura completa, silueta íntegra y entorno circundante.',
    defaultBackground: 'minimal',
    defaultBackgroundEn: 'Minimal (virtually absent or abstracted shallow-focus falloff).',
    negativeFramingEn:
      'No full chassis, no complete vehicle or object silhouette, no wide surrounding environment.',
  },
  close_up: {
    summaryEn:
      'Mandatory tight close-up (CU). Frame the primary focal unit, core assembly, or front centerpiece tightly so it dominates the frame. Exclude outer extremities, lower base, and wide surroundings.',
    summaryEs:
      'Encuadra de forma cerrada la unidad focal principal o sección frontal para que domine el cuadro. Excluye la base inferior y el entorno amplio.',
    boundariesEn:
      'Tight focal crop locked around the core upper or front assembly of the object, robot, or vehicle.',
    boundariesEs: 'Recorte cerrado sobre el núcleo focal o sección principal del objeto.',
    defaultScale: 'dominant',
    defaultScaleEn: 'Dominant (focal unit fills 70–85% of the frame).',
    visibleRegionsEn: 'Primary core unit, front assembly, sensor/cockpit housing, or central focal motif.',
    visibleRegionsEs: 'Núcleo focal principal, sección frontal o módulo central.',
    excludedRegionsEn: 'Lower chassis, wheels/base, outer appendages, and expansive background.',
    excludedRegionsEs: 'Chasis inferior, base, extremos periféricos y fondo amplio.',
    defaultBackground: 'minimal',
    defaultBackgroundEn: 'Minimal (tightly restrained backdrop with no wide environmental reveal).',
    negativeFramingEn:
      'No full-object view, no lower chassis or ground base, no wide pull-back.',
  },
  medium_close_up: {
    summaryEn:
      'Mandatory medium close-up (MCU). Frame the primary upper or forward section of the focal subject tightly while excluding the lower base and wider surroundings.',
    summaryEs:
      'Encuadra la sección superior o frontal principal del sujeto excluyendo la base inferior y el entorno amplio.',
    boundariesEn:
      'Tight partial crop capturing roughly the upper or forward half of the focal object, machine, or vehicle.',
    boundariesEs: 'Recorte parcial de la mitad superior o frontal principal.',
    defaultScale: 'large',
    defaultScaleEn: 'Large (primary section occupies ~55–70% of the frame).',
    visibleRegionsEn: 'Upper or forward structural mass, primary panels, and focal hardware.',
    visibleRegionsEs: 'Masa estructural superior o frontal y detalles principales.',
    excludedRegionsEn: 'Lower undercarriage, support base, distant periphery, and wide terrain.',
    excludedRegionsEs: 'Zona inferior, base de apoyo y terreno amplio.',
    defaultBackground: 'minimal',
    defaultBackgroundEn: 'Minimal to restrained immediate context only.',
    negativeFramingEn:
      'No full exterior elevation, no wide environmental reveal, no distant framing.',
  },
  medium_shot: {
    summaryEn:
      'Mandatory medium shot (MS). Frame the central mass and main structural silhouette of the focal object, robot, or vehicle at balanced mid-range distance.',
    summaryEs:
      'Encuadra la masa central y estructura principal del objeto, robot o vehículo a distancia media equilibrada.',
    boundariesEn:
      'Mid-range structural crop centered on the primary volume of the subject, cropping cleanly beyond outer extremities.',
    boundariesEs: 'Recorte medio centrado en el volumen estructural principal.',
    defaultScale: 'medium',
    defaultScaleEn: 'Medium (core structural volume occupies ~50–65% of the frame).',
    visibleRegionsEn: 'Main central assembly, primary surfaces, and immediate surrounding contact zone.',
    visibleRegionsEs: 'Ensamblaje central principal y superficies inmediatas.',
    excludedRegionsEn: 'Full distant horizon, expansive exterior perimeter, or extreme micro-crop.',
    excludedRegionsEs: 'Horizonte lejano o alejamiento panorámico excesivo.',
    defaultBackground: 'moderate',
    defaultBackgroundEn: 'Moderate (immediate setting visible without expanding to a wide shot).',
    negativeFramingEn:
      'No extreme wide pull-back, no microscopic detail-only crop.',
  },
  medium_wide: {
    summaryEn:
      'Mandatory medium long shot (MLS). Frame nearly the entire focal subject and its immediate operating space while preserving crisp structural margins.',
    summaryEs:
      'Encuadra casi la totalidad del sujeto focal y su espacio operativo inmediato con márgenes estructurados.',
    boundariesEn:
      'Three-quarter to near-full structural framing showing primary stance and immediate ground or mounting plane.',
    boundariesEs: 'Encuadre tres cuartos amplio mostrando postura estructural y contexto inmediato.',
    defaultScale: 'medium',
    defaultScaleEn: 'Medium (subject spans ~55–70% of the frame with readable nearby space).',
    visibleRegionsEn: 'Majority of the object, robot, or vehicle silhouette plus immediate surrounding surfaces.',
    visibleRegionsEs: 'Mayor parte de la silueta del sujeto y superficies cercanas.',
    excludedRegionsEn: 'Distant sweeping vistas or tight isolated detail crops.',
    excludedRegionsEs: 'Vistas lejanas expansivas o cortes cerrados sobre microdetalles.',
    defaultBackground: 'moderate',
    defaultBackgroundEn: 'Moderate (clear immediate environment around the subject).',
    negativeFramingEn:
      'No extreme close-up, no distant tiny-subject wide expanse.',
  },
  full_shot: {
    summaryEn:
      'Mandatory full shot (FS). Show the entire focal object, robot, or vehicle completely from base to top and edge to edge without cropping.',
    summaryEs:
      'Muestra el objeto, robot o vehículo completo de extremo a extremo sin recortes.',
    boundariesEn:
      'Complete subject framing encompassing every extremity from base/wheels/support mounts to top with clean perimeter margins.',
    boundariesEs: 'Encuadre íntegro con todos los extremos visibles y márgenes limpios.',
    defaultScale: 'medium',
    defaultScaleEn: 'Medium to Large (complete subject fills ~65–82% of the frame).',
    visibleRegionsEn: 'Entire uncropped subject silhouette and immediate ground or surface contact.',
    visibleRegionsEs: 'Silueta completa sin recortes y superficie de apoyo inmediata.',
    excludedRegionsEn: 'Do not crop structural edges or pull so far back that subject details vanish.',
    excludedRegionsEs: 'Sin recortes de bordes ni alejamiento extremo.',
    defaultBackground: 'moderate',
    defaultBackgroundEn: 'Moderate (immediate setting frames the complete subject cleanly).',
    negativeFramingEn:
      'No cropped extremities, no tight detail-only crop, no tiny distant silhouette.',
  },
  wide_shot: {
    summaryEn:
      'Mandatory wide shot (WS). Show the complete focal object, robot, or vehicle clearly situated inside its broader surrounding environment.',
    summaryEs:
      'Muestra el sujeto completo claramente ubicado dentro de su entorno amplio circundante.',
    boundariesEn:
      'Wide spatial framing capturing the entire subject plus generous surrounding architecture, ground plane, and spatial depth.',
    boundariesEs: 'Encuadre amplio con sujeto completo y contexto espacial generoso.',
    defaultScale: 'small',
    defaultScaleEn: 'Small to Medium (complete subject occupies ~25–45% of the frame inside the wider setting).',
    visibleRegionsEn: 'Complete focal subject plus expansive surrounding environment, foreground, and background depth.',
    visibleRegionsEs: 'Sujeto completo más entorno amplio y profundidad espacial.',
    excludedRegionsEn: 'Avoid tight cropping or hiding the surrounding environment.',
    excludedRegionsEs: 'Evitar recortes cerrados que oculten el entorno.',
    defaultBackground: 'extensive',
    defaultBackgroundEn: 'Extensive (full surrounding environment clearly readable).',
    negativeFramingEn:
      'No tight close-up, no cropped subject silhouette, no background suppression.',
  },
  extreme_wide: {
    summaryEn:
      'Mandatory extreme wide shot (EWS). Prioritize environmental scale, vastness, and spatial relationships; any focal vehicle, robot, or object appears small within the expansive terrain.',
    summaryEs:
      'Prioriza la escala ambiental y vastedad espacial; cualquier vehículo, robot u objeto aparece pequeño en el paisaje.',
    boundariesEn:
      'Monumental establishing frame dominated by landscape or megastructure scale with deep spatial separation.',
    boundariesEs: 'Encuadre monumental dominado por la inmensidad del entorno.',
    defaultScale: 'small',
    defaultScaleEn: 'Small (focal subject appears small, <15% of frame, emphasizing environmental immensity).',
    visibleRegionsEn: 'Sweeping geography, horizon, architectural vastness, atmospheric depth, and small focal subject.',
    visibleRegionsEs: 'Geografía amplia, horizonte, profundidad atmosférica y sujeto a pequeña escala.',
    excludedRegionsEn: 'No large foreground subject dominance or tight detail framing.',
    excludedRegionsEs: 'Sin protagonismo en primer plano cerrado.',
    defaultBackground: 'extensive',
    defaultBackgroundEn: 'Extensive (vast environment completely dominates the composition).',
    negativeFramingEn:
      'No close-up, no large foreground framing of the object or vehicle.',
  },
};

const ENVIRONMENT_ARCH_FRAMING_TEMPLATES: Record<ShotSizeId, FramingDefinitionTemplate> = {
  extreme_close_up: {
    summaryEn:
      'Mandatory extreme close-up (ECU). Isolate a single architectural detail, carved relief, structural joint, or natural surface texture tightly inside the frame. Exclude full walls, rooms, and wider spaces.',
    summaryEs:
      'Aísla un detalle arquitectónico, junta estructural o textura natural. Excluye muros completos, estancias y espacios amplios.',
    boundariesEn:
      'Ultra-tight surface crop locked onto a single tactile architectural motif, stonework seam, or natural material detail.',
    boundariesEs: 'Recorte ultra cerrado sobre un único motivo o textura superficial.',
    defaultScale: 'dominant',
    defaultScaleEn: 'Dominant (isolated architectural or material detail fills 85–100% of frame).',
    visibleRegionsEn: 'Targeted material texture, carved joint, hardware detail, or weathered surface plane only.',
    visibleRegionsEs: 'Solo la textura, relieve, herraje o superficie seleccionada.',
    excludedRegionsEn: 'Full facade, room boundaries, horizon, and surrounding spatial expanse.',
    excludedRegionsEs: 'Fachada completa, límites de estancia, horizonte y entorno amplio.',
    defaultBackground: 'minimal',
    defaultBackgroundEn: 'Minimal (virtually absent beyond immediate surface depth).',
    negativeFramingEn:
      'No wide room view, no full building elevation, no horizon or landscape expanse.',
  },
  close_up: {
    summaryEn:
      'Mandatory tight architectural close-up (CU). Frame a concentrated structural element, doorway, window aperture, or landmark detail tightly so it dominates the frame. Exclude adjacent structures and wide spatial context.',
    summaryEs:
      'Encuadra de forma cerrada un elemento estructural, vano o detalle focal para que domine el cuadro. Excluye estructuras adyacentes y contexto amplio.',
    boundariesEn:
      'Tight architectural crop tightly bound around a single focal aperture, column capital, altar, or structural feature.',
    boundariesEs: 'Recorte cerrado centrado en un único elemento arquitectónico o focal.',
    defaultScale: 'dominant',
    defaultScaleEn: 'Dominant (focal architectural feature commands 70–85% of the frame).',
    visibleRegionsEn: 'Primary focal structural feature and its immediate framing edges only.',
    visibleRegionsEs: 'Elemento estructural principal y bordes inmediatos.',
    excludedRegionsEn: 'Adjacent facades, full interior rooms, wide courtyards, and distant skyline.',
    excludedRegionsEs: 'Fachadas adyacentes, estancias completas y horizonte lejano.',
    defaultBackground: 'minimal',
    defaultBackgroundEn: 'Minimal (background restricted to immediate shadowed depth behind the focal element).',
    negativeFramingEn:
      'No wide architectural establishing view, no full building facade, no expansive landscape reveal.',
  },
  medium_close_up: {
    summaryEn:
      'Mandatory medium close-up (MCU) architectural vignette. Frame a concentrated structural cluster or interior nook tightly while excluding full room expanses and distant exterior vistas.',
    summaryEs:
      'Encuadra una viñeta arquitectónica o rincón estructural compacto, excluyendo la estancia completa y vistas lejanas.',
    boundariesEn:
      'Compact architectural vignette capturing one coherent focal bay, archway, or interior corner without pulling back to the whole space.',
    boundariesEs: 'Viñeta arquitectónica compacta de un módulo o rincón focal.',
    defaultScale: 'large',
    defaultScaleEn: 'Large (focal architectural cluster occupies ~60–75% of the frame).',
    visibleRegionsEn: 'Focal architectural bay, doorway/window grouping, or concentrated environmental cluster.',
    visibleRegionsEs: 'Módulo arquitectónico focal o agrupación ambiental cercana.',
    excludedRegionsEn: 'Full building silhouette, complete room perimeter, and wide distant horizon.',
    excludedRegionsEs: 'Silueta completa del edificio, perímetro total y horizonte.',
    defaultBackground: 'minimal',
    defaultBackgroundEn: 'Minimal to restrained adjacent structural context.',
    negativeFramingEn:
      'No full exterior elevation, no wide establishing vista, no panoramic pull-back.',
  },
  medium_shot: {
    summaryEn:
      'Mandatory medium shot (MS) architectural/environmental framing. Capture a balanced mid-range structural section or interior zone showing local spatial geometry without pulling back to a wide vista.',
    summaryEs:
      'Captura una sección arquitectónica o zona ambiental a distancia media equilibrada sin abrirse a un plano general.',
    boundariesEn:
      'Mid-range spatial crop showing primary architectural proportions and local depth across a single zone.',
    boundariesEs: 'Recorte espacial medio sobre una zona arquitectónica o natural concreta.',
    defaultScale: 'medium',
    defaultScaleEn: 'Medium (primary structural zone occupies ~50–65% of the frame).',
    visibleRegionsEn: 'Mid-range structural facades, interior passage section, or concentrated natural formation.',
    visibleRegionsEs: 'Sección estructural media, pasaje interior o formación natural.',
    excludedRegionsEn: 'Full external skyline, distant terrain expanse, or ultra-tight macro crop.',
    excludedRegionsEs: 'Horizonte completo exterior o recorte macro extremo.',
    defaultBackground: 'moderate',
    defaultBackgroundEn: 'Moderate (adjacent architectural or natural depth visible without wide expansion).',
    negativeFramingEn:
      'No extreme wide panorama, no macro surface-only crop.',
  },
  medium_wide: {
    summaryEn:
      'Mandatory medium long shot (MLS) spatial framing. Show a coherent architectural elevation, corridor perspective, or landscape formation with clear floor-to-upper-structure continuity.',
    summaryEs:
      'Muestra una elevación arquitectónica coherente, perspectiva de corredor o formación paisajística con continuidad vertical.',
    boundariesEn:
      'Broad mid-wide framing encompassing floor/ground plane through primary upper architectural lines.',
    boundariesEs: 'Encuadre medio amplio desde el plano de suelo hasta las líneas superiores.',
    defaultScale: 'medium',
    defaultScaleEn: 'Medium (primary architectural group spans ~55–70% of the frame).',
    visibleRegionsEn: 'Connected structural bays, corridor depth, ground surface, and primary architectural ceiling/roofline.',
    visibleRegionsEs: 'Módulos conectados, profundidad espacial, suelo y remate superior.',
    excludedRegionsEn: 'Extreme distant horizon expanses or isolated micro-details.',
    excludedRegionsEs: 'Horizontes lejanos extremos o microdetalles aislados.',
    defaultBackground: 'moderate',
    defaultBackgroundEn: 'Moderate (readable architectural and environmental continuity).',
    negativeFramingEn:
      'No tight detail-only close-up, no tiny distant-horizon extreme wide view.',
  },
  full_shot: {
    summaryEn:
      'Mandatory full shot (FS) of the architectural structure or spatial centerpiece. Show the complete primary structure from foundation to crown without cropping its silhouette.',
    summaryEs:
      'Muestra la estructura arquitectónica o elemento central completo desde la base hasta la coronación sin recortes.',
    boundariesEn:
      'Complete structural framing from ground foundation to top spire/roofline with clean perimeter margins.',
    boundariesEs: 'Estructura completa de base a remate con márgenes limpios.',
    defaultScale: 'medium',
    defaultScaleEn: 'Medium to Large (complete centerpiece structure spans ~65–82% of the frame).',
    visibleRegionsEn: 'Entire uncropped primary building, monument, or natural centerpiece plus immediate ground plane.',
    visibleRegionsEs: 'Edificio, monumento o pieza natural completa y su base inmediata.',
    excludedRegionsEn: 'Do not crop top roofline or foundation base.',
    excludedRegionsEs: 'Sin recortes en base ni coronación.',
    defaultBackground: 'moderate',
    defaultBackgroundEn: 'Moderate (immediate surroundings frame the full structure cleanly).',
    negativeFramingEn:
      'No cropped roofline or base, no tight partial-wall close-up.',
  },
  wide_shot: {
    summaryEn:
      'Mandatory wide shot (WS). Present the complete architectural complex or natural landmark clearly integrated within its broader surrounding landscape and spatial context.',
    summaryEs:
      'Presenta el conjunto arquitectónico o hito natural completo integrado en su paisaje circundante amplio.',
    boundariesEn:
      'Broad environmental framing capturing complete primary structures along with surrounding terrain, approaches, and sky.',
    boundariesEs: 'Encuadre amplio con estructuras completas, terreno y cielo.',
    defaultScale: 'small',
    defaultScaleEn: 'Small to Medium (primary landmark sits cleanly within generous surrounding space).',
    visibleRegionsEn: 'Complete architectural structures, surrounding terrain, foreground depth, and broad sky/horizon.',
    visibleRegionsEs: 'Estructuras completas, entorno, primer plano y cielo amplio.',
    excludedRegionsEn: 'Avoid tight structural cropping that hides surrounding geography.',
    excludedRegionsEs: 'Evitar recortes cerrados que oculten la geografía.',
    defaultBackground: 'extensive',
    defaultBackgroundEn: 'Extensive (full surrounding environment and spatial layout clearly visible).',
    negativeFramingEn:
      'No tight detail close-up, no cropped partial facade isolating the structure from its world.',
  },
  extreme_wide: {
    summaryEn:
      'Mandatory extreme wide shot (EWS). Prioritize monumental environmental scale, vastness, atmospheric depth, and sweeping spatial relationships across the entire landscape.',
    summaryEs:
      'Prioriza la escala monumental del entorno, la vastedad, la profundidad atmosférica y las relaciones espaciales panorámicas.',
    boundariesEn:
      'Sweeping establishing vista encompassing distant horizon, macro geography, sky expanse, and overarching architectural scale.',
    boundariesEs: 'Vista panorámica monumental con horizonte, geografía macro y atmósfera.',
    defaultScale: 'small',
    defaultScaleEn: 'Small (individual structures appear modest against the overwhelming scale of the world).',
    visibleRegionsEn: 'Vast terrain, sweeping horizon, layered atmospheric planes, sky mass, and distant architectural silhouettes.',
    visibleRegionsEs: 'Terreno vasto, horizonte, capas atmosféricas y siluetas arquitectónicas distantes.',
    excludedRegionsEn: 'No tight focal cropping or isolated close architectural details.',
    excludedRegionsEs: 'Sin recortes cerrados ni detalles aislados.',
    defaultBackground: 'extensive',
    defaultBackgroundEn: 'Extensive (immense landscape, atmospheric perspective, and spatial scale dominate completely).',
    negativeFramingEn:
      'No close-up, no medium architectural crop, no foreground detail obscuring the vast scale.',
  },
};

const VALID_FRAMING_SCALES = new Set<FramingSubjectScale>(
  FRAMING_SUBJECT_SCALE_OPTIONS.map((o) => o.id)
);
const VALID_FRAMING_BACKGROUNDS = new Set<FramingBackgroundVisibility>(
  FRAMING_BACKGROUND_VISIBILITY_OPTIONS.map((o) => o.id)
);

const NO_CHARACTER_PATTERN =
  /^(?:none|n\/a|na|empty|nobody|no\s+one|no\s+characters?|no\s+people|no\s+humans?|no\s+figures?|no\s+subjects?|character[\s-]?free|characterless|without\s+characters?|without\s+people|strictly\s+no\s+(?:people|characters?|humans?)|ninguno|ninguna|vac[ií]o|nadie|sin\s+personajes?|sin\s+personas?|sin\s+humanos?|sin\s+figuras?|[-—–.]+)\s*[.!?]*$/i;

const NON_HUMAN_OBJECT_MACHINE_PATTERN =
  /\b(robot|robots|mech|mecha|drone|drones|rover|rovers|vehicle|vehicles|veh[ií]culo|veh[ií]culos|car|cars|coche|autom[oó]vil|truck|cami[oó]n|train|tren|locomotive|locomotora|spaceship|starship|nave espacial|aircraft|airplane|avi[oó]n|helicopter|helic[oó]ptero|boat|barco|submarine|submarino|tank|tanque|motorcycle|motocicleta|statue|estatua|artifact|artefacto|machine|m[aá]quina|automaton|aut[oó]mata|turret|torreta|satellite|sat[eé]lite|astrolabe|clockwork|reloj|instrument|instrumento|device|dispositivo|prop|objeto|bottle|botella|product|producto|packaging|perfume|ceramic\s+vessel)\b/i;

const HUMAN_CHARACTER_PATTERN =
  /\b(person|persona|human|humano|humana|humanoid|humanoide|anthropomorphic|antropom[oó]rfic[oa]|android|androide|cyborg|man|woman|hombre|mujer|child|ni[nñ]o|ni[nñ]a|boy|girl|character|personaje|inhabitant|habitante|guardian|guardi[aá]n|protagonist|protagonista|masked|enmascarado|enmascarada|mask|m[aá]scara|warrior|guerrero|guerrera|soldier|soldado|pilot|piloto|explorer|explorador|exploradora|cartographer|cart[oó]grafo|cart[oó]grafa|detective|astronaut|astronauta|figure|figura|elder|monk|priest|scientist|cient[ií]fico|cient[ií]fica|traveler|viajero|viajera|portrait|retrato|face|rostro|eyes|ojos|hands|manos|she|he|her|his|actor|actress|actriz)\b/i;

const NON_HUMANOID_ANIMAL_SUBJECT_PATTERN =
  /\b(leopard|tiger|lion|wolf|fox|bear|eagle|owl|hawk|bird|whale|shark|deer|elk|horse|cat|dog|panther|jaguar|cheetah|wildlife|animal|creature|beast|insect|butterfly|dragon|serpent|snake|leopardo|lobo|animal|fauna)\b/i;

const ARCH_ENV_FOCUS_PATTERN =
  /\b(architecture|arquitectura|building|edificio|cathedral|catedral|lighthouse|faro|temple|templo|monument|monumento|facade|fachada|interior|courtyard|patio|corridor|pasillo|landscape|paisaje|mountain|monta[nñ]a|cliff|acantilado|ocean|oc[eé]ano|desert|desierto|forest|bosque|jungle|selva|cityscape|skyline|plaza|ruins|ruinas|hall|sala|street|calle|alley|alleyway|callej[oó]n|bridge|puente|terrace|terraza|pool|piscina|villa|pavilion|room|habitaci[oó]n)\b/i;

const VALID_FRAMING_SCALE_MODES = new Set<FramingScaleMode>(
  FRAMING_SCALE_MODE_OPTIONS.map((o) => o.id)
);
const VALID_FRAMING_POSITIONS = new Set<FramingSubjectPosition>(
  FRAMING_SUBJECT_POSITION_OPTIONS.map((o) => o.id)
);
const VALID_FRAMING_HEADROOMS = new Set<FramingHeadroomId>(
  FRAMING_HEADROOM_OPTIONS.map((o) => o.id)
);
const VALID_FRAMING_NEGATIVE_SPACES = new Set<FramingNegativeSpaceId>(
  FRAMING_NEGATIVE_SPACE_OPTIONS.map((o) => o.id)
);

const HUMANOID_ROBOT_FRAMING_PATTERN =
  /\b(humanoid\s+(?:robot|android|automaton|mech|mecha|unit|frame|figure|courier|worker|sentinel|synth|bot)|android|androide|bipedal\s+(?:robot|mech|automaton)|robot\s+(?:with\s+)?(?:head|shoulders?|torso|arms?|hands?|faceplate|optic\s+visor|jacket|coat)|robot\s+humanoide|aut[oó]mata\s+humanoide|cyborg|ciborg)\b/i;

const ABSTRACT_SUBJECT_FRAMING_PATTERN =
  /\b(abstract|non[\s-]?representational|non[\s-]?figurative|geometric\s+(?:fluid|composition|study|forms?)|fluid\s+art|pigment\s+fields?|arte\s+abstracto|no\s+figurativo)\b/i;

export function createDefaultSceneFramingControl(): SceneFramingControl {
  return {
    enabled: true,
    subjectScale: 'automatic',
    subjectScalePercent: null,
    scaleMode: 'automatic',
    lowerCropBoundary: '',
    subjectPosition: 'automatic',
    headroom: 'automatic',
    negativeSpace: 'automatic',
    backgroundVisibility: 'automatic',
    customInstructions: '',
  };
}

export function normalizeSubjectScalePercent(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const num = Number(raw);
  if (!Number.isFinite(num)) return null;
  const rounded = Math.round(num);
  if (rounded < 1 || rounded > 100) return null;
  return rounded;
}

export function resolveSceneFramingControl(scene: Scene): SceneFramingControl {
  const stored = scene.framingControl;
  if (!stored || typeof stored !== 'object') {
    return createDefaultSceneFramingControl();
  }
  const normalizedPct = normalizeSubjectScalePercent(stored.subjectScalePercent);
  const normalizedScale = VALID_FRAMING_SCALES.has(stored.subjectScale)
    ? stored.subjectScale
    : 'automatic';

  let scaleMode: FramingScaleMode = 'automatic';
  if (stored.scaleMode && VALID_FRAMING_SCALE_MODES.has(stored.scaleMode)) {
    scaleMode = stored.scaleMode;
  } else if (normalizedPct !== null) {
    scaleMode = 'explicit_percent';
  } else if (normalizedScale !== 'automatic') {
    scaleMode = 'qualitative';
  }

  return {
    enabled: typeof stored.enabled === 'boolean' ? stored.enabled : true,
    subjectScale: normalizedScale,
    subjectScalePercent: scaleMode === 'unspecified' ? null : normalizedPct,
    scaleMode,
    lowerCropBoundary:
      typeof stored.lowerCropBoundary === 'string' ? stored.lowerCropBoundary : '',
    subjectPosition:
      stored.subjectPosition && VALID_FRAMING_POSITIONS.has(stored.subjectPosition)
        ? stored.subjectPosition
        : 'automatic',
    headroom:
      stored.headroom && VALID_FRAMING_HEADROOMS.has(stored.headroom)
        ? stored.headroom
        : 'automatic',
    negativeSpace:
      stored.negativeSpace && VALID_FRAMING_NEGATIVE_SPACES.has(stored.negativeSpace)
        ? stored.negativeSpace
        : 'automatic',
    backgroundVisibility: VALID_FRAMING_BACKGROUNDS.has(stored.backgroundVisibility)
      ? stored.backgroundVisibility
      : 'automatic',
    customInstructions:
      typeof stored.customInstructions === 'string' ? stored.customInstructions : '',
  };
}

export function detectSceneFramingContext(
  scene: Scene,
  project?: Project
): FramingContextMode {
  // Respect explicit APE 1.3.0 manual subject classification override first
  const manual = scene.subjectClassification;
  if (manual && manual.mode === 'manual' && manual.primaryCategory) {
    if (
      manual.primaryCategory === 'human' ||
      manual.primaryCategory === 'humanoid_robot' ||
      manual.primaryCategory === 'animal' ||
      manual.primaryCategory === 'fictional_creature' ||
      manual.primaryCategory === 'multiple_subjects'
    ) {
      return 'character';
    }
    if (
      manual.primaryCategory === 'product' ||
      manual.primaryCategory === 'vehicle' ||
      manual.primaryCategory === 'non_humanoid_robot'
    ) {
      return 'object_machine';
    }
    return 'environment_architecture';
  }

  const charText = (scene.charactersInvolved || '').trim();
  const hasExplicitCharacters =
    charText.length > 0 && !NO_CHARACTER_PATTERN.test(charText);

  if (hasExplicitCharacters) {
    if (HUMANOID_ROBOT_FRAMING_PATTERN.test(`${charText} ${scene.subjectAction || ''}`)) {
      return 'character';
    }
    if (
      NON_HUMAN_OBJECT_MACHINE_PATTERN.test(charText) &&
      !HUMAN_CHARACTER_PATTERN.test(charText)
    ) {
      return 'object_machine';
    }
    return 'character';
  }

  // No characters listed: distinguish isolated object/machine/vehicle scenes vs architecture/environment scenes
  const primarySubjectText = [
    scene.name,
    scene.subjectAction,
    scene.narrativeDescription,
  ]
    .filter(Boolean)
    .join(' ');

  const hasObjectMachineFocus = NON_HUMAN_OBJECT_MACHINE_PATTERN.test(primarySubjectText);
  const hasArchEnvFocus = ARCH_ENV_FOCUS_PATTERN.test(
    `${primarySubjectText} ${scene.locationAndEnvironment || ''}`
  );

  // Check selected references as secondary signal when text is sparse
  const selectedRefs = project
    ? project.references.filter((r) => scene.selectedReferenceIds.includes(r.id))
    : [];
  const hasCharacterRef = selectedRefs.some(
    (r) =>
      r.category === 'characters' ||
      resolveSceneReferenceControl(scene, r).role === 'character_identity'
  );
  const hasTechPropRef = selectedRefs.some((r) => r.category === 'tech_props');
  const hasArchRef = selectedRefs.some(
    (r) =>
      r.category === 'architecture' ||
      r.category === 'interiors' ||
      resolveSceneReferenceControl(scene, r).role === 'architectural'
  );

  if (hasObjectMachineFocus && (!hasArchEnvFocus || scene.subjectAction.trim().length > 0)) {
    return 'object_machine';
  }
  if (hasTechPropRef && !hasArchRef && !hasCharacterRef) {
    return 'object_machine';
  }
  if (
    hasCharacterRef &&
    !hasArchEnvFocus &&
    HUMAN_CHARACTER_PATTERN.test(primarySubjectText)
  ) {
    return 'character';
  }

  return 'environment_architecture';
}

export interface ResolvedFramingDefinition {
  shotSize: ShotSizeId;
  shotCode: string;
  shotLabelEs: string;
  shotLabelEn: string;
  contextMode: FramingContextMode;
  contextLabelEs: string;
  enabled: boolean;
  subjectScaleId: FramingSubjectScale;
  /** Explicit scene-specific approximate % of frame height for still-image generation (APE 1.2.2) */
  subjectScalePercent: number | null;
  /** APE 1.3.0 separated scale mode allowing explicit omission ('unspecified') */
  scaleMode: FramingScaleMode;
  /** APE 1.3.0 explicit lower frame crop boundary independent of subject scale */
  lowerCropBoundary: string;
  /** APE 1.3.0 separated subject placement */
  subjectPosition: FramingSubjectPosition;
  subjectPositionEn: string;
  /** APE 1.3.0 separated headroom preference */
  headroom: FramingHeadroomId;
  headroomEn: string;
  /** APE 1.3.0 separated negative space preference */
  negativeSpace: FramingNegativeSpaceId;
  negativeSpaceEn: string;
  subjectScaleLabelEs: string;
  subjectScaleEn: string;
  backgroundVisibilityId: FramingBackgroundVisibility;
  backgroundVisibilityLabelEs: string;
  backgroundVisibilityEn: string;
  summaryEn: string;
  summaryEs: string;
  boundariesEn: string;
  boundariesEs: string;
  visibleRegionsEn: string;
  visibleRegionsEs: string;
  excludedRegionsEn: string;
  excludedRegionsEs: string;
  negativeFramingEn: string;
  customInstructions: string;
}

const CONTEXT_LABELS_ES: Record<FramingContextMode, string> = {
  character: 'Personaje / sujeto humanoide',
  object_machine: 'Objeto, vehículo o máquina',
  environment_architecture: 'Arquitectura / entorno',
};

export function resolveAutomaticFramingDefinition(
  scene: Scene,
  project?: Project
): ResolvedFramingDefinition {
  const control = resolveSceneFramingControl(scene);
  const shotMeta =
    SHOT_SIZE_OPTIONS.find((s) => s.id === scene.shotSize) ?? SHOT_SIZE_OPTIONS[3];
  const contextMode = detectSceneFramingContext(scene, project);

  const templateMap =
    contextMode === 'character'
      ? CHARACTER_FRAMING_TEMPLATES
      : contextMode === 'object_machine'
        ? OBJECT_MACHINE_FRAMING_TEMPLATES
        : ENVIRONMENT_ARCH_FRAMING_TEMPLATES;

  const tpl = templateMap[shotMeta.id] ?? templateMap.medium_shot;

  const scaleOpt =
    FRAMING_SUBJECT_SCALE_OPTIONS.find((o) => o.id === control.subjectScale) ??
    FRAMING_SUBJECT_SCALE_OPTIONS[0];
  const bgOpt =
    FRAMING_BACKGROUND_VISIBILITY_OPTIONS.find(
      (o) => o.id === control.backgroundVisibility
    ) ?? FRAMING_BACKGROUND_VISIBILITY_OPTIONS[0];

  const defaultScaleMeta = FRAMING_SUBJECT_SCALE_OPTIONS.find(
    (o) => o.id === tpl.defaultScale
  );
  const defaultBgMeta = FRAMING_BACKGROUND_VISIBILITY_OPTIONS.find(
    (o) => o.id === tpl.defaultBackground
  );

  const scaleMode: FramingScaleMode = control.scaleMode ?? 'automatic';
  const explicitPct = scaleMode === 'unspecified' ? null : (control.subjectScalePercent ?? null);

  const resolvedScaleEn =
    scaleMode === 'unspecified'
      ? ''
      : explicitPct !== null
        ? `The primary subject occupies approximately ${explicitPct}% of the vertical frame height (explicit scene scale target).`
        : control.subjectScale === 'automatic'
          ? tpl.defaultScaleEn
          : `${scaleOpt.englishLabel} (scene override) — ${scaleOpt.englishDirective}`;

  const resolvedBgEn =
    control.backgroundVisibility === 'automatic'
      ? tpl.defaultBackgroundEn
      : `${bgOpt.englishLabel} (scene override) — ${bgOpt.englishDirective}`;

  const subjectScaleLabelEs =
    scaleMode === 'unspecified'
      ? 'No especificada (solo límites de recorte)'
      : explicitPct !== null
        ? `~${explicitPct}% alto del cuadro`
        : control.subjectScale === 'automatic'
          ? `Automático (${defaultScaleMeta?.label ?? 'Mediano'})`
          : scaleOpt.label;

  const backgroundVisibilityLabelEs =
    control.backgroundVisibility === 'automatic'
      ? `Automático (${defaultBgMeta?.label ?? 'Moderada'})`
      : bgOpt.label;

  const positionOpt =
    FRAMING_SUBJECT_POSITION_OPTIONS.find((o) => o.id === control.subjectPosition) ??
    FRAMING_SUBJECT_POSITION_OPTIONS[0];
  const headroomOpt =
    FRAMING_HEADROOM_OPTIONS.find((o) => o.id === control.headroom) ??
    FRAMING_HEADROOM_OPTIONS[0];
  const negativeSpaceOpt =
    FRAMING_NEGATIVE_SPACE_OPTIONS.find((o) => o.id === control.negativeSpace) ??
    FRAMING_NEGATIVE_SPACE_OPTIONS[0];

  // Subject-appropriate framing terminology adaptation (APE 1.3.0)
  const subjectSignal = `${scene.charactersInvolved || ''} ${scene.subjectAction || ''} ${scene.narrativeDescription || ''} ${project?.visualDna?.characterDesign || ''}`;
  const manualCat =
    scene.subjectClassification?.mode === 'manual'
      ? scene.subjectClassification.primaryCategory
      : undefined;

  const isHumanoidRobot =
    manualCat === 'humanoid_robot' ||
    (contextMode === 'character' &&
      manualCat !== 'human' &&
      HUMANOID_ROBOT_FRAMING_PATTERN.test(subjectSignal));

  const isExplicitHuman =
    manualCat === 'human' ||
    (!isHumanoidRobot &&
      /\b(person|persona|human|humano|humana|man|woman|hombre|mujer|child|ni[nñ]o|ni[nñ]a|boy|girl|inhabitant|habitante|guardian|guardi[aá]n|warrior|guerrero|guerrera|soldier|soldado|pilot|piloto|explorer|detective|astronaut|elder|monk|priest|scientist|traveler|actor|actress)\b/i.test(
        scene.charactersInvolved || ''
      ));

  const isNonHumanoidAnimal =
    manualCat === 'animal' ||
    (contextMode === 'character' &&
      !isHumanoidRobot &&
      !isExplicitHuman &&
      NON_HUMANOID_ANIMAL_SUBJECT_PATTERN.test(subjectSignal));

  const isAbstractSubject =
    manualCat === 'abstract_subject' ||
    (contextMode === 'environment_architecture' &&
      ABSTRACT_SUBJECT_FRAMING_PATTERN.test(
        `${scene.name || ''} ${scene.narrativeDescription || ''} ${scene.composition || ''} ${project?.visualDna?.artisticStyle || ''}`
      ));

  const hasHumanoidCharacterCues =
    isExplicitHuman ||
    isHumanoidRobot ||
    manualCat === 'fictional_creature' ||
    /\b(female|male|figure|masked|mask|robe|hood|portrait|silhouette|hero|villain|knight|mage|wizard|priestess|villager|artisan|merchant|monk|worker|courier|automaton|android|robot|unit[\s-]?\d+|character|personaje|figura|silueta|rostro|m[aá]scara|t[uú]nica|capucha|alien|creature|criatura|turning\s+head|head\s+tilted|shoulders?|hands?|standing\s+still|seated)\b/i.test(
      subjectSignal
    );

  const isUnclassifiedNonHumanoid =
    contextMode === 'character' &&
    !hasHumanoidCharacterCues &&
    !isNonHumanoidAnimal &&
    !isAbstractSubject &&
    Boolean(scene.charactersInvolved?.trim());

  let effectiveBoundariesEn = tpl.boundariesEn;
  let effectiveVisibleRegionsEn = tpl.visibleRegionsEn;
  let effectiveExcludedRegionsEn = tpl.excludedRegionsEn;
  let effectiveNegativeFramingEn = tpl.negativeFramingEn;
  let effectiveScaleEn = resolvedScaleEn;

  if (isUnclassifiedNonHumanoid) {
    if (control.subjectScale === 'automatic' && explicitPct === null && scaleMode !== 'unspecified') {
      effectiveScaleEn =
        shotMeta.id === 'close_up' || shotMeta.id === 'extreme_close_up'
          ? 'Large (focal subject commands ~65–80% of vertical frame height).'
          : shotMeta.id === 'wide_shot' || shotMeta.id === 'extreme_wide'
            ? 'Small (focal subject integrated cleanly within the broader setting).'
            : 'Medium (focal subject commands ~45–60% of vertical frame height).';
    }
    if (shotMeta.id === 'extreme_close_up') {
      effectiveBoundariesEn =
        'Ultra-tight macro crop isolating a single tactile surface or focal detail of the subject.';
      effectiveVisibleRegionsEn = 'Targeted focal detail and immediate surface texture only.';
      effectiveExcludedRegionsEn = 'Entire subject silhouette and distant surrounding background.';
      effectiveNegativeFramingEn = 'No full subject reveal, no wide environmental pull-back.';
    } else if (shotMeta.id === 'close_up') {
      effectiveBoundariesEn =
        'Tight close-up framing centering tightly on the focal subject so it dominates the frame with minimal surrounding margin.';
      effectiveVisibleRegionsEn = 'Primary focal subject and its immediate contact surface.';
      effectiveExcludedRegionsEn = 'Distant background expanses and unrelated foreground clutter.';
      effectiveNegativeFramingEn = 'No distant wide pull-back, no unrelated framing clutter.';
    } else if (shotMeta.id === 'medium_close_up' || shotMeta.id === 'medium_shot') {
      effectiveBoundariesEn =
        'Balanced medium framing capturing the focal subject clearly at mid-distance with modest margin around it and immediate surrounding context legible.';
      effectiveVisibleRegionsEn =
        'Complete focal subject, its immediate resting/contact surface, and nearby contextual space.';
      effectiveExcludedRegionsEn =
        'Distant wide establishing view or ultra-tight macro crop cutting off the subject.';
      effectiveNegativeFramingEn =
        'No distant wide pull-back, no overly tight macro crop cutting off the primary subject.';
    } else if (shotMeta.id === 'medium_wide' || shotMeta.id === 'full_shot') {
      effectiveBoundariesEn =
        'Full contextual framing showing the entire focal subject cleanly within its immediate environment.';
      effectiveVisibleRegionsEn = 'Complete subject and surrounding environmental context.';
      effectiveExcludedRegionsEn = 'Tight partial cropping of the focal subject.';
      effectiveNegativeFramingEn = 'No tight close-up crop cutting off the primary subject.';
    }
  } else if (isHumanoidRobot) {
    if (shotMeta.id === 'extreme_close_up') {
      effectiveBoundariesEn =
        'Ultra-tight close-up crop locked strictly around a single isolated mechanical detail, optic sensor unit, or weathered faceplate surface.';
      effectiveVisibleRegionsEn =
        'Only the targeted optic housing, faceplate seam, or mechanical surface detail.';
      effectiveExcludedRegionsEn =
        'Complete head unit, articulated shoulders, torso chassis, arms, and surrounding environment.';
      effectiveNegativeFramingEn =
        'No complete head unit, no shoulders, no torso chassis, no wide environmental reveal.';
    } else if (shotMeta.id === 'close_up') {
      effectiveBoundariesEn =
        'Tight close-up crop: top frame edge sits just above the robotic head unit and bottom frame edge intersects immediately below the articulated upper shoulders.';
      effectiveVisibleRegionsEn =
        'Robotic head/optic unit, neck assembly, and articulated upper shoulders only.';
      effectiveExcludedRegionsEn =
        'Lower torso chassis, waist, lower limbs, and expansive scenery remain outside the visible frame.';
      effectiveNegativeFramingEn =
        'Keep lower torso chassis and lower limbs outside the bottom frame edge; no full-body framing, no wide pull-back.';
    } else if (shotMeta.id === 'medium_close_up') {
      effectiveBoundariesEn =
        'Upper-chassis crop: disciplined headroom above the robotic head unit with the bottom frame edge intersecting cleanly across the upper chest plate.';
      effectiveVisibleRegionsEn =
        'Robotic head/optic unit, articulated shoulders, upper arms, and upper torso chassis.';
      effectiveExcludedRegionsEn =
        'Waist assembly, lower chassis, and lower limbs remain outside the bottom frame edge.';
      effectiveNegativeFramingEn =
        'Keep waist assembly and lower chassis outside the visible frame; no full-body view, no wide pull-back.';
    } else if (shotMeta.id === 'medium_shot') {
      effectiveBoundariesEn =
        'Mid-chassis crop: modest headroom above the robotic head unit with the bottom frame edge intersecting cleanly at the waist/mid-torso assembly; lower chassis remains outside the visible frame.';
      effectiveVisibleRegionsEn =
        'Robotic head/optic unit, articulated shoulders, upper torso chassis, mechanical arms, and manipulators down to waist level.';
      effectiveExcludedRegionsEn =
        'Lower chassis and articulated lower limbs below the waist remain outside the bottom frame edge.';
      effectiveNegativeFramingEn =
        'No full-body framing; keep lower chassis below the waist outside the bottom frame edge; no wide pull-back.';
    }
  } else if (isNonHumanoidAnimal) {
    if (shotMeta.id === 'close_up') {
      effectiveBoundariesEn =
        'Tight close-up crop focused tightly on the head, face, and upper neck/body of the subject.';
      effectiveVisibleRegionsEn = 'Head, facial features, gaze, neck, and upper body only.';
      effectiveExcludedRegionsEn =
        'Lower body, full limbs, full-body stance, and expansive scenery.';
      effectiveNegativeFramingEn = 'No lower body, no full-body framing, no wide pull-back.';
    } else if (shotMeta.id === 'extreme_close_up') {
      effectiveBoundariesEn =
        'Ultra-tight close-up crop isolating a single focal anatomical or tactile detail of the subject.';
      effectiveExcludedRegionsEn =
        'Lower body, full limbs, full-body stance, and expansive scenery.';
      effectiveNegativeFramingEn =
        'No full head, no full-body framing, no wide environmental reveal.';
    } else if (shotMeta.id === 'medium_shot') {
      effectiveBoundariesEn =
        'Mid-range natural framing capturing the head, neck, and primary upper body of the subject without showing full lower legs or distant landscape.';
      effectiveVisibleRegionsEn =
        'Head, gaze, upper body, and immediate natural contact surface.';
      effectiveExcludedRegionsEn =
        'Full lower limbs, distant horizon, or ultra-tight macro crop.';
      effectiveNegativeFramingEn =
        'No full-body distant pull-back, no microscopic detail-only crop.';
    }
  } else if (isAbstractSubject) {
    effectiveBoundariesEn =
      'Non-figurative compositional crop governed strictly by balanced visual planes, geometric rhythm, and surface density.';
    effectiveVisibleRegionsEn =
      'Abstract forms, tonal planes, pigment relationships, and surface textures across the frame.';
    effectiveExcludedRegionsEn = 'No figurative human anatomy, no literal architectural rooms.';
    effectiveNegativeFramingEn =
      'No unintended figurative subjects, no off-brief spatial framing.';
  }

  const lowerCropBoundary = (control.lowerCropBoundary ?? '').trim();

  return {
    shotSize: shotMeta.id,
    shotCode: shotMeta.shortCode,
    shotLabelEs: shotMeta.label,
    shotLabelEn: shotMeta.english,
    contextMode,
    contextLabelEs: CONTEXT_LABELS_ES[contextMode],
    enabled: control.enabled,
    subjectScaleId: control.subjectScale,
    subjectScalePercent: explicitPct,
    scaleMode,
    lowerCropBoundary,
    subjectPosition: control.subjectPosition ?? 'automatic',
    subjectPositionEn: positionOpt.englishDirective,
    headroom: control.headroom ?? 'automatic',
    headroomEn: headroomOpt.englishDirective,
    negativeSpace: control.negativeSpace ?? 'automatic',
    negativeSpaceEn: negativeSpaceOpt.englishDirective,
    subjectScaleLabelEs,
    subjectScaleEn: effectiveScaleEn,
    backgroundVisibilityId: control.backgroundVisibility,
    backgroundVisibilityLabelEs,
    backgroundVisibilityEn: resolvedBgEn,
    summaryEn: tpl.summaryEn,
    summaryEs: tpl.summaryEs,
    boundariesEn: effectiveBoundariesEn,
    boundariesEs: tpl.boundariesEs,
    visibleRegionsEn: effectiveVisibleRegionsEn,
    visibleRegionsEs: tpl.visibleRegionsEs,
    excludedRegionsEn: effectiveExcludedRegionsEn,
    excludedRegionsEs: tpl.excludedRegionsEs,
    negativeFramingEn: effectiveNegativeFramingEn,
    customInstructions: control.customInstructions.trim(),
  };
}

export const ADAPTIVE_PROMPT_MODE_OPTIONS: {
  id: AdaptivePromptMode;
  label: string;
  englishLabel: string;
  description: string;
}[] = [
  {
    id: 'reference_first',
    label: 'Reference First',
    englishLabel: 'Reference First',
    description:
      'Prioriza tus imágenes de referencia desde la primera línea y genera un prompt breve en lenguaje natural (~100–150 palabras), sin relleno repetitivo.',
  },
  {
    id: 'compact',
    label: 'Compacto',
    englishLabel: 'Compact',
    description: 'Máxima precisión cinematográfica, lenguaje directo y sin sobrecarga descriptiva.',
  },
  {
    id: 'balanced',
    label: 'Equilibrado',
    englishLabel: 'Balanced',
    description: 'Dirección de escena, ADN visual relevante y contexto ambiental balanceado (predeterminado).',
  },
  {
    id: 'full_dna',
    label: 'ADN completo',
    englishLabel: 'Full DNA',
    description: 'Incluye todo el ADN visual aplicable y contexto extendido del mundo, manteniendo control de conflictos.',
  },
];

export const GENERATIVE_MODEL_PROFILE_OPTIONS: {
  id: GenerativeModelProfileId;
  label: string;
  category: 'image' | 'video' | 'multimodal';
  summaryEs: string;
}[] = [
  {
    id: 'google_flow_nano_banana',
    label: 'Google Flow / Nano Banana',
    category: 'image',
    summaryEs: 'Estructura técnica por secciones con referencias numeradas en orden de carga.',
  },
  {
    id: 'google_flow_veo',
    label: 'Google Flow / Veo',
    category: 'video',
    summaryEs: 'Enfoque de encuadre inicial bloqueado, estabilidad óptica y continuidad temporal.',
  },
  {
    id: 'adobe_firefly',
    label: 'Adobe Firefly',
    category: 'image',
    summaryEs: 'Prosa fotográfica editorial limpia, materiales precisos y restricciones sobrias.',
  },
  {
    id: 'midjourney',
    label: 'Midjourney',
    category: 'image',
    summaryEs: 'Cláusulas visuales de alta densidad, composición directa y exclusiones limpias.',
  },
  {
    id: 'kling_ai',
    label: 'Kling AI',
    category: 'video',
    summaryEs: 'Jerarquía espacial clara, postura estable, cámara definida y coherencia física.',
  },
  {
    id: 'universal',
    label: 'Universal',
    category: 'multimodal',
    summaryEs: 'Formato cinematográfico portable compatible con cualquier generador moderno.',
  },
];

const VALID_APE_MODES = new Set<AdaptivePromptMode>([
  'reference_first',
  'compact',
  'balanced',
  'full_dna',
]);
const VALID_APE_PROFILES = new Set<GenerativeModelProfileId>(
  GENERATIVE_MODEL_PROFILE_OPTIONS.map((o) => o.id)
);
const VALID_CONFLICT_CHOICES = new Set<ConflictResolutionChoice>([
  'prefer_scene',
  'prefer_dna',
  'prefer_reference',
  'keep_both',
]);

export function createDefaultAdaptivePromptConfig(): AdaptivePromptConfig {
  return {
    modelProfile: 'google_flow_nano_banana',
    promptMode: 'balanced',
    selectiveVisualDna: true,
    compositionFirst: true,
    referenceIsolation: true,
    redundancyRemoval: true,
    conflictResolution: true,
  };
}

export function resolveAdaptivePromptConfig(scene: Scene): AdaptivePromptConfig {
  const stored = scene.adaptivePrompt;
  if (!stored || typeof stored !== 'object') {
    return createDefaultAdaptivePromptConfig();
  }
  let cleanResolutions: Record<string, ConflictResolutionChoice> | undefined;
  if (stored.conflictResolutions && typeof stored.conflictResolutions === 'object') {
    const cleaned: Record<string, ConflictResolutionChoice> = {};
    for (const [k, v] of Object.entries(stored.conflictResolutions)) {
      if (VALID_CONFLICT_CHOICES.has(v as ConflictResolutionChoice)) {
        cleaned[k] = v as ConflictResolutionChoice;
      }
    }
    if (Object.keys(cleaned).length > 0) {
      cleanResolutions = cleaned;
    }
  }
  return {
    modelProfile: VALID_APE_PROFILES.has(stored.modelProfile)
      ? stored.modelProfile
      : 'google_flow_nano_banana',
    promptMode: VALID_APE_MODES.has(stored.promptMode)
      ? stored.promptMode
      : 'balanced',
    selectiveVisualDna:
      typeof stored.selectiveVisualDna === 'boolean' ? stored.selectiveVisualDna : true,
    compositionFirst:
      typeof stored.compositionFirst === 'boolean' ? stored.compositionFirst : true,
    referenceIsolation:
      typeof stored.referenceIsolation === 'boolean' ? stored.referenceIsolation : true,
    redundancyRemoval:
      typeof stored.redundancyRemoval === 'boolean' ? stored.redundancyRemoval : true,
    conflictResolution:
      typeof stored.conflictResolution === 'boolean' ? stored.conflictResolution : true,
    ...(cleanResolutions ? { conflictResolutions: cleanResolutions } : {}),
  };
}

export const CAMERA_ANGLE_PRESETS: { label: string; english: string }[] = [
  { label: 'A la altura de los ojos', english: 'Eye-level camera angle' },
  { label: 'Contrapicado sutil', english: 'Subtle low-angle perspective looking slightly upward' },
  { label: 'Contrapicado pronunciado', english: 'Dramatic low-angle shot emphasizing vertical scale' },
  { label: 'Picado suave', english: 'Gentle high-angle perspective looking downward' },
  { label: 'Cenital (Top-down)', english: 'Overhead top-down bird’s-eye view' },
  { label: 'Sobre el hombro (OTS)', english: 'Over-the-shoulder perspective' },
  { label: 'Plano holandés leve', english: 'Slight Dutch tilt angle for subtle tension' },
];

export const FOCAL_LENGTH_PRESETS: { label: string; english: string }[] = [
  { label: '18mm Gran angular', english: '18mm ultra-wide lens' },
  { label: '24mm Angular clásico', english: '24mm wide-angle lens' },
  { label: '35mm Narrativo estándar', english: '35mm standard focal length' },
  { label: '50mm Perspectiva natural', english: '50mm standard focal length' },
  { label: '85mm Retrato cinematográfico', english: '85mm portrait focal length' },
  { label: '135mm Teleobjetivo compresión', english: '135mm telephoto lens with strong spatial compression' },
];

export const DEPTH_OF_FIELD_PRESETS: { label: string; english: string }[] = [
  { label: 'Muy reducida (f/1.4 — bokeh suave)', english: 'Very shallow depth of field (f/1.4), crisp subject focus with creamy background falloff' },
  { label: 'Reducida cinematográfica (f/2.0)', english: 'Shallow cinematic depth of field (f/2.0), subtle subject separation' },
  { label: 'Equilibrada (f/4.0)', english: 'Balanced medium depth of field (f/4.0), readable environment context' },
  { label: 'Profunda (f/8.0 — foco extendido)', english: 'Deep focus (f/8.0), foreground and distant architecture both legible' },
];

export const ASPECT_RATIO_OPTIONS: { id: AspectRatioId; label: string; note: string }[] = [
  { id: '9:16', label: '9:16 Vertical', note: 'YouTube Shorts (Predeterminado)' },
  { id: '16:9', label: '16:9 Panorámico', note: 'Cine / YouTube horizontal' },
  { id: '4:5', label: '4:5 Retrato', note: 'Formato editorial vertical' },
  { id: '1:1', label: '1:1 Cuadrado', note: 'Encuadre simétrico' },
  { id: '2.39:1', label: '2.39:1 Scope', note: 'Anamórfico panorámico' },
];

export const RESOLUTION_OPTIONS: ResolutionId[] = ['1K', '2K', '4K'];

export const CAMERA_MOVEMENT_OPTIONS: {
  id: CameraMovementId;
  label: string;
  category: string;
  english: string;
}[] = [
  { id: 'static', label: 'Cámara estática (Trípode)', category: 'Estática', english: 'Locked-off static tripod camera with zero unintended camera drift' },
  { id: 'dolly_in', label: 'Dolly In (Acercamiento)', category: 'Dolly', english: 'Slow, controlled forward dolly-in movement gliding smoothly toward the subject' },
  { id: 'dolly_out', label: 'Dolly Out (Alejamiento)', category: 'Dolly', english: 'Smooth backward dolly-out movement gradually revealing the surrounding environment' },
  { id: 'pan_left', label: 'Paneo a la izquierda', category: 'Pan / Tilt', english: 'Measured horizontal pan from right to left at constant angular velocity' },
  { id: 'pan_right', label: 'Paneo a la derecha', category: 'Pan / Tilt', english: 'Measured horizontal pan from left to right at constant angular velocity' },
  { id: 'tilt_up', label: 'Tilt ascendente', category: 'Pan / Tilt', english: 'Smooth upward vertical tilt revealing vertical height and sky architecture' },
  { id: 'tilt_down', label: 'Tilt descendente', category: 'Pan / Tilt', english: 'Smooth downward vertical tilt descending toward foreground action' },
  { id: 'tracking', label: 'Plano de seguimiento (Tracking)', category: 'Tracking', english: 'Fluid lateral tracking shot maintaining constant distance with the moving subject' },
  { id: 'crane_up', label: 'Movimiento de grúa ascendente', category: 'Grúa', english: 'Elevated crane-up motion smoothly rising above the scene while keeping horizon level' },
  { id: 'crane_down', label: 'Movimiento de grúa descendente', category: 'Grúa', english: 'Controlled crane-down descent lowering gracefully into the scene' },
  { id: 'orbit', label: 'Órbita alrededor del sujeto (Orbit)', category: 'Órbita', english: 'Dynamic stabilized orbital gimbal arc circling smoothly around the stationary focal subject with dramatic 3D parallax' },
];

export const ANIMATION_INTENSITY_OPTIONS: {
  id: AnimationIntensityId;
  label: string;
  description: string;
  english: string;
}[] = [
  { id: 'subtle', label: 'Sutil', description: 'Micro-movimientos contenidos y ritmo contemplativo.', english: 'Subtle, restrained motion intensity with meditative cinematic pacing' },
  { id: 'moderate', label: 'Moderada', description: 'Movimiento natural fluido y equilibrado.', english: 'Moderate, natural cinematic motion intensity with steady realistic physics' },
  { id: 'dynamic', label: 'Dinámica', description: 'Acción marcada con claridad espacial sin caos.', english: 'Dynamic yet physically grounded motion intensity with crisp subject legibility' },
];

export const CONTINUITY_CRITERIA: {
  key: ContinuityCriterionKey;
  label: string;
  description: string;
}[] = [
  { key: 'character', label: 'Consistencia de personajes', description: 'Rostro, proporciones, peinado, edad y vestuario coinciden con las referencias.' },
  { key: 'architecture', label: 'Consistencia arquitectónica', description: 'Volúmenes, materiales constructivos y lenguaje espacial respetan el mundo definido.' },
  { key: 'color', label: 'Consistencia de color', description: 'La paleta cromática y el etalonaje se alinean con los valores HEX y la referencia maestra.' },
  { key: 'lighting', label: 'Consistencia de iluminación', description: 'Dirección, temperatura, suavidad de sombras e intensidad lumínica son coherentes.' },
  { key: 'material', label: 'Consistencia de materiales', description: 'Texturas, reflejos, desgaste y acabado táctil mantienen unidad física.' },
  { key: 'atmosphere', label: 'Consistencia atmosférica', description: 'Densidad de niebla, profundidad aérea y clima visual concuerdan entre planos.' },
  { key: 'photographic', label: 'Consistencia fotográfica', description: 'Grano fílmico, carácter óptico, nitidez y respuesta tonal lucen del mismo rodaje.' },
];

export const MODEL_CAPABILITIES: ModelCapabilitySpec[] = [
  {
    id: 'nano-banana-pro',
    name: 'Nano Banana Pro',
    vendor: 'Imagen / Generación de fotogramas',
    category: 'image',
    supportsSeed: false,
    supportedAspectRatios: ['9:16', '16:9', '4:5', '1:1', '2.39:1'],
    supportedResolutions: ['1K', '2K', '4K'],
    statusLabel: 'Modo plantilla local (API preparada)',
    notes: 'El campo Seed permanece deshabilitado hasta que Nano Banana Pro incorpore soporte oficial de semilla determinista.',
  },
  {
    id: 'google-flow-veo',
    name: 'Google Flow / Veo',
    vendor: 'Video / Dirección de animación',
    category: 'video',
    supportsSeed: false,
    supportedAspectRatios: ['9:16', '16:9'],
    supportedResolutions: ['1K', '2K', '4K'],
    statusLabel: 'Modo plantilla local (API preparada)',
    notes: 'Prompts estructurados en inglés optimizados para estabilidad temporal, identidad y física realista.',
  },
];

export interface VisualDnaPreset {
  id: string;
  name: string;
  summary: string;
  dna: VisualDna;
}

export const WASHED_MASTER_PALETTE_AND_LIGHTING: Pick<
  VisualDna,
  | 'colorPalette'
  | 'colorGrading'
  | 'saturationAndContrast'
  | 'lightingDirectionIntensity'
  | 'atmosphericDensity'
> = {
  colorPalette: [
    { id: 'w1', name: 'Crema blanqueada', hex: '#F1E8D8', usage: 'Arena iluminada y altas luces' },
    { id: 'w2', name: 'Azul empolvado', hex: '#B6CED8', usage: 'Cielo lavado y perspectiva aérea' },
    { id: 'w3', name: 'Pizarra fría lavada', hex: '#7E939E', usage: 'Sombras levantadas sin negros empastados' },
    { id: 'w4', name: 'Coral terracota lavado', hex: '#D99B7A', usage: 'Acentos textiles y señalización' },
    { id: 'w5', name: 'Salvia empolvada', hex: '#9CA695', usage: 'Blindajes, vehículos y detalles metálicos' },
    { id: 'w6', name: 'Bruma durazno arena', hex: '#E8CCB2', usage: 'Horizonte y polvo atmosférico' },
  ],
  colorGrading:
    'Sun-bleached washed-out pastel palette, chalky cream and pale alabaster highlights, airy powder-blue sky, lifted cool blue-slate shadows, muted dusty coral and sage-grey accents, zero crushed blacks',
  saturationAndContrast:
    'Low saturation, sun-bleached high-key tonal range with lifted milky slate shadows and soft pastel contrast',
  lightingDirectionIntensity:
    'High-key sun-bleached desert daylight, lifted cool blue-slate shadows with no crushed blacks, soft diffuse sky fill',
  atmosphericDensity:
    'Soft dusty peach-cream horizon haze and luminous pale powder-blue aerial perspective washing distant megastructures',
};

export function createWashedMasterReference(uploadedAt = Date.now()): VisualReference {
  return {
    id: 'ref_master_washed_16_9',
    category: 'master',
    role: 'aesthetic',
    name: 'Imagen Madre 16:9 — Referencia principal (Color lavado)',
    description:
      'Referencia maestra 16:9 en línea clara con color lavado por el sol: cielo azul empolvado, arena crema blanqueada, sombras azul-pizarra levantadas y bruma pastel.',
    priority: 5,
    dataUrl: '/assets/master_ref_washed.jpg',
    fileName: 'imagen_madre_16_9_color_lavado.jpg',
    mimeType: 'image/jpeg',
    uploadedAt,
    width: 1376,
    height: 768,
    sourceFramingTag: 'extreme_wide',
  };
}

export function createSecondaryCharacterReference(uploadedAt = Date.now()): VisualReference {
  return {
    id: 'ref_char_secondary_clean_9_16',
    category: 'characters',
    role: 'character',
    name: 'Personaje secundario — Traje de exploración (Fondo limpio)',
    description:
      'Referencia aislada 9:16 de cuerpo entero en línea clara lavada: casco cerrado crema liso sin rostro visible, traje acolchado naranja/ocre desgastado, arnés táctico con hebillas y bolsas, rodilleras, guantes y botas de exploración sobre fondo neutro limpio.',
    priority: 4,
    dataUrl: '/assets/secondary_char_clean_v2.jpg',
    fileName: 'personaje_secundario_fondo_limpio_9_16.jpg',
    mimeType: 'image/jpeg',
    uploadedAt,
    width: 1530,
    height: 2720,
    sourceFramingTag: 'full_body',
  };
}

export function createRoboticDogReference(uploadedAt = Date.now()): VisualReference {
  return {
    id: 'ref_robotic_dog_clean',
    category: 'characters',
    role: 'character',
    name: 'Perro robótico — Compañero mecánico (Fondo limpio)',
    description:
      'Referencia aislada de cuerpo entero del perro robótico de la imagen madre en línea clara con color vivo equilibrado: carcasa ocre arena cálido con acentos terracota suave, articulaciones mecánicas acero azul-pizarra, remaches cobre y línea grafito nítida sobre fondo neutro limpio.',
    priority: 4,
    dataUrl: '/assets/robotic_dog_ref_9_16.jpg',
    fileName: 'perro_robotico_9_16_fondo_limpio.jpg',
    mimeType: 'image/jpeg',
    uploadedAt,
    width: 768,
    height: 1376,
    sourceFramingTag: 'full_body',
  };
}

export function createRoboticTitanReference(uploadedAt = Date.now()): VisualReference {
  return {
    id: 'ref_robotic_titan_clean_9_16',
    category: 'characters',
    role: 'character',
    name: 'Titán robótico — Coloso mecánico (Escala humana 9:16)',
    description:
      'Referencia aislada 9:16 de cuerpo entero del titán robótico en línea clara lavada con una figura humana diminuta a sus pies como referencia de escala gigantesca: blindaje crema-salvia desgastado con acentos ocre/óxido, sensores ámbar, cables hidráulicos, faldón ceremonial terracota y fondo neutro limpio.',
    priority: 5,
    dataUrl: '/assets/robotic_titan_ref_scale_9_16.jpg',
    fileName: 'titan_robotico_escala_9_16.jpg',
    mimeType: 'image/jpeg',
    uploadedAt,
    width: 768,
    height: 1376,
    sourceFramingTag: 'full_body',
  };
}

export function createBiomechanicalTitanReference(uploadedAt = Date.now()): VisualReference {
  return {
    id: 'ref_biomech_titan_clean_9_16',
    category: 'characters',
    role: 'character',
    name: 'Titán biomecánico — Coloso asimétrico (Escala humana 9:16)',
    description:
      'Referencia aislada 9:16 de cuerpo entero del titán orgánico-biomecánico en línea clara lavada con una figura humana diminuta a sus pies como referencia de escala monumental: rostro anciano pálido con capucha crema rasgada e implante ocular/mandibular de bronce oxidado, cuatro brazos asimétricos (dos brazos derechos orgánicos pálidos con aros de bronce y dos brazos izquierdos mecánicos articulados de bronce/cobre con pinza), caja torácica biomecánica expuesta, taparrabos terracota lavado y piernas mecánicas articuladas sobre fondo neutro limpio.',
    priority: 5,
    dataUrl: '/assets/biomech_titan_ref_scale_9_16.jpg',
    fileName: 'titan_biomecanico_escala_9_16.jpg',
    mimeType: 'image/jpeg',
    uploadedAt,
    width: 1530,
    height: 2720,
    sourceFramingTag: 'full_body',
  };
}

export function createBrutalistOutpostArchReference(uploadedAt = Date.now()): VisualReference {
  return {
    id: 'ref_arch_brutalist_outpost_9_16',
    category: 'architecture',
    role: 'architecture',
    name: 'Arquitectura — Puesto brutalista en acantilado (9:16)',
    description:
      'Referencia arquitectónica exterior 9:16 en línea clara y color lavado solar: puesto industrial brutalista de hormigón crema y acero salvia desgastado anclado en acantilado rocoso del desierto, con plataforma en voladizo sobre puntales metálicos, pasarelas elevadas, tuberías exteriores, antenas y toldos rasgados de tela terracota lavada bajo cielo azul empolvado. Usar como guía de lenguaje estructural, volúmenes, desgaste y escala exterior.',
    priority: 5,
    dataUrl: '/assets/arch_brutalist_outpost_9_16.jpg',
    fileName: 'arquitectura_puesto_brutalista_9_16.jpg',
    mimeType: 'image/jpeg',
    uploadedAt,
    width: 1530,
    height: 2720,
    sourceFramingTag: 'wide_shot',
  };
}

export function createNomadOutpostArchReference(uploadedAt = Date.now()): VisualReference {
  return {
    id: 'ref_arch_nomad_outpost_9_16',
    category: 'architecture',
    role: 'architecture',
    name: 'Arquitectura — Puesto nómada en duna (9:16)',
    description:
      'Referencia arquitectónica exterior 9:16 minimalista estilo Moebius en línea clara y color lavado solar: pequeño módulo habitacional mecánico salvia desgastado sobre esquíes apoyado en una duna arenosa con rocas y matorrales secos, cubierto por una lona crema remendada y rasgada tensada sobre postes delgados de madera, antena de radio esbelta hacia el cielo, terraza baja con una figura humana sentada dando escala íntima y 65% de cielo azul empolvado despejado con nubes suaves en el horizonte.',
    priority: 5,
    dataUrl: '/assets/arch_nomad_outpost_9_16.jpg',
    fileName: 'arquitectura_puesto_nomada_duna_9_16.jpg',
    mimeType: 'image/jpeg',
    uploadedAt,
    width: 1530,
    height: 2720,
    sourceFramingTag: 'wide_shot',
  };
}

export function createHumanoidRobotExtraReference(uploadedAt = Date.now()): VisualReference {
  return {
    id: 'ref_humanoid_robot_extra_9_16',
    category: 'characters',
    role: 'character',
    name: 'Personaje extra — Robot humanoide nómada (9:16)',
    description:
      'Referencia aislada 9:16 de cuerpo completo en línea clara y color lavado solar para personaje extra robot humanoide de escala humana: chasis esbelto en placas crema y verde salvia con óxido suave, cabeza mecánica con visor horizontal y óptica lateral más antena pequeña, cuello y articulaciones mecánicas expuestas, bufanda y túnica rasgada terracota lavada, arnés cruzado con cilindro metálico y bolsas de cinturón, vendajes desgastados en antebrazos y fondo neutro limpio.',
    priority: 4,
    dataUrl: '/assets/humanoid_robot_extra_ref_9_16.jpg',
    fileName: 'personaje_extra_robot_humanoide_9_16.jpg',
    mimeType: 'image/jpeg',
    uploadedAt,
    width: 1530,
    height: 2720,
    sourceFramingTag: 'full_body',
  };
}

export function createRidgeRelayPodArchReference(uploadedAt = Date.now()): VisualReference {
  return {
    id: 'ref_arch_ridge_relay_pod_9_16',
    category: 'architecture',
    role: 'architecture',
    name: 'Arquitectura — Módulo de relevo con toldo en risco (9:16)',
    description:
      'Referencia arquitectónica exterior 9:16 en línea clara y color lavado solar: vista cercana 3/4 en contrapicado de un módulo técnico redondeado crema-salvia desgastado con franja terracota lavada, montado sobre pedestales de concreto y estructura metálica con tuberías y escalera en un risco rocoso con hierba seca, cubierto por un toldo de lona rasgada con varillas radiales tipo sombrilla bajo cielo azul empolvado despejado.',
    priority: 5,
    dataUrl: '/assets/arch_ridge_relay_pod_9_16.jpg',
    fileName: 'arquitectura_modulo_relevo_risco_9_16.jpg',
    mimeType: 'image/jpeg',
    uploadedAt,
    width: 1530,
    height: 2720,
    sourceFramingTag: 'medium_shot',
  };
}

export function createDesertSettlementArchReference(uploadedAt = Date.now()): VisualReference {
  return {
    id: 'ref_arch_desert_settlement_9_16',
    category: 'architecture',
    role: 'architecture',
    name: 'Arquitectura — Asentamiento modular del desierto (9:16)',
    description:
      'Referencia arquitectónica panorámica 9:16 en línea clara y color lavado solar: asentamiento modular habitado en el desierto con edificaciones cúbicas de concreto y estuco crema desgastado, toldos de lona terracota y salvia, ropa tendida, tanques de agua metálicos azul-pizarra en azoteas, antena parabólica, paneles solares, tuberías externas y torres industriales solitarias sobre dunas distantes bajo un amplio cielo azul empolvado despejado.',
    priority: 5,
    dataUrl: '/assets/arch_desert_settlement_9_16.jpg',
    fileName: 'arquitectura_asentamiento_desierto_9_16.jpg',
    mimeType: 'image/jpeg',
    uploadedAt,
    width: 1530,
    height: 2720,
    sourceFramingTag: 'wide_shot',
  };
}

export function createSkullCityArchReference(uploadedAt = Date.now()): VisualReference {
  return {
    id: 'ref_arch_skull_city_megastructure_9_16',
    category: 'architecture',
    role: 'architecture',
    name: 'Arquitectura — Ciudad sobre cráneo titánico en las nubes (9:16)',
    description:
      'Referencia arquitectónica monumental 9:16 en línea clara y color lavado solar: cráneo titánico antiguo y agrietado emergiendo de un mar de nubes densas, con una metrópolis desértica y brutalista de edificios crema y torres monolíticas construida sobre su corona abierta, atravesada por una avenida central simétrica bajo cielo azul pálido despejado.',
    priority: 5,
    dataUrl: '/assets/arch_skull_city_megastructure_9_16.jpg',
    fileName: 'arquitectura_ciudad_craneo_titanico_9_16.jpg',
    mimeType: 'image/jpeg',
    uploadedAt,
    width: 1530,
    height: 2720,
    sourceFramingTag: 'wide_shot',
  };
}

export function createDesertModularStationArchReference(uploadedAt = Date.now()): VisualReference {
  return {
    id: 'ref_arch_desert_modular_station_9_16',
    category: 'architecture',
    role: 'architecture',
    name: 'Arquitectura — Estación modular elevada en el desierto (9:16)',
    description:
      'Referencia arquitectónica exterior 9:16 en línea clara y color lavado solar: estación de relevo modular de dos niveles en placas crema y salvia desgastadas elevada sobre pilares metálicos robustos, cubierta por un toldo de lona terracota y crema rasgada sobre postes de madera, con cajas de suministros, estanterías, tuberías y antenas esbeltas sobre dunas arenosas bajo cielo azul empolvado despejado.',
    priority: 5,
    dataUrl: '/assets/arch_desert_modular_station_9_16.jpg',
    fileName: 'arquitectura_estacion_modular_desierto_9_16.jpg',
    mimeType: 'image/jpeg',
    uploadedAt,
    width: 1530,
    height: 2720,
    sourceFramingTag: 'wide_shot',
  };
}

export function createRobotHandSettlementArchReference(uploadedAt = Date.now()): VisualReference {
  return {
    id: 'ref_arch_robot_hand_settlement_9_16',
    category: 'architecture',
    role: 'architecture',
    name: 'Arquitectura — Mano gigante de robot habitada en el desierto (9:16)',
    description:
      'Referencia arquitectónica de reliquia habitada 9:16 en línea clara y color lavado solar: colosal mano robótica articulada de cinco dedos en placas crema y metal pizarra desgastado emergiendo verticalmente de la arena del desierto, transformada en asentamiento nómada con lonas terracota y crema tensadas entre los dedos, pasarelas de madera, viviendas improvisadas en la palma y campamento con tiendas, figuras y vehículo todoterreno en la base.',
    priority: 5,
    dataUrl: '/assets/arch_robot_hand_settlement_9_16.jpg',
    fileName: 'arquitectura_mano_robot_habitada_9_16.jpg',
    mimeType: 'image/jpeg',
    uploadedAt,
    width: 1530,
    height: 2720,
    sourceFramingTag: 'wide_shot',
  };
}

export function createWheelMonolithFortressArchReference(uploadedAt = Date.now()): VisualReference {
  return {
    id: 'ref_arch_wheel_monolith_fortress_9_16',
    category: 'architecture',
    role: 'architecture',
    name: 'Arquitectura — Fortaleza de monolitos y rueda mecánica (9:16)',
    description:
      'Referencia arquitectónica monumental 9:16 en línea clara y color lavado solar: fortaleza desértica de torres gemelas monolíticas de piedra y concreto crema agrietado con un enorme relieve de rueda mecánica incrustado, coronadas por pabellones de tejado curvo tradicional, grúas industriales, tuberías exteriores, puente de acceso y muralla perimetral baja sobre dunas de arena.',
    priority: 5,
    dataUrl: '/assets/arch_wheel_monolith_fortress_9_16.jpg',
    fileName: 'arquitectura_fortaleza_monolitos_rueda_9_16.jpg',
    mimeType: 'image/jpeg',
    uploadedAt,
    width: 1530,
    height: 2720,
    sourceFramingTag: 'wide_shot',
  };
}

export function createSuspendedMegablockArchReference(uploadedAt = Date.now()): VisualReference {
  return {
    id: 'ref_arch_suspended_megablock_bridge_9_16',
    category: 'architecture',
    role: 'architecture',
    name: 'Arquitectura — Megabloque suspendido con puente de celosía (9:16)',
    description:
      'Referencia arquitectónica industrial monumental 9:16 en línea clara y color lavado solar: enorme megabloque vertical de concreto y metal crema desgastado con señalética pintada en terracota deslavada y densa maquinaria con tuberías y cables colgando sobre el desierto, conectado en altura por un puente de celosía metálica y abajo por una pasarela colgante de tablones de madera con viajeros encapuchados que marcan escala colosal.',
    priority: 5,
    dataUrl: '/assets/arch_suspended_megablock_bridge_9_16.jpg',
    fileName: 'arquitectura_megabloque_puente_celosia_9_16.jpg',
    mimeType: 'image/jpeg',
    uploadedAt,
    width: 1530,
    height: 2720,
    sourceFramingTag: 'wide_shot',
  };
}

export function createMechanicalShaftOculusInteriorReference(
  uploadedAt = Date.now()
): VisualReference {
  return {
    id: 'ref_int_mechanical_shaft_oculus_9_16',
    category: 'interiors',
    role: 'architecture',
    name: 'Interior — Pozo mecánico circular en contrapicado (9:16)',
    description:
      'Referencia de decorado interior 9:16 en línea clara y color lavado solar: contrapicado extremo desde un tejado de tejas terracota desgastadas mirando hacia lo alto de un colosal pozo mecánico circular en azul pizarra oscuro revestido de tuberías, compuertas y maquinaria industrial, flanqueado por fachadas desgastadas color crema que se abren a un óculo luminoso de cielo pálido.',
    priority: 5,
    dataUrl: '/assets/int_mechanical_shaft_oculus_9_16.jpg',
    fileName: 'interior_pozo_mecanico_oculo_9_16.jpg',
    mimeType: 'image/jpeg',
    uploadedAt,
    width: 1530,
    height: 2720,
    sourceFramingTag: 'wide_shot',
  };
}

export function createTentedNomadBazaarInteriorReference(
  uploadedAt = Date.now()
): VisualReference {
  return {
    id: 'ref_int_tented_nomad_bazaar_9_16',
    category: 'interiors',
    role: 'architecture',
    name: 'Interior — Mercado nómada bajo lonas del desierto (9:16)',
    description:
      'Referencia de decorado interior 9:16 en línea clara y color lavado solar: bazar desértico en picado techado por grandes lonas crema raídas y estandarte naranja colgante, con figuras encapuchadas recorriendo puestos rebosantes de melones verdes, frutas y verduras, cascos y piezas robóticas recuperadas sobre una lona baja, barandilla metálica, vasijas de latón y tubería industrial en primer plano.',
    priority: 5,
    dataUrl: '/assets/int_tented_nomad_bazaar_9_16.jpg',
    fileName: 'interior_mercado_nomada_lonas_9_16.jpg',
    mimeType: 'image/jpeg',
    uploadedAt,
    width: 1530,
    height: 2720,
    sourceFramingTag: 'wide_shot',
  };
}

export function createCircularCushionLoungeInteriorReference(
  uploadedAt = Date.now()
): VisualReference {
  return {
    id: 'ref_int_circular_cushion_lounge_9_16',
    category: 'interiors',
    role: 'architecture',
    name: 'Interior — Salón circular habitado con cojines y vista al desierto (9:16)',
    description:
      'Referencia de decorado interior 9:16 en línea clara y color lavado solar: salón circular hundido y vivido, tapizado con grandes cojines terracota y durazno parcheados, alfombras tejidas, mochilas, petates y una mesa baja blanca con servicio de té y mapa; núcleo mecánico cilíndrico suspendido del techo con cables, ventanal panorámico hacia cañones y poblado del desierto, protagonista descansando con una taza y perro robótico blanco dormido.',
    priority: 5,
    dataUrl: '/assets/int_circular_cushion_lounge_9_16.jpg',
    fileName: 'interior_salon_circular_cojines_9_16.jpg',
    mimeType: 'image/jpeg',
    uploadedAt,
    width: 1530,
    height: 2720,
    sourceFramingTag: 'wide_shot',
  };
}

export function createSkullCavernSanctuaryInteriorReference(
  uploadedAt = Date.now()
): VisualReference {
  return {
    id: 'ref_int_skull_cavern_sanctuary_9_16',
    category: 'interiors',
    role: 'architecture',
    name: 'Interior — Caverna rocosa con cráneos y santuario mecánico (9:16)',
    description:
      'Referencia de decorado interior 9:16 en línea clara y color lavado solar: cámara profunda dentro de una caverna natural de roca escarpada con estalactitas y mirador de piedra con barandillas y conductos metálicos; colosales cráneos antiguos montados sobre gruesos tubos mecánicos acanalados blancos flanquean el suelo arenoso por donde avanzan pequeños exploradores hacia un portal monolítico tecnológico con franja vertical iluminada al fondo.',
    priority: 5,
    dataUrl: '/assets/int_skull_cavern_sanctuary_9_16.jpg',
    fileName: 'interior_caverna_craneos_santuario_9_16.jpg',
    mimeType: 'image/jpeg',
    uploadedAt,
    width: 1530,
    height: 2720,
    sourceFramingTag: 'wide_shot',
  };
}

export function createSemicircularCraneHangarInteriorReference(
  uploadedAt = Date.now()
): VisualReference {
  return {
    id: 'ref_int_semicircular_crane_hangar_9_16',
    category: 'interiors',
    role: 'architecture',
    name: 'Interior — Hangar semicircular con grúa articulada y pasarelas (9:16)',
    description:
      'Referencia de decorado interior 9:16 en línea clara y color lavado solar: hangar monumental semicircular excavado en risco rocoso e inundado de luz diurna, con una colosal grúa articulada blanca sosteniendo el casco de una nave, puente curvo elevado, estandartes colgantes en terracota deslavada, consolas de control en varios niveles, escaleras con alfombra roja desgastada, cajas logísticas y técnicos trabajando.',
    priority: 5,
    dataUrl: '/assets/int_semicircular_crane_hangar_9_16.jpg',
    fileName: 'interior_hangar_semicircular_grua_9_16.jpg',
    mimeType: 'image/jpeg',
    uploadedAt,
    width: 1530,
    height: 2720,
    sourceFramingTag: 'wide_shot',
  };
}

export function buildAutoReferenceComment(ref: VisualReference, projectName?: string): string {
  const existing = (ref.description ?? '').trim();
  if (existing) return existing;

  const haystack = `${ref.name} ${ref.fileName}`.toLowerCase();
  const ratioLabel =
    ref.width && ref.height
      ? ref.width > ref.height * 1.35
        ? '16:9'
        : ref.height > ref.width * 1.35
          ? '9:16'
          : '1:1'
      : null;
  const formatPrefix = ratioLabel ? `Referencia ${ratioLabel}` : 'Referencia visual';
  const universeSuffix = projectName?.trim() ? ` del universo "${projectName.trim()}"` : '';

  if (ref.category === 'master') {
    return `${formatPrefix} maestra${universeSuffix}: tomar el estilo de trazo, dirección de iluminación, paleta cromática lavada y atmósfera general como ancla estética; no copiar literalmente el encuadre ni objetos puntuales.`;
  }

  if (ref.category === 'characters') {
    if (/(biomec|coloso|org[aá]nic)/i.test(haystack)) {
      return `${formatPrefix} de titán orgánico-biomecánico${universeSuffix}: conservar su anatomía híbrida de piel orgánica pálida fusionada con maquinaria industrial, implantes de bronce oxidado y escala monumental; ignorar cualquier fondo o elemento secundario.`;
    }
    if (/(robot|mecha|tit[aá]n)/i.test(haystack)) {
      return `${formatPrefix} de titán robótico / mecha${universeSuffix}: conservar silueta mecánica monumental, blindaje desgastado, articulaciones, cables y escala colosal; ignorar el fondo y elementos ajenos.`;
    }
    if (/(perro|dog|criatura|compa[ñn]ero|mascota)/i.test(haystack)) {
      return `${formatPrefix} de compañero / criatura no humana${universeSuffix}: conservar proporciones, silueta, articulaciones y acabados de superficie desgastados; aislar siempre sin fondo ni personajes extra.`;
    }
    if (/(casco|helmet|explorador|traje|secundari)/i.test(haystack)) {
      return `${formatPrefix} de personaje con equipamiento${universeSuffix}: conservar fielmente el casco/cabeza, silueta del traje, arnés, correas, proporciones y desgaste táctil sobre fondo neutro limpio; ignorar el fondo.`;
    }
    if (/(protagonist|mujer|female|chica|hombre|male|character|personaje)/i.test(haystack)) {
      return `${formatPrefix} de personaje${universeSuffix}: preservar rostro, proporciones de cuerpo completo, silueta, vestuario en capas, accesorios y línea clara con paleta del proyecto; ignorar el fondo y adaptar solo la pose a cada escena.`;
    }
    return `${formatPrefix} de personaje${universeSuffix}: conservar identidad visual, proporciones, silueta, vestuario y acabados táctiles adaptando la pose a cada escena; ignorar el fondo.`;
  }

  if (ref.category === 'architecture') {
    return `${formatPrefix} arquitectónica${universeSuffix}: extraer lenguaje estructural, escala monumental, volúmenes, materiales desgastados y época constructiva para diseñar espacios coherentes sin clonar fachadas exactas.`;
  }

  if (ref.category === 'interiors') {
    return `${formatPrefix} de interior y entorno${universeSuffix}: tomar distribución espacial, proporción de muros y techos, materiales interiores y entrada de luz manteniendo coherencia atmosférica sin copiar literalmente la composición.`;
  }

  if (ref.category === 'atmosphere') {
    return `${formatPrefix} de atmósfera e iluminación${universeSuffix}: tomar dirección e intensidad de luz, suavidad de sombras, bruma aérea y profundidad atmosférica; ignorar sujetos u objetos concretos de la imagen.`;
  }

  if (ref.category === 'color_palette') {
    return `${formatPrefix} de paleta y etalonaje${universeSuffix}: respetar la armonía cromática, contraste controlado, temperatura de luces y sombras levantadas del universo visual; ignorar formas o sujetos.`;
  }

  if (ref.category === 'materials') {
    return `${formatPrefix} de materiales y texturas${universeSuffix}: extraer acabado táctil, pátina, óxido, desgaste superficial y micro-texturas de metales, piedra o textiles sin copiar la composición.`;
  }

  if (ref.category === 'tech_props') {
    return `${formatPrefix} de tecnología / vehículo / prop${universeSuffix}: conservar diseño industrial, proporciones funcionales, juntas mecánicas y desgaste físico realista; ignorar el fondo.`;
  }

  if (ref.category === 'cinematography') {
    return `${formatPrefix} de estilo visual y tratamiento${universeSuffix}: tomar la calidad de línea/óptica, contraste tonal y textura general del acabado visual; ignorar el sujeto o encuadre literal.`;
  }

  if (ref.category === 'approved_scenes') {
    return `${formatPrefix} de continuidad${universeSuffix}: mantener coherencia directa de vestuario, iluminación, proporción y raccord con planos validados previos de la secuencia.`;
  }

  return `${formatPrefix} visual${universeSuffix}: usar como guía de composición, detalle o lenguaje estético respetando la paleta, línea y ADN visual del proyecto; ignorar elementos ajenos al encuadre.`;
}

export const DNA_STYLE_PRESETS: VisualDnaPreset[] = [
  {
    id: 'naturalist_35mm',
    name: 'Cine naturalista 35mm',
    summary: 'Realismo fotoquímico, luz motivada y texturas orgánicas.',
    dna: {
      artisticStyle: 'Naturalistic 35mm live-action cinema photography, tactile and grounded',
      visualGenre: 'Atmospheric dramatic realism',
      period: 'Timeless coastal late-20th-century vernacular',
      architecturalLanguage: 'Weathered mineral stonework, dark aged timber joinery, utilitarian maritime masonry with honest structural lines',
      characterDesign: 'Unretouched natural human features, lived-in heavy wool and waxed canvas outerwear, authentic posture and weathered details',
      environmentalDesign: 'Dramatic natural landscapes shaped by coastal weather, wet rock surfaces, organic mist and restrained horizon lines',
      materialsAndTextures: 'Damp basalt stone, salt-weathered lime plaster, oxidized brass hardware, heavy woven wool and matte waxed fabric',
      colorPalette: [
        { id: 'c1', name: 'Pizarra nocturna', hex: '#1E2A36', usage: 'Sombras y océano' },
        { id: 'c2', name: 'Niebla atlántica', hex: '#7A8C99', usage: 'Atmósfera y cielos' },
        { id: 'c3', name: 'Caliza erosionada', hex: '#C8C2B6', usage: 'Arquitectura principal' },
        { id: 'c4', name: 'Ámbar tungsteno', hex: '#E09A43', usage: 'Acento lumínico cálido' },
        { id: 'c5', name: 'Basalto húmedo', hex: '#14171A', usage: 'Negros profundos' },
      ],
      colorGrading: 'Muted slate-blue shadows, neutral overcast midtones, warm amber tungsten practical highlights with filmic roll-off',
      saturationAndContrast: 'Restrained natural saturation, gentle S-curve film contrast preserving shadow detail',
      lightingDirectionIntensity: 'Soft diffuse twilight sky fill balanced against motivated warm practical side lighting',
      atmosphericDensity: 'Medium coastal mist diffusing distant planes while keeping foreground crisp',
      filmGrain: 'Fine organic Kodak Vision3 500T 35mm film grain structure',
      photographicTreatment: 'Vintage Cooke anamorphic prime character, gentle edge falloff, subtle warm halation around practical lights',
      visualRestrictions: 'No overlaid text or watermarks, no plastic CGI sheen, no oversaturated neon colors, no artificial lens flares',
    },
  },
  {
    id: 'washed_desert_ligne_claire',
    name: 'Línea clara solar lavada (Desierto Sci-Fi)',
    summary: 'Paleta pastel blanqueada por el sol, cielo azul empolvado y sombras pizarra levantadas.',
    dna: {
      artisticStyle: 'Sun-bleached European ligne-claire sci-fi animation illustration with crisp fine slate-charcoal ink linework and washed pastel fills',
      visualGenre: 'Arid sci-fi epic and monumental worldbuilding',
      period: 'Post-industrial mythic sci-fi future',
      architecturalLanguage: 'Colossal sun-weathered stone monoliths, giant carved mechanical wheel reliefs, ancient temple eaves fused with heavy utilitarian sci-fi structures',
      characterDesign: 'Grounded nomadic cyborg silhouettes, weathered mechanical limbs, draped dusty fabrics, robotic companions and stoic tactical figures',
      environmentalDesign: 'Expansive bleached desert basins, wind-carved sand dunes, towering ancient mechs half-buried in sand and luminous pale horizons',
      materialsAndTextures: 'Chalky sun-bleached sandstone, matte faded painted armor plates, worn canvas cloth, dusty metal joints and fine ink hatching',
      colorPalette: WASHED_MASTER_PALETTE_AND_LIGHTING.colorPalette.map((s) => ({ ...s })),
      colorGrading: WASHED_MASTER_PALETTE_AND_LIGHTING.colorGrading,
      saturationAndContrast: WASHED_MASTER_PALETTE_AND_LIGHTING.saturationAndContrast,
      lightingDirectionIntensity: WASHED_MASTER_PALETTE_AND_LIGHTING.lightingDirectionIntensity,
      atmosphericDensity: WASHED_MASTER_PALETTE_AND_LIGHTING.atmosphericDensity,
      filmGrain: 'Ultra-subtle matte printed illustration paper tooth, clean and airy',
      photographicTreatment: 'Crisp fine ligne-claire contour discipline, painterly watercolor-like flat washes, strong pale aerial perspective',
      visualRestrictions: 'No oversaturated orange or brown shadows, no crushed pure blacks, no glossy 3D CGI plastic sheen, no overlaid text or UI',
    },
  },
  {
    id: 'painterly_gouache',
    name: 'Animación pictórica artesanal',
    summary: 'Pincelada visible en gouache, luz cálida y encanto ilustrado.',
    dna: {
      artisticStyle: 'Hand-painted gouache and watercolor theatrical animation frame with visible brush textures',
      visualGenre: 'Poetic illustrated fable',
      period: 'Pastoral early-20th-century storybook era',
      architecturalLanguage: 'Asymmetrical hand-crafted cottages, curved timber eaves, cobbled pathways and warm terracotta roofs',
      characterDesign: 'Expressive stylized silhouettes, soft hand-drawn contour lines, layered natural linen and knit garments',
      environmentalDesign: 'Lush terraced hillsides, drifting cumulus clouds, wildflower meadows and soft painterly depth layering',
      materialsAndTextures: 'Cold-press watercolor paper tooth, opaque matte gouache brushstrokes, dry-brush foliage highlights',
      colorPalette: [
        { id: 'p1', name: 'Azul celeste lavado', hex: '#6E9AB5', usage: 'Cielos y lejanías' },
        { id: 'p2', name: 'Ocre solar', hex: '#D99B4E', usage: 'Luz cálida y follaje' },
        { id: 'p3', name: 'Terracota suave', hex: '#B5634A', usage: 'Tejados y acentos' },
        { id: 'p4', name: 'Verde salvia', hex: '#5D7761', usage: 'Vegetación' },
        { id: 'p5', name: 'Tinta sepia', hex: '#2D2724', usage: 'Trazos y sombras' },
      ],
      colorGrading: 'Warm sunlit highlights with cool lavender-blue cast shadows and lifted paper-toned whites',
      saturationAndContrast: 'Balanced artisanal vibrancy, soft contrast without harsh digital blacks',
      lightingDirectionIntensity: 'Golden afternoon directional sunlight filtering gently through foliage and clouds',
      atmosphericDensity: 'Light sunlit haze separating midground hills from distant peaks',
      filmGrain: 'Subtle tactile paper fiber texture instead of photographic grain',
      photographicTreatment: 'Multi-plane animation camera feel with delicate foreground framing and painterly depth blur',
      visualRestrictions: 'No 3D glossy plastic shading, no photographic camera noise, no sharp vector gradients, no modern text',
    },
  },
  {
    id: 'editorial_minimal',
    name: 'Minimalismo arquitectónico editorial',
    summary: 'Geometría limpia, luz solar cenital y precisión escultórica.',
    dna: {
      artisticStyle: 'Medium-format editorial architectural cinema photography with disciplined geometric framing',
      visualGenre: 'Contemplative architectural study',
      period: 'Contemporary minimalist modernism',
      architecturalLanguage: 'Monolithic poured travertine concrete, cantilevered planes, recessed shadow gaps and serene courtyards',
      characterDesign: 'Minimalist tailored silhouettes in neutral monochrome wool and linen, calm deliberate posture',
      environmentalDesign: 'Quiet desert plateaus, still reflecting pools, crisp shadow geometry across open plazas',
      materialsAndTextures: 'Honed travertine, brushed warm aluminum, raw lime plaster, still dark water',
      colorPalette: [
        { id: 'e1', name: 'Travertino claro', hex: '#DDD5C7', usage: 'Muros principales' },
        { id: 'e2', name: 'Arena mineral', hex: '#A99C8A', usage: 'Tonos medios' },
        { id: 'e3', name: 'Sombra grafito', hex: '#242527', usage: 'Sombras arquitectónicas' },
        { id: 'e4', name: 'Cielo pálido', hex: '#C6D1D8', usage: 'Horizonte superior' },
        { id: 'e5', name: 'Bronce mate', hex: '#8A6D4B', usage: 'Detalles metálicos' },
      ],
      colorGrading: 'Clean neutral-warm tonal balance, crisp architectural whites and velvety charcoal shadows',
      saturationAndContrast: 'Low controlled saturation with crisp, sculptural sunlight-to-shadow contrast',
      lightingDirectionIntensity: 'Hard low-angle architectural sunlight casting sharp geometric diagonal shadows',
      atmosphericDensity: 'Crystal clear dry air with minimal haze',
      filmGrain: 'Ultra-fine medium-format film grain, virtually seamless',
      photographicTreatment: 'Tilt-shift rectilinear medium-format lens with zero vertical distortion and tack-sharp micro-contrast',
      visualRestrictions: 'No clutter, no visual distortion of vertical lines, no oversaturated skies, no text overlays',
    },
  },
  {
    id: 'historical_chiaroscuro',
    name: 'Claroscuro histórico pictórico',
    summary: 'Luz de vela, dramatismo barroco y riqueza material.',
    dna: {
      artisticStyle: 'Painterly historical cinema inspired by 17th-century chiaroscuro oil masterworks',
      visualGenre: 'Historical chamber drama',
      period: 'Late 17th-century European interior period',
      architecturalLanguage: 'Vaulted plaster rooms, leaded glass mullioned windows, dark oak paneling and stone hearths',
      characterDesign: 'Period-accurate tailored wool, starched linen collars, weathered leather and authentic historical grooming',
      environmentalDesign: 'Candlelit studies, quiet winter courtyards, parchment-filled libraries and misted cobblestones',
      materialsAndTextures: 'Aged walnut wood, beeswax candles, raw hand-spun linen, hammered pewter and patinated oil canvas',
      colorPalette: [
        { id: 'h1', name: 'Sombra umbra', hex: '#1B1512', usage: 'Fondos en penumbra' },
        { id: 'h2', name: 'Ocre vela', hex: '#D9933B', usage: 'Luz directa cálida' },
        { id: 'h3', name: 'Carmesí antiguo', hex: '#6E2823', usage: 'Acento textil' },
        { id: 'h4', name: 'Lino crudo', hex: '#D7CDBB', usage: 'Cuellos y reflejos' },
        { id: 'h5', name: 'Azul Prusia', hex: '#263847', usage: 'Luz fría de ventana' },
      ],
      colorGrading: 'Deep warm umber blacks, golden candlelit highlights, subtle cool north-window fill on edges',
      saturationAndContrast: 'High dramatic chiaroscuro contrast with rich muted jewel tones',
      lightingDirectionIntensity: 'Strong single-source directional window light or intimate flickering practical candlelight',
      atmosphericDensity: 'Subtle interior dust motes and light hearth haze catching directional shafts',
      filmGrain: 'Organic 35mm cinema grain with soft shadow texture',
      photographicTreatment: 'Fast vintage Zeiss Super Speed prime lenses with gentle spherical falloff and warm skin rendering',
      visualRestrictions: 'No modern objects or synthetic fabrics, no flat even studio lighting, no digital sharpening artifacts',
    },
  },
  {
    id: 'tech_vehicle_sony_hyperreal',
    name: 'Vehículos Hi-Tech × Sony (Hiperrealista)',
    summary: 'Prototipos experimentales retro-futuristas/Neo-Tokyo hiperrealistas en hangar blanco R&D de piso epóxico gris brillante fusionando autos/motos con hardware Sony.',
    dna: {
      artisticStyle: 'Hyper-realistic live-action automotive & industrial design editorial photography of an experimental Neo-Tokyo / cassette-futurism prototype vehicle, shot on real full-frame cinema camera with zero CGI gloss',
      visualGenre: 'Radical retro-futuristic hi-tech concept prototype & Sony industrial hardware fusion showcase',
      period: 'Alternate Neo-Tokyo / 1980s-to-future experimental Japanese industrial prototype era (Syd Mead / Akira engineering realism)',
      architecturalLanguage: 'Clean bright white industrial R&D workshop hangar completely empty of any other vehicles, featuring painted white steel columns, paneled white walls, overhead conduits and linear LED bay light strips, white steel service door with glowing green emergency exit sign, and completely open uncluttered white hangar bay walls in the background',
      characterDesign: '',
      environmentalDesign: 'Smooth semi-gloss light-gray sealed industrial epoxy hangar floor with crisp dark contact shadows, soft mirror-like reflections of the prototype and ceiling light strips, subtle real workshop scuffs, faint faded yellow floor safety line, and grounded floor power cables',
      materialsAndTextures: 'Bolted and riveted matte composite & weathered industrial metal fairing panels with subtle workshop scuffs, stenciled technical serial numbers, and machined metallic brand typography — combined with exposed raw CNC billet suspension linkages, braided hydraulic hoses, bundled avionics/power wiring harnesses, finned heat-sinks, carbon-ceramic discs, solid turbofan/airless/hubless wheels or vectored thrusters, and flush tactile Sony control hardware',
      colorPalette: [
        { id: 'tv1', name: 'Obsidiana / Grafito industrial', hex: '#1B1E23', usage: 'Chasis mecánico expuesto, cables trenzados y hardware CNC' },
        { id: 'tv2', name: 'Blanco taller R&D', hex: '#E6EAEF', usage: 'Paredes metálicas blancas, columnas y luz de bahía' },
        { id: 'tv3', name: 'Epoxi gris hangar', hex: '#A8B0BA', usage: 'Suelo epóxico gris semibrillante y reflejos' },
        { id: 'tv4', name: 'Cobre / Titanio mecanizado', hex: '#C68B59', usage: 'Rejillas acústicas, conectores, líneas hidráulicas y acentos' },
        { id: 'tv5', name: 'Coral / Rojo técnico prototipo', hex: '#C65336', usage: 'Paneles pintados con desgaste real y franjas de seguridad' },
      ],
      colorGrading: 'Crisp cool-neutral editorial R&D automotive photography grade (~5600K) with deep tactile matte blacks, bright clean white workshop walls, reflective light-gray epoxy floor, and accurate brushed-metal speculars',
      saturationAndContrast: 'Natural high micro-contrast with restrained industrial saturation and sharp tactile hardware detail',
      lightingDirectionIntensity: 'Bright cool-neutral overhead linear industrial LED / fluorescent workshop bay light strips acting as crisp clinical softboxes, casting clean elongated specular highlights along the bolted armor shells, exposed wiring/mechanics, brushed metal bevels, and glossy light-gray epoxy floor',
      atmosphericDensity: 'Crystal-clear real interior R&D workshop air with zero artificial haze, smoke, or floating dust gimmicks',
      filmGrain: 'Ultra-fine natural full-frame digital cinema sensor texture (ARRI Alexa / Sony Venice 8K photorealistic clarity)',
      photographicTreatment: 'Real optical cinema primes (24mm, 35mm, 50mm, 85mm, 100mm Macro) with physically accurate depth of field, authentic specular falloff, and zero 3D render sheen',
      visualRestrictions: 'No other vehicles, trucks, vans, or parked machines in the background, no generic showroom production vehicle, no shallow decal slapped onto a normal factory vehicle, no dark gloomy abandoned concrete cave, no CGI look, no 3D render gloss, no plastic toy finish, no neon cyberpunk clutter, no floating cutout background, no overlaid text, no watermarks',
    },
  },
  {
    id: 'blank_custom',
    name: 'Personalizado desde cero',
    summary: 'Limpia los campos no bloqueados para construir un universo libre.',
    dna: {
      artisticStyle: '',
      visualGenre: '',
      period: '',
      architecturalLanguage: '',
      characterDesign: '',
      environmentalDesign: '',
      materialsAndTextures: '',
      colorPalette: [],
      colorGrading: '',
      saturationAndContrast: '',
      lightingDirectionIntensity: '',
      atmosphericDensity: '',
      filmGrain: '',
      photographicTreatment: '',
      visualRestrictions: 'No overlaid text, no watermarks',
    },
  },
];

export interface CinematicEffectMeta {
  id: CinematicEffectId;
  labelEs: string;
  englishName: string;
  descriptionEs: string;
  separationNoteEs: string;
  intensityDirectives: Record<CinematicEffectIntensity, string>;
}

export const CINEMATIC_EFFECT_INTENSITY_OPTIONS: {
  id: CinematicEffectIntensity;
  labelEs: string;
  englishLabel: string;
}[] = [
  { id: 'subtle', labelEs: 'Sutil', englishLabel: 'Subtle' },
  { id: 'moderate', labelEs: 'Moderado', englishLabel: 'Moderate' },
  { id: 'strong', labelEs: 'Fuerte', englishLabel: 'Strong' },
];

export const CINEMATIC_EFFECT_TIMING_OPTIONS: {
  id: CinematicEffectTimingMode;
  labelEs: string;
  englishLabel: string;
}[] = [
  { id: 'entire_shot', labelEs: 'Toda la toma', englishLabel: 'throughout the entire shot' },
  { id: 'beginning', labelEs: 'Inicio de la toma', englishLabel: 'during the opening moments of the shot' },
  { id: 'end', labelEs: 'Final de la toma', englishLabel: 'toward the closing moments of the shot' },
  { id: 'custom_range', labelEs: 'Rango personalizado', englishLabel: 'within the specified time window' },
];

export const CINEMATIC_EFFECT_OPTIONS: CinematicEffectMeta[] = [
  {
    id: 'filmGrain',
    labelEs: 'Grano cinematográfico (Film Grain)',
    englishName: 'Film Grain',
    descriptionEs: 'Textura fotoquímica orgánica de celuloide 35mm aplicada a esta escena.',
    separationNoteEs: 'Desactivado por defecto; no activa ruido digital ni altera el ADN visual global.',
    intensityDirectives: {
      subtle: 'subtle fine organic 35mm film grain texture',
      moderate: 'noticeable authentic organic 35mm photochemical film grain',
      strong: 'pronounced tactile organic 35mm film grain structure with rich analog density',
    },
  },
  {
    id: 'filmDust',
    labelEs: 'Polvo de película analógica (Film Dust)',
    englishName: 'Film Dust',
    descriptionEs: 'Motas y micro-partículas físicas sobre la emulsión o proyección analógica.',
    separationNoteEs: 'Independiente del polvo ambiental natural (arena, bruma o polvo en suspensión del entorno).',
    intensityDirectives: {
      subtle: 'very subtle sporadic analog film dust specks on the emulsion',
      moderate: 'occasional authentic analog film dust particles across the film gate',
      strong: 'distinct archival analog film dust artifacts visible across the emulsion',
    },
  },
  {
    id: 'filmScratches',
    labelEs: 'Rayaduras de película (Film Scratches)',
    englishName: 'Film Scratches',
    descriptionEs: 'Líneas verticales sutiles o marcas de desgaste sobre la copia analógica.',
    separationNoteEs: 'Independiente de grietas, erosión o desgaste físico de piedra, metal o vestuario.',
    intensityDirectives: {
      subtle: 'subtle hair-thin vertical analog film emulsion scratches appearing sparingly',
      moderate: 'visible intermittent vertical analog film print scratches',
      strong: 'pronounced archival film print scratches and worn celluloid marks',
    },
  },
  {
    id: 'lensFlare',
    labelEs: 'Destellos ópticos (Lens Flare)',
    englishName: 'Lens Flare',
    descriptionEs: 'Destello óptico motivado físicamente por la lente y las fuentes de luz reales.',
    separationNoteEs: 'Solo permite destello óptico controlado; mantiene bloqueados chispazos o brillos espontáneos.',
    intensityDirectives: {
      subtle: 'subtle motivated optical lens flare with soft organic veiling glare',
      moderate: 'controlled cinematic optical lens flare motivated by the primary light source',
      strong: 'pronounced expressive anamorphic optical lens flare driven by the primary light source',
    },
  },
  {
    id: 'filmFlicker',
    labelEs: 'Parpadeo analógico intencional (Film Flicker)',
    englishName: 'Intentional Analog Film Flicker',
    descriptionEs: 'Micro-variación fotoquímica de proyección analógica sin desestabilizar la escena.',
    separationNoteEs: 'Permite únicamente el parpadeo analógico pedido, manteniendo protección contra flickering artificial.',
    intensityDirectives: {
      subtle: 'subtle controlled analog projector luminance flicker',
      moderate: 'moderate deliberate vintage analog film projection flicker',
      strong: 'pronounced archival celluloid gate flicker with authentic rhythmic cadence',
    },
  },
];

const VALID_EFFECT_INTENSITIES = new Set<CinematicEffectIntensity>([
  'subtle',
  'moderate',
  'strong',
]);
const VALID_EFFECT_TIMINGS = new Set<CinematicEffectTimingMode>([
  'entire_shot',
  'beginning',
  'end',
  'custom_range',
]);

export function createDefaultCinematicEffectSetting(): CinematicEffectSetting {
  return {
    enabled: false,
    intensity: 'subtle',
    timingMode: 'entire_shot',
  };
}

export function createDefaultCinematicEffectsConfig(): SceneCinematicEffectsConfig {
  return {
    filmGrain: createDefaultCinematicEffectSetting(),
    filmDust: createDefaultCinematicEffectSetting(),
    filmScratches: createDefaultCinematicEffectSetting(),
    lensFlare: createDefaultCinematicEffectSetting(),
    filmFlicker: createDefaultCinematicEffectSetting(),
  };
}

export function resolveSceneCinematicEffects(scene: Scene): SceneCinematicEffectsConfig {
  const defaults = createDefaultCinematicEffectsConfig();
  const stored = scene.animation?.cinematicEffects;
  if (!stored || typeof stored !== 'object') {
    return defaults;
  }
  const effectIds: CinematicEffectId[] = [
    'filmGrain',
    'filmDust',
    'filmScratches',
    'lensFlare',
    'filmFlicker',
  ];
  for (const id of effectIds) {
    const raw = stored[id];
    if (!raw || typeof raw !== 'object') continue;
    const startVal =
      typeof raw.startSeconds === 'number' && Number.isFinite(raw.startSeconds)
        ? Math.max(0, Number(raw.startSeconds.toFixed(2)))
        : undefined;
    const endVal =
      typeof raw.endSeconds === 'number' && Number.isFinite(raw.endSeconds)
        ? Math.max(0, Number(raw.endSeconds.toFixed(2)))
        : undefined;
    defaults[id] = {
      enabled: typeof raw.enabled === 'boolean' ? raw.enabled : false,
      intensity: VALID_EFFECT_INTENSITIES.has(raw.intensity)
        ? raw.intensity
        : 'subtle',
      timingMode: VALID_EFFECT_TIMINGS.has(raw.timingMode)
        ? raw.timingMode
        : 'entire_shot',
      ...(startVal !== undefined ? { startSeconds: startVal } : {}),
      ...(endVal !== undefined ? { endSeconds: endVal } : {}),
    };
  }
  return defaults;
}

export function validateCinematicEffectTiming(
  setting: CinematicEffectSetting,
  durationSeconds: number
): { valid: boolean; errorEs?: string; englishTimingClause: string; labelEs: string } {
  const safeDuration = Math.max(1, Number(durationSeconds) || 5);
  if (setting.timingMode === 'entire_shot') {
    return {
      valid: true,
      englishTimingClause: 'throughout the entire shot',
      labelEs: 'Toda la toma',
    };
  }
  if (setting.timingMode === 'beginning') {
    const windowEnd = Math.min(safeDuration, Math.max(1, Number((safeDuration * 0.35).toFixed(1))));
    return {
      valid: true,
      englishTimingClause: `during the opening moments of the shot (0s–${windowEnd}s)`,
      labelEs: `Inicio (0s–${windowEnd}s)`,
    };
  }
  if (setting.timingMode === 'end') {
    const windowStart = Math.max(0, Number((safeDuration * 0.65).toFixed(1)));
    return {
      valid: true,
      englishTimingClause: `toward the end of the shot (${windowStart}s–${safeDuration}s)`,
      labelEs: `Final (${windowStart}s–${safeDuration}s)`,
    };
  }
  // custom_range
  const start = setting.startSeconds;
  const end = setting.endSeconds;
  if (start === undefined || end === undefined || !Number.isFinite(start) || !Number.isFinite(end)) {
    return {
      valid: false,
      errorEs: `Define inicio y fin en segundos dentro de la duración de escena (${safeDuration}s).`,
      englishTimingClause: 'within the specified time window',
      labelEs: 'Rango incompleto',
    };
  }
  if (start < 0 || end > safeDuration) {
    return {
      valid: false,
      errorEs: `El rango ${start}s–${end}s excede la duración actual de la escena (0s–${safeDuration}s).`,
      englishTimingClause: `between ${Math.max(0, start)}s and ${Math.min(safeDuration, end)}s`,
      labelEs: `${start}s–${end}s (fuera de duración)`,
    };
  }
  if (end <= start) {
    return {
      valid: false,
      errorEs: `El segundo final (${end}s) debe ser mayor que el inicial (${start}s).`,
      englishTimingClause: 'throughout the entire shot',
      labelEs: `${start}s–${end}s (rango inválido)`,
    };
  }
  return {
    valid: true,
    englishTimingClause: `from ${start}s to ${end}s`,
    labelEs: `${start}s–${end}s`,
  };
}

export function createDefaultLockedDna(initialLocked = false): LockedDnaMap {
  return {
    artisticStyle: initialLocked,
    visualGenre: initialLocked,
    period: initialLocked,
    architecturalLanguage: initialLocked,
    characterDesign: initialLocked,
    environmentalDesign: initialLocked,
    materialsAndTextures: initialLocked,
    colorPalette: initialLocked,
    colorGrading: initialLocked,
    saturationAndContrast: initialLocked,
    lightingDirectionIntensity: initialLocked,
    atmosphericDensity: initialLocked,
    filmGrain: initialLocked,
    photographicTreatment: initialLocked,
    visualRestrictions: initialLocked,
  };
}

// ============================================================================
// APE 1.3.1 — MORPHOLOGICAL CONTINUITY & REFERENCE INTELLIGENCE CATALOGS
// ============================================================================

export const MORPHOLOGICAL_CONTINUITY_MODE_OPTIONS: {
  id: MorphologicalContinuityMode;
  labelEs: string;
  englishLabel: string;
  descriptionEs: string;
}[] = [
  {
    id: 'automatic',
    labelEs: 'Automático',
    englishLabel: 'Automatic',
    descriptionEs:
      'Se adapta según las referencias activas y la intención de escena (identidad individual, familia morfológica o familia de diseño).',
  },
  {
    id: 'design_family',
    labelEs: 'Familia de diseño',
    englishLabel: 'Design Family',
    descriptionEs:
      'Conserva la estética compartida, lógica constructiva general y materiales del universo permitiendo amplia diversidad entre sujetos.',
  },
  {
    id: 'morphological_family',
    labelEs: 'Familia morfológica',
    englishLabel: 'Morphological Family',
    descriptionEs:
      'Preserva anatomía estructural, proporciones características, lógica constructiva y materiales compartidos entre distintos individuos sin clonar un sujeto concreto.',
  },
  {
    id: 'individual_identity',
    labelEs: 'Identidad individual',
    englishLabel: 'Individual Identity',
    descriptionEs:
      'Preserva la apariencia y rasgos distintivos de un sujeto concreto y suprime variaciones genéricas incompatibles para ese individuo.',
  },
  {
    id: 'strict_morphological',
    labelEs: 'Continuidad morfológica estricta',
    englishLabel: 'Strict Morphological Continuity',
    descriptionEs:
      'Bloquea exactamente identidad individual, morfología estructural, proporciones, silueta, materiales y rasgos distintivos aislando pose, cámara, fondo y encuadre.',
  },
  {
    id: 'custom',
    labelEs: 'Personalizado',
    englishLabel: 'Custom',
    descriptionEs:
      'Permite activar o desactivar individualmente cada una de las 8 dimensiones de continuidad con interpretación sensible al contexto.',
  },
];

export const MORPHOLOGICAL_DIMENSION_OPTIONS: {
  id: MorphologicalContinuityDimensionId;
  labelEs: string;
  englishLabel: string;
  descriptionEs: string;
}[] = [
  {
    id: 'individual_identity',
    labelEs: 'Identidad individual',
    englishLabel: 'Individual identity',
    descriptionEs: 'Reconocimiento inequívoco del mismo sujeto específico.',
  },
  {
    id: 'structural_morphology',
    labelEs: 'Morfología estructural',
    englishLabel: 'Structural morphology',
    descriptionEs: 'Geometría base, forma craneal/chasis/volumen y estructura clave.',
  },
  {
    id: 'relative_proportions',
    labelEs: 'Proporciones relativas',
    englishLabel: 'Relative proportions',
    descriptionEs: 'Relaciones de escala entre cabeza, torso, extremidades o módulos.',
  },
  {
    id: 'distinctive_silhouette',
    labelEs: 'Silueta distintiva',
    englishLabel: 'Distinctive silhouette',
    descriptionEs: 'Contorno característico y asimetrías reconocibles del sujeto.',
  },
  {
    id: 'construction_or_anatomical_logic',
    labelEs: 'Lógica constructiva / anatómica',
    englishLabel: 'Construction or anatomical logic',
    descriptionEs: 'Articulaciones, ensambles mecánicos, fisonomía o estructura biológica según categoría.',
  },
  {
    id: 'surface_materials',
    labelEs: 'Materiales de superficie',
    englishLabel: 'Surface materials',
    descriptionEs: 'Acabados, pátina, desgaste, tejidos, metales o pelaje establecidos.',
  },
  {
    id: 'distinctive_features',
    labelEs: 'Rasgos distintivos',
    englishLabel: 'Distinctive features',
    descriptionEs: 'Marcas, ópticas, cicatrices, emblemas, fracturas o rasgos únicos.',
  },
  {
    id: 'accessories_and_attachments',
    labelEs: 'Accesorios y acoples',
    englishLabel: 'Accessories and attachments',
    descriptionEs: 'Equipamiento acoplado, ornamentos, cables, arneses o piezas anexas.',
  },
];

export const REFERENCE_BUDGET_MODE_OPTIONS: {
  id: ReferenceBudgetMode;
  labelEs: string;
  descriptionEs: string;
}[] = [
  {
    id: 'automatic',
    labelEs: 'Optimización automática',
    descriptionEs:
      'Usa la recomendación configurable del perfil del modelo, protege referencias esenciales y convierte referencias de apoyo excedentes a guía textual si se habilita.',
  },
  {
    id: 'user_limit',
    labelEs: 'Límite definido por usuario',
    descriptionEs:
      'Fija un máximo explícito de referencias de imagen activas para la escena.',
  },
  {
    id: 'unlimited',
    labelEs: 'Sin límite (todas seleccionadas)',
    descriptionEs:
      'Incluye todas las referencias seleccionadas en el manifiesto sin reducción de presupuesto.',
  },
];

export const REFERENCE_SOURCE_FRAMING_OPTIONS: {
  id: ReferenceSourceFramingTag;
  labelEs: string;
}[] = [
  { id: 'unspecified', labelEs: 'Sin especificar (inferir por metadatos)' },
  { id: 'full_body', labelEs: 'Cuerpo completo' },
  { id: 'turnaround', labelEs: 'Hoja de personaje / Turnaround' },
  { id: 'multi_subject', labelEs: 'Múltiples sujetos / Grupo' },
  { id: 'extreme_close_up', labelEs: 'Primerísimo primer plano (ECU)' },
  { id: 'close_up', labelEs: 'Primer plano (CU)' },
  { id: 'medium_close_up', labelEs: 'Plano medio corto (MCU)' },
  { id: 'medium_shot', labelEs: 'Plano medio (MS)' },
  { id: 'medium_wide', labelEs: 'Plano americano (MLS)' },
  { id: 'full_shot', labelEs: 'Plano entero (FS)' },
  { id: 'wide_shot', labelEs: 'Plano general (WS)' },
  { id: 'extreme_wide', labelEs: 'Gran plano general (EWS)' },
];

export function createDefaultMorphologicalContinuityConfig(): SceneMorphologicalContinuityConfig {
  return {
    mode: 'automatic',
  };
}

const VALID_MORPHOLOGICAL_MODES = new Set<MorphologicalContinuityMode>([
  'automatic',
  'design_family',
  'morphological_family',
  'individual_identity',
  'strict_morphological',
  'custom',
]);

export function resolveSceneMorphologicalContinuity(
  scene: Scene
): SceneMorphologicalContinuityConfig {
  const stored = scene.morphologicalContinuity;
  if (!stored || typeof stored !== 'object') {
    return createDefaultMorphologicalContinuityConfig();
  }
  return {
    mode: VALID_MORPHOLOGICAL_MODES.has(stored.mode) ? stored.mode : 'automatic',
    ...(stored.dimensions && typeof stored.dimensions === 'object'
      ? { dimensions: { ...stored.dimensions } }
      : {}),
    ...(typeof stored.customNotes === 'string' && stored.customNotes.trim()
      ? { customNotes: stored.customNotes }
      : {}),
  };
}

export function createDefaultCompositionIsolationConfig(): SceneCompositionIsolationConfig {
  return {
    strictIsolation: true,
    isolatePose: true,
    isolateCameraAngle: true,
    isolateFraming: true,
    isolateBackground: true,
    isolateLighting: false,
    preferVisibilityCropTerminology: true,
  };
}

export function createDefaultReferenceBudgetConfig(): SceneReferenceBudgetConfig {
  return {
    mode: 'automatic',
    protectEssential: true,
    convertSupportingToText: true,
  };
}

export function createDefaultReferenceIntelligenceConfig(): SceneReferenceIntelligenceConfig {
  return {
    selectionStrategy: 'manual_selection',
    budget: createDefaultReferenceBudgetConfig(),
    compositionIsolation: createDefaultCompositionIsolationConfig(),
  };
}

export function resolveSceneReferenceIntelligence(
  scene: Scene
): SceneReferenceIntelligenceConfig {
  const defaults = createDefaultReferenceIntelligenceConfig();
  const stored = scene.referenceIntelligence;
  if (!stored || typeof stored !== 'object') {
    return defaults;
  }
  const budget = stored.budget ?? defaults.budget;
  const iso = stored.compositionIsolation ?? defaults.compositionIsolation;
  const budgetMode: ReferenceBudgetMode =
    budget.mode === 'automatic' || budget.mode === 'user_limit' || budget.mode === 'unlimited'
      ? budget.mode
      : defaults.budget.mode;

  return {
    selectionStrategy:
      stored.selectionStrategy === 'automatic_recommendation' ||
      stored.selectionStrategy === 'manual_selection'
        ? stored.selectionStrategy
        : defaults.selectionStrategy,
    budget: {
      mode: budgetMode,
      ...(typeof budget.maxReferences === 'number' &&
      Number.isFinite(budget.maxReferences) &&
      budget.maxReferences >= 1
        ? { maxReferences: Math.min(20, Math.round(budget.maxReferences)) }
        : {}),
      protectEssential:
        typeof budget.protectEssential === 'boolean'
          ? budget.protectEssential
          : defaults.budget.protectEssential,
      convertSupportingToText:
        typeof budget.convertSupportingToText === 'boolean'
          ? budget.convertSupportingToText
          : defaults.budget.convertSupportingToText,
    },
    compositionIsolation: {
      strictIsolation:
        typeof iso.strictIsolation === 'boolean'
          ? iso.strictIsolation
          : defaults.compositionIsolation.strictIsolation,
      isolatePose:
        typeof iso.isolatePose === 'boolean'
          ? iso.isolatePose
          : defaults.compositionIsolation.isolatePose,
      isolateCameraAngle:
        typeof iso.isolateCameraAngle === 'boolean'
          ? iso.isolateCameraAngle
          : defaults.compositionIsolation.isolateCameraAngle,
      isolateFraming:
        typeof iso.isolateFraming === 'boolean'
          ? iso.isolateFraming
          : defaults.compositionIsolation.isolateFraming,
      isolateBackground:
        typeof iso.isolateBackground === 'boolean'
          ? iso.isolateBackground
          : defaults.compositionIsolation.isolateBackground,
      isolateLighting:
        typeof iso.isolateLighting === 'boolean'
          ? iso.isolateLighting
          : defaults.compositionIsolation.isolateLighting,
      preferVisibilityCropTerminology:
        typeof iso.preferVisibilityCropTerminology === 'boolean'
          ? iso.preferVisibilityCropTerminology
          : defaults.compositionIsolation.preferVisibilityCropTerminology,
    },
    ...(Array.isArray(stored.excludedRecommendedRefIds) &&
    stored.excludedRecommendedRefIds.length > 0
      ? {
          excludedRecommendedRefIds: stored.excludedRecommendedRefIds.filter(
            (id): id is string => typeof id === 'string' && id.trim().length > 0
          ),
        }
      : {}),
    ...(stored.preparedReferenceMap && typeof stored.preparedReferenceMap === 'object'
      ? { preparedReferenceMap: { ...stored.preparedReferenceMap } }
      : {}),
  };
}

export function resolveSceneReferenceBudget(scene: Scene): SceneReferenceBudgetConfig {
  return resolveSceneReferenceIntelligence(scene).budget;
}

export function resolveSceneCompositionIsolation(
  scene: Scene
): SceneCompositionIsolationConfig {
  return resolveSceneReferenceIntelligence(scene).compositionIsolation;
}


