import {
  AMBIANCE_DIRECTOR_TEMPLATE,
  getAmbianceGeneratedSlots,
} from './ambianceTemplate';
import {
  createDefaultAdaptivePromptConfig,
  createDefaultCinematicEffectsConfig,
  createDefaultLockedDna,
  createDefaultSceneFramingControl,
  DNA_STYLE_PRESETS,
  VISUAL_CONTINUITY_DEFAULT_INSTRUCTION,
} from './catalogs';
import {
  applySonyProductNameToTechVehicleVisualDna,
  applyTechVehicleMasterTemplateToProject,
  getTechVehicleTemplate,
} from './techVehicleTemplate';
import type {
  AspectRatioId,
  Project,
  ProjectProductionType,
  Scene,
  TechVehicleSubtype,
  VisualDna,
  VisualReference,
} from '../types/project';

function createEmptyVisualDna(): VisualDna {
  return {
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
    visualRestrictions: '',
  };
}

function uid(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createNewScene(
  number: number,
  defaultReferenceIds: string[] = [],
  aspectRatio: AspectRatioId = '9:16'
): Scene {
  return {
    id: uid(`scene_${number}`),
    number,
    name: `Escena ${String(number).padStart(2, '0')}`,
    status: 'draft',
    durationSeconds: 5,
    aspectRatio,
    resolution: '2K',
    targetModelId: 'nano_banana_pro',
    modelTarget: 'nano_banana_pro',
    narrativeDescription: '',
    charactersInvolved: '',
    locationAndEnvironment: '',
    subjectAction: '',
    shotSize: 'medium_shot',
    focalLength: '35mm',
    cameraAngle: 'A la altura de los ojos',
    depthOfField: 'Media · sujeto nítido con fondo legible',
    composition: '',
    lighting: '',
    negativeInstructions:
      'sin texto en pantalla, sin marcas de agua, sin bordes ni collages, sin deformaciones anatómicas',
    selectedReferenceIds: [...defaultReferenceIds],
    referenceControls: {},
    visualContinuityInstruction: VISUAL_CONTINUITY_DEFAULT_INSTRUCTION,
    framingControl: createDefaultSceneFramingControl(),
    adaptivePrompt: createDefaultAdaptivePromptConfig(),
    generatedPrompt: '',
    isPromptManuallyEdited: false,
    promptFormat: 'detailed',
    animation: {
      cameraMovement: 'dolly_in',
      intensity: 'subtle',
      durationSeconds: 5,
      cameraNotes: '',
      subjectMovement: '',
      environmentalMovement: '',
      motionRestrictions: '',
      promptStyle: 'concise',
      generatedPrompt: '',
      isPromptManuallyEdited: false,
      cinematicEffects: createDefaultCinematicEffectsConfig(),
    },
    versions: [],
    activeVersionId: null,
  };
}

export function createAmbianceReferenceSceneZero(
  referenceIdsOrOptions:
    | string[]
    | {
        primaryReference?: VisualReference | null;
        aspectRatio?: AspectRatioId;
        projectDescription?: string;
      } = [],
  aspectRatioArg: AspectRatioId = '16:9',
  seedImageArg?: { dataUrl: string; fileName: string; name?: string } | null
): Scene {
  const isOptsObj = !Array.isArray(referenceIdsOrOptions);
  const referenceIds = isOptsObj
    ? referenceIdsOrOptions.primaryReference
      ? [referenceIdsOrOptions.primaryReference.id]
      : []
    : referenceIdsOrOptions;
  const aspectRatio: AspectRatioId = isOptsObj
    ? referenceIdsOrOptions.aspectRatio ?? '16:9'
    : aspectRatioArg;
  const seedImage = isOptsObj
    ? referenceIdsOrOptions.primaryReference
      ? {
          dataUrl: referenceIdsOrOptions.primaryReference.dataUrl,
          fileName: referenceIdsOrOptions.primaryReference.fileName,
          name: referenceIdsOrOptions.primaryReference.name,
        }
      : null
    : seedImageArg ?? null;

  const slot0 = AMBIANCE_DIRECTOR_TEMPLATE[0];
  const base = createNewScene(0, referenceIds, aspectRatio);
  const now = Date.now();
  const initialVersions = seedImage
    ? [
        {
          id: `ver_seed_${now}`,
          label: 'Semilla v1',
          dataUrl: seedImage.dataUrl,
          fileName: seedImage.fileName,
          uploadedAt: now,
          notes: 'Imagen semilla original fijada como Escena 00 (Loop maestro).',
        },
      ]
    : [];

  return {
    ...base,
    number: 0,
    name: slot0.titleEs,
    status: seedImage ? 'approved' : 'draft',
    durationSeconds: slot0.recommendedDurationSeconds,
    aspectRatio,
    shotSize: slot0.recommendedShotSize,
    focalLength: '35mm',
    cameraAngle: slot0.recommendedCameraAngle,
    narrativeDescription: slot0.directorSpecEn,
    locationAndEnvironment:
      'Escenario exacto de la imagen de referencia original, preservando composición, arquitectura, iluminación y atmósfera.',
    composition:
      'Encuadre exacto de la imagen maestra original en trípode bloqueado para bucle ambiental continuo.',
    lighting: 'Iluminación y temperatura de color exactas de la referencia maestra.',
    animation: {
      ...base.animation,
      cameraMovement: 'static',
      intensity: 'subtle',
      durationSeconds: slot0.recommendedDurationSeconds,
      cameraNotes:
        'Locked static tripod camera with zero pan, tilt, zoom, or drift for a seamless hypnotic ambient loop.',
      subjectMovement: 'Zero subject walk-in or abrupt motion; preserve calm atmospheric stillness.',
      environmentalMovement:
        'Subtle seamless looping ambient motion (gentle breeze, atmospheric haze, soft light flicker, distant water ripples). Pure natural ambient soundscape only; strictly no music or voices.',
      motionRestrictions:
        'No camera shake, no zoom, no scene cuts, no music, no voiceover, no new intrusive characters.',
      promptStyle: 'concise',
      generatedPrompt: '',
      isPromptManuallyEdited: false,
    },
    versions: initialVersions,
    activeVersionId: initialVersions[0]?.id ?? null,
  };
}

export function createAmbianceMasterTemplateScenes(
  referenceIds: string[] = [],
  aspectRatio: AspectRatioId = '16:9',
  seedImage?: { dataUrl: string; fileName: string; name?: string } | null
): Scene[] {
  const scene0 = createAmbianceReferenceSceneZero(referenceIds, aspectRatio, seedImage);
  const generatedSlots = getAmbianceGeneratedSlots(8);
  const scenes1to8: Scene[] = generatedSlots.map((slot) => {
    const base = createNewScene(slot.number, referenceIds, aspectRatio);
    return {
      ...base,
      number: slot.number,
      name: slot.titleEs,
      durationSeconds: slot.recommendedDurationSeconds,
      aspectRatio,
      shotSize: slot.recommendedShotSize,
      focalLength:
        slot.recommendedShotSize === 'extreme_close_up'
          ? '85mm Macro'
          : slot.recommendedShotSize === 'close_up'
            ? '50mm'
            : slot.recommendedShotSize === 'extreme_wide'
              ? '24mm'
              : '35mm',
      cameraAngle: slot.recommendedCameraAngle,
      narrativeDescription: slot.directorSpecEn,
      locationAndEnvironment: slot.directorBriefEs,
      composition: slot.directorBriefEs,
      lighting: 'Coherente con el ADN visual y la atmósfera del mundo maestro.',
      negativeInstructions:
        'sin música, sin voces, sin texto en pantalla, sin marcas de agua, sin copiar el encuadre plano de la imagen semilla',
      animation: {
        ...base.animation,
        cameraMovement: slot.recommendedCameraMovement,
        intensity: slot.recommendedIntensity,
        durationSeconds: slot.recommendedDurationSeconds,
        cameraNotes:
          slot.recommendedCameraMovement === 'static'
            ? 'Locked static tripod shot with calm contemplative framing.'
            : 'Ultra-slow meditative camera glide maintaining tranquil immersion.',
        environmentalMovement:
          'Gentle natural ambient motion (wind, mist, light shimmer, water or foliage movement). Pure diegetic natural soundscape only; strictly no music, no soundtrack, no vocals.',
        motionRestrictions:
          'No sudden cuts, no fast camera sweeps, no background music, no dialogue.',
        promptStyle: 'concise',
        generatedPrompt: '',
        isPromptManuallyEdited: false,
      },
    };
  });

  return [scene0, ...scenes1to8];
}

export function createTechVehicleMasterTemplateScenes(
  subtype: TechVehicleSubtype = 'motorcycle',
  referenceIds: string[] = [],
  projectName = 'SONY'
): Scene[] {
  const resolvedSubtype = subtype === 'random' ? 'motorcycle' : subtype;
  const slots = getTechVehicleTemplate(resolvedSubtype);
  const sonyName = projectName.trim() || 'SONY';

  return slots.map((slot) => {
    const base = createNewScene(slot.number, referenceIds, '9:16');
    const resolvedSpecEn = slot.directorSpecEn.replace(/__SONY_PRODUCT_NAME__/g, sonyName);
    const resolvedBriefEs = slot.directorBriefEs.replace(/__SONY_PRODUCT_NAME__/g, sonyName);
    return {
      ...base,
      number: slot.number,
      name: slot.titleEs,
      durationSeconds: slot.recommendedDurationSeconds,
      aspectRatio: '9:16',
      shotSize: slot.recommendedShotSize,
      focalLength:
        slot.recommendedShotSize === 'extreme_close_up'
          ? '100mm Macro'
          : slot.recommendedShotSize === 'close_up'
            ? '85mm'
            : '35mm',
      cameraAngle: slot.recommendedCameraAngle,
      customDirectionBrief: resolvedBriefEs,
      narrativeDescription: resolvedSpecEn,
      locationAndEnvironment:
        'Bright empty white industrial R&D hangar with neutral pale gray concrete floor and overhead linear white LED light bays.',
      composition: slot.compositionEn,
      lighting: slot.lightingEn,
      negativeInstructions:
        'no people, no rider, no driver, no extra vehicles, no clutter, no studio text watermark, no audio',
      animation: {
        ...base.animation,
        cameraMovement: slot.recommendedCameraMovement,
        intensity: slot.recommendedIntensity,
        durationSeconds: slot.recommendedDurationSeconds,
        cameraNotes: slot.cameraNotesEn,
        subjectMovement: 'The parked vehicle remains 100% static and solid in place; only the camera moves.',
        environmentalMovement: 'Zero environmental motion; steady bright white hangar lighting.',
        motionRestrictions: 'No vehicle movement, no morphing geometry, strictly silent video with zero audio.',
        promptStyle: 'concise',
        generatedPrompt: '',
        isPromptManuallyEdited: false,
      },
    };
  });
}

export function renumberProjectScenes(
  scenes: Scene[],
  productionType: ProjectProductionType = 'narrative'
): Scene[] {
  const startNumber = productionType === 'ambiance' ? 0 : 1;
  return scenes.map((scene, index) => ({
    ...scene,
    number: startNumber + index,
  }));
}

export function ensureAmbianceSceneZero(project: Project): Project {
  if (project.productionType !== 'ambiance') return project;
  const hasSceneZero = project.scenes.some((s) => s.number === 0);
  if (hasSceneZero) return project;
  const aspectRatio: AspectRatioId = project.ambianceAspectRatio ?? project.scenes[0]?.aspectRatio ?? '16:9';
  const refIds = project.references.filter((r) => !r.archived).slice(0, 2).map((r) => r.id);
  const scene0 = createAmbianceReferenceSceneZero(refIds, aspectRatio);
  const reindexed = [scene0, ...project.scenes.map((s, idx) => ({ ...s, number: idx + 1 }))];
  return {
    ...project,
    scenes: reindexed,
  };
}

export function isMoonProjectCandidate(project: Project): boolean {
  const haystack = `${project.name} ${project.description} ${project.creativeConcept}`.toLowerCase();
  return /\b(luna|lunar|moon|moonlit|selene)\b/.test(haystack);
}

export function applyMoonAmbianceTemplate(project: Project): Project {
  const now = Date.now();
  const refIds = project.references.filter((r) => !r.archived).slice(0, 2).map((r) => r.id);
  const scenes = createAmbianceMasterTemplateScenes(refIds, '16:9');
  return {
    ...project,
    productionType: 'ambiance',
    ambianceMode: 'seed_reference',
    ambianceArchetype: 'cosmic',
    ambianceAspectRatio: '16:9',
    ambianceMotionMood: 'gentle_drift',
    ambianceFidelityMode: 'balanced_expansion',
    ambianceSoundscapeNote:
      'Brisa nocturna profunda, oleaje lejano bajo luz lunar y susurro sutil de atmósfera tranquila, sin música.',
    scenes,
    updatedAt: now,
  };
}

export function createBlankProject(
  name: string,
  description = '',
  creativeConcept = '',
  presetId = 'blank_custom',
  productionType: ProjectProductionType = 'narrative',
  vehicleSubtype?: TechVehicleSubtype
): Project {
  const now = Date.now();
  const preset = DNA_STYLE_PRESETS.find((p) => p.id === presetId);
  let visualDna: VisualDna = preset
    ? {
        ...createEmptyVisualDna(),
        ...preset.dna,
        colorPalette: preset.dna.colorPalette.map((sw, idx) => ({
          ...sw,
          id: `sw_${now}_${idx}`,
        })),
      }
    : createEmptyVisualDna();

  if (productionType === 'tech_vehicle') {
    visualDna = applySonyProductNameToTechVehicleVisualDna(visualDna, name);
  }

  const lockedDna = createDefaultLockedDna(Boolean(preset && preset.id !== 'blank_custom'));

  const resolvedVehicleSubtype: TechVehicleSubtype =
    productionType === 'tech_vehicle' ? vehicleSubtype ?? 'motorcycle' : 'motorcycle';

  const scenes: Scene[] =
    productionType === 'ambiance'
      ? createAmbianceMasterTemplateScenes([], '16:9')
      : productionType === 'tech_vehicle'
        ? createTechVehicleMasterTemplateScenes(resolvedVehicleSubtype, [], name)
        : [
            createNewScene(1, [], '9:16'),
            createNewScene(2, [], '9:16'),
            createNewScene(3, [], '9:16'),
          ];

  let project: Project = {
    id: uid('proj'),
    name: name.trim() || 'Nuevo proyecto',
    description: description.trim(),
    creativeConcept: creativeConcept.trim(),
    productionType,
    ...(productionType === 'tech_vehicle'
      ? {
          vehicleSubtype: resolvedVehicleSubtype,
          techVehicleMode: 'reference_fusion' as const,
          techVehicleVariationMode: 'creative_variation' as const,
        }
      : {}),
    ...(productionType === 'ambiance'
      ? {
          ambianceMode: 'seed_reference' as const,
          ambianceArchetype: 'nature' as const,
          ambianceMotionMood: 'gentle_drift' as const,
          ambianceFidelityMode: 'balanced_expansion' as const,
          ambianceAspectRatio: '16:9' as const,
          ambianceSoundscapeNote:
            'Sonido natural puro del entorno (viento suave, agua o lluvia lejana), estrictamente sin música ni voces.',
        }
      : {}),
    presetId,
    visualDna,
    lockedDna,
    references: [],
    scenes,
    createdAt: now,
    updatedAt: now,
  };

  if (productionType === 'tech_vehicle') {
    project = applyTechVehicleMasterTemplateToProject(project, resolvedVehicleSubtype, now);
  }

  return project;
}

export function createStarterDemoProject(): Project {
  return createBlankProject(
    'Proyecto Principal IPS',
    'Espacio inicial listo para diseñar ADN visual, biblioteca de referencias y escenas con continuidad.',
    'Cortometraje cinematográfico vertical con dirección fotográfica controlada.',
    'washed_desert_ligne_claire',
    'narrative'
  );
}
