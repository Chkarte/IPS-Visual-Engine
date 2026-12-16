import {
  createDefaultAdaptivePromptConfig,
  createDefaultCinematicEffectsConfig,
  createDefaultLockedDna,
} from '../../src/data/catalogs';
import {
  createBlankProject,
  createNewScene,
  createStarterDemoProject,
} from '../../src/data/seedProject';
import {
  Project,
  Scene,
  VisualReference,
} from '../../src/types/project';

const TINY_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

function makeRef(
  overrides: Partial<VisualReference> & { id: string; name: string }
): VisualReference {
  return {
    category: 'master',
    role: 'aesthetic',
    description: '',
    priority: 4,
    dataUrl: TINY_PNG_DATA_URL,
    fileName: `${overrides.id}.png`,
    mimeType: 'image/png',
    uploadedAt: 1700000000000,
    ...overrides,
  };
}

/**
 * 1. The Silent Civilization — regression fixture from starter project
 *    (includes Scene 04 Close-Up + EWS Rear-Facing + Approved Keyframe Animation).
 */
export function buildSilentCivilizationFixture(): {
  project: Project;
  scene04CloseUp: Scene;
  sceneEwsRear: Scene;
  scene04ApprovedKeyframe: Scene;
} {
  const project = createStarterDemoProject();

  const scene04CloseUp: Scene = {
    ...createNewScene(4),
    id: 'scn_silent_04',
    name: 'The Silent Guardian',
    narrativeDescription:
      'Intimate close-up portrait of the Silent Guardian standing motionless before a weathered sandstone wall.',
    charactersInvolved:
      'A mysterious female inhabitant wearing a weathered ivory ceremonial mask with dark eye openings, circular bronze side ornaments, natural beige linen hood and layered sand-colored robes.',
    locationAndEnvironment:
      'An ancient sandstone wall softly blurred in the background, minimal architectural details, dry atmospheric environment, muted ochre and earthy tones.',
    subjectAction:
      'Standing completely still, facing the camera with a silent and enigmatic presence.',
    shotSize: 'close_up',
    cameraAngle: 'A la altura de los ojos',
    focalLength: '85mm Retrato cinematográfico',
    depthOfField: 'Muy reducida (f/1.4)',
    composition: 'Centered and symmetrical.',
    lighting: 'Warm low-angle late afternoon sunlight casting soft mineral shadows.',
    negativeInstructions:
      'No saturated colors, neon lighting, glowing eyes. Preserve the established mask design. No deformed hands or faces.',
    framingControl: {
      enabled: true,
      subjectScale: 'dominant',
      backgroundVisibility: 'minimal',
      customInstructions:
        'The mask must occupy approximately 70% of the frame width; crop immediately below the shoulders.',
    },
    adaptivePrompt: {
      ...createDefaultAdaptivePromptConfig(),
      promptMode: 'compact',
      modelProfile: 'google_flow_nano_banana',
    },
  };

  const sceneEwsRear: Scene = {
    ...createNewScene(5),
    id: 'scn_silent_05_ews',
    name: 'Monolithic Sanctuary Horizon',
    narrativeDescription:
      'Extreme wide shot from behind as the solitary robed figure faces the distant monolithic canyon.',
    charactersInvolved:
      'Solitary robed figure seen from behind in layered sand-colored linen cloak.',
    locationAndEnvironment:
      'Vast ochre sandstone valley with monumental stepped monoliths on the far horizon and drifting desert mineral dust.',
    subjectAction: 'Standing completely still facing away from the camera toward the monoliths.',
    shotSize: 'extreme_wide',
    cameraAngle: 'A la altura de los ojos',
    focalLength: '24mm Gran angular',
    depthOfField: 'Profunda (f/8)',
    composition: 'Low horizon placing the distant silhouette in the lower third.',
    lighting: 'Golden hour raking sun across ancient sandstone ridges.',
    negativeInstructions: 'No modern elements, no saturated colors, no neon lighting.',
    framingControl: {
      enabled: true,
      subjectScale: 'small',
      subjectScalePercent: 8,
      backgroundVisibility: 'extensive',
      customInstructions: '',
    },
    animation: {
      cameraMovement: 'dolly_in',
      cameraNotes: 'Imperceptibly slow forward drift preserving horizon level.',
      subjectMovement: 'Subtle linen cloak fluttering gently in dry wind.',
      environmentalMovement: 'Drifting ground-level mineral dust and atmospheric desert haze.',
      intensity: 'subtle',
      durationSeconds: 5,
      motionRestrictions: 'Preserve exact rear-facing silhouette; no camera shake.',
      preventMorphing: true,
      preventFlickering: true,
      preventSpontaneousObjects: true,
      preventUnintendedCamera: true,
      cinematicEffects: createDefaultCinematicEffectsConfig(),
      generatedPrompt: '',
      isPromptManuallyEdited: false,
    },
  };

  const scene04ApprovedKeyframe: Scene = {
    ...scene04CloseUp,
    id: 'scn_silent_04_anim',
    status: 'approved',
    generatedPrompt: 'APPROVED ORIGINAL PROMPT — MUST NEVER BE OVERWRITTEN.',
    versions: [
      {
        id: 'ver_approved_04',
        label: 'v1 Approved Keyframe',
        dataUrl: TINY_PNG_DATA_URL,
        fileName: 'scene04_approved.png',
        uploadedAt: 1700000100000,
        notes: 'Approved final keyframe.',
      },
    ],
    activeVersionId: 'ver_approved_04',
    framingControl: {
      enabled: true,
      subjectScale: 'dominant',
      subjectScalePercent: 72,
      backgroundVisibility: 'minimal',
      customInstructions: '',
    },
    animation: {
      cameraMovement: 'static',
      cameraNotes: 'Locked tripod frame with zero drift.',
      subjectMovement: 'Imperceptible breathing motion; subtle robe edge stir.',
      environmentalMovement: 'Fine ambient mineral dust drifting softly in warm light.',
      intensity: 'subtle',
      durationSeconds: 5,
      motionRestrictions: 'Preserve established mask design; no glowing eyes.',
      preventMorphing: true,
      preventFlickering: true,
      preventSpontaneousObjects: true,
      preventUnintendedCamera: true,
      cinematicEffects: createDefaultCinematicEffectsConfig(),
      generatedPrompt: '',
      isPromptManuallyEdited: false,
    },
  };

  return { project, scene04CloseUp, sceneEwsRear, scene04ApprovedKeyframe };
}

/**
 * 2. Rust & Soul — 2D Cel-Shaded Cyberpunk Anime
 *    Tests: non-photographic neutrality, desaturated base + vivid neon accents,
 *    urban environmental preservation in MS, shared-modifier negation, heavy grain limitation.
 */
export function buildCyberpunkAnimeFixture(): {
  project: Project;
  rainyAlleyScene: Scene;
} {
  const project = createBlankProject(
    'Rust & Soul',
    'Hand-drawn 2D cel-shaded cyberpunk anime in a rain-drenched megacity.',
    'Melancholic neon-noir 2D anime feature.'
  );

  const alleyArchRef = makeRef({
    id: 'ref_cyber_alley',
    name: 'Neo-Kowloon Wet Alleyway',
    category: 'architecture',
    role: 'architecture',
    description: 'Layered rain-slicked concrete megastructure alley with overhead holographic signage and puddles.',
  });

  const charRef = makeRef({
    id: 'ref_cyber_char',
    name: 'Kira — Cyborg Courier',
    category: 'characters',
    role: 'character',
    description: '2D cel-shaded young woman with asymmetric indigo hair, weathered charcoal trench coat, and exposed brushed-titanium forearm.',
  });

  project.references = [charRef, alleyArchRef];
  project.visualDna = {
    artisticStyle:
      '2D cel-shaded anime with crisp hand-drawn inked linework, painted gouache backgrounds, and retro 1990s OVA aesthetics',
    visualGenre: 'Cyberpunk neo-noir 2D animation',
    period: 'Near-future dystopian megacity (2089)',
    architecturalLanguage:
      'Dense brutalist concrete megastructures, narrow rain-slicked alleys, tangled overhead cables, glowing kanji neon signs',
    characterDesign:
      'Expressive 2D cel-shaded anime character proportions, matte charcoal trench coat with collar upturned, brushed-titanium prosthetic forearm',
    environmentalDesign:
      'Wet asphalt streets reflecting electric neon signage, steam rising from street grates, heavy night rain and urban haze',
    materialsAndTextures:
      'Clean flat cel shading, crisp black ink outlines, painted wet asphalt reflections, worn brushed titanium',
    colorPalette: [
      { id: 'c1', name: 'Slate Rain Shadow', hex: '#1C222B', usage: 'desaturated architectural shadow base' },
      { id: 'c2', name: 'Wet Asphalt Grey', hex: '#37414F', usage: 'muted street concrete and coat base' },
      { id: 'c3', name: 'Electric Cyan Neon', hex: '#00F0FF', usage: 'vivid neon street signage and puddle reflections' },
      { id: 'c4', name: 'Magenta Hologram', hex: '#FF2A85', usage: 'vivid neon accent lighting along wet alley walls' },
    ],
    colorGrading:
      'Desaturated dark slate urban base contrasted with vivid electric cyan and magenta neon accents',
    saturationAndContrast:
      'Muted desaturated architectural base with sharp high-contrast vivid neon signage accents',
    lightingDirectionIntensity:
      'Nighttime cyan and magenta neon practical signage reflecting off wet rain-slicked pavement and metallic surfaces',
    atmosphericDensity:
      'Heavy falling rain, misty steam plumes from alley vents, soft neon atmospheric haze',
    filmGrain: 'Zero artificial noise or heavy film grain; crisp cel-animation halation around bright neon signs',
    photographicTreatment:
      '2D hand-drawn anime layout framing with painted multi-plane background depth, no 3D CGI plastic rendering',
    visualRestrictions:
      'No 3D plastic rendering, no deformed hands or faces, zero artificial noise or heavy film grain',
  };
  project.lockedDna = {
    ...createDefaultLockedDna(),
    colorPalette: true,
    colorGrading: true,
    saturationAndContrast: true,
    artisticStyle: true,
  };

  const rainyAlleyScene: Scene = {
    ...createNewScene(1, [charRef.id, alleyArchRef.id]),
    id: 'scn_cyber_01',
    name: 'Rainy Neon Alley',
    narrativeDescription:
      'Kira pauses mid-stride in a narrow rain-soaked neon alley, scanning the wet reflections.',
    charactersInvolved:
      'Kira, 2D cel-shaded young woman with asymmetric indigo hair, weathered charcoal trench coat, brushed-titanium left forearm.',
    locationAndEnvironment:
      'Narrow rain-drenched cyberpunk alleyway flanked by towering wet concrete walls, glowing electric cyan and magenta neon signs, rising vent steam, and reflective asphalt puddles.',
    subjectAction:
      'Standing alert in the rain, glancing sideways over her shoulder as raindrops run down her coat collar.',
    shotSize: 'medium_shot',
    cameraAngle: 'A la altura de los ojos',
    focalLength: '35mm Narrativo estándar',
    depthOfField: 'Moderada (f/4)',
    composition: 'Off-center subject framing leading down the neon-lit concrete alley corridor.',
    lighting: 'Vivid electric cyan and magenta neon signage illuminating rain streaks and wet jacket folds.',
    negativeInstructions:
      'No deformed hands or faces, no 3D plastic rendering, zero artificial noise or heavy film grain.',
    referenceControls: {
      [charRef.id]: {
        role: 'character_identity',
        priority: 'high',
        instructions: 'Preserve Kira facial structure, indigo hair, trench coat, and titanium forearm.',
      },
      [alleyArchRef.id]: {
        role: 'architectural',
        priority: 'high',
        instructions: 'Preserve dense cyberpunk alley geometry, overhead cables, and neon signage reflections.',
      },
    },
    adaptivePrompt: {
      ...createDefaultAdaptivePromptConfig(),
      promptMode: 'compact',
      modelProfile: 'google_flow_nano_banana',
    },
  };

  return { project, rainyAlleyScene };
}

/**
 * 3. Nivi's Dreams — Soft Children's Watercolor Storybook Illustration
 *    Tests: watercolor paper tooth & cel-animation halation preservation when filmGrain is OFF,
 *    non-photographic medium neutrality, alien child identity preservation.
 */
export function buildWatercolorStorybookFixture(): {
  project: Project;
  storybookScene: Scene;
} {
  const project = createBlankProject(
    "Nivi's Dreams",
    'Gentle hand-painted watercolor children storybook about a curious star-meadow child.',
    'Warm whimsical hand-painted picture book.'
  );

  project.visualDna = {
    artisticStyle:
      'Hand-painted watercolor storybook illustration with delicate colored pencil outlines and soft translucent washes',
    visualGenre: 'Whimsical children picture book illustration',
    period: 'Timeless fairytale world',
    architecturalLanguage: 'Cozy curved timber cottage windows and mossy garden stone arches',
    characterDesign:
      'Small friendly alien child with soft sage-green skin, two tiny curved antennae, oversized knitted amber cardigan, wide curious eyes',
    environmentalDesign: 'Sunlit meadow wildflowers, floating dandelion seeds, pastel cloud skies',
    materialsAndTextures:
      'Cold-pressed watercolor paper tooth, soft pigment granulation, cozy hand-knitted wool texture',
    colorPalette: [
      { id: 'w1', name: 'Sage Meadow', hex: '#A8C69F', usage: 'character skin and soft botanical leaves' },
      { id: 'w2', name: 'Warm Honey', hex: '#F3C979', usage: 'knitted cardigan and golden sunlight washes' },
      { id: 'w3', name: 'Periwinkle Mist', hex: '#B8C7E8', usage: 'gentle storybook sky washes' },
    ],
    colorGrading: 'Warm pastel watercolor washes with luminous paper highlights',
    saturationAndContrast: 'Soft pastel saturation and gentle low-contrast storybook warmth',
    lightingDirectionIntensity: 'Diffused morning sunlight filtering through window curtains',
    atmosphericDensity: 'Soft dreamy golden motes and light morning warmth',
    filmGrain:
      'Natural cold-pressed watercolor paper tooth and delicate cel-animation halation; no photographic 35mm film grain',
    photographicTreatment:
      'Flat hand-painted picture-book illustration aesthetic with visible watercolor brush edges',
    visualRestrictions: 'No photorealism, no harsh dark shadows, no film grain',
  };

  const storybookScene: Scene = {
    ...createNewScene(1),
    id: 'scn_nivi_01',
    name: 'Window Daydream',
    narrativeDescription: 'Nivi rests her chin on a sunlit wooden window sill watching floating dandelion seeds.',
    charactersInvolved:
      'Nivi, small friendly alien child with soft sage-green skin, two tiny curved antennae, and oversized knitted amber cardigan.',
    locationAndEnvironment:
      'Cozy sunlit cottage window nook surrounded by potted herbs and soft pastel morning sky outside.',
    subjectAction: 'Gazing warmly at floating dandelion seeds with a gentle smile.',
    shotSize: 'close_up',
    cameraAngle: 'A la altura de los ojos',
    focalLength: '50mm Estándar',
    depthOfField: 'Suave',
    composition: 'Warm storybook close-up framing Nivi beside the curved window frame.',
    lighting: 'Gentle diffused morning sunlight highlighting watercolor washes.',
    negativeInstructions: 'No photorealism, no harsh shadows, no film grain.',
    adaptivePrompt: {
      ...createDefaultAdaptivePromptConfig(),
      promptMode: 'compact',
      modelProfile: 'adobe_firefly',
    },
    animation: {
      cameraMovement: 'static',
      cameraNotes: 'Steady picture-book frame.',
      subjectMovement: 'Gentle blinking and tiny antennae sway.',
      environmentalMovement: 'Slow floating dandelion seeds drifting past the window.',
      intensity: 'subtle',
      durationSeconds: 4,
      motionRestrictions: 'No film grain, preserve soft watercolor paper tooth throughout.',
      preventMorphing: true,
      preventFlickering: true,
      preventSpontaneousObjects: true,
      preventUnintendedCamera: true,
      cinematicEffects: createDefaultCinematicEffectsConfig(),
      generatedPrompt: '',
      isPromptManuallyEdited: false,
    },
  };

  return { project, storybookScene };
}

/**
 * 4. Luxury Jungle Retreat — Character-Free Architectural Visualization
 *    Tests: charactersInvolved = "None" / "Ninguno" / "" / "Sin personajes",
 *    "Strictly no people, no camera drift, seamless environmental loop, no film grain."
 */
export function buildArchitecturalNoPeopleFixture(): {
  project: Project;
  sceneNone: Scene;
  sceneNinguno: Scene;
  sceneEmpty: Scene;
} {
  const project = createBlankProject(
    'Luxury Jungle Retreat',
    'Photorealistic architectural visualization of a tropical concrete and teak pavilion.',
    'Serene architectural meditation with zero human presence.'
  );

  project.visualDna = {
    artisticStyle: 'Photorealistic architectural photography with crisp natural clarity',
    visualGenre: 'Architectural visualization',
    period: 'Contemporary tropical modernism',
    architecturalLanguage:
      'Cantilevered board-formed concrete roof slabs, warm Bali teak timber louvers, frameless infinity pool terrace',
    characterDesign: 'None',
    environmentalDesign:
      'Lush misty tropical rainforest canopy, layered fern terraces, tranquil mirror-like infinity pool',
    materialsAndTextures:
      'Smooth board-formed architectural concrete, oiled teak wood, honed volcanic basalt stone, clear still water',
    colorPalette: [
      { id: 'a1', name: 'Rainforest Canopy', hex: '#2E4C38', usage: 'tropical foliage backdrop' },
      { id: 'a2', name: 'Warm Teak', hex: '#8E623C', usage: 'timber louvers and ceiling slats' },
      { id: 'a3', name: 'Architectural Concrete', hex: '#9A9891', usage: 'cantilevered structural planes' },
    ],
    colorGrading: 'Clean natural daylight architectural color accuracy',
    saturationAndContrast: 'Balanced natural foliage greens and clean crisp architectural highlights',
    lightingDirectionIntensity: 'Soft overcast morning tropical daylight with gentle water reflections',
    atmosphericDensity: 'Light tropical morning mist drifting slowly through distant jungle treetops',
    filmGrain: 'Clean noise-free medium-format digital clarity, no film grain',
    photographicTreatment: 'Tilt-shift vertical architectural correction, ultra-sharp crisp lens clarity',
    visualRestrictions:
      'Strictly no people, no camera drift, seamless environmental loop, no film grain',
  };

  const baseScene: Scene = {
    ...createNewScene(1),
    id: 'scn_arch_none',
    name: 'Infinity Terrace Dawn',
    narrativeDescription: 'Serene cantilevered concrete and teak villa pavilion overlooking misty rainforest canopy.',
    charactersInvolved: 'None',
    locationAndEnvironment:
      'Minimalist concrete and teak jungle pavilion with tranquil infinity pool reflecting overhanging palm fronds and morning mist.',
    subjectAction: 'Completely still architectural terrace with gentle water ripples and drifting canopy mist.',
    shotSize: 'wide_shot',
    cameraAngle: 'A la altura de los ojos',
    focalLength: '24mm Gran angular',
    depthOfField: 'Profunda (f/8)',
    composition: 'Balanced horizontal architectural symmetry aligned with the infinity pool edge.',
    lighting: 'Soft diffused dawn light reflecting cleanly across the still pool surface.',
    negativeInstructions:
      'Strictly no people, no camera drift, seamless environmental loop, no film grain.',
    adaptivePrompt: {
      ...createDefaultAdaptivePromptConfig(),
      promptMode: 'compact',
      modelProfile: 'google_flow_nano_banana',
    },
    animation: {
      cameraMovement: 'static',
      cameraNotes: 'Locked architectural tripod with strictly zero camera drift.',
      subjectMovement: '',
      environmentalMovement: 'Gentle breeze rippling pool water and slow rainforest canopy mist.',
      intensity: 'subtle',
      durationSeconds: 6,
      motionRestrictions:
        'Strictly no people, no camera drift, seamless environmental loop, no film grain.',
      preventMorphing: true,
      preventFlickering: true,
      preventSpontaneousObjects: true,
      preventUnintendedCamera: true,
      cinematicEffects: createDefaultCinematicEffectsConfig(),
      generatedPrompt: '',
      isPromptManuallyEdited: false,
    },
  };

  const sceneNinguno: Scene = {
    ...baseScene,
    id: 'scn_arch_ninguno',
    charactersInvolved: 'Ninguno',
  };

  const sceneEmpty: Scene = {
    ...baseScene,
    id: 'scn_arch_empty',
    charactersInvolved: '',
    negativeInstructions: 'No overlaid text, no watermarks.',
  };

  return { project, sceneNone: baseScene, sceneNinguno, sceneEmpty };
}

/**
 * 5. Wildlife Documentary — Snow Leopard Close-Up
 *    Tests: zero "mask", zero "head/hood", zero humanoid "no waist, no arms" leakage.
 */
export function buildWildlifeFixture(): {
  project: Project;
  snowLeopardScene: Scene;
} {
  const project = createBlankProject(
    'High Altitude Wildlife',
    'Natural history wildlife photography in the Himalayan snow peaks.',
    'Authentic observational wildlife photography.'
  );

  project.visualDna = {
    artisticStyle: 'Authentic natural history wildlife photography',
    visualGenre: 'Nature documentary',
    period: 'Contemporary wilderness',
    architecturalLanguage: '',
    characterDesign:
      'Wild Himalayan snow leopard with thick smoky-grey spotted winter fur, pale amber eyes, frost-tipped whiskers',
    environmentalDesign: 'Wind-swept alpine granite crags dusted with fresh snow',
    materialsAndTextures: 'Dense frost-dusted winter fur, rough alpine granite rock, crisp snow crystals',
    colorPalette: [
      { id: 'wl1', name: 'Glacial Slate', hex: '#7A8694', usage: 'alpine rock and winter fur shadows' },
      { id: 'wl2', name: 'Snow Highlight', hex: '#EAEFF5', usage: 'snow ledges and bright fur tips' },
    ],
    colorGrading: 'Crisp natural cool alpine daylight',
    saturationAndContrast: 'Natural documentary contrast and authentic fur detail',
    lightingDirectionIntensity: 'Soft overcast high-altitude winter daylight',
    atmosphericDensity: 'Fine windblown alpine spindrift snow',
    filmGrain: 'Avoid excessive film grain; natural sharp telephoto wildlife clarity',
    photographicTreatment: 'Long telephoto wildlife lens compression with authentic fur micro-detail',
    visualRestrictions: 'No artificial studio lighting, avoid excessive film grain',
  };

  const snowLeopardScene: Scene = {
    ...createNewScene(1),
    id: 'scn_wildlife_01',
    name: 'Snow Leopard Watch',
    narrativeDescription: 'Intimate telephoto close-up of a wild snow leopard watching silently from a snowy granite ridge.',
    charactersInvolved:
      'Wild Himalayan snow leopard with thick smoky-grey spotted fur, pale amber eyes, and frost-dusted whiskers.',
    locationAndEnvironment: 'Softly blurred snow-covered Himalayan granite ridge with drifting spindrift.',
    subjectAction: 'Resting alertly on a rocky ledge, eyes focused silently on the valley below.',
    shotSize: 'close_up',
    cameraAngle: 'A la altura de los ojos',
    focalLength: '200mm Teleobjetivo',
    depthOfField: 'Muy reducida (f/2.8)',
    composition: 'Intimate wildlife close-up centered on the snow leopard head and upper neck.',
    lighting: 'Crisp overcast alpine winter daylight catching individual fur strands.',
    negativeInstructions: 'No artificial studio lighting, avoid excessive film grain.',
    adaptivePrompt: {
      ...createDefaultAdaptivePromptConfig(),
      promptMode: 'compact',
      modelProfile: 'midjourney',
    },
  };

  return { project, snowLeopardScene };
}

/**
 * 6. Product Visualization — Minimalist Ceramic Perfume Bottle
 *    Tests: object_machine framing, Adobe Firefly / Midjourney neutrality, "No glare, soft reflection".
 */
export function buildProductVizFixture(): {
  project: Project;
  bottleScene: Scene;
} {
  const project = createBlankProject(
    'Atelier Ceramic Fragrance',
    'Commercial minimalist product visualization for a sculptural ceramic bottle.',
    'Clean studio product design.'
  );

  project.visualDna = {
    artisticStyle: 'Clean studio commercial product photography',
    visualGenre: 'Luxury product visualization',
    period: 'Contemporary industrial design',
    architecturalLanguage: 'Sculptural matte travertine plinth and seamless warm studio sweep',
    characterDesign: 'None',
    environmentalDesign: 'Minimalist warm-stone studio tabletop with subtle diffused shadow gradient',
    materialsAndTextures: 'Matte unglazed porcelain bottle, brushed brass cap, honed travertine plinth',
    colorPalette: [
      { id: 'p1', name: 'Warm Porcelain', hex: '#EDE7DC', usage: 'ceramic bottle body' },
      { id: 'p2', name: 'Brushed Brass', hex: '#C2A36B', usage: 'machined bottle cap' },
    ],
    colorGrading: 'Clean neutral commercial studio color accuracy',
    saturationAndContrast: 'Crisp clean tones with soft controlled specular roll-off',
    lightingDirectionIntensity: 'Large diffused overhead softbox with subtle warm side fill',
    atmosphericDensity: 'Crystal-clear dust-free studio air',
    filmGrain: 'Clean zero-grain studio sensor output',
    photographicTreatment: 'Macro commercial tabletop studio clarity',
    visualRestrictions: 'No glare, soft reflection, no overlaid text, no watermarks',
  };

  const bottleScene: Scene = {
    ...createNewScene(1),
    id: 'scn_prod_01',
    name: 'Hero Ceramic Bottle',
    narrativeDescription: 'Hero studio close-up of an unglazed ceramic perfume bottle on a travertine block.',
    charactersInvolved: 'None',
    locationAndEnvironment:
      'Minimalist matte porcelain perfume bottle with brushed brass cap centered on a honed travertine pedestal against a soft cream studio sweep.',
    subjectAction: 'Static hero product presentation.',
    shotSize: 'close_up',
    cameraAngle: 'A la altura de los ojos',
    focalLength: '85mm Macro',
    depthOfField: 'Moderada (f/5.6)',
    composition: 'Centered commercial product composition with generous negative space.',
    lighting: 'Diffused softbox light producing soft reflection on brushed brass.',
    negativeInstructions: 'No glare, soft reflection, no watermarks.',
    adaptivePrompt: {
      ...createDefaultAdaptivePromptConfig(),
      promptMode: 'compact',
      modelProfile: 'adobe_firefly',
    },
  };

  return { project, bottleScene };
}

/**
 * 7. Abstract Art — Geometric Fluid Composition
 *    Tests: non-photographic abstract art neutrality under Adobe Firefly & Universal.
 */
export function buildAbstractArtFixture(): {
  project: Project;
  abstractScene: Scene;
} {
  const project = createBlankProject(
    'Chromatic Resonance',
    'Non-representational geometric and fluid digital painting study.',
    'Pure abstract form and color.'
  );

  project.visualDna = {
    artisticStyle: 'Abstract non-representational geometric fluid painting on fine linen canvas',
    visualGenre: 'Abstract expressionist digital art',
    period: 'Contemporary abstract art',
    architecturalLanguage: '',
    characterDesign: 'None',
    environmentalDesign: 'Layered translucent pigment fields, intersecting cobalt arcs, and organic gold-leaf curves',
    materialsAndTextures: 'Fine woven linen canvas grain, layered acrylic glazes, subtle gold-leaf texture',
    colorPalette: [
      { id: 'ab1', name: 'Deep Ultramarine', hex: '#1B3B8C', usage: 'sweeping geometric arcs' },
      { id: 'ab2', name: 'Vermilion Pulse', hex: '#E6452E', usage: 'high-energy focal accents' },
      { id: 'ab3', name: 'Raw Linen', hex: '#F2ECE1', usage: 'negative canvas space' },
    ],
    colorGrading: 'Vibrant museum-grade pigment fidelity',
    saturationAndContrast: 'Rich saturated cobalt and vermilion pigments against raw linen',
    lightingDirectionIntensity: 'Even gallery surface illumination',
    atmosphericDensity: '',
    filmGrain: 'Fine canvas grain only; no photographic film grain',
    photographicTreatment: 'Flat graphic fine-art composition',
    visualRestrictions: 'No people, no photorealism, no film grain',
  };

  const abstractScene: Scene = {
    ...createNewScene(1),
    id: 'scn_abs_01',
    name: 'Cobalt Arc Study',
    narrativeDescription: 'Intersecting cobalt arcs and fluid vermilion pigment waves across raw linen canvas.',
    charactersInvolved: 'None',
    locationAndEnvironment: 'Abstract field of sweeping ultramarine curves, crisp geometric planes, and translucent vermilion fluid pours.',
    subjectAction: 'Static visual rhythm of overlapping abstract pigment shapes.',
    shotSize: 'medium_shot',
    cameraAngle: 'Frontal cenital',
    focalLength: '50mm',
    depthOfField: 'Plana',
    composition: 'Asymmetric golden-ratio balance of cobalt arcs and open raw linen negative space.',
    lighting: 'Even flat studio light showcasing acrylic texture.',
    negativeInstructions: 'No people, no photorealism, no film grain.',
    adaptivePrompt: {
      ...createDefaultAdaptivePromptConfig(),
      promptMode: 'compact',
      modelProfile: 'adobe_firefly',
    },
  };

  return { project, abstractScene };
}

/**
 * 8. Stylized 3D — Stylized Animated Character
 */
export function buildStylized3dFixture(): {
  project: Project;
  stylizedScene: Scene;
} {
  const project = createBlankProject(
    'Clockwork Harbor',
    'Stylized 3D animated feature with hand-painted PBR textures.',
    'Playful stylized 3D animation.'
  );

  project.visualDna = {
    artisticStyle: 'Stylized 3D animated feature film with hand-painted painterly textures and expressive sculpted shapes',
    visualGenre: 'Stylized 3D family adventure animation',
    period: 'Whimsical maritime steampunk town',
    architecturalLanguage: 'Tilted pastel harbor timber houses, copper lighthouse domes, cobbled piers',
    characterDesign:
      'Stylized 3D young inventor boy with oversized expressive eyes, brass goggles perched on messy auburn curls, patched teal sailing jacket',
    environmentalDesign: 'Sunlit seaside pier with bobbing wooden skiffs and floating seagulls',
    materialsAndTextures: 'Hand-painted stylized PBR wood, soft matte wool fabric, brushed warm brass',
    colorPalette: [
      { id: 's3d1', name: 'Harbor Teal', hex: '#2B7A78', usage: 'jacket and ocean accents' },
      { id: 's3d2', name: 'Sunset Apricot', hex: '#F4A261', usage: 'warm sky and sunlit facades' },
    ],
    colorGrading: 'Warm lively stylized animation color palette',
    saturationAndContrast: 'Vibrant cheerful saturation with clean readable silhouettes',
    lightingDirectionIntensity: 'Warm golden coastal sun with playful rim bounce light',
    atmosphericDensity: 'Light breezy sea mist over distant harbor cliffs',
    filmGrain: 'Clean stylized 3D render, no photographic grain',
    photographicTreatment: 'Expressive stylized 3D virtual lens depth',
    visualRestrictions: 'No photorealistic skin pores, no unintended anatomical or architectural artifacts',
  };

  const stylizedScene: Scene = {
    ...createNewScene(1),
    id: 'scn_s3d_01',
    name: 'Pier Discovery',
    narrativeDescription: 'The young inventor inspects a glowing brass compass on the sunlit harbor pier.',
    charactersInvolved:
      'Stylized 3D young inventor boy with expressive eyes, brass goggles on auburn hair, and patched teal sailing jacket.',
    locationAndEnvironment: 'Cobbled wooden maritime pier overlooking tilted pastel harbor houses and calm sparkling sea.',
    subjectAction: 'Holding up a miniature brass compass with an excited grin.',
    shotSize: 'medium_close_up',
    cameraAngle: 'A la altura de los ojos',
    focalLength: '50mm',
    depthOfField: 'Reducida',
    composition: 'Rule-of-thirds portrait with pastel harbor pier receding softly behind.',
    lighting: 'Warm coastal afternoon sunlight with soft teal bounce fill.',
    negativeInstructions: 'No unintended anatomical or architectural artifacts, no photorealistic skin pores.',
    adaptivePrompt: {
      ...createDefaultAdaptivePromptConfig(),
      promptMode: 'compact',
      modelProfile: 'midjourney',
    },
  };

  return { project, stylizedScene };
}

/**
 * 9. Monochrome with Selective Accent — Noir Black-and-White + Crimson Scarf
 *    Tests: zero false color conflict when monochrome DNA permits a crimson accent.
 */
export function buildMonochromeWithAccentFixture(): {
  project: Project;
  noirScene: Scene;
} {
  const project = createBlankProject(
    'Crimson Fog',
    'High-contrast black-and-white graphic noir with a single vivid crimson accent.',
    'Selective-color noir.'
  );

  project.visualDna = {
    artisticStyle: 'High-contrast monochrome black-and-white noir cinematography with selective vivid crimson accent',
    visualGenre: 'Neo-noir thriller',
    period: 'Mid-century European train station',
    architecturalLanguage: 'Vaulted cast-iron railway arches and wet cobblestone platforms',
    characterDesign: 'Detective in dark wool overcoat and fedora wearing a single vivid crimson silk scarf',
    environmentalDesign: 'Steam-filled train platform at midnight',
    materialsAndTextures: 'Heavy wool coat, wet cobblestones, smooth crimson silk',
    colorPalette: [
      { id: 'm1', name: 'Noir Charcoal', hex: '#141414', usage: 'deep monochrome shadows' },
      { id: 'm2', name: 'Silver Fog', hex: '#C8C8C8', usage: 'monochrome steam highlights' },
      { id: 'm3', name: 'Selective Crimson', hex: '#D91E2A', usage: 'single vivid crimson scarf accent' },
    ],
    colorGrading: 'High-contrast black-and-white monochrome preserving selective vivid crimson red accent',
    saturationAndContrast: 'Desaturated monochrome greyscale base with vivid crimson accent',
    lightingDirectionIntensity: 'Dramatic overhead platform lamp cutting through locomotive steam',
    atmosphericDensity: 'Dense billowing railway steam',
    filmGrain: 'Subtle organic silver-halide film grain',
    photographicTreatment: 'Classic anamorphic monochrome cinema lensing',
    visualRestrictions: 'No green or blue hues, no modern signage',
  };
  project.lockedDna = {
    ...createDefaultLockedDna(),
    colorPalette: true,
    colorGrading: true,
    saturationAndContrast: true,
  };

  const noirScene: Scene = {
    ...createNewScene(1),
    id: 'scn_noir_01',
    name: 'Platform Departure',
    narrativeDescription: 'Detective stands in swirling railway steam as his vivid crimson scarf catches the lamp light.',
    charactersInvolved: 'Detective in dark wool overcoat, tilted fedora, and vivid crimson silk scarf.',
    locationAndEnvironment: 'Steam-filled vintage railway platform with cast-iron arches.',
    subjectAction: 'Standing calmly watching a departing train.',
    shotSize: 'medium_shot',
    cameraAngle: 'A la altura de los ojos',
    focalLength: '50mm',
    depthOfField: 'Reducida',
    composition: 'Off-center silhouette framed against backlit railway steam.',
    lighting: 'Hard overhead station lamp highlighting the vivid crimson scarf against monochrome steam.',
    negativeInstructions: 'No green or blue hues, no modern signage.',
    adaptivePrompt: {
      ...createDefaultAdaptivePromptConfig(),
      promptMode: 'balanced',
      modelProfile: 'google_flow_nano_banana',
    },
  };

  return { project, noirScene };
}

/**
 * 10. Fully Saturated Pop-Art / Tropical Style
 *     Tests: zero saturation dampening or muted/ochre defaults.
 */
export function buildFullySaturatedFixture(): {
  project: Project;
  saturatedScene: Scene;
} {
  const project = createBlankProject(
    'Tropic Pop',
    'Hyper-saturated vibrant pop-art editorial world.',
    'Unapologetically vivid color saturation.'
  );

  project.visualDna = {
    artisticStyle: 'Hyper-saturated vibrant pop-art digital illustration with bold glossy color blocks',
    visualGenre: 'Pop-art graphic illustration',
    period: 'Retro-futuristic summer',
    architecturalLanguage: 'Pastel-pink poolside geometric arches and turquoise mosaic tiles',
    characterDesign: 'Stylish roller-skater wearing tangerine visor, electric lime windbreaker, and magenta skates',
    environmentalDesign: 'Sun-drenched tropical boardwalk lined with vivid palm silhouettes',
    materialsAndTextures: 'Glossy vinyl, vibrant ceramic pool tiles, crisp graphic ink shading',
    colorPalette: [
      { id: 'sat1', name: 'Hot Magenta', hex: '#FF1493', usage: 'roller skates and signage' },
      { id: 'sat2', name: 'Electric Turquoise', hex: '#00E5FF', usage: 'poolside tile and sky' },
      { id: 'sat3', name: 'Tangerine Sun', hex: '#FF6D00', usage: 'visor and graphic accents' },
    ],
    colorGrading: 'Hyper-saturated vibrant chromatic pop with bold primary contrast',
    saturationAndContrast: 'Maximum vibrant saturation and punchy graphic contrast',
    lightingDirectionIntensity: 'Bright high-noon tropical sunshine with crisp graphic shadows',
    atmosphericDensity: 'Clear bright tropical air',
    filmGrain: 'Clean smooth graphic finish, no film grain',
    photographicTreatment: 'Bold graphic illustration framing',
    visualRestrictions: 'No dull muted tones, no desaturated colors',
  };

  const saturatedScene: Scene = {
    ...createNewScene(1),
    id: 'scn_sat_01',
    name: 'Boardwalk Glide',
    narrativeDescription: 'Roller-skater glides past turquoise mosaic arches under blazing sun.',
    charactersInvolved: 'Stylish roller-skater in tangerine visor, electric lime windbreaker, and hot magenta skates.',
    locationAndEnvironment: 'Vibrant tropical poolside boardwalk with electric turquoise tiles and hot pink geometric arches.',
    subjectAction: 'Gliding smoothly along the boardwalk with buoyant energy.',
    shotSize: 'full_shot',
    cameraAngle: 'Contrapicado suave',
    focalLength: '35mm',
    depthOfField: 'Profunda',
    composition: 'Dynamic diagonal boardwalk framing packed with vivid color blocks.',
    lighting: 'Bright saturated midday sun.',
    negativeInstructions: 'No dull muted tones, no desaturated colors.',
    adaptivePrompt: {
      ...createDefaultAdaptivePromptConfig(),
      promptMode: 'compact',
      modelProfile: 'universal',
    },
  };

  return { project, saturatedScene };
}
