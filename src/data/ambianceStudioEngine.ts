import {
  AMBIANCE_DIRECTOR_TEMPLATE,
  resolveAmbianceReferencePolicy,
  type AmbianceTemplateSlot,
} from './ambianceTemplate';
import { createDefaultLockedDna } from './catalogs';
import { createAmbianceMasterTemplateScenes } from './seedProject';
import type {
  AmbianceCreationMode,
  AmbianceFidelityMode,
  AmbianceMotionMood,
  AmbianceWorldArchetype,
  AmbianceWorldConceptSpec,
  AmbianceWorldProfile,
  AnimationIntensityId,
  CameraMovementId,
  Project,
  Scene,
  VisualReference,
} from '../types/project';

export type ConcreteAmbianceArchetype = Exclude<AmbianceWorldArchetype, 'random'>;

export interface AmbianceArchetypeOption {
  id: AmbianceWorldArchetype;
  labelEs: string;
  shortLabelEs: string;
  hintEs: string;
  defaultSoundscapeEs: string;
}

export const AMBIANCE_ARCHETYPE_OPTIONS: readonly AmbianceArchetypeOption[] = [
  {
    id: 'nature',
    labelEs: 'Naturaleza y Bosque',
    shortLabelEs: 'Naturaleza',
    hintEs: 'Bosques brumosos, cascadas, lluvia en hojas y claros serenos',
    defaultSoundscapeEs:
      'Lluvia suave en hojas, brisa entre árboles y arroyo constante en segundo plano; cero música.',
  },
  {
    id: 'sacred',
    labelEs: 'Santuario y Templo',
    shortLabelEs: 'Santuario',
    hintEs: 'Piedra antigua, claustros, incienso, luz filtrada y agua quieta',
    defaultSoundscapeEs:
      'Eco sereno de gotas sobre piedra antigua, viento suave entre arcos y crepitar lejano de velas; cero música.',
  },
  {
    id: 'cyber_rain',
    labelEs: 'Lluvia Cyberpunk',
    shortLabelEs: 'Cyber Lluvia',
    hintEs: 'Callejones nocturnos mojados, neón tenue, vapor y ventanales con lluvia',
    defaultSoundscapeEs:
      'Lluvia constante sobre pavimento mojado y ventanales, zumbido distante de ventilación urbana; cero música.',
  },
  {
    id: 'cosmic',
    labelEs: 'Cósmico y Lunar',
    shortLabelEs: 'Cósmico',
    hintEs: 'Horizontes nocturnos, nebulosas silenciosas, mares de nubes y luz de luna',
    defaultSoundscapeEs:
      'Viento nocturno profundo, oleaje lejano y silencio atmosférico abierto; cero música.',
  },
  {
    id: 'cozy_interior',
    labelEs: 'Refugio Acogedor',
    shortLabelEs: 'Refugio',
    hintEs: 'Cabañas, bibliotecas con chimenea, ventanas empañadas y té humeante',
    defaultSoundscapeEs:
      'Crepitar cálido de chimenea de leña y lluvia constante golpeando el cristal de la ventana; cero música.',
  },
  {
    id: 'random',
    labelEs: 'Sorpresa / Al azar',
    shortLabelEs: 'Al azar',
    hintEs: 'Inventa un mundo sensorial inesperado combinando clima, arquitectura y luz',
    defaultSoundscapeEs:
      'Ambiente natural inmersivo fiel a la escena (viento, agua o lluvia), estrictamente sin música.',
  },
];

export interface AmbianceMotionMoodOption {
  id: AmbianceMotionMood;
  labelEs: string;
  hintEs: string;
}

export const AMBIANCE_MOTION_MOOD_OPTIONS: readonly AmbianceMotionMoodOption[] = [
  {
    id: 'ultra_still',
    labelEs: 'Ultra Quieto (Trípode)',
    hintEs: 'Cámara prácticamente fija en todas las escenas; solo respira el clima y la luz.',
  },
  {
    id: 'gentle_drift',
    labelEs: 'Deriva Suave (Ideal)',
    hintEs: 'Escena 00 bloqueada en trípode y escenas 01–08 con deslizamiento hipnótico muy lento.',
  },
  {
    id: 'cinematic_slow',
    labelEs: 'Recorrido Lento',
    hintEs: 'Escena 00 fija + travellings y paneos atmosféricos contemplativos en Escenas 01–08.',
  },
];

export const AMBIANCE_SOUNDSCAPE_PRESETS: readonly { labelEs: string; value: string }[] = [
  {
    labelEs: 'Lluvia suave y hojas',
    value: 'Lluvia fina constante cayendo sobre hojas y piedra húmeda, brisa suave; sin música ni voces.',
  },
  {
    labelEs: 'Chimenea + lluvia ventana',
    value: 'Crepitar íntimo de leña en chimenea con lluvia constante contra los cristales; sin música ni voces.',
  },
  {
    labelEs: 'Viento y oleaje nocturno',
    value: 'Oleaje rítmico distante, brisa marina fresca y calma nocturna profunda; sin música ni voces.',
  },
  {
    labelEs: 'Arroyo y bosque profundo',
    value: 'Corriente cristalina de arroyo sobre rocas, brisa entre pinos y fauna sutil lejana; sin música ni voces.',
  },
  {
    labelEs: 'Lluvia nocturna en ciudad',
    value: 'Lluvia continua sobre asfalto y techos metálicos, murmullo lejano del viento entre edificios; sin música ni voces.',
  },
];

interface AmbianceConceptSeed {
  archetype: ConcreteAmbianceArchetype;
  codename: string;
  titleEs: string;
  summaryEs: string;
  environmentPromptEn: string;
  architecturePromptEn: string;
  lightingPromptEn: string;
  atmospherePromptEn: string;
  soundscapeEs: string;
  paletteColors: { name: string; hex: string }[];
}

const AMBIANCE_WORLD_CONCEPT_POOL: readonly AmbianceConceptSeed[] = [
  {
    archetype: 'nature',
    codename: 'AMB-NAT-01',
    titleEs: 'Valle de Cedros en Lluvia Suave',
    summaryEs: 'Sendero de piedra musgosa entre cedros milenarios, arroyos cristalinos y niebla suspendida.',
    environmentPromptEn: 'Ancient misty cedar forest valley with moss-covered stone paths, shallow crystal streams, and lush ferns under soft steady drizzle.',
    architecturePromptEn: 'Weathered timber footbridges, hand-stacked moss stone lanterns, and low wooden rain pavilions integrated into the forest slope.',
    lightingPromptEn: 'Soft overcast silver-blue morning light filtering through dense canopy mist with subtle warm lantern glow.',
    atmospherePromptEn: 'Cool damp forest air, drifting low valley fog, gentle rain droplets rippling on stream water.',
    soundscapeEs: 'Lluvia suave en hojas de cedro, arroyo constante sobre piedras y brisa húmeda; sin música.',
    paletteColors: [
      { name: 'Cedro húmedo', hex: '#23352D' },
      { name: 'Musgo bruma', hex: '#4B6B58' },
      { name: 'Niebla plata', hex: '#A8B9BD' },
      { name: 'Linterna ámbar', hex: '#D89B4C' },
    ],
  },
  {
    archetype: 'sacred',
    codename: 'AMB-SAC-01',
    titleEs: 'Claustro de Piedra y Estanque Quieto',
    summaryEs: 'Arcos monumentales erosionados por el tiempo rodeando un espejo de agua bajo lluvia fina.',
    environmentPromptEn: 'Quiet ancient stone cloister courtyard centered around a dark reflective rain pool with wet limestone paving and subtle moss.',
    architecturePromptEn: 'Carved monolithic limestone arches, weathered stone colonnades, bronze rain chains, and recessed candle alcoves.',
    lightingPromptEn: 'Diffused twilight blue-gray sky overhead balanced by gentle warm flickering oil-lamp reflections on wet stone.',
    atmospherePromptEn: 'Reverent still air, thin veil of rain mist curling past stone pillars, gentle water ripples.',
    soundscapeEs: 'Gotas constantes sobre estanque de piedra, eco suave en claustro y brisa serena; sin música.',
    paletteColors: [
      { name: 'Basalto mojado', hex: '#1F262E' },
      { name: 'Piedra caliza', hex: '#7A7D7A' },
      { name: 'Musgo antiguo', hex: '#385143' },
      { name: 'Llama cálida', hex: '#DF9843' },
    ],
  },
  {
    archetype: 'cyber_rain',
    codename: 'AMB-CYB-01',
    titleEs: 'Mirador Nocturno de Lluvia y Neón Tenue',
    summaryEs: 'Balcón cubierto frente a una megaciudad lluviosa con reflejos cian y ámbar en el pavimento.',
    environmentPromptEn: 'Rain-soaked futuristic elevated walkway and sheltered glass balcony overlooking a tranquil neon-lit metropolis at 2 AM.',
    architecturePromptEn: 'Brutalist wet concrete overhangs, rain-streaked glass railings, humming aluminum vents, and soft distant vertical signage.',
    lightingPromptEn: 'Moody midnight rain lighting with diffused cyan, deep teal, and restrained warm amber reflections across wet surfaces.',
    atmospherePromptEn: 'Steady night rain, rising steam from rooftop vents, soft wet bokeh in the distant skyline.',
    soundscapeEs: 'Lluvia nocturna constante sobre metal y vidrio, zumbido lejano de ventilación urbana; sin música.',
    paletteColors: [
      { name: 'Asfalto noche', hex: '#10151D' },
      { name: 'Cian lluvia', hex: '#38A3C7' },
      { name: 'Ámbar reflejo', hex: '#D68A3E' },
      { name: 'Niebla acero', hex: '#52657A' },
    ],
  },
  {
    archetype: 'cosmic',
    codename: 'AMB-COS-01',
    titleEs: 'Observatorio del Mar de Nubes Lunar',
    summaryEs: 'Terraza silenciosa sobre un océano de nubes iluminado por una luna enorme y estrellas claras.',
    environmentPromptEn: 'High-altitude tranquil stone observatory terrace floating above a slow-moving sea of silver-blue clouds beneath a luminous full moon.',
    architecturePromptEn: 'Minimalist pale obsidian balustrades, brass astronomical rings, and smooth rain-slicked viewing steps.',
    lightingPromptEn: 'Pure silvery moonlight casting crisp soft shadows across dark stone with faint warm interior lantern glow.',
    atmospherePromptEn: 'Crisp high-altitude night air, slow drifting cloud ocean, subtle twinkling starlight.',
    soundscapeEs: 'Viento nocturno profundo y constante en las alturas con silencio atmosférico puro; sin música.',
    paletteColors: [
      { name: 'Índigo profundo', hex: '#111829' },
      { name: 'Plata lunar', hex: '#B9CBE0' },
      { name: 'Nube azulada', hex: '#4B6485' },
      { name: 'Latón suave', hex: '#C79B59' },
    ],
  },
  {
    archetype: 'cozy_interior',
    codename: 'AMB-COZ-01',
    titleEs: 'Cabaña de Lectura con Chimenea y Lluvia',
    summaryEs: 'Interior de madera cálida junto a un gran ventanal cubierto de gotas y fuego crepitante.',
    environmentPromptEn: 'Intimate warm timber study cabin with a large rain-streaked panoramic window overlooking misty pine woods and a glowing stone hearth.',
    architecturePromptEn: 'Hand-hewn cedar beams, floor-to-ceiling bookshelves, deep wool armchair, ceramic tea mug with gentle steam, and stone fireplace.',
    lightingPromptEn: 'Warm golden firelight and soft brass table-lamp pools contrasting against cool rainy twilight blue outside the glass.',
    atmospherePromptEn: 'Cozy tranquil indoor stillness, curling tea steam, flickering embers, steady raindrops sliding down glass.',
    soundscapeEs: 'Crepitar suave de chimenea de leña y lluvia constante golpeando el ventanal; sin música.',
    paletteColors: [
      { name: 'Cedro cálido', hex: '#4A2F21' },
      { name: 'Brasa ámbar', hex: '#E08C3E' },
      { name: 'Crepuscular azul', hex: '#283B4E' },
      { name: 'Lana crema', hex: '#CFC2AE' },
    ],
  },
];

export function rollAmbianceWorldConcept(
  archetype: AmbianceWorldArchetype,
  previousConceptId?: string | null,
  now = Date.now()
): AmbianceWorldConceptSpec {
  const candidates =
    archetype === 'random'
      ? [...AMBIANCE_WORLD_CONCEPT_POOL]
      : AMBIANCE_WORLD_CONCEPT_POOL.filter((item) => item.archetype === archetype);

  const pool = candidates.length > 0 ? candidates : [...AMBIANCE_WORLD_CONCEPT_POOL];
  const filtered = pool.length > 1 ? pool.filter((c) => c.codename !== previousConceptId) : pool;
  const pick = filtered[Math.floor(Math.random() * filtered.length)] ?? pool[0];

  return {
    id: `amb_concept_${pick.codename}_${now}`,
    codename: pick.codename,
    resolvedArchetype: pick.archetype,
    titleEs: pick.titleEs,
    summaryEs: pick.summaryEs,
    environmentPromptEn: pick.environmentPromptEn,
    architecturePromptEn: pick.architecturePromptEn,
    lightingPromptEn: pick.lightingPromptEn,
    atmospherePromptEn: pick.atmospherePromptEn,
    soundscapeEs: pick.soundscapeEs,
    paletteColors: pick.paletteColors,
    createdAt: now,
  };
}

export function isAmbianceSeedReference(ref: VisualReference): boolean {
  return (
    ref.id.startsWith('ref_ambiance_seed_') ||
    Boolean(ref.tags?.includes('ambiance_seed')) ||
    (ref.category === 'master' && /semilla|maestra|seed/i.test(ref.name))
  );
}

export function isAmbianceMoodReference(ref: VisualReference): boolean {
  return (
    ref.id.startsWith('ref_ambiance_mood_') ||
    Boolean(ref.tags?.includes('ambiance_mood'))
  );
}

export function isAmbianceStoryboardSceneRef(ref: VisualReference): boolean {
  return (
    ref.id.startsWith('ref_ambiance_sb_scene_') ||
    Boolean(ref.tags?.includes('ambiance_storyboard_chain'))
  );
}

export function getAmbianceStoryboardRefSceneNumber(ref: VisualReference): number | null {
  const match = ref.id.match(/^ref_ambiance_sb_scene_(\d+)/);
  if (match) return parseInt(match[1], 10);
  return null;
}

export function getAmbianceLibraryReferences(project: Project): {
  seedRef: VisualReference | null;
  moodRef: VisualReference | null;
  storyboardRefs: VisualReference[];
} {
  const active = project.references.filter((r) => !r.archived);
  const seedRef =
    active.find((r) => isAmbianceSeedReference(r)) ??
    active.find((r) => r.category === 'master' && !isAmbianceStoryboardSceneRef(r)) ??
    null;
  const moodRef =
    active.find((r) => isAmbianceMoodReference(r)) ??
    active.find(
      (r) =>
        r.id !== seedRef?.id &&
        !isAmbianceStoryboardSceneRef(r) &&
        (r.category === 'atmosphere' || r.category === 'color_palette')
    ) ??
    null;
  const storyboardRefs = active.filter((r) => isAmbianceStoryboardSceneRef(r));
  return { seedRef, moodRef, storyboardRefs };
}

function resolveMotionForScene(
  slot: AmbianceTemplateSlot,
  mood: AmbianceMotionMood
): { cameraMovement: CameraMovementId; intensity: AnimationIntensityId } {
  if (slot.number === 0) {
    return { cameraMovement: 'static', intensity: 'subtle' };
  }
  if (mood === 'ultra_still') {
    return { cameraMovement: 'static', intensity: 'subtle' };
  }
  if (mood === 'cinematic_slow') {
    return {
      cameraMovement:
        slot.recommendedCameraMovement === 'static' ? 'dolly_in' : slot.recommendedCameraMovement,
      intensity: 'moderate',
    };
  }
  return {
    cameraMovement: slot.recommendedCameraMovement,
    intensity: 'subtle',
  };
}

function getSceneActiveImage(scene: Scene): { dataUrl: string; fileName: string } | null {
  if (!scene.versions.length) return null;
  const active =
    scene.versions.find((v) => v.id === scene.activeVersionId) ??
    scene.versions[scene.versions.length - 1];
  if (!active?.dataUrl) return null;
  return { dataUrl: active.dataUrl, fileName: active.fileName || `escena_${scene.number}.jpg` };
}

/**
 * Automatically chains uploaded Ambiance Storyboard images (Scene 00 -> 01..08,
 * plus adjacent scene continuity) so later scenes stay cohesive with generated frames.
 */
export function syncAmbianceStoryboardContinuity(
  project: Project,
  now = Date.now()
): { updatedProject: Project; anchoredSceneNumbers: number[]; linkedSceneCount: number } {
  if (project.productionType !== 'ambiance') {
    return { updatedProject: project, anchoredSceneNumbers: [], linkedSceneCount: 0 };
  }

  const { seedRef, moodRef } = getAmbianceLibraryReferences(project);
  const nonStoryboardRefs = project.references.filter((r) => !isAmbianceStoryboardSceneRef(r));

  const anchoredSceneNumbers: number[] = [];
  const storyboardRefsByScene = new Map<number, VisualReference>();

  for (const scene of project.scenes) {
    const img = getSceneActiveImage(scene);
    if (!img) continue;
    anchoredSceneNumbers.push(scene.number);
    const sbRef: VisualReference = {
      id: `ref_ambiance_sb_scene_${String(scene.number).padStart(2, '0')}`,
      category: scene.number === 0 ? 'master' : 'atmosphere',
      role: scene.number === 0 ? 'aesthetic' : 'architecture',
      name: `Storyboard Esc. ${String(scene.number).padStart(2, '0')} · ${scene.name}`,
      description:
        scene.number === 0
          ? 'Fotograma maestro de Escena 00 (Loop fijo) usado como ancla de color, clima y mundo.'
          : `Fotograma aprobado de Escena ${String(scene.number).padStart(2, '0')} enlazado para continuidad ambiental.`,
      priority: scene.number === 0 ? 5 : 4,
      dataUrl: img.dataUrl,
      fileName: img.fileName,
      mimeType: 'image/jpeg',
      uploadedAt: now,
      tags: ['ambiance_storyboard_chain', `scene_${scene.number}`],
    };
    storyboardRefsByScene.set(scene.number, sbRef);
  }

  const nextRefs = [...nonStoryboardRefs, ...Array.from(storyboardRefsByScene.values())];
  let linkedSceneCount = 0;

  const nextScenes = project.scenes.map((scene) => {
    const policy = resolveAmbianceReferencePolicy(scene.number);
    const desiredIds: string[] = [];

    if (seedRef) {
      desiredIds.push(seedRef.id);
    } else if (storyboardRefsByScene.has(0) && scene.number > 0) {
      desiredIds.push(storyboardRefsByScene.get(0)!.id);
    }

    if (moodRef && scene.number > 0) {
      desiredIds.push(moodRef.id);
    }

    // Chain previous generated scene as secondary continuity reference on Scenes 02..08
    if (scene.number >= 2 && policy !== 'exact_clone') {
      const prevAnchor = storyboardRefsByScene.get(scene.number - 1);
      if (prevAnchor && !desiredIds.includes(prevAnchor.id)) {
        desiredIds.push(prevAnchor.id);
      }
    }

    const deduped = Array.from(new Set(desiredIds)).slice(0, 3);
    const changed =
      deduped.length !== scene.selectedReferenceIds.length ||
      deduped.some((id, idx) => scene.selectedReferenceIds[idx] !== id);
    if (changed) linkedSceneCount += 1;

    return {
      ...scene,
      selectedReferenceIds: deduped.length > 0 ? deduped : scene.selectedReferenceIds,
      generatedPrompt: scene.isPromptManuallyEdited ? scene.generatedPrompt : '',
    };
  });

  return {
    updatedProject: {
      ...project,
      references: nextRefs,
      scenes: nextScenes,
      updatedAt: now,
    },
    anchoredSceneNumbers,
    linkedSceneCount,
  };
}

export function replaceAmbianceSlotReference(
  project: Project,
  slot: 'seed' | 'mood',
  imageData: { dataUrl: string; fileName: string; name?: string } | null,
  options?: { clearOldStoryboardOnSeedSwap?: boolean; now?: number }
): Project {
  const now = options?.now ?? Date.now();
  const isTargetSlot = (ref: VisualReference) =>
    slot === 'seed' ? isAmbianceSeedReference(ref) : isAmbianceMoodReference(ref);

  let nextRefs = project.references.filter((r) => !isTargetSlot(r));
  let newRef: VisualReference | null = null;

  if (imageData) {
    newRef = {
      id:
        slot === 'seed'
          ? `ref_ambiance_seed_${now}`
          : `ref_ambiance_mood_${now}`,
      category: slot === 'seed' ? 'master' : 'atmosphere',
      role: 'aesthetic',
      name:
        imageData.name?.trim() ||
        (slot === 'seed'
          ? `Imagen Semilla Maestra · ${imageData.fileName}`
          : `Atmósfera Secundaria · ${imageData.fileName}`),
      description:
        slot === 'seed'
          ? 'Imagen semilla maestra de Ambiance: fija Escena 00 en loop estático y guía paleta, luz y clima en Escenas 01–08.'
          : 'Referencia secundaria de clima, textura y luz para enriquecer el mundo Ambiance.',
      priority: slot === 'seed' ? 5 : 4,
      dataUrl: imageData.dataUrl,
      fileName: imageData.fileName,
      mimeType: imageData.dataUrl.startsWith('data:image/png') ? 'image/png' : 'image/jpeg',
      uploadedAt: now,
      tags: [slot === 'seed' ? 'ambiance_seed' : 'ambiance_mood'],
    };
    nextRefs = [newRef, ...nextRefs];
  }

  let nextScenes =
    project.scenes.length >= 9 && project.scenes[0]?.number === 0
      ? [...project.scenes]
      : createAmbianceMasterTemplateScenes(
          newRef ? [newRef.id] : [],
          project.ambianceAspectRatio ?? '16:9'
        );

  if (slot === 'seed') {
    nextScenes = nextScenes.map((scene) => {
      if (scene.number === 0) {
        if (imageData && newRef) {
          const seedVer = {
            id: `ver_seed_${now}`,
            label: 'Semilla v1',
            dataUrl: imageData.dataUrl,
            fileName: imageData.fileName,
            uploadedAt: now,
            notes: 'Imagen semilla fijada automáticamente en Escena 00 (Loop maestro).',
          };
          return {
            ...scene,
            versions: [seedVer],
            activeVersionId: seedVer.id,
            status: 'approved' as const,
            selectedReferenceIds: [newRef.id],
            generatedPrompt: '',
            isPromptManuallyEdited: false,
          };
        }
        return {
          ...scene,
          versions: [],
          activeVersionId: null,
          status: 'draft' as const,
          selectedReferenceIds: [],
          generatedPrompt: '',
          isPromptManuallyEdited: false,
        };
      }
      const clearedVersions = options?.clearOldStoryboardOnSeedSwap
        ? { versions: [], activeVersionId: null, status: 'draft' as const }
        : {};
      return {
        ...scene,
        ...clearedVersions,
        generatedPrompt: scene.isPromptManuallyEdited ? scene.generatedPrompt : '',
      };
    });
  }

  const baseUpdated: Project = {
    ...project,
    productionType: 'ambiance',
    ambianceMode: slot === 'seed' && imageData ? 'seed_reference' : project.ambianceMode ?? 'seed_reference',
    coverImageUrl: slot === 'seed' && imageData ? imageData.dataUrl : project.coverImageUrl,
    references: nextRefs,
    scenes: nextScenes,
    updatedAt: now,
  };

  return syncAmbianceStoryboardContinuity(baseUpdated, now).updatedProject;
}

export function applyAmbianceWorldProfileToProject(
  project: Project,
  profile: AmbianceWorldProfile,
  now = Date.now()
): Project {
  const palette =
    profile.dominantColors && profile.dominantColors.length > 0
      ? profile.dominantColors.map((c, idx) => ({
          id: `amb_sw_${now}_${idx}`,
          name: c.name,
          hex: c.hex,
        }))
      : project.visualDna.colorPalette;

  const nextVisualDna = {
    ...project.visualDna,
    environmentalDesign: profile.environmentSummaryEs || project.visualDna.environmentalDesign,
    architecturalLanguage: profile.architectureSummaryEs || project.visualDna.architecturalLanguage,
    lightingDirectionIntensity:
      profile.lightingSummaryEs || project.visualDna.lightingDirectionIntensity,
    atmosphericDensity: profile.weatherAndAtmosphereEs || project.visualDna.atmosphericDensity,
    materialsAndTextures: profile.materialsAndTexturesEs || project.visualDna.materialsAndTextures,
    colorPalette: palette,
  };

  const nextLocked = {
    ...createDefaultLockedDna(false),
    ...project.lockedDna,
    colorPalette: true,
    lightingDirectionIntensity: true,
    atmosphericDensity: true,
    environmentalDesign: true,
    architecturalLanguage: true,
    materialsAndTextures: true,
  };

  const nextSoundscape =
    profile.soundscapeSuggestionEs?.trim() || project.ambianceSoundscapeNote || '';

  const nextScenes = project.scenes.map((scene) => {
    const isZero = scene.number === 0;
    return {
      ...scene,
      lighting: profile.lightingSummaryEs || scene.lighting,
      locationAndEnvironment: isZero
        ? profile.environmentSummaryEs || scene.locationAndEnvironment
        : scene.locationAndEnvironment,
      generatedPrompt: scene.isPromptManuallyEdited ? scene.generatedPrompt : '',
      animation: {
        ...scene.animation,
        environmentalMovement: isZero
          ? `${profile.scene00LoopCueEs || 'Subtle seamless atmospheric loop.'} ${nextSoundscape}`.trim()
          : `${profile.weatherAndAtmosphereEs || scene.animation.environmentalMovement} ${nextSoundscape}`.trim(),
        generatedPrompt: scene.animation.isPromptManuallyEdited
          ? scene.animation.generatedPrompt
          : '',
      },
    };
  });

  return {
    ...project,
    ambianceWorldProfile: profile,
    ambianceSoundscapeNote: nextSoundscape,
    visualDna: nextVisualDna,
    lockedDna: nextLocked,
    scenes: nextScenes,
    updatedAt: now,
  };
}

export function applyAmbianceStudioConfig(
  project: Project,
  options: {
    mode?: AmbianceCreationMode;
    archetype?: AmbianceWorldArchetype;
    aspectRatio?: '16:9' | '9:16';
    motionMood?: AmbianceMotionMood;
    fidelityMode?: AmbianceFidelityMode;
    soundscapeNote?: string;
    customNote?: string;
    rerollConcept?: boolean;
    clearStoryboard?: boolean;
    now?: number;
  }
): Project {
  const now = options.now ?? Date.now();
  const nextMode: AmbianceCreationMode =
    options.mode ?? project.ambianceMode ?? 'seed_reference';
  const nextArchetype: AmbianceWorldArchetype =
    options.archetype ?? project.ambianceArchetype ?? 'nature';
  const nextAspectRatio: '16:9' | '9:16' =
    options.aspectRatio ?? project.ambianceAspectRatio ?? '16:9';
  const nextMotionMood: AmbianceMotionMood =
    options.motionMood ?? project.ambianceMotionMood ?? 'gentle_drift';
  const nextFidelityMode: AmbianceFidelityMode =
    options.fidelityMode ?? project.ambianceFidelityMode ?? 'balanced_expansion';

  const archetypeMeta =
    AMBIANCE_ARCHETYPE_OPTIONS.find((a) => a.id === nextArchetype) ??
    AMBIANCE_ARCHETYPE_OPTIONS[0];

  let nextConcept = project.ambianceWorldConcept ?? null;
  if (
    nextMode === 'free_world' &&
    (options.rerollConcept || !nextConcept || (options.archetype && options.archetype !== project.ambianceArchetype))
  ) {
    nextConcept = rollAmbianceWorldConcept(nextArchetype, nextConcept?.codename ?? null, now);
  }

  const nextSoundscapeNote =
    options.soundscapeNote !== undefined
      ? options.soundscapeNote
      : options.rerollConcept && nextConcept
        ? nextConcept.soundscapeEs
        : project.ambianceSoundscapeNote || archetypeMeta.defaultSoundscapeEs;

  const nextCustomNote =
    options.customNote !== undefined ? options.customNote : project.ambianceCustomNote ?? '';

  const { seedRef, moodRef } = getAmbianceLibraryReferences(project);
  const baseRefIds = [seedRef?.id, moodRef?.id].filter((id): id is string => Boolean(id));

  let scenes =
    project.scenes.length >= 9 && project.scenes[0]?.number === 0
      ? [...project.scenes]
      : createAmbianceMasterTemplateScenes(baseRefIds, nextAspectRatio);

  scenes = scenes.map((scene) => {
    const slot =
      AMBIANCE_DIRECTOR_TEMPLATE.find((s) => s.number === scene.number) ??
      AMBIANCE_DIRECTOR_TEMPLATE[0];
    const motion = resolveMotionForScene(slot, nextMotionMood);
    const envWithConcept =
      nextMode === 'free_world' && nextConcept
        ? `${nextConcept.environmentPromptEn} ${nextConcept.architecturePromptEn}`.trim()
        : scene.locationAndEnvironment;

    return {
      ...scene,
      aspectRatio: nextAspectRatio,
      locationAndEnvironment: envWithConcept || scene.locationAndEnvironment,
      lighting:
        nextMode === 'free_world' && nextConcept
          ? nextConcept.lightingPromptEn
          : scene.lighting,
      customDirectionBrief: nextCustomNote || scene.customDirectionBrief,
      ...(options.clearStoryboard
        ? { versions: [], activeVersionId: null, status: 'draft' as const }
        : {}),
      generatedPrompt: scene.isPromptManuallyEdited ? scene.generatedPrompt : '',
      animation: {
        ...scene.animation,
        cameraMovement: motion.cameraMovement,
        intensity: motion.intensity,
        environmentalMovement: `${
          nextMode === 'free_world' && nextConcept
            ? nextConcept.atmospherePromptEn
            : scene.animation.environmentalMovement || 'Subtle tranquil natural atmospheric motion.'
        } ${nextSoundscapeNote}`.trim(),
        generatedPrompt: scene.animation.isPromptManuallyEdited
          ? scene.animation.generatedPrompt
          : '',
      },
    };
  });

  const nextVisualDna =
    nextMode === 'free_world' && nextConcept
      ? {
          ...project.visualDna,
          environmentalDesign: nextConcept.environmentPromptEn,
          architecturalLanguage: nextConcept.architecturePromptEn,
          lightingDirectionIntensity: nextConcept.lightingPromptEn,
          atmosphericDensity: nextConcept.atmospherePromptEn,
          colorPalette: nextConcept.paletteColors.map((c, idx) => ({
            id: `amb_csw_${now}_${idx}`,
            name: c.name,
            hex: c.hex,
          })),
        }
      : project.visualDna;

  const updated: Project = {
    ...project,
    productionType: 'ambiance',
    ambianceMode: nextMode,
    ambianceArchetype: nextArchetype,
    ambianceAspectRatio: nextAspectRatio,
    ambianceMotionMood: nextMotionMood,
    ambianceFidelityMode: nextFidelityMode,
    ambianceSoundscapeNote: nextSoundscapeNote,
    ambianceCustomNote: nextCustomNote,
    ambianceWorldConcept: nextConcept,
    visualDna: nextVisualDna,
    scenes,
    updatedAt: now,
  };

  return syncAmbianceStoryboardContinuity(updated, now).updatedProject;
}

export function resetAmbianceProjectFromScratch(
  project: Project,
  options?: {
    archetype?: AmbianceWorldArchetype;
    aspectRatio?: '16:9' | '9:16';
    now?: number;
  }
): Project {
  const now = options?.now ?? Date.now();
  const archetype = options?.archetype ?? project.ambianceArchetype ?? 'nature';
  const aspectRatio = options?.aspectRatio ?? project.ambianceAspectRatio ?? '16:9';
  const archetypeMeta =
    AMBIANCE_ARCHETYPE_OPTIONS.find((a) => a.id === archetype) ??
    AMBIANCE_ARCHETYPE_OPTIONS[0];

  return {
    ...project,
    productionType: 'ambiance',
    ambianceMode: 'seed_reference',
    ambianceArchetype: archetype,
    ambianceAspectRatio: aspectRatio,
    ambianceMotionMood: 'gentle_drift',
    ambianceFidelityMode: 'balanced_expansion',
    ambianceSoundscapeNote: archetypeMeta.defaultSoundscapeEs,
    ambianceCustomNote: '',
    ambianceWorldConcept: null,
    ambianceWorldProfile: null,
    coverImageUrl: '',
    references: [],
    scenes: createAmbianceMasterTemplateScenes([], aspectRatio),
    updatedAt: now,
  };
}
